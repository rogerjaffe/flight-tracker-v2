import { openDatabase } from "../db/index.js";
import { startWorker } from "../worker.js";
import config from "../../config.json" with { type: "json" };
import { DatabaseSync } from "node:sqlite";
import { Config } from "../types.js";

// 1. Define your async task
async function clean(
  signal: AbortSignal,
  db: DatabaseSync,
  config: Config,
): Promise<void> {
  // Examples using signal:
  // const response = await fetch(url, { signal });
  if (signal.aborted) return;
  const now = Math.floor(new Date().getTime() / 1000);
  const sql = `
    DELETE FROM adsb_history
    WHERE last_update + ${config.clean.adsb_age} < ${now};
    DELETE FROM swim_flights WHERE updated_at + ${config.clean.swim_age} < ${now};
  `;
  db.exec(sql);
}

const db = openDatabase(false);
const worker = startWorker(clean, config.clean.poll_interval, db, config);

// Optional: Listen for completion anywhere in your app
worker.finished.then(() => {
  db.close();
  console.log("Notification: Cleaner has cleanly shut down.");
});

// 3. Handle shutdown signals (e.g., SIGINT / SIGTERM)
async function shutdown() {
  console.log("\nKill command received. Waiting for active task to finish...");
  await worker.kill();
  console.log("[Cleaner] Shutdown complete. Exiting process.");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
