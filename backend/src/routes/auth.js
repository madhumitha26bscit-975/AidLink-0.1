import { Router } from 'express';
import { hashPassword, signToken, verifyPassword } from '../auth.js';
import { cleanString, isValidEmail } from '../validators.js';

export function createAuthRouter(db, config, authMw) {
  const router = Router();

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

  router.post('/register', (req, res) => {
    const name = cleanString(req.body?.name, 100);
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const phone = cleanString(req.body?.phone, 30);
    const city = cleanString(req.body?.city, 80);
    const state = cleanString(req.body?.state, 80);
    const preferredLanguage = cleanString(req.body?.preferred_language, 40) || 'English';

    if (name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const { hash, salt } = hashPassword(password);
    // Public registration always assigns 'citizen' role for security
    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, password_salt, role, phone, city, state, preferred_language)
         VALUES (?, ?, ?, ?, 'citizen', ?, ?, ?, ?)`
      )
      .run(name, email, hash, salt, phone, city, state, preferredLanguage);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    const token = signToken({ sub: user.id, role: user.role }, config.jwtSecret, config.tokenTtlSeconds);
    res.status(201).json({ token, user: publicUser(user) });
  });

  router.post('/login', (req, res) => {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !verifyPassword(password, user.password_hash, user.password_salt)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken({ sub: user.id, role: user.role }, config.jwtSecret, config.tokenTtlSeconds);
    res.json({ token, user: publicUser(user) });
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
