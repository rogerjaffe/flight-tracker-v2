import { AirportCard } from "@shared/types";
import { AutoFitText } from "./AutoFixText";
import { settings } from "../store";
import { conversions } from "../utilities/conversions";

const AirportBlock = ({
  airport,
  isOrigin,
}: {
  airport: AirportCard;
  isOrigin: boolean;
}) => {
  const {
    iata,
    icao,
    city,
    distance,
    scheduled,
    estimated,
    actual,
    actualGate,
    airportName,
    estimatedGate,
  } = airport;
  return (
    <article className="airport-block">
      <span className="iata">
        {settings.value.airportCode === "iata" ? iata : icao}
      </span>
      <ul className="airport-meta">
        <li>
          <strong>{city}</strong>{" "}
          <span className="dist">
            {conversions(distance, settings.value.dxUnits)}
          </span>
        </li>
        <li>Scheduled: {scheduled}</li>
        <li>
          {isOrigin ? "Actual: " : "ETA: "}
          {isOrigin ? actual : estimated}
        </li>
      </ul>
      <div className="airport-name">
        <AutoFitText text={airportName} />
      </div>
    </article>
  );
};

export default AirportBlock;
