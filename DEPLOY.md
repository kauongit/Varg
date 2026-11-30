# Deploying Varg

## Prerequisites

- A built Docker image (or the source code with a Dockerfile)
- A `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey)
- The app works without a key (sample lesson mode), but real lesson generation requires one

---

## Option 1: Render (Primary — Recommended)

Render offers a free tier for web services with Docker support.

### Steps

1. **Push your code to a public GitHub repo** (or connect a private repo to Render).

2. **Create a Render account** at https://render.com (free, no credit card required for free tier).

3. **Create a new Web Service:**
   - Go to Dashboard → **New** → **Web Service**
   - Connect your GitHub repo
   - Render auto-detects the Dockerfile

4. **Configure the service:**
   - **Name:** `varg`
   - **Region:** Oregon or Singapore (closest to India: Singapore)
   - **Instance Type:** Free (or paid plan for zero spin-down; verify current pricing on render.com/pricing)
   - **Environment Variables:**
     - `GEMINI_API_KEY` = your key (click "Add Environment Variable")
     - `GEMINI_MODEL` = `gemini-flash-latest`
     - `PORT` = `10000` (Render uses port 10000 by default; set this to match)
     - `DAILY_GENERATION_CAP` = `200`

5. **Configure the Dockerfile path:** Leave as default (`./Dockerfile`)

6. **Deploy:** Click "Create Web Service". Render builds and deploys automatically.

7. **Access your app:** Render provides a URL like `https://varg-xxxx.onrender.com`

### Render Notes
- Free tier services spin down after 15 minutes of inactivity. First request after spin-down takes ~30–60 seconds.
- For the hackathon demo, upgrade to a paid plan (verify current pricing at render.com/pricing) to avoid spin-down.
- Render free tier does NOT support persistent disks. Lesson data resets on redeploy. This is acceptable for the hackathon since lessons are ephemeral.

---

## Option 2: Google Cloud Run (Alternative)

Cloud Run offers a generous free tier (2 million requests/month).

### Steps

1. **Install the Google Cloud CLI:** https://cloud.google.com/sdk/docs/install

2. **Authenticate and set project:**
   ```bash
   gcloud auth login
   gcloud config set project YOUR_PROJECT_ID
   ```

3. **Enable required APIs:**
   ```bash
   gcloud services enable run.googleapis.com
   gcloud services enable artifactregistry.googleapis.com
   ```

4. **Build and push the Docker image:**
   ```bash
   # Using Cloud Build (no local Docker needed):
   gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/varg

   # Or using Artifact Registry:
   gcloud builds submit --tag REGION-docker.pkg.dev/YOUR_PROJECT_ID/cloud-run-source/varg
   ```

5. **Deploy to Cloud Run:**
   ```bash
   gcloud run deploy varg \
     --image gcr.io/YOUR_PROJECT_ID/varg \
     --platform managed \
     --region asia-south1 \
     --allow-unauthenticated \
     --set-env-vars "GEMINI_MODEL=gemini-flash-latest,DAILY_GENERATION_CAP=200" \
     --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest" \
     --port 3000 \
     --memory 256Mi \
     --max-instances 3
   ```

6. **Set the API key as a secret:**
   ```bash
   # Create the secret first:
   echo -n "your_gemini_api_key" | gcloud secrets create GEMINI_API_KEY --data-file=-

   # Grant Cloud Run access:
   gcloud secrets add-iam-policy-binding GEMINI_API_KEY \
     --member="serviceAccount:YOUR_PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
     --role="roles/secretmanager.secretAccessor"
   ```

7. **Access your app:** Cloud Run provides a URL like `https://varg-xxxx-uc.a.run.app`

### Cloud Run Notes
- Cloud Run scales to zero when idle (no cost when not in use).
- asia-south1 (Mumbai) gives lowest latency for India.
- No persistent storage; lesson data resets on new instances. Use the Docker volume approach only for local development.
- Free tier: 2 million requests/month, 360,000 GB-seconds of compute.

---

## Pre-Deploy Checklist

- [ ] Code is pushed to GitHub
- [ ] `.env` is NOT committed (check with `git log --all -p -- .env`)
- [ ] `.gitignore` includes `.env` and `data/`
- [ ] `GEMINI_API_KEY` is set as an environment variable/secret on the hosting platform (NOT in the repo)
- [ ] App builds and starts: visit the deployed URL
- [ ] `/healthz` returns `{"status":"ok",...}`
- [ ] Home screen shows "AI generation: key set"
- [ ] Record or paste a transcript → generates lesson successfully
- [ ] Student link works and voice quiz plays

## Staying Live Through 2 Dec Checklist

- [ ] Render: Upgrade to a paid plan (verify current pricing) if free tier spin-down is disruptive during judging
- [ ] Cloud Run: Set min-instances to 1 if cold starts are too slow
- [ ] Monitor: Check `/healthz` daily
- [ ] Gemini API: Confirm your Google AI Studio tier quota is sufficient for demo traffic
- [ ] Do NOT commit changes that break the build between now and Dec 2
- [ ] Keep the GitHub repo accessible (public, or shared with judges)
