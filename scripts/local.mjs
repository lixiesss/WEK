// Windows-only convenience launcher. Keep credentials and cluster outside the web root.
import {
  existsSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import pg from "pg";
const home = join(process.env.LOCALAPPDATA, "WEK", "sandbox");
const bin = process.env.PGBIN || "C:/Program Files/PostgreSQL/18/bin";
const data = join(home, "cluster");
const credentials = join(home, "credentials.json");
const cmd = process.argv[2] || "dev";
function run(file, ...args) {
  execFileSync(join(bin, file + ".exe"), args, {
    stdio: "inherit",
    windowsHide: true,
  });
}
mkdirSync(home, { recursive: true });
if (!existsSync(credentials)) {
  const secret = () => randomBytes(24).toString("base64url");
  writeFileSync(
    credentials,
    JSON.stringify(
      { admin: secret(), database: secret(), owner: secret(), staff: secret() },
      null,
      2,
    ),
    { flag: "wx" },
  );
}
const secrets = JSON.parse(readFileSync(credentials));
const loginFile = join(home, "login.txt");
if (!existsSync(loginFile))
  writeFileSync(
    loginFile,
    "WEK local sandbox only\n\nowner   " +
      secrets.owner +
      "\nstaff   " +
      secrets.staff +
      "\n",
    { flag: "wx" },
  );
if (cmd === "stop") {
  run("pg_ctl", "-D", data, "stop");
  process.exit();
}
if (!existsSync(join(data, "PG_VERSION"))) {
  const temp = join(home, "initpw");
  writeFileSync(temp, secrets.admin);
  try {
    run(
      "initdb",
      "-D",
      data,
      "-U",
      "postgres",
      "--auth=scram-sha-256",
      "--encoding=UTF8",
      "--locale=C",
      "--pwfile=" + temp,
    );
  } finally {
    unlinkSync(temp);
  }
}
const host = "127.0.0.1",
  port = 55439;
if (spawnSync(join(bin, "pg_ctl.exe"), ["-D", data, "status"]).status !== 0)
  run(
    "pg_ctl",
    "-D",
    data,
    "-l",
    join(home, "postgres.log"),
    "-o",
    "-h " + host + " -p " + port,
    "-w",
    "start",
  );
const admin = new pg.Client({
  host,
  port,
  user: "postgres",
  database: "postgres",
  password: secrets.admin,
});
await admin.connect();
if (
  !(await admin.query("select 1 from pg_roles where rolname='wek_dev'"))
    .rowCount
)
  await admin.query(
    "create role wek_dev login password " + pg.escapeLiteral(secrets.database),
  );
for (const db of ["wek_sandbox", "wek_test"]) {
  if (
    !(await admin.query("select 1 from pg_database where datname=$1", [db]))
      .rowCount
  )
    await admin.query("create database " + db + " owner wek_dev");
}
await admin.end();
const db = ["integration", "e2e", "bench", "test-server"].includes(cmd)
  ? "wek_test"
  : "wek_sandbox";
process.env.DATABASE_URL =
  "postgresql://wek_dev:" +
  secrets.database +
  "@" +
  host +
  ":" +
  port +
  "/" +
  db;
process.env.WEK_SANDBOX = "1";
if (cmd === "restore-test") {
  const { checkRestore } = await import("./restore-test.mjs");
  await checkRestore({ host, port, bin, home, secrets });
  process.exit();
}
process.env.NEXT_TELEMETRY_DISABLED = "1";
console.log("Sandbox credentials (local only):", loginFile);
const scripts = {
  migrate: ["tsx", "scripts/migrate.ts"],
  seed: ["tsx", "scripts/seed.ts"],
  dev: ["next", "dev", "-H", host, "-p", "3100"],
  start: ["next", "start", "-H", host, "-p", "3100"],
  build: ["next", "build"],
  integration: ["tsx", "--test", "tests/database.integration.ts"],
  bench: ["tsx", "scripts/bench.ts"],
  e2e: ["playwright", "test"],
  "test-server": ["next", "start", "-H", host, "-p", "3101"],
};
function execute(name) {
  const [tool, ...args] = scripts[name];
  const file = {
    next: "next/dist/bin/next",
    tsx: "tsx/dist/cli.mjs",
    playwright: "@playwright/test/cli.js",
  }[tool];
  const env = { ...process.env };
  if (name === "seed" || name === "e2e") {
    env.WEK_OWNER_PASSWORD = secrets.owner;
    env.WEK_STAFF_PASSWORD = secrets.staff;
  }
  const result = spawnSync(
    process.execPath,
    [join("node_modules", file), ...args],
    { stdio: "inherit", windowsHide: true, env },
  );
  if (result.status !== 0) process.exit(result.status || 1);
}
if (!Object.hasOwn(scripts, cmd)) throw new Error("Unknown task");
if (cmd !== "build" && cmd !== "migrate") execute("migrate");
if (
  ["dev", "start", "e2e", "test-server", "integration", "bench"].includes(cmd)
)
  execute("seed");
execute(cmd);
