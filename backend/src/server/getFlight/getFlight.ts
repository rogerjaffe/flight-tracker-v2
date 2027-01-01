import { DatabaseSync } from "node:sqlite";
import {
  BaseQueueRow,
  FlightRow,
  DxUnits,
  AltUnits,
  SpUnits,
} from "@shared/types.js";
import { AdsbSpan, AirportRow } from "../../types.js";
import { haversine } from "../../utilities/haversine.js";
import { Fr24EntrySchema, type NormalizedFr24 } from "./fr24Schema.js";
import {
  calcArrowDir,
  calcDir,
  calcTrackArrowDir,
  cleanStr,
  dateIsoToTime,
  formatDurationBetween,
  formatLat,
  formatLateEarly,
  formatLon,
  formatTrack,
  formatWithUnit,
  unixSecToIso,
} from "./formatters.js";
import config from "../../../config.json" with { type: "json" };
import { calculateBearing } from "../../utilities/calculateBearing.js";

interface SwimData {
  q_hex: string;
  q_flight: string;
  hex: string;
  flight: string;
  flight_ref: string;
  callsign: string;
  mainline_callsign: any;
  airline_iata: string;
  airline_icao: string;
  airline_name: string;
  origin: string;
  destination: string;
  aircraft_type: string;
  aircraft_registration: any;
  scheduled_departure: string;
  estimated_departure: string;
  actual_departure: any;
  scheduled_arrival: any;
  estimated_arrival: string;
  actual_arrival: string;
  actual_gate_departure: any;
  actual_gate_arrival: any;
  estimated_gate_departure: any;
  status: string;
  updated_at: number;
  aircraft_name: string;
}

interface Fr24Data {
  q_hex: string;
  q_flight: string;
  hex: string;
  flight: string;
  reg: string;
  json: string;
}

interface AdsbData {
  hex: string;
  flight: string;
  alt: number;
  alt_rate: number;
  gs: number;
  track: number;
  squawk: number;
  lat: number;
  lon: number;
  last_update: number;
}
type SwimQueueRow = BaseQueueRow & SwimData;
type Fr24QueueRow = BaseQueueRow & Fr24Data;

function parseFr24(rawJson: string | undefined): NormalizedFr24 | undefined {
  if (!rawJson) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return undefined;
  }
  const result = Fr24EntrySchema.safeParse(parsed);
  if (!result.success) {
    console.warn("Invalid FR24 payload:", result.error.issues);
    return undefined;
  }
  return result.data;
}

