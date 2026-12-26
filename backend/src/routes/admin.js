import { Router } from 'express';
import { safeJsonParse } from '../db.js';
import {
  LEGAL_CATEGORIES,
  cleanString,
  parsePositiveInt,
  slugify,
  validateStringArray,
} from '../validators.js';

const ALLOWED_ROLES = ['citizen', 'lawyer', 'admin'];
const ALLOWED_ORG_CATEGORIES = ['legal_aid_center', 'ngo', 'legal_service_org'];
const ALLOWED_AWARENESS_GROUPS = ['fundamental_rights', 'citizens_rights', 'essential_laws'];
const ALLOWED_ANN_PRIORITIES = ['urgent', 'important', 'info'];

export function createAdminRouter(db, authMw) {
  const router = Router();
  router.use(authMw.requireRole('admin'));

  // ==================== OVERVIEW ====================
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
      announcements: db.prepare('SELECT COUNT(*) AS c FROM announcements').get().c,
      awareness_topics: db.prepare('SELECT COUNT(*) AS c FROM awareness_topics').get().c,
      eligibility_checks: db.prepare('SELECT COUNT(*) AS c FROM eligibility_checks').get().c,
    };

    const byStatus = db
      .prepare('SELECT status, COUNT(*) AS count FROM aid_requests GROUP BY status')
      .all();
    const byCategory = db
      .prepare('SELECT category, COUNT(*) AS count FROM aid_requests GROUP BY category ORDER BY count DESC')
      .all();
    const lawyers = db
      .prepare('SELECT id, name, specialty, city, state, bar_id, pro_bono_available, cases_helped, verified FROM lawyers ORDER BY name ASC')
      .all();
    const users = db
      .prepare('SELECT id, name, email, role, phone, city, state, preferred_language, created_at FROM users ORDER BY id DESC LIMIT 100')
      .all();

    res.json({ totals, byStatus, byCategory, lawyers, users });
  });

  // ==================== USERS MANAGEMENT CRUD ====================
  router.get('/users', (req, res) => {
    const q = cleanString(req.query.q, 100).toLowerCase();
    const role = cleanString(req.query.role, 20);

    const clauses = [];
    const params = [];
    if (role && role !== 'all' && ALLOWED_ROLES.includes(role)) {
      clauses.push('role = ?');
      params.push(role);
    }
    if (q) {
      clauses.push('(LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(city) LIKE ? OR LOWER(phone) LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const users = db
      .prepare(`SELECT id, name, email, role, phone, city, state, preferred_language, created_at FROM users ${where} ORDER BY id DESC`)
      .all(...params);

    res.json({ users, total: users.length });
  });

  router.patch('/users/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid user ID.' });

    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'User not found.' });

    const nextRole = req.body?.role !== undefined ? cleanString(req.body.role, 20) : existing.role;
    if (!ALLOWED_ROLES.includes(nextRole)) {
      return res.status(400).json({ error: 'Invalid role. Allowed: citizen, lawyer, admin.' });
    }
    if (id === req.user.id && nextRole !== 'admin') {
      return res.status(400).json({ error: 'You cannot remove your own administrator role.' });
    }

    const name = req.body?.name !== undefined ? cleanString(req.body.name, 100) || existing.name : existing.name;
    const phone = req.body?.phone !== undefined ? cleanString(req.body.phone, 30) : existing.phone;
    const city = req.body?.city !== undefined ? cleanString(req.body.city, 80) : existing.city;
    const state = req.body?.state !== undefined ? cleanString(req.body.state, 80) : existing.state;
    const preferredLanguage =
      req.body?.preferred_language !== undefined
        ? cleanString(req.body.preferred_language, 40)
        : existing.preferred_language;

    db.prepare(
      `UPDATE users SET name = ?, role = ?, phone = ?, city = ?, state = ?, preferred_language = ? WHERE id = ?`
    ).run(name, nextRole, phone, city, state, preferredLanguage, id);

    const updated = db
      .prepare('SELECT id, name, email, role, phone, city, state, preferred_language, created_at FROM users WHERE id = ?')
      .get(id);
    res.json({ user: updated });
  });

  router.delete('/users/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid user ID.' });
    if (id === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own administrator account.' });
    }
    const info = db.prepare('DELETE FROM users WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'User not found.' });
    res.json({ deleted: true, id });
  });

  // ==================== RIGHTS GUIDES CRUD ====================
  const formatGuide = (row) => ({
    ...row,
    key_rights: safeJsonParse(row.key_rights_json, []),
    action_steps: safeJsonParse(row.action_steps_json, []),
    documents: safeJsonParse(row.documents_json, []),
    laws: safeJsonParse(row.laws_json, []),
    helplines: safeJsonParse(row.helplines_json, []),
    is_featured: Boolean(row.is_featured),
  });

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
    res.status(201).json({ guide: formatGuide(row) });
  });

  router.patch('/guides/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid guide ID.' });

    const existing = db.prepare('SELECT * FROM rights_guides WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Guide not found.' });

    const title = req.body?.title !== undefined ? cleanString(req.body.title, 180) : existing.title;
    const category = req.body?.category !== undefined ? cleanString(req.body.category, 80) : existing.category;
    const summary = req.body?.summary !== undefined ? cleanString(req.body.summary, 800) : existing.summary;
    const keyRightsJson = req.body?.key_rights !== undefined ? JSON.stringify(validateStringArray(req.body.key_rights, 12, 400)) : existing.key_rights_json;
    const actionStepsJson = req.body?.action_steps !== undefined ? JSON.stringify(validateStringArray(req.body.action_steps, 12, 400)) : existing.action_steps_json;
    const documentsJson = req.body?.documents !== undefined ? JSON.stringify(validateStringArray(req.body.documents, 12, 200)) : existing.documents_json;
    const lawsJson = req.body?.laws !== undefined ? JSON.stringify(validateStringArray(req.body.laws, 12, 200)) : existing.laws_json;
    const helplinesJson = req.body?.helplines !== undefined ? JSON.stringify(validateStringArray(req.body.helplines, 6, 20)) : existing.helplines_json;
    const keywords = req.body?.keywords !== undefined ? cleanString(req.body.keywords, 300) : existing.keywords;
    const readMinutes = req.body?.read_minutes !== undefined ? Math.min(30, Math.max(1, Number(req.body.read_minutes) || existing.read_minutes)) : existing.read_minutes;
    const isFeatured = req.body?.is_featured !== undefined ? (req.body.is_featured ? 1 : 0) : existing.is_featured;

    if (title.length < 5 || !LEGAL_CATEGORIES.includes(category) || summary.length < 15) {
      return res.status(400).json({ error: 'Valid title, category, and summary (15+ chars) are required.' });
    }

    db.prepare(
      `UPDATE rights_guides
       SET title = ?, category = ?, summary = ?, key_rights_json = ?, action_steps_json = ?,
           documents_json = ?, laws_json = ?, helplines_json = ?, keywords = ?, read_minutes = ?,
           is_featured = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      title, category, summary, keyRightsJson, actionStepsJson,
      documentsJson, lawsJson, helplinesJson, keywords, readMinutes, isFeatured, id
    );

    const updated = db.prepare('SELECT * FROM rights_guides WHERE id = ?').get(id);
    res.json({ guide: formatGuide(updated) });
  });

  router.delete('/guides/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid guide ID.' });
    const info = db.prepare('DELETE FROM rights_guides WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Guide not found.' });
    res.json({ deleted: true, id });
  });

  // ==================== LEGAL CLINICS / NGOS / ORGS CRUD ====================
  const formatClinic = (c) => ({
    ...c,
    services: safeJsonParse(c.services_json, []),
    languages: safeJsonParse(c.languages_json, []),
    verified: Boolean(c.verified),
  });

  router.post('/clinics', (req, res) => {
    const name = cleanString(req.body?.name, 160);
    const type = cleanString(req.body?.type, 80) || 'Legal Aid Center';
    const orgCategory = ALLOWED_ORG_CATEGORIES.includes(req.body?.org_category)
      ? req.body.org_category
      : 'legal_aid_center';
    const city = cleanString(req.body?.city, 80);
    const state = cleanString(req.body?.state, 80);
    const address = cleanString(req.body?.address, 260);
    const phone = cleanString(req.body?.phone, 40);
    const email = cleanString(req.body?.email, 120);
    const website = cleanString(req.body?.website, 200);
    const hours = cleanString(req.body?.hours, 120) || 'Mon–Fri, 10:00 AM – 5:00 PM';
    const services = validateStringArray(req.body?.services, 10, 100);
    const languages = validateStringArray(req.body?.languages, 10, 40);

    if (!name || !city || !state || !address || !phone) {
      return res.status(400).json({ error: 'Name, city, state, address, and phone are required.' });
    }

    const result = db
      .prepare(
        `INSERT INTO legal_clinics (name, type, org_category, city, state, address, phone, email, website, hours, services_json, languages_json, verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(name, type, orgCategory, city, state, address, phone, email, website, hours, JSON.stringify(services), JSON.stringify(languages));

    const clinic = db.prepare('SELECT * FROM legal_clinics WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ clinic: formatClinic(clinic) });
  });

  router.patch('/clinics/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid organisation ID.' });

    const existing = db.prepare('SELECT * FROM legal_clinics WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Organisation not found.' });

    const name = req.body?.name !== undefined ? cleanString(req.body.name, 160) : existing.name;
    const type = req.body?.type !== undefined ? cleanString(req.body.type, 80) : existing.type;
    const orgCategory = ALLOWED_ORG_CATEGORIES.includes(req.body?.org_category) ? req.body.org_category : existing.org_category;
    const city = req.body?.city !== undefined ? cleanString(req.body.city, 80) : existing.city;
    const state = req.body?.state !== undefined ? cleanString(req.body.state, 80) : existing.state;
    const address = req.body?.address !== undefined ? cleanString(req.body.address, 260) : existing.address;
    const phone = req.body?.phone !== undefined ? cleanString(req.body.phone, 40) : existing.phone;
    const email = req.body?.email !== undefined ? cleanString(req.body.email, 120) : existing.email;
    const website = req.body?.website !== undefined ? cleanString(req.body.website, 200) : existing.website;
    const hours = req.body?.hours !== undefined ? cleanString(req.body.hours, 120) : existing.hours;
    const servicesJson = req.body?.services !== undefined ? JSON.stringify(validateStringArray(req.body.services, 10, 100)) : existing.services_json;
    const languagesJson = req.body?.languages !== undefined ? JSON.stringify(validateStringArray(req.body.languages, 10, 40)) : existing.languages_json;
    const verified = req.body?.verified !== undefined ? (req.body.verified ? 1 : 0) : existing.verified;

    if (!name || !city || !state || !address || !phone) {
      return res.status(400).json({ error: 'Name, city, state, address, and phone are required.' });
    }

    db.prepare(
      `UPDATE legal_clinics
       SET name = ?, type = ?, org_category = ?, city = ?, state = ?, address = ?, phone = ?, email = ?, website = ?, hours = ?, services_json = ?, languages_json = ?, verified = ?
       WHERE id = ?`
    ).run(name, type, orgCategory, city, state, address, phone, email, website, hours, servicesJson, languagesJson, verified, id);

    const updated = db.prepare('SELECT * FROM legal_clinics WHERE id = ?').get(id);
    res.json({ clinic: formatClinic(updated) });
  });

  router.delete('/clinics/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid organisation ID.' });
    const info = db.prepare('DELETE FROM legal_clinics WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Organisation not found.' });
    res.json({ deleted: true, id });
  });

  // ==================== PRO-BONO LAWYERS CRUD ====================
  const formatLawyer = (l) => ({
    ...l,
    languages: safeJsonParse(l.languages_json, []),
    pro_bono_available: Boolean(l.pro_bono_available),
    verified: Boolean(l.verified),
  });

  router.post('/lawyers', (req, res) => {
    const name = cleanString(req.body?.name, 120);
    const barId = cleanString(req.body?.bar_id, 60);
    const specialty = cleanString(req.body?.specialty, 80);
    const city = cleanString(req.body?.city, 80);
    const state = cleanString(req.body?.state, 80);
    const experienceYears = Math.max(0, Math.min(70, Number(req.body?.experience_years) || 1));
    const languages = validateStringArray(req.body?.languages, 10, 40);
    const bio = cleanString(req.body?.bio, 600);
    const proBono = req.body?.pro_bono_available === false ? 0 : 1;

    if (!name || !barId || !specialty || !city || !state || !bio) {
      return res.status(400).json({ error: 'Name, Bar ID, specialty, city, state, and bio are required.' });
    }

    const result = db
      .prepare(
        `INSERT INTO lawyers (name, bar_id, specialty, city, state, experience_years, languages_json, bio, pro_bono_available, cases_helped, verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)`
      )
      .run(name, barId, specialty, city, state, experienceYears, JSON.stringify(languages), bio, proBono);

    const row = db.prepare('SELECT * FROM lawyers WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ lawyer: formatLawyer(row) });
  });

  router.patch('/lawyers/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid lawyer ID.' });
    const existing = db.prepare('SELECT * FROM lawyers WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Lawyer not found.' });

    const name = req.body?.name !== undefined ? cleanString(req.body.name, 120) : existing.name;
    const specialty = req.body?.specialty !== undefined ? cleanString(req.body.specialty, 80) : existing.specialty;
    const city = req.body?.city !== undefined ? cleanString(req.body.city, 80) : existing.city;
    const state = req.body?.state !== undefined ? cleanString(req.body.state, 80) : existing.state;
    const bio = req.body?.bio !== undefined ? cleanString(req.body.bio, 600) : existing.bio;
    const proBono = req.body?.pro_bono_available !== undefined ? (req.body.pro_bono_available ? 1 : 0) : existing.pro_bono_available;
    const verified = req.body?.verified !== undefined ? (req.body.verified ? 1 : 0) : existing.verified;

    db.prepare(
      'UPDATE lawyers SET name = ?, specialty = ?, city = ?, state = ?, bio = ?, pro_bono_available = ?, verified = ? WHERE id = ?'
    ).run(name, specialty, city, state, bio, proBono, verified, id);

    const updated = db.prepare('SELECT * FROM lawyers WHERE id = ?').get(id);
    res.json({ lawyer: formatLawyer(updated) });
  });

  router.delete('/lawyers/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid lawyer ID.' });
    const info = db.prepare('DELETE FROM lawyers WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Lawyer not found.' });
    res.json({ deleted: true, id });
  });

  // ==================== WORKSHOPS CRUD ====================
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

  router.patch('/workshops/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid workshop ID.' });
    const existing = db.prepare('SELECT * FROM workshops WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Workshop not found.' });

    const title = req.body?.title !== undefined ? cleanString(req.body.title, 160) : existing.title;
    const venue = req.body?.venue !== undefined ? cleanString(req.body.venue, 180) : existing.venue;
    const eventDate = req.body?.event_date !== undefined ? cleanString(req.body.event_date, 20) : existing.event_date;
    const eventTime = req.body?.event_time !== undefined ? cleanString(req.body.event_time, 40) : existing.event_time;
    const capacity = req.body?.capacity !== undefined ? Math.max(existing.registered_count, Math.min(2000, Number(req.body.capacity) || existing.capacity)) : existing.capacity;
    const description = req.body?.description !== undefined ? cleanString(req.body.description, 800) : existing.description;

    db.prepare(
      'UPDATE workshops SET title = ?, venue = ?, event_date = ?, event_time = ?, capacity = ?, description = ? WHERE id = ?'
    ).run(title, venue, eventDate, eventTime, capacity, description, id);

    const updated = db.prepare('SELECT * FROM workshops WHERE id = ?').get(id);
    res.json({ workshop: updated });
  });

  router.delete('/workshops/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid workshop ID.' });
    const info = db.prepare('DELETE FROM workshops WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Workshop not found.' });
    res.json({ deleted: true, id });
  });

  // ==================== ANNOUNCEMENTS CRUD ====================
  router.get('/announcements', (_req, res) => {
    const announcements = db.prepare('SELECT * FROM announcements ORDER BY published_at DESC, id DESC').all();
    res.json({ announcements });
  });

  router.post('/announcements', (req, res) => {
    const title = cleanString(req.body?.title, 180);
    const category = cleanString(req.body?.category, 80) || 'Legal Aid Update';
    const priority = ALLOWED_ANN_PRIORITIES.includes(req.body?.priority) ? req.body.priority : 'info';
    const summary = cleanString(req.body?.summary, 600);
    const actionLabel = cleanString(req.body?.action_label, 60);
    const actionTarget = cleanString(req.body?.action_target, 40) || 'rights';

    if (title.length < 4 || summary.length < 10) {
      return res.status(400).json({ error: 'Title and summary are required.' });
    }

    const result = db
      .prepare(
        `INSERT INTO announcements (title, category, priority, summary, action_label, action_target)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(title, category, priority, summary, actionLabel, actionTarget);

    const announcement = db.prepare('SELECT * FROM announcements WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ announcement });
  });

  router.delete('/announcements/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid announcement ID.' });
    const info = db.prepare('DELETE FROM announcements WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Announcement not found.' });
    res.json({ deleted: true, id });
  });

  // ==================== AWARENESS TOPICS CRUD ====================
  router.post('/awareness', (req, res) => {
    const groupType = ALLOWED_AWARENESS_GROUPS.includes(req.body?.group_type) ? req.body.group_type : null;
    const badgeLabel = cleanString(req.body?.badge_label, 50);
    const title = cleanString(req.body?.title, 160);
    const simpleSummary = cleanString(req.body?.simple_summary, 600);
    const everydayExample = cleanString(req.body?.everyday_example, 500);
    const whyItMatters = cleanString(req.body?.why_it_matters, 400);
    const keyPoints = validateStringArray(req.body?.key_points, 10, 300);

    if (!groupType || !title || !simpleSummary || !everydayExample || !whyItMatters) {
      return res.status(400).json({ error: 'group_type, title, simple_summary, everyday_example, and why_it_matters are required.' });
    }

    let slug = slugify(title) || `topic-${Date.now()}`;
    if (db.prepare('SELECT id FROM awareness_topics WHERE slug = ?').get(slug)) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const result = db
      .prepare(
        `INSERT INTO awareness_topics (slug, group_type, badge_label, title, simple_summary, everyday_example, why_it_matters, key_points_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(slug, groupType, badgeLabel || 'Citizen Right', title, simpleSummary, everydayExample, whyItMatters, JSON.stringify(keyPoints));

    const row = db.prepare('SELECT * FROM awareness_topics WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ topic: { ...row, key_points: safeJsonParse(row.key_points_json, []) } });
  });

  router.delete('/awareness/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid awareness topic ID.' });
    const info = db.prepare('DELETE FROM awareness_topics WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Awareness topic not found.' });
    res.json({ deleted: true, id });
  });

  return router;
}
