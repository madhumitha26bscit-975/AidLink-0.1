import { Router } from 'express';
import { safeJsonParse } from '../db.js';
import {
  LEGAL_CATEGORIES,
  cleanString,
  parsePositiveInt,
  slugify,
  validateStringArray,
} from '../validators.js';

export function createAdminRouter(db, authMw) {
  const router = Router();
  router.use(authMw.requireRole('admin'));

  router.get('/overview', (_req, res) => {
    const totals = {
      requests: db.prepare('SELECT COUNT(*) AS c FROM aid_requests').get().c,
      open_requests: db
        .prepare("SELECT COUNT(*) AS c FROM aid_requests WHERE status NOT IN ('resolved', 'closed')")
        .get().c,
      urgent_requests: db
        .prepare("SELECT COUNT(*) AS c FROM aid_requests WHERE urgency = 'urgent' AND status NOT IN ('resolved', 'closed')")
        .get().c,
      resolved_requests: db
        .prepare("SELECT COUNT(*) AS c FROM aid_requests WHERE status IN ('resolved', 'closed')")
        .get().c,
      guides: db.prepare('SELECT COUNT(*) AS c FROM rights_guides').get().c,
      clinics: db.prepare('SELECT COUNT(*) AS c FROM legal_clinics').get().c,
      lawyers: db.prepare('SELECT COUNT(*) AS c FROM lawyers').get().c,
      users: db.prepare('SELECT COUNT(*) AS c FROM users').get().c,
      workshops: db.prepare('SELECT COUNT(*) AS c FROM workshops').get().c,
      eligibility_checks: db.prepare('SELECT COUNT(*) AS c FROM eligibility_checks').get().c,
    };

    const byStatus = db
      .prepare('SELECT status, COUNT(*) AS count FROM aid_requests GROUP BY status')
      .all();
    const byCategory = db
      .prepare('SELECT category, COUNT(*) AS count FROM aid_requests GROUP BY category ORDER BY count DESC')
      .all();
    const lawyers = db
      .prepare('SELECT id, name, specialty, city, pro_bono_available, cases_helped FROM lawyers ORDER BY name ASC')
      .all();
    const users = db
      .prepare('SELECT id, name, email, role, city, state, created_at FROM users ORDER BY id DESC LIMIT 50')
      .all();

    res.json({ totals, byStatus, byCategory, lawyers, users });
  });

  // Create a new rights guide
  router.post('/guides', (req, res) => {
    const title = cleanString(req.body?.title, 180);
    const category = cleanString(req.body?.category, 80);
    const summary = cleanString(req.body?.summary, 800);
    const keyRights = validateStringArray(req.body?.key_rights, 12, 400);
    const actionSteps = validateStringArray(req.body?.action_steps, 12, 400);
    const documents = validateStringArray(req.body?.documents, 12, 200);
    const laws = validateStringArray(req.body?.laws, 12, 200);
    const helplines = validateStringArray(req.body?.helplines, 6, 20);
    const keywords = cleanString(req.body?.keywords, 300) || `${category} ${title}`.toLowerCase();
    const readMinutes = Math.min(30, Math.max(1, Number(req.body?.read_minutes) || 4));
    const isFeatured = req.body?.is_featured ? 1 : 0;

    if (title.length < 5 || !LEGAL_CATEGORIES.includes(category) || summary.length < 15) {
      return res.status(400).json({ error: 'Valid title, category, and summary (15+ chars) are required.' });
    }

    let slug = slugify(title) || `guide-${Date.now()}`;
    if (db.prepare('SELECT id FROM rights_guides WHERE slug = ?').get(slug)) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const result = db
      .prepare(
        `INSERT INTO rights_guides (
          slug, title, category, summary, key_rights_json, action_steps_json,
          documents_json, laws_json, helplines_json, keywords, read_minutes, is_featured
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        slug, title, category, summary,
        JSON.stringify(keyRights), JSON.stringify(actionSteps), JSON.stringify(documents),
        JSON.stringify(laws), JSON.stringify(helplines), keywords, readMinutes, isFeatured
      );

    const row = db.prepare('SELECT * FROM rights_guides WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({
      guide: {
        ...row,
        key_rights: safeJsonParse(row.key_rights_json, []),
        action_steps: safeJsonParse(row.action_steps_json, []),
        documents: safeJsonParse(row.documents_json, []),
        laws: safeJsonParse(row.laws_json, []),
        helplines: safeJsonParse(row.helplines_json, []),
        is_featured: Boolean(row.is_featured),
      },
    });
  });

  router.delete('/guides/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid guide ID.' });
    const info = db.prepare('DELETE FROM rights_guides WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Guide not found.' });
    res.json({ deleted: true, id });
  });

  // Add a legal clinic
  router.post('/clinics', (req, res) => {
    const name = cleanString(req.body?.name, 160);
    const type = cleanString(req.body?.type, 80) || 'Community Clinic';
    const city = cleanString(req.body?.city, 80);
    const state = cleanString(req.body?.state, 80);
    const address = cleanString(req.body?.address, 260);
    const phone = cleanString(req.body?.phone, 40);
    const email = cleanString(req.body?.email, 120);
    const hours = cleanString(req.body?.hours, 120) || 'Mon–Fri, 10:00 AM – 5:00 PM';
    const services = validateStringArray(req.body?.services, 10, 100);
    const languages = validateStringArray(req.body?.languages, 10, 40);

    if (!name || !city || !state || !address || !phone) {
      return res.status(400).json({ error: 'Name, city, state, address, and phone are required.' });
    }

    const result = db
      .prepare(
        `INSERT INTO legal_clinics (name, type, city, state, address, phone, email, hours, services_json, languages_json, verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(name, type, city, state, address, phone, email, hours, JSON.stringify(services), JSON.stringify(languages));

    const clinic = db.prepare('SELECT * FROM legal_clinics WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({
      clinic: {
        ...clinic,
        services: safeJsonParse(clinic.services_json, []),
        languages: safeJsonParse(clinic.languages_json, []),
        verified: true,
      },
    });
  });

  // Add a workshop
  router.post('/workshops', (req, res) => {
    const title = cleanString(req.body?.title, 160);
    const category = cleanString(req.body?.category, 80);
    const mode = ['Online', 'In-Person', 'Hybrid'].includes(req.body?.mode) ? req.body.mode : 'Online';
    const venue = cleanString(req.body?.venue, 180);
    const city = cleanString(req.body?.city, 80) || 'Online';
    const eventDate = cleanString(req.body?.event_date, 20);
    const eventTime = cleanString(req.body?.event_time, 40) || '6:00 PM IST';
    const host = cleanString(req.body?.host, 120);
    const capacity = Math.max(5, Math.min(2000, Number(req.body?.capacity) || 80));
    const description = cleanString(req.body?.description, 800);

    if (!title || !venue || !eventDate || !host || !description) {
      return res.status(400).json({ error: 'Title, venue, event date, host, and description are required.' });
    }

    const result = db
      .prepare(
        `INSERT INTO workshops (title, category, mode, venue, city, event_date, event_time, host, capacity, registered_count, description)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
      )
      .run(title, category || 'General Legal Awareness', mode, venue, city, eventDate, eventTime, host, capacity, description);

    const workshop = db.prepare('SELECT * FROM workshops WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ workshop });
  });

  return router;
}
