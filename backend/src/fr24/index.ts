import { openDatabase } from "../db/index.js";
import { startWorker } from "../worker.js";
import config from "../../config.json" with { type: "json" };
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { Config, Fr24 } from "../types.js";
import { Impit } from "impit";
import { icaoHexToNNumber } from "../utilities/icaoHexToNNumber.js";

const impit = new Impit({ browser: "chrome" });

if (!config.fr24.enabled) {
  process.exit(0);
}

/**
 * Retrieve FR24 flight data from flightradar24.com and save it in
 * the Fr24 data table
 */
export const createFr24Table = (db: DatabaseSync) => {
  const sql = `
    DROP TABLE IF EXISTS fr24;
    DROP INDEX IF EXISTS fr24_hex;
    DROP TRIGGER IF EXISTS trg_delete_fr24_on_adsb_history_delete;
    CREATE TABLE fr24 (
      hex TEXT PRIMARY KEY,
      flight TEXT,
      reg TEXT,
      json TEXT
    );
    CREATE INDEX fr24_hex ON fr24(hex);
    CREATE TRIGGER IF NOT EXISTS trg_delete_fr24_on_adsb_history_delete
      AFTER DELETE ON adsb_history
    BEGIN
      DELETE FROM fr24 WHERE hex = OLD.hex;
    END;
  `;
  db.exec(sql);
};

const lookupUsingReg = async (reg: string) => {
  const now = Math.floor(new Date().getTime() / 1000);
  const fr24Url = config.fr24.urlByReg
    .replace("${reg}", String(reg))
    .replace("${timestamp}", now + "");
  const res = await impit.fetch(fr24Url);
  const json = (await res.json()) as Fr24;
  return (json.result.response.data ?? []).find((f) => f.status.live);
};

const lookupUsingFlight = async (flight: string) => {
  const now = Math.floor(new Date().getTime() / 1000);
  const fr24Url = config.fr24.urlByFlight
    .replace("${flight}", flight)
    .replace("${timestamp}", now + "");
  const res = await impit.fetch(fr24Url);
  const json = (await res.json()) as Fr24;
  return (json.result.response.data ?? []).find((f) => f.status.live);
};

const lookupRegFromHex = async (
  db: DatabaseSync,
  hex: string,
): Promise<string | null> => {
  const hexToRegSql = `SELECT reg FROM icao24plus WHERE hex = UPPER(?)`;
  const hexToReg = db.prepare(hexToRegSql).get(hex);
  return hexToReg?.reg ? String(hexToReg?.reg) : null;
};

const lookupAirlineIata = (db: DatabaseSync, icao: string): string | null => {
  const icaoToIataSql = `SELECT iata FROM airlines WHERE icao = UPPER(?)`;
  const icaoToIata = db.prepare(icaoToIataSql).get(icao);
  return icaoToIata?.iata ? String(icaoToIata?.iata) : null;
};

const setHasFr24Flag = (db: DatabaseSync, hex: string, val: number) => {
  db.prepare("UPDATE queue SET hasFr24=? WHERE hex=?").run(val, hex);
};

