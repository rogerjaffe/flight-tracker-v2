import "./FlightInfoCard.css";
import { activeFlight } from "../store";
import { AIRLINE_TAIL_EXT, AIRLINE_TAIL_URL } from "../constants";

function FlightInfoCard() {
  const af = activeFlight.value;

  if (!af) {
    return null;
  } else {
    return (
      <section className="card flight-info-card">
        <header className="flight-info-row">
          <section className="airline-brand">
            <div
              className="airline-badge"
              style={{
                backgroundImage: `url(${AIRLINE_TAIL_URL}${af.flightCard.airline_icao}${AIRLINE_TAIL_EXT})`,
              }}
            />
            <h1>{af.flightCard.airline_name}</h1>
          </section>
          <hgroup className="flight-meta">
            <p className="callsign-line">
              <span>
                Callsign: <strong>{af.callsign}</strong>
              </span>
            </p>
            <p className="aircraft-line">{af.flightCard.aircraft_name}</p>
          </hgroup>
        </header>
      </section>
    );
  }
}

export default FlightInfoCard;
