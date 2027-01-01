import { XMLParser } from "fast-xml-parser";
import { SwimFlightRecord } from "../types.js";

const COMMERCIAL_CALLSIGN_REGEX = /^[A-Z]{3}(?!0+$)[0-9][A-Z0-9]{0,3}$/;
const ALLOWED_USER_CATEGORIES = new Set(["COMMERCIAL", "CARGO", "AIR TAXI"]);

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  isArray: (tagName) =>
    ["fltdOutput", "fltdMessage", "tfdOutput", "flightScheduleData"].includes(
      tagName,
    ),
});

function extractTime(node: unknown): string | null {
  if (!node) return null;
  if (typeof node === "string") return node;
  if (typeof node === "object") {
    const obj = node as Record<string, unknown>;
    if (typeof obj["@_timeValue"] === "string") return obj["@_timeValue"];
    if (typeof obj["@_time"] === "string") return obj["@_time"];
    if (typeof obj["#text"] === "string") return obj["#text"];
    if (obj.estimated) return extractTime(obj.estimated);
    if (obj.scheduled) return extractTime(obj.scheduled);
    if (obj.actual) return extractTime(obj.actual);
    if (obj.earliest) return extractTime(obj.earliest);
  }
  return null;
}

function asString(val: unknown): string | null {
  if (typeof val === "string" && val.trim().length > 0) return val.trim();
  if (typeof val === "number") return String(val);
  return null;
}

function toIcao(
  code: string | null,
  iataToIcao?: Map<string, string>,
): string | null {
  if (!code) return null;
  const upper = code.trim().toUpperCase();
  if (upper.length === 4) return upper;
  return iataToIcao?.get(upper) ?? upper;
}

