import { AltUnits, DxUnits, SpUnits } from "@shared/types.js";

const COMPASS_16 = [
  "N",
  "NNE",
  "NE",
  "ENE",
  "E",
  "ESE",
  "SE",
  "SSE",
  "S",
  "SSW",
  "SW",
  "WSW",
  "W",
  "WNW",
  "NW",
  "NNW",
] as const;

export const ARROWS = {
  up: "▲",
  right: "▶",
  down: "▼",
  left: "◀",
  none: " ",
} as const;

/** Linear trend arrow for altitude & ground speed */
export function calcArrowDir(
  latest: number | null | undefined,
  previous: number | null | undefined,
): string {
  if (latest == null || previous == null) return ARROWS.none;
  if (latest > previous) return ARROWS.up;
  if (latest < previous) return ARROWS.down;
  return "";
}

/** Circular trend arrow for track/heading (handles 359° -> 1° wraparound) */
export function calcTrackArrowDir(
  latest: number | null | undefined,
  previous: number | null | undefined,
): string {
  if (latest == null || previous == null) return ARROWS.none;
  if (!Number.isFinite(latest) || !Number.isFinite(previous))
    return ARROWS.none;

  // Shortest signed angular delta in [-180, 180)
  const delta = ((((latest - previous + 540) % 360) + 360) % 360) - 180;

  if (delta === 0 || delta === -180) return ARROWS.none;
  return delta > 0 ? ARROWS.right : ARROWS.left;
}

/** Safe string check: treats null, undefined, and blank strings as undefined */
export function cleanStr(v: string | null | undefined): string | undefined {
  const trimmed = v?.trim();
  return trimmed ? trimmed : undefined;
}

/** 1. FR24 unix seconds -> ISO string */
export function unixSecToIso(
  sec: number | null | undefined,
): string | undefined {
  if (sec == null || !Number.isFinite(sec)) return undefined;
  const date = new Date(sec * 1000);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function dateIsoToTime(
  dateIso: string | null | undefined,
  tzIana: string | null | undefined,
): string {
  if (!dateIso || !tzIana) return "";
  const date = new Date(dateIso);
  const ts = new Intl.DateTimeFormat("en-US", {
    timeZone: tzIana,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZoneName: "short",
  });
  return ts.format(date);
}

/** 2 & 3. Number -> "2,500 ft" / "420 kts" / "1,234 nm" (preserves 0) */
export function formatWithUnit(
  value: number | null | undefined,
  unit: AltUnits | SpUnits | DxUnits,
  fractionDigits = 0,
): string {
  if (value == null || !Number.isFinite(value)) return "";
  const formatted = value.toLocaleString("en-US", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return `${formatted} ${unit}`;
}

/** 4. Degrees -> "90° E", "190° S" (16-point compass) */
export function formatTrack(deg: number | null | undefined): string {
  if (deg == null || !Number.isFinite(deg)) return "";
  const normalized = ((deg % 360) + 360) % 360;
  const index = Math.round(normalized / 22.5) % 16;
  return `${Math.round(normalized)}° ${COMPASS_16[index]}`;
}

/** 5a. Latitude -> "33.9416° N" or "33.8688° S" */
export function formatLat(
  lat: number | null | undefined,
  fractionDigits = 4,
): string {
  if (lat == null || !Number.isFinite(lat)) return "";
  const hemi = lat < 0 ? "S" : "N";
  return `${Math.abs(lat).toFixed(fractionDigits)}° ${hemi}`;
}

/** 5b. Longitude -> "118.4085° W" or "151.2093° E" */
export function formatLon(
  lon: number | null | undefined,
  fractionDigits = 4,
): string {
  if (lon == null || !Number.isFinite(lon)) return "";
  const hemi = lon < 0 ? "W" : "E";
  return `${Math.abs(lon).toFixed(fractionDigits)}° ${hemi}`;
}

/** Trend direction between previous (older) and latest (newer) ADS-B reading */
export function calcDir(
  latest: number | null | undefined,
  previous: number | null | undefined,
): number {
  if (latest == null || previous == null) return 0;
  if (latest > previous) return 1;
  if (latest < previous) return -1;
  return 0;
}

/** Format difference between two ISO timestamps as e.g. "2h 15m", or "4min 30sec" when includeSeconds is true */
export function formatDurationBetween(
  startIso: string | undefined,
  endIso: string | undefined,
  includeSeconds = false,
): string {
  if (!startIso || !endIso) return "";
  const diffMs = new Date(endIso).getTime() - new Date(startIso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return "";

  if (includeSeconds) {
    const totalSec = Math.round(diffMs / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return m > 0 ? `${m}min ${s}sec` : `${s}sec`;
  }

  const diffMin = Math.round(diffMs / 60_000);
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** Format schedule delta as "12m late", "5m early", or "On time" */
export function formatLateEarly(
  scheduledIso: string | undefined,
  actualOrEstIso: string | undefined,
): string {
  if (!scheduledIso || !actualOrEstIso) return "";
  const diffMin = Math.round(
    (new Date(actualOrEstIso).getTime() - new Date(scheduledIso).getTime()) /
      60_000,
  );
  if (!Number.isFinite(diffMin)) return "";
  if (diffMin === 0) return "On time";
  const abs = Math.abs(diffMin);
  return diffMin > 0 ? `${abs}m late` : `${abs}m early`;
}