// 1. Define your async task
async function fetchFr24(
  signal: AbortSignal,
  db: DatabaseSync,
  config: Config,
): Promise<void> {
  // Examples using signal:
  // const response = await fetch(url, { signal });
  if (signal.aborted) return;
  const adsbStmt = db.prepare(`
    SELECT a.hex, a.flight
    FROM adsb_history a
           JOIN queue q ON q.hex = a.hex
    WHERE q.hasFr24 = -1
      AND NOT EXISTS (SELECT 1 FROM fr24 f WHERE f.hex = a.hex);
  `);
  const row = adsbStmt.get();
  if (!row || !row.hex || !row.flight) {
    return;
  }
  const hex = String(row.hex);
  let reg = await lookupRegFromHex(db, hex);
  if (!reg) {
    reg = icaoHexToNNumber(hex);
  }
  if (!reg) {
    // No reg, try the flight instead
    const icao = String(row.flight).substring(0, 3);
    const fn = String(row.flight).substring(3);
    const iata = lookupAirlineIata(db, icao);
    // Find the iata airline code first
    if (!iata) {
      // No IATA code, ignore this flight in the flight_queue
      setHasFr24Flag(db, String(row.hex), 0);
    } else {
      // IATA code exists, build adjusted flight number and query FR24
      const flight = iata + fn;
      const fr24Json = await lookupUsingFlight(flight);
      if (!fr24Json) {
        // FR24 data doesn't exist; ignore this flight
        setHasFr24Flag(db, String(row.hex), 0);
      } else {
        // Look for the live FR24 flight
        if (!fr24Json) {
          // Live flight not found; ignore this flight
          setHasFr24Flag(db, String(row.hex), 0);
        } else {
          // Set last_update timestamp and save FR24 data in the fr24 table
          const now = Math.floor(new Date().getTime() / 1000);
          setHasFr24Flag(db, String(row.hex), now);
          const sql = `
            INSERT INTO fr24 (hex, flight, reg, json)
            VALUES (:hex, :flight, :reg, :json)
            ON CONFLICT(hex) DO UPDATE
              SET json = :json
          `;
          db.prepare(sql).run({
            hex,
            flight: fr24Json.identification.callsign,
            reg: fr24Json.aircraft.registration,
            json: JSON.stringify(fr24Json),
          } as Record<string, SQLInputValue>);
        }
      }
    }
  } else {
    // Registration was found! Lookup with FR24 request
    const now = Math.floor(new Date().getTime() / 1000);
    const fr24Flight = await lookupUsingReg(reg);
    if (!fr24Flight) {
      setHasFr24Flag(db, String(row.hex), 0);
    } else {
      setHasFr24Flag(db, String(row.hex), now);
      const sql = `
        INSERT INTO fr24 (hex, flight, reg, json)
        VALUES (:hex, :flight, :reg, :json)
        ON CONFLICT(hex) DO UPDATE
          SET json = :json
      `;
      db.prepare(sql).run({
        hex,
        flight: fr24Flight.identification.callsign,
        reg: fr24Flight.aircraft.registration,
        json: JSON.stringify(fr24Flight),
      } as Record<string, SQLInputValue>);
    }
    // const fr24Url = config.fr24.urlByReg
    //   .replace("${reg}", String(hexToReg?.reg))
    //   .replace("${timestamp}", now);
    // const res = await impit.fetch(fr24Url);
    // fr24Json = (await res.json()) as Fr24;
    // if (!fr24Json || !fr24Json.result.response.data) {
    //   insertDummyRecord(
    //     String(row.hex),
    //     String(row.flight),
    //     String(hexToReg?.reg),
    //   );
    //   return;
    // }
    // const liveFlight = fr24Json.result.response.data.find((f) => f.status.live);
    // if (!liveFlight) {
    //   insertDummyRecord(
    //     String(row.hex),
    //     String(row.flight),
    //     String(hexToReg?.reg),
    //   );
    //   return;
    // } else {
    //   const insertSql = `INSERT INTO fr24 (hex, flight, reg, is_valid, json) VALUES (?, ?, ?, 1, ?)`;
    //   db.prepare(insertSql).run(
    //     String(row.hex),
    //     String(row.flight),
    //     String(hexToReg?.reg),
    //     JSON.stringify(fr24Json),
    //   );
    // }

    // const flightCallsign = String(row.flight);
    // const airlineIcao = flightCallsign.substring(0, 3);
    // const flightNum = flightCallsign.substring(3);
    // const getAirlineIataStmt = db.prepare(`
    //   SELECT iata FROM airlines WHERE icao = ?
    // `);
    // const airlineIata = getAirlineIataStmt.get(airlineIcao);
    // if (!airlineIata || !airlineIata.iata) {
    //   markIgnoreFr24(flightCallsign);
    //   return;
    // }
    // const iataFlightNum = airlineIata + flightNum;
    // const fr24Url = config.fr24.url
    //   .replace("${flight}", String(iataFlightNum))
    //   .replace("${timestamp}", Math.floor(new Date().getTime() / 1000) + "");
    // const res = await impit.fetch(fr24Url);
    // const fr24Json = (await res.json()) as Fr24;
    // if (!fr24Json || !fr24Json.result.response.data) {
    //   markIgnoreFr24(flightCallsign);
    //   return;
    // }
    // const flight = fr24Json.result.response.data.find((r) => r.status.live);
    // if (!flight) {
    //   markIgnoreFr24(flightCallsign);
    //   return;
    // }
    // console.log(flight);
    // insertJsonData<AdsbRow>(db, "adsb", rows);
    // console.info(`[adsb] Inserted ${hex} ${reg}`);

    // console.log(serverConfig.name, url);
    // console.log(json);
    // await new Promise((r) => setTimeout(r, 1000));
  }
}

const db = openDatabase(false);
// createAdsbTable(db);
const worker = startWorker(fetchFr24, config.fr24.poll_interval, db, config);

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

// let timeout: NodeJS.Timeout;
// let isRunning = true;
//
// const timer = setTimeout(async () => {
//   // Set breakpoints directly anywhere in this file in WebStorm
//   console.log('[swim-worker] starting');
//   await new Promise((resolve) => setTimeout(resolve, 2000));
//   console.log('[swim-worker] finished');
//   if (!isRunning) {
//     db.close();
//     process.exit(0);
//   } else {
//     setTimeout(timer, 2000);
//   }
// }, 2000);
//
// function shutdown(signal: string): void {
//   console.log(`[swim-worker] received ${signal}, stopping`);
//   isRunning = false;
// }
//
// process.on('SIGINT', () => shutdown('SIGINT'));
// process.on('SIGTERM', () => shutdown('SIGTERM'));
