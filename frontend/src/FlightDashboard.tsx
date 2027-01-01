import { useEffect } from "preact/hooks";
import { activeFlight, getConfig } from "./store";
import FlightList from "./components/FlightList";
import FlightInfoCard from "./components/FlightInfoCard";
import AirportBlock from "./components/AirportBlock";
import ProgressBar from "./components/ProgressBar";
import FlightDynamics from "./components/FlightDynamics";
import PositionRelative from "./components/PositionRelative";
import TimingDuration from "./components/TimingDuration";
import TransponderAirframe from "./components/TransponderAirframe";
import "./FlightDashboard.css";
import Footer from "./components/Footer";

export function FlightDashboard() {
  useEffect(() => {
    getConfig().then(() => console.log("ConfigLoaded"));
  }, []);

  const af = activeFlight.value;
  if (!af) {
    return (
      <section className="dashboard-shell no-flights-to-show">
        <h3>No flights to show</h3>
      </section>
    );
  } else {
    const clampedProgress = Math.min(
      100,
      Math.max(0, parseInt(af.flightCard.progress_pct)),
    );
    return (
      <section className="dashboard-shell">
        <main className="main-pane">
          {/* Merged Hero Card: Identity Header + Route & Progress */}
          <FlightInfoCard />
          <section className="card hero-card">
            <section className="route-grid">
              <AirportBlock airport={af.origin} isOrigin={true} />
              <span className="route-arrow">►</span>
              <AirportBlock airport={af.destination} isOrigin={false} />
            </section>
            <ProgressBar />
          </section>
          {/*2x2 Grouped Telemetry Grid*/}
          <section className="telemetry-grid">
            <FlightDynamics af={af} />
            <PositionRelative af={af} />
            <TimingDuration af={af} />
            <TransponderAirframe af={af} />
          </section>
          <Footer />
        </main>

        {/* Right Sidebar: Paginated Flight List */}
        <FlightList />
      </section>
    );
  }
}
