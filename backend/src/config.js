import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const BACKEND_ROOT = path.resolve(__dirname, '..');
export const PROJECT_ROOT = path.resolve(BACKEND_ROOT, '..');

// Ensure data & upload directories exist
export const DATA_DIR = path.join(BACKEND_ROOT, 'data');
export const UPLOAD_DIR = path.join(BACKEND_ROOT, 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Persist a generated dev secret locally so tokens survive server restarts
const SECRET_FILE = path.join(DATA_DIR, '.jwt-secret');
function loadOrCreateSecret() {
  if (process.env.AIDLINK_JWT_SECRET && process.env.AIDLINK_JWT_SECRET.length >= 16) {
    return process.env.AIDLINK_JWT_SECRET;
  }
  if (fs.existsSync(SECRET_FILE)) {
    const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
  return generated;
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  dbPath: process.env.AIDLINK_DB_PATH || path.join(DATA_DIR, 'aidlink.db'),
  jwtSecret: loadOrCreateSecret(),
  tokenTtlSeconds: 60 * 60 * 24 * 7, // 7 days
  allowedOrigins: (
    process.env.ALLOWED_ORIGINS ||
    'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4000,http://127.0.0.1:4000,http://localhost,https://localhost,capacitor://localhost,http://10.110.80.234:4000'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  frontendDistDir: path.join(PROJECT_ROOT, 'frontend', 'dist'),
  uploadDir: UPLOAD_DIR,
  maxUploadBytes: 5 * 1024 * 1024, // 5 MB
};
