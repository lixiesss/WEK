import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { pool, transaction } from "../src/server/db";
transaction(async (db) => {
  await db.query("SELECT pg_advisory_xact_lock(87362)");
  await db.query(
    "CREATE TABLE IF NOT EXISTS migrations(name text PRIMARY KEY,checksum text NOT NULL,applied timestamptz DEFAULT now())",
  );
  for (const name of readdirSync("migrations")
    .filter((s) => s.endsWith(".sql"))
    .sort()) {
    const sql = readFileSync("migrations/" + name, "utf8").replaceAll(
      "\r\n",
      "\n",
    );
    const hash = createHash("sha256").update(sql).digest("hex");
    const { rows } = await db.query(
      "SELECT checksum FROM migrations WHERE name=$1",
      [name],
    );
    if (rows.length) {
      if (rows[0].checksum !== hash) throw Error("Modified migration " + name);
      continue;
    }
    await db.query(sql);
    await db.query("INSERT INTO migrations(name,checksum) VALUES($1,$2)", [
      name,
      hash,
    ]);
    console.log("Applied", name);
  }
}).finally(() => pool.end());
