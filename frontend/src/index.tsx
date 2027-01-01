import { render } from "preact";
import { FlightDashboard } from "./FlightDashboard";
import {
  getConfig,
  startActiveFlightPolling,
  startFlightPolling,
} from "./store";
import "./index.css";
import "./debug_colors.css";

await getConfig();
startFlightPolling().then(() => console.info("FlightListPollStarted"));
startActiveFlightPolling().then(() =>
  console.info("ActiveFlightListPollStarted"),
);

export function App() {
  return <FlightDashboard />;
}

render(<App />, document.getElementById("app")!);
