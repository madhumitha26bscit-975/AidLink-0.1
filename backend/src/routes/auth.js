import crypto from 'node:crypto';
import { Router } from 'express';
import { hashPassword, signToken, verifyPassword } from '../auth.js';
import { runTransaction } from '../db.js';
import { cleanString, isValidEmail } from '../validators.js';

function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map();
  return (req, res, next) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      const retrySec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({ error: message || 'Too many requests. Please try again later.' });
    }
    next();
  };
}

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

function checkPasswordStrength(password) {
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

export function createAuthRouter(db, config, authMw) {
  const router = Router();

  const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: config.nodeEnv === 'test' ? 100 : 12,
    message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
  });

  const resetLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: config.nodeEnv === 'test' ? 100 : 8,
    message: 'Too many password reset attempts. Please try again shortly.',
  });

  const publicUser = (u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    phone: u.phone || '',
    city: u.city || '',
    state: u.state || '',
    preferred_language: u.preferred_language || 'English',
    created_at: u.created_at,
  });

  router.post('/register', loginLimiter, (req, res) => {
    const name = cleanString(req.body?.name, 100);
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const phone = cleanString(req.body?.phone, 30);
    const rawLocation = cleanString(req.body?.location, 120);
    const city = cleanString(req.body?.city, 80) || rawLocation;
    const state = cleanString(req.body?.state, 80);
    const preferredLanguage = cleanString(req.body?.preferred_language, 40) || 'English';

    if (name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (phone) {
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) {
        return res.status(400).json({ error: 'Please enter a valid mobile number (10 to 15 digits).' });
      }
    } else if (req.body?.require_contact === true) {
      return res.status(400).json({ error: 'Please enter your mobile number.' });
    }
    if (req.body?.require_contact === true && !city) {
      return res.status(400).json({ error: 'Please enter your location (city or area).' });
    }
    const pwErr = checkPasswordStrength(password);
    if (pwErr) {
      return res.status(400).json({ error: pwErr });
    }

    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const { hash, salt } = hashPassword(password);
    // Public registration always assigns 'citizen' role for security
    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, password_salt, role, phone, city, state, preferred_language, token_version)
         VALUES (?, ?, ?, ?, 'citizen', ?, ?, ?, ?, 0)`
      )
      .run(name, email, hash, salt, phone, city, state, preferredLanguage);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    const token = signToken(
      { sub: user.id, role: user.role, tv: user.token_version ?? 0 },
      config.jwtSecret,
      config.tokenTtlSeconds
    );
    res.status(201).json({ token, user: publicUser(user) });
  });

  router.post('/login', loginLimiter, (req, res) => {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    // Use generic message to prevent email enumeration
    if (!user || !verifyPassword(password, user.password_hash, user.password_salt)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(
      { sub: user.id, role: user.role, tv: user.token_version ?? 0 },
      config.jwtSecret,
      config.tokenTtlSeconds
    );
    res.json({ token, user: publicUser(user) });
  });

  // Forgot password — always returns generic 200 to prevent account enumeration
  router.post('/forgot-password', resetLimiter, (req, res) => {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const genericMessage =
      'If an account matches that email, a single-use password reset token has been generated. It expires in 15 minutes.';

    const user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.json({ message: genericMessage });
    }

    // Generate cryptographically secure 24-byte hex token (only its SHA-256 hash is stored)
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    runTransaction(db, () => {
      // Invalidate previous unused tokens for this user
      db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL").run(
        user.id
      );
      db.prepare(
        'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)'
      ).run(user.id, tokenHash, expiresAt);
    });

    if (config.nodeEnv !== 'production') {
      console.log(`[AidLink Dev Reset] Password reset token for ${user.email}: ${rawToken}`);
      return res.json({
        message: genericMessage,
        dev_reset_token: rawToken,
        expires_in_minutes: 15,
        delivery_mode: 'local_preview',
      });
    }

    return res.json({ message: genericMessage, expires_in_minutes: 15 });
  });

  // Reset password with single-use token + revoke previous JWT sessions
  router.post('/reset-password', resetLimiter, (req, res) => {
    const rawToken = cleanString(req.body?.token, 128);
    const newPassword = typeof req.body?.new_password === 'string' ? req.body.new_password : '';

    if (rawToken.length < 16) {
      return res.status(400).json({ error: 'Invalid or missing password reset token.' });
    }
    const pwErr = checkPasswordStrength(newPassword);
    if (pwErr) {
      return res.status(400).json({ error: pwErr });
    }

    const tokenHash = hashResetToken(rawToken);
    const resetRow = db
      .prepare('SELECT * FROM password_resets WHERE token_hash = ? AND used_at IS NULL')
      .get(tokenHash);

    if (!resetRow) {
      return res.status(400).json({ error: 'This reset token is invalid or has already been used.' });
    }
    if (new Date(resetRow.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'This reset token has expired. Please request a new one.' });
    }

    const { hash, salt } = hashPassword(newPassword);

    runTransaction(db, () => {
      db.prepare(
        'UPDATE users SET password_hash = ?, password_salt = ?, token_version = COALESCE(token_version, 0) + 1 WHERE id = ?'
      ).run(hash, salt, resetRow.user_id);

      db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL").run(
        resetRow.user_id
      );
    });

    res.json({
      message: 'Your password has been updated securely. Please sign in with your new password.',
    });
  });

  router.get('/me', authMw.requireAuth, (req, res) => {
    const lawyerProfile = db
      .prepare('SELECT id, bar_id, specialty, verified, pro_bono_available FROM lawyers WHERE user_id = ?')
      .get(req.user.id);
    res.json({ user: publicUser(req.user), lawyerProfile: lawyerProfile || null });
  });

  router.patch('/me', authMw.requireAuth, (req, res) => {
    const name = cleanString(req.body?.name, 100) || req.user.name;
    const phone = req.body?.phone !== undefined ? cleanString(req.body.phone, 30) : req.user.phone;
    const city = req.body?.city !== undefined ? cleanString(req.body.city, 80) : req.user.city;
    const state = req.body?.state !== undefined ? cleanString(req.body.state, 80) : req.user.state;
    const preferredLanguage =
      req.body?.preferred_language !== undefined
        ? cleanString(req.body.preferred_language, 40)
        : req.user.preferred_language;

    db.prepare(
      `UPDATE users SET name = ?, phone = ?, city = ?, state = ?, preferred_language = ? WHERE id = ?`
    ).run(name, phone, city, state, preferredLanguage, req.user.id);

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({ user: publicUser(updated) });
  });

  return router;
}
