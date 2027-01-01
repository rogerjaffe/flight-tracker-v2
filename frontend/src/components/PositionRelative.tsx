import { FlightRow } from "@shared/types";
import { conversions } from "../utilities/conversions";
import { settings } from "../store";

const PositionRelative = ({ af }: { af: FlightRow }) => {
  return (
    <article className="card telemetry-card">
      <h2>POSITIONS</h2>
      <p className="kv-row">
        <span>Latitude:</span>
        <strong>{af.position.lat}</strong>
      </p>
      <p className="kv-row">
        <span>Longitude:</span>
        <strong>{af.position.lon}</strong>
      </p>
      <p className="kv-row">
        <span>Distance:</span>
        <strong>
          {conversions(af.position.distance, settings.value.dxUnits)}
        </strong>
      </p>
      <p className="kv-row">
        <span>Bearing:</span>
        <strong>{af.position.bearing}</strong>
      </p>
    </article>
  );
};

export default PositionRelative;