export function parseTfmsMessage(
  xmlString: string,
  iataToIcao?: Map<string, string>,
): SwimFlightRecord[] {
  const parsed = xmlParser.parse(xmlString);
  const service = parsed?.tfmDataService;
  if (!service) return [];

  const fltdOutputs = (service.fltdOutput ?? []) as Record<string, unknown>[];
  const fltdMessages = fltdOutputs.flatMap(
    (out) => (out.fltdMessage as Record<string, unknown>[]) ?? [],
  );

  const tfdOutputs = (service.terminalFlightData?.tfdOutput ?? []) as Record<
    string,
    unknown
  >[];

  const messages: Record<string, unknown>[] = [...fltdMessages, ...tfdOutputs];
  const records: SwimFlightRecord[] = [];

  for (const msg of messages) {
    // 1. Primary payload block
    const bodyKey = Object.keys(msg).find(
      (k) =>
        !k.startsWith("@_") && typeof msg[k] === "object" && msg[k] !== null,
    );
    const rawBody = bodyKey ? msg[bodyKey] : {};
    const body = (
      Array.isArray(rawBody) ? (rawBody[0] ?? {}) : rawBody
    ) as Record<string, unknown>;

    const qualId = (body.qualifiedAircraftId ??
      msg.qualifiedAircraftId ??
      {}) as Record<string, unknown>;

    const ncsmTrackData = (body.ncsmTrackData ?? {}) as Record<string, unknown>;

    // Flight Reference ID (required primary key for upserts)
    const flightRef =
      asString(msg["@_flightRef"]) ??
      asString(qualId.gufi) ??
      asString((msg.flight as any)?.gufi);

    if (!flightRef) continue;

    // 2. Callsign & Commercial / Cargo / Part 135 Filtering
    const callsign =
      asString(msg["@_acid"]) ??
      asString(qualId.aircraftId) ??
      asString(
        (body.flightIdentification as any)?.["@_aircraftIdentification"],
      );

    if (!callsign || !COMMERCIAL_CALLSIGN_REGEX.test(callsign)) {
      continue;
    }

    const userCategory = asString(qualId["@_userCategory"]);
    if (userCategory && !ALLOWED_USER_CATEGORIES.has(userCategory)) {
      continue;
    }

    const operatingAirline = asString(msg["@_airline"]);
    const majorCarrier =
      asString(msg["@_major"]) ??
      asString(qualId.majorCarrier) ??
      asString(body.majorCarrier) ??
      asString((body.flightIdentification as any)?.majorCarrier);

    if (
      operatingAirline === "XXX" &&
      (!majorCarrier || majorCarrier === "XXX")
    ) {
      continue;
    }

    const explicitFlightNum =
      asString(qualId.flightNumber) ??
      asString(qualId.majorFlightNumber) ??
      asString(body.flightNumber) ??
      asString((body.flightIdentification as any)?.flightNumber);

    let mainlineCallsign: string | null =
      asString(body.mainlineFlightId) ?? null;

    if (!mainlineCallsign && majorCarrier && majorCarrier !== "XXX") {
      if (explicitFlightNum) {
        mainlineCallsign = `${majorCarrier}${explicitFlightNum}`;
      } else if (
        callsign &&
        operatingAirline &&
        majorCarrier !== operatingAirline
      ) {
        // Fallback: replace regional airline prefix with major carrier code (e.g., SKW3716 -> DAL3716)
        const digits = callsign.replace(/^[A-Z]{3}/, "");
        if (digits !== callsign) {
          mainlineCallsign = `${majorCarrier}${digits}`;
        }
      }
    }

    // 4. Origin & Destination Airports
    const depArptObj = (qualId.departurePoint ??
      body.departureAirport) as Record<string, unknown>;
    const arrArptObj = (qualId.arrivalPoint ?? body.arrivalAirport) as Record<
      string,
      unknown
    >;

    const origin = toIcao(
      asString((body.departure as any)?.aerodrome?.["@_code"]) ??
        asString(msg["@_depArpt"]) ??
        asString(depArptObj?.airport) ??
        asString(depArptObj),
      iataToIcao,
    );

    const destination = toIcao(
      asString((body.arrival as any)?.aerodrome?.["@_code"]) ??
        asString(msg["@_arrArpt"]) ??
        asString(arrArptObj?.airport) ??
        asString(arrArptObj),
      iataToIcao,
    );

    // const origin =
    //   asString(msg["@_depArpt"]) ??
    //   asString(depArptObj?.airport) ??
    //   asString(depArptObj);
    //
    // const destination =
    //   asString(msg["@_arrArpt"]) ??
    //   asString(arrArptObj?.airport) ??
    //   asString(arrArptObj);

    // 5. Aircraft Type & Registration
    const statusAndSpec = (body.flightStatusAndSpec ?? {}) as Record<
      string,
      unknown
    >;

    const rawAircraftSpec =
      body.aircraftSpecification ??
      body.flightAircraftSpecification ??
      body.flightAircraftSpecs ??
      statusAndSpec.aircraftSpecification ??
      ncsmTrackData.aircraftSpecification;

    const aircraftSpec = (
      typeof rawAircraftSpec === "object" && rawAircraftSpec !== null
        ? rawAircraftSpec
        : {}
    ) as Record<string, unknown>;

    const aircraftType =
      asString(rawAircraftSpec) ??
      asString(aircraftSpec["#text"]) ??
      asString(aircraftSpec.aircraftType) ??
      asString(aircraftSpec["@_aircraftType"]) ??
      asString(aircraftSpec.type) ??
      asString(qualId.aircraftType) ??
      asString(qualId["@_aircraftType"]) ??
      asString(ncsmTrackData.aircraftType) ??
      asString(body.aircraftType) ??
      asString((body.aircraft as any)?.aircraftType) ??
      null;

    const aircraftRegistration =
      asString(aircraftSpec.registration) ??
      asString(aircraftSpec["@_registration"]) ??
      asString(qualId.registration) ??
      asString(qualId["@_registration"]) ??
      asString(ncsmTrackData.registration) ??
      asString(ncsmTrackData.tailNumber) ??
      asString(body.registration) ??
      asString((body.aircraft as any)?.registration) ??
      null;

    // 6. Departure & Arrival Times (Scheduled, Estimated, Actual)
    const airlineData = (body.airlineData ?? {}) as Record<string, unknown>;
    const flightTimeData = (body.flightTimeData ??
      airlineData.flightTimeData ??
      body.ncsmFlightTimeData ??
      {}) as Record<string, unknown>;

    const depTimes = (body.departureTime ??
      flightTimeData.departureTime ??
      {}) as Record<string, unknown>;
    const arrTimes = (body.arrivalTime ??
      flightTimeData.arrivalTime ??
      {}) as Record<string, unknown>;

    const depNas = (body.departureNas ?? body.departure ?? {}) as Record<
      string,
      unknown
    >;
    const arrNas = (body.arrivalNas ?? body.arrival ?? {}) as Record<
      string,
      unknown
    >;

    const etdObj = (body.etd ??
      airlineData.etd ??
      ncsmTrackData.etd ??
      {}) as Record<string, unknown>;
    const etaObj = (body.eta ??
      airlineData.eta ??
      ncsmTrackData.eta ??
      {}) as Record<string, unknown>;
    const etdType = asString(etdObj["@_etdType"]);
    const etaType = asString(etaObj["@_etaType"]);

    const flightStatus = asString(
      (airlineData.flightStatusAndSpec as any)?.flightStatus ??
        statusAndSpec.flightStatus,
    );

    const msgType = asString(msg["@_msgType"]);
    const hasArrived =
      etaType === "ACTUAL" ||
      msgType === "arrivalInformation" ||
      flightStatus === "COMPLETED" ||
      flightStatus === "ARRIVED" ||
      flightStatus === "LANDED";
    const hasDeparted =
      etdType === "ACTUAL" ||
      msgType === "departureInformation" ||
      flightStatus === "ACTIVE" ||
      flightStatus === "AIRBORNE" ||
      hasArrived;

    const scheduledDeparture =
      extractTime(depTimes.scheduled) ??
      extractTime(body.initialGateTimeDep) ??
      extractTime(qualId.igtd) ??
      asString(flightTimeData["@_originalDeparture"]) ??
      (etdType === "SCHEDULED" ? extractTime(etdObj) : null);

    // const estimatedDeparture =
    //   extractTime(depTimes.estimated) ??
    //   extractTime(body.etd) ??
    //   extractTime(body.runwayDepartureTime) ??
    //   extractTime(ncsmTrackData.etd);

    const estimatedDeparture =
      extractTime(depTimes.estimated) ??
      (etdType !== "ACTUAL" && etdType !== "SCHEDULED"
        ? extractTime(etdObj)
        : null) ??
      asString(flightTimeData["@_airlineOffTime"]) ??
      asString(flightTimeData["@_airlineOutTime"]) ??
      extractTime(body.runwayDepartureTime) ??
      extractTime(ncsmTrackData.etd);

    const actualDeparture =
      extractTime(depTimes.actual) ??
      (etdType === "ACTUAL" ? extractTime(etdObj) : null) ??
      (msgType === "departureInformation"
        ? extractTime(body.timeOfDeparture)
        : null) ??
      (hasDeparted
        ? (asString(flightTimeData["@_airlineOffTime"]) ??
          asString(flightTimeData["@_airlineOutTime"]))
        : null) ??
      extractTime((depNas.runwayDepartureTime as any)?.actual) ??
      extractTime((depNas.offBlockTime as any)?.actual) ??
      extractTime(body.atd) ??
      extractTime(body.actualOffBlockTime) ??
      extractTime(body.actualDepartureTime) ??
      extractTime(body.actualTakeOffTime) ??
      extractTime(body.departureStandActualTime) ??
      extractTime(body.departureRunwayActualTime) ??
      extractTime(ncsmTrackData.atd) ??
      extractTime(ncsmTrackData.actualDepartureTime);

    // const actualDeparture =
    //   extractTime(depTimes.actual) ??
    //   (etdType === "ACTUAL" ? extractTime(etdObj) : null) ??
    //   asString(flightTimeData["@_airlineOffTime"]) ??
    //   asString(flightTimeData["@_airlineOutTime"]) ??
    //   extractTime((depNas.runwayDepartureTime as any)?.actual) ??
    //   extractTime((depNas.offBlockTime as any)?.actual) ??
    //   extractTime(body.timeOfDeparture) ??
    //   extractTime(body.atd) ??
    //   extractTime(body.actualOffBlockTime) ??
    //   extractTime(body.actualDepartureTime) ??
    //   extractTime(body.actualTakeOffTime) ??
    //   extractTime(body.departureStandActualTime) ??
    //   extractTime(body.departureRunwayActualTime) ??
    //   extractTime(ncsmTrackData.atd) ??
    //   extractTime(ncsmTrackData.actualDepartureTime);

    const scheduledArrival =
      extractTime(arrTimes.scheduled) ??
      asString(flightTimeData["@_originalArrival"]) ??
      (etaType === "SCHEDULED" ? extractTime(etaObj) : null) ??
      extractTime((arrNas.runwayArrivalTime as any)?.original) ??
      extractTime(body.initialGateTimeArr) ??
      extractTime(body.scheduledArrivalTime) ??
      extractTime(body.arrivalStandScheduledTime) ??
      extractTime(body.arrivalRunwayScheduledTime) ??
      extractTime(qualId.igta);

    const estimatedArrival =
      extractTime(arrTimes.estimated) ??
      (etaType !== "ACTUAL" && etaType !== "SCHEDULED"
        ? extractTime(etaObj)
        : null) ??
      asString(flightTimeData["@_airlineOnTime"]) ??
      asString(flightTimeData["@_airlineInTime"]) ??
      extractTime(body.runwayArrivalTime) ??
      extractTime(body.arrivalStandEstimatedTime) ??
      extractTime(body.arrivalRunwayEstimatedTime) ??
      extractTime(ncsmTrackData.eta);

    // const estimatedArrival =
    //   extractTime(arrTimes.estimated) ??
    //   extractTime(body.eta) ??
    //   extractTime(body.runwayArrivalTime) ??
    //   extractTime(body.arrivalStandEstimatedTime) ??
    //   extractTime(body.arrivalRunwayEstimatedTime) ??
    //   extractTime(ncsmTrackData.eta);

    const actualArrival =
      extractTime(arrTimes.actual) ??
      (etaType === "ACTUAL" ? extractTime(etaObj) : null) ??
      (msgType === "arrivalInformation"
        ? extractTime(body.timeOfArrival)
        : null) ??
      (hasArrived
        ? (asString(flightTimeData["@_airlineOnTime"]) ??
          asString(flightTimeData["@_airlineInTime"]))
        : null) ??
      extractTime((arrNas.runwayArrivalTime as any)?.actual) ??
      extractTime((arrNas.inBlockTime as any)?.actual) ??
      extractTime(body.ata) ??
      extractTime(body.actualInBlockTime) ??
      extractTime(body.actualArrivalTime) ??
      extractTime(body.actualLandingTime) ??
      extractTime(body.arrivalStandActualTime) ??
      extractTime(body.arrivalRunwayActualTime) ??
      extractTime(ncsmTrackData.ata) ??
      extractTime(ncsmTrackData.actualArrivalTime);

    const actualGateDeparture =
      extractTime(depNas.actualOffBlockTime) ??
      extractTime((depNas.offBlockTime as any)?.actual) ??
      extractTime(body.actualOffBlockTime) ??
      extractTime(body.departureStandActualTime) ??
      (hasDeparted ? asString(flightTimeData["@_airlineOutTime"]) : null);

    const actualGateArrival =
      extractTime(arrNas.actualInBlockTime) ??
      extractTime((arrNas.inBlockTime as any)?.actual) ??
      extractTime(body.actualInBlockTime) ??
      extractTime(body.arrivalStandActualTime) ??
      (hasArrived ? asString(flightTimeData["@_airlineInTime"]) : null);

    const estimatedGateDeparture =
      extractTime((depNas.offBlockTime as any)?.estimated) ??
      extractTime((depNas.offBlockTime as any)?.target) ??
      extractTime(body.departureStandEstimatedTime) ??
      (!hasDeparted ? asString(flightTimeData["@_airlineOutTime"]) : null);

    // if (actualGateDeparture || actualGateArrival) {
    //   console.log({
    //     flightRef,
    //     callsign,
    //     actualGateDeparture,
    //     actualGateArrival,
    //   });
    // }

    const isFlightCancelled =
      msgType === "FLTC" || flightStatus === "CANCELLED";
    const isPlanCancelled = msgType === "flightPlanCancellation";

    const hasTimingUpdate = Boolean(extractTime(etdObj) || extractTime(etaObj));

    let status: string | null = null;
    if (isFlightCancelled) {
      status = "CANCELLED";
    } else if (isPlanCancelled) {
      status = "PLAN_CANCELLED";
    } else if (hasArrived) {
      status = flightStatus ?? "ARRIVED";
    } else if (hasDeparted) {
      status = flightStatus ?? "ACTIVE";
    } else if (flightStatus) {
      status = flightStatus;
    } else if (hasTimingUpdate) {
      status = "FILED";
    }

    records.push({
      flightRef,
      callsign,
      mainlineCallsign,
      origin,
      destination,
      aircraftType,
      aircraftRegistration,
      scheduledDeparture,
      estimatedDeparture,
      actualDeparture,
      scheduledArrival,
      estimatedArrival,
      actualArrival,
      actualGateDeparture,
      actualGateArrival,
      estimatedGateDeparture,
      status,
    });
  }

  return records;
}
