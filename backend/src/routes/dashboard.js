import { Router } from 'express';
import { safeJsonParse } from '../db.js';
import { mapStatusToStage } from '../validators.js';

export function createDashboardRouter(db, authMw) {
  const router = Router();

  router.get('/', authMw.requireAuth, (req, res) => {
    const user = req.user;

    // 1. User's cases (or assigned + open queue for lawyers, overview for admins)
    let userCases = [];
    if (user.role === 'admin') {
      userCases = db
        .prepare(
          `SELECT * FROM aid_requests ORDER BY CASE urgency WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 ELSE 2 END, updated_at DESC LIMIT 6`
        )
        .all();
    } else if (user.role === 'lawyer') {
      const lawyer = db.prepare('SELECT id FROM lawyers WHERE user_id = ?').get(user.id);
      if (lawyer) {
        userCases = db
          .prepare(
            `SELECT * FROM aid_requests
             WHERE assigned_lawyer_id = ? OR (assigned_lawyer_id IS NULL AND status IN ('submitted', 'under_review'))
             ORDER BY CASE urgency WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 ELSE 2 END, updated_at DESC LIMIT 6`
          )
          .all(lawyer.id);
      }
    } else {
      userCases = db
        .prepare(
          `SELECT * FROM aid_requests
           WHERE user_id = ? OR LOWER(applicant_email) = LOWER(?)
           ORDER BY updated_at DESC LIMIT 6`
        )
        .all(user.id, user.email);
    }

    const hydratedCases = userCases.map((row) => {
      const lawyer = row.assigned_lawyer_id
        ? db.prepare('SELECT id, name, specialty, city FROM lawyers WHERE id = ?').get(row.assigned_lawyer_id)
        : null;
      return {
        id: row.id,
        ref_code: row.ref_code,
        title: row.title,
        category: row.category,
        urgency: row.urgency,
        status: row.status,
        ...mapStatusToStage(row.status),
        city: row.city,
        state: row.state,
        assigned_lawyer: lawyer || null,
        updated_at: row.updated_at,
      };
    });

    const activeCasesCount = hydratedCases.filter((c) => !['resolved', 'closed'].includes(c.status)).length;
    const resolvedCasesCount = hydratedCases.filter((c) => ['resolved', 'closed'].includes(c.status)).length;

    // Exact totals across DB for KPI strip
    let kpiActive = activeCasesCount;
    let kpiResolved = resolvedCasesCount;
    if (user.role === 'citizen') {
      kpiActive = db
        .prepare(
          `SELECT COUNT(*) AS c FROM aid_requests WHERE (user_id = ? OR LOWER(applicant_email) = LOWER(?)) AND status NOT IN ('resolved', 'closed')`
        )
        .get(user.id, user.email).c;
      kpiResolved = db
        .prepare(
          `SELECT COUNT(*) AS c FROM aid_requests WHERE (user_id = ? OR LOWER(applicant_email) = LOWER(?)) AND status IN ('resolved', 'closed')`
        )
        .get(user.id, user.email).c;
    } else if (user.role === 'admin') {
      kpiActive = db.prepare(`SELECT COUNT(*) AS c FROM aid_requests WHERE status NOT IN ('resolved', 'closed')`).get().c;
      kpiResolved = db.prepare(`SELECT COUNT(*) AS c FROM aid_requests WHERE status IN ('resolved', 'closed')`).get().c;
    }

    // 2. Bookmarked & Recommended Rights Guides (Legal Awareness)
    const bookmarkRows = db.prepare('SELECT guide_id FROM bookmarks WHERE user_id = ?').all(user.id);
    const bookmarkedSet = new Set(bookmarkRows.map((b) => b.guide_id));

    const allGuideRows = db
      .prepare('SELECT id, slug, title, category, summary, read_minutes, is_featured FROM rights_guides ORDER BY is_featured DESC, id ASC')
      .all();

    const formatGuide = (g) => ({
      ...g,
      is_featured: Boolean(g.is_featured),
      is_bookmarked: bookmarkedSet.has(g.id),
    });

    const savedGuides = allGuideRows.filter((g) => bookmarkedSet.has(g.id)).map(formatGuide);
    const recommendedGuides = allGuideRows
      .filter((g) => !bookmarkedSet.has(g.id))
      .slice(0, 4)
      .map(formatGuide);

    // 3. Nearby Clinics matched to user's city/state (fallback to verified clinics)
    let nearbyClinics = [];
    if (user.city) {
      nearbyClinics = db
        .prepare('SELECT * FROM legal_clinics WHERE LOWER(city) LIKE ? ORDER BY verified DESC LIMIT 3')
        .all(`%${user.city.trim().toLowerCase()}%`);
    }
    if (nearbyClinics.length === 0 && user.state) {
      nearbyClinics = db
        .prepare('SELECT * FROM legal_clinics WHERE LOWER(state) LIKE ? ORDER BY verified DESC LIMIT 3')
        .all(`%${user.state.trim().toLowerCase()}%`);
    }
    if (nearbyClinics.length === 0) {
      nearbyClinics = db.prepare('SELECT * FROM legal_clinics ORDER BY verified DESC, id ASC LIMIT 3').all();
    }
    const clinics = nearbyClinics.map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      city: c.city,
      state: c.state,
      phone: c.phone,
      hours: c.hours,
      services: safeJsonParse(c.services_json, []),
      languages: safeJsonParse(c.languages_json, []),
    }));

    // 4. Upcoming Workshops + user RSVP count
    const workshopRows = db.prepare('SELECT * FROM workshops ORDER BY event_date ASC LIMIT 3').all();
    const regRows = db
      .prepare('SELECT workshop_id FROM workshop_registrations WHERE user_id = ? OR LOWER(attendee_email) = LOWER(?)')
      .all(user.id, user.email);
    const regSet = new Set(regRows.map((r) => r.workshop_id));

    const upcomingWorkshops = workshopRows.map((w) => ({
      id: w.id,
      title: w.title,
      category: w.category,
      mode: w.mode,
      venue: w.venue,
      event_date: w.event_date,
      event_time: w.event_time,
      seats_left: Math.max(0, w.capacity - w.registered_count),
      is_registered: regSet.has(w.id),
    }));

    // 5. Latest eligibility check
    const lastCheck = db
      .prepare('SELECT * FROM eligibility_checks WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(user.id);

    // 6. Important Updates (announcements + recent case messages for the user)
    const announcements = db
      .prepare('SELECT * FROM announcements ORDER BY published_at DESC LIMIT 6')
      .all()
      .map((a) => ({
        id: `ann-${a.id}`,
        kind: 'announcement',
        title: a.title,
        category: a.category,
        priority: a.priority,
        summary: a.summary,
        action_label: a.action_label,
        action_target: a.action_target,
        timestamp: a.published_at,
      }));

    let caseUpdates = [];
    if (hydratedCases.length > 0) {
      const ids = hydratedCases.map((c) => c.id);
      const placeholders = ids.map(() => '?').join(',');
      const msgs = db
        .prepare(
          `SELECT m.id, m.request_id, m.sender_name, m.sender_role, m.body, m.created_at, r.ref_code, r.title AS case_title
           FROM case_messages m
           JOIN aid_requests r ON r.id = m.request_id
           WHERE m.request_id IN (${placeholders})
           ORDER BY m.created_at DESC, m.id DESC
           LIMIT 4`
        )
        .all(...ids);

      caseUpdates = msgs.map((m) => ({
        id: `msg-${m.id}`,
        kind: 'case_update',
        request_id: m.request_id,
        title: `${m.ref_code}: ${m.sender_name}`,
        category: m.sender_role === 'system' ? 'Status Update' : 'Case Message',
        priority: 'important',
        summary: m.body,
        action_label: 'Open Case',
        action_target: 'cases',
        timestamp: m.created_at,
      }));
    }

    const helplines = db.prepare('SELECT * FROM helplines ORDER BY id ASC LIMIT 6').all();
    const totalTemplates = db.prepare('SELECT COUNT(*) AS c FROM document_templates').get().c;

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone || '',
        city: user.city || '',
        state: user.state || '',
      },
      stats: {
        active_cases: kpiActive,
        resolved_cases: kpiResolved,
        saved_guides: savedGuides.length,
        upcoming_workshops: workshopRows.length,
        registered_workshops: regSet.size,
        templates_count: totalTemplates,
      },
      last_eligibility: lastCheck
        ? {
            is_eligible: Boolean(lastCheck.is_eligible),
            issue_category: lastCheck.issue_category,
            created_at: lastCheck.created_at,
          }
        : null,
      cases: hydratedCases,
      legal_awareness: {
        saved_guides: savedGuides,
        recommended_guides: recommendedGuides,
        total_guides: allGuideRows.length,
      },
      legal_services: {
        nearby_clinics: clinics,
        matched_by_location: Boolean(
          (user.city && clinics.some((c) => c.city.toLowerCase().includes(user.city.trim().toLowerCase()))) ||
            (user.state && clinics.some((c) => c.state.toLowerCase().includes(user.state.trim().toLowerCase())))
        ),
        upcoming_workshops: upcomingWorkshops,
      },
      important_updates: {
        announcements,
        case_updates: caseUpdates,
      },
      helplines,
    });
  });

  return router;
}
