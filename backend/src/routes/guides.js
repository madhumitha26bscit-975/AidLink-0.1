import { Router } from 'express';
import { safeJsonParse } from '../db.js';
import { cleanString, parsePositiveInt } from '../validators.js';

function formatGuide(row, bookmarkedIds = new Set()) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    summary: row.summary,
    key_rights: safeJsonParse(row.key_rights_json, []),
    action_steps: safeJsonParse(row.action_steps_json, []),
    documents: safeJsonParse(row.documents_json, []),
    laws: safeJsonParse(row.laws_json, []),
    helplines: safeJsonParse(row.helplines_json, []),
    read_minutes: row.read_minutes,
    is_featured: Boolean(row.is_featured),
    is_bookmarked: bookmarkedIds.has(row.id),
    updated_at: row.updated_at,
  };
}

export function createGuidesRouter(db, authMw) {
  const router = Router();

  function getBookmarkSet(user) {
    if (!user) return new Set();
    const rows = db.prepare('SELECT guide_id FROM bookmarks WHERE user_id = ?').all(user.id);
    return new Set(rows.map((r) => r.guide_id));
  }

  router.get('/', authMw.optionalAuth, (req, res) => {
    const q = cleanString(req.query.q, 120).toLowerCase();
    const category = cleanString(req.query.category, 80);
    const featured = req.query.featured === '1' || req.query.featured === 'true';
    const bookmarkedOnly = req.query.bookmarked === '1' || req.query.bookmarked === 'true';

    const clauses = [];
    const params = [];

    if (category && category !== 'All') {
      clauses.push('category = ?');
      params.push(category);
    }
    if (featured) {
      clauses.push('is_featured = 1');
    }
    if (q) {
      clauses.push('(LOWER(title) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(keywords) LIKE ? OR LOWER(category) LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM rights_guides ${where} ORDER BY is_featured DESC, id ASC`)
      .all(...params);

    const bookmarkedIds = getBookmarkSet(req.user);
    let items = rows.map((r) => formatGuide(r, bookmarkedIds));
    if (bookmarkedOnly) {
      if (!req.user) {
        return res.status(401).json({ error: 'Sign in to view saved bookmarks.' });
      }
      items = items.filter((g) => g.is_bookmarked);
    }

    const categories = db
      .prepare('SELECT DISTINCT category FROM rights_guides ORDER BY category ASC')
      .all()
      .map((r) => r.category);

    res.json({ guides: items, categories, total: items.length });
  });

  router.get('/helplines', (_req, res) => {
    const helplines = db.prepare('SELECT * FROM helplines ORDER BY id ASC').all();
    res.json({ helplines });
  });

  router.get('/:idOrSlug', authMw.optionalAuth, (req, res) => {
    const val = req.params.idOrSlug;
    const id = parsePositiveInt(val);
    const row = id
      ? db.prepare('SELECT * FROM rights_guides WHERE id = ?').get(id)
      : db.prepare('SELECT * FROM rights_guides WHERE slug = ?').get(val);

    if (!row) {
      return res.status(404).json({ error: 'Rights guide not found.' });
    }
    const bookmarkedIds = getBookmarkSet(req.user);
    res.json({ guide: formatGuide(row, bookmarkedIds) });
  });

  router.post('/:id/bookmark', authMw.requireAuth, (req, res) => {
    const guideId = parsePositiveInt(req.params.id);
    if (!guideId) return res.status(400).json({ error: 'Invalid guide ID.' });

    const guide = db.prepare('SELECT id FROM rights_guides WHERE id = ?').get(guideId);
    if (!guide) return res.status(404).json({ error: 'Rights guide not found.' });

    const existing = db
      .prepare('SELECT id FROM bookmarks WHERE user_id = ? AND guide_id = ?')
      .get(req.user.id, guideId);

    if (existing) {
      db.prepare('DELETE FROM bookmarks WHERE id = ?').run(existing.id);
      return res.json({ bookmarked: false, guide_id: guideId });
    } else {
      db.prepare('INSERT INTO bookmarks (user_id, guide_id) VALUES (?, ?)').run(req.user.id, guideId);
      return res.status(201).json({ bookmarked: true, guide_id: guideId });
    }
  });

  return router;
}
