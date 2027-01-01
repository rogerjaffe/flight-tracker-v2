import { openDatabase } from "../db/index.js";
import { startWorker } from "../worker.js";
import config from "../../config.json" with { type: "json" };
import { DatabaseSync } from "node:sqlite";
import { AdsbConfig, Config, AdsbServer, AdsbRow } from "../types.js";
import { interpolate } from "../utilities/interpolate.js";
import { insertJsonData } from "../utilities/upsertJsonData.js";

const COMMERCIAL_CALLSIGN_REGEX = /^[A-Z]{3}(?!0+$)[0-9][A-Z0-9]{0,3}$/;

const isNumber = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

const resolveAltitude = (rec: AdsbServer): number | null => {
  if (isNumber(rec.alt_baro)) {
    return rec.alt_baro;
  }
  if (isNumber(rec.alt_geom)) {
    return rec.alt_geom;
  }
  return null;
};

const transformRecord = (rec: AdsbServer): AdsbRow | null => {
  const alt = resolveAltitude(rec);
  if (!isNumber(alt)) return null;
  if (rec.hex.startsWith("~")) return null;
  if (!isNumber(rec.gs)) return null;
  if (!isNumber(rec.track)) return null;
  if (!isNumber(rec.lat)) return null;
  if (!isNumber(rec.lon)) return null;

  const now = Math.floor(new Date().getTime() / 1000);

  return {
    hex: rec.hex,
    alt,
    alt_rate: rec.baro_rate ?? 0,
    gs: rec.gs,
    track: rec.track,
    squawk: rec.squawk ?? "",
    lat: rec.lat,
    lon: rec.lon,
    flight: (rec.flight ?? "").trim() ?? "",
    last_update: now,
  };
};

export const createAdsbTable = (db: DatabaseSync) => {
  const sql = `
    DROP TABLE IF EXISTS adsb;
    DROP TABLE IF EXISTS adsb_history;
    DROP INDEX IF EXISTS adsb_hex;
    DROP INDEX IF EXISTS adsb_flight_last_update;
    DROP TRIGGER IF EXISTS trg_delete_adsb_on_stale;
    DROP TRIGGER IF EXISTS trg_delete_adsb_history_on_stale;
    CREATE TABLE adsb (
      hex TEXT,
      flight TEXT,
      alt INTEGER,
      alt_rate INTEGER,
      gs INTEGER,
      track INTEGER,
      squawk INTEGER,
      lat REAL,
      lon REAL,
      last_update INTEGER
    );
    CREATE TABLE adsb_history (
      hex TEXT PRIMARY KEY,
      flight TEXT,
      last_update INTEGER
    );
    CREATE INDEX adsb_hex ON adsb(hex);
    CREATE INDEX adsb_flight_last_update ON adsb(flight, last_update);
    CREATE TRIGGER update_adsb_history
      AFTER INSERT ON adsb
      BEGIN
        INSERT INTO adsb_history (hex, flight, last_update)
        VALUES (NEW.hex, NEW.flight, NEW.last_update)
        ON CONFLICT (hex) DO UPDATE SET last_update = NEW.last_update;
      END;
    CREATE TRIGGER delete_adsb_on_stale
      AFTER DELETE ON adsb_history
      BEGIN
        DELETE FROM adsb WHERE hex = OLD.hex;
      END;
  `;
  db.exec(sql);
};

// 1. Define your async task
async function fetchAdsb(
  signal: AbortSignal,
  db: DatabaseSync,
  config: Config,
  serverConfig: AdsbConfig,
): Promise<void> {
  // Examples using signal:
  // const response = await fetch(url, { signal });
  if (signal.aborted) return;
  const url = interpolate(serverConfig.url, {
    home_lat: config.user.home_lat,
    home_lon: config.user.home_lon,
    radius_nm: config.user.radius_nm,
  });
  const res = await fetch(url);
  const json = await res.json();
  const data = json[serverConfig.data_path] as AdsbServer[];
  const rows = data.map(transformRecord).filter((rec): rec is AdsbRow => {
    return (
      rec !== null && !!rec.flight && COMMERCIAL_CALLSIGN_REGEX.test(rec.flight)
    );
  });
  insertJsonData<AdsbRow>(db, "adsb", rows);
  console.info(`[adsb] Inserted ${rows.length} records`);
}

const db = openDatabase(false);
// createAdsbTable(db);
const workers = config.adsb_server_config
  .filter((c) => c.enabled)
  .map((server_config) => {
    return startWorker(
      fetchAdsb,
      server_config.poll_interval,
      db,
      config,
      server_config,
    );
  });

// Optional: Listen for completion anywhere in your app
Promise.all(workers.map((worker) => worker.finished)).then(() => {
  db.close();
  console.log("Notification: Worker has cleanly shut down.");
});

// 3. Handle shutdown signals (e.g., SIGINT / SIGTERM)
async function shutdown() {
  console.log("\nKill command received. Waiting for active task to finish...");
  await Promise.all(workers.map((worker) => worker.kill()));
  console.log("Shutdown complete. Exiting process.");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
