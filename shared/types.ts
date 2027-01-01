export type DxUnits = "nm" | "mi" | "km";
export type AltUnits = "ft" | "m";
export type SpUnits = "mph" | "kts" | "kph";
export type RateUnits = "ft/s" | "m/s";
export type AirportCode = "iata" | "icao";
export type AllUnits = DxUnits | AltUnits | SpUnits | RateUnits;

export interface BaseQueueRow {
  hex: string;
  flight: string;
}

export interface FlightCard {
  airline_iata: string;
  airline_icao: string;
  airline_name: string;
  callsign_iata: string;
  callsign_icao: string;
  number: string;
  aircraft_icao: string;
  aircraft_name: string;
  progress_pct: string;
  // dx_from: string;
  // dx_to: string;
}

export interface AirportCard {
  iata: string;
  icao: string;
  city: string;
  airportName: string;
  distance: string;
  scheduled: string;
  estimatedGate?: string; // Departures only
  estimated: string;
  actualGate?: string;
  actual?: string;
  tzIana: string;
}

export interface FlightDynamics {
  altitude: string;
  altitudeDir: string;
  alt_rate: string;
  groundSpeed: string;
  groundSpeedDir: string;
  track: string;
  trackDir: string;
}

export interface Position {
  lat: string;
  lon: string;
  distance: string;
  bearing: string;
  observed: string;
}

export interface TimingDuration {
  lateEarly: string;
  lateEarlyDp: string;
  schedDuration: string;
  actualDuration: string;
  observedDuration: string;
}

export interface Metal {
  registration: string;
  icao: string;
  squawk: string;
  country: string;
}

export interface FlightRow {
  hex: string;
  callsign: string;
  flightCard: FlightCard;
  origin: AirportCard;
  destination: AirportCard;
  flightDynamics: FlightDynamics;
  position: Position;
  timingDuration: TimingDuration;
  metal: Metal;
}

export type GetFlightResponse = {
  status: string;
  flight: FlightRow;
};
