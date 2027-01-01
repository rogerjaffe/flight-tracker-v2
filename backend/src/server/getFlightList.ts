import { DatabaseSync } from "node:sqlite";

export const getFlightList = (db: DatabaseSync) => {
  const now = new Date().toISOString();
  const sql = `
    SELECT
      q.hex,
      q.flight,
      COALESCE(f.json ->> '$.airport.origin.code.icao', s.origin) AS origin_icao,
      COALESCE(f.json ->> '$.airport.origin.code.iata', origin.iata) AS origin_iata,
      COALESCE(f.json ->> '$.airport.destination.code.icao', s.destination) AS destination_icao,
      COALESCE(f.json ->> '$.airport.destination.code.iata', dest.iata) AS destination_iata
    FROM queue q
     LEFT JOIN fr24 f
       ON q.hasFr24 > 0
         AND q.hex = f.hex
     LEFT JOIN swim_flights s
       ON q.hasSwim = 1
         AND q.flight = s.callsign
         AND s.actual_departure <= :now
         AND :now <= s.estimated_arrival
     LEFT JOIN airports origin
       ON COALESCE(f.json ->> '$.airport.origin.code.icao', s.origin) = origin.icao
     LEFT JOIN airports dest
       ON COALESCE(f.json ->> '$.airport.destination.code.icao', s.destination) = dest.icao
    WHERE q.hasFr24 = 1 OR q.hasSwim = 1
  `;
  const stmt = db.prepare(sql);
  return stmt.all({ now });
};
