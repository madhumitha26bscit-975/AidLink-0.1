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

export const STAGE_TO_STATUSES = {
  pending: ['submitted', 'under_review'],
  in_progress: ['assigned', 'in_progress'],
  completed: ['resolved', 'closed'],
};

export function mapStatusToStage(status) {
  if (['resolved', 'closed'].includes(status)) {
    return { status_stage: 'completed', status_stage_label: 'Completed' };
  }
  if (['assigned', 'in_progress'].includes(status)) {
    return { status_stage: 'in_progress', status_stage_label: 'In Progress' };
  }
  return { status_stage: 'pending', status_stage_label: 'Pending' };
}

export const URGENCY_LEVELS = ['urgent', 'high', 'normal'];

export function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function cleanString(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  // Strip ASCII control characters (except tab/newline/carriage return) and trim
  return val.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim().slice(0, maxLen);
}

export function isValidPhone(phone) {
  if (typeof phone !== 'string') return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function checkPasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one special character.';
  return null;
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
