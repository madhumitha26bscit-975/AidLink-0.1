# AidLink — Legal Awareness & Legal Aid Platform

AidLink is a complete full-stack **Legal Awareness and Legal Aid** web application with:
- **Frontend:** React 19 + Vite (accessible civic design system, native `<dialog>` modals, responsive layout)
- **Backend:** Node.js + Express 4 REST API (`scrypt` password hashing, signed HMAC-SHA256 JWT tokens, `multer` safe file uploads, Helmet security headers)
- **Database:** SQLite via Node's built-in `node:sqlite` (`DatabaseSync`) with 13 normalized tables, foreign keys, WAL mode, and automatic seeding

> **Disclaimer:** AidLink provides general legal information and aid coordination grounded in the Indian legal framework (e.g., NALSA / Legal Services Authorities Act, Consumer Protection Act, RTI Act, Domestic Violence Act, IT Act). It does not constitute formal legal advice.

## Features

1. **Quick Rights Finder (Triage):** Rule-based plain-language matcher backed by SQLite guides, statutes, and official helplines.
2. **Know Your Rights Library:** Searchable, filterable legal guides with step-by-step action plans, document checklists, laws cited, helpline numbers, and saved bookmarks.
3. **Free Legal Aid Eligibility Checker:** Interactive self-check aligned with Section 12 of the Legal Services Authorities Act, 1987, with saved check history for signed-in users.
4. **Legal Aid Directory:** Searchable clinics (DLSA/SLSA, NGO, university clinics) and pro-bono advocates filtered by city, specialty, and spoken language.
5. **Confidential Legal Aid Intake & Case Tracker:** Submit requests anonymously or signed-in, get a unique tracking reference (`AID-YYYY-XXXX`), perform reference+email lookup, message assigned counsel, upload/download evidence files (PDF/PNG/JPG/WEBP/TXT up to 5 MB), and track case timelines.
6. **Document & Notice Builder:** Live generator for Security Deposit Return Notice, RTI Application Draft, Unpaid Salary Demand, Consumer Refund Notice, and POSH Written Complaint (copy, download `.txt`, or print).
7. **Workshops & Legal Aid Camps:** Browse upcoming sessions and RSVP with atomic SQLite seat counts.
8. **Role-Based Dashboards:** Dedicated flows for **Citizens**, **Pro-Bono Lawyers**, and **Admin Coordinators**.

## Project Structure

```text
AidLink-0.1/
├── backend/
│   ├── src/
│   │   ├── server.js         # Entry point (serves API + built frontend on :4000)
│   │   ├── app.js            # Express app & middleware
│   │   ├── config.js         # Runtime config & upload/DB paths
│   │   ├── db.js             # SQLite schema & transaction helper
│   │   ├── seed.js           # Sample legal guides, clinics, counsel, templates, workshops
│   │   ├── auth.js           # scrypt hashing & JWT signing/verification
│   │   ├── validators.js     # Input validation helpers
│   │   └── routes/           # auth, guides, directory, eligibility, requests, templates, workshops, triage, admin
│   ├── tests/api.test.js     # Automated API & DB integration tests (node:test)
│   ├── data/aidlink.db       # SQLite database (auto-created & seeded)
│   └── uploads/              # Local case attachment storage
├── frontend/
│   ├── src/
│   │   ├── components/       # Navbar, Footer, AuthDialog, GuideReaderDialog, RequestDetailDialog, TriageAssistant
│   │   ├── context/          # AuthContext
│   │   └── pages/            # Home, Rights, Eligibility, Directory, AidRequest, Cases, Templates, Workshops, Admin
│   └── dist/                 # Production build served by Express
└── scripts/dev.js            # Runs backend + Vite dev server concurrently
```

## Requirements

- **Node.js 22+** (built and verified on **Node.js 26.15.1** with built-in `node:sqlite`)

## Running Locally

### 1. Install dependencies (already installed)
```powershell
npm.cmd --prefix backend install
npm.cmd --prefix frontend install
```

### 2. Build & start single server (recommended)
```powershell
npm.cmd run build
npm.cmd start
```
Open **http://localhost:4000** (serves both frontend and `/api/*`).

### 3. Development mode (hot reload)
```powershell
node scripts/dev.js
```
- Frontend: **http://localhost:5173** (proxies `/api` to `:4000`)
- Backend API: **http://localhost:4000/api/health**

### 4. Seed / reset & run tests
```powershell
node backend/src/seed.js
node --test backend/tests/api.test.js
```

## Demo Accounts

These sample accounts are seeded for testing (also available as quick-fill buttons in the Sign In modal):

| Role | Email | Password |
| :--- | :--- | :--- |
| Citizen | `ananya@aidlink.org` | `Citizen@123` |
| Pro-Bono Lawyer | `adv.meera@aidlink.org` | `Lawyer@123` |
| Admin Coordinator | `coordinator@aidlink.org` | `Admin@123` |

## API Endpoints Overview

- `GET /api/health` — Service & SQLite connection status
- `POST /api/auth/register` · `POST /api/auth/login` · `GET/PATCH /api/auth/me`
- `GET /api/guides` · `GET /api/guides/helplines` · `GET /api/guides/:idOrSlug` · `POST /api/guides/:id/bookmark`
- `GET /api/directory/clinics` · `GET /api/directory/lawyers` · `GET /api/directory/stats`
- `POST /api/triage` — Rule-based legal issue matching
- `POST /api/eligibility/check` · `GET /api/eligibility/history`
- `GET /api/templates` · `POST /api/templates/:slug/render`
- `GET /api/workshops` · `POST /api/workshops/:id/register`
- `POST /api/requests` · `GET /api/requests/lookup` · `GET/PATCH/DELETE /api/requests/:id` · `POST /api/requests/:id/messages` · `POST /api/requests/:id/attachments` · `GET /api/requests/:id/attachments/:attId/download`
- `GET /api/admin/overview` · `POST/DELETE /api/admin/guides` · `POST /api/admin/clinics` · `POST /api/admin/workshops`
