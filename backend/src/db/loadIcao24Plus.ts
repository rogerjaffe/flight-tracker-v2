import * as fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { upsertJsonRows } from "../utilities/upsertJsonData.js";
import { DatabaseSync } from "node:sqlite";

type Icao24PlusRow = {
  hex: string;
  reg: string;
  icao: string;
  name: string;
};

export const loadIcao24Plus = (db: DatabaseSync) => {
  const icao24plusPath = path.resolve(
    import.meta.dirname,
    "..",
    "..",
    "data",
    "icao24plus.csv",
  );

  const csv = fs.readFileSync(icao24plusPath, "utf8");
  const parsed = Papa.parse(csv, {
    header: false,
    skipEmptyLines: true,
  });
  if (parsed.errors.length > 0) {
    console.error(parsed.errors);
    process.exit(1);
  }
  const headers = ["hex", "reg", "icao", "name"];
  const rawData = parsed.data.slice(1);
  rawData.unshift(headers);
  const assembled = rawData.join("\n");
  const newParsed = Papa.parse<Icao24PlusRow>(assembled, {
    header: true,
    skipEmptyLines: true,
  });
  const jsonData = newParsed.data;

  const sql = `
        DROP TABLE IF EXISTS icao24plus;
        DROP INDEX IF EXISTS icao24plus_icao_index;
        CREATE TABLE icao24plus (
          hex TEXT PRIMARY KEY,
          reg TEXT,
          icao TEXT,
          name TEXT
        );
        CREATE INDEX icao24plus_icao_index ON icao24plus (icao);
  `;
  db.exec(sql);

  upsertJsonRows<Icao24PlusRow>(db, "icao24plus", jsonData, "hex");
};

// loadIcao24Plus();
