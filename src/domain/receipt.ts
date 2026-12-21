import type { Tariff } from "./pricing";

export const receiptDigits = /^[0-9]{6}$/;
export const receiptPrefix = (method: Tariff["method"]) =>
  method === "air" ? "U" : "L";

export function normalizeReceipt(code: string) {
  const match = /^([UL])\s*([0-9]{6})$/i.exec(code.trim());
  return match ? match[1].toUpperCase() + " " + match[2] : null;
}

export function stepReceipt(digits: string, step: number) {
  if (!receiptDigits.test(digits)) return "";
  const next = Number(digits) + step;
  return next >= 0 && next <= 999999 ? String(next).padStart(6, "0") : "";
}
