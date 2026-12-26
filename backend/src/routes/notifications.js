import { Router } from 'express';
import { parsePositiveInt } from '../validators.js';

export function createNotificationsRouter(db, authMw) {
  const router = Router();
  router.use(authMw.requireAuth);

  router.get('/', (req, res) => {
    const unreadOnly = req.query.unread === '1' || req.query.unread === 'true';
    const sql = unreadOnly
      ? 'SELECT * FROM notifications WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC, id DESC LIMIT 40'
      : 'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 40';

    const rows = db.prepare(sql).all(req.user.id);
    const unread_count = db
      .prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(req.user.id).c;

    res.json({
      notifications: rows.map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
      unread_count,
    });
  });

  router.patch('/:id/read', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid notification ID.' });

    const info = db
      .prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);

    if (info.changes === 0) return res.status(404).json({ error: 'Notification not found.' });

    const unread_count = db
      .prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(req.user.id).c;

    res.json({ updated: true, id, unread_count });
  });

  router.post('/read-all', (req, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(req.user.id);
    res.json({ updated: true, unread_count: 0 });
  });

  router.delete('/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid notification ID.' });

    const info = db.prepare('DELETE FROM notifications WHERE id = ? AND user_id = ?').run(id, req.user.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Notification not found.' });

    const unread_count = db
      .prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(req.user.id).c;

    res.json({ deleted: true, id, unread_count });
  });

  return router;
}
