# Varg (वर्ग) — Voice-First Classroom Assistant

> **A voice-first classroom assistant that turns a teacher's spoken lesson into revision notes, a spoken summary, and a voice quiz — so every child can revise, even if they can't read.**

Built for the **Build for Bharat** hackathon (Education theme).

## Quick Start

```bash
git clone https://github.com/kauongit/Varg
cd Varg
docker compose up --build
```

Open **http://localhost:3000** in Chrome.

That's it. No API keys, no `.env` file needed. The app starts with a sample lesson so you can experience the full voice flow immediately.

To enable AI-powered lesson generation from real recordings, set your Gemini API key:

```bash
GEMINI_API_KEY=your_key_here docker compose up --build
```

## Environment Variables

| Variable | Required | Default | What it unlocks | If missing |
|---|---|---|---|---|
| `GEMINI_API_KEY` | **No** | _(empty)_ | AI-powered lesson generation from teacher's spoken transcript | Sample lesson mode: a pre-built Class 6 Science lesson (Photosynthesis) is available in Hindi, Marathi, and English. Full voice quiz flow still works. |
| `GEMINI_MODEL` | No | `gemini-flash-latest` | Choice of Gemini model | Uses `gemini-flash-latest` |
| `PORT` | No | `3000` | Server port | Listens on port 3000 |
| `DAILY_GENERATION_CAP` | No | `200` | Max AI generations per day | Allows 200 generations/day |

## Browser Requirements

- **Chrome (recommended):** Full voice input + output support. Microphone works on `localhost` and HTTPS.
- **Other Chromium browsers (Edge, Brave, Opera):** Generally work for voice.
- **Firefox / Safari:** Speech recognition is not supported. The app shows a notice and offers a paste-transcript textbox as fallback. Text-to-speech still works.
- **Mobile:** Chrome on Android works well. iOS Safari has limited Web Speech API support.

## End-to-End Demo Path

### Teacher Flow
1. Open http://localhost:3000 in Chrome
2. Select language (Hindi / Marathi / English)
3. Optionally set class name and subject
4. Tap **"Start Class"** → teach aloud → live transcript appears
5. Tap **"End Class"** → Varg generates notes, summary, quiz, and lesson log
6. Copy the student link or share via WhatsApp

### Student Flow
1. Open the student link (`/s/:id`) on any phone
2. See the revision notes and tap **"Listen"** (the single tap required)
3. Hear the spoken summary read aloud, then the app automatically starts the 5-question oral quiz
4. Answer each spoken question by speaking → hear "सही!" / "चूक." (or "गलत." / "Correct!" / "Incorrect.") with the right answer
5. Hear the final spoken score at the end

### Without API Key (Sample Lesson)
1. Open http://localhost:3000
2. Tap **"Use Sample Lesson"**
3. See generated notes, summary, quiz for a Class 6 Photosynthesis lesson
4. Copy the student link, open it, and go through the full listen + quiz flow

## Architecture

```
Browser (vanilla HTML/CSS/JS)
  ├── SpeechRecognition → captures teacher's voice
  ├── speechSynthesis   → reads summary & quiz aloud
  └── fetch()           → talks to Express server

Express Server (Node.js 20)
  ├── POST /api/generate  → calls Gemini API, returns lesson
  ├── POST /api/sample    → returns pre-built sample lesson
  ├── GET  /api/lesson/:id → returns lesson for student view
  ├── POST /api/grade     → keyword-matching quiz grader
  ├── GET  /api/status    → reports key availability
  ├── GET  /healthz       → health check
  └── Static file serving → public/

Storage: In-memory Map → /data/lessons.json (Docker volume)
```

## Known Limitations

1. **Web Speech API needs internet** — `SpeechRecognition` sends audio to Google's servers (via Chrome). No offline speech recognition.
2. **Chrome required for voice input** — Firefox and Safari don't support `SpeechRecognition`. A paste-transcript fallback is provided.
3. **Marathi TTS voices vary by device** — Not all devices have a Marathi voice installed. The app falls back to Hindi with a notice.
4. **In-memory storage** — Lessons are stored in memory and persisted to a JSON file. No database. Data is preserved across restarts via the Docker volume.
5. **No authentication** — Anyone with the link can access a lesson. By design for simplicity and accessibility.
6. **WhatsApp sharing** — Uses `wa.me` deep links, not the WhatsApp Business API.

## Live Demo
Please wait a bit for the link to load as we are students and cannot afford paid plans :)
> **Link:** https://varg-hmpd.onrender.com
