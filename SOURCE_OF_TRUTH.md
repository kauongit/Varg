# SOURCE OF TRUTH — Varg (वर्ग)

> **Every other artifact (README, deck, video script) must match this document exactly. Nothing may be described elsewhere that the app does not actually do.**

## Product

- **Name:** Varg (वर्ग, meaning "class" in Marathi/Hindi)
- **One-line pitch:** A voice-first classroom assistant that turns a teacher's spoken lesson into revision notes, a spoken summary, and a voice quiz — so every child can revise, even if they can't read.
- **Target users:** Government and low-fee school teachers (Class 1–10) and their students in India, especially first-generation learners in rural areas.

## Problem

In government and low-fee schools, a lesson disappears when class ends. Absent or struggling children — often first-generation learners who can't read fluently — have nothing to revise from, and parents can't help. Teachers lose evenings to handwritten lesson logs.

## Exact Flow

### Teacher Flow
1. Teacher opens Varg, selects language (Hindi, Marathi, or English), optionally sets class name and subject.
2. Teacher taps **"Start Class"** — a single big button.
3. Teacher teaches aloud. A live transcript is shown on screen.
4. Teacher taps **"End Class"**.
5. Varg generates (via Gemini API or loads a sample lesson):
   - Clean transcript
   - 5–8 revision notes
   - ~2-minute spoken summary script
   - 5 oral quiz questions (each with expected answer and keywords)
   - Auto lesson log (date, class, subject, topics covered, duration)
6. Teacher receives a shareable student link (`/s/:id`) and a WhatsApp share button (`wa.me` link with the URL).

### Student Flow
1. Student opens the `/s/:id` link on any phone.
2. Student sees revision notes and taps **"Listen"** — the one required user gesture.
3. App reads the summary aloud via browser `speechSynthesis`, then automatically starts the 5-question oral quiz.
4. App speaks each quiz question aloud, then automatically listens for the student's spoken answer via `SpeechRecognition` (with a tap/text fallback if mic is unavailable).
5. App grades the answer via deterministic server-side keyword matching and speaks "सही!" / "चूक." (or "गलत." / "Correct!" / "Incorrect.") with the correct answer, then automatically moves to the next question.
6. After all 5 questions, app displays and speaks the final score.
7. **After the first tap, the student flow needs zero typing or reading.**

## Tech Stack

| Component | Technology |
|---|---|
| Backend | Node.js 20 + Express |
| Frontend | Vanilla HTML/CSS/JS (mobile-first, no build step, no frameworks) |
| Voice Input | Web Speech API — `SpeechRecognition` (browser-native) |
| Voice Output | Web Speech API — `speechSynthesis` (browser-native) |
| AI Generation | Google Gemini API via REST (`gemini-flash-latest`) — server-side only |
| Quiz Grading | Deterministic server-side keyword matching (Unicode-aware preserving Devanagari marks, no API key needed) |
| Storage | In-memory Map persisted to `/data/lessons.json` (Docker volume; falls back to `./data/lessons.json` locally) |
| Containerisation | Docker (`node:20-alpine`) + Docker Compose |

## Voice Providers

- **Input (Speech-to-Text):** Browser Web Speech API (`SpeechRecognition`). Requires Chrome (or Chromium-based browser). Falls back to a paste-transcript textbox if unsupported.
- **Output (Text-to-Speech):** Browser Web Speech API (`speechSynthesis`). No API key needed. If no synthesis voice exists for the chosen language, falls back to `hi-IN` with a small notice.

## Languages

Selectable in the UI: Marathi (`mr-IN`), Hindi (`hi-IN`), English (`en-IN`).

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `GEMINI_API_KEY` | No | _(empty)_ | Google Gemini API key. If missing, AI generation is unavailable; sample lesson works. |
| `GEMINI_MODEL` | No | `gemini-flash-latest` | Gemini model name for generation. |
| `PORT` | No | `3000` | Server port. |
| `DAILY_GENERATION_CAP` | No | `200` | Max AI generations per day (rate limiting). |

## Safety

- Per-IP rate limit: 10 requests/minute on `/api/generate`.
- Max transcript length: 12,000 characters.
- Optional `DAILY_GENERATION_CAP` env var.
- API key is never logged or exposed to the browser.
- `/healthz` endpoint and Docker `HEALTHCHECK` configured.

## "Starts Without Keys" Guarantee

- `docker compose up` with NO `.env` file builds, starts, and shows the main screen.
- Status panel shows: "Voice: browser built-in (no key needed)" and "AI generation: GEMINI_API_KEY not set".
- "Use Sample Lesson" button loads a pre-built Class 6 Science (Photosynthesis) lesson in all three languages.
- The entire student voice quiz flow works with zero API keys.

## Known Limitations

1. Web Speech API (`SpeechRecognition`) requires internet access and works best in Chrome/Chromium.
2. Marathi TTS voice availability varies by device and OS.
3. In-memory storage is lost on restart unless `/data` is on a persistent volume.
4. No authentication, database, offline support, or multi-class management.
5. WhatsApp sharing uses `wa.me` links (no API integration).
