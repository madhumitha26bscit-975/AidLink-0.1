export function createNotification(db, { userId, type = 'system', title, body, targetPage = 'dashboard', targetId = '' }) {
  if (!userId || !title || !body) return null;
  try {
    const info = db
      .prepare(
        `INSERT INTO notifications (user_id, type, title, body, target_page, target_id, is_read)
         VALUES (?, ?, ?, ?, ?, ?, 0)`
      )
      .run(Number(userId), type, String(title).slice(0, 180), String(body).slice(0, 500), targetPage, String(targetId || ''));
    return info.lastInsertRowid;
  } catch {
    return null;
  }
}

export function broadcastNotification(db, { type = 'legal_awareness', title, body, targetPage = 'rights', targetId = '', excludeUserId = null }) {
  try {
    const users = db.prepare('SELECT id FROM users').all();
    const stmt = db.prepare(
      `INSERT INTO notifications (user_id, type, title, body, target_page, target_id, is_read)
       VALUES (?, ?, ?, ?, ?, ?, 0)`
    );
    let count = 0;
    for (const u of users) {
      if (excludeUserId && Number(u.id) === Number(excludeUserId)) continue;
      stmt.run(u.id, type, String(title).slice(0, 180), String(body).slice(0, 500), targetPage, String(targetId || ''));
      count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}

export function notifyAdmins(db, { type = 'request_update', title, body, targetPage = 'admin', targetId = '' }) {
  try {
    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
    for (const a of admins) {
      createNotification(db, { userId: a.id, type, title, body, targetPage, targetId });
    }
  } catch {
    // non-fatal
  }
}
