# DocPort AI — Migration & Automation Blueprint

This document captures the full architectural plan agreed on for **DocPort AI** (cloned cleanly from the original `docport` MERN MVP into this separate repo so the original project stays untouched).

---

## 1. Completed Setup
- **GitHub Repo:** `https://github.com/Rexxy0011/docport-ai.git` (`main`)
- **Firebase Project:** `docport-ai-rexxy` (Display Name: **DocPort AI**, Account: `rexxycael@gmail.com`)
- **Firebase Web App:** `DocPort AI Web` (`1:919475056748:web:5f2469eaac87c46c5c2849`)
  - Local `frontend/.env` and `admin/.env` are pre-populated with `VITE_FIREBASE_*` keys (gitignored).
- **Firebase Auth:** Email/Password provider enabled and deployed via `firebase.json`.
- **Firestore Config:** `.firebaserc`, `firebase.json`, `firestore.rules`, and `firestore.indexes.json` are committed.
- **Pending User Console Clicks:**
  1. Create the Cloud Firestore database (Standard edition, Spark free tier, Production mode) in `docport-ai-rexxy`.
  2. Download a Firebase Admin Service Account key for `backend/.env` (gitignored).
  3. Deploy `firestore.rules` and `firestore.indexes.json` once the database exists:
     `npx -y firebase-tools@latest deploy --only firestore --project docport-ai-rexxy`

---

## 2. Target Stack & Architecture

| Layer | Technology | Notes |
| :--- | :--- | :--- |
| **Auth** | **Firebase Auth** | Email/Password + built-in password reset emails (replaces custom `bcrypt`/JWT/OTP). Role isolation via Admin SDK **Custom Claims**: `role: "patient" \| "doctor" \| "admin"`. |
| **Database** | **Cloud Firestore** | Replaces MongoDB/Mongoose (no 60-day Atlas auto-pause). Enables real-time `onSnapshot` updates in Doctor/Admin portals. |
| **Backend API** | **Express 5 + `firebase-admin`** | Single write gateway for atomic slot booking, Paystack payments, and n8n/ElevenLabs webhooks. |
| **Media & Audio** | **Cloudinary** | Keeps Firebase on the free Spark tier (stores doctor/patient photos + ElevenLabs call recordings under `resource_type: "video"`). |
| **Payments** | **Paystack** | Server-verified kobo amounts + 15-minute checkout expiry + Paystack webhook support. |
| **Voice Front Desk** | **ElevenLabs Conversational AI** | Embedded voice widget in `frontend/` (and optional Twilio phone number). |
| **Automation Engine** | **n8n** | Orchestrates ElevenLabs tool webhooks, post-call audio archiving, AI transcript summarization, patient/doctor emails (Resend), and reminders. |

---

## 3. Firestore Data Model & Security Rules

All client writes are **denied** in `firestore.rules`; every mutation goes through the Express backend (`firebase-admin`).

1. **`users/{uid}`**
   - Patient profile: `{ name, email, phone, address, dob, gender, image, createdAt }`
   - Rules: Owner or Admin can `get`; Admin can `list`.
2. **`doctors/{uid}`**
   - Public clinic directory profile (NO passwords or sensitive private PII): `{ name, speciality, degree, experience, about, available, fees, address, image, slots_booked, createdAt }`
   - Auth credentials live in Firebase Auth with custom claim `{ role: "doctor" }`; doctor emails normalized to lowercase.
   - Rules: Public `read` for browsing/slots.
3. **`appointments/{appointmentId}`**
   - Fields:
     - Core: `userId`, `docId`, `userData`, `docData`, `slotDate`, `slotTime`, `amount`, `date`, `cancelled`, `payment`, `isCompleted`, `paymentMethod` (`"online" | "cash"`), `paymentExpiresAt`
     - Voice/AI additions:
       - `bookedVia`: `"web" | "voice"`
       - `conversationId`: `String`
       - `callRecordingUrl`: `String`
       - `callTranscript`: `String`
       - `intakeSummary`: `{ chiefComplaint, symptoms: string[], duration, urgency: "low" | "medium" | "high" | "", notes }`
   - Rules: `read` (`get` + `list` for live `onSnapshot`) allowed only for `admin`, owning `patient` (`resource.data.userId == request.auth.uid`), or assigned `doctor` (`role == "doctor" && resource.data.docId == request.auth.uid`).
