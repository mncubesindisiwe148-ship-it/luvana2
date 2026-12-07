# Luvana

Voice-first dating. Every profile has a voice note, and you can't join without recording one.

**Stack:** Angular 18 (frontend) · Spring Boot 3 / Java 21 (API) · PostgreSQL · JWT auth · email verification via Brevo.
The Angular build is bundled into the Spring Boot jar, so the whole app is **one container serving one URL**.

Colours: dark blue `#081a3a` / `#0d2557` and light blue `#9fd0ff` / `#eaf5ff`.

## What's in the app

- Registration, email verification (6-digit code, 15 min expiry, 5 attempts, resend cooldown) and sign in
- Onboarding: profile + prompt, a **required photo** (resized in the browser), then a **required voice note** (3 to 30 s, recorded in the browser)
- Discover: one profile at a time with a play button, a prompt and a bio. Like or pass
- Matches (mutual likes) and chat between matches
- Edit profile / re-record voice note / delete account
- Profiles only appear in Discover once they are complete **and** have both a photo and a voice note, enforced on the server

## Free hosting (no credit card needed for any of these)

| Part | Service | Notes |
| --- | --- | --- |
| App (API + frontend) | [Render](https://render.com) free web service | Sleeps after ~15 min idle; first visit after that takes ~30-60 s |
| PostgreSQL | [Neon](https://neon.tech) free Postgres | Doesn't expire (Render's free Postgres does) |
| Email verification | [Brevo](https://www.brevo.com) free plan | Transactional email API, about 300 emails/day |

Free-tier limits change, so check each provider's pricing page before you launch.

## Using Luvana on a phone (no PC needed for your users)

Luvana is a phone-friendly web app. Once it is deployed (below), anyone can open your link on any phone:

1. Open `https://your-app.onrender.com` in **Chrome (Android)** or **Safari (iPhone)**.
2. Optional, to get a real app icon: **Android Chrome** → menu → *Install app* / *Add to Home screen*.
   **iPhone Safari** → Share button → *Add to Home Screen*.
3. Allow the microphone when asked, to record the voice note. Photos can come from the camera or gallery.

Notes:
- The microphone only works on HTTPS pages, which your Render URL is. A plain `http://192.168...` address on your
  local network will **not** allow recording on a phone, so test on the deployed link.
- On phones the navigation moves to a bottom tab bar (Discover, Matches, Profile) and the layout fits small screens.
- Voice notes are recorded as MP4/AAC when the browser supports it, so iPhones and Android phones can play each other's.
- Deploying is a one-time job for you (it needs a GitHub repo and the three free accounts below). Your users never
  need a computer, only the link.

## Run it locally (Chrome, one command)

Requires Docker.

```bash
docker compose up --build
```

Open **http://localhost:8080** in Chrome. Register, and because no email provider is configured locally, the
6-digit code is shown right on the verify page (this only happens when `DEV_RETURN_CODE=true` **and** no Brevo key is set).
Chrome allows microphone access on `localhost`, so the voice note works.

To test real emails locally, put your Brevo values in a `.env` file (see `.env.example`) and run again.

### Without Docker

```bash
# 1. Postgres with database/user/password all called "luvana" (the defaults)
# 2. API
cd backend
JWT_SECRET=local-development-secret-change-me-0123456789 DEV_RETURN_CODE=true mvn spring-boot:run
# 3. Frontend (second terminal) - proxies /api to port 8080
cd frontend && npm install && npm start      # http://localhost:4200
```

## Deploy for free

### 1. Database (Neon)
1. Create a free project at neon.tech.
2. Copy the **direct** connection string (turn *off* "Connection pooling" in the dialog; Flyway migrations don't like the pooler).
   It looks like `postgresql://user:pass@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require`.

### 2. Email (Brevo)
1. Sign up at brevo.com (free plan).
2. *Senders, Domains & Dedicated IPs* → add and **verify a sender email address**. This is the `MAIL_FROM_EMAIL`.
   Mail from a domain you own lands in inboxes much more reliably than mail from a Gmail/Yahoo address.
3. *SMTP & API* → *API Keys* → generate a key. This is `BREVO_API_KEY`.

### 3. App (Render)
1. Push this folder to a GitHub repo.
2. Render → **New → Blueprint** → pick the repo (it reads `render.yaml`). Or **New → Web Service → Docker**.
3. Fill in the environment variables when asked:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | the Neon connection string |
| `BREVO_API_KEY` | your Brevo API key |
| `MAIL_FROM_EMAIL` | your verified Brevo sender |
| `JWT_SECRET` | generated automatically by the blueprint (otherwise use 32+ random characters) |
| `DEV_RETURN_CODE` | leave `false` |

4. Deploy. Open the `https://luvana-xxxx.onrender.com` URL in Chrome. Voice recording needs HTTPS, which Render provides.

Database tables are created automatically on first start (Flyway, `backend/src/main/resources/db/migration`).

## Project layout

```
backend/   Spring Boot API (auth, profiles, voice notes, discover, matches, chat) + Flyway migrations
frontend/  Angular app (standalone components, signals)
Dockerfile builds the frontend, bakes it into the jar, runs on a small JRE
render.yaml, docker-compose.yml
```

## Security notes

- Passwords: BCrypt. Sessions: stateless JWT (14 days), sent as a Bearer header.
- Verification codes are stored hashed, expire after 15 min, and lock after 5 wrong attempts.
- `/api/auth/*` is rate limited per IP. Responses to resend don't reveal which emails exist.
- Voice notes are validated (type, size, signature) and stored in Postgres. They are only served to signed-in users.
- Strict Content-Security-Policy, no third-party scripts, fonts or trackers.
- Users must be 18+; accounts can be deleted from the Profile page (cascades to voice notes, likes, messages).

## Known limits of the free setup

- Render's free instance sleeps when idle, so the first request after a quiet period is slow.
- Neon's free database also pauses when idle and wakes in about a second.
- Chat polls every 4 seconds rather than using WebSockets (keeps it reliable on free hosting).
- Voice notes in Postgres are fine for a launch-sized user base. Move them to object storage if you grow.
