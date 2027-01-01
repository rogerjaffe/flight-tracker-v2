import { DatabaseSync } from "node:sqlite";

export const createSwimTables = (db: DatabaseSync) => {
  const sql = `
    CREATE TABLE IF NOT EXISTS swim_flights (
      leg_key           TEXT PRIMARY KEY,
      msg_type          TEXT,
      flight_ref        TEXT,
      source_ts         TEXT,
      callsign          TEXT NOT NULL,
      mainline_callsign TEXT,
      origin            TEXT,
      destination       TEXT,
      aircraft_type     TEXT,
      sched_dep         TEXT,
      est_dep           TEXT,
      act_dep           TEXT,
      sched_arr         TEXT,
      est_arr           TEXT,
      act_arr           TEXT,
      updated_at        REAL NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_swim_flights_callsign 
      ON swim_flights (callsign);

    CREATE INDEX IF NOT EXISTS idx_swim_flights_mainline_callsign 
      ON swim_flights (mainline_callsign);

    CREATE INDEX IF NOT EXISTS idx_swim_flights_updated_at 
      ON swim_flights (updated_at);

    CREATE TABLE IF NOT EXISTS swim_schema (
      msg_type   TEXT NOT NULL,
      tag        TEXT NOT NULL,
      attrs      TEXT NOT NULL DEFAULT '[]',
      root_attrs TEXT NOT NULL DEFAULT '[]',
      sample     TEXT,
      seen_count INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (msg_type, tag)
    );
  `;
  db.exec(sql);
};
