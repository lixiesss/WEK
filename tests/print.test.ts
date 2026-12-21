import { test } from "node:test";
import assert from "node:assert/strict";
import {
  configSchema,
  defaultPrintConfig,
  layout,
  printValues,
  sheet,
} from "../src/domain/print";
import { price } from "../src/domain/pricing";
import type { Shipment } from "../src/domain/types";

const tariff = {
  id: "rate",
  destination: "Banjarmasin",
  method: "air",
  rate: 30000,
  minimum: 40000,
  divisor: 5000,
  threshold: 0,
} as const;
const parcels = [
  {
    weight: "1.2",
    length: "12",
    width: "15",
    height: "20",
    description: "Kaos",
  },
  { weight: "0.1", length: "5", width: "4", height: "2", description: "Label" },
];
const fees = { packing: 3000, pickup: 1000, insurance: 500, forwarding: 5000 };
const shipment: Shipment = {
  id: "internal",
  receipt: "preprinted",
  date: "2026-08-17",
  staff: "Tim Uji",
  sender: { name: "Pengirim Uji", address: "Jalan Uji 100", phone: "001" },
  recipient: { name: "Penerima Uji", address: "Jalan Uji 200", phone: "002" },
  tariffId: tariff.id,
  tariff,
  parcels,
  fees,
  pricing: price(tariff, parcels, fees),
  arrangement: "destination",
  settled: true,
  notes: "internal notes",
};

test("overlay excludes the serial number, internal notes and fixed labels, even on a replacement", () => {
  const values = printValues(shipment);
  assert.deepEqual(
    values,
    printValues({ ...shipment, receipt: "replacement" }),
  );
  assert.deepEqual(values, {
    sender: "Pengirim Uji",
    senderPhone: "001",
    senderAddress: "Jalan Uji 100",
    recipient: "Penerima Uji",
    recipientPhone: "002",
    recipientAddress: "Jalan Uji 200",
    destination: "Banjarmasin",
    method: "Pesawat",
    date: "17/08/2026",
    staff: "Tim Uji",
    count: "2",
    description: "Kaos, Label",
    actual: "1,3",
    chargeable: "2",
    biaya: "64.500",
    forwarding: "5.000",
    total: "69.500",
    payment: "Bayar Tujuan",
  });
  assert.equal(
    printValues({ ...shipment, arrangement: "paid" }).payment,
    "Lunas",
  );
});

test("all visible fields move in millimetres, occupy a single physical page, and retain their text", () => {
  assert.deepEqual(sheet, { width: 210, height: 110 });
  const config = configSchema.parse({
    ...defaultPrintConfig,
    offsetX: 1.5,
    offsetY: -2,
  });
  const values = printValues(shipment);
  const before = layout(defaultPrintConfig, values);
  const after = layout(config, values);
  for (const [i, field] of after.entries()) {
    assert.equal(field.overflow, false);
    assert.equal(field.area.x, before[i].area.x + 1.5);
    assert.equal(field.area.y, before[i].area.y - 2);
    assert.equal(field.rows.map((r) => r.row).join(" "), values[field.key]);
    for (const r of field.rows) {
      assert.ok(
        r.x >= 0 &&
          r.x + r.length <= sheet.width &&
          r.y >= 0 &&
          r.y <= sheet.height,
      );
    }
  }
});

test("invalid, overlapping, incomplete or out-of-bounds profiles are rejected", () => {
  const valid = structuredClone(defaultPrintConfig);
  const invalid = [
    { ...valid, offsetY: -6.1 },
    { ...valid, offsetX: 13 },
    { ...valid, pitch: 3, lineHeight: 2 },
    { ...valid, fields: {} },
    { ...valid, fields: { ...valid.fields, receipt: valid.fields.date } },
    { ...valid, fields: { ...valid.fields, date: valid.fields.sender } },
    {
      ...valid,
      fields: {
        ...valid.fields,
        total: { ...valid.fields.total, visible: false },
      },
    },
  ];
  for (const config of invalid)
    assert.equal(configSchema.safeParse(config).success, false);
  valid.fields.staff.visible = false;
  assert.ok(
    !layout(configSchema.parse(valid), printValues(shipment)).some(
      (f) => f.key === "staff",
    ),
  );
});

test("excessively long names and split currency values are flagged before print", () => {
  const config = structuredClone(defaultPrintConfig);
  config.fields.total.width = 5;
  config.fields.total.lines = 3;
  const values = {
    ...printValues(shipment),
    sender: "A".repeat(80),
    recipientAddress: "Jalan Uji ".repeat(8),
  };
  const fields = layout(configSchema.parse(config), values);
  assert.deepEqual(
    fields.filter((c) => c.overflow).map((c) => c.key),
    ["sender", "total"],
  );
  const rows = fields.find((c) => c.key === "recipientAddress")!.rows;
  assert.equal(
    rows.map((r) => r.row).join(" "),
    values.recipientAddress.trim(),
  );
});
