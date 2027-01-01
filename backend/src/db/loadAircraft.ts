import * as fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { upsertJsonRows } from "../utilities/upsertJsonData.js";
import { DatabaseSync } from "node:sqlite";
import { AircraftRow } from "../types.js";

export const loadAircraft = (db: DatabaseSync) => {
  const aircraftPath = path.resolve(
    import.meta.dirname,
    "..",
    "..",
    "data",
    "aircraft.csv",
  );

  const csv = fs.readFileSync(aircraftPath, "utf8");
  const parsed = Papa.parse<AircraftRow>(csv, {
    header: true,
    skipEmptyLines: true,
  });
  if (parsed.errors.length > 0) {
    console.error(parsed.errors);
    process.exit(1);
  }
  const jsonData = parsed.data;

  const sql = `
        DROP TABLE IF EXISTS aircraft;
        DROP INDEX IF EXISTS aircraft_icao_index;
        DROP INDEX IF EXISTS aircraft_iata_index;
        CREATE TABLE aircraft (
          manufacturer TEXT,
          model TEXT,
          type TEXT,
          icao_code TEXT PRIMARY KEY,
          iata_code TEXT
      );
      CREATE INDEX aircraft_icao_index ON aircraft (icao_code);
      CREATE INDEX aircraft_iata_index ON aircraft (iata_code);
  `;
  db.exec(sql);

  upsertJsonRows<AircraftRow>(db, "aircraft", jsonData, "icao_code");
};
