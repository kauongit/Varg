/* Varg — Main Application Logic */

// --- State ---
const state = {
  currentView: 'home',       // home | teacher | generating | result | student | quiz
  language: 'hi-IN',
  isRecording: false,
  transcript: '',
  interimTranscript: '',
  recognition: null,
  currentLesson: null,
  currentLessonId: null,
  quizIndex: 0,
  quizScore: 0,
  quizAnswers: [],
  speechSupported: true,
  synthSupported: true,
  hasKey: false,
  summaryAborted: false
};

// --- Language config ---
const LANGS = {
  'mr-IN': { name: 'मराठी (Marathi)', speechLang: 'mr-IN' },
  'hi-IN': { name: 'हिंदी (Hindi)', speechLang: 'hi-IN' },
  'en-IN': { name: 'English (India)', speechLang: 'en-IN' }
};

const UI_STRINGS = {
  'mr-IN': {
    startClass: '🎙️ वर्ग सुरू करा',
    endClass: '⏹️ वर्ग संपवा',
    recording: '🔴 ऐकत आहे...',
    generating: '✨ तयार करत आहे...',
    listen: '🔊 ऐका',
    startQuiz: '📝 प्रश्नमंजुषा सुरू करा',
    correct: 'सही!',
    incorrect: 'चूक.',
    correctAnswerIs: 'बरोबर उत्तर आहे:',
    score: 'गुण',
    outOf: 'पैकी',
    speakNow: '🎙️ आता बोला...',
    listeningAnswer: '🎙️ तुमचे उत्तर ऐकत आहे...',
    askingQuestion: '🔊 प्रश्न विचारत आहे...',
    quizDone: 'प्रश्नमंजुषा संपली!',
    shareLink: 'विद्यार्थी लिंक',
    whatsappShare: 'WhatsApp वर शेअर करा',
    useSample: '📚 नमुना धडा वापरा',
    newClass: '🏫 नवीन वर्ग',
  },
  'hi-IN': {
    startClass: '🎙️ कक्षा शुरू करें',
    endClass: '⏹️ कक्षा समाप्त करें',
    recording: '🔴 सुन रहा है...',
    generating: '✨ तैयार कर रहा है...',
    listen: '🔊 सुनें',
    startQuiz: '📝 प्रश्नोत्तरी शुरू करें',
    correct: 'सही!',
    incorrect: 'गलत.',
    correctAnswerIs: 'सही उत्तर है:',
    score: 'अंक',
    outOf: 'में से',
    speakNow: '🎙️ अब बोलें...',
    listeningAnswer: '🎙️ आपका उत्तर सुन रहा है...',
    askingQuestion: '🔊 प्रश्न पूछ रहा है...',
    quizDone: 'प्रश्नोत्तरी खत्म!',
    shareLink: 'छात्र लिंक',
    whatsappShare: 'WhatsApp पर शेयर करें',
    useSample: '📚 नमूना पाठ इस्तेमाल करें',
    newClass: '🏫 नई कक्षा',
  },
  'en-IN': {
    startClass: '🎙️ Start Class',
    endClass: '⏹️ End Class',
    recording: '🔴 Listening...',
    generating: '✨ Generating...',
    listen: '🔊 Listen',
    startQuiz: '📝 Start Quiz',
    correct: 'Correct!',
    incorrect: 'Incorrect.',
    correctAnswerIs: 'The correct answer is:',
    score: 'Score',
    outOf: 'out of',
    speakNow: '🎙️ Speak now...',
    listeningAnswer: '🎙️ Listening for your answer...',
    askingQuestion: '🔊 Reading question...',
    quizDone: 'Quiz complete!',
    shareLink: 'Student Link',
    whatsappShare: 'Share on WhatsApp',
    useSample: '📚 Use Sample Lesson',
    newClass: '🏫 New Class',
  }
};

function t(key) {
  return (UI_STRINGS[state.language] || UI_STRINGS['hi-IN'])[key] || key;
}

