import { FlightRow } from "@shared/types";
import "./TimingDuration.css";

const TimingDuration = ({ af }: { af: FlightRow }) => {
  return (
    <article className="card telemetry-card">
      <h2>TIMING &amp; DURATION</h2>
      <p className="kv-row">
        <span>Sched Duration:</span>
        <strong>{af.timingDuration.schedDuration}</strong>
      </p>
      <p className="kv-row">
        <span>Actual Duration:</span>
        <strong>{af.timingDuration.actualDuration}</strong>
      </p>
      <p className="kv-row">
        <span>Departure delta:</span>
        <span
          class={
            af.timingDuration.lateEarlyDp.includes("late")
              ? "is-late"
              : "is-early"
          }
        >
          <strong>{af.timingDuration.lateEarlyDp}</strong>
        </span>
      </p>
      <p className="kv-row">
        <span>Arrival delta:</span>
        <span
          class={
            af.timingDuration.lateEarly.includes("late")
              ? "is-late"
              : "is-early"
          }
        >
          <strong>{af.timingDuration.lateEarly}</strong>
        </span>
      </p>
      <p className="kv-row">
        <span>Time ADS-B observed:</span>
        <strong>{af.timingDuration.observedDuration}</strong>
      </p>
    </article>
  );
};

export default TimingDuration;
