import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { safeJsonParse } from '../db.js';
import { createNotification, notifyAdmins } from '../notifications.js';
import {
  LEGAL_CATEGORIES,
  REQUEST_STATUSES,
  STAGE_TO_STATUSES,
  URGENCY_LEVELS,
  cleanString,
  isValidEmail,
  mapStatusToStage,
  parsePositiveInt,
} from '../validators.js';

const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
]);

function generateRefCode(db) {
  const year = new Date().getFullYear();
  const count = db.prepare('SELECT COUNT(*) AS c FROM aid_requests').get().c;
  const nextNum = String(count + 1).padStart(4, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const candidate = `AID-${year}-${nextNum}`;
  const exists = db.prepare('SELECT id FROM aid_requests WHERE ref_code = ?').get(candidate);
  return exists ? `AID-${year}-${nextNum}-${suffix}` : candidate;
}

function hydrateRequest(db, row, includeDetails = false) {
  if (!row) return null;
  const lawyer = row.assigned_lawyer_id
    ? db
        .prepare('SELECT id, name, specialty, city, bar_id, verified FROM lawyers WHERE id = ?')
        .get(row.assigned_lawyer_id)
    : null;
  const clinic = row.preferred_clinic_id
    ? db
        .prepare('SELECT id, name, city, phone, hours FROM legal_clinics WHERE id = ?')
        .get(row.preferred_clinic_id)
    : null;

  const base = {
    ...row,
    ...mapStatusToStage(row.status),
    assigned_lawyer: lawyer || null,
    preferred_clinic: clinic || null,
  };

  if (includeDetails) {
    base.messages = db
      .prepare(
        'SELECT id, request_id, sender_id, sender_name, sender_role, body, created_at FROM case_messages WHERE request_id = ? ORDER BY created_at ASC, id ASC'
      )
      .all(row.id);
    base.attachments = db
      .prepare(
        'SELECT id, request_id, original_name, mime_type, size_bytes, created_at FROM case_attachments WHERE request_id = ? ORDER BY created_at DESC'
      )
      .all(row.id);
  }
  return base;
}

function canAccessRequest(db, user, requestRow) {
  if (!user || !requestRow) return false;
  if (user.role === 'admin') return true;
  if (requestRow.user_id && requestRow.user_id === user.id) return true;
  if (requestRow.applicant_email.toLowerCase() === user.email.toLowerCase()) return true;
  if (user.role === 'lawyer') {
    const lawyer = db.prepare('SELECT id FROM lawyers WHERE user_id = ?').get(user.id);
    if (!lawyer) return false;
    if (requestRow.assigned_lawyer_id === lawyer.id) return true;
    // Pro-bono counsel can view unassigned open requests to accept them
    if (requestRow.assigned_lawyer_id === null && ['submitted', 'under_review'].includes(requestRow.status)) {
      return true;
    }
  }
  return false;
}

export function createRequestsRouter(db, config, authMw) {
  const router = Router();

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, config.uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 8);
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: config.maxUploadBytes },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MIME.has(file.mimetype)) {
        return cb(new Error('Unsupported file type. Upload PDF, PNG, JPG, WEBP, or TXT files only.'));
      }
      cb(null, true);
    },
  });

  // Public case submission (works signed-in OR anonymous; supports JSON or multipart with optional evidence file)
  router.post('/', authMw.optionalAuth, (req, res, next) => {
    const ct = String(req.headers['content-type'] || '');
    if (ct.includes('multipart/form-data')) {
      return upload.single('file')(req, res, (err) => {
        if (err) return res.status(400).json({ error: err.message });
        next();
      });
    }
    next();
  }, (req, res) => {
    const applicantName = cleanString(req.body?.applicant_name || req.user?.name || '', 120);
    const applicantEmail = cleanString(req.body?.applicant_email || req.user?.email || '', 160).toLowerCase();
    const applicantPhone = cleanString(req.body?.applicant_phone || req.user?.phone || '', 30);
    const city = cleanString(req.body?.city || req.user?.city || '', 80);
    const state = cleanString(req.body?.state || req.user?.state || '', 80);
    const category = cleanString(req.body?.category, 80);
    const urgency = URGENCY_LEVELS.includes(req.body?.urgency) ? req.body.urgency : 'normal';
    const language = cleanString(req.body?.language || req.user?.preferred_language || 'English', 40) || 'English';
    const title = cleanString(req.body?.title, 180);
    const description = cleanString(req.body?.description, 4000);
    const eligibilityFlag = ['eligible', 'not_eligible', 'not_checked'].includes(req.body?.eligibility_flag)
      ? req.body.eligibility_flag
      : 'not_checked';
    const preferredClinicId = parsePositiveInt(req.body?.preferred_clinic_id);
    const preferredLawyerId = parsePositiveInt(req.body?.preferred_lawyer_id);

    if (applicantName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!isValidEmail(applicantEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address so we can track your request.' });
    }
    if (!city || !state) {
      return res.status(400).json({ error: 'Please specify your city and state.' });
    }
    if (!LEGAL_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Please choose a valid legal issue category.' });
    }
    if (title.length < 6) {
      return res.status(400).json({ error: 'Please provide a short summary title (at least 6 characters).' });
    }
    if (description.length < 20) {
      return res.status(400).json({ error: 'Please describe your issue in at least 20 characters so legal aid can triage it.' });
    }

    const validClinicId = preferredClinicId
      ? db.prepare('SELECT id FROM legal_clinics WHERE id = ?').get(preferredClinicId)?.id || null
      : null;

    // Validate preferred lawyer exists if requested (kept as initial note unless coordinator assigns)
    const validLawyer = preferredLawyerId
      ? db.prepare('SELECT id, name FROM lawyers WHERE id = ?').get(preferredLawyerId)
      : null;

    const refCode = generateRefCode(db);
    const result = db
      .prepare(
        `INSERT INTO aid_requests (
          ref_code, user_id, applicant_name, applicant_email, applicant_phone,
          city, state, category, urgency, language, title, description,
          eligibility_flag, preferred_clinic_id, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')`
      )
      .run(
        refCode,
        req.user ? req.user.id : null,
        applicantName,
        applicantEmail,
        applicantPhone,
        city,
        state,
        category,
        urgency,
        language,
        title,
        description,
        eligibilityFlag,
        validClinicId
      );

    const requestId = result.lastInsertRowid;

    // Optional initial evidence attachment submitted with intake form
    if (req.file) {
      const safeOriginal = cleanString(path.basename(req.file.originalname), 140) || 'evidence';
      db.prepare(
        `INSERT INTO case_attachments (request_id, original_name, stored_name, mime_type, size_bytes, uploaded_by_id)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(requestId, safeOriginal, req.file.filename, req.file.mimetype, req.file.size, req.user ? req.user.id : null);
    }

    // Initial system/intake message
    const initialMsg = validLawyer
      ? `Intake received (${refCode}). Preferred counsel noted: ${validLawyer.name}. A legal aid coordinator will review shortly.`
      : `Intake received (${refCode}). A legal aid coordinator or pro-bono lawyer will review your request shortly.`;
    db.prepare(
      `INSERT INTO case_messages (request_id, sender_id, sender_name, sender_role, body)
       VALUES (?, NULL, 'AidLink Intake Desk', 'system', ?)`
    ).run(requestId, initialMsg);

    // Real-time in-app notifications for citizen & admins
    if (req.user) {
      createNotification(db, {
        userId: req.user.id,
        type: 'request_update',
        title: `Request ${refCode} received (Pending)`,
        body: `Your request "${title}" is saved and awaiting legal aid review.`,
        targetPage: 'cases',
        targetId: requestId,
      });
    }
    notifyAdmins(db, {
      type: 'request_update',
      title: `New ${urgency} request: ${refCode}`,
      body: `${applicantName} submitted "${title}" (${category}, ${city}).`,
      targetPage: 'admin',
      targetId: requestId,
    });

    const created = db.prepare('SELECT * FROM aid_requests WHERE id = ?').get(requestId);
    const createdStage = mapStatusToStage(created.status).status_stage;
    db.prepare(
      `INSERT INTO assistance_requests (
        ref_code, user_id, applicant_name, applicant_email, applicant_phone, city, state,
        category, urgency, title, description, status, tracking_stage,
        assigned_lawyer_id, preferred_clinic_id, resolution_note, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(ref_code) DO UPDATE SET status = excluded.status, tracking_stage = excluded.tracking_stage, updated_at = excluded.updated_at`
    ).run(
      created.ref_code, created.user_id, created.applicant_name, created.applicant_email, created.applicant_phone || '',
      created.city, created.state, created.category, created.urgency, created.title, created.description,
      created.status, createdStage, created.assigned_lawyer_id, created.preferred_clinic_id,
      created.resolution_note || '', created.created_at, created.updated_at
    );
    res.status(201).json({
      message: 'Your legal aid request has been submitted.',
      request: hydrateRequest(db, created, true),
    });
  });

  // Public status lookup by reference code + email
  router.get('/lookup', (req, res) => {
    const ref = cleanString(req.query.ref, 40).toUpperCase();
    const email = cleanString(req.query.email, 160).toLowerCase();
    if (!ref || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide both your reference code and email address.' });
    }
    const row = db
      .prepare('SELECT * FROM aid_requests WHERE UPPER(ref_code) = ? AND LOWER(applicant_email) = ?')
      .get(ref, email);
    if (!row) {
      return res.status(404).json({ error: 'No matching legal aid request found for that reference code and email.' });
    }
    const lawyer = row.assigned_lawyer_id
      ? db.prepare('SELECT name, specialty, city FROM lawyers WHERE id = ?').get(row.assigned_lawyer_id)
      : null;
    res.json({
      request: {
        ref_code: row.ref_code,
        title: row.title,
        category: row.category,
        urgency: row.urgency,
        status: row.status,
        ...mapStatusToStage(row.status),
        city: row.city,
        state: row.state,
        resolution_note: row.resolution_note,
        assigned_lawyer: lawyer || null,
        created_at: row.created_at,
        updated_at: row.updated_at,
      },
    });
  });

  // List cases for signed-in user (citizen sees own, lawyer sees assigned + open queue, admin sees all)
  router.get('/', authMw.requireAuth, (req, res) => {
    const status = cleanString(req.query.status, 40);
    const stage = cleanString(req.query.stage, 20).toLowerCase();
    const urgency = cleanString(req.query.urgency, 20);
    const category = cleanString(req.query.category, 80);
    const q = cleanString(req.query.q, 100).toLowerCase();
    const scope = cleanString(req.query.scope, 20);
    let rows = [];

    if (req.user.role === 'admin') {
      if (status && status !== 'all' && REQUEST_STATUSES.includes(status)) {
        rows = db
          .prepare('SELECT * FROM aid_requests WHERE status = ? ORDER BY CASE urgency WHEN \'urgent\' THEN 0 WHEN \'high\' THEN 1 ELSE 2 END, updated_at DESC')
          .all(status);
      } else {
        rows = db
          .prepare('SELECT * FROM aid_requests ORDER BY CASE urgency WHEN \'urgent\' THEN 0 WHEN \'high\' THEN 1 ELSE 2 END, updated_at DESC')
          .all();
      }
    } else if (req.user.role === 'lawyer') {
      const lawyer = db.prepare('SELECT id FROM lawyers WHERE user_id = ?').get(req.user.id);
      if (!lawyer) return res.json({ requests: [] });

      if (scope === 'open') {
        rows = db
          .prepare(
            `SELECT * FROM aid_requests WHERE assigned_lawyer_id IS NULL AND status IN ('submitted', 'under_review')
             ORDER BY CASE urgency WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 ELSE 2 END, created_at ASC`
          )
          .all();
      } else {
        rows = db
          .prepare(
            `SELECT * FROM aid_requests WHERE assigned_lawyer_id = ? OR (assigned_lawyer_id IS NULL AND status IN ('submitted', 'under_review'))
             ORDER BY CASE urgency WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 ELSE 2 END, updated_at DESC`
          )
          .all(lawyer.id);
      }
    } else {
      rows = db
        .prepare(
          `SELECT * FROM aid_requests WHERE user_id = ? OR LOWER(applicant_email) = LOWER(?)
           ORDER BY updated_at DESC`
        )
        .all(req.user.id, req.user.email);
    }

    if (status && status !== 'all' && req.user.role !== 'admin') {
      rows = rows.filter((r) => r.status === status);
    }

    // Compute user-scoped 3-stage counts before applying stage filter
    const stage_counts = {
      all: rows.length,
      pending: rows.filter((r) => STAGE_TO_STATUSES.pending.includes(r.status)).length,
      in_progress: rows.filter((r) => STAGE_TO_STATUSES.in_progress.includes(r.status)).length,
      completed: rows.filter((r) => STAGE_TO_STATUSES.completed.includes(r.status)).length,
    };

    if (stage && stage !== 'all' && STAGE_TO_STATUSES[stage]) {
      rows = rows.filter((r) => STAGE_TO_STATUSES[stage].includes(r.status));
    }
    if (urgency && urgency !== 'all' && URGENCY_LEVELS.includes(urgency)) {
      rows = rows.filter((r) => r.urgency === urgency);
    }
    if (category && category !== 'all' && category !== 'All') {
      rows = rows.filter((r) => r.category === category);
    }
    if (q) {
      rows = rows.filter((r) =>
        `${r.ref_code} ${r.title} ${r.applicant_name} ${r.applicant_email} ${r.city} ${r.category}`
          .toLowerCase()
          .includes(q)
      );
    }

    res.json({ requests: rows.map((r) => hydrateRequest(db, r, false)), stage_counts, total: rows.length });
  });

  // Get single case with messages & attachments
  router.get('/:id', authMw.requireAuth, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid case ID.' });

    const row = db.prepare('SELECT * FROM aid_requests WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: 'Legal aid request not found.' });
    if (!canAccessRequest(db, req.user, row)) {
      return res.status(403).json({ error: 'You do not have access to this case.' });
    }

    res.json({ request: hydrateRequest(db, row, true) });
  });

  // Update case status / assignment / urgency / resolution note
  router.patch('/:id', authMw.requireAuth, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid case ID.' });

    const row = db.prepare('SELECT * FROM aid_requests WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: 'Legal aid request not found.' });
    if (!canAccessRequest(db, req.user, row)) {
      return res.status(403).json({ error: 'You do not have permission to update this case.' });
    }

    let nextStatus = row.status;
    let nextUrgency = row.urgency;
    let nextLawyerId = row.assigned_lawyer_id;
    let nextResolution = row.resolution_note;

    if (req.user.role === 'citizen') {
      if (req.body?.status === 'closed') {
        nextStatus = 'closed';
      }
      if (URGENCY_LEVELS.includes(req.body?.urgency)) {
        nextUrgency = req.body.urgency;
      }
    } else if (req.user.role === 'lawyer') {
      const lawyer = db.prepare('SELECT id, name FROM lawyers WHERE user_id = ?').get(req.user.id);
      if (req.body?.accept === true && lawyer && row.assigned_lawyer_id === null) {
        nextLawyerId = lawyer.id;
        nextStatus = 'assigned';
      }
      if (REQUEST_STATUSES.includes(req.body?.status)) {
        nextStatus = req.body.status;
      }
      if (req.body?.resolution_note !== undefined) {
        nextResolution = cleanString(req.body.resolution_note, 1000);
      }
    } else if (req.user.role === 'admin') {
      if (REQUEST_STATUSES.includes(req.body?.status)) {
        nextStatus = req.body.status;
      }
      if (URGENCY_LEVELS.includes(req.body?.urgency)) {
        nextUrgency = req.body.urgency;
      }
      if (req.body?.assigned_lawyer_id !== undefined) {
        const lid = req.body.assigned_lawyer_id === null || req.body.assigned_lawyer_id === ''
          ? null
          : parsePositiveInt(req.body.assigned_lawyer_id);
        if (lid !== null) {
          const valid = db.prepare('SELECT id FROM lawyers WHERE id = ?').get(lid);
          if (!valid) return res.status(400).json({ error: 'Selected lawyer not found.' });
          nextLawyerId = valid.id;
          if (row.status === 'submitted' || row.status === 'under_review') {
            nextStatus = req.body?.status && REQUEST_STATUSES.includes(req.body.status) ? req.body.status : 'assigned';
          }
        } else {
          nextLawyerId = null;
        }
      }
      if (req.body?.resolution_note !== undefined) {
        nextResolution = cleanString(req.body.resolution_note, 1000);
      }
    }

    db.prepare(
      `UPDATE aid_requests
       SET status = ?, urgency = ?, assigned_lawyer_id = ?, resolution_note = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextStatus, nextUrgency, nextLawyerId, nextResolution, id);

    // If case newly resolved, increment lawyer's cases_helped counter
    if (row.status !== 'resolved' && nextStatus === 'resolved' && nextLawyerId) {
      db.prepare('UPDATE lawyers SET cases_helped = cases_helped + 1 WHERE id = ?').run(nextLawyerId);
    }

    // Add concise system message & send notifications if status or assignment changed
    if (row.status !== nextStatus || row.assigned_lawyer_id !== nextLawyerId) {
      const stageInfo = mapStatusToStage(nextStatus);
      const note =
        row.assigned_lawyer_id !== nextLawyerId && nextLawyerId
          ? `Case assigned to pro-bono counsel. Status: ${stageInfo.status_stage_label}.`
          : `Case status updated to ${stageInfo.status_stage_label} by ${req.user.name}.`;
      db.prepare(
        `INSERT INTO case_messages (request_id, sender_id, sender_name, sender_role, body)
         VALUES (?, NULL, 'AidLink Case Updates', 'system', ?)`
      ).run(id, note);

      if (row.user_id && row.user_id !== req.user.id) {
        createNotification(db, {
          userId: row.user_id,
          type: 'request_update',
          title: `Request ${row.ref_code} is now ${stageInfo.status_stage_label}`,
          body: note,
          targetPage: 'cases',
          targetId: id,
        });
      }
      if (nextLawyerId && row.assigned_lawyer_id !== nextLawyerId) {
        const assignedLaw = db.prepare('SELECT user_id FROM lawyers WHERE id = ?').get(nextLawyerId);
        if (assignedLaw?.user_id && assignedLaw.user_id !== req.user.id) {
          createNotification(db, {
            userId: assignedLaw.user_id,
            type: 'request_update',
            title: `Case ${row.ref_code} assigned to you`,
            body: `You have been assigned "${row.title}" (${row.category}).`,
            targetPage: 'cases',
            targetId: id,
          });
        }
      }
    }

    const updated = db.prepare('SELECT * FROM aid_requests WHERE id = ?').get(id);
    const updatedStage = mapStatusToStage(updated.status).status_stage;
    db.prepare(
      `UPDATE assistance_requests
       SET status = ?, tracking_stage = ?, urgency = ?, assigned_lawyer_id = ?, resolution_note = ?, updated_at = ?
       WHERE ref_code = ?`
    ).run(updated.status, updatedStage, updated.urgency, updated.assigned_lawyer_id, updated.resolution_note || '', updated.updated_at, updated.ref_code);
    res.json({ request: hydrateRequest(db, updated, true) });
  });

  // Add message to case thread
  router.post('/:id/messages', authMw.requireAuth, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid case ID.' });

    const row = db.prepare('SELECT * FROM aid_requests WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: 'Legal aid request not found.' });
    if (!canAccessRequest(db, req.user, row)) {
      return res.status(403).json({ error: 'You do not have permission to post to this case.' });
    }

    const body = cleanString(req.body?.body, 2000);
    if (body.length < 2) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    const result = db
      .prepare(
        `INSERT INTO case_messages (request_id, sender_id, sender_name, sender_role, body)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, req.user.id, req.user.name, req.user.role, body);

    db.prepare("UPDATE aid_requests SET updated_at = datetime('now') WHERE id = ?").run(id);

    // Notify the other party of the new case message
    if (row.user_id && row.user_id !== req.user.id) {
      createNotification(db, {
        userId: row.user_id,
        type: 'message',
        title: `New message on ${row.ref_code}`,
        body: `${req.user.name}: ${body.slice(0, 140)}`,
        targetPage: 'cases',
        targetId: id,
      });
    } else if (row.assigned_lawyer_id) {
      const assignedLaw = db.prepare('SELECT user_id FROM lawyers WHERE id = ?').get(row.assigned_lawyer_id);
      if (assignedLaw?.user_id && assignedLaw.user_id !== req.user.id) {
        createNotification(db, {
          userId: assignedLaw.user_id,
          type: 'message',
          title: `Citizen reply on ${row.ref_code}`,
          body: `${req.user.name}: ${body.slice(0, 140)}`,
          targetPage: 'cases',
          targetId: id,
        });
      }
    }

    const msg = db.prepare('SELECT * FROM case_messages WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ message: msg });
  });

  // Upload evidence attachment to case
  router.post('/:id/attachments', authMw.requireAuth, (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message });
      next();
    });
  }, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      if (req.file?.path) fs.unlink(req.file.path, () => {});
      return res.status(400).json({ error: 'Invalid case ID.' });
    }

    const row = db.prepare('SELECT * FROM aid_requests WHERE id = ?').get(id);
    if (!row || !canAccessRequest(db, req.user, row)) {
      if (req.file?.path) fs.unlink(req.file.path, () => {});
      return res.status(row ? 403 : 404).json({ error: row ? 'Forbidden.' : 'Case not found.' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Please select a file to upload (PDF, PNG, JPG, WEBP, or TXT, max 5 MB).' });
    }

    const safeOriginal = cleanString(path.basename(req.file.originalname), 140) || 'attachment';
    const result = db
      .prepare(
        `INSERT INTO case_attachments (request_id, original_name, stored_name, mime_type, size_bytes, uploaded_by_id)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, safeOriginal, req.file.filename, req.file.mimetype, req.file.size, req.user.id);

    db.prepare("UPDATE aid_requests SET updated_at = datetime('now') WHERE id = ?").run(id);

    const att = db
      .prepare(
        'SELECT id, request_id, original_name, mime_type, size_bytes, created_at FROM case_attachments WHERE id = ?'
      )
      .get(result.lastInsertRowid);
    res.status(201).json({ attachment: att });
  });

  // Download attachment safely
  router.get('/:id/attachments/:attId/download', authMw.requireAuth, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const attId = parsePositiveInt(req.params.attId);
    if (!id || !attId) return res.status(400).json({ error: 'Invalid ID.' });

    const row = db.prepare('SELECT * FROM aid_requests WHERE id = ?').get(id);
    if (!row || !canAccessRequest(db, req.user, row)) {
      return res.status(row ? 403 : 404).json({ error: row ? 'Forbidden.' : 'Case not found.' });
    }

    const att = db
      .prepare('SELECT * FROM case_attachments WHERE id = ? AND request_id = ?')
      .get(attId, id);
    if (!att) return res.status(404).json({ error: 'Attachment not found.' });

    const resolvedPath = path.resolve(config.uploadDir, path.basename(att.stored_name));
    if (!resolvedPath.startsWith(path.resolve(config.uploadDir))) {
      return res.status(400).json({ error: 'Invalid file path.' });
    }
    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({ error: 'File no longer exists on server.' });
    }

    res.download(resolvedPath, att.original_name);
  });

  // Delete request (admin or owning citizen while still submitted)
  router.delete('/:id', authMw.requireAuth, (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid case ID.' });

    const row = db.prepare('SELECT * FROM aid_requests WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: 'Case not found.' });

    const isOwner = row.user_id && row.user_id === req.user.id;
    if (req.user.role !== 'admin' && !(isOwner && row.status === 'submitted')) {
      return res.status(403).json({ error: 'Only administrators or applicants (while submitted) can delete a request.' });
    }

    const files = db.prepare('SELECT stored_name FROM case_attachments WHERE request_id = ?').all(id);
    for (const f of files) {
      const p = path.resolve(config.uploadDir, path.basename(f.stored_name));
      if (p.startsWith(path.resolve(config.uploadDir)) && fs.existsSync(p)) {
        fs.unlinkSync(p);
      }
    }

    db.prepare('DELETE FROM aid_requests WHERE id = ?').run(id);
    db.prepare('DELETE FROM assistance_requests WHERE ref_code = ?').run(row.ref_code);
    res.json({ deleted: true, id });
  });

  return router;
}