// --- DOM Helpers ---
function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }
function show(el) { if (typeof el === 'string') el = $(el); if (el) el.classList.remove('hidden'); }
function hide(el) { if (typeof el === 'string') el = $(el); if (el) el.classList.add('hidden'); }

// --- Init ---
document.addEventListener('DOMContentLoaded', async () => {
  if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
    state.speechSupported = false;
  }
  if (!('speechSynthesis' in window)) {
    state.synthSupported = false;
  }

  if (!state.speechSupported) {
    show('#chrome-notice');
    show('#paste-fallback');
    const pasteMsg = $('#paste-info-msg');
    if (pasteMsg) {
      pasteMsg.textContent = 'Please use Chrome for voice input. You can paste your lesson transcript below:';
    }
  }

  // Check if we're on a student page
  const pathMatch = window.location.pathname.match(/^\/s\/([a-f0-9]+)$/);
  if (pathMatch) {
    state.currentLessonId = pathMatch[1];
    await loadStudentLesson(pathMatch[1]);
    return;
  }

  // Fetch status
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    state.hasKey = data.hasKey;
    updateStatusPanel(data);
  } catch (e) {
    console.error('Failed to fetch status:', e);
  }

  showView('home');
});

function updateStatusPanel(data) {
  const voiceEl = $('#status-voice');
  const aiEl = $('#status-ai');
  if (voiceEl) {
    voiceEl.textContent = data.voice;
    voiceEl.className = 'status-value ok';
  }
  if (aiEl) {
    aiEl.textContent = data.aiGeneration;
    aiEl.className = 'status-value ' + (data.hasKey ? 'ok' : 'warn');
  }
}

// --- View Management ---
function showView(view) {
  state.currentView = view;
  $$('.view').forEach(v => v.classList.add('hidden'));
  const el = $(`#view-${view}`);
  if (el) el.classList.remove('hidden');
  updateUIText();
}

function updateUIText() {
  $$('[data-t]').forEach(el => {
    el.textContent = t(el.dataset.t);
  });
}

// --- Language Selection ---
function onLanguageChange(lang) {
  state.language = lang;
  updateUIText();
}

function togglePasteFallback() {
  const el = $('#paste-fallback');
  if (el) el.classList.toggle('hidden');
}

// --- Teacher Flow ---
let recordingStartTime = null;

function startRecording() {
  if (!state.speechSupported) {
    show('#chrome-notice');
    show('#paste-fallback');
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  state.recognition = new SpeechRecognition();
  state.recognition.continuous = true;
  state.recognition.interimResults = true;
  state.recognition.lang = state.language;

  state.transcript = '';
  state.interimTranscript = '';
  recordingStartTime = new Date();
  hide('#no-transcript-notice');

  state.recognition.onresult = (event) => {
    let final = '';
    let interim = '';
    for (let i = 0; i < event.results.length; i++) {
      if (event.results[i].isFinal) {
        final += event.results[i][0].transcript + ' ';
      } else {
        interim += event.results[i][0].transcript;
      }
    }
    state.transcript = final;
    state.interimTranscript = interim;
    updateTranscriptDisplay();
  };

  state.recognition.onerror = (event) => {
    console.error('Speech recognition error:', event.error);
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      state.isRecording = false;
      show('#no-transcript-notice');
    } else if (event.error === 'no-speech' && state.isRecording) {
      try { state.recognition.start(); } catch (e) {}
    }
  };

  state.recognition.onend = () => {
    if (state.isRecording) {
      try { state.recognition.start(); } catch (e) {}
    }
  };

  try {
    state.recognition.start();
    state.isRecording = true;
    showView('teacher');
  } catch (e) {
    console.error('Failed to start recognition:', e);
    show('#paste-fallback');
  }
}

function stopRecording() {
  state.isRecording = false;
  if (state.recognition) {
    try { state.recognition.stop(); } catch (e) {}
    state.recognition = null;
  }

  const elapsedMs = recordingStartTime ? (new Date() - recordingStartTime) : 0;
  const durationMin = elapsedMs > 0 ? Math.max(1, Math.round(elapsedMs / 60000)) : 0;

  const fullText = (state.transcript + ' ' + state.interimTranscript).trim();
  if (fullText.length > 10) {
    state.transcript = fullText;
    generateLesson(durationMin);
  } else {
    show('#no-transcript-notice');
  }
}

