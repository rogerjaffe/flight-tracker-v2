import type { DatabaseSync, SQLInputValue } from "node:sqlite";

export function insertJsonData<T extends Record<string, unknown>>(
  db: DatabaseSync,
  tableName: string,
  rows: T[],
): void {
  const firstRow = rows[0];
  if (!firstRow) return;

  const isValidIdentifier = (name: string) =>
    /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name);
  if (!isValidIdentifier(tableName)) {
    throw new Error(`Invalid table name: ${tableName}`);
  }

  const columns = Object.keys(firstRow);
  if (columns.length === 0) return;

  for (const col of columns) {
    if (!isValidIdentifier(col)) {
      throw new Error(`Invalid column name: ${col}`);
    }
  }

  const columnList = columns.join(", ");
  const paramList = columns.map((col) => `@${col}`).join(", ");

  const sql = `
    INSERT INTO ${tableName} (${columnList})
    VALUES (${paramList})
  `;

  const stmt = db.prepare(sql);

  db.exec("BEGIN TRANSACTION");
  try {
    for (const row of rows) {
      const params: Record<string, SQLInputValue> = {};

      for (const col of columns) {
        const val = row[col];
        if (val === undefined || val === null || val === "\\N") {
          params[col] = null;
        } else if (typeof val === "boolean") {
          params[col] = val ? 1 : 0;
        } else if (typeof val === "object") {
          params[col] = JSON.stringify(val);
        } else {
          params[col] = val as SQLInputValue;
        }
      }

      stmt.run(params);
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function upsertJsonRows<T extends Record<string, unknown>>(
  db: DatabaseSync,
  tableName: string,
  rows: T[],
  conflictColumn: keyof T & string,
): void {
  const firstRow = rows[0];
  if (!firstRow) return;

  const isValidIdentifier = (name: string) =>
    /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name);
  if (!isValidIdentifier(tableName)) {
    throw new Error(`Invalid table name: ${tableName}`);
  }
  if (!isValidIdentifier(conflictColumn)) {
    throw new Error(`Invalid conflict column: ${conflictColumn}`);
  }

  const columns = Object.keys(firstRow);
  if (columns.length === 0) return;

  for (const col of columns) {
    if (!isValidIdentifier(col)) {
      throw new Error(`Invalid column name: ${col}`);
    }
  }

  const updateColumns = columns.filter((col) => col !== conflictColumn);
  const columnList = columns.join(", ");
  const paramList = columns.map((col) => `@${col}`).join(", ");

  const conflictClause =
    updateColumns.length > 0
      ? `ON CONFLICT(${conflictColumn}) DO UPDATE SET ${updateColumns
          .map((col) => `${col} = excluded.${col}`)
          .join(", ")}`
      : `ON CONFLICT(${conflictColumn}) DO NOTHING`;

  const sql = `
    INSERT INTO ${tableName} (${columnList})
    VALUES (${paramList})
    ${conflictClause}
  `;

  const stmt = db.prepare(sql);

  db.exec("BEGIN TRANSACTION");
  try {
    for (const row of rows) {
      const params: Record<string, SQLInputValue> = {};

      for (const col of columns) {
        const val = row[col];
        if (val === undefined || val === null || val === "\\N") {
          params[col] = null;
        } else if (typeof val === "boolean") {
          params[col] = val ? 1 : 0;
        } else if (typeof val === "object") {
          params[col] = JSON.stringify(val);
        } else {
          params[col] = val as SQLInputValue;
        }
      }

      stmt.run(params);
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
