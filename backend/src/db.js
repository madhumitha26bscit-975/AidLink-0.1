import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  initSchema(db);
  return db;
}

export function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'lawyer', 'admin')),
      phone TEXT DEFAULT '',
      city TEXT DEFAULT '',
      state TEXT DEFAULT '',
      preferred_language TEXT DEFAULT 'English',
      token_version INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rights_guides (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      key_rights_json TEXT NOT NULL DEFAULT '[]',
      action_steps_json TEXT NOT NULL DEFAULT '[]',
      documents_json TEXT NOT NULL DEFAULT '[]',
      laws_json TEXT NOT NULL DEFAULT '[]',
      helplines_json TEXT NOT NULL DEFAULT '[]',
      keywords TEXT NOT NULL DEFAULT '',
      read_minutes INTEGER NOT NULL DEFAULT 5,
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      guide_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, guide_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (guide_id) REFERENCES rights_guides(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS legal_clinics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      org_category TEXT NOT NULL DEFAULT 'legal_aid_center' CHECK (
        org_category IN ('legal_aid_center', 'ngo', 'legal_service_org')
      ),
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      address TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT DEFAULT '',
      website TEXT DEFAULT '',
      hours TEXT NOT NULL,
      services_json TEXT NOT NULL DEFAULT '[]',
      languages_json TEXT NOT NULL DEFAULT '[]',
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lawyers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      name TEXT NOT NULL,
      bar_id TEXT NOT NULL,
      specialty TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      experience_years INTEGER NOT NULL DEFAULT 1,
      languages_json TEXT NOT NULL DEFAULT '[]',
      bio TEXT NOT NULL,
      pro_bono_available INTEGER NOT NULL DEFAULT 1,
      cases_helped INTEGER NOT NULL DEFAULT 0,
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS aid_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      applicant_name TEXT NOT NULL,
      applicant_email TEXT NOT NULL,
      applicant_phone TEXT DEFAULT '',
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      category TEXT NOT NULL,
      urgency TEXT NOT NULL DEFAULT 'normal' CHECK (urgency IN ('urgent', 'high', 'normal')),
      language TEXT NOT NULL DEFAULT 'English',
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      eligibility_flag TEXT NOT NULL DEFAULT 'not_checked',
      assigned_lawyer_id INTEGER,
      preferred_clinic_id INTEGER,
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (
        status IN ('submitted', 'under_review', 'assigned', 'in_progress', 'resolved', 'closed')
      ),
      resolution_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (assigned_lawyer_id) REFERENCES lawyers(id) ON DELETE SET NULL,
      FOREIGN KEY (preferred_clinic_id) REFERENCES legal_clinics(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS case_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      sender_id INTEGER,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (request_id) REFERENCES aid_requests(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS case_attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      uploaded_by_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (request_id) REFERENCES aid_requests(id) ON DELETE CASCADE,
      FOREIGN KEY (uploaded_by_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS eligibility_checks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      annual_income INTEGER NOT NULL,
      category_flags_json TEXT NOT NULL DEFAULT '[]',
      issue_category TEXT NOT NULL,
      is_eligible INTEGER NOT NULL,
      reasons_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS document_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      fields_json TEXT NOT NULL DEFAULT '[]',
      body_template TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workshops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      mode TEXT NOT NULL CHECK (mode IN ('Online', 'In-Person', 'Hybrid')),
      venue TEXT NOT NULL,
      city TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_time TEXT NOT NULL,
      host TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 50,
      registered_count INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workshop_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workshop_id INTEGER NOT NULL,
      user_id INTEGER,
      attendee_name TEXT NOT NULL,
      attendee_email TEXT NOT NULL COLLATE NOCASE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(workshop_id, attendee_email),
      FOREIGN KEY (workshop_id) REFERENCES workshops(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS helplines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      number TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      availability TEXT NOT NULL,
      region TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'info' CHECK (priority IN ('urgent', 'important', 'info')),
      summary TEXT NOT NULL,
      action_label TEXT DEFAULT '',
      action_target TEXT DEFAULT 'rights',
      published_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS awareness_topics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      group_type TEXT NOT NULL CHECK (group_type IN ('fundamental_rights', 'citizens_rights', 'essential_laws')),
      badge_label TEXT NOT NULL,
      title TEXT NOT NULL,
      simple_summary TEXT NOT NULL,
      everyday_example TEXT NOT NULL,
      why_it_matters TEXT NOT NULL,
      key_points_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT DEFAULT '',
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('request_update', 'legal_awareness', 'message', 'system')),
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      target_page TEXT NOT NULL DEFAULT 'dashboard',
      target_id TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      author_name TEXT NOT NULL,
      author_email TEXT DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'review' CHECK (kind IN ('review', 'suggestion')),
      category TEXT NOT NULL DEFAULT 'Overall Experience',
      rating INTEGER CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    -- Dedicated explicit domain tables for administrators, legal_resources, and assistance_requests
    CREATE TABLE IF NOT EXISTS administrators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      admin_code TEXT NOT NULL UNIQUE,
      department TEXT NOT NULL DEFAULT 'Legal Aid Coordination',
      access_level TEXT NOT NULL DEFAULT 'super_admin' CHECK (access_level IN ('super_admin', 'coordinator', 'moderator')),
      assigned_region TEXT NOT NULL DEFAULT 'Pan-India',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS legal_resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_key TEXT NOT NULL UNIQUE,
      resource_type TEXT NOT NULL CHECK (
        resource_type IN (
          'guide', 'awareness_topic', 'legal_aid_center', 'ngo', 'legal_service_org',
          'lawyer', 'template', 'workshop', 'helpline', 'announcement'
        )
      ),
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      source_table TEXT NOT NULL,
      source_id INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assistance_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      applicant_name TEXT NOT NULL,
      applicant_email TEXT NOT NULL,
      applicant_phone TEXT DEFAULT '',
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      category TEXT NOT NULL,
      urgency TEXT NOT NULL DEFAULT 'normal' CHECK (urgency IN ('urgent', 'high', 'normal')),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (
        status IN ('submitted', 'under_review', 'assigned', 'in_progress', 'resolved', 'closed')
      ),
      tracking_stage TEXT NOT NULL DEFAULT 'pending' CHECK (
        tracking_stage IN ('pending', 'in_progress', 'completed')
      ),
      assigned_lawyer_id INTEGER,
      preferred_clinic_id INTEGER,
      resolution_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (assigned_lawyer_id) REFERENCES lawyers(id) ON DELETE SET NULL,
      FOREIGN KEY (preferred_clinic_id) REFERENCES legal_clinics(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_legal_resources_type ON legal_resources(resource_type, category);
    CREATE INDEX IF NOT EXISTS idx_assistance_requests_stage ON assistance_requests(tracking_stage);
    CREATE INDEX IF NOT EXISTS idx_feedback_kind ON feedback(kind);

    CREATE INDEX IF NOT EXISTS idx_guides_category ON rights_guides(category);
    CREATE INDEX IF NOT EXISTS idx_requests_user ON aid_requests(user_id);
    CREATE INDEX IF NOT EXISTS idx_requests_status ON aid_requests(status);
    CREATE INDEX IF NOT EXISTS idx_messages_request ON case_messages(request_id);
    CREATE INDEX IF NOT EXISTS idx_lawyers_specialty ON lawyers(specialty);
    CREATE INDEX IF NOT EXISTS idx_clinics_city ON legal_clinics(city);
    CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);
  `);

  // Safe migration for pre-existing DBs created before token_version existed
  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('token_version')) {
    db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;');
  }

  // Safe migration for legal_clinics org_category & website columns
  const clinicCols = db.prepare('PRAGMA table_info(legal_clinics)').all().map((c) => c.name);
  if (!clinicCols.includes('org_category')) {
    db.exec("ALTER TABLE legal_clinics ADD COLUMN org_category TEXT NOT NULL DEFAULT 'legal_aid_center';");
  }
  if (!clinicCols.includes('website')) {
    db.exec("ALTER TABLE legal_clinics ADD COLUMN website TEXT DEFAULT '';");
  }
}

export function safeJsonParse(raw, fallback = []) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function runTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
