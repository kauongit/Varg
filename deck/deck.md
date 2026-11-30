---
marp: true
theme: default
paginate: true
size: 16:9
title: "Varg (वर्ग) — Voice-First Classroom Assistant"
---

# Varg (वर्ग)
## Voice-First Classroom Assistant for Indian Schools

**Build for Bharat Hackathon — Education**

A spoken lesson becomes revision notes, a voice summary, and a spoken quiz — so every child can revise, even if they can't read.

---

# The Problem

**When class ends, the lesson disappears.**

In government and low-fee schools across rural India (ASER 2024, https://asercentre.org/):

- **76% of Class 3 children cannot read a Class 2-level story** (only 23.4% can)
- **Class 5 reading of Class 2 text is only 48.8%**
- **About two-thirds of Class 1 and 2 classrooms are multigrade**
- **66.8% of rural children aged 6–14 are enrolled in government schools** (649,491 children surveyed across 605 districts)

Children who are absent, struggling, or can't read fluently have nothing to revise from. Parents — often first-generation learners themselves — can't help. Teachers also lose evenings to handwritten lesson logs.

**The root cause:** Revision tools assume literacy. For the children who need revision most, text-based notes are useless.

---

# The Solution: Varg

**Voice in, voice out. Zero reading required for revision.**

1. **Teacher speaks:** Taps one big "Start Class" button, teaches aloud (live transcript shown), taps "End Class."
2. **Varg generates:** Clean transcript, 5–8 revision notes, a ~2-minute spoken summary script, 5 oral quiz questions with expected answers and keywords, and an auto lesson log (date, class, subject, topics covered, duration).
3. **Teacher shares:** Gets a shareable student link (`/s/:id`) plus a WhatsApp share button (`wa.me` link with the URL).
4. **Student listens and answers:** Opens the link, taps **"Listen"** once to hear the summary read aloud, then the app automatically asks each quiz question aloud; the student answers by speaking, hears "सही!" / "चूक." (or "गलत." / "Correct!" / "Incorrect.") with the right answer, and finishes with a spoken score.

**After the first tap, the student flow needs zero typing or reading.**

---

# Why Voice Is Essential

**Voice is not a feature — it is the product.**

- **76% of Class 3 children cannot read a Class 2-level story** (ASER 2024). Text-based revision tools exclude the students who need help most.
- **Shared household phones are far more accessible than fluent literacy** *(assumption: parents or guardians in low-income households often have access to a shared smartphone even when children or parents are first-generation learners)*.
- **Indian languages are spoken far more fluently than they are read.** Children who struggle with written Marathi or Hindi can understand and answer orally.
- **Voice turns passive revision into active recall.** The student listens to the summary and immediately answers oral questions aloud.

Varg meets students where they are: on a phone, in their spoken language (Marathi, Hindi, or English), without requiring reading or typing.

---

# How It Works

**Teacher Side (Recording & Generation)**
1. Open Varg in Chrome on any device (phone, tablet, or laptop).
2. Select language: Marathi (`mr-IN`), Hindi (`hi-IN`), or English (`en-IN`), plus optional Class and Subject.
3. Tap **"Start Class"** — teach aloud while the live transcript appears via browser `SpeechRecognition`.
4. Tap **"End Class"** — the server calls the Google Gemini REST API (`gemini-flash-latest`) to produce strict JSON: clean transcript, 5–8 revision notes, ~2-minute summary, 5 quiz questions with keywords, and an auto lesson log.

**Student Side (1-Tap Voice Revision & Oral Quiz)**
5. Student opens the shared link (`/s/:id`) on any phone.
6. Taps **"Listen"** once — browser `speechSynthesis` reads the summary aloud (falling back to `hi-IN` with a notice if no device voice exists for the chosen language).
7. App automatically starts the 5-question oral quiz: speaks each question, listens via `SpeechRecognition`, grades via deterministic Unicode-aware keyword matching on the server (no API key needed), speaks "sahi" or "chuk" with the expected answer, and concludes with a spoken final score.

---

# Addressable Market and Target Users

**Primary users:** Teachers and Class 1–10 students in government and low-fee schools across India, especially first-generation learners.

**Verified rural India scale (ASER 2024, https://asercentre.org/):**
- **649,491 children surveyed across 605 districts**
- **66.8% of rural children aged 6–14** are enrolled in government schools
- **~2/3 of Class 1 and 2 classrooms are multigrade**, stretching teacher bandwidth
- **76% of Class 3 children** and **51.2% of Class 5 children** cannot yet read a Class 2-level text

**Why teachers and schools adopt Varg *(assumptions)*:**
- **Zero cost to start:** Runs on browser built-in Web Speech API plus free hosting/API tiers for pilots.
- **Zero training required:** One button to start class, one button to end class.
- **Saves teacher time:** Replaces manual evening lesson logs with auto-generated topic and duration summaries.
- **Zero app install for students:** Works via a mobile web link shared in existing parent WhatsApp groups.

**Secondary users:** Education NGOs, bridge schools, and after-school learning centres serving first-generation learners.

---

# Downstream Dependencies, Risks, and Mitigations

| Dependency | Role | Cost & Free-Tier Limits *(checked 2026-11-30)* | Availability Risk | Mitigation |
|---|---|---|---|---|
| **Web Speech API** (`SpeechRecognition` & `speechSynthesis` via Chrome/Google) | Browser voice input and spoken output | Free (built into Chrome; no API key needed) | Speech recognition needs internet and Chrome; Marathi TTS voices vary by device | Show "Please use Chrome" notice + paste-transcript textbox; TTS falls back to `hi-IN` with notice |
| **Google Gemini API** (`gemini-flash-latest` via server REST) | Transcript → notes, summary, quiz, lesson log JSON | Free tier via Google AI Studio; Paid: `gemini-flash-latest` $0.75/1M input, $3.75/1M output; `gemini-3.1-flash-lite` $0.25/1M input, $1.50/1M output *(ai.google.dev/gemini-api/docs/models)* | Key missing, API outage, or quota exhaustion | Built-in Class 6 Photosynthesis sample lesson (Marathi, Hindi, English); per-IP rate limit (10/min), 12,000-char max, `DAILY_GENERATION_CAP` |
| **Hosting** (Render primary / Cloud Run alt.) | Serves Node.js 20 + Express app over HTTPS | Render Free: 512 MB RAM, 750 instance hrs/mo (spins down after 15 min idle); Cloud Run Always Free: 2M req/mo, 180k vCPU-s, 360k GiB-s (verify current paid-tier pricing) | Cold start delays on free tier; ephemeral disk on free tier | Upgrade to paid tier or Cloud Run min-instances=1 for live demos; Docker volume `/data/lessons.json` for persistent self-hosting |
| **Docker** (`node:20-alpine`) | Portable packaging and `/healthz` healthcheck | Free | Minimal risk (standard container runtime) | Can also run directly with Node.js 20 (`npm start`) |
| **Quiz Grading** | Server-side answer evaluation | Free (zero external calls) | None (deterministic code) | Unicode-aware normalisation preserving Devanagari vowel marks; accepts answers matching ≥50% of keywords |

---

# Rollout and Go-to-Market Plan

**Pilot (4 Weeks, 5 Schools):**
- Run a 4-week pilot across **5 government or low-fee schools** *(target: 10 teachers, ~250 students — assumption)* starting in Maharashtra (Marathi & Hindi).
- Onboard each teacher with a 15-minute in-person walkthrough; distribute student links via existing teacher–parent WhatsApp groups.

**Partners & Channels:**
- Partner with **education NGOs** working in government schools and **Block Education Officers (BEOs)** to reach clusters of schools without cold outreach.
- **WhatsApp distribution:** Teachers tap "Share on WhatsApp" (`wa.me` link) to post `/s/:id` directly into class parent groups — zero app download required.

**Success Metrics *(pilot targets — assumptions)*:**
- **Teacher adoption:** ≥50% of pilot teachers record at least 3 lessons per week.
- **Student reach:** ≥30% of shared `/s/:id` links opened by students/parents.
- **Voice quiz completion:** ≥60% of students who tap "Listen" complete all 5 spoken quiz questions.
- **Time saved:** Teachers report lower evening lesson-log effort in end-of-pilot survey.

---

# Technical Architecture & Safety

**Architecture (Zero Build Step, Single Container):**
- **Frontend:** Mobile-first vanilla HTML/CSS/JS served statically by Express. Browser Web Speech API handles all voice I/O.
- **Backend:** Node.js 20 + Express serving `/api/status`, `/api/generate`, `/api/sample`, `/api/lesson/:id`, `/api/grade`, `/healthz`, and `/s/:id`.
- **Storage:** In-memory `Map` persisted to `/data/lessons.json` on a Docker volume.

**Starts Without Keys & Public Deployment Safety:**
- `docker compose up --build` starts with **no `.env` file** (`GEMINI_API_KEY: ${GEMINI_API_KEY:-}`).
- Status panel clearly shows voice readiness and whether `GEMINI_API_KEY` is set.
- API key stays strictly server-side (`x-goog-api-key` header) — never logged or sent to the browser.
- Protected by per-IP rate limiting (10 req/min on `/api/generate`), 12,000-character transcript cap, and `DAILY_GENERATION_CAP` (default 200).

---

# Hackathon Scope & Next Steps

**Built and Verified End-to-End:**
- Teacher voice recording → live transcript → Gemini JSON generation (or sample lesson with zero keys)
- Student 1-tap voice flow: spoken summary → 5 spoken questions → spoken answers → "sahi"/"chuk" feedback → spoken score
- Languages: Marathi (`mr-IN`), Hindi (`hi-IN`), English (`en-IN`)
- WhatsApp `wa.me` sharing + Dockerized deployment with `/healthz`

**Explicitly Out of Scope (Disciplined V1):**
- Login/accounts, external database server, payments, WhatsApp Business API, offline sync, dashboards, multi-class management.

**Ask:** Introductions to 5 pilot schools and NGO / Block Education Office partners to test Varg in real Marathi and Hindi classrooms.

---

# Varg (वर्ग)

**Every child deserves to revise, even if they can't read.**

Voice in. Voice out. Any phone. Marathi, Hindi, and English.

- Live Demo: `[Live Demo URL placeholder]`
- Source Code: `[GitHub Repo URL placeholder]`
