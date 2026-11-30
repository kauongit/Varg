const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const sampleLessons = require('./sample-lesson');

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const DAILY_GENERATION_CAP = parseInt(process.env.DAILY_GENERATION_CAP || '200', 10);
const MAX_TRANSCRIPT_LENGTH = 12000;
const DATA_DIR = process.env.DATA_DIR || (fs.existsSync('/data') ? '/data' : path.join(__dirname, '..', 'data'));
const DATA_FILE = path.join(DATA_DIR, 'lessons.json');

// --- In-memory lesson store ---
let lessons = new Map();
let dailyGenerationCount = 0;
let dailyResetDate = new Date().toDateString();

// Rate limiting: per-IP, 10 requests per minute for /api/generate
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60000;
const RATE_LIMIT_MAX = 10;

function checkRateLimit(ip) {
  const now = Date.now();
  if (rateLimitMap.size > 1000) {
    for (const [k, ts] of rateLimitMap.entries()) {
      const fresh = ts.filter(t => now - t < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) rateLimitMap.delete(k);
      else rateLimitMap.set(k, fresh);
    }
  }
  if (!rateLimitMap.has(ip)) {
    rateLimitMap.set(ip, []);
  }
  const timestamps = rateLimitMap.get(ip).filter(t => now - t < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= RATE_LIMIT_MAX) {
    rateLimitMap.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitMap.set(ip, timestamps);
  return true;
}

// --- Persistence ---
function loadLessons() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const arr = JSON.parse(raw);
      lessons = new Map(arr);
      console.log(`Loaded ${lessons.size} lessons from disk.`);
    }
  } catch (e) {
    console.error('Failed to load lessons from disk:', e.message);
  }
}

function saveLessons() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify([...lessons]), 'utf-8');
  } catch (e) {
    console.error('Failed to save lessons to disk:', e.message);
  }
}

function generateId() {
  return crypto.randomBytes(4).toString('hex'); // 8-char hex
}

// --- Gemini API ---
async function callGemini(transcript, language) {
  const langName = { 'mr-IN': 'Marathi', 'hi-IN': 'Hindi', 'en-IN': 'English' }[language] || 'Hindi';
  const prompt = `You are a teaching assistant for Indian school children (Class 1–10). A teacher just gave a lesson. Here is the transcript:

"""
${transcript}
"""

Generate the following in ${langName} language. Respond ONLY with valid JSON, no markdown, no code fences:
{
  "cleanTranscript": "cleaned up version of the transcript, fixing grammar and removing filler words",
  "notes": ["5 to 8 short revision notes as an array of strings"],
  "summary": "a 2-minute spoken summary script that a student can listen to for revision",
  "quiz": [
    {"question": "oral quiz question", "expectedAnswer": "expected answer", "keywords": ["keyword1", "keyword2"]}
  ],
  "lessonLog": {
    "topics": ["topic1", "topic2"],
    "durationMin": 15
  }
}

Rules:
- notes array must have 5-8 items
- quiz array must have exactly 5 items
- keywords should be 1-3 key terms per question that would appear in a correct answer
- summary should be conversational, as if speaking to a child
- All text must be in ${langName}
- Respond with ONLY the JSON object, nothing else`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': GEMINI_API_KEY
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Gemini API error ${response.status}: ${errorBody.substring(0, 300)}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Empty response from Gemini API');
  }

  return parseAndValidateJSON(text);
}

function parseAndValidateJSON(text) {
  // Strip markdown code fences if present
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
  }

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    // Try to extract JSON from the text
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      parsed = JSON.parse(match[0]);
    } else {
      throw new Error('Could not parse JSON from Gemini response');
    }
  }

  // Validate and repair
  if (typeof parsed.cleanTranscript !== 'string') parsed.cleanTranscript = '';
  if (!Array.isArray(parsed.notes)) parsed.notes = [];
  if (typeof parsed.summary !== 'string') parsed.summary = '';
  if (!Array.isArray(parsed.quiz)) parsed.quiz = [];
  if (!parsed.lessonLog || typeof parsed.lessonLog !== 'object') {
    parsed.lessonLog = { topics: [], durationMin: 0 };
  }
  if (!Array.isArray(parsed.lessonLog.topics)) parsed.lessonLog.topics = [];
  if (typeof parsed.lessonLog.durationMin !== 'number') parsed.lessonLog.durationMin = 0;

  // Ensure quiz items have correct shape
  parsed.quiz = parsed.quiz.slice(0, 5).map(q => ({
    question: q.question || '',
    expectedAnswer: q.expectedAnswer || '',
    keywords: Array.isArray(q.keywords) ? q.keywords : []
  }));

  return parsed;
}

