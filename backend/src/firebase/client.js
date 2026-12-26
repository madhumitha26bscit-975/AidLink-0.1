import fs from 'node:fs';
import path from 'node:path';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

let cachedState = null;

function resolveCredentials() {
  const emulatorHost = (process.env.FIRESTORE_EMULATOR_HOST || '').trim();
  const projectId = (process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '').trim();
  const saPath = (process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '').trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY || '';
  const gacPath = (process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim();

  if (emulatorHost) {
    return {
      configured: true,
      mode: 'emulator',
      projectId: projectId || 'aidlink-local-emulator',
      emulatorHost,
      credential: null,
    };
  }

  if (saPath) {
    const resolved = path.resolve(saPath);
    if (!fs.existsSync(resolved)) {
      return {
        configured: false,
        mode: 'unconfigured',
        projectId: null,
        reason: `Service account JSON file not found at ${resolved}`,
      };
    }
    const json = JSON.parse(fs.readFileSync(resolved, 'utf8'));
    return {
      configured: true,
      mode: 'service_account_file',
      projectId: json.project_id || projectId,
      credential: cert(json),
    };
  }

  if (projectId && clientEmail && privateKeyRaw) {
    return {
      configured: true,
      mode: 'env_credentials',
      projectId,
      credential: cert({
        projectId,
        clientEmail,
        privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
      }),
    };
  }

  if (gacPath && fs.existsSync(path.resolve(gacPath))) {
    const json = JSON.parse(fs.readFileSync(path.resolve(gacPath), 'utf8'));
    return {
      configured: true,
      mode: 'google_application_credentials',
      projectId: json.project_id || projectId,
      credential: cert(json),
    };
  }

  return {
    configured: false,
    mode: 'unconfigured',
    projectId: null,
    reason:
      'Set FIREBASE_SERVICE_ACCOUNT_PATH (or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY, or FIRESTORE_EMULATOR_HOST) in your .env file to activate live Cloud Firestore.',
  };
}

export function getFirebaseState() {
  if (cachedState) return cachedState;

  const creds = resolveCredentials();
  if (!creds.configured) {
    cachedState = {
      configured: false,
      mode: 'unconfigured',
      projectId: null,
      databaseId: process.env.FIRESTORE_DATABASE_ID || '(default)',
      db: null,
      reason: creds.reason,
    };
    return cachedState;
  }

  try {
    const appName = 'aidlink-admin';
    const existing = getApps().find((a) => a.name === appName);
    const app =
      existing ||
      initializeApp(
        creds.credential
          ? { credential: creds.credential, projectId: creds.projectId }
          : { projectId: creds.projectId },
        appName
      );

    const databaseId = process.env.FIRESTORE_DATABASE_ID || '(default)';
    const db = databaseId === '(default)' ? getFirestore(app) : getFirestore(app, databaseId);

    cachedState = {
      configured: true,
      mode: creds.mode,
      projectId: creds.projectId,
      databaseId,
      emulatorHost: creds.emulatorHost || null,
      db,
      reason: null,
    };
    return cachedState;
  } catch (err) {
    cachedState = {
      configured: false,
      mode: 'error',
      projectId: creds.projectId || null,
      databaseId: process.env.FIRESTORE_DATABASE_ID || '(default)',
      db: null,
      reason: err?.message || 'Failed to initialize Firebase Admin SDK.',
    };
    return cachedState;
  }
}

export function resetFirebaseStateCache() {
  cachedState = null;
}

export function getFirestoreDb() {
  return getFirebaseState().db;
}