4. **`slotLocks/{docId}_{slotDate}_{slotTime}`**
   - Deterministic atomic lock document used inside Firestore `runTransaction()` (`tx.create(lockRef, ...)` prevents double-booking; deleted on cancel or 15-min online expiry sweep).
   - Rules: `allow read, write: if false;` (backend Admin SDK only).

---

## 4. Phased Implementation Roadmap

### Phase 1 — Deploy Firestore & Migrate Backend (`backend/`)
- Deploy `firestore.rules` and `firestore.indexes.json`.
- Install `firebase-admin`, remove `mongoose`/`bcrypt`/`jsonwebtoken` (or keep only what's needed), configure `backend/config/firebaseAdmin.js`.
- Replace `authUser`, `authDoctor`, `authAdmin` with a single `verifyFirebaseToken` + `requireRole("patient" | "doctor" | "admin")` middleware using `admin.auth().verifyIdToken()`.
- Migrate `userController`, `doctorController`, `adminController`, and `sweepExpiredBookings` to Firestore (`runTransaction` with `slotLocks`).
- Add one-time script to seed demo admin + demo doctors (unique lowercase emails, shared demo password `Docport123` in Firebase Auth with `{ role: "doctor" }`).
- Update Vitest test suite for Firestore / Firebase Auth.

### Phase 2 — Migrate Frontend & Admin Auth (`frontend/`, `admin/`)
- Install `firebase` web SDK in `frontend/` and `admin/`.
- Wire `signInWithEmailAndPassword`, `createUserWithEmailAndPassword`, `sendPasswordResetEmail` (replaces manual OTP flow), and `onAuthStateChanged` / `getIdToken()`.
- Keep existing UI polish (navbar dropdown auto-close, password visibility eye toggles on all login pages, booking slot fixes, payment error handling).
- Add real-time Firestore `onSnapshot` listeners in `DoctorAppointment.jsx` (and optionally `AllApointments.jsx`) so new web/voice bookings appear live.

### Phase 3 — Integration Layer for ElevenLabs & n8n (`backend/`)
- Add `backend/middleware/authIntegration.js` (timing-safe `x-api-key` check against `INTEGRATION_API_KEY`).
- Add `/api/integrations/*` endpoints:
  - `GET /api/integrations/availability` (returns available doctors + open 30-min slots after sweeping expired holds).
  - `POST /api/integrations/voice-book` (finds/creates patient by email, books atomically via `slotLocks`, sets `bookedVia: "voice"` + `conversationId`, returns Paystack checkout URL if `paymentMethod === "online"`).
  - `POST /api/integrations/voice-cancel` (cancels appointment & releases `slotLocks`).
  - `POST /api/integrations/attach-call-record` (matches by `appointmentId` or `conversationId`, saves `{ callRecordingUrl, callTranscript, intakeSummary }`, returns patient & doctor emails for notifications).
  - `GET /api/integrations/upcoming` (for n8n reminders & daily doctor digest).

### Phase 4 — Doctor Client & Recording Drawer (`admin/`) + Voice Widget (`frontend/`)
- Upgrade `admin/src/pages/Doctor/DoctorAppointment.jsx` (and `AllApointments.jsx`):
  - `Voice AI` / `Web` badge per row.
  - Slide-over **Client & Call Drawer** showing patient details, **AI 3-bullet Pre-Visit Brief** (chief complaint, symptoms, duration, urgency), inline HTML5 `<audio controls>` player for `callRecordingUrl`, and collapsible full transcript.
  - Deep-link support (`?appointmentId=...`) from doctor notification emails.
- Embed ElevenLabs Conversational AI floating widget in `frontend/` (reading `VITE_ELEVENLABS_AGENT_ID` and passing logged-in `userData` as dynamic variables).

### Phase 5 — ElevenLabs Setup Guide & Importable n8n Workflows (`n8n-workflows/`)
- Generate `docs/ELEVENLABS_SETUP.md` (system prompt with recording consent + emergency disclaimer + 3 tool schemas + post-call webhook setup).
- Generate 3 importable n8n JSON workflow files in `n8n-workflows/`:
  1. `01-live-voice-tools.json` (availability, book, cancel webhooks → DocPort API).
  2. `02-post-call-recording-summary-notify.json` (ElevenLabs post-call webhook → Cloudinary audio upload → AI transcript summary → `/api/integrations/attach-call-record` → Resend emails to Patient + Doctor).
  3. `03-scheduled-clinic-ops.json` (hourly 24h/2h patient reminders + 7:30 AM daily doctor digest).
