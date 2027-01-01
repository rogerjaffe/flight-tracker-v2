import { DatabaseSync } from "node:sqlite";
import { initSwimFlightsTable } from "../swim/flights.js";

export const createSwimTables = (db: DatabaseSync) => {
  initSwimFlightsTable(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS swim_schema (
      msg_type   TEXT NOT NULL,
      tag        TEXT NOT NULL,
      attrs      TEXT NOT NULL DEFAULT '[]',
      root_attrs TEXT NOT NULL DEFAULT '[]',
      sample     TEXT,
      seen_count INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (msg_type, tag)
    );
  `);
};
