# Firebase Cloud Firestore Setup Guide for AidLink

AidLink includes a ready-to-use **Firebase Admin SDK + Cloud Firestore** integration layer, security rules, composite indexes, and a one-command seed/sync script.

> **Security Note:** Never commit your `.env` file or Firebase service account JSON key to Git. Both are already ignored in `.gitignore`.

## Option 1 — Connect to a Live Firebase Project (Recommended)

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a project (e.g., `aidlink-app`).
2. Navigate to **Build → Firestore Database → Create Database**, select a region (e.g., `asia-south1` Mumbai), and start in **production mode**.
3. Open **Project Settings → Service accounts → Generate new private key**, download the JSON file, and save it to:
   ```text
   backend/firebase-service-account.json
   ```
4. Create a `.env` file (or set environment variables in PowerShell):
   ```powershell
   $env:FIREBASE_SERVICE_ACCOUNT_PATH="./backend/firebase-service-account.json"
   ```
5. Push AidLink's complete dataset (users, guides, awareness topics, 12 directory organisations, lawyers, templates, workshops, helplines, announcements, requests, messages, bookmarks) into Cloud Firestore:
   ```powershell
   npm.cmd --prefix backend run firebase:seed
   ```
6. Deploy the hardened security rules & indexes (requires Firebase CLI):
   ```powershell
   npx.cmd -y firebase-tools@latest login
   npx.cmd -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes --project <your-project-id>
   ```
7. Start AidLink and verify live status at **`http://localhost:4000/api/firebase/status`** or from **Admin Console → Sync to Firestore** (`POST /api/firebase/sync`).

## Option 2 — Local Firestore Emulator (Zero Cloud Account Needed)

```powershell
npx.cmd -y firebase-tools@latest emulators:start --only firestore
```
Then in another terminal:
```powershell
$env:FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
$env:FIREBASE_PROJECT_ID="aidlink-local-emulator"
npm.cmd --prefix backend run firebase:seed
node backend/src/server.js
```

## Firestore Collections Layout

- `users/{userId}` — citizen, lawyer, and admin profiles
- `users/{userId}/bookmarks/{guideId}` — saved rights guides
- `rights_guides/{slug}` — step-by-step legal guides
- `awareness_topics/{slug}` — Fundamental Rights, Citizens' Rights & Essential Laws
- `legal_clinics/{id}` — Legal Aid Centers, NGOs & Legal Service Organisations
- `lawyers/{id}` — pro-bono advocates
- `aid_requests/{id}` + `messages/{messageId}` — assistance requests & case threads
- `eligibility_checks/{id}` — self-check history
- `document_templates/{slug}` — notice builder templates
- `workshops/{id}` & `workshop_registrations/{id}`
- `helplines/{number}`
- `announcements/{id}`
- `password_resets/{id}` — backend Admin SDK only (denied to all clients)
