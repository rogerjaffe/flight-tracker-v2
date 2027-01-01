import { directionClass } from "../utilities/directionClass";
import { FlightRow } from "@shared/types";
import { conversions } from "../utilities/conversions";
import { settings } from "../store";

const FlightDynamics = ({ af }: { af: FlightRow }) => {
  return (
    <article className="card telemetry-card">
      <h2>FLIGHT DYNAMICS</h2>
      <p className="kv-row">
        <span>Altitude:</span>
        <strong>
          {conversions(af.flightDynamics.altitude, settings.value.altUnits)}{" "}
          <span
            class={`direction-arrow ${directionClass(af.flightDynamics.altitudeDir)}`}
          >
            {af.flightDynamics.altitudeDir}
          </span>
        </strong>
      </p>
      <p className="kv-row">
        <span>Alt rate:</span>
        <strong>
          {conversions(af.flightDynamics.alt_rate, settings.value.rateUnits)}
        </strong>
      </p>
      <p className="kv-row">
        <span>Groundspeed:</span>
        <strong>
          {conversions(af.flightDynamics.groundSpeed, settings.value.spUnits)}{" "}
          <span
            class={`direction-arrow ${directionClass(af.flightDynamics.groundSpeedDir)}`}
          >
            {af.flightDynamics.groundSpeedDir}
          </span>{" "}
        </strong>
      </p>
      <p className="kv-row">
        <span>Heading:</span>
        <strong>
          {af.flightDynamics.track}{" "}
          <span class="direction-arrow">{af.flightDynamics.trackDir}</span>
        </strong>
      </p>
    </article>
  );
};

export default FlightDynamics;
