import { DatabaseSync } from "node:sqlite";
import { createAdsbTable } from "../adsb/index.js";
import { createQueueTable } from "../queue/index.js";
import { loadAircraft } from "./loadAircraft.js";
import { loadAirlines } from "./loadAirlines.js";
import { loadAirports } from "./loadAirports.js";
import { openDatabase } from "./index.js";
import { loadIcao24Plus } from "./loadIcao24Plus.js";
import { createSwimTables } from "./createSwimTables.js";
import { createFr24Table } from "../fr24/index.js";

const createAllTables = (db: DatabaseSync) => {
  // SWIM table is created inside swim-worker
  loadAircraft(db);
  loadAirlines(db);
  loadAirports(db);
  loadIcao24Plus(db);
  createAdsbTable(db);
  createQueueTable(db);
  createSwimTables(db);
  createFr24Table(db);
};

const db = openDatabase(false);

createAllTables(db);

db.close();
console.info(["[create-tables] Tables created"]);
process.exit(0);
