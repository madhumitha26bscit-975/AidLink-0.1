import { Router } from 'express';
import { safeJsonParse } from '../db.js';
import { cleanString } from '../validators.js';

export function createDirectoryRouter(db) {
  const router = Router();

  router.get('/clinics', (req, res) => {
    const q = cleanString(req.query.q, 100).toLowerCase();
    const city = cleanString(req.query.city, 80);
    const language = cleanString(req.query.language, 40);
    const orgCategory = cleanString(req.query.org_category, 40);

    const clauses = [];
    const params = [];
    if (orgCategory && orgCategory !== 'all' && orgCategory !== 'All') {
      clauses.push('org_category = ?');
      params.push(orgCategory);
    }
    if (city && city !== 'All') {
      clauses.push('LOWER(city) = LOWER(?)');
      params.push(city);
    }
    if (language && language !== 'All') {
      clauses.push('LOWER(languages_json) LIKE ?');
      params.push(`%${language.toLowerCase()}%`);
    }
    if (q) {
      clauses.push('(LOWER(name) LIKE ? OR LOWER(type) LIKE ? OR LOWER(city) LIKE ? OR LOWER(services_json) LIKE ? OR LOWER(address) LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db.prepare(`SELECT * FROM legal_clinics ${where} ORDER BY verified DESC, city ASC`).all(...params);

    const clinics = rows.map((r) => ({
      ...r,
      services: safeJsonParse(r.services_json, []),
      languages: safeJsonParse(r.languages_json, []),
      verified: Boolean(r.verified),
    }));

    const allCounts = db
      .prepare('SELECT org_category, COUNT(*) AS count FROM legal_clinics GROUP BY org_category')
      .all();
    const category_counts = {
      all: 0,
      legal_aid_center: 0,
      ngo: 0,
      legal_service_org: 0,
    };
    for (const c of allCounts) {
      if (category_counts[c.org_category] !== undefined) {
        category_counts[c.org_category] = c.count;
      }
      category_counts.all += c.count;
    }

    const cities = db.prepare('SELECT DISTINCT city FROM legal_clinics ORDER BY city ASC').all().map((r) => r.city);
    res.json({ clinics, cities, category_counts });
  });

  router.get('/lawyers', (req, res) => {
    const q = cleanString(req.query.q, 100).toLowerCase();
    const specialty = cleanString(req.query.specialty, 80);
    const city = cleanString(req.query.city, 80);
    const language = cleanString(req.query.language, 40);
    const availableOnly = req.query.available === '1' || req.query.available === 'true';

    const clauses = [];
    const params = [];
    if (specialty && specialty !== 'All') {
      clauses.push('specialty = ?');
      params.push(specialty);
    }
    if (city && city !== 'All') {
      clauses.push('LOWER(city) = LOWER(?)');
      params.push(city);
    }
    if (language && language !== 'All') {
      clauses.push('LOWER(languages_json) LIKE ?');
      params.push(`%${language.toLowerCase()}%`);
    }
    if (availableOnly) {
      clauses.push('pro_bono_available = 1');
    }
    if (q) {
      clauses.push('(LOWER(name) LIKE ? OR LOWER(specialty) LIKE ? OR LOWER(bio) LIKE ? OR LOWER(city) LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM lawyers ${where} ORDER BY pro_bono_available DESC, cases_helped DESC`)
      .all(...params);

    const lawyers = rows.map((r) => ({
      id: r.id,
      name: r.name,
      bar_id: r.bar_id,
      specialty: r.specialty,
      city: r.city,
      state: r.state,
      experience_years: r.experience_years,
      languages: safeJsonParse(r.languages_json, []),
      bio: r.bio,
      pro_bono_available: Boolean(r.pro_bono_available),
      cases_helped: r.cases_helped,
      verified: Boolean(r.verified),
    }));

    const specialties = db.prepare('SELECT DISTINCT specialty FROM lawyers ORDER BY specialty ASC').all().map((r) => r.specialty);
    const cities = db.prepare('SELECT DISTINCT city FROM lawyers ORDER BY city ASC').all().map((r) => r.city);

    res.json({ lawyers, specialties, cities });
  });

  router.get('/stats', (_req, res) => {
    const guides = db.prepare('SELECT COUNT(*) AS c FROM rights_guides').get().c;
    const clinics = db.prepare('SELECT COUNT(*) AS c FROM legal_clinics').get().c;
    const lawyers = db.prepare('SELECT COUNT(*) AS c FROM lawyers').get().c;
    const resolved = db.prepare("SELECT COUNT(*) AS c FROM aid_requests WHERE status IN ('resolved', 'closed')").get().c;
    const activeCases = db.prepare("SELECT COUNT(*) AS c FROM aid_requests WHERE status NOT IN ('resolved', 'closed')").get().c;
    const workshops = db.prepare('SELECT COUNT(*) AS c FROM workshops').get().c;

    res.json({ guides, clinics, lawyers, resolved, activeCases, workshops });
  });

  return router;
}
