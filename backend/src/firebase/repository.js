import { safeJsonParse } from '../db.js';

export const FIRESTORE_COLLECTIONS = [
  'users',
  'administrators',
  'legal_resources',
  'assistance_requests',
  'rights_guides',
  'legal_clinics',
  'lawyers',
  'aid_requests',
  'eligibility_checks',
  'document_templates',
  'workshops',
  'workshop_registrations',
  'helplines',
  'announcements',
  'awareness_topics',
  'notifications',
  'feedback',
];

async function commitBatches(firestoreDb, operations) {
  const BATCH_LIMIT = 400;
  let committed = 0;
  for (let i = 0; i < operations.length; i += BATCH_LIMIT) {
    const slice = operations.slice(i, i + BATCH_LIMIT);
    const batch = firestoreDb.batch();
    for (const op of slice) {
      batch.set(op.ref, op.data, { merge: true });
    }
    await batch.commit();
    committed += slice.length;
  }
  return committed;
}

/**
 * Syncs all AidLink relational SQLite records into Cloud Firestore collections
 * preserving clean document IDs and subcollections (`users/{id}/bookmarks`, `aid_requests/{id}/messages`).
 */
export async function syncSqliteToFirestore(sqliteDb, firestoreDb) {
  if (!firestoreDb) {
    throw new Error('Cloud Firestore is not configured.');
  }

  const ops = [];
  const summary = {};

  const pushRows = (collectionName, rows, transform = (r) => r, idFn = (r) => String(r.id)) => {
    for (const row of rows) {
      ops.push({
        ref: firestoreDb.collection(collectionName).doc(idFn(row)),
        data: transform(row),
      });
    }
    summary[collectionName] = rows.length;
  };

  pushRows('users', sqliteDb.prepare('SELECT id, name, email, role, phone, city, state, preferred_language, token_version, created_at FROM users').all());
  pushRows('administrators', sqliteDb.prepare('SELECT * FROM administrators').all());
  pushRows('legal_resources', sqliteDb.prepare('SELECT * FROM legal_resources').all(), (r) => r, (r) => r.resource_key.replace(':', '_'));
  pushRows('assistance_requests', sqliteDb.prepare('SELECT * FROM assistance_requests').all());
  pushRows('notifications', sqliteDb.prepare('SELECT * FROM notifications').all());
  pushRows('feedback', sqliteDb.prepare('SELECT id, user_id, author_name, kind, category, rating, title, message, created_at FROM feedback').all());

  pushRows('rights_guides', sqliteDb.prepare('SELECT * FROM rights_guides').all(), (g) => ({
    id: g.id,
    slug: g.slug,
    title: g.title,
    category: g.category,
    summary: g.summary,
    key_rights: safeJsonParse(g.key_rights_json, []),
    action_steps: safeJsonParse(g.action_steps_json, []),
    documents: safeJsonParse(g.documents_json, []),
    laws: safeJsonParse(g.laws_json, []),
    helplines: safeJsonParse(g.helplines_json, []),
    keywords: g.keywords,
    read_minutes: g.read_minutes,
    is_featured: Boolean(g.is_featured),
    created_at: g.created_at,
    updated_at: g.updated_at,
  }), (g) => g.slug);

  const bookmarks = sqliteDb.prepare('SELECT * FROM bookmarks').all();
  for (const b of bookmarks) {
    ops.push({
      ref: firestoreDb.collection('users').doc(String(b.user_id)).collection('bookmarks').doc(String(b.guide_id)),
      data: { guide_id: b.guide_id, created_at: b.created_at },
    });
  }
  summary.bookmarks = bookmarks.length;

  pushRows('legal_clinics', sqliteDb.prepare('SELECT * FROM legal_clinics').all(), (c) => ({
    id: c.id,
    name: c.name,
    type: c.type,
    org_category: c.org_category,
    city: c.city,
    state: c.state,
    address: c.address,
    phone: c.phone,
    email: c.email || '',
    website: c.website || '',
    hours: c.hours,
    services: safeJsonParse(c.services_json, []),
    languages: safeJsonParse(c.languages_json, []),
    verified: Boolean(c.verified),
    created_at: c.created_at,
  }));

  pushRows('lawyers', sqliteDb.prepare('SELECT * FROM lawyers').all(), (l) => ({
    id: l.id,
    user_id: l.user_id,
    name: l.name,
    bar_id: l.bar_id,
    specialty: l.specialty,
    city: l.city,
    state: l.state,
    experience_years: l.experience_years,
    languages: safeJsonParse(l.languages_json, []),
    bio: l.bio,
    pro_bono_available: Boolean(l.pro_bono_available),
    cases_helped: l.cases_helped,
    verified: Boolean(l.verified),
    created_at: l.created_at,
  }));

  pushRows('aid_requests', sqliteDb.prepare('SELECT * FROM aid_requests').all());

  const messages = sqliteDb.prepare('SELECT * FROM case_messages').all();
  for (const m of messages) {
    ops.push({
      ref: firestoreDb.collection('aid_requests').doc(String(m.request_id)).collection('messages').doc(String(m.id)),
      data: {
        id: m.id,
        request_id: m.request_id,
        sender_id: m.sender_id,
        sender_name: m.sender_name,
        sender_role: m.sender_role,
        body: m.body,
        created_at: m.created_at,
      },
    });
  }
  summary.case_messages = messages.length;

  pushRows('eligibility_checks', sqliteDb.prepare('SELECT * FROM eligibility_checks').all(), (e) => ({
    id: e.id,
    user_id: e.user_id,
    annual_income: e.annual_income,
    category_flags: safeJsonParse(e.category_flags_json, []),
    issue_category: e.issue_category,
    is_eligible: Boolean(e.is_eligible),
    reasons: safeJsonParse(e.reasons_json, []),
    created_at: e.created_at,
  }));

  pushRows('document_templates', sqliteDb.prepare('SELECT * FROM document_templates').all(), (t) => ({
    id: t.id,
    slug: t.slug,
    title: t.title,
    category: t.category,
    description: t.description,
    fields: safeJsonParse(t.fields_json, []),
    body_template: t.body_template,
    created_at: t.created_at,
  }), (t) => t.slug);

  pushRows('workshops', sqliteDb.prepare('SELECT * FROM workshops').all());
  pushRows('workshop_registrations', sqliteDb.prepare('SELECT * FROM workshop_registrations').all());
  pushRows('helplines', sqliteDb.prepare('SELECT * FROM helplines').all(), (h) => h, (h) => h.number);
  pushRows('announcements', sqliteDb.prepare('SELECT * FROM announcements').all());
  pushRows('awareness_topics', sqliteDb.prepare('SELECT * FROM awareness_topics').all(), (t) => ({
    id: t.id,
    slug: t.slug,
    group_type: t.group_type,
    badge_label: t.badge_label,
    title: t.title,
    simple_summary: t.simple_summary,
    everyday_example: t.everyday_example,
    why_it_matters: t.why_it_matters,
    key_points: safeJsonParse(t.key_points_json, []),
  }), (t) => t.slug);

  const totalWrites = await commitBatches(firestoreDb, ops);
  return { totalWrites, collections: summary, synced_at: new Date().toISOString() };
}

export async function getFirestoreCollectionCounts(firestoreDb) {
  const counts = {};
  for (const name of FIRESTORE_COLLECTIONS) {
    const snap = await firestoreDb.collection(name).count().get();
    counts[name] = snap.data().count;
  }
  return counts;
}
