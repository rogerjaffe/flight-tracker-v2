import { DatabaseSync } from "node:sqlite";
import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import config from "../../config.json" with { type: "json" };

const RAMDISK_NAME = "FlightTracker";
const MAC_MOUNT_PATH = `/Volumes/${RAMDISK_NAME}`;
const LINUX_RAM_DIR = `/dev/shm/${RAMDISK_NAME}`;

function ensureRamDisk(): string {
  const platform = os.platform();

  if (platform === "linux") {
    fs.mkdirSync(LINUX_RAM_DIR, { recursive: true });
    return path.join(LINUX_RAM_DIR, "flights.db");
  }

  if (platform === "darwin") {
    if (!fs.existsSync(MAC_MOUNT_PATH)) {
      const sectorCount = config.app.ramdisk_mb * 2048;
      const rdCmd = `hdiutil attach -nomount ram://${sectorCount}`;
      const device = execSync(rdCmd).toString().trim();
      execSync(`diskutil erasevolume HFS+ "${RAMDISK_NAME}" ${device}`);
    }
    return path.join(MAC_MOUNT_PATH, "flights.db");
  }

  throw new Error("RAMDiskNotSupported");
}

export function openDatabase(readonly = true): DatabaseSync {
  try {
    const dbPath = ensureRamDisk();
    const db = new DatabaseSync(dbPath, {
      open: true,
      readOnly: readonly,
    });

    // Always set busy_timeout first so concurrent startups don't collide on PRAGMA calls
    db.exec("PRAGMA busy_timeout = 5000;");
    if (!readonly) {
      db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        PRAGMA temp_store = MEMORY;
        PRAGMA foreign_keys = ON;
        PRAGMA busy_timeout = 5000;
      `);
    }
    return db;
  } catch (err) {
    // Read-only mode cannot create a missing database file. Retry read-write so
    // the database is created on first launch.
    const sqliteErr = err as { errcode?: number; code?: string };
    if (readonly && sqliteErr.errcode === 14) {
      return openDatabase(false);
    }
    throw err;
  }
}
