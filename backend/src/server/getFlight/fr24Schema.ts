import { z } from "zod";
import { cleanStr, unixSecToIso } from "./formatters.js";

const optStr = z.string().nullish().transform(cleanStr);
const optUnixIso = z.number().nullish().transform(unixSecToIso);

export const Fr24EntrySchema = z
  .object({
    identification: z
      .object({
        id: optStr,
        callsign: optStr,
        number: z.object({ default: optStr }).nullish(),
      })
      .nullish(),
    aircraft: z
      .object({
        hex: optStr,
        registration: optStr,
        country: z.object({ alpha2: optStr }).nullish(),
        model: z
          .object({
            code: optStr,
            text: optStr,
          })
          .nullish(),
      })
      .nullish(),
    airline: z
      .object({
        name: optStr,
        code: z
          .object({
            iata: optStr,
            icao: optStr,
          })
          .nullish(),
      })
      .nullish(),
    airport: z
      .object({
        origin: z
          .object({
            code: z.object({ iata: optStr, icao: optStr }).nullish(),
          })
          .nullish(),
        destination: z
          .object({
            code: z.object({ iata: optStr, icao: optStr }).nullish(),
          })
          .nullish(),
      })
      .nullish(),
    time: z
      .object({
        scheduled: z
          .object({
            departure: optUnixIso,
            arrival: optUnixIso,
          })
          .nullish(),
        real: z
          .object({
            departure: optUnixIso,
            arrival: optUnixIso,
          })
          .nullish(),
        estimated: z
          .object({
            departure: optUnixIso,
            arrival: optUnixIso,
          })
          .nullish(),
        other: z
          .object({
            updated: optUnixIso,
          })
          .nullish(),
      })
      .nullish(),
  })
  .transform((f) => ({
    airline_iata: f.airline?.code?.iata,
    airline_icao: f.airline?.code?.icao,
    airline_name: f.airline?.name,
    callsign: f.identification?.callsign,
    number: f.identification?.number?.default,
    aircraft_icao: f.aircraft?.model?.code,
    aircraft_name: f.aircraft?.model?.text,
    registration: f.aircraft?.registration,
    hex: f.aircraft?.hex,
    origin_icao: f.airport?.origin?.code?.icao,
    destination_icao: f.airport?.destination?.code?.icao,
    sched_dep: f.time?.scheduled?.departure,
    est_dep: f.time?.estimated?.departure,
    actual_dep: f.time?.real?.departure,
    sched_arr: f.time?.scheduled?.arrival,
    est_arr: f.time?.estimated?.arrival,
    actual_arr: f.time?.real?.arrival,
    updated: f.time?.other?.updated,
    country: f.aircraft?.country?.alpha2 ?? "",
  }));

export type NormalizedFr24 = z.infer<typeof Fr24EntrySchema>;
