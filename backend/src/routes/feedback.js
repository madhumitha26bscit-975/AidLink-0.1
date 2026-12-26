import { Router } from 'express';
import { notifyAdmins } from '../notifications.js';
import { cleanString, isValidEmail, parsePositiveInt } from '../validators.js';

const ALLOWED_KINDS = ['review', 'suggestion'];
const ALLOWED_CATEGORIES = [
  'Overall Experience',
  'Legal Awareness',
  'Legal Aid Directory',
  'Assistance Requests',
  'Notice Builder',
  'Dashboard & Navigation',
];

export function createFeedbackRouter(db, authMw) {
  const router = Router();

  // Public list of reviews & suggestions (emails stripped for privacy)
  router.get('/', (req, res) => {
    const kind = cleanString(req.query.kind, 20);
    const category = cleanString(req.query.category, 60);

    const clauses = [];
    const params = [];
    if (kind && kind !== 'all' && ALLOWED_KINDS.includes(kind)) {
      clauses.push('kind = ?');
      params.push(kind);
    }
    if (category && category !== 'All' && category !== 'all') {
      clauses.push('category = ?');
      params.push(category);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT id, user_id, author_name, kind, category, rating, title, message, created_at
         FROM feedback ${where} ORDER BY created_at DESC, id DESC LIMIT 100`
      )
      .all(...params);

    const items = rows.map((r) => ({
      id: r.id,
      author_name: r.author_name,
      verified_member: Boolean(r.user_id),
      kind: r.kind,
      category: r.category,
      rating: r.rating,
      title: r.title,
      message: r.message,
      created_at: r.created_at,
    }));

    const allRows = db.prepare('SELECT kind, rating FROM feedback').all();
    const rated = allRows.filter((r) => r.kind === 'review' && r.rating >= 1 && r.rating <= 5);
    const avgRating = rated.length
      ? Math.round((rated.reduce((sum, r) => sum + r.rating, 0) / rated.length) * 10) / 10
      : 0;
    const rating_breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of rated) {
      rating_breakdown[r.rating] = (rating_breakdown[r.rating] || 0) + 1;
    }

    res.json({
      items,
      categories: ALLOWED_CATEGORIES,
      stats: {
        total: allRows.length,
        reviews_count: allRows.filter((r) => r.kind === 'review').length,
        suggestions_count: allRows.filter((r) => r.kind === 'suggestion').length,
        average_rating: avgRating,
        rating_breakdown,
      },
    });
  });

  // Public submission (works signed-in OR anonymous)
  router.post('/', authMw.optionalAuth, (req, res) => {
    const authorName = cleanString(req.body?.author_name || req.user?.name || '', 100);
    const authorEmail = cleanString(req.body?.author_email || req.user?.email || '', 160).toLowerCase();
    const kind = ALLOWED_KINDS.includes(req.body?.kind) ? req.body.kind : 'review';
    const category = ALLOWED_CATEGORIES.includes(req.body?.category) ? req.body.category : 'Overall Experience';
    const title = cleanString(req.body?.title, 140);
    const message = cleanString(req.body?.message, 1500);
    const rawRating = req.body?.rating !== undefined && req.body?.rating !== null && req.body?.rating !== ''
      ? Number(req.body.rating)
      : null;

    if (authorName.length < 2) {
      return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
    }
    if (authorEmail && !isValidEmail(authorEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address or leave it blank.' });
    }
    if (kind === 'review' && (!Number.isInteger(rawRating) || rawRating < 1 || rawRating > 5)) {
      return res.status(400).json({ error: 'Please choose a star rating from 1 to 5 for your review.' });
    }
    if (title.length < 4) {
      return res.status(400).json({ error: 'Please enter a short headline (at least 4 characters).' });
    }
    if (message.length < 10) {
      return res.status(400).json({ error: 'Please share at least 10 characters in your message.' });
    }

    const ratingVal = kind === 'review' ? rawRating : rawRating >= 1 && rawRating <= 5 ? Math.round(rawRating) : null;

    const info = db
      .prepare(
        `INSERT INTO feedback (user_id, author_name, author_email, kind, category, rating, title, message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(req.user ? req.user.id : null, authorName, authorEmail, kind, category, ratingVal, title, message);

    notifyAdmins(db, {
      type: 'system',
      title: `New ${kind}: ${title}`,
      body: `${authorName} submitted a ${kind} under ${category}${ratingVal ? ` (${ratingVal}/5)` : ''}.`,
      targetPage: 'admin',
      targetId: info.lastInsertRowid,
    });

    const created = db
      .prepare(
        `SELECT id, user_id, author_name, kind, category, rating, title, message, created_at
         FROM feedback WHERE id = ?`
      )
      .get(info.lastInsertRowid);

    res.status(201).json({
      message: kind === 'review' ? 'Thank you for your review!' : 'Thank you for sharing your suggestion!',
      item: {
        id: created.id,
        author_name: created.author_name,
        verified_member: Boolean(created.user_id),
        kind: created.kind,
        category: created.category,
        rating: created.rating,
        title: created.title,
        message: created.message,
        created_at: created.created_at,
      },
    });
  });

  // Admin moderation delete
  router.delete('/:id', authMw.requireRole('admin'), (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid feedback ID.' });
    const info = db.prepare('DELETE FROM feedback WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Feedback entry not found.' });
    res.json({ deleted: true, id });
  });

  return router;
}
