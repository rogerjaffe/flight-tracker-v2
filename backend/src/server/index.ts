import { serve } from "@hono/node-server";
import { Hono } from "hono";
import path from "node:path";
import { fileURLToPath } from "node:url";
import config from "../../config.json" with { type: "json" };
import { getFlightList } from "./getFlightList.js";
import { openDatabase } from "../db/index.js";
import { getFlight } from "./getFlight/getFlight.js";
import { AltUnits, DxUnits, SpUnits } from "@shared/types.js";
import { serveStatic } from "@hono/node-server/serve-static";

const corsHeaders = { "Access-Control-Allow-Origin": "*" };
const db = openDatabase(false);

const app = new Hono();

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const absoluteStaticDir = path.resolve(
  currentDir,
  "../../../../../frontend/dist",
);
const relativeStaticDir =
  path.relative(process.cwd(), absoluteStaticDir) || ".";
console.log(relativeStaticDir);

app.get("/api/flight/:hexflight?", (c) => {
  try {
    const hexflight = c.req.param("hexflight");
    const dxUnits = (c.req.query("distance") as DxUnits) ?? "mi";
    const altUnits = (c.req.query("altitude") as AltUnits) ?? "ft";
    const spUnits = (c.req.query("speed") as SpUnits) ?? "mph";
    const flight = getFlight(db, dxUnits, altUnits, spUnits, hexflight);
    if (flight) {
      return c.json({ status: "ok", flight }, 200, corsHeaders);
    } else {
      return c.body(null, 204, corsHeaders);
    }
  } catch (e) {
    console.error(e);
    return c.body(null, 500, corsHeaders);
  }
});

app.get("/api/flights", async (c) => {
  try {
    const flightList = getFlightList(db);
    if (flightList) {
      return c.json(
        { status: "ok", count: flightList.length, list: flightList },
        200,
        corsHeaders,
      );
    } else {
      return c.body(null, 204, corsHeaders);
    }
  } catch (e) {
    console.error(e);
    return c.body(null, 500, corsHeaders);
  }
});

app.get("/api/config", (c) => {
  return c.json(
    { app: config.app, ui: config.ui, user: config.user },
    200,
    corsHeaders,
  );
});

app.get("/api/health", (c) => {
  return c.json({ status: "ok", uptime: process.uptime() }, 200, corsHeaders);
});

// Explicit 404 for API routes so they don't fall through to the SPA fallback
app.get("/api/*", (c) => {
  return c.json({ error: "Not Found" }, 404);
});

// 3. Pass the computed relative path to serveStatic
app.use("/*", serveStatic({ root: relativeStaticDir }));

// SPA fallback for client-side routing
app.get("*", serveStatic({ path: path.join(relativeStaticDir, "index.html") }));

// Start the server
const server = serve(
  {
    fetch: app.fetch,
    port: config.server.port,
    hostname: "127.0.0.1", // Omit or use '0.0.0.0' to expose on local network
  },
  (info) => {
    console.log(`Server listening on http://${info.address}:${info.port}`);
  },
);

// Graceful shutdown
const shutdown = () => {
  console.log("Closing HTTP server...");
  db.close();
  server.close(() => {
    // Close database connections or other resources here
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
