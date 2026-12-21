import { z } from "zod";
import { arrangementName, methodName } from "./format";
import type { Shipment } from "./types";

export const sheet = { width: 210, height: 110 } as const;
const box = (
  x: number,
  y: number,
  width: number,
  lines = 1,
  visible = true,
) => ({ x, y, width, lines, visible });

// Starting coordinates for a plain-paper alignment test. No stock scan is available yet.
const fields = {
  destination: box(10, 6, 74),
  method: box(88, 6, 48),
  date: box(151, 6, 45),
  sender: box(10, 19, 89),
  senderPhone: box(10, 24, 89),
  senderAddress: box(10, 29, 89, 3),
  recipient: box(109, 19, 89),
  recipientPhone: box(109, 24, 89),
  recipientAddress: box(109, 29, 89, 3),
  description: box(10, 47, 188, 3),
  count: box(10, 64, 18),
  actual: box(33, 64, 31),
  chargeable: box(69, 64, 31),
  payment: box(10, 72, 89),
  staff: box(10, 94, 89),
  biaya: box(151, 66, 47),
  forwarding: box(151, 78, 47),
  total: box(151, 90, 47),
};
export type Field = keyof typeof fields;
export const fieldKeys = Object.keys(fields) as Field[];
export const labels: Record<Field, string> = {
  destination: "Tujuan",
  method: "Layanan",
  date: "Tanggal",
  sender: "Pengirim",
  senderPhone: "Telepon pengirim",
  senderAddress: "Alamat pengirim",
  recipient: "Penerima",
  recipientPhone: "Telepon penerima",
  recipientAddress: "Alamat penerima",
  description: "Isi kiriman",
  count: "Koli",
  actual: "Berat aktual",
  chargeable: "Berat tagih",
  payment: "Pembayaran",
  staff: "Petugas",
  biaya: "Biaya",
  forwarding: "Terusan",
  total: "Total",
};

export const defaultPrintConfig = {
  offsetX: 0,
  offsetY: 0,
  pitch: 2.1,
  lineHeight: 4.2,
  fields,
};
export type PrintConfig = typeof defaultPrintConfig;

const position = z.strictObject({
  x: z.number().min(0).max(sheet.width),
  y: z.number().min(0).max(sheet.height),
  width: z.number().min(4).max(sheet.width),
  lines: z.int().min(1).max(25),
  visible: z.boolean(),
});

export function bounds(config: PrintConfig, key: Field) {
  const f = config.fields[key];
  return {
    x: f.x + config.offsetX,
    y: f.y + config.offsetY,
    width: f.width,
    height: f.lines * config.lineHeight,
  };
}

const amounts = new Set<Field>(["biaya", "forwarding", "total"]);
export const configSchema = z
  .strictObject({
    offsetX: z.number().min(-210).max(210),
    offsetY: z.number().min(-110).max(110),
    pitch: z.number().min(1.2).max(3),
    lineHeight: z.number().min(2).max(8),
    fields: z.record(z.enum(fieldKeys), position),
  })
  .superRefine((config, ctx) => {
    const error = (message: string) =>
      ctx.addIssue({ code: "custom", message });
    if (config.lineHeight < config.pitch * 1.6)
      error("Tinggi baris terlalu kecil untuk ukuran huruf.");
    const visible = fieldKeys.filter((key) => config.fields[key].visible);
    for (const key of amounts) {
      if (!config.fields[key].visible) error(labels[key] + " harus dicetak.");
    }
    // Tolerance only compensates for binary representation of millimetre measurements.
    const epsilon = 1e-6;
    visible.forEach((key, i) => {
      const a = bounds(config, key);
      if (
        a.x < 0 ||
        a.y < 0 ||
        a.x + a.width > sheet.width + epsilon ||
        a.y + a.height > sheet.height + epsilon
      )
        error(labels[key] + " keluar dari kertas.");
      for (const other of visible.slice(0, i)) {
        const b = bounds(config, other);
        if (
          a.x + a.width > b.x + epsilon &&
          b.x + b.width > a.x + epsilon &&
          a.y + a.height > b.y + epsilon &&
          b.y + b.height > a.y + epsilon
        )
          error(
            labels[key] +
              " bertumpuk dengan " +
              labels[other].toLowerCase() +
              ".",
          );
      }
    });
  });

export function printValues(s: Shipment): Record<Field, string> {
  const amount = new Intl.NumberFormat("id-ID");
  return {
    destination: s.tariff.destination,
    method: methodName(s.tariff.method),
    date: s.date.split("-").reverse().join("/"),
    sender: s.sender.name,
    senderPhone: s.sender.phone,
    senderAddress: s.sender.address,
    recipient: s.recipient.name,
    recipientPhone: s.recipient.phone,
    recipientAddress: s.recipient.address,
    description: s.parcels
      .map((p) => p.description)
      .filter(Boolean)
      .join(", "),
    count: String(s.parcels.length),
    actual: s.pricing.actual.replace(".", ","),
    chargeable: String(s.pricing.chargeable),
    payment: arrangementName(s.arrangement),
    staff: s.staff,
    biaya: amount.format(s.pricing.biaya),
    forwarding: amount.format(s.fees.forwarding),
    total: amount.format(s.pricing.total),
  };
}

function wrap(value: string, columns: number, limit: number) {
  const chars = Array.from(value.trim().replace(/\s+/g, " "));
  const rows: string[] = [];
  let start = 0;
  // One extra row flags overflow without laying out hundreds of long parcel descriptions.
  while (start < chars.length && rows.length <= limit) {
    const at =
      start + columns < chars.length
        ? chars.slice(start, start + columns + 1).lastIndexOf(" ")
        : -1;
    const end = start + (at > 0 ? at : columns);
    rows.push(chars.slice(start, end).join(""));
    start = end + (chars[end] === " " ? 1 : 0);
  }
  return rows;
}

export function layout(config: PrintConfig, values: Record<Field, string>) {
  return fieldKeys
    .filter((key) => config.fields[key].visible)
    .map((key) => {
      const area = bounds(config, key);
      const limit = config.fields[key].lines;
      const rows = wrap(
        values[key],
        Math.floor(area.width / config.pitch + 1e-6),
        limit,
      );
      const overflow =
        rows.length > limit || (amounts.has(key) && rows.length > 1);
      return {
        key,
        area,
        overflow,
        rows: rows.slice(0, limit).map((row, index) => {
          const length = Array.from(row).length * config.pitch;
          return {
            row,
            length,
            x: area.x + (amounts.has(key) ? area.width - length : 0),
            y: area.y + config.lineHeight * index + config.pitch * 1.25,
          };
        }),
      };
    });
}
