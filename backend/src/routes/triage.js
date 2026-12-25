import { Router } from 'express';
import { safeJsonParse } from '../db.js';
import { cleanString } from '../validators.js';

export function createTriageRouter(db) {
  const router = Router();

  router.post('/', (req, res) => {
    const query = cleanString(req.body?.query, 600);
    if (query.length < 3) {
      return res.status(400).json({ error: 'Please describe your issue in a few words.' });
    }

    const tokens = query
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2);

    const guides = db.prepare('SELECT * FROM rights_guides').all();
    const helplines = db.prepare('SELECT * FROM helplines').all();
    const lawyers = db.prepare('SELECT * FROM lawyers WHERE pro_bono_available = 1').all();

    const urgentTriggers = [
      'danger', 'hit', 'beating', 'violence', 'threat', 'kill', 'suicide', 'arrest',
      'police', 'custody', 'detained', 'fraud', 'scam', 'stolen', 'upi', 'otp', 'child', 'abuse',
    ];
    const isUrgent = tokens.some((t) => urgentTriggers.includes(t));

    const scored = guides
      .map((g) => {
        const hay = `${g.title} ${g.category} ${g.summary} ${g.keywords}`.toLowerCase();
        const kwSet = new Set(g.keywords.toLowerCase().split(/\s+/));
        let score = 0;
        for (const token of tokens) {
          if (kwSet.has(token)) score += 4;
          else if (hay.includes(token)) score += 1.5;
        }
        return { guide: g, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const matchedGuides = scored.map(({ guide, score }) => ({
      id: guide.id,
      slug: guide.slug,
      title: guide.title,
      category: guide.category,
      summary: guide.summary,
      laws: safeJsonParse(guide.laws_json, []),
      helplines: safeJsonParse(guide.helplines_json, []),
      relevance: Math.min(100, Math.round(score * 14)),
    }));

    const topCategory = matchedGuides[0]?.category || 'Housing & Tenancy';
    const helplineNums = new Set(['15100']);
    for (const g of matchedGuides) {
      for (const h of g.helplines) helplineNums.add(h);
    }
    if (isUrgent) helplineNums.add('112');

    const matchedHelplines = helplines.filter((h) => helplineNums.has(h.number));
    const matchedLawyers = lawyers
      .filter((l) => l.specialty === topCategory)
      .slice(0, 2)
      .map((l) => ({
        id: l.id,
        name: l.name,
        specialty: l.specialty,
        city: l.city,
        languages: safeJsonParse(l.languages_json, []),
      }));

    res.json({
      query,
      is_urgent: isUrgent,
      suggested_category: matchedGuides[0]?.category || null,
      matched_guides: matchedGuides,
      helplines: matchedHelplines,
      suggested_lawyers: matchedLawyers,
      note:
        matchedGuides.length > 0
          ? 'Matched using AidLink’s curated legal knowledge base (rule-based, not automated legal advice).'
          : 'No exact topic keyword matched. Try terms like "landlord deposit", "unpaid salary", "UPI scam", "domestic safety", "arrest", "refund", or "RTI", or submit a free legal aid request.',
    });
  });

  return router;
}
