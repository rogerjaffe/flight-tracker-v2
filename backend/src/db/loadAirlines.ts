import * as fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { upsertJsonRows } from "../utilities/upsertJsonData.js";
import { DatabaseSync } from "node:sqlite";
import { AirlinesRow } from "../types.js";

export const loadAirlines = (db: DatabaseSync) => {
  const airlinesPath = path.resolve(
    import.meta.dirname,
    "..",
    "..",
    "data",
    "airlines.dat",
  );

  const csv = fs.readFileSync(airlinesPath, "utf8");
  const parsed = Papa.parse<AirlinesRow>(csv, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: {
      id: true,
    },
  });
  if (parsed.errors.length > 0) {
    console.error(parsed.errors);
    process.exit(1);
  }
  const jsonData = parsed.data;

  const sql = `
        DROP TABLE IF EXISTS airlines;
        DROP INDEX IF EXISTS airlines_icao_index;
        DROP INDEX IF EXISTS airlines_iata_index;
        CREATE TABLE airlines (
          id INTEGER PRIMARY KEY,
          name TEXT,
          alias TEXT,
          iata TEXT,
          icao TEXT,
          callsign TEXT,
          country TEXT,
          active TEXT
        );
        CREATE INDEX airlines_icao_index ON airlines (icao);
        CREATE INDEX airlines_iata_index ON airlines (iata);
  `;
  db.exec(sql);

  upsertJsonRows<AirlinesRow>(db, "airlines", jsonData, "id");
};

// loadAirlines();
