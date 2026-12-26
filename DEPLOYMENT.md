# Deploying AidLink

AidLink runs as a single unified Node.js production server that serves:
- **Frontend:** Compiled React + Vite SPA (`frontend/dist`)
- **Backend:** Express 4 REST API (`/api/*`) with JWT auth, `scrypt` password hashing, RBAC, rate limiting, and Helmet headers
- **Database:** Connected SQLite database (`backend/data/aidlink.db`) with optional **Firebase Cloud Firestore** sync

## 1. Local & Same-Wi-Fi Deployment (Live Right Now)

```powershell
npm.cmd run build
node backend/src/server.js
```

- **Laptop / Desktop:** `http://localhost:4000`
- **Health check:** `http://localhost:4000/api/health`
- **Android / Tablet (same Wi-Fi):** `http://<your-lan-ip>:4000` (e.g., `http://10.110.80.234:4000`)

## 2. Docker / Self-Hosted Server

```bash
docker compose up -d --build
```
- Uses `Dockerfile` (multi-stage build) and `docker-compose.yml` with persistent volumes for SQLite (`aidlink_data`) and uploaded evidence (`aidlink_uploads`).
- Includes automatic `/api/health` container healthcheck.

## 3. One-Click Cloud Deployment on Render

1. Push this repository to GitHub (`.env`, `*.db`, `backend/uploads/*`, and `*service-account*.json` are already ignored by `.gitignore`).
2. In [Render](https://render.com), choose **New → Blueprint** and select this repo — Render automatically reads **`render.yaml`**, builds the frontend + backend, generates a secure `AIDLINK_JWT_SECRET`, and mounts a persistent `/var/data` disk for `aidlink.db`.

## 4. Railway / Heroku / Fly.io

- **`Procfile`** is already configured (`web: node backend/src/server.js`).
- Set environment variables:
  - `NODE_ENV=production`
  - `AIDLINK_JWT_SECRET=<long-random-string>`
  - *(Optional)* `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (see [FIREBASE_SETUP.md](backend/docs/FIREBASE_SETUP.md)).

## 5. Production Checklist
- Rotate the default demo passwords before exposing AidLink publicly.
- Set a strong random `AIDLINK_JWT_SECRET` (at least 32 characters).
- Back up `backend/data/aidlink.db` and `backend/uploads/` regularly (or sync to Cloud Firestore via `npm --prefix backend run firebase:seed`).
- Serve behind HTTPS (automatic on Render, Railway, Fly.io, or a reverse proxy like Caddy/Nginx).
