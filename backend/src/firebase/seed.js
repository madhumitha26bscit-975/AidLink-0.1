import { config } from '../config.js';
import { openDatabase } from '../db.js';
import {
  seedAnnouncementsIfEmpty,
  seedAwarenessTopicsIfEmpty,
  seedDatabase,
  seedDirectoryOrganizations,
} from '../seed.js';
import { getFirebaseState } from './client.js';
import { syncSqliteToFirestore } from './repository.js';

async function main() {
  const fb = getFirebaseState();
  if (!fb.configured || !fb.db) {
    console.error('[AidLink Firebase Seed] Cloud Firestore is NOT configured.');
    console.error(`Reason: ${fb.reason}`);
    console.error('See backend/docs/FIREBASE_SETUP.md or .env.example to configure credentials.');
    process.exit(1);
  }

  const sqliteDb = openDatabase(config.dbPath);
  seedDatabase(sqliteDb);
  seedAnnouncementsIfEmpty(sqliteDb);
  seedAwarenessTopicsIfEmpty(sqliteDb);
  seedDirectoryOrganizations(sqliteDb);

  console.log(`[AidLink Firebase Seed] Syncing data to Firestore project "${fb.projectId}" (${fb.mode})...`);
  const result = await syncSqliteToFirestore(sqliteDb, fb.db);
  console.log(`[AidLink Firebase Seed] Done! Wrote ${result.totalWrites} documents.`);
  console.table(result.collections);
  sqliteDb.close();
}

main().catch((err) => {
  console.error('[AidLink Firebase Seed Error]', err);
  process.exit(1);
});