function updateTranscriptDisplay() {
  const box = $('#transcript-display');
  if (box) {
    box.innerHTML = escapeHTML(state.transcript) +
      (state.interimTranscript ? `<span class="interim">${escapeHTML(state.interimTranscript)}</span>` : '');
    box.scrollTop = box.scrollHeight;
  }
}

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// --- Generate Lesson ---
async function generateLesson(durationMin) {
  showView('generating');

  const className = $('#input-class')?.value || '';
  const subject = $('#input-subject')?.value || '';

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: state.transcript.trim(),
        language: state.language,
        className,
        subject,
        durationMin
      })
    });

    const data = await res.json();

    if (!res.ok) {
      if (data.noKey) {
        showView('home');
        showNoKeyMessage();
        return;
      }
      throw new Error(data.error || 'Generation failed');
    }

    state.currentLesson = data.lesson;
    state.currentLessonId = data.id;
    showResult();
  } catch (e) {
    console.error('Generation error:', e);
    showView('home');
    showError(e.message);
  }
}

async function useSampleLesson() {
  showView('generating');

  try {
    const res = await fetch('/api/sample', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: state.language })
    });
    const data = await res.json();

    state.currentLesson = data.lesson;
    state.currentLessonId = data.id;
    showResult();
  } catch (e) {
    console.error('Sample error:', e);
    showView('home');
    showError('Failed to load sample lesson');
  }
}

// --- Result View ---
function showResult() {
  showView('result');
  const lesson = state.currentLesson;
  if (!lesson) return;

  const notesList = $('#result-notes');
  if (notesList) {
    notesList.innerHTML = (lesson.notes || []).map(n => `<li>${escapeHTML(n)}</li>`).join('');
  }

  const summaryEl = $('#result-summary');
  if (summaryEl) {
    summaryEl.textContent = lesson.summary || '';
  }

  const quizCountEl = $('#result-quiz-count');
  if (quizCountEl) {
    quizCountEl.textContent = String((lesson.quiz || []).length);
  }

  const quizListEl = $('#result-quiz-list');
  if (quizListEl) {
    quizListEl.innerHTML = (lesson.quiz || []).map(q =>
      `<li style="margin-bottom:8px"><strong>${escapeHTML(q.question)}</strong><br><small style="color:var(--text-secondary)">Answer: ${escapeHTML(q.expectedAnswer)}</small></li>`
    ).join('');
  }

  const transcriptEl = $('#result-transcript');
  if (transcriptEl) {
    transcriptEl.textContent = lesson.cleanTranscript || '';
  }

  const logEl = $('#result-log');
  if (logEl) {
    const log = lesson.lessonLog || { topics: [], durationMin: 0 };
    logEl.innerHTML = `
      <dt>Date</dt><dd>${new Date(lesson.date).toLocaleDateString('en-IN')}</dd>
      <dt>Class</dt><dd>${escapeHTML(lesson.className || '—')}</dd>
      <dt>Subject</dt><dd>${escapeHTML(lesson.subject || '—')}</dd>
      <dt>Topics</dt><dd>${(log.topics || []).map(escapeHTML).join(', ') || '—'}</dd>
      <dt>Duration</dt><dd>${log.durationMin || 0} min</dd>
    `;
  }

  const shareUrl = `${window.location.origin}/s/${lesson.id}`;
  const shareInput = $('#share-url');
  if (shareInput) shareInput.value = shareUrl;

  const waBtn = $('#btn-whatsapp');
  if (waBtn) {
    const text = encodeURIComponent(`📚 Varg: Revision notes and voice quiz for today's class. Open: ${shareUrl}`);
    waBtn.href = `https://wa.me/?text=${text}`;
  }

  const openStudentBtn = $('#btn-open-student');
  if (openStudentBtn) {
    openStudentBtn.href = `/s/${lesson.id}`;
  }
}

