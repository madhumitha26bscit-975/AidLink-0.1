import { Router } from 'express';
import { getFirebaseState } from '../firebase/client.js';
import { getFirestoreCollectionCounts, syncSqliteToFirestore } from '../firebase/repository.js';

export function createFirebaseRouter(sqliteDb, authMw) {
  const router = Router();

  // Honest connection status (never exposes secrets)
  router.get('/status', (_req, res) => {
    const fb = getFirebaseState();
    res.json({
      configured: fb.configured,
      mode: fb.mode,
      project_id: fb.projectId,
      database_id: fb.databaseId,
      emulator_host: fb.emulatorHost || null,
      active_primary_db: 'sqlite',
      message: fb.configured
        ? `Firebase Cloud Firestore connected (${fb.mode}).`
        : fb.reason,
    });
  });

  // Live Firestore collection counts (Admin only)
  router.get('/collections', authMw.requireRole('admin'), async (_req, res) => {
    const fb = getFirebaseState();
    if (!fb.configured || !fb.db) {
      return res.status(503).json({
        error: 'Cloud Firestore is not configured yet.',
        reason: fb.reason,
      });
    }
    try {
      const counts = await getFirestoreCollectionCounts(fb.db);
      res.json({ project_id: fb.projectId, counts });
    } catch (err) {
      res.status(502).json({ error: err?.message || 'Could not query Cloud Firestore.' });
    }
  });

  // Sync all AidLink SQLite records into Cloud Firestore (Admin only)
  router.post('/sync', authMw.requireRole('admin'), async (_req, res) => {
    const fb = getFirebaseState();
    if (!fb.configured || !fb.db) {
      return res.status(503).json({
        error: 'Cloud Firestore is not configured yet. Add credentials to .env and restart the server.',
        reason: fb.reason,
      });
    }
    try {
      const result = await syncSqliteToFirestore(sqliteDb, fb.db);
      res.json({
        message: `Successfully synced ${result.totalWrites} documents to Cloud Firestore (${fb.projectId}).`,
        ...result,
      });
    } catch (err) {
      res.status(502).json({ error: err?.message || 'Failed to sync to Cloud Firestore.' });
    }
  });

  return router;
}
