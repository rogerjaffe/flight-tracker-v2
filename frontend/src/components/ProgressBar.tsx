import { activeFlight } from "../store";

const ProgressBar = () => {
  const af = activeFlight.value;
  if (!af) {
    return null;
  } else {
    const clampedProgress = Math.min(
      100,
      Math.max(0, parseInt(af.flightCard.progress_pct)),
    );
    return (
      <section
        className="progress-track"
        role="progressbar"
        aria-valuenow={clampedProgress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span
          className="progress-fill"
          style={{ width: `${clampedProgress}%` }}
        />
        <span className="progress-label">{clampedProgress}%</span>
      </section>
    );
  }
};

export default ProgressBar;
