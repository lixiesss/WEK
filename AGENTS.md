# Engineering instructions

- Communicate with the owner in concise Indonesian. Keep documentation, code and identifiers in English. User-facing application text is Indonesian.
- Consult BUSINESS_REQUIREMENTS.md before changing domain logic. Confirm material ambiguities with the owner. Technical autonomy does not cover new business policy, scope changes, spending or production deployment.
- Work in small complete changes. Keep domain calculations independent of React and PostgreSQL. Validate writes at the server, derive staff from the session, and audit changes inside the write transaction.
- Preserve physical serials, snapshot integrity and the distinction between payment arrangement, settlement and print requests. Never regenerate receipt numbers or seed live databases.
- Append migrations under migrations. Existing migration checksums are enforced. Keep credentials, dumps and customer data outside the repository.
- Follow DESIGN.md and reuse existing page patterns. Inspect actual desktop and mobile renders for UI changes. Browser preview cannot certify physical alignment.
- Run relevant checks from README.md, review once, fix critical and major defects, record lower priority items in BACKLOG.md and refresh PROJECT_STATUS.md. Never claim production readiness from local checks.
