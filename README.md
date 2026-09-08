# Smart Healthcare System

Full-stack mini-capstone project for managing patient appointments, clinical notes, digital prescriptions, and billing in a role-based workflow (Admin / Doctor / Patient), with a public prescription verification endpoint.

## What’s included
- Role-based authentication (JWT) + optional Google OAuth (backend uses Passport for OAuth redirect flow)
- Patient appointment booking with background monitoring/cancellation
- Patient health data + lab value entry with critical value flags
- Doctor consultation notes + prescription issuance + PDF export
- Billing generation + Razorpay payment integration + reminder monitor
- Prescription verification (pharmacy/public portal)

More detail:
- `PROJECT_WORKFLOW.md` (end-to-end workflows)
- `STAFF_GUIDE.md` (page-by-page UI guide)

## Tech stack
- Backend: Node.js, Express, MongoDB (Mongoose)
- Frontend: React (Create React App), Tailwind CSS

## Quickstart (local)
Prereqs: Node.js + npm, and a running MongoDB instance.

1) Install dependencies
- `npm install`
- `cd backend; npm install`
- `cd frontend; npm install`

2) Configure environment
- Copy `backend/.env.example` → `backend/.env` and fill in values.
- (Optional) Copy `frontend/.env.example` → `frontend/.env`.

3) Run the app
- From repo root (recommended): `npm run dev`
  - Backend: `http://localhost:5000`
  - Frontend: `http://localhost:3000`

## Notes for demo
- The backend seeds demo users on startup (intended for development demos).
- Background services run in the backend (`appointmentMonitor`, `billingMonitor`).

## Repository structure
- `backend/`: API + background monitors + PDF generation
- `frontend/`: React app (Admin/Doctor/Patient dashboards)

