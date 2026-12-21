# Data and recovery

Migration SQL is authoritative. The runner serializes changes with a transaction advisory lock. It rejects modified applied files. Database sessions use UTC. Shipment dates are calendar dates. The initial business clock and event display use Asia/Jakarta (WIB).

| Data | Integrity boundary |
| --- | --- |
| users, sessions, login_limits | Unique lowercase username, server session digest, active-account check, temporary failed-attempt counters |
| customers, addresses | Contact master and distinct historical addresses. Shipments retain independent JSON snapshots and relational customer IDs. |
| tariffs | One active version per case-insensitive destination and service. A shared lock during creation prevents concurrent tariff changes from silently changing a quote. |
| shipments | UUID primary key, tariff version, staff identity, two contact snapshots, JSONB parcel and price detail, separate integer fees and generated total with a consistency check |
| receipts | Unique trimmed uppercase code across all historical forms. One active form per shipment. Superseded serials remain searchable. |
| payments | Initial state and at most one full settlement per shipment. Unique pair of shipment and state. |
| profiles, print_events | Versioned field positions, request or replacement, reason and responsible user |
| audit | Append-only staff, subject, time and structured details. No passwords or session secrets. |

The shipment, associated contacts, receipt, initial payment and audit event commit together. Database triggers reject updates and deletes of historical records. Search uses date, tariff and customer indexes plus trigram indexes. List screens use 20-row pages. Filtered exports have a 25,000-record memory limit. The CSV writer escapes cells and emits chunks. XLSX uses typed cells. No record is silently truncated to meet the limit.

## Operational controls

Use separate migration and runtime roles for deployment. Grant database connect, public schema usage, needed sequence usage and table-specific privileges. Runtime reads operational tables and inserts transactions, events and audit. Limit tariff, profile and receipt updates to active. Permit customer and account updates, session and limiter cleanup. Deny schema changes, truncate and historical mutations. The local sandbox role owns its database for setup convenience.

Before release define retention, recovery point, recovery time and access responsibilities. Store encrypted backups away from the application host. With credentials supplied via a protected service file, the following commands illustrate a custom-format backup and restore to a fresh database.

```sh
pg_dump -Fc --exclude-table-data=sessions -d wek -f wek.dump
createdb wek_restore
pg_restore --exit-on-error --no-owner --no-acl -d wek_restore wek.dump
```

Compare shipment, receipt, payment and audit counts and transaction totals at the backup snapshot. Reapply role privileges, verify representative receipts and confirm migration checksums before switching traffic. Keep application writes paused during a cutover. Rehearse on an isolated host. The local restore exercise is in scripts/restore-test.mjs. See [PostgreSQL SQL dump guidance](https://www.postgresql.org/docs/18/backup-dump.html).
