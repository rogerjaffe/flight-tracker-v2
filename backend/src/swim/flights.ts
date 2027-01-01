import { DatabaseSync } from "node:sqlite";
import { SwimFlightRecord } from "../types.js";

export function initSwimFlightsTable(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS swim_flights (
      flight_ref TEXT PRIMARY KEY,
      callsign TEXT,
      mainline_callsign TEXT,
      origin TEXT,
      destination TEXT,
      aircraft_type TEXT,
      aircraft_registration TEXT,
      scheduled_departure TEXT,
      estimated_departure TEXT,
      actual_departure TEXT,
      scheduled_arrival TEXT,
      estimated_arrival TEXT,
      actual_arrival TEXT,
      actual_gate_departure TEXT,
      actual_gate_arrival TEXT,
      estimated_gate_departure TEXT,
      status TEXT,
      updated_at INTEGER DEFAULT (unixepoch())
    );

    CREATE INDEX IF NOT EXISTS idx_swim_flights_callsign ON swim_flights(callsign);
    CREATE INDEX IF NOT EXISTS idx_swim_flights_route ON swim_flights(origin, destination);
  `);
}

export function createFlightUpserter(db: DatabaseSync) {
  const stmt = db.prepare(`
    INSERT INTO swim_flights (
      flight_ref,
      callsign,
      mainline_callsign,
      origin,
      destination,
      aircraft_type,
      aircraft_registration,
      scheduled_departure,
      estimated_departure,
      actual_departure,
      scheduled_arrival,
      estimated_arrival,
      actual_arrival,
      actual_gate_departure,
      actual_gate_arrival,
      estimated_gate_departure,
      status,
      updated_at
    ) VALUES (
     @flightRef,
     @callsign,
     @mainlineCallsign,
     @origin,
     @destination,
     @aircraftType,
     @aircraftRegistration,
     @scheduledDeparture,
     @estimatedDeparture,
     @actualDeparture,
     @scheduledArrival,
     @estimatedArrival,
     @actualArrival,
     @actualGateDeparture,
     @actualGateArrival,
     @estimatedGateDeparture,
     @status,
     unixepoch()
   )
    ON CONFLICT(flight_ref) DO UPDATE SET
      callsign = COALESCE(excluded.callsign, swim_flights.callsign),
      mainline_callsign = COALESCE(excluded.mainline_callsign, swim_flights.mainline_callsign),
      origin = COALESCE(excluded.origin, swim_flights.origin),
      destination = COALESCE(excluded.destination, swim_flights.destination),
      aircraft_type = COALESCE(excluded.aircraft_type, swim_flights.aircraft_type),
      aircraft_registration = COALESCE(excluded.aircraft_registration, swim_flights.aircraft_registration),
      scheduled_departure = COALESCE(excluded.scheduled_departure, swim_flights.scheduled_departure),
      estimated_departure = COALESCE(excluded.estimated_departure, swim_flights.estimated_departure),
      actual_departure = COALESCE(excluded.actual_departure, swim_flights.actual_departure),
      scheduled_arrival = COALESCE(excluded.scheduled_arrival, swim_flights.scheduled_arrival),
      estimated_arrival = COALESCE(excluded.estimated_arrival, swim_flights.estimated_arrival),
      actual_arrival = COALESCE(excluded.actual_arrival, swim_flights.actual_arrival),
      actual_gate_departure = COALESCE(excluded.actual_gate_departure, swim_flights.actual_gate_departure),
      actual_gate_arrival = COALESCE(excluded.actual_gate_arrival, swim_flights.actual_gate_arrival),
      estimated_gate_departure = COALESCE(excluded.estimated_gate_departure, swim_flights.estimated_gate_departure),
      status = COALESCE(excluded.status, swim_flights.status),
      updated_at = unixepoch()
  `);

  return (records: SwimFlightRecord[]) => {
    if (records.length === 0) return;

    db.exec("BEGIN IMMEDIATE");
    try {
      for (const record of records) {
        stmt.run(record);
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  };
}
export function loadIataToIcaoMap(db: DatabaseSync): Map<string, string> {
  const rows = db
    .prepare(
      `SELECT UPPER(TRIM(iata)) AS iata, UPPER(TRIM(icao)) AS icao
       FROM airports
       WHERE iata IS NOT NULL AND TRIM(iata) != '' AND length(TRIM(icao)) = 4`,
    )
    .all() as { iata: string; icao: string }[];

  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.iata, row.icao);
  }
  return map;
}
