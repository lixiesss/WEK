import { normalizeReceipt, stepReceipt } from "@/domain/receipt";
import { z } from "zod";
import { Problem, type DB } from "./db";
export const rateColumns =
  "id,destination,method,rate::float8,minimum::float8,threshold,divisor";
import type {
  Customer,
  Shipment,
  Rate,
  Profile,
  PrintEvent,
} from "@/domain/types";
import type { Params, Row, Totals, Day, Distribution } from "@/domain/format";
const from = ` from shipments s join tariffs t on t.id=s.tariff_id join receipts r on r.shipment_id=s.id and r.active
 left join payments p on p.shipment_id=s.id and p.settled `;
const order = " order by s.business_date desc,s.created desc,s.id desc";
const columns = `s.id,r.code receipt,s.business_date::text date,s.sender->>'name' sender,s.recipient->>'name' recipient,
 t.destination,t.method,jsonb_array_length(s.pricing->'items') koli,s.pricing->>'actual' actual,(s.pricing->>'chargeable')::float8 chargeable,
 (s.pricing->>'base')::float8 base,s.packing::float8,s.pickup::float8,s.insurance::float8,s.forwarding::float8,s.total::float8,
 p.id is not null settled,s.arrangement,s.staff`;
const aggregate = `count(*)::int count,coalesce(sum(s.total),0)::text value,coalesce(sum(s.total) filter(where p.id is not null),0)::text settled,
 count(p.id)::int paid,(coalesce(sum(s.total),0)-coalesce(sum(s.total) filter(where p.id is not null),0))::text outstanding,
 coalesce(sum(s.parcel_count),0)::text koli,coalesce(sum(s.actual_kg),0)::text actual,
 coalesce(sum(s.chargeable_kg),0)::text chargeable,coalesce(sum(s.base_freight),0)::text base,
 coalesce(sum(s.packing),0)::text packing,coalesce(sum(s.pickup),0)::text pickup,coalesce(sum(s.insurance),0)::text insurance,
 coalesce(sum(s.forwarding),0)::text forwarding,count(*) filter(where method='air')::int air,count(*) filter(where method='sea')::int sea`;
function like(value: string) {
  return "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
}
export const pageOf = (p: Params) =>
  Math.min(1000000, Math.max(1, parseInt(p.page) || 1));
export const pageSize = 20;
export function filtered(p: Params) {
  const args: string[] = [];
  const bind = (value: string) => "$" + args.push(value);
  const parts = ["true"];
  if (p.q) {
    const q = bind(like(normalizeReceipt(p.q) ?? p.q.trim().slice(0, 200)));
    // Serial-like queries benefit from two selective index scans. Common names
    // benefit from filtering the joined rows directly instead of merging large ID sets.
    const codes = `select shipment_id from receipts where code like upper(${q})`;
    const contacts = `lower((sender->>'name')||' '||(recipient->>'name')) like lower(${q})`;
    parts.push(
      /\d/.test(p.q)
        ? `s.id in (${codes} union select id from shipments where ${contacts})`
        : `(s.id in (${codes}) or ${contacts})`,
    );
  }
  if (p.customer) {
    if (!z.uuid().safeParse(p.customer).success)
      throw new Problem("Pelanggan tidak valid.");
    const key = bind(p.customer);
    parts.push(`(s.sender_id=${key} or s.recipient_id=${key})`);
  }
  for (const field of ["from", "to"]) {
    if (!p[field]) continue;
    if (!z.iso.date().safeParse(p[field]).success)
      throw new Problem("Periksa tanggal filter.");
    parts.push(
      "s.business_date" + (field === "from" ? ">=" : "<=") + bind(p[field]),
    );
  }
  if (p.from && p.to && p.from > p.to)
    throw new Problem("Tanggal akhir sebelum tanggal awal.");
  if (p.destination) parts.push("t.destination=" + bind(p.destination));
  if (p.method) parts.push("t.method=" + bind(p.method));
  if (p.arrangement) parts.push("s.arrangement=" + bind(p.arrangement));
  let source = from;
  if (p.status === "settled") {
    source = from.replace("left join payments", "join payments");
  } else if (p.status) {
    // Expose an anti-join so PostgreSQL can estimate outstanding rows.
    source = from.replace(
      "left join payments p on p.shipment_id=s.id and p.settled",
      "cross join (select null::uuid id) p",
    );
    parts.push(
      "not exists (select 1 from payments paid where paid.shipment_id=s.id and paid.settled)",
    );
  }
  return { sql: source + " where " + parts.join(" and "), args };
}
export async function records(db: DB, p: Params, limit = pageSize) {
  const { sql, args } = filtered(p);
  const totals = (await db.query<Totals>("select " + aggregate + sql, args))
    .rows[0];
  const rows = await recordPage(db, sql, args, p, limit);
  return { totals, rows };
}

