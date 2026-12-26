import { Router } from 'express';
import { safeJsonParse } from '../db.js';
import { LEGAL_CATEGORIES, cleanString, parsePositiveInt } from '../validators.js';

// Map high-level service categories to clinic service keywords
const CATEGORY_KEYWORDS = {
  'Housing & Tenancy': ['housing', 'tenancy', 'rent', 'eviction', 'land', 'coastal', 'deposit'],
  'Workplace & Wages': ['wage', 'salary', 'labour', 'worker', 'workplace', 'posh', 'migrant'],
  'Family & Domestic Safety': ['domestic', 'women', 'family', 'child', 'shelter', 'protection', 'posh'],
  'Consumer Rights': ['consumer', 'refund', 'notice', 'mediation', 'lok adalat'],
  'Cyber & Online Fraud': ['cyber', 'fraud', 'online', 'triage'],
  'Arrest, Police & Bail': ['bail', 'jail', 'prison', 'counsel', 'advocate', 'defense'],
  'RTI & Civic Governance': ['rti', 'pension', 'ration', 'awareness', 'documentation', 'rural'],
  'Senior Citizens & Disability': ['senior', 'disability', 'elder', 'pension', 'victim'],
};

export function createDirectoryRouter(db) {
  const router = Router();

  router.get('/search', (req, res) => {
    const q = cleanString(req.query.q, 100).toLowerCase();
    const location = cleanString(req.query.location, 100).toLowerCase();
    const category = cleanString(req.query.category, 80);
    const orgCategory = cleanString(req.query.org_category, 40);
    const language = cleanString(req.query.language, 40).toLowerCase();

    const catKeywords =
      category && category !== 'All'
        ? CATEGORY_KEYWORDS[category] || [category.toLowerCase()]
        : [];

    const rawClinics = db.prepare('SELECT * FROM legal_clinics ORDER BY verified DESC, city ASC').all();
    const organizations = rawClinics
      .map((r) => ({
        ...r,
        services: safeJsonParse(r.services_json, []),
        languages: safeJsonParse(r.languages_json, []),
        verified: Boolean(r.verified),
      }))
      .filter((c) => {
        if (orgCategory && orgCategory !== 'all' && orgCategory !== 'All' && c.org_category !== orgCategory) {
          return false;
        }
        if (location) {
          const locHay = `${c.city} ${c.state} ${c.address}`.toLowerCase();
          if (!locHay.includes(location)) return false;
        }
        if (language && language !== 'all') {
          if (!c.languages.join(' ').toLowerCase().includes(language)) return false;
        }
        if (catKeywords.length > 0) {
          const svcHay = `${c.name} ${c.type} ${c.services.join(' ')}`.toLowerCase();
          if (!catKeywords.some((kw) => svcHay.includes(kw))) return false;
        }
        if (q) {
          const textHay = `${c.name} ${c.type} ${c.city} ${c.state} ${c.address} ${c.services.join(' ')}`.toLowerCase();
          if (!textHay.includes(q)) return false;
        }
        return true;
      });

    const rawLawyers = db.prepare('SELECT * FROM lawyers ORDER BY pro_bono_available DESC, cases_helped DESC').all();
    const lawyers = rawLawyers
      .map((r) => ({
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
      }))
      .filter((l) => {
        if (location) {
          const locHay = `${l.city} ${l.state}`.toLowerCase();
          if (!locHay.includes(location)) return false;
        }
        if (language && language !== 'all') {
          if (!l.languages.join(' ').toLowerCase().includes(language)) return false;
        }
        if (category && category !== 'All') {
          const matchExact = l.specialty.toLowerCase() === category.toLowerCase();
          const matchKw = catKeywords.some((kw) => `${l.specialty} ${l.bio}`.toLowerCase().includes(kw));
          if (!matchExact && !matchKw) return false;
        }
        if (q) {
          const textHay = `${l.name} ${l.specialty} ${l.city} ${l.state} ${l.bio}`.toLowerCase();
          if (!textHay.includes(q)) return false;
        }
        return true;
      });

    const clinicLocs = db.prepare('SELECT city, state FROM legal_clinics').all();
    const lawyerLocs = db.prepare('SELECT city, state FROM lawyers').all();
    const locSet = new Set();
    for (const r of [...clinicLocs, ...lawyerLocs]) {
      if (r.city) locSet.add(r.city);
      if (r.state) locSet.add(r.state);
    }

    const category_counts = {
      all: organizations.length,
      legal_aid_center: organizations.filter((c) => c.org_category === 'legal_aid_center').length,
      ngo: organizations.filter((c) => c.org_category === 'ngo').length,
      legal_service_org: organizations.filter((c) => c.org_category === 'legal_service_org').length,
    };

    res.json({
      organizations,
      lawyers,
      category_counts,
      total: organizations.length + lawyers.length,
      available_locations: [...locSet].sort(),
      service_categories: LEGAL_CATEGORIES,
    });
  });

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

  router.get('/clinics/:id', (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid organisation ID.' });

    const row = db.prepare('SELECT * FROM legal_clinics WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: 'Organisation not found.' });

    res.json({
      organization: {
        ...row,
        services: safeJsonParse(row.services_json, []),
        languages: safeJsonParse(row.languages_json, []),
        verified: Boolean(row.verified),
      },
    });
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
