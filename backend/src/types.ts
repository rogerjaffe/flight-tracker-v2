import config from "../config.json" with { type: "json" };
import { type SQLInputValue } from "node:sqlite";

export type Config = typeof config;
export type AdsbConfig = (typeof config)["adsb_server_config"][number];

/**
 * Note that we don't need a type for the SWIM responses since they're provided
 * in an XML text stream and saved to the database
 */

/**
 * This is the response from the ADS-B http requests from PiAware,
 * FlightAware and opendata.adsb.fi
 */
export interface AdsbServer {
  // Core identifiers & status (present in both)
  hex: string;
  sil_type: string;
  mlat: string[]; // Changed from any[] to string[] for better type safety
  tisb: string[]; // Changed from any[] to string[] for better type safety
  messages: number;
  seen: number;
  rssi: number;

  // Position & movement (optional in Aircraft, required in Ac)
  lat?: number;
  lon?: number;
  gs?: number;
  track?: number;
  baro_rate?: number;
  geom_rate?: number;
  nav_heading?: number;
  true_heading?: number;

  // Altitude (number in Aircraft, number | "ground" in Ac)
  alt_baro?: number | "ground";
  alt_geom?: number;

  // Navigation & autopilot
  nav_qnh?: number;
  nav_altitude_mcp?: number;
  nav_modes?: string[];

  // Identification & metadata (mostly from Ac)
  flight?: string;
  r?: string;
  t?: string;
  type?: string;
  desc?: string;
  ownOp?: string;
  year?: string;
  category?: string;
  dbFlags?: number;

  // Transponder & emergency status
  squawk?: string;
  emergency?: string;
  alert?: number;
  spi?: number;

  // Receiver relative metrics (from Ac)
  dst?: number;
  dir?: number;

  // Integrity & accuracy metrics
  nic?: number;
  rc?: number;
  seen_pos?: number;
  version?: number;
  nic_baro?: number;
  nac_p?: number;
  nac_v?: number;
  sil?: number;
  gva?: number;
  sda?: number;
}

/**
 * Shape of data coming from the ADSB data table
 */
export type AdsbRow = {
  hex: string;
  flight: string;
  alt: number;
  alt_rate: number;
  gs: number;
  track: number;
  squawk: string;
  lat: number;
  lon: number;
  last_update: number;
};

export type AdsbSpan = {
  first_update: number | undefined;
  last_update: number | undefined;
};

/**
 * Shape of data from the aircraft data table
 */
export type AircraftRow = {
  manufacturer: string;
  model: string;
  type: string;
  iata_code: string;
  icao_code: string;
};

/**
 * Shape of data from the airlines data table
 */
export type AirlinesRow = {
  id: number;
  name: string;
  alias: string;
  iata: string;
  icao: string;
  callsign: string;
  country: string;
  active: string;
};

/**
 * Shape of data from the airport data table
 */
export type AirportRow = {
  icao: string;
  iata: string;
  name: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  altitude: number;
  tzOffset: number;
  dst: string;
  timezone: string;
};

export type SwimFlightRecord = {
  flightRef: string;
  callsign: string | null;
  mainlineCallsign: string | null;
  origin: string | null;
  destination: string | null;
  aircraftType: string | null;
  aircraftRegistration: string | null;
  scheduledDeparture: string | null;
  estimatedDeparture: string | null;
  actualDeparture: string | null;
  scheduledArrival: string | null;
  estimatedArrival: string | null;
  actualArrival: string | null;
  actualGateArrival: string | null;
  actualGateDeparture: string | null;
  estimatedGateDeparture: string | null;
  status: string | null;
} & Record<string, SQLInputValue>;

/**
 * Shape of the response from the FlightRadar24 http request
 */
export interface Fr24 {
  result: Result;
  _api: Api;
}

interface Result {
  request: Request;
  response: Response;
}

interface Request {
  callback: any;
  device: any;
  fetchBy: string;
  filterBy: any;
  format: string;
  limit: number;
  olderThenFlightId: any;
  page: number;
  pk: any;
  query: string;
  timestamp: number;
  token: any;
}

