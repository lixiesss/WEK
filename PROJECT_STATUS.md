# WEK delivery status

Local evaluation build. No production deployment, paid services or live customer data.

## Scope

| Milestone | State | Evidence |
| --- | --- | --- |
| Foundation | Implemented locally | Next.js, strict TypeScript, PostgreSQL, migration runner, local launcher, authentication, design tokens |
| Core operations | Implemented with physical acceptance pending | CRM, contact and route reuse, versioned tariffs, exact multi-parcel pricing, manual fees, payment history, printer configuration and overlay |
| Administration | Implemented locally | Search, filters, dashboard, reports, CSV and Excel, account access, audit events |
| Verification | Local checks complete, production sign-off pending | Automated checks, synthetic benchmark, dump and restore rehearsal |

## Verification record

- Node.js 24.19.0, PostgreSQL 18.6 and local Google Chrome on Windows. Strict type checking and production build passed.
- 13 unit tests cover approved price examples, tolerance, the owner-confirmed 1 kg minimum per air parcel, receipt thresholds, volume precision, fee grouping, validation, overlay geometry and overflow.
- Six database scenarios cover concurrent duplicate receipt submission and rollback, historical tariffs and addresses, invalid requests, role boundaries, settlement races, print controls, replacement forms and history protection.
- Four Playwright workflows cover eight screens at 320, 390, 1024 and 1440 CSS pixels, shipment creation, repeat contact selection, settlement, print request, filtered downloads, owner actions and staff access. Manual visual review included dashboard, login, entry, mobile report and dark mode. The browser test intercepts print and inspects the generated overlay. No hardware output was certified.
- The restore rehearsal verifies aggregate value and counts for shipments, receipts, payments and audit after restoring a custom-format dump into an isolated database. This does not test disaster recovery infrastructure.
- npm audit reported no known package vulnerabilities at the time of the local run. A production security assessment remains pending.

### Local performance baseline

One local database connection, 30,598 synthetic transactions, warm queries, ten samples per operation, median wall time. Includes PostgreSQL and query mapping, excludes network to a remote host, rendering, concurrency and cold start. Run `node scripts/local.mjs bench` to repeat. Existing test records affect the row count.

| Read | Median |
| --- | ---: |
| Seven-day dashboard | 19.13 ms |
| Serial search | 8.39 ms |
| Common name search | 42.54 ms |
| 30-day sea report and first page | 16.43 ms |

EXPLAIN ANALYZE showed a bitmap index scan on the shipment date range. The benchmark expands synthetic sample rows across 365 days and rolls back the expansion. Query selection uses indexed candidate IDs for digit-containing searches and a direct filter for common alphabetic names.

## Acceptance before operational use

1. Obtain a straight scan or measured blank and identify the actual impact printer, feed direction and driver. The three reference images cover architecture, palette and model allocation. No form image or field measurements were supplied.
2. Select a synthetic shipment with representative long data. In **Cetak resi** open **Kalibrasi**, position each variable field in millimeters, set paper to 210 × 110 mm landscape, zero margins, scale 100%, no headers or footers. Test on plain paper. Compare against a blank held to the light. Adjust global offsets and individual boxes, then save the printer profile.
3. With authorized stock, verify alignment, legibility on all three layers, repeated feed, serial matching and totals. Test controlled reprinting and a damaged form replacement. The application records requests even when a printer dialog is cancelled.
4. Validate initial permissions, clock, serial normalization, backup policy, operational limits and office separation with WEK. Verify TLS, runtime permissions, access logging, monitoring and production recovery on the intended infrastructure. Production deployment requires owner authorization.

See [BACKLOG.md](BACKLOG.md) for deferred changes.

### Report query comparison

On 150,608 synthetic shipments, the median of ten alternating runs per variant was 343.24 to 300.39 ms for all records, 1324.60 to 242.59 ms for outstanding records, and 132.28 to 122.59 ms for a 30-day sea report. Each run covers the summary and first page. scripts/bench.ts compares the previous and current SQL against the same migrated database snapshot and asserts identical results before timing. Figures exclude browser rendering and network latency. The generated parcel and freight metrics add storage and computation on insert.

### Receipt serials

New and replacement forms enforce the service prefix and six digits. The entry form suggests the latest saved serial for the selected service plus one. An unused series starts with manual entry from the physical stock. Historical serials stay readable. Local verification passed six database integration scenarios and five browser workflows.
