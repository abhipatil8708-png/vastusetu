# VahanaSetu — Karnataka Auto-Rickshaw Transport Management & Passenger Protection Platform

> **Important Notice:** VahanaSetu is a **proposed hackathon prototype** built for public-interest evaluation. It is **NOT** an official Government of Karnataka, RTO, or Karnataka State Police service, and uses no government emblems, logos, or seals. Tariff values shown by default are clearly labelled **SAMPLE / DEMO** figures until verified official District Transport Authority rates are entered by an authorized administrator.

---

## 1. Product Overview & Signature Innovation

VahanaSetu connects four key stakeholders around Shivamogga pilot sample data:

1. **Passengers** — Transparent tariff-based fare estimates, Kannada & English voice assistance, verified auto discovery, QR identity verification, family trip watch, smart stand queues, lost & found, complaint tracking, and offline-cached emergency contacts.
2. **Fare Mitra Helpers (Signature Innovation)** — Solves the *"grandmother visiting Shivamogga without a smartphone"* problem by registering existing trusted community desks (KSRTC bus stands, McGann Hospital OPD helpdesks, railway exits, citizen service centres, and local cooperative shops). Includes a large-button, Kannada-first, no-account-required **Elderly Assistance Screen** (`/elderly-assist`).
3. **Auto-Rickshaw Drivers** — Digital registration, permit/insurance expiry reminders, document uploads with OCR mismatch checking, availability toggle, stand queue tokens, objective earnings ledger, QR identity card generation, and fair complaint response / appeal workflow.
4. **Traffic Police / Transport Authority (Admin)** — Live command centre metrics computed from actual records, manual driver/document verification queue, AI-assisted complaint intelligence with human override, geographic complaint hotspot map (OpenStreetMap), configurable versioned tariffs, Fare Mitra partner directory management, CSV report exports, and immutable administrative audit logs.

### Honest Real-World Limitation
No digital application can physically force an unregistered, uncooperative driver to follow a tariff. VahanaSetu clearly surfaces this limitation and provides a practical assisted evidence-logging, reference-slip, and human authority escalation workflow — and **never** lets AI automatically suspend, punish, or blacklist a driver.

---

## 2. Technology Stack

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS 3, React Router 6, Lucide Icons
- **Maps:** Leaflet + OpenStreetMap (no API key required)
- **QR Codes:** `qrcode` (identity card generation) + `jsqr` (in-browser QR image decoding)
- **Voice Assistance:** Web Speech API (`SpeechRecognition` / `speechSynthesis`) with `kn-IN` & `en-IN` and graceful fallbacks
- **AI Complaint Intelligence:** Optional live Hugging Face Inference API (`VITE_HF_API_ENDPOINT` / `VITE_HF_API_TOKEN`) with deterministic bilingual (English + Kannada) rule-based fallback
- **OCR Document Assistant:** Optional live OCR API endpoint (`VITE_OCR_API_ENDPOINT`) with clearly labelled client-side Demo OCR preview and form mismatch detection
- **Backend / Database Ready:** Supabase (`@supabase/supabase-js`) + complete PostgreSQL relational migration (`supabase/migrations/001_initial_schema.sql`) covering all 17 tables, indexes, triggers, and Row Level Security (RLS) policies

---

## 3. Demo Accounts (Seeded Automatically in Demo Mode)

When Supabase environment variables are not configured, VahanaSetu runs in full **Demo Mode** persisted to `localStorage`. You can log in manually or use the one-click role buttons on `/login`:

