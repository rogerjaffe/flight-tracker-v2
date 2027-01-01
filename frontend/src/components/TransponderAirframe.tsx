import { COUNTRY_FLAG_EXT, COUNTRY_FLAG_URL } from "../constants";
import { FlightRow } from "@shared/types";

const TransponderAirframe = ({ af }: { af: FlightRow }) => {
  return (
    <article className="card telemetry-card">
      <h2>TRANSPONDER &amp; AIRFRAME</h2>
      <p className="kv-row">
        <span>Registration:</span>
        <strong>
          {af.metal.country ? (
            <span>
              <img
                alt="Country flag"
                class="country-flag"
                src={`${COUNTRY_FLAG_URL}${af.metal.country}${COUNTRY_FLAG_EXT}`}
              />
            </span>
          ) : null}
          {af.metal.registration}
        </strong>
      </p>
      <p className="kv-row">
        <span>ICAO:</span>
        <strong>{af.metal.icao}</strong>
      </p>
      <p className="kv-row">
        <span>Squawk:</span>
        <strong>{af.metal.squawk}</strong>
      </p>
      <p className="kv-row">
        <span>Lookup:</span>
        <a
          href={`https://flightaware.com/live/flight/${af.callsign}`}
          target="_blank"
          rel="noreferrer"
        >
          FlightAware
        </a>
      </p>
    </article>
  );
};

export default TransponderAirframe;