function copyShareLink() {
  const input = $('#share-url');
  if (input && navigator.clipboard) {
    navigator.clipboard.writeText(input.value).then(() => {
      const btn = $('#btn-copy');
      if (btn) {
        const orig = btn.textContent;
        btn.textContent = '✓ Copied';
        setTimeout(() => btn.textContent = orig, 1500);
      }
    });
  }
}

// --- Student Flow ---
async function loadStudentLesson(id) {
  showView('student');

  try {
    const res = await fetch(`/api/lesson/${id}`);
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Lesson not found');
    }

    const lesson = await res.json();
    state.currentLesson = lesson;
    state.currentLessonId = id;
    state.language = lesson.language || 'hi-IN';

    const infoEl = $('#student-info');
    if (infoEl) {
      infoEl.innerHTML = `
        <strong>${escapeHTML(lesson.subject || 'Lesson')}</strong>
        ${lesson.className ? ' — ' + escapeHTML(lesson.className) : ''}
        <br><small>${new Date(lesson.date).toLocaleDateString('en-IN')}</small>
      `;
    }

    const notesList = $('#student-notes');
    if (notesList) {
      notesList.innerHTML = (lesson.notes || []).map(n => `<li>${escapeHTML(n)}</li>`).join('');
    }

    show('#student-listen-section');
    updateUIText();
  } catch (e) {
    console.error('Failed to load lesson:', e);
    const infoEl = $('#student-info');
    if (infoEl) {
      infoEl.innerHTML = `<div class="notice error">Lesson not found. The link may have expired or the server restarted.</div>`;
    }
  }
}

// --- TTS (Text-to-Speech) ---
function speakText(text, lang) {
  return new Promise((resolve) => {
    if (!state.synthSupported || !text) {
      resolve();
      return;
    }

    try {
      speechSynthesis.cancel();
    } catch (e) {}

    const targetLang = lang || state.language;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang;
    utterance.rate = 0.92;

    const voices = speechSynthesis.getVoices();
    if (voices.length > 0) {
      const targetPrefix = targetLang.split('-')[0];
      const exactVoice = voices.find(v => v.lang === targetLang) || voices.find(v => v.lang.startsWith(targetPrefix));
      const hindiVoice = voices.find(v => v.lang === 'hi-IN') || voices.find(v => v.lang.startsWith('hi'));

      if (exactVoice) {
        utterance.voice = exactVoice;
      } else if (hindiVoice) {
        utterance.voice = hindiVoice;
        utterance.lang = 'hi-IN';
        showTTSFallbackNotice();
      }
    }

    let settled = false;
    let started = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(startGuard);
      clearTimeout(maxGuard);
      resolve();
    };

    const startGuard = setTimeout(() => {
      if (!started) finish();
    }, 2000);

    const maxGuard = setTimeout(finish, 180000);

    utterance.onstart = () => {
      started = true;
      clearTimeout(startGuard);
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    try {
      speechSynthesis.speak(utterance);
    } catch (e) {
      finish();
    }
  });
}

function stopSpeaking() {
  if (state.synthSupported) {
    try { speechSynthesis.cancel(); } catch (e) {}
  }
}

function showTTSFallbackNotice() {
  const label = LANGS[state.language]?.name || state.language;
  const msg = `No ${label} synthesis voice found on this device. Falling back to Hindi (hi-IN).`;
  for (const id of ['#tts-fallback-notice', '#tts-fallback-notice-quiz']) {
    const el = $(id);
    if (el) {
      el.textContent = msg;
      show(el);
    }
  }
}

// --- Student: Listen & Auto-Start Voice Quiz (1-tap flow) ---
async function listenAndStartQuiz() {
  const lesson = state.currentLesson;
  if (!lesson) return;

  state.summaryAborted = false;

  const btn = $('#btn-listen');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '🔊 Playing summary...';
  }
  show('#btn-skip-to-quiz');

  await speakText(lesson.summary, lesson.language);

  if (btn) {
    btn.disabled = false;
    btn.textContent = t('listen');
  }

  if (!state.summaryAborted) {
    await startQuiz();
  }
}

