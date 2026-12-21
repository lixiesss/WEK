import type { Tariff, Parcel, Fees, price } from "./pricing";
import type { PrintConfig } from "./print";
export type Rate = Tariff & { id: string; destination: string };
export type Contact = {
  id?: string;
  name: string;
  phone: string;
  address: string;
};
export type Customer = Contact & {
  id: string;
  addresses: string[];
  notes: string;
  count: number;
  value: string;
};
export type ShipmentInput = {
  receipt: string;
  date: string;
  sender: Contact;
  recipient: Contact;
  tariffId: string;
  parcels: Parcel[];
  fees: Fees;
  arrangement: "paid" | "destination";
  notes: string;
};
export type Shipment = ShipmentInput & {
  id: string;
  staff: string;
  tariff: Rate;
  pricing: ReturnType<typeof price>;
  settled: boolean;
};
export type RepeatData = Pick<Shipment, "sender" | "recipient"> & {
  destination: string;
  method: Rate["method"];
};
export type Profile = { id: string; name: string; config: PrintConfig };
export type PrintEvent = {
  receipt: string;
  profile: string;
  staff: string;
  reason: string;
  at: string;
  kind: "print" | "replace";
};
export type User = {
  id: string;
  name: string;
  username: string;
  role: "owner" | "staff";
};
