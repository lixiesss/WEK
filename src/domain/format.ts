export const rp = (value: string | number) =>
  "Rp " + BigInt(value).toLocaleString("id-ID");
export const num = (n: string | number) =>
  Number(n).toLocaleString("id-ID", { maximumFractionDigits: 6 });
export function today() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );
}
export function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000)
    .toISOString()
    .slice(0, 10);
}
export const dateLabel = (
  date: string,
  mode: "short" | "full" | "day" = "short",
) =>
  new Date(date).toLocaleDateString("id-ID", {
    day: "numeric",
    month: mode === "full" ? "long" : "short",
    year: mode === "day" ? undefined : "numeric",
    weekday: mode === "full" ? "long" : undefined,
    timeZone: "Asia/Jakarta",
  });
export const timeLabel = (date: string) =>
  new Date(date).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }) + " WIB";
export const methodName = (method: string) =>
  method === "air" ? "Pesawat" : "Kapal";
export const arrangementName = (a: string) =>
  a === "paid" ? "Lunas" : "Bayar Tujuan";
export type Params = Record<string, string>;
export type Row = {
  id: string;
  receipt: string;
  date: string;
  sender: string;
  recipient: string;
  destination: string;
  method: string;
  koli: number;
  actual: string;
  chargeable: number;
  base: number;
  packing: number;
  pickup: number;
  insurance: number;
  forwarding: number;
  total: number;
  settled: boolean;
  arrangement: string;
  staff: string;
};
export type Totals = {
  count: number;
  value: string;
  settled: string;
  paid: number;
  outstanding: string;
  koli: string;
  actual: string;
  chargeable: string;
  base: string;
  packing: string;
  pickup: string;
  insurance: string;
  forwarding: string;
  air: number;
  sea: number;
};
export type Day = { date: string; air: number; sea: number };
export type Distribution = { destination: string; count: number };
