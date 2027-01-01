import { signal, computed, batch } from "@preact/signals";
import { Config, FlightListResponse, Settings } from "./types";
import { FlightRow, GetFlightResponse } from "@shared/types";

const initFlightList = { count: 0, list: [], status: "ok" };

// 1. Core State Signals
export const flightList = signal<FlightListResponse>(initFlightList);
export const activeFlight = signal<FlightRow | null>(null);
export const config = signal<Config | null>(null);

const fallbackSettings: Settings = {
  spUnits: "mph",
  dxUnits: "nm",
  altUnits: "ft",
  rateUnits: "ft/s",
  airportCode: "iata",
};

const savedSettingsStr = localStorage.getItem("settings");
const savedSettings: Partial<Settings> = savedSettingsStr
  ? JSON.parse(savedSettingsStr)
  : {};

export const settings = signal<Settings>({
  ...fallbackSettings,
  ...savedSettings,
});

let settingsInitialized = false;

// Request & Status Signals
export const isLoading = signal<boolean>(true);
export const fetchError = signal<string | null>(null);
export const lastUpdated = signal<Date | null>(null);
export const delay = signal<boolean>(false);

export const currentActiveIcao = computed(() => {
  // Use manually selected aircraft if still in list; otherwise fall back to first flight
  return activeFlight.value?.hex ?? "";
});

export const currentActiveCallsign = computed(() => {
  // Use manually selected aircraft if still in list; otherwise fall back to first flight
  return activeFlight.value?.callsign ?? "";
});

const apiBaseUrl = "http://127.0.0.1:8201/api";

// 3. HTTP Fetch Actions
export async function getFlights() {
  try {
    isLoading.value = true;
    const listRes = await fetch(`${apiBaseUrl}/flights`);
    if (!listRes.ok) throw new Error(`Flight list HTTP ${listRes.status}`);
    const listData: FlightListResponse = await listRes.json();
    if (listData) {
      flightList.value = listData;
    } else {
      flightList.value = initFlightList;
    }
    isLoading.value = true;
    lastUpdated.value = new Date();
    return;
  } catch (err) {
    batch(() => {
      fetchError.value =
        err instanceof Error ? err.message : "Failed to fetch flight data";
      isLoading.value = false;
    });
  }
}

export async function getFlight(tag?: string) {
  try {
    const res = await fetch(`${apiBaseUrl}/flight${tag ? `/${tag}` : ""}`);
    if (!res.ok) throw new Error(`Flight detail HTTP ${res.status}`);
    const data: GetFlightResponse = await res.json();
    if (!data) return null;
    activeFlight.value = data.flight;
    console.log(data);
  } catch (err) {
    fetchError.value =
      err instanceof Error ? err.message : "Failed to load flight details";
  }
}

export async function getConfig() {
  const res = await fetch(`${apiBaseUrl}/config`);
  if (!res.ok) throw new Error("ConfigError");
  const data: Config = await res.json();
  if (!settingsInitialized) {
    const defaults = data.ui?.defaultSettings;
    settings.value = {
      spUnits:
        savedSettings.spUnits ??
        defaults?.spUnits ??
        defaults?.speedUnits ??
        fallbackSettings.spUnits,
      dxUnits:
        savedSettings.dxUnits ?? defaults?.dxUnits ?? fallbackSettings.dxUnits,
      altUnits:
        savedSettings.altUnits ??
        defaults?.altUnits ??
        defaults?.altitudeUnits ??
        fallbackSettings.altUnits,
      rateUnits:
        savedSettings.rateUnits ??
        defaults?.rateUnits ??
        fallbackSettings.rateUnits,
      airportCode:
        savedSettings.airportCode ??
        defaults?.airportCode ??
        fallbackSettings.airportCode,
    };
    settingsInitialized = true;
  }
  config.value = data;
}

let flightPollTimer: ReturnType<typeof window.setInterval> | null = null;
let activeFlightPollTimer: ReturnType<typeof window.setInterval> | null = null;

export async function startFlightPolling() {
  if (!config.value) {
    throw new Error("config must be loaded before starting flight polling");
  }
  if (flightPollTimer) {
    window.clearInterval(flightPollTimer);
  }
  await getFlights();
  flightPollTimer = window.setInterval(
    getFlights,
    config.value.ui.fetchActiveFlightInterval * 1000,
  );
  return () => {
    window.clearInterval(flightPollTimer!);
    flightPollTimer = null;
  };
}

export async function startActiveFlightPolling() {
  if (!config.value) {
    throw new Error("config must be loaded before starting flight polling");
  }
  if (activeFlightPollTimer) {
    window.clearInterval(activeFlightPollTimer);
  }
  await getFlight();
  activeFlightPollTimer = window.setInterval(
    getFlight,
    config.value.ui.fetchActiveFlightInterval * 1000,
  );
  return () => {
    window.clearInterval(activeFlightPollTimer!);
    activeFlightPollTimer = null;
  };
}
