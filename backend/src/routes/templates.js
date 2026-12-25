import { Router } from 'express';
import { safeJsonParse } from '../db.js';
import { cleanString } from '../validators.js';

export function createTemplatesRouter(db) {
  const router = Router();

  router.get('/', (_req, res) => {
    const rows = db.prepare('SELECT * FROM document_templates ORDER BY id ASC').all();
    const templates = rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      category: r.category,
      description: r.description,
      fields: safeJsonParse(r.fields_json, []),
      body_template: r.body_template,
    }));
    res.json({ templates });
  });

  router.post('/:slug/render', (req, res) => {
    const row = db.prepare('SELECT * FROM document_templates WHERE slug = ?').get(req.params.slug);
    if (!row) return res.status(404).json({ error: 'Template not found.' });

    const fields = safeJsonParse(row.fields_json, []);
    const values = req.body?.values && typeof req.body.values === 'object' ? req.body.values : {};

    let rendered = row.body_template;
    for (const field of fields) {
      const val = cleanString(String(values[field.key] ?? ''), 2000) || `[${field.label}]`;
      rendered = rendered.replaceAll(`{{${field.key}}}`, val);
    }

    res.json({
      slug: row.slug,
      title: row.title,
      rendered,
    });
  });

  return router;
}
