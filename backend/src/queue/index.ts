import { openDatabase } from "../db/index.js";
import { startWorker } from "../worker.js";
import { DatabaseSync } from "node:sqlite";
import config from "../../config.json" with { type: "json" };

/**
 * Worker function to create and update the queue table keeping track of
 * flights and the order in which they should appear with flight server
 * requests
 */
export const createQueueTable = (db: DatabaseSync) => {
  const sql = `
    DROP TABLE IF EXISTS queue;
    DROP INDEX IF EXISTS queue_idx_hex;
    DROP INDEX IF EXISTS queue_idx_seq;
    DROP TRIGGER IF EXISTS trg_delete_queue_on_adsb_history_delete;
    CREATE TABLE queue (
     hex    TEXT    PRIMARY KEY,
     flight TEXT,
     hasSwim INTEGER,
     hasFr24 INTEGER,
     seq    INTEGER
    );
    CREATE INDEX IF NOT EXISTS queue_idx_hex ON queue(hex);
    CREATE INDEX IF NOT EXISTS queue_idx_seq ON queue(seq);
    CREATE TRIGGER IF NOT EXISTS trg_delete_queue_on_adsb_history_delete
      AFTER DELETE ON adsb_history
      FOR EACH ROW
    BEGIN
      DELETE FROM queue WHERE hex = OLD.hex;
    END;
  `;
  db.exec(sql);
};

async function syncQueue(signal: AbortSignal, db: DatabaseSync): Promise<void> {
  if (signal.aborted) return;

  const pending = db
    .prepare(
      `SELECT DISTINCT h.hex AS hex, h.flight AS flight
       FROM adsb_history h
       WHERE h.hex IS NOT NULL AND h.hex <> ''
         AND h.flight IS NOT NULL AND h.flight <> ''
         AND NOT EXISTS (SELECT 1 FROM queue q WHERE q.hex = h.hex)`,
    )
    .all() as { hex: string; flight: string }[];

  for (const row of pending) {
    if (signal.aborted) return;
    const flight = (row.flight ?? "").trim();
    const hasSwim = 0;
    const hasFr24 = -1;
    const nextSeq = (
      db.prepare(`SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM queue`).get() as {
        n: number;
      }
    ).n;
    db.prepare(
      `INSERT INTO queue (hex, flight, hasSwim, hasFr24, seq) VALUES (?, ?, ?, ?, ?) ON CONFLICT(hex) DO NOTHING`,
    ).run(row.hex, flight, hasSwim, hasFr24, nextSeq);
  }
}

const db = openDatabase(false);
// createQueueTable(db);
const worker = startWorker(syncQueue, config.queue.poll_interval, db);

Promise.all([worker.finished]).then(() => {
  db.close();
  console.log("Notification: Worker has cleanly shut down.");
});

async function shutdown() {
  console.log("\nKill command received. Waiting for active task to finish...");
  await worker.kill();
  console.log("Shutdown complete. Exiting process.");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
