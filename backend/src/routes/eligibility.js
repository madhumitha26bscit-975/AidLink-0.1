import { Router } from 'express';
import { safeJsonParse } from '../db.js';
import { cleanString } from '../validators.js';

export function createEligibilityRouter(db, authMw) {
  const router = Router();

  router.post('/check', authMw.optionalAuth, (req, res) => {
    const annualIncome = Math.max(0, Number(req.body?.annual_income) || 0);
    const issueCategory = cleanString(req.body?.issue_category, 80) || 'General Legal Matter';
    const rawFlags = Array.isArray(req.body?.category_flags) ? req.body.category_flags : [];
    const allowedFlags = new Set([
      'woman_or_child',
      'sc_st',
      'person_with_disability',
      'industrial_workman',
      'victim_disaster_trafficking',
      'in_custody',
      'senior_citizen',
      'bpl_card',
    ]);
    const flags = [...new Set(rawFlags.filter((f) => allowedFlags.has(f)))];

    const reasons = [];
    let isEligible = false;

    const automaticReasons = {
      woman_or_child: 'Women and children qualify for free legal aid regardless of income (Section 12(c)).',
      sc_st: 'Members of Scheduled Castes or Scheduled Tribes qualify regardless of income (Section 12(a)).',
      person_with_disability: 'Persons with disabilities qualify regardless of income (Section 12(d)).',
      industrial_workman: 'Industrial workmen qualify regardless of income (Section 12(f)).',
      victim_disaster_trafficking:
        'Victims of trafficking, mass disaster, ethnic violence, or flood/drought qualify (Section 12(b)/(e)).',
      in_custody: 'Persons in custody are entitled to free legal defense counsel (Section 12(g)).',
    };

    for (const f of flags) {
      if (automaticReasons[f]) {
        reasons.push(automaticReasons[f]);
        isEligible = true;
      }
    }

    if (flags.includes('bpl_card')) {
      reasons.push('Holding a valid Below Poverty Line (BPL) card strongly supports free legal aid eligibility.');
      isEligible = true;
    }

    if (annualIncome > 0 && annualIncome <= 300000) {
      reasons.push(
        `Your stated annual income (₹${annualIncome.toLocaleString('en-IN')}) falls within the typical ₹1,00,000–₹3,00,000 state/high-court threshold (varies by state; Supreme Court limit is higher).`
      );
      isEligible = true;
    } else if (annualIncome === 0 && flags.length === 0) {
      reasons.push('No income or automatic category selected. Contact NALSA (15100) to confirm state-specific thresholds.');
    }

    if (flags.includes('senior_citizen') && !isEligible) {
      reasons.push(
        'Senior citizens often qualify under state-specific SLSA schemes or slightly higher income caps — verify with your local DLSA or call 14567.'
      );
    }

    if (!isEligible && reasons.length === 0) {
      reasons.push(
        'You may be above the standard free-aid income threshold in some states, but you can still use AidLink’s free Know Your Rights guides, document templates, Lok Adalat mediation, or consult a legal aid helpdesk at 15100.'
      );
    }

    const saved = db
      .prepare(
        `INSERT INTO eligibility_checks (user_id, annual_income, category_flags_json, issue_category, is_eligible, reasons_json)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user ? req.user.id : null,
        Math.round(annualIncome),
        JSON.stringify(flags),
        issueCategory,
        isEligible ? 1 : 0,
        JSON.stringify(reasons)
      );

    res.status(201).json({
      id: saved.lastInsertRowid,
      is_eligible: isEligible,
      annual_income: Math.round(annualIncome),
      category_flags: flags,
      issue_category: issueCategory,
      reasons,
      next_step: isEligible
        ? 'You likely qualify for free legal aid through your District Legal Services Authority (DLSA) or AidLink pro-bono panel. Submit a legal aid request below.'
        : 'Use our free Rights Guides, Document Templates, or contact a clinic for low-cost referral options.',
      disclaimer:
        'This self-check is an informational estimate based on Section 12 of the Legal Services Authorities Act, 1987. Actual eligibility is confirmed by the concerned DLSA/SLSA.',
    });
  });

  router.get('/history', authMw.requireAuth, (req, res) => {
    const rows = db
      .prepare(
        `SELECT * FROM eligibility_checks WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`
      )
      .all(req.user.id);
    const checks = rows.map((r) => ({
      id: r.id,
      annual_income: r.annual_income,
      category_flags: safeJsonParse(r.category_flags_json, []),
      issue_category: r.issue_category,
      is_eligible: Boolean(r.is_eligible),
      reasons: safeJsonParse(r.reasons_json, []),
      created_at: r.created_at,
    }));
    res.json({ checks });
  });

  return router;
}
