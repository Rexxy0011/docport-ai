# DocPort AI

Full-stack London private clinic booking platform powered by **React**, **Tailwind CSS**, **Node.js / Express**, **Firebase Auth**, **Cloud Firestore**, **ElevenLabs Conversational AI**, **Gemini**, **n8n**, **Square UK Web Payments**, **Cloudinary**, and **Vercel**.

## Live Applications

- **Patient Web App:** https://docport-ai-web.vercel.app
- **Admin & Clinician Portal:** https://docport-ai-admin.vercel.app
- **Backend API:** https://docport-server-api.vercel.app

## Live Demo Access

Recruiters and reviewers can safely explore both the **Clinician Portal** and the **Admin Console** with one click:

1. Open the Admin & Clinician Portal login page (https://docport-ai-admin.vercel.app).
2. Click **"Try Demo Clinician (Read-Only)"** or **"Try Demo Admin (Read-Only)"** below the sign-in form.
3. Explore live dashboards, appointments, AI Pre-Visit Briefs (urgency triage, call recordings, and transcripts), clinician profiles, and the directory with zero risk to live data.

> Both demo modes are strictly server-enforced at the API layer (`ENABLE_DEMO_ADMIN=true`). All read-only `GET` endpoints work normally, while mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`), uploads, and payment actions return `403 DEMO_READ_ONLY`.

## Repository Structure

- `backend/` — Express 5 API, Firebase Admin SDK, Square UK payments, ElevenLabs / n8n integration webhooks, Vitest test suite, and seed script (`npm run seed`).
- `frontend/` — Patient booking web app with embedded Square card checkout and Alice (ElevenLabs AI Voice Receptionist).
- `admin/` — Combined Admin Console and Clinician Portal with real-time Firestore schedule sync and Read-Only Demo Admin preview.

## Local Development

```bash
# Backend API
cd backend && cp .env.example .env && npm install && npm run server

# Seed clinicians & sample data (non-destructive if appointments already exist)
cd backend && npm run seed

# Patient Frontend
cd frontend && cp .env.example .env && npm install && npm run dev

# Admin & Clinician Portal
cd admin && cp .env.example .env && npm install && npm run dev
```

## Testing & Verification

```bash
npm --prefix backend test
npm --prefix admin run lint && npm --prefix admin run build
npm --prefix frontend run lint && npm --prefix frontend run build
```
