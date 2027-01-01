import {
  AirportCode,
  AltUnits,
  DxUnits,
  RateUnits,
  SpUnits,
} from "@shared/types";

export interface FlightListResponse {
  count: number;
  list: FlightListItem[];
  status: string;
}

export interface FlightListItem {
  hex: string;
  flight: string;
  origin_icao: string;
  origin_iata: string;
  destination_icao: string;
  destination_iata: string;
}

export interface Settings {
  spUnits: SpUnits;
  dxUnits: DxUnits;
  altUnits: AltUnits;
  rateUnits: RateUnits;
  airportCode: AirportCode;
}

interface DefaultSettings extends Partial<Settings> {
  speedUnits?: SpUnits;
  altitudeUnits?: AltUnits;
}

interface SwimData {
  hex: string;
  flight: string;
  flight_ref: string;
  callsign: string;
  mainline_callsign: any;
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
}

interface Fr24Data {
  hex: string;
  flight: string;
  reg: string;
  json: string;
}

interface AdsbData {
  hex: string;
  flight: string;
  alt: number;
  gs: number;
  track: number;
  squawk: number;
  lat: number;
  lon: number;
  last_update: number;
}

export interface Config {
  app: App;
  ui: Ui;
  user: User;
}

export interface App {
  port: number;
  ramdisk_mb: number;
}

export interface Ui {
  rowsPerPage: number;
  rotateFlightListInterval: number;
  fetchFlightListInterval: number;
  fetchActiveFlightInterval: number;
  defaultSettings?: DefaultSettings;
}

export interface User {
  home_lat: number;
  home_lon: number;
  radius_nm: number;
}