| Role | Name | Email | Password | Notes |
| --- | --- | --- | --- | --- |
| **Passenger** | Lakshmi Devi | `lakshmi.devi@vahanasetu.demo` | `Pass@1234` | Has active trip share, saved places, history |
| **Fare Mitra Helper** | Ramesh Kulakarni | `ramesh.mitra@vahanasetu.demo` | `Mitra@1234` | Desk at Shivamogga KSRTC Bus Stand |
| **Driver (Verified)** | Manjunath Gowda | `manjunath.driver@vahanasetu.demo` | `Driver@1234` | `KA-14-A-4821` (Insurance expiry alert in 22 days) |
| **Driver (Pending)** | Suresh Naik | `suresh.driver@vahanasetu.demo` | `Driver@1234` | `KA-14-B-7319` (RC OCR mismatch flagged for admin) |
| **Traffic Police / Admin** | Inspector Venkatesh Rao | `inspector.rao@vahanasetu.demo` | `Admin@1234` | Full Command Centre, approvals, tariffs, audit logs |

**No account required for:**
- Public Fare Knowledge Hub (`/fare-hub`)
- Public Auto QR / Plate Verification (`/verify`)
- Public Elderly-Friendly Fare Mitra Screen (`/elderly-assist`)
- Emergency & Helpdesk Directory (`/help`)

---

## 4. Demo vs. Live Integrations

| Capability | Live Integration (when configured) | Demo Mode Fallback (default) |
| --- | --- | --- |
| Database & Auth | Supabase PostgreSQL + Auth + RLS (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) | Reactive client store persisted in `localStorage` with "Reset Demo Data" in Profile |
| Complaint AI Triage | Hugging Face Inference API / backend proxy (`VITE_HF_API_ENDPOINT`) | Bilingual EN/KN deterministic keyword & fare-gap classifier (labelled `DEMO`) |
| Document OCR | Custom OCR API endpoint (`VITE_OCR_API_ENDPOINT`) | Client-side filename/text preview with real mismatch flagging (labelled `DEMO`) |
| Maps | OpenStreetMap tiles via Leaflet | Live OSM map tiles when online |
| Voice Input / Read-Aloud | Browser Web Speech API (`kn-IN` / `en-IN`) | Quick large-button fallbacks when browser lacks STT/TTS |
| Emergency Helplines | Direct `tel:` phone dialing only | No fake dispatch backend simulated |

---

## 5. Local Setup Instructions

```bash
cd vahanasetu
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

### Production Build & Type Check
```bash
npm run typecheck
npm run build
npm run preview
```

---

## 6. Connecting Supabase (Optional Live Backend)

1. Create a new project at [supabase.com](https://supabase.com).
2. Run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) in the **SQL Editor**. This creates all 17 relational tables:
   `profiles`, `auto_stands`, `fare_mitra_locations`, `drivers`, `vehicles`, `vehicle_documents`, `fare_tariffs`, `trips`, `trip_shares`, `complaints`, `complaint_evidence`, `complaint_assignments`, `fare_mitra_assistance`, `queue_tokens`, `lost_found_reports`, `notifications`, `admin_audit_logs` — complete with UUID keys, indexes, `updated_at` triggers, and strict Row Level Security (RLS) policies.
3. Run [`supabase/seed.sql`](supabase/seed.sql) for initial Shivamogga stands, Fare Mitra centres, and the clearly labelled sample tariff.
4. Create two **private** Storage buckets: `driver-documents` and `complaint-evidence`.
5. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` (never expose the `service_role` key in frontend code!).

---

## 7. Security Notes

- Only public/anon keys should ever use the `VITE_` prefix.
- For production Hugging Face AI and OCR calls, proxy requests through a Supabase Edge Function or server route so tokens remain server-side.
- RLS policies isolate private passenger trips, confidential driver documents, helper records, and immutable admin audit logs.
- Verification status (`verified`) is displayed only when explicitly approved — never assumed.
- AI classifications and OCR mismatches strictly assist human reviewers and never take automated punitive action.

---

## 8. Deployment Guide

Deploy the built static SPA (`dist/`) to **Vercel** or **Netlify**:

- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Rewrite Rule:** Route all non-asset paths to `/index.html` (for React Router routes such as `/elderly-assist`, `/admin/complaints`, etc.)
- Configure optional `VITE_*` environment variables in your host's Environment Variables dashboard.
