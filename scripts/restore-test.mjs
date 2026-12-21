import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { unlinkSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import pg from "pg";
// Only restore into a new, randomly named database on the isolated test cluster.
export async function checkRestore({ host, port, bin, home, secrets }) {
  assert.equal(host, "127.0.0.1");
  assert.equal(port, 55439);
  const temp = "wek_check_" + randomBytes(10).toString("hex");
  const filename = join(home, temp + ".dump");
  const admin = new pg.Client({
    host,
    port,
    database: "postgres",
    user: "postgres",
    password: secrets.admin,
  });
  const env = {
    ...process.env,
    PGPASSWORD: secrets.database,
    PGUSER: "wek_dev",
    PGHOST: host,
    PGPORT: String(port),
  };
  const run = (tool, args) =>
    execFileSync(join(bin, tool + ".exe"), args, {
      env,
      windowsHide: true,
      stdio: "inherit",
    });
  async function summary(database) {
    const client = new pg.Client({
      host,
      port,
      database,
      user: "wek_dev",
      password: secrets.database,
    });
    await client.connect();
    try {
      return (
        await client.query(
          `select count(*) shipments,sum(total) value,(select count(*) from receipts) receipts,(select count(*) from payments) payments,(select count(*) from audit) events from shipments`,
        )
      ).rows[0];
    } finally {
      await client.end();
    }
  }
  await admin.connect();
  try {
    await admin.query("CREATE DATABASE " + temp + " OWNER wek_dev");
    try {
      const original = await summary("wek_test");
      run("pg_dump", [
        "-Fc",
        "--exclude-table-data=sessions",
        "-f",
        filename,
        "wek_test",
      ]);
      run("pg_restore", [
        "--exit-on-error",
        "--no-owner",
        "--no-acl",
        "-d",
        temp,
        filename,
      ]);
      assert.deepEqual(await summary(temp), original);
      console.log("Restored counts and value verified", original);
    } finally {
      await admin.query("DROP DATABASE " + temp);
    }
  } finally {
    await admin.end();
    if (existsSync(filename)) unlinkSync(filename);
  }
}
