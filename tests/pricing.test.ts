import assert from "node:assert/strict";
import test from "node:test";
import {
  price,
  type Fees,
  type Parcel,
  type Tariff,
} from "../src/domain/pricing";

const air: Tariff = {
  method: "air",
  rate: 30_000,
  minimum: 40_000,
  divisor: 5000,
  threshold: 0,
};
const sea: Tariff = {
  method: "sea",
  rate: 2000,
  minimum: 50_000,
  divisor: 4000,
  threshold: 25,
};
const none: Fees = { packing: 0, pickup: 0, insurance: 0, forwarding: 0 };
const parcel = (
  weight: string,
  length = "1",
  width = "1",
  height = "1",
): Parcel => ({ description: "Dokumen", weight, length, width, height });

test("air to Banjarmasin matches every approved receipt example", () => {
  for (const [weight, expected] of [
    ["0.8", 40_000],
    ["1.2", 40_000],
    ["1.3", 60_000],
    ["2.0", 60_000],
    ["2.1", 60_000],
    ["2.2", 60_000],
    ["2.3", 90_000],
    ["3.1", 90_000],
    ["3.2", 90_000],
    ["3.3", 120_000],
  ] as const) {
    assert.equal(price(air, [parcel(weight)], none).base, expected, weight);
  }
});

test("air tolerance includes 0.2 kg exactly for both measurements", () => {
  const { items } = price(
    air,
    [
      parcel("7.199999"),
      parcel("7,200000"),
      parcel("7.200001"),
      parcel("1", "36", "20", "50"),
      parcel("1", "36.000001", "20", "50"),
    ],
    none,
  );
  assert.deepEqual(
    items.map((i) => i.chargeable),
    [7, 7, 8, 7, 8],
  );
  assert.equal(items[3].volume, "7.2");
  assert.equal(items[4].volume, "7.2000002");
});

test("every light air parcel contributes at least 1 kg before receipt pricing", () => {
  const quote = price(air, [parcel("0.000001"), parcel(".2")], none);
  assert.equal(quote.actual, "0.200001");
  assert.equal(quote.chargeable, 2);
  assert.equal(quote.base, 60_000);
});

test("choose per-parcel maximum before summing and charge minimum only once", () => {
  const quote = price(
    air,
    [parcel("2.1"), parcel("0.1", "30", "25", "20")],
    none,
  );
  assert.deepEqual(
    quote.items.map((i) => i.chargeable),
    [2, 3],
  );
  assert.equal(quote.actual, "2.2");
  assert.equal(quote.base, 150_000);
  assert.equal(price(sea, [parcel("5"), parcel("2")], none).base, 50_000);
  assert.equal(price(sea, [parcel("12.1"), parcel("12.1")], none).base, 52_000);
});

test("sea rounds up, retains actual chargeable sum, and applies the 25 kg threshold", () => {
  for (const [weight, kg, base] of [
    ["1", 1, 50_000],
    ["24.000001", 25, 50_000],
    ["25", 25, 50_000],
    ["25.000001", 26, 52_000],
    ["26", 26, 52_000],
  ] as const) {
    const quote = price(sea, [parcel(weight)], none);
    assert.equal(quote.chargeable, kg);
    assert.equal(quote.base, base);
  }
  assert.equal(price({ ...sea, rate: 3000 }, [parcel("2")], none).base, 75_000);
  const quote = price(sea, [parcel("1", "50", "40", "50.000001")], none);
  assert.equal(quote.items[0].volume, "25.0000005");
  assert.equal(quote.base, 52_000);
});

test("volume retains precision for dimensions with six decimal places each", () => {
  const tiny = parcel("1", ".000001", ".000001", ".000001");
  assert.equal(
    price(sea, [tiny], none).items[0].volume,
    "0.00000000000000000000025",
  );
});

test("print grouping leaves forwarding separate and preserves all fees", () => {
  const fees = Object.freeze({
    packing: 5000,
    pickup: 2500,
    insurance: 1000,
    forwarding: 6000,
  });
  const quote = price(air, [parcel("1")], fees);
  assert.equal(quote.base, 40_000);
  assert.equal(quote.biaya, 48_500);
  assert.equal(quote.total, 54_500);
});

test("saved tariff and parcel snapshots reproduce a quote after master data changes", () => {
  const current = { ...air };
  const input = parcel("3");
  const snapshot = {
    tariff: { ...current },
    quote: price(current, [input], none),
  };
  current.rate = 40_000;
  input.weight = "5";
  assert.equal(price(current, [input], none).base, 200_000);
  assert.equal(snapshot.quote.base, 90_000);
  assert.deepEqual(
    price(snapshot.tariff, snapshot.quote.items, none),
    snapshot.quote,
  );
});

test("invalid measurements, empty shipments and unsafe money are rejected", () => {
  assert.throws(() => price(air, [], none), /koli/);
  for (const field of ["weight", "length", "width", "height"]) {
    for (const value of [
      "",
      " ",
      "-1",
      "0",
      "1e-2",
      "1.2345678",
      "1,2,3",
      "NaN",
    ]) {
      assert.throws(
        () => price(air, [{ ...parcel("1"), [field]: value }], none),
        /koli 1/,
      );
    }
  }
  for (const invalid of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() =>
      price(air, [parcel("1")], { ...none, packing: invalid }),
    );
  }
  assert.throws(
    () => price({ ...air, divisor: 0 }, [parcel("1")], none),
    /volume/,
  );
  assert.throws(() => price(air, [parcel("9007199254740991")], none), /batas/);
});
