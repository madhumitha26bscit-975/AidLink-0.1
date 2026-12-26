const TOKEN_KEY = 'aidlink_auth_token';
const API_BASE_KEY = 'aidlink_api_base';
const DEFAULT_API_BASE = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function getApiBaseUrl() {
  try {
    const override = localStorage.getItem(API_BASE_KEY);
    if (override && /^https?:\/\//i.test(override.trim())) {
      return override.trim().replace(/\/+$/, '');
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_API_BASE;
}

export function resolveApiUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  const base = getApiBaseUrl();
  if (!base) return path;
  return `${base}${path.startsWith('/') ? '' : '/'}${path}`;
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore non-JSON error body
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

export async function downloadAttachment(requestId, attachmentId, filename) {
  const token = getStoredToken();
  const res = await fetch(
    resolveApiUrl(`/api/requests/${requestId}/attachments/${attachmentId}/download`),
    {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }
  );
  if (!res.ok) {
    throw new Error('Could not download file.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'attachment';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
