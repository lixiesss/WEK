# Architecture

WEK runs as one Next.js application on Node.js with PostgreSQL as the system of record. Each request authenticates on the server. Sensitive views are dynamic. A read-only repeatable-read transaction keeps totals, lists and charts on one snapshot.

```mermaid
flowchart LR
  UI[Browser] --> Pages[Server-rendered screens]
  UI --> API[JSON actions and exports]
  Pages --> Read[Queries and reporting]
  API --> Auth[Sessions and permissions]
  Auth --> Write[Shipment and administration operations]
  Auth --> Read
  Write --> Domain[Pricing and print rules]
  UI --> Domain
  Write --> PG[(PostgreSQL)]
  Read --> PG
```

| Location | Responsibility |
| --- | --- |
| src/domain | Exact pricing, print data and geometry, shared contracts, Indonesian formatting |
| src/server/auth.ts | Session credentials, scrypt, role checks and login throttling |
| src/server/operations.ts | Validated commands, snapshots, payment and print events, audit |
| src/server/queries.ts and export.ts | Parameterized filters, pagination, aggregation and file serialization |
| src/app | Pages, HTTP status mapping, cookie handling and same-origin writes |
| src/components | Operational screens, form state, dialogs, charts and print portal |
| scripts and migrations | Local isolation, verification, bootstrap and schema evolution |

## ADR 001 · Modular monolith

Keep Next.js App Router, strict TypeScript and PostgreSQL. A single shared language allows identical client previews and server pricing checks. Plain SQL through a bounded pg pool expresses partial uniqueness, row locks and reporting directly. SQL files run under a migration lock. CSS tokens and native controls avoid a second component framework. The tradeoff is maintaining explicit SQL projections and runtime validation. Revisit infrastructure only after measuring a specific bottleneck.

## ADR 002 · Immutable transaction history

Reference immutable tariff and print profile versions. Store contact and per-parcel pricing snapshots in each shipment. Whole-rupiah arithmetic and weight comparisons use BigInt. Decimal input supports six places. Payment and print changes append events. The only mutable receipt property is deactivation on replacement.

## ADR 003 · Initial access model

This is a provisional technical choice for local evaluation. Both roles see all sandbox records, manage customers, register shipments, settle full charges and request prints. Owners additionally manage rates, account access, printer profiles, replacement receipts, reports, exports and audit records. No office boundaries have been specified. Validate the access matrix and office visibility with WEK before handling real records.

Sessions use 32 random bytes with a digest stored server-side and a 12-hour expiry. Account access changes revoke sessions. Non-sandbox cookies require HTTPS. The database login limiter complements perimeter throttling. See [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
