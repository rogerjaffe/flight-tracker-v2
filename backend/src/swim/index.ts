import { openDatabase } from "../db/index.js";
import { DatabaseSync } from "node:sqlite";
import { SWIMConsumer } from "faa-swim-consumer";
import solace from "solclientjs";
import { parseTfmsMessage } from "./tfmsParser.js";
import {
  initSwimFlightsTable,
  createFlightUpserter,
  loadIataToIcaoMap,
} from "./flights.js";
import config from "../../config.json" with { type: "json" };

if (!config.swim.enabled) {
  process.exit(0);
}

/**
 * Functions to read FAA SWIM XML data streams and parse the flight plan
 * information. The read data is saved in the swim_flights table
 */
const db = openDatabase(false);
initSwimFlightsTable(db);
const upsertFlights = createFlightUpserter(db);
const iataToIcao = loadIataToIcaoMap(db);

const handleIncomingRawMessage =
  (_db: DatabaseSync) => (messageXML: string | null) => {
    if (!messageXML) return;
    try {
      const flightRecords = parseTfmsMessage(messageXML, iataToIcao);
      if (flightRecords.length > 0) {
        upsertFlights(flightRecords);
      }
    } catch (error) {
      console.error("Failed to parse or save TFMS XML message:", error);
    }
  };

// Instantiate the SWIM Consumer
const swim = new SWIMConsumer({
  sessionOptions: {
    url: config.swim.url ?? "",
    userName: config.swim.username ?? "",
    // You should use an .env file instead to store this versus raw text
    password: config.swim.password ?? "",
    vpnName: config.swim.vpn ?? "",
    extraSessionProperties: {
      compressionLevel: 5, // Required by FAA SCDS
    },
  },
  messageConsumerOptions: {
    queueName: config.swim.queue ?? "",
    onNewRawMessage: handleIncomingRawMessage(db),
    acknowledgeMode: solace.MessageConsumerAcknowledgeMode.CLIENT,
  },
});
swim.connect(); // Connect to the Consumer

// 3. Handle shutdown signals (e.g., SIGINT / SIGTERM)
async function shutdown() {
  console.log("\nKill command received. Waiting for active task to finish...");
  swim.disconnect();
  console.log("Shutdown complete. Exiting process.");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
