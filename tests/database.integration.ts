import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { pool, transaction, type DB } from "../src/server/db";
import { mutate, createShipment } from "../src/server/operations";
import { sandbox } from "../src/server/auth";
import {
  records,
  tariffs,
  detail,
  customers,
  exportRows,
} from "../src/server/queries";
import { csvCell } from "../src/server/export";
import { defaultPrintConfig } from "../src/domain/print";
import type { User, ShipmentInput } from "../src/domain/types";
import { today } from "../src/domain/format";
let owner: User, staff: User, input: ShipmentInput;
const serial = randomInt(810000, 890000);
const receipt = "U " + serial;
const replacement = "U " + (serial + 100000);
before(async () => {
  assert.ok(sandbox && process.env.DATABASE_URL?.endsWith("/wek_test"));
  await transaction(async (db) => {
    const users = (
      await db.query<User>("select id,username,name,role from users")
    ).rows;
    owner = users.find((x) => x.username === "owner")!;
    staff = users.find((x) => x.username === "staff")!;
    const tariffId = (await tariffs(db)).find(
      (t) => t.method === "air" && t.destination === "Banjarmasin",
    )!.id;
    input = {
      receipt,
      tariffId,
      sender: { name: receipt.slice(0, 32), phone: "", address: "Lama" },
      recipient: { name: "Penerima uji", phone: "", address: "" },
      date: today(),
      fees: { packing: 500, pickup: 1000, forwarding: 2500, insurance: 0 },
      arrangement: "destination",
      parcels: [
        {
          weight: "1.20",
          length: "1",
          width: "2",
          height: "3",
          description: "Paket",
        },
      ],
      notes: "",
    };
  });
});
after(() => pool.end());
test("concurrent duplicate serial has one winner and rolls back extra contacts", async () => {
  const results = await Promise.allSettled(
    [receipt, receipt.toLowerCase().replace(" ", "")].map((code) =>
      transaction((db) =>
        createShipment(db, staff, { ...input, receipt: code }),
      ),
    ),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(
    (results.find((r) => r.status === "rejected") as PromiseRejectedResult)
      .reason.code,
    "23505",
  );
  await transaction(async (db) => {
    assert.equal((await customers(db, { q: receipt.slice(0, 32) })).count, 1);
    const p = {
      q: receipt,
      method: "air",
      status: "due",
      arrangement: "destination",
      from: today(),
      to: today(),
      destination: "Banjarmasin",
    };
    const result = await records(db, p);
    assert.equal(result.totals.value, "44000");
    assert.equal(result.totals.count, 1);
    assert.deepEqual(await exportRows(db, p), result.rows);
    assert.equal(
      (await records(db, { ...p, status: "settled" })).totals.count,
      0,
    );
  });
});
async function get(db: DB) {
  const id = (await records(db, { q: receipt })).rows[0].id;
  return (await detail(db, id))!;
}
test("tariff and address edits leave historical snapshots intact, stale submissions rejected", async () => {
  const rollback = Error("test rollback");
  await assert.rejects(
    transaction(async (db) => {
      const { shipment: s } = await get(db);
      await mutate(db, owner, "tariff", {
        destination: s.tariff.destination,
        method: s.tariff.method,
        previous: s.tariff.id,
        minimum: 50000,
        threshold: 0,
        rate: 35000,
      });
      await mutate(db, staff, "customer", {
        ...s.sender,
        address: "Baru",
        notes: "Uji",
      });
      const after = await detail(db, s.id);
      assert.deepEqual(after?.shipment, s);
      assert.deepEqual(
        (await customers(db, { q: receipt.slice(0, 32) })).rows[0].addresses,
        ["Baru", "Lama"],
      );
      await assert.rejects(
        createShipment(db, staff, { ...input, receipt: "U " + (serial + 1) }),
        /Tarif sudah berubah/,
      );
      throw rollback;
    }),
    (e) => e === rollback,
  );
});
test("server rejects overrides, incomplete dimensions and unauthorized operations", async () => {
  for (const data of [
    { ...input, base: 1 },
    { ...input, parcels: [{ ...input.parcels[0], height: "0" }] },
    { ...input, fees: { ...input.fees, pickup: -1 } },
  ])
    await assert.rejects(transaction((db) => createShipment(db, staff, data)));
  for (const action of ["profile", "tariff", "access", "user", "replace"])
    await assert.rejects(
      transaction((db) => mutate(db, staff, action, {})),
      /Akses khusus/,
    );
  assert.equal(csvCell(" =1+2"), '"\' =1+2"');
});
test("settlement is recorded once and preserves destination arrangement", async () => {
  const { shipment: s } = await transaction(get);
  const pay = () =>
    transaction((db) => mutate(db, staff, "settle", { id: s.id, receipt }));
  const results = await Promise.allSettled([pay(), pay()]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  const after = await transaction(get);
  assert.equal(after.shipment.arrangement, "destination");
  assert.equal(after.shipment.settled, true);
  assert.deepEqual(
    after.payments.map((x) => x.settled),
    [false, true],
  );
});
test("print requests require a current profile and reason on repeat, serial replacement cannot reuse the old number", async () => {
  const { shipment: s } = await transaction(get);
  await transaction(async (db) => {
    await mutate(db, owner, "profile", {
      name: "Integration",
      config: defaultPrintConfig,
    });
    const profile = (await detail(db, s.id))!.profiles.find(
      (p) => p.name === "Integration",
    )!.id;
    const data = { id: s.id, receipt, reason: "", profile };
    const narrow = structuredClone(defaultPrintConfig);
    narrow.fields.sender.width = 6;
    await mutate(db, owner, "profile", { name: "Narrow", config: narrow });
    const narrowId = (await detail(db, s.id))!.profiles.find(
      (p) => p.name === "Narrow",
    )!.id;
    await assert.rejects(
      mutate(db, staff, "print", { ...data, profile: narrowId }),
      /tidak muat/,
    );
    await mutate(db, staff, "print", data);
    await assert.rejects(mutate(db, staff, "print", data), /alasan/);
    await mutate(db, staff, "print", { ...data, reason: "Uji" });
    await assert.rejects(
      mutate(db, owner, "replace", {
        id: s.id,
        receipt,
        newReceipt: "L 040185",
        reason: "Rusak",
      }),
      /sesuai layanan/,
    );
    await mutate(db, owner, "replace", {
      id: s.id,
      receipt,
      newReceipt: replacement,
      reason: "Rusak",
    });
    const r = await detail(db, s.id);
    assert.equal(r?.shipment.receipt, replacement);
    assert.equal(r?.history.length, 3);
    assert.equal((await records(db, { q: receipt })).totals.count, 1);
    await assert.rejects(mutate(db, staff, "print", data), /berubah/);
  });
  await assert.rejects(
    transaction((db) => createShipment(db, staff, input)),
    { code: "23505" },
  );
});
test("database rejects direct rewrites of history", async () => {
  const { shipment: s } = await transaction(get);
  await assert.rejects(
    transaction((db) =>
      db.query("update shipments set notes='edit' where id=$1", [s.id]),
    ),
    /Historical records cannot be changed/,
  );
});