export async function shipmentList(db: DB, p: Params) {
  const { sql, args } = filtered(p);
  const {
    rows: [{ count }],
  } = await db.query<{ count: number }>(
    "select count(*)::int count" + sql,
    args,
  );
  return { count, rows: await recordPage(db, sql, args, p, pageSize) };
}

async function recordPage(
  db: DB,
  sql: string,
  args: string[],
  p: Params,
  limit: number,
) {
  return (
    await db.query<Row>(
      "select " +
        columns +
        sql +
        order +
        " limit " +
        limit +
        " offset " +
        (pageOf(p) - 1) * limit,
      args,
    )
  ).rows;
}
export async function dashboard(db: DB, p: Params) {
  const result = await records(db, p, 6);
  const { sql, args } = filtered(p);
  const days = (
    await db.query<Day>(
      `select s.business_date::text date,count(*) filter(where method='air')::int air,count(*) filter(where method='sea')::int sea ${sql} group by s.business_date order by s.business_date`,
      args,
    )
  ).rows;
  const locations = (
    await db.query<Distribution>(
      "select destination,count(*)::int count " +
        sql +
        " group by destination order by count desc,destination",
      args,
    )
  ).rows;
  return { ...result, days, locations };
}
export async function exportRows(db: DB, p: Params) {
  const { sql, args } = filtered(p);
  return (
    await db.query<Row>(
      "select " + columns + sql + order + " limit 25001",
      args,
    )
  ).rows;
}
export async function customers(db: DB, p: Params) {
  const args = [like((p.q || "").slice(0, 200))];
  const filter = ` from customers where lower(name||' '||phone) like lower($1)`;
  const count = (await db.query("select count(*)::int count" + filter, args))
    .rows[0].count as number;
  const rows = (
    await db.query<Customer>(
      `select c.*,array(select address from addresses where customer_id=c.id order by address) addresses,summary.*
 from (select id,name,phone,address,notes ${filter} order by updated desc,id limit 20 offset ${(pageOf(p) - 1) * 20}) c
 cross join lateral (select count(*)::int count,coalesce(sum(total),0)::text value from shipments where sender_id=c.id or recipient_id=c.id) summary`,
      args,
    )
  ).rows;
  return { rows, count };
}
export async function tariffs(db: DB) {
  return (
    await db.query<Rate>(
      "select " +
        rateColumns +
        " from tariffs where active order by destination,method",
    )
  ).rows;
}
export async function shipmentById(db: DB, id: string) {
  if (!z.uuid().safeParse(id).success) return;
  const s = (
    await db.query<Shipment>(
      `select s.id,r.code receipt,s.business_date::text date,s.sender,s.recipient,s.pricing,s.notes,s.staff,s.arrangement,p.id is not null settled,
 s.tariff_id "tariffId",jsonb_build_object('packing',s.packing,'pickup',s.pickup,'insurance',s.insurance,'forwarding',s.forwarding) fees,
 jsonb_build_object('id',t.id,'method',t.method,'rate',t.rate,'minimum',t.minimum,'divisor',t.divisor,'threshold',t.threshold,'destination',t.destination) tariff
 ${from} where s.id=$1`,
      [id],
    )
  ).rows[0];
  if (!s) return;
  s.parcels = s.pricing.items;
  return s;
}
export async function detail(db: DB, id: string) {
  const s = await shipmentById(db, id);
  if (!s) return;
  const profiles = (
    await db.query<Profile>(
      "select id,name,config from profiles where active order by name",
    )
  ).rows;
  const history = (
    await db.query<PrintEvent>(
      `select e.receipt,coalesce(p.name,'') profile,u.name staff,e.reason,e.at::text at,e.kind from print_events e left join profiles p on p.id=e.profile_id join users u on u.id=e.staff_id where shipment_id=$1 order by e.at desc`,
      [id],
    )
  ).rows;
  const payments = (
    await db.query<{ staff: string; at: string; settled: boolean }>(
      `select u.name staff,p.at::text at,p.settled from payments p join users u on u.id=p.staff_id where shipment_id=$1 order by at`,
      [id],
    )
  ).rows;
  return { shipment: s, profiles, history, payments };
}

export async function receiptSuggestions(db: DB) {
  const { rows } = await db.query<{
    prefix: string;
    code: string | null;
  }>(`select prefix, last.code from (values ('U'), ('L')) types(prefix)
 left join lateral (select code from receipts where code ~ ('^' || prefix || ' [0-9]{6}$') order by created desc, code desc limit 1) last on true`);
  const latest = Object.fromEntries(
    rows.map(({ prefix, code }) => [
      prefix,
      code ? stepReceipt(code.slice(2), 1) : "",
    ]),
  );
  return { air: latest.U ?? "", sea: latest.L ?? "" };
}