// --- Quiz Grading (Unicode-aware keyword matching) ---
function normalizeText(text) {
  if (!text) return '';
  // Lowercase, normalize unicode, collapse whitespace, strip punctuation.
  // Unicode-aware: preserve letters (\p{L}), combining/vowel marks (\p{M} for Devanagari), and numbers (\p{N}).
  return text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function gradeAnswer(studentAnswer, keywords) {
  if (!Array.isArray(keywords) || keywords.length === 0) {
    return { correct: false, matchedCount: 0, totalKeywords: 0, matchedKeywords: [] };
  }
  const normalizedAnswer = normalizeText(studentAnswer);
  const matched = keywords.filter(kw => {
    const normalizedKw = normalizeText(kw);
    return normalizedKw.length > 0 && normalizedAnswer.includes(normalizedKw);
  });
  const threshold = Math.ceil(keywords.length / 2);
  return {
    correct: matched.length >= threshold,
    matchedCount: matched.length,
    totalKeywords: keywords.length,
    matchedKeywords: matched
  };
}

// --- Middleware ---
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// Trust proxy for rate limiting behind reverse proxy
app.set('trust proxy', 1);

// --- API Routes ---

// Health check
app.get('/healthz', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), lessons: lessons.size });
});

// Status: report key availability
app.get('/api/status', (req, res) => {
  res.json({
    voice: 'browser built-in (no key needed)',
    aiGeneration: GEMINI_API_KEY ? 'key set' : 'GEMINI_API_KEY not set',
    hasKey: !!GEMINI_API_KEY
  });
});

// Generate lesson from transcript
app.post('/api/generate', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress;

  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please wait a minute.' });
  }

  // Reset daily counter if new day
  const today = new Date().toDateString();
  if (today !== dailyResetDate) {
    dailyGenerationCount = 0;
    dailyResetDate = today;
  }

  if (dailyGenerationCount >= DAILY_GENERATION_CAP) {
    return res.status(429).json({ error: 'Daily generation limit reached. Please try again tomorrow.' });
  }

  const { transcript, language, className, subject, durationMin } = req.body;

  if (!transcript || typeof transcript !== 'string' || !transcript.trim()) {
    return res.status(400).json({ error: 'Transcript is required.' });
  }

  if (transcript.length > MAX_TRANSCRIPT_LENGTH) {
    return res.status(400).json({ error: `Transcript too long. Maximum ${MAX_TRANSCRIPT_LENGTH} characters.` });
  }

  const lang = ['mr-IN', 'hi-IN', 'en-IN'].includes(language) ? language : 'hi-IN';

  if (!GEMINI_API_KEY) {
    return res.status(400).json({
      error: 'GEMINI_API_KEY not set. Use the sample lesson to test the full flow.',
      noKey: true
    });
  }

  try {
    dailyGenerationCount++;
    const result = await callGemini(transcript, lang);
    if (typeof durationMin === 'number' && durationMin > 0) {
      result.lessonLog.durationMin = Math.round(durationMin);
    }

    const id = generateId();
    const lesson = {
      id,
      language: lang,
      className: className || '',
      subject: subject || '',
      date: new Date().toISOString(),
      rawTranscript: transcript,
      ...result
    };

    lessons.set(id, lesson);
    saveLessons();

    res.json({ id, lesson });
  } catch (e) {
    const safeMsg = (e.message || 'Unknown error').replaceAll(GEMINI_API_KEY, '[REDACTED]');
    console.error('Generation error:', safeMsg);
    res.status(500).json({ error: 'Generation failed: ' + safeMsg });
  }
});

// Use sample lesson
app.post('/api/sample', (req, res) => {
  const { language } = req.body;
  const lang = language || 'hi-IN';
  const sample = sampleLessons[lang] || sampleLessons['hi-IN'];

  const id = generateId();
  const lesson = {
    id,
    language: lang,
    className: 'Class 6',
    subject: 'Science',
    date: new Date().toISOString(),
    rawTranscript: sample.cleanTranscript,
    ...sample
  };

  lessons.set(id, lesson);
  saveLessons();

  res.json({ id, lesson });
});

// Get lesson by ID (for student view)
app.get('/api/lesson/:id', (req, res) => {
  const lesson = lessons.get(req.params.id);
  if (!lesson) {
    return res.status(404).json({ error: 'Lesson not found.' });
  }
  // Return only student-safe fields (no raw transcript)
  res.json({
    id: lesson.id,
    language: lesson.language,
    className: lesson.className,
    subject: lesson.subject,
    date: lesson.date,
    notes: lesson.notes,
    summary: lesson.summary,
    quiz: lesson.quiz,
    lessonLog: lesson.lessonLog
  });
});

// Grade a quiz answer
app.post('/api/grade', (req, res) => {
  const { answer, keywords } = req.body;
  if (!answer || !Array.isArray(keywords)) {
    return res.status(400).json({ error: 'answer and keywords[] required.' });
  }
  const result = gradeAnswer(answer, keywords);
  res.json(result);
});

// Student page route (SPA-style: serve index.html for /s/:id)
app.get('/s/:id', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Catch-all for SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// --- Start ---
if (require.main === module) {
  loadLessons();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🏫 Varg (वर्ग) is running on http://localhost:${PORT}`);
    console.log(`   Voice: browser built-in (no key needed)`);
    console.log(`   AI: ${GEMINI_API_KEY ? 'Gemini API key set ✓' : 'GEMINI_API_KEY not set — sample lessons available'}`);
    console.log(`   Model: ${GEMINI_MODEL}`);
    console.log(`   Daily cap: ${DAILY_GENERATION_CAP} generations\n`);
  });
}

module.exports = { app, normalizeText, gradeAnswer, parseAndValidateJSON };
