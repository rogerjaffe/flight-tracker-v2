import { openDatabase } from "../db/index.js";
import { startWorker } from "../worker.js";
import config from "../../config.json" with { type: "json" };
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { Config, Fr24 } from "../types.js";
import { Impit } from "impit";
import { icaoHexToNNumber } from "../utilities/icaoHexToNNumber.js";
import { initSwimFlightsTable } from "../swim/flights.js";

if (!config.swim.enabled) {
  process.exit(0);
}

/**
 * Worker function to set the has_swim flag in the priority data table
 * when SWIM data is available
 */
// 1. Define your async task
async function checkHasSwim(
  signal: AbortSignal,
  db: DatabaseSync,
): Promise<void> {
  if (signal.aborted) return;
  initSwimFlightsTable(db);
  // swim_flights has no hex column; link queue to swim on the flight/callsign.
  db.prepare(
    `
    UPDATE queue SET hasSwim = 1
    WHERE hasSwim = 0
      AND flight IS NOT NULL AND TRIM(flight) <> ''
      AND EXISTS (
        SELECT 1 FROM swim_flights s
        WHERE s.callsign = queue.flight
           OR s.mainline_callsign = queue.flight
      )
  `,
  ).run();
}

const db = openDatabase(false);
// createAdsbTable(db);
const worker = startWorker(
  checkHasSwim,
  config.swim.has_swim_poll_interval,
  db,
);

// Optional: Listen for completion anywhere in your app
worker.finished.then(() => {
  db.close();
  console.log("Notification: Worker has cleanly shut down.");
});

// 3. Handle shutdown signals (e.g., SIGINT / SIGTERM)
async function shutdown() {
  console.log("\nKill command received. Waiting for active task to finish...");
  await worker.kill();
  console.log("Shutdown complete. Exiting process.");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
