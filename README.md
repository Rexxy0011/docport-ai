# DocPort

I built DocPort because booking a private doctor still feels stuck in phone queues and endless intake forms. I wanted patients to talk to an AI receptionist and book a real London specialist in seconds, while doctors get a live pre-visit brief before the patient walks in.

Live app: https://docport-ai-web.vercel.app
Admin & Clinician portal: https://docport-ai-admin.vercel.app (use the 1-click **Try Demo Clinician (Read-Only)** or **Try Demo Admin (Read-Only)** buttons on the login page)

## What it does
- talk to Alice, the ElevenLabs AI voice receptionist, to check live slots and book or cancel appointments
- browse London specialists across 6 specialities with atomic Firestore slot locking
- pay online with embedded Square UK card checkout or choose pay at clinic
- process every voice call automatically with n8n, Gemini, and Cloudinary
- drop AI pre-visit briefs, urgency triage, call recordings, and transcripts straight into the doctor's portal
- sync bookings in real time across the clinician workspace and admin console
- send automated confirmations, reminders, and daily clinician digests
- preview both portals safely with server-enforced read-only Demo Clinician and Demo Admin logins

## Stack
React, Vite, Tailwind, Node, Express, Firebase Auth, Cloud Firestore, ElevenLabs, Gemini, n8n, Square, Cloudinary, Vercel

## Running it locally
```bash
cd backend && cp .env.example .env && npm install && npm run server
cd frontend && cp .env.example .env && npm install && npm run dev
cd admin && cp .env.example .env && npm install && npm run dev
```

You will need your own API keys in `.env` for each app. Check `.env.example` in each folder for the full list, and run `npm run seed` inside `backend` to populate the clinicians and sample bookings.

Built by Rex