interface Response {
  item: Item;
  page: Page;
  timestamp: number;
  data: AircraftEntry[];
  aircraftInfo: any;
  aircraftImages: AircraftImage[];
}

interface Item {
  current: number;
  total: any;
  limit: number;
}

interface Page {
  current: number;
  more: boolean;
  total: any;
}

export interface AircraftEntry {
  identification: Identification;
  status: Status;
  aircraft: Aircraft;
  owner?: Owner;
  airline: Airline;
  airport: Airport;
  time: Time;
}

interface Identification {
  id?: string;
  row: number;
  number: Number;
  callsign?: string;
  codeshare: any;
}

interface Number {
  default: string;
  alternative: any;
}

interface Status {
  live: boolean;
  text: string;
  icon?: string;
  estimated: any;
  ambiguous: boolean;
  generic: Generic;
}

interface Generic {
  status: Status2;
  eventTime: EventTime;
}

interface Status2 {
  text: string;
  type: string;
  color: string;
  diverted: any;
}

interface EventTime {
  utc?: number;
  local?: number;
}

interface Aircraft {
  model: Model;
  hex?: string;
  registration?: string;
  serialNo: any;
  age?: Age;
  restricted?: boolean;
  availability: Availability;
  country?: Country;
}

interface Model {
  code: string;
  text?: string;
}

interface Age {
  availability: boolean;
}

interface Availability {
  serialNo?: boolean;
  age?: boolean;
}

interface Country {
  id: number;
  name: string;
  alpha2: string;
  alpha3: string;
}

interface Owner {
  name: string;
  code: Code;
}

interface Code {
  iata: string;
  icao: string;
}

interface Airline {
  name: string;
  code: Code2;
  short: string;
}

interface Code2 {
  iata: string;
  icao: string;
}

interface Airport {
  origin: Origin;
  destination: Destination;
  real: any;
}

interface Origin {
  id: number;
  name: string;
  code: Code3;
  position: Position;
  timezone: Timezone;
  visible: boolean;
}

interface Code3 {
  iata: string;
  icao: string;
}

interface Position {
  latitude: number;
  longitude: number;
  country: Country2;
  region: Region;
}

interface Country2 {
  name: string;
  code: string;
  id: number;
}

interface Region {
  city: string;
}

interface Timezone {
  name: string;
  offset: number;
  abbr: string;
  abbrName: string;
  isDst: boolean;
}

interface Destination {
  id: number;
  name: string;
  code: Code4;
  position: Position2;
  timezone: Timezone2;
  visible: boolean;
}

interface Code4 {
  iata: string;
  icao: string;
}

interface Position2 {
  latitude: number;
  longitude: number;
  country: Country3;
  region: Region2;
}

interface Country3 {
  name: string;
  code: string;
  id: number;
}

interface Region2 {
  city: string;
}

interface Timezone2 {
  name: string;
  offset: number;
  abbr: string;
  abbrName: string;
  isDst: boolean;
}

interface Time {
  scheduled: Scheduled;
  real: Real;
  estimated: Estimated;
  other: Other;
}

interface Scheduled {
  departure: number;
  arrival: number;
}

interface Real {
  departure?: number;
  arrival?: number;
}

interface Estimated {
  departure?: number;
  arrival?: number;
}

interface Other {
  eta?: number;
  updated: number;
  duration?: number;
}

interface AircraftImage {
  registration: string;
  images: Images;
}

interface Images {
  thumbnails: Thumbnail[];
  medium: Medium[];
  large: Large[];
}

interface Thumbnail {
  src: string;
  link: string;
  copyright: string;
  source: string;
}

interface Medium {
  src: string;
  link: string;
  copyright: string;
  source: string;
}

interface Large {
  src: string;
  link: string;
  copyright: string;
  source: string;
}

interface Api {
  copyright: string;
  legalNotice: string;
}
