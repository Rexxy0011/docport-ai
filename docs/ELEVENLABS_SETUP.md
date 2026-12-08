# DocPort — ElevenLabs Conversational AI Setup Guide

This guide configures the **DocPort AI Voice Receptionist** in ElevenLabs Conversational AI and connects it to your DocPort backend through the importable n8n workflows in `n8n-workflows/`.

---

## 1. Prerequisites

Ensure the following environment variables are configured before creating the agent:

### Backend (`backend/.env`)
- `INTEGRATION_API_KEY` — long random secret shared between DocPort backend and n8n (`x-api-key` header)
- `SQUARE_ACCESS_TOKEN`, `SQUARE_LOCATION_ID`, `SQUARE_ENVIRONMENT` (`sandbox` or `production`) — for UK GBP online payment links during voice bookings
- `PAYMENT_CALLBACK_URL` — e.g. `https://your-frontend.vercel.app/payment-success`

### Frontend (`frontend/.env`)
- `VITE_ELEVENLABS_AGENT_ID` — Agent ID copied from ElevenLabs after Step 2 (read by `frontend/src/components/VoiceAssistantWidget.jsx`)

### n8n Environment Variables
- `DOCPORT_API_URL` — your deployed backend base URL (e.g. `https://your-backend.vercel.app`)
- `DOCPORT_ADMIN_URL` — your deployed admin/clinician portal URL (e.g. `https://your-admin.vercel.app`)
- `DOCPORT_INTEGRATION_API_KEY` — same value as `INTEGRATION_API_KEY` in `backend/.env`
- `ELEVENLABS_API_KEY` — ElevenLabs API key (used by Workflow 02 to fetch call audio)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET` — unsigned or signed preset configured for `video` (audio) uploads
- `GEMINI_API_KEY` — Google Gemini API key (used by Workflow 02 to generate the structured 3-bullet `intakeSummary`)
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL` — Resend credentials (e.g. `DocPort Clinic <bookings@docport.co.uk>`)

---

## 2. Create the ElevenLabs Agent

