import { useEffect, useMemo, useState } from "preact/hooks";
import {
  activeFlight,
  config,
  currentActiveIcao,
  delay,
  flightList,
  getFlight,
} from "../store";
import { AIRLINE_TAIL_EXT, AIRLINE_TAIL_URL } from "../constants";

const FlightList = () => {
  const [page, setPage] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const rowsPerPage = useMemo(() => {
    return config.value?.ui.rowsPerPage ?? 0;
  }, [config.value?.ui.rowsPerPage]);

  const totalPages = useMemo(() => {
    if (!rowsPerPage) {
      return 0;
    } else {
      return Math.max(1, Math.ceil(flightList.value.list.length / rowsPerPage));
    }
  }, [flightList.value.list.length, rowsPerPage]);

  useEffect(() => {
    if (page >= totalPages) {
      setPage(0);
    }
  }, [page, totalPages]);

  useEffect(() => {
    if (isPaused || totalPages <= 1) return;
    const timer = window.setInterval(
      () => {
        setPage((prev) => (prev + 1) % totalPages);
      },
      (config.value?.ui.rotateFlightListInterval ?? 0) * 1000,
    );
    return () => window.clearInterval(timer);
  }, [isPaused, totalPages, config.value?.ui.rotateFlightListInterval]);

  const visibleFlights = useMemo(() => {
    const start = page * rowsPerPage;
    const sorted = [...flightList.value.list].sort((a, b) => {
      const icaoCompare = a.flight
        .slice(0, 3)
        .localeCompare(b.flight.slice(0, 3));
      if (icaoCompare === 0) {
        const aNum = parseInt(a.flight.slice(3));
        const bNum = parseInt(b.flight.slice(3));
        return aNum - bNum;
      } else {
        return icaoCompare;
      }
    });
    return sorted.slice(start, start + rowsPerPage);
  }, [flightList.value, page, rowsPerPage]);

  const onSelectFlight = (tag: string) => {
    delay.value = true;
    getFlight(tag).then(() => console.log("FlightSelected"));
  };

  return (
    <aside
      className="card sidebar-pane"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <header className="sidebar-header">
        <h2>Active flights ({flightList.value.count})</h2>
        <section className="page-controls">
          {totalPages > 1 && (
            <nav className="page-dots" aria-label="Flight list pages">
              {Array.from({ length: totalPages }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Page ${idx + 1}`}
                  className={`dot ${idx === page ? "active" : ""}`}
                  onClick={() => setPage(idx)}
                ></button>
              ))}
            </nav>
          )}
        </section>
      </header>

      <section className="rotation-bar-track">
        <span
          key={`${page}-${isPaused}`}
          className={`rotation-bar-fill ${isPaused || totalPages <= 1 ? "paused" : ""}`}
          style={{
            animationDuration: `${config.value?.ui.rotateFlightListInterval}s`,
          }}
        />
      </section>

      <section className="list-col-headers">
        <span>FLIGHT</span>
        <span>FROM &#9654; TO</span>
      </section>

      <section className="flight-list">
        {visibleFlights.map((flight) => {
          const isSelected =
            flight.hex.toLowerCase() === currentActiveIcao.value.toLowerCase();
          const airlineIcao = flight.flight.substring(0, 3).toUpperCase();
          return (
            <button
              key={flight.hex}
              type="button"
              className={`flight-row ${isSelected ? "selected" : ""}`}
              onClick={() =>
                onSelectFlight(flight.hex.toLowerCase() + "," + flight.flight)
              }
            >
              <span className="row-flight">
                <div
                  className="mini-badge"
                  style={{
                    backgroundImage: `url(${AIRLINE_TAIL_URL}${airlineIcao}${AIRLINE_TAIL_EXT})`,
                  }}
                />
                {flight.flight.slice(0, 3)} {flight.flight.slice(3)}
              </span>
              <span className="row-route">
                <div className="route-origin">
                  {flight.origin_iata ? flight.origin_iata : "---"}
                </div>
                <div className="route-arrow">&#9654;</div>
                <div className="route-dest">
                  {flight.destination_iata ? flight.destination_iata : "---"}
                </div>
              </span>
            </button>
          );
        })}
      </section>
    </aside>
  );
};

export default FlightList;
