import { createApp } from './app.js';
import { config } from './config.js';
import { openDatabase } from './db.js';
import {
  seedAnnouncementsIfEmpty,
  seedAwarenessTopicsIfEmpty,
  seedDatabase,
  seedDirectoryOrganizations,
  seedFeedbackIfEmpty,
  seedNotificationsIfEmpty,
  syncCoreDomainTables,
} from './seed.js';

const db = openDatabase(config.dbPath);
const seedResult = seedDatabase(db);
seedAnnouncementsIfEmpty(db);
seedAwarenessTopicsIfEmpty(db);
seedDirectoryOrganizations(db);
seedNotificationsIfEmpty(db);
seedFeedbackIfEmpty(db);
syncCoreDomainTables(db);
if (!seedResult.skipped) {
  console.log(`[AidLink] Initialized & seeded SQLite database at ${config.dbPath}`);
}

const app = createApp(db, config);
const server = app.listen(config.port, () => {
  console.log(`[AidLink] Server running on http://localhost:${config.port}`);
  console.log(`[AidLink] API health check: http://localhost:${config.port}/api/health`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
