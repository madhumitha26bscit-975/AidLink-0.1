export const LEGAL_CATEGORIES = [
  'Housing & Tenancy',
  'Workplace & Wages',
  'Family & Domestic Safety',
  'Consumer Rights',
  'Cyber & Online Fraud',
  'Arrest, Police & Bail',
  'RTI & Civic Governance',
  'Senior Citizens & Disability',
];

export const REQUEST_STATUSES = [
  'submitted',
  'under_review',
  'assigned',
  'in_progress',
  'resolved',
  'closed',
];

export const URGENCY_LEVELS = ['urgent', 'high', 'normal'];

export function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function cleanString(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function parsePositiveInt(val) {
  const n = Number(val);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

export function validateStringArray(val, maxItems = 20, maxItemLen = 300) {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => cleanString(String(item || ''), maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}
