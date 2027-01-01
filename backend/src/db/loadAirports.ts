import * as fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { upsertJsonRows } from "../utilities/upsertJsonData.js";
import { DatabaseSync } from "node:sqlite";
import { AirportRow } from "../types.js";

export const loadAirports = (db: DatabaseSync) => {
  const airportsPath = path.resolve(
    import.meta.dirname,
    "..",
    "..",
    "data",
    "airports.dat",
  );

  const csv = fs.readFileSync(airportsPath, "utf8");
  const parsed = Papa.parse<AirportRow>(csv, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: {
      altitude: true,
      latitude: true,
      longitude: true,
      tzOffset: true,
    },
  });
  if (parsed.errors.length > 0) {
    console.error(parsed.errors);
    process.exit(1);
  }
  const jsonData = parsed.data;

  const sql = `
        DROP TABLE IF EXISTS airports;
        DROP INDEX IF EXISTS airports_icao_index;
        DROP INDEX IF EXISTS airports_iata_index;
        CREATE TABLE airports (
          icao TEXT PRIMARY KEY,
          iata TEXT,
          name TEXT,
          city TEXT,
          country TEXT,
          latitude REAL,
          longitude REAL,
          altitude INTEGER,
          tzOffset REAL,
          dst TEXT,
          timezone TEXT
      );
      CREATE INDEX airports_icao_index ON airports (icao);
      CREATE INDEX airports_iata_index ON airports (iata);
  `;
  db.exec(sql);

  upsertJsonRows<AirportRow>(db, "airports", jsonData, "icao");
};