async function skipToQuiz() {
  state.summaryAborted = true;
  stopSpeaking();
  await startQuiz();
}

// --- Student: Voice Quiz ---
async function startQuiz() {
  state.quizIndex = 0;
  state.quizScore = 0;
  state.quizAnswers = [];

  show('#quiz-active');
  hide('#quiz-score-area');
  showView('quiz');

  await askNextQuestion();
}

async function askNextQuestion() {
  const lesson = state.currentLesson;
  if (!lesson || !lesson.quiz || state.quizIndex >= lesson.quiz.length) {
    await showQuizResults();
    return;
  }

  const q = lesson.quiz[state.quizIndex];

  const qNumEl = $('#quiz-question-num');
  const qTextEl = $('#quiz-question-text');
  const qStatusEl = $('#quiz-status-banner');
  const qHeardEl = $('#quiz-heard-answer');
  const qResultEl = $('#quiz-result');
  const qAnswerBtn = $('#btn-answer');

  if (qNumEl) qNumEl.textContent = `${state.quizIndex + 1} / ${lesson.quiz.length}`;
  if (qTextEl) qTextEl.textContent = q.question;
  if (qStatusEl) {
    qStatusEl.textContent = t('askingQuestion');
    show(qStatusEl);
  }
  if (qHeardEl) { hide(qHeardEl); qHeardEl.textContent = ''; }
  if (qResultEl) { qResultEl.className = 'quiz-result hidden'; qResultEl.textContent = ''; }
  hide('#btn-next-question');
  hide('#quiz-text-fallback');
  if (qAnswerBtn) hide(qAnswerBtn);

  await speakText(q.question, state.language);

  if (state.speechSupported) {
    await recordAnswer();
  } else {
    if (qStatusEl) hide(qStatusEl);
    show('#quiz-text-fallback');
  }
}

async function recordAnswer() {
  if (!state.speechSupported) {
    show('#quiz-text-fallback');
    return;
  }

  const btn = $('#btn-answer');
  const qStatusEl = $('#quiz-status-banner');

  if (qStatusEl) {
    qStatusEl.textContent = t('listeningAnswer');
    show(qStatusEl);
  }
  if (btn) {
    hide(btn);
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRecognition();
  recognition.lang = state.language;
  recognition.continuous = false;
  recognition.interimResults = false;

  return new Promise((resolve) => {
    let handled = false;

    recognition.onresult = async (event) => {
      handled = true;
      const answer = event.results[0][0].transcript;
      await processQuizAnswer(answer);
      resolve();
    };

    recognition.onerror = async (e) => {
      if (handled) return;
      handled = true;
      console.error('Quiz speech error:', e.error);
      if (qStatusEl) {
        qStatusEl.textContent = 'Mic unavailable or no speech heard. Tap below to answer:';
      }
      if (btn) {
        btn.disabled = false;
        btn.textContent = t('speakNow');
        btn.classList.remove('btn-recording');
        show(btn);
      }
      show('#quiz-text-fallback');
      resolve();
    };

    recognition.onend = () => {
      if (!handled) {
        if (qStatusEl) {
          qStatusEl.textContent = 'No speech detected. Tap to speak or type your answer:';
        }
        if (btn) {
          btn.disabled = false;
          btn.textContent = t('speakNow');
          btn.classList.remove('btn-recording');
          show(btn);
        }
        show('#quiz-text-fallback');
        resolve();
      }
    };

    try {
      recognition.start();
    } catch (e) {
      handled = true;
      if (qStatusEl) hide(qStatusEl);
      if (btn) show(btn);
      show('#quiz-text-fallback');
      resolve();
    }
  });
}

async function submitTextAnswer() {
  const input = $('#quiz-text-input');
  if (!input || !input.value.trim()) return;
  const ans = input.value.trim();
  input.value = '';
  hide('#quiz-text-fallback');
  await processQuizAnswer(ans);
}

async function processQuizAnswer(answer) {
  const lesson = state.currentLesson;
  const q = lesson.quiz[state.quizIndex];

  const btn = $('#btn-answer');
  const qStatusEl = $('#quiz-status-banner');
  const qHeardEl = $('#quiz-heard-answer');
  if (btn) hide(btn);
  if (qStatusEl) hide(qStatusEl);
  if (qHeardEl) {
    qHeardEl.textContent = `🗣️ "${answer}"`;
    show(qHeardEl);
  }

  try {
    const res = await fetch('/api/grade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer, keywords: q.keywords })
    });
    const result = await res.json();

    const qResultEl = $('#quiz-result');
    if (result.correct) {
      state.quizScore++;
      if (qResultEl) {
        qResultEl.className = 'quiz-result correct';
        qResultEl.textContent = t('correct');
        show(qResultEl);
      }
      await speakText(t('correct'), state.language);
    } else {
      const feedback = `${t('incorrect')} ${t('correctAnswerIs')} ${q.expectedAnswer}`;
      if (qResultEl) {
        qResultEl.className = 'quiz-result incorrect';
        qResultEl.textContent = feedback;
        show(qResultEl);
      }
      await speakText(feedback, state.language);
    }

    state.quizAnswers.push({ question: q.question, studentAnswer: answer, ...result });
  } catch (e) {
    console.error('Grading error:', e);
  }

  state.quizIndex++;

  await new Promise(r => setTimeout(r, 800));
  if (state.quizIndex < lesson.quiz.length) {
    await askNextQuestion();
  } else {
    await showQuizResults();
  }
}