export const getFlight = (
  db: DatabaseSync,
  dxUnits: DxUnits,
  altUnits: AltUnits,
  spUnits: SpUnits,
  hexflight?: string,
) => {
  const now = new Date().toISOString();

  const getHead = db.prepare(`
    SELECT hex, flight
    FROM queue
    ORDER BY seq, rowid
    LIMIT 1;
  `);

  const getSwim = db.prepare(`
    SELECT
      s.*,
      q.hex AS q_hex,
      q.flight AS q_flight,
      al.iata AS airline_iata,
      SUBSTR(s.callsign, 1, 3) AS airline_icao,
      al.name AS airline_name,
      ac.model AS aircraft_name
    FROM queue q
           LEFT JOIN swim_flights s
                     ON q.flight = s.callsign AND q.hasSwim = 1
           LEFT JOIN airlines al
                     ON SUBSTR(s.callsign, 1, 3) = al.icao
           LEFT JOIN aircraft ac
                     ON s.aircraft_type = ac.icao_code
    WHERE q.hex = ?
      AND COALESCE(s.estimated_departure, s.actual_departure, s.scheduled_departure) <= ?
      AND COALESCE(s.estimated_arrival, s.scheduled_arrival) >= ?
    LIMIT 1;
  `);

  const getAirport = db.prepare(`SELECT a.* FROM airports a WHERE a.icao = ?`);

  const getFr24 = db.prepare(`
    SELECT
      f.*,
      q.hex AS q_hex,
      q.flight AS q_flight
    FROM queue q
           LEFT JOIN fr24 f
                     ON q.flight = f.flight AND q.hasFr24 > 0
    WHERE q.hex = ?
    LIMIT 1;
  `);

  const getAdsb = db.prepare(`
    SELECT *
    FROM adsb
    WHERE flight = ?
    ORDER BY last_update DESC, rowid DESC
    LIMIT 2;
  `);

  const getAdsbSpan = db.prepare(`
    SELECT
      MIN(last_update) AS first_update,
      MAX(last_update) AS last_update
    FROM adsb
    WHERE flight = ?;
  `);

  const rotateQueue = db.prepare(`
    UPDATE queue
    SET seq = (SELECT COALESCE(MAX(seq), 0) + 1 FROM queue)
    WHERE hex = ?
  `);

  function popAndRotate(hex: string, flight: string): FlightRow | null {
    db.exec("BEGIN IMMEDIATE");
    let committed = false;

    try {
      if (!hex || !flight) {
        const head = getHead.get() as
          { hex: string; flight: string } | undefined;
        if (!head?.hex || !head?.flight) {
          db.exec("ROLLBACK");
          return null;
        }
        hex = head.hex;
        flight = head.flight;
      }

      const swim = getSwim.get(hex, now, now) as SwimQueueRow | undefined;
      const fr24Row = getFr24.get(hex) as Fr24QueueRow | undefined;
      if (!fr24Row?.hex && !swim) {
        db.exec("ROLLBACK");
        return null;
      }

      const fr24 = parseFr24(fr24Row?.json);
      if (!fr24 && !swim) {
        db.exec("ROLLBACK");
        return null;
      }

      const { changes } = rotateQueue.run(hex);
      if (changes !== 1) {
        throw new Error(
          `Expected to rotate 1 queue row for hex ${hex}, updated ${changes}`,
        );
      }
      db.exec("COMMIT");
      committed = true;

      // Look up airports (FR24 primary, SWIM backup)
      const originIcao = fr24?.origin_icao ?? cleanStr(swim?.origin);
      const destIcao = fr24?.destination_icao ?? cleanStr(swim?.destination);

      const originAirport = originIcao
        ? (getAirport.get(originIcao) as AirportRow | undefined)
        : undefined;
      const destinationAirport = destIcao
        ? (getAirport.get(destIcao) as AirportRow | undefined)
        : undefined;

      // Latest two ADS-B readings
      const adsb = getAdsb.all(flight) as unknown as AdsbData[];
      const lastAdsb = adsb[0];
      const prevAdsb = adsb[1];

      // Distance & progress
      let progressPct = "";
      let dxFrom: number | undefined;
      let dxTo: number | undefined;
      let dxHome: number | undefined;
      let bearingHome: number | undefined;

      if (originAirport && destinationAirport && lastAdsb) {
        dxFrom = haversine(
          originAirport.latitude,
          originAirport.longitude,
          lastAdsb.lat,
          lastAdsb.lon,
        );
        dxTo = haversine(
          lastAdsb.lat,
          lastAdsb.lon,
          destinationAirport.latitude,
          destinationAirport.longitude,
        );
        dxHome = haversine(
          lastAdsb.lat,
          lastAdsb.lon,
          config.user.home_lat,
          config.user.home_lon,
        );
        bearingHome = calculateBearing(
          config.user.home_lat,
          config.user.home_lon,
          lastAdsb.lat,
          lastAdsb.lon,
        );
        const dxTotal = dxFrom + dxTo;
        progressPct =
          dxTotal === 0 ? "0" : ((dxFrom / dxTotal) * 100).toFixed(0);
      }

      // Merged fields (FR24 takes precedence; swap order anytime to prefer SWIM)
      const callsign =
        fr24?.callsign ?? cleanStr(swim?.callsign) ?? "Unavailable";
      const flightNumber =
        fr24?.number ?? (callsign !== "Unavailable" ? callsign.slice(3) : "");

      const originScheduled =
        fr24?.sched_dep ?? cleanStr(swim?.scheduled_departure);
      const originEstimated =
        fr24?.est_dep ?? cleanStr(swim?.estimated_departure);
      const originActualGate =
        fr24?.actual_dep ?? cleanStr(swim?.actual_gate_departure);
      const originActual = fr24?.actual_dep ?? cleanStr(swim?.actual_departure);

      const destScheduled =
        fr24?.sched_arr ?? cleanStr(swim?.scheduled_arrival);
      const destEstimated = fr24?.est_arr ?? cleanStr(swim?.estimated_arrival);
      const destActualGate =
        fr24?.actual_arr ?? cleanStr(swim?.actual_gate_arrival);
      const destActual = fr24?.actual_arr ?? cleanStr(swim?.actual_arrival);

      const dxFromStr = formatWithUnit(dxFrom, dxUnits);
      const dxToStr = formatWithUnit(dxTo, dxUnits);

      const airline_iata =
        fr24?.airline_iata ?? cleanStr(swim?.airline_iata) ?? "---";
      const airline_icao =
        fr24?.airline_icao ?? cleanStr(swim?.airline_icao) ?? "---";
      const number = callsign.substring(3);

      const adsbSpan = getAdsbSpan.get(flight) as AdsbSpan | undefined;
      const observedDuration = formatDurationBetween(
        unixSecToIso(adsbSpan?.first_update),
        unixSecToIso(adsbSpan?.last_update),
        true,
      );

      return {
        hex: fr24?.hex ?? hex,
        callsign,
        flightCard: {
          airline_iata,
          airline_icao,
          airline_name:
            fr24?.airline_name ?? cleanStr(swim?.airline_name) ?? "",
          callsign_iata: airline_iata + number,
          callsign_icao: airline_icao + number,
          number,
          aircraft_icao:
            fr24?.aircraft_icao ?? cleanStr(swim?.aircraft_type) ?? "",
          aircraft_name:
            fr24?.aircraft_name ?? cleanStr(swim?.aircraft_name) ?? "",
          progress_pct: progressPct,
          // dx_from: dxFromStr,
          // dx_to: dxToStr,
        },
        origin: {
          iata: originAirport?.iata ?? "---",
          icao: originAirport?.icao ?? originIcao ?? "---",
          city: originAirport?.city ?? "",
          airportName: originAirport?.name ?? "",
          distance: dxFromStr,
          scheduled: dateIsoToTime(
            originScheduled ?? "",
            originAirport?.timezone ?? "",
          ),
          estimatedGate: dateIsoToTime(
            cleanStr(swim?.estimated_gate_departure) ?? "",
            originAirport?.timezone ?? "",
          ),
          estimated: dateIsoToTime(
            originEstimated ?? "",
            originAirport?.timezone ?? "",
          ),
          actualGate: dateIsoToTime(
            originActualGate ?? "",
            originAirport?.timezone ?? "",
          ),
          actual: dateIsoToTime(
            originActual ?? "",
            originAirport?.timezone ?? "",
          ),
          tzIana: originAirport?.timezone ?? "",
        },
        destination: {
          iata: destinationAirport?.iata ?? "---",
          icao: destinationAirport?.icao ?? destIcao ?? "---",
          city: destinationAirport?.city ?? "",
          airportName: destinationAirport?.name ?? "",
          distance: dxToStr,
          scheduled: dateIsoToTime(
            destScheduled ?? "",
            destinationAirport?.timezone ?? "",
          ),
          estimated: dateIsoToTime(
            destEstimated ?? "",
            destinationAirport?.timezone ?? "",
          ),
          // actualGate: destActualGate ?? "",
          // actual: destActual ?? "",
          tzIana: destinationAirport?.timezone ?? "",
        },
        flightDynamics: {
          altitude: formatWithUnit(lastAdsb?.alt, altUnits),
          altitudeDir: calcArrowDir(lastAdsb?.alt, prevAdsb?.alt),
          alt_rate: formatWithUnit(lastAdsb?.alt_rate, altUnits) + "/s",
          groundSpeed: formatWithUnit(lastAdsb?.gs, spUnits),
          groundSpeedDir: calcArrowDir(lastAdsb?.gs, prevAdsb?.gs),
          track: formatTrack(lastAdsb?.track),
          trackDir: calcTrackArrowDir(lastAdsb?.track, prevAdsb?.track),
        },
        position: {
          lat: formatLat(lastAdsb?.lat),
          lon: formatLon(lastAdsb?.lon),
          distance: formatWithUnit(dxHome, "mi", 0),
          bearing: formatTrack(bearingHome),
          observed: unixSecToIso(lastAdsb?.last_update) ?? fr24?.updated ?? "",
        },
        timingDuration: {
          lateEarly: formatLateEarly(
            destScheduled,
            destActual ?? destEstimated,
          ),
          lateEarlyDp: formatLateEarly(
            originScheduled,
            originActual ?? originEstimated,
          ),
          schedDuration: formatDurationBetween(originScheduled, destScheduled),
          actualDuration: formatDurationBetween(
            originActual ?? originEstimated,
            destActual ?? destEstimated,
          ),
          observedDuration,
        },
        metal: {
          registration:
            fr24?.registration ??
            cleanStr(fr24Row?.reg) ??
            cleanStr(swim?.aircraft_registration) ??
            "",
          icao: fr24?.hex ?? hex,
          squawk: lastAdsb?.squawk != null ? String(lastAdsb.squawk) : "",
          country: fr24?.country ?? "",
        },
      };
    } catch (err) {
      if (!committed) db.exec("ROLLBACK");
      throw err;
    }
  }

  const [hex, callsign] = (hexflight ?? "")?.split(",");
  return popAndRotate((hex ?? "").toLowerCase(), callsign ?? "");
};
