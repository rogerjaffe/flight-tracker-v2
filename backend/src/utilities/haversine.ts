export type DistanceUnit = "nm" | "mi" | "km";

const EARTH_RADIUS_METERS = 6_371_000;

const METERS_TO_UNIT: Record<DistanceUnit, number> = {
  km: 0.001,
  mi: 0.000621371192,
  nm: 0.000539956803,
};

/**
 * Computes the great-circle distance between two geographic points using the Haversine formula.
 * @param lat1 Latitude of the first point in decimal degrees
 * @param lon1 Longitude of the first point in decimal degrees
 * @param lat2 Latitude of the second point in decimal degrees
 * @param lon2 Longitude of the second point in decimal degrees
 * @param unit Output unit ('nm' | 'mi' | 'km'), defaults to 'mi'
 */
export function haversine(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  unit: DistanceUnit = "mi",
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaPhi = toRad(lat2 - lat1);
  const deltaLambda = toRad(lon2 - lon1);

  const a =
    Math.sin(deltaPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceMeters = EARTH_RADIUS_METERS * c;

  return distanceMeters * METERS_TO_UNIT[unit];
}