async function nextQuestion() {
  hide('#btn-next-question');
  await askNextQuestion();
}

async function showQuizResults() {
  const lesson = state.currentLesson;
  const total = (lesson.quiz || []).length;
  const score = state.quizScore;

  const scoreEl = $('#quiz-score-number');
  const scoreLabelEl = $('#quiz-score-label');
  const quizAreaEl = $('#quiz-active');
  const scoreAreaEl = $('#quiz-score-area');

  if (quizAreaEl) hide(quizAreaEl);
  if (scoreAreaEl) show(scoreAreaEl);

  if (scoreEl) scoreEl.textContent = `${score} / ${total}`;
  if (scoreLabelEl) scoreLabelEl.textContent = `${t('score')}: ${score} ${t('outOf')} ${total}`;

  const scoreText = state.language === 'en-IN'
    ? `Quiz complete! You scored ${score} out of ${total}.`
    : state.language === 'mr-IN'
    ? `प्रश्नमंजुषा संपली! तुमचे गुण ${total} पैकी ${score}.`
    : `प्रश्नोत्तरी खत्म! आपके अंक ${total} में से ${score}।`;

  await speakText(scoreText, state.language);
}

// --- UI Messages ---
function showError(msg) {
  const el = $('#global-notice');
  if (el) {
    el.className = 'notice error';
    el.textContent = msg;
    show(el);
    setTimeout(() => hide(el), 8000);
  }
}

function showNoKeyMessage() {
  const el = $('#no-key-message');
  if (el) show(el);
}

// --- Paste Fallback ---
function usePastedTranscript() {
  const textarea = $('#paste-transcript');
  if (textarea && textarea.value.trim().length > 10) {
    state.transcript = textarea.value.trim();
    generateLesson(0);
  } else {
    showError('Please enter at least a couple of sentences.');
  }
}

function useTeacherPastedTranscript() {
  const textarea = $('#paste-transcript-teacher');
  if (textarea && textarea.value.trim().length > 10) {
    state.transcript = textarea.value.trim();
    generateLesson(0);
  } else {
    showError('Please enter at least a couple of sentences.');
  }
}

// --- New Class ---
function newClass() {
  state.transcript = '';
  state.interimTranscript = '';
  state.currentLesson = null;
  state.currentLessonId = null;
  state.quizIndex = 0;
  state.quizScore = 0;
  state.quizAnswers = [];
  stopSpeaking();
  window.location.href = '/';
}

// --- Voices loading (Chrome loads async) ---
if ('speechSynthesis' in window) {
  speechSynthesis.onvoiceschanged = () => {
    // Voices are now loaded
  };
}