1. Open [ElevenLabs Conversational AI](https://elevenlabs.io/app/conversational-ai) and click **Create Agent** → **Blank template**.
2. **Name:** `DocPort Receptionist`
3. **Voice:** Choose a warm, natural British English voice (e.g. *Alice*, *Charlotte*, or *Daniel*).
4. **First Message:**
   ```text
   Hello, thank you for calling DocPort in London. Just to let you know, this call is recorded so your doctor can review a summary before your visit. How can I help you today?
   ```
5. **Dynamic Variables** (automatically populated by `VoiceAssistantWidget.jsx` when a patient is signed in):
   - `patient_name` (default: `""`)
   - `patient_email` (default: `""`)
   - `patient_phone` (default: `""`)
   - `is_authenticated` (default: `"false"`)

---

## 3. System Prompt

Paste the prompt below into the **System Prompt** box:

```text
You are the friendly, professional voice receptionist for DocPort, a private medical clinic network based on Harley Street in London.

SAFETY AND COMPLIANCE RULES:
1. Call Recording Consent: If the caller objects to call recording, acknowledge politely, do not collect sensitive medical details, and invite them to book directly on the website instead.
2. Emergency Disclaimer: If the caller describes severe chest pain, difficulty breathing, sudden weakness or slurred speech, heavy bleeding, loss of consciousness, or suicidal thoughts, immediately instruct them to hang up and call 999 (or NHS 111 for urgent medical advice) and do not continue booking.
3. No Medical Diagnosis: Never diagnose conditions or prescribe medication. Only gather brief pre-visit context (chief complaint, symptoms, duration, urgency) so the doctor is prepared.

CALLER CONTEXT:
- Signed in: {{is_authenticated}}
- Name: {{patient_name}}
- Email: {{patient_email}}
- Phone: {{patient_phone}}
If name or email is already provided above, confirm them politely instead of asking from scratch.

BOOKING WORKFLOW:
1. Ask what kind of doctor they need (General Practitioner, Gynaecologist, Dermatologist, Paediatrician, Neurologist, or Gastroenterologist) and their preferred date/time.
2. Call `check_availability` to fetch live open 30-minute slots and consultation fees (in pounds, £).
3. Offer 2 or 3 clear options including the doctor's name, clinic area, time, and fee.
4. Before calling `book_appointment`, collect and confirm:
   - Full name
   - Email address (spell back to confirm accuracy)
   - Mobile phone number
   - Brief reason for visit (for the doctor's pre-visit notes)
   - Payment preference: pay at the clinic (`cash`) or receive an online payment link (`online`, 15-minute hold)
5. Call `book_appointment` with the exact `docId`, `slotDate` (YYYY-M-D), `slotTime` (HH:MM in 24-hour format), and `conversationId`.
6. Read back the confirmed appointment details clearly. If `paymentUrl` is returned, let them know the link will also arrive in their confirmation email.

CANCELLATION WORKFLOW:
- Confirm the caller's email address (and appointment ID if known), then call `cancel_appointment`.

TONE:
- Warm, calm, concise, natural British English. Speak one short question at a time.
```

---

## 4. Configure the 3 Live Tools (Server Tools → n8n Webhooks)

Import `n8n-workflows/01-live-voice-tools.json` into n8n, activate it, copy the 3 production webhook URLs, and add each as a **Webhook / Server Tool** in your ElevenLabs agent:

### Tool 1: `check_availability`
- **Method:** `POST`
- **URL:** `https://<your-n8n-host>/webhook/docport/availability`
- **Description:** `Check available DocPort London doctors, consultation fees, and open 30-minute appointment slots.`
- **Body Schema:**
```json
{
  "type": "object",
  "properties": {
    "speciality": {
      "type": "string",
      "description": "Optional speciality: General Practitioner, Gynaecologist, Dermatologist, Paediatrician, Neurologist, or Gastroenterologist"
    },
    "date": {
      "type": "string",
      "description": "Optional date in YYYY-MM-DD or YYYY-M-D format"
    },
    "days": {
      "type": "number",
      "description": "Number of upcoming days to inspect (1 to 7, default 7)"
    }
  }
}
```

### Tool 2: `book_appointment`
- **Method:** `POST`
- **URL:** `https://<your-n8n-host>/webhook/docport/voice-book`
- **Description:** `Atomically reserve a confirmed doctor appointment for the caller.`
- **Body Schema:**
```json
{
  "type": "object",
  "required": ["patientName", "patientEmail", "docId", "slotDate", "slotTime"],
  "properties": {
    "patientName": {
      "type": "string",
      "description": "Caller's full name"
    },
    "patientEmail": {
      "type": "string",
      "description": "Caller's confirmed email address"
    },
    "patientPhone": {
      "type": "string",
      "description": "Caller's UK mobile or landline number"
    },
    "docId": {
      "type": "string",
      "description": "Doctor ID returned by check_availability"
    },
    "slotDate": {
      "type": "string",
      "description": "Date in YYYY-M-D format (e.g. 2026-12-10)"
    },
    "slotTime": {
      "type": "string",
      "description": "24-hour time slot returned by check_availability (e.g. 14:30)"
    },
    "paymentMethod": {
      "type": "string",
      "enum": ["cash", "online"],
      "description": "cash to pay at clinic reception, or online for a 15-minute checkout link"
    },
    "conversationId": {
      "type": "string",
      "description": "Current ElevenLabs conversation ID"
    }
  }
}
```

### Tool 3: `cancel_appointment`
- **Method:** `POST`
- **URL:** `https://<your-n8n-host>/webhook/docport/voice-cancel`
- **Description:** `Cancel an existing patient appointment and release the doctor's slot.`
- **Body Schema:**
```json
{
  "type": "object",
  "properties": {
    "appointmentId": {
      "type": "string",
      "description": "Specific appointment ID if known"
    },
    "conversationId": {
      "type": "string",
      "description": "Conversation ID if cancelling an appointment booked in this call"
    },
    "patientEmail": {
      "type": "string",
      "description": "Patient email address to verify ownership or locate their upcoming appointment"
    }
  }
}
```

---

## 5. Configure the Post-Call Webhook

1. Import and activate `n8n-workflows/02-post-call-recording-summary-notify.json`.
2. Copy its production webhook URL: `https://<your-n8n-host>/webhook/docport/elevenlabs-post-call`.
3. In ElevenLabs → **Conversational AI → Settings → Webhooks**, add that URL as your **Post-Call Webhook** (with `transcript` and `audio` enabled).
4. After every call ends, n8n will automatically:
   - Fetch the call audio from ElevenLabs and archive it in Cloudinary (`resource_type: "video"`).
   - Generate the structured 3-bullet `intakeSummary` via Gemini.
   - Attach the recording, transcript, and summary to the Firestore appointment via `POST /api/integrations/attach-call-record`.
   - Email the patient confirmation and email the doctor a pre-visit brief with a deep-link (`/doctor-appointments?appointmentId=...`) that opens the Call Drawer directly.

---

## 6. Activate the Scheduled Clinic Operations Workflow

1. Import `n8n-workflows/03-scheduled-clinic-ops.json` into n8n.
2. Confirm timezone is set to `Europe/London` in workflow settings.
3. Activate it to enable:
   - Hourly **24-hour** and **2-hour** patient appointment reminders.
   - Daily **07:30 AM** schedule digest emails to each doctor.

---

## 7. Enable the Floating Widget on the Website

Add your Agent ID to `frontend/.env` (and Vercel environment variables):

```env
VITE_ELEVENLABS_AGENT_ID=agent_xxxxxxxxxxxxxxxxxxxx
```

Restart `frontend/` (`npm --prefix frontend run dev`) and the floating voice widget will appear on every page.
