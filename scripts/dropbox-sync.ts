/**
 * Re-index the Dropbox Database folder. Same as the "Sync from Dropbox" button.
 *   npm run market:sync
 * Schedule it (Railway cron, or any scheduler hitting GET /api/market-intel/sync
 * with "Authorization: Bearer $CRON_SECRET") so new drops show up on their own.
 */
import { syncDropboxDatabase } from "../lib/dropbox";
import { prisma } from "../lib/prisma";

syncDropboxDatabase()
  .then((r) => console.log(`Synced: ${r.filesSeen} files, ${r.created} new, ${r.updated} updated, ${r.removed} removed from index.`))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
