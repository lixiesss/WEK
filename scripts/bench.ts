import { pool, transaction } from "../src/server/db";
import { sandbox } from "../src/server/auth";
import assert from "node:assert/strict";
import { records } from "../src/server/queries";
import { today, shift } from "../src/domain/format";
const rollback = Error("benchmark complete");
transaction(async (db) => {
  if (!sandbox || !process.env.DATABASE_URL?.endsWith("/wek_test"))
    throw Error("Requires isolated test database");
  await db.query(`create temporary table generated on commit drop as
 with examples as (select row_number() over () n,s.* from shipments s join receipts r on s.id=r.shipment_id where (r.code like 'SIM-%' or r.code ~ '^[UL] 024[0-9]{3}$') limit 500)
 select gen_random_uuid() key,seq,examples.* from generate_series(1,150000) seq join examples on n=1+(seq%500)`);
  await db.query(
    `insert into shipments(id,business_date,staff_id,staff,sender_id,recipient_id,sender,recipient,tariff_id,pricing,packing,pickup,insurance,forwarding,arrangement,notes)
 select key,$1::date-(seq%365),staff_id,staff,sender_id,recipient_id,sender,recipient,tariff_id,pricing,packing,pickup,insurance,forwarding,arrangement,notes from generated`,
    [today()],
  );
  await db.query(
    "insert into receipts(code,shipment_id) select 'BENCH-'||seq,key from generated",
  );
  await db.query(
    "insert into payments(shipment_id,settled,staff_id) select key,arrangement='paid',staff_id from generated",
  );
  await db.query("analyze shipments; analyze receipts; analyze payments");
  console.log(
    "Rows:",
    (await db.query("select count(*) from shipments")).rows[0].count,
  );
  // Capture the same SQL the page uses and replay the previous expressions
  // against the identical dataset and snapshot.
  const legacy = (sql: string) => {
    const previous = sql
      .replaceAll("s.parcel_count", "jsonb_array_length(s.pricing->'items')")
      .replaceAll("s.actual_kg", "(s.pricing->>'actual')::numeric")
      .replaceAll("s.chargeable_kg", "(s.pricing->>'chargeable')::numeric")
      .replaceAll("s.base_freight", "(s.pricing->>'base')::numeric")
      .replace(
        "(coalesce(sum(s.total),0)-coalesce(sum(s.total) filter(where p.id is not null),0))",
        "coalesce(sum(s.total) filter(where p.id is null),0)",
      );
    return previous
      .replace(
        "cross join (select null::uuid id) p",
        "left join payments p on p.shipment_id=s.id and p.settled",
      )
      .replace(
        "not exists (select 1 from payments paid where paid.shipment_id=s.id and paid.settled)",
        "p.id is null",
      );
  };
  const before = new Proxy(db, {
    get(target, key, receiver) {
      if (key !== "query") return Reflect.get(target, key, receiver);
      return (sql: string, args: string[]) => target.query(legacy(sql), args);
    },
  });
  const cases = {
    all: {},
    outstanding: { status: "due" },
    sea30Days: { from: shift(today(), -29), to: today(), method: "sea" },
  };
  for (const [name, filters] of Object.entries(cases)) {
    assert.deepEqual(
      await records(before, filters),
      await records(db, filters),
    );
    const times = { before: [] as number[], after: [] as number[] };
    for (let sample = 0; sample < 10; sample++) {
      const order =
        sample % 2
          ? (["after", "before"] as const)
          : (["before", "after"] as const);
      for (const variant of order) {
        const start = performance.now();
        await records(variant === "before" ? before : db, filters);
        times[variant].push(performance.now() - start);
      }
    }
    console.log(
      name,
      Object.fromEntries(
        Object.entries(times).map(([variant, samples]) => {
          samples.sort((a, b) => a - b);
          return [
            variant,
            {
              medianMs: +((samples[4] + samples[5]) / 2).toFixed(2),
              maxMs: +samples[9].toFixed(2),
            },
          ];
        }),
      ),
    );
  }
  throw rollback;
})
  .catch((e) => {
    if (e !== rollback) throw e;
  })
  .finally(() => pool.end());
