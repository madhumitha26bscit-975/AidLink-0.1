-- =====================================================================
-- AidLink Core Database Schema (SQLite / Standard SQL Reference)
-- Core Tables: users, administrators, legal_resources,
--              assistance_requests, notifications, feedback
-- =====================================================================

PRAGMA foreign_keys = ON;

-- 1. USERS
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

-- 2. ADMINISTRATORS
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

-- 3. LEGAL RESOURCES (Unified catalog covering guides, awareness topics, clinics, NGOs, orgs, advocates, templates, workshops, helplines, announcements)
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

-- 4. ASSISTANCE REQUESTS (with 3-stage tracking: pending | in_progress | completed)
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

-- 5. NOTIFICATIONS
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

-- 6. FEEDBACK (Reviews & Suggestions)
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

-- Indexes
CREATE INDEX IF NOT EXISTS idx_legal_resources_type ON legal_resources(resource_type, category);
CREATE INDEX IF NOT EXISTS idx_assistance_requests_stage ON assistance_requests(tracking_stage);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_feedback_kind ON feedback(kind);
