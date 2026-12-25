import { Router } from 'express';
import { runTransaction } from '../db.js';
import { cleanString, isValidEmail, parsePositiveInt } from '../validators.js';

export function createWorkshopsRouter(db, authMw) {
  const router = Router();

  router.get('/', authMw.optionalAuth, (req, res) => {
    const rows = db.prepare('SELECT * FROM workshops ORDER BY event_date ASC').all();

    let registeredIds = new Set();
    if (req.user) {
      const regs = db
        .prepare('SELECT workshop_id FROM workshop_registrations WHERE user_id = ? OR LOWER(attendee_email) = LOWER(?)')
        .all(req.user.id, req.user.email);
      registeredIds = new Set(regs.map((r) => r.workshop_id));
    }

    const workshops = rows.map((w) => ({
      ...w,
      seats_left: Math.max(0, w.capacity - w.registered_count),
      is_registered: registeredIds.has(w.id),
    }));

    res.json({ workshops });
  });

  router.post('/:id/register', authMw.optionalAuth, (req, res) => {
    const workshopId = parsePositiveInt(req.params.id);
    if (!workshopId) return res.status(400).json({ error: 'Invalid workshop ID.' });

    const name = cleanString(req.body?.attendee_name || req.user?.name || '', 100);
    const email = cleanString(req.body?.attendee_email || req.user?.email || '', 160).toLowerCase();

    if (name.length < 2) {
      return res.status(400).json({ error: 'Please provide your name to RSVP.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    try {
      const updated = runTransaction(db, () => {
        const workshop = db.prepare('SELECT * FROM workshops WHERE id = ?').get(workshopId);
        if (!workshop) {
          throw Object.assign(new Error('Workshop not found.'), { status: 404 });
        }
        const already = db
          .prepare('SELECT id FROM workshop_registrations WHERE workshop_id = ? AND LOWER(attendee_email) = LOWER(?)')
          .get(workshopId, email);
        if (already) {
          throw Object.assign(new Error('You are already registered for this workshop.'), { status: 409 });
        }
        if (workshop.registered_count >= workshop.capacity) {
          throw Object.assign(new Error('This workshop is currently at full capacity.'), { status: 409 });
        }

        db.prepare(
          'INSERT INTO workshop_registrations (workshop_id, user_id, attendee_name, attendee_email) VALUES (?, ?, ?, ?)'
        ).run(workshopId, req.user ? req.user.id : null, name, email);

        db.prepare('UPDATE workshops SET registered_count = registered_count + 1 WHERE id = ?').run(workshopId);

        return db.prepare('SELECT * FROM workshops WHERE id = ?').get(workshopId);
      });

      res.status(201).json({
        message: 'RSVP confirmed! We have saved your seat.',
        workshop: {
          ...updated,
          seats_left: Math.max(0, updated.capacity - updated.registered_count),
          is_registered: true,
        },
      });
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message || 'Could not complete registration.' });
    }
  });

  return router;
}
