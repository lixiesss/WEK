# WEK Management System

Internal shipment administration for PT Wijaya Ekspress Kencana. The UI is in Indonesian. Start with [business rules](BUSINESS_REQUIREMENTS.md) and [verification status](PROJECT_STATUS.md).

## Windows sandbox

Use Node.js 24 and PostgreSQL 18 binaries. Set `PGBIN` if they are outside `C:\Program Files\PostgreSQL\18\bin`. Run in the project root.

```powershell
npm.cmd ci
npm.cmd run local
```

Open [WEK](http://127.0.0.1:3100). Initial usernames are `owner` and `staff`. Read their randomly generated passwords locally.

```powershell
Get-Content -LiteralPath "$env:LOCALAPPDATA\WEK\sandbox\login.txt"
```

The launcher initializes an isolated PostgreSQL cluster under the current user's LocalAppData, listens only on 127.0.0.1 port 55439, applies checksummed migrations and seeds 595 synthetic SIM receipts once. It leaves existing PostgreSQL services alone. Keep credentials.json private. The separate login.txt contains initial sandbox user passwords only. Password changes in the app do not update this file. Use synthetic data exclusively in this environment.

Use Ctrl+C to stop the web server. Stop the isolated database when idle with `node scripts/local.mjs stop`. For a built local preview use `node scripts/local.mjs build` followed by `node scripts/local.mjs start`. Only run one preview on port 3100. Rebuild after changing the source.

## Checks

```powershell
npm.cmd run check
npm.cmd test
node scripts/local.mjs integration
node scripts/local.mjs build
node scripts/local.mjs e2e
node scripts/local.mjs bench
node scripts/local.mjs restore-test
npm.cmd audit
```

Integration and browser tests use `wek_test`. The browser suite starts the build on port 3101 and requires Google Chrome. The benchmark rolls back generated records. Run the restore check after initializing the test database and while tests are idle. It creates and drops its own temporary database. Never use sandbox scripts against an operational environment.

## Operator walkthrough

1. Open **Pengiriman baru**. Enter the serial already printed on the form. Look up contacts by name or telephone. Choose a destination and service, enter each parcel and check the quote.
2. Enter the four fees separately. Select the arrangement and save. Open the detail to record full settlement later or reuse contacts and route with a blank serial.
3. Under **Cetak resi**, the owner calibrates a printer profile using blank paper first. Follow [the acceptance procedure](PROJECT_STATUS.md) before using stock.
4. In **Laporan**, apply filters before exporting. CSV and XLSX include all matching rows, up to 25,000 per request. Narrow the date range above that limit.

## Deployment preparation

Deployment requires explicit approval. Keep this repository outside public document roots. The local Apache deny rule is a precaution. Do not expose the project via Laragon static hosting. Serve only the Next.js process behind HTTPS with request size limits, authentication throttling and sanitized access logs.

For a clean environment supply a PostgreSQL `DATABASE_URL` via the process environment, provision pg_trgm, run `npm run migrate` as the migration role, then `npm run bootstrap` once with `WEK_OWNER_NAME`, `WEK_OWNER_USERNAME` and `WEK_OWNER_PASSWORD` supplied securely. Remove bootstrap secrets afterwards. Set `APP_ORIGIN` to the exact HTTPS origin without trailing slash. Leave `WEK_SANDBOX` unset. Use a restricted runtime database role as described in [DATABASE.md](DATABASE.md). Build with `npm run build` and serve with `npm start`. These production setup steps have not been exercised in a deployed environment.
