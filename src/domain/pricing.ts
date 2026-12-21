export type Method = "air" | "sea";

export type Tariff = {
  method: Method;
  rate: number;
  minimum: number;
  divisor: number;
  threshold: number;
};

export type Parcel = {
  description: string;
  weight: string;
  length: string;
  width: string;
  height: string;
};

export type Fees = {
  packing: number;
  pickup: number;
  insurance: number;
  forwarding: number;
};

const scale = 1_000_000n;

function measurement(input: string, label: string): bigint {
  if (
    typeof input === "string" &&
    /^(?:\d{1,16}|\d{0,16}[.,]\d{1,6})$/.test(input.trim())
  ) {
    const [whole, fraction = ""] = input.trim().split(/[.,]/);
    const value =
      BigInt(whole || "0") * scale + BigInt(fraction.padEnd(6, "0"));
    if (value > 0n) return value;
  }
  throw new Error(`${label} harus positif dengan maksimal 6 angka desimal.`);
}

function integer(value: number, label: string, minimum = 0): bigint {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new Error(`${label} harus bilangan bulat minimal ${minimum}.`);
  }
  return BigInt(value);
}

function safeNumber(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Berat tagih atau biaya melebihi batas perhitungan.");
  }
  return Number(value);
}

// Three six-place dimensions and divisors 4,000 or 5,000 need at most 23
// decimal places. Display precision never affects weight comparisons.
function decimal(numerator: bigint, denominator = scale): string {
  const fraction = (((numerator % denominator) * 10n ** 23n) / denominator)
    .toString()
    .padStart(23, "0")
    .replace(/0+$/, "");
  return (
    (numerator / denominator).toString() + (fraction ? "." + fraction : "")
  );
}

function roundWeight(
  numerator: bigint,
  denominator: bigint,
  method: Method,
): bigint {
  const whole = numerator / denominator;
  const remainder = numerator % denominator;
  if (method === "sea") return whole + (remainder > 0n ? 1n : 0n);
  if (whole === 0n) return 1n;
  // Compare the fraction to 1/5 by cross-multiplication.
  return whole + (remainder * 5n > denominator ? 1n : 0n);
}

export function price(tariff: Tariff, parcels: Parcel[], fees: Fees) {
  if (tariff.method !== "air" && tariff.method !== "sea") {
    throw new Error("Metode pengiriman tidak valid.");
  }
  if (!parcels.length) throw new Error("Masukkan minimal satu koli.");
  const rate = integer(tariff.rate, "Tarif per kg", 1);
  const minimum = integer(tariff.minimum, "Biaya minimum");
  const threshold = integer(tariff.threshold, "Batas berat minimum");
  const volumeDenominator =
    scale ** 3n * integer(tariff.divisor, "Pembagi volume", 1);

  let actual = 0n;
  let chargeable = 0n;
  const items = parcels.map((parcel, index) => {
    const label = `koli ${index + 1}`;
    const weight = measurement(parcel.weight, `Berat ${label}`);
    const length = measurement(parcel.length, `Panjang ${label}`);
    const width = measurement(parcel.width, `Lebar ${label}`);
    const height = measurement(parcel.height, `Tinggi ${label}`);
    const volume = length * width * height;
    const byWeight = roundWeight(weight, scale, tariff.method);
    const byVolume = roundWeight(volume, volumeDenominator, tariff.method);
    const billed = byWeight > byVolume ? byWeight : byVolume;
    actual += weight;
    chargeable += billed;
    return {
      description: parcel.description,
      weight: decimal(weight),
      length: decimal(length),
      width: decimal(width),
      height: decimal(height),
      volume: decimal(volume, volumeDenominator),
      chargeable: safeNumber(billed),
    };
  });

  const freight = rate * (chargeable > threshold ? chargeable : threshold);
  const base = freight > minimum ? freight : minimum;
  const biaya =
    base +
    integer(fees.packing, "Packing") +
    integer(fees.pickup, "Pickup") +
    integer(fees.insurance, "Asuransi");
  const total = biaya + integer(fees.forwarding, "Terusan");
  return {
    items,
    actual: decimal(actual),
    chargeable: safeNumber(chargeable),
    base: safeNumber(base),
    biaya: safeNumber(biaya),
    total: safeNumber(total),
  };
}
