import { normalizeReceipt, receiptPrefix } from "@/domain/receipt";
import { z } from "zod";
import { price } from "@/domain/pricing";
import { shipmentById, rateColumns } from "./queries";
import { configSchema, layout, printValues } from "@/domain/print";
import type { User, Rate } from "@/domain/types";
import { type DB, audit, Problem } from "./db";
import { owner, hash, username, password } from "./auth";
const required = (max: number) => z.string().trim().min(1).max(max);
const id = z.uuid();
const receipt = required(80)
  .regex(/^[^\x00-\x1f\x7f]+$/)
  .toUpperCase();
function newReceipt(code: string, method: Rate["method"]) {
  const normalized = normalizeReceipt(code);
  if (!normalized)
    throw new Problem(
      "Nomor resi harus memakai awalan U atau L dan tepat 6 digit.",
    );
  if (normalized[0] !== receiptPrefix(method))
    throw new Problem(
      "Awalan resi harus sesuai layanan. U untuk Pesawat, L untuk Kapal.",
    );
  return normalized;
}
const money = z.int().min(0).max(999999999999);
const notes = z.string().trim().max(2000);
const contact = z.strictObject({
  id: id.optional(),
  name: required(150),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(500),
});
const measure = required(24);
const shipment = z.strictObject({
  receipt,
  date: z.iso.date(),
  sender: contact,
  recipient: contact,
  tariffId: id,
  parcels: z
    .array(
      z.strictObject({
        description: z.string().trim().max(250),
        weight: measure,
        length: measure,
        width: measure,
        height: measure,
      }),
    )
    .min(1)
    .max(200),
  fees: z.strictObject({
    packing: money,
    pickup: money,
    insurance: money,
    forwarding: money,
  }),
  arrangement: z.enum(["paid", "destination"]),
  notes,
});

async function customer(
  db: DB,
  c: z.infer<typeof contact>,
  editNotes?: string,
) {
  let key = c.id;
  if (!key)
    key = (
      await db.query(
        "insert into customers(name,phone,address,notes) values($1,$2,$3,$4) returning id",
        [c.name, c.phone, c.address, editNotes ?? ""],
      )
    ).rows[0].id;
  else if (editNotes !== undefined) {
    const result = await db.query(
      "update customers set name=$2,phone=$3,address=$4,notes=$5,updated=now() where id=$1",
      [key, c.name, c.phone, c.address, editNotes],
    );
    if (!result.rowCount) throw new Problem("Pelanggan tidak ditemukan.");
  } else if (
    !(await db.query("select 1 from customers where id=$1", [key])).rowCount
  )
    throw new Problem("Pelanggan tidak ditemukan.");
  if (c.address)
    await db.query(
      "insert into addresses values($1,$2) on conflict do nothing",
      [key, c.address],
    );
  return { ...c, id: key! };
}
export async function createShipment(db: DB, user: User, data: unknown) {
  const s = shipment.parse(data);
  const tariff: Rate = (
    await db.query(
      `select ${rateColumns} from tariffs where id=$1 and active for share`,
      [s.tariffId],
    )
  ).rows[0];
  if (!tariff)
    throw new Problem(
      "Tarif sudah berubah. Muat ulang dan periksa biaya.",
      409,
    );
  s.receipt = newReceipt(s.receipt, tariff.method);
  let p;
  try {
    p = price(tariff, s.parcels, s.fees);
  } catch (e) {
    throw new Problem((e as Error).message);
  }
  const sender = await customer(db, s.sender),
    recipient = await customer(db, s.recipient);
  const { packing, pickup, insurance, forwarding } = s.fees;
  const key = (
    await db.query(
      `insert into shipments(business_date,staff_id,staff,sender_id,recipient_id,sender,recipient,tariff_id,pricing,
 packing,pickup,insurance,forwarding,arrangement,notes) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id`,
      [
        s.date,
        user.id,
        user.name,
        sender.id,
        recipient.id,
        sender,
        recipient,
        s.tariffId,
        p,
        packing,
        pickup,
        insurance,
        forwarding,
        s.arrangement,
        s.notes,
      ],
    )
  ).rows[0].id;
  await db.query("insert into receipts(code,shipment_id) values($1,$2)", [
    s.receipt,
    key,
  ]);
  await db.query(
    "insert into payments(shipment_id,settled,staff_id) values($1,$2,$3)",
    [key, s.arrangement === "paid", user.id],
  );
  await audit(db, user.id, "shipment", key, {
    receipt: s.receipt,
    total: p.total,
    tariff: s.tariffId,
  });
  return { id: key };
}
export async function mutate(db: DB, u: User, action: string, data: unknown) {
  if (action === "shipment") return createShipment(db, u, data);
  if (action === "customer") {
    const c = contact.extend({ notes }).parse(data);
    const saved = await customer(db, c, c.notes);
    await audit(db, u.id, c.id ? "update_customer" : "customer", saved.id);
    return { id: saved.id };
  }
  if (action === "settle") {
    const s = z.strictObject({ id, receipt }).parse(data);
    const result = await db.query(
      `insert into payments(shipment_id,settled,staff_id)
 select shipment_id,true,$3 from receipts where shipment_id=$1 and code=$2 and active for share on conflict do nothing`,
      [s.id, s.receipt, u.id],
    );
    if (!result.rowCount)
      throw new Problem("Resi berubah atau sudah lunas.", 409);
    await audit(db, u.id, action, s.id, { receipt: s.receipt });
    return {};
  }
  if (action === "print" || action === "replace") {
    const replace = action === "replace";
    if (replace) owner(u);
    const s = z
      .object({ id, receipt, reason: z.string().trim().max(500) })
      .parse(data);
    const r = await db.query(
      "select 1 from receipts where shipment_id=$1 and code=$2 and active for update",
      [s.id, s.receipt],
    );
    if (!r.rowCount)
      throw new Problem("Resi berubah. Muat ulang halaman.", 409);
    let profile = null,
      code = s.receipt;
    if (replace) {
      const shipment = (await shipmentById(db, s.id))!;
      code = newReceipt(
        z.object({ newReceipt: receipt }).parse(data).newReceipt,
        shipment.tariff.method,
      );
      if (!s.reason) throw new Problem("Isi alasan penggantian.");
      await db.query("update receipts set active=false where code=$1", [
        s.receipt,
      ]);
      await db.query("insert into receipts(code,shipment_id) values($1,$2)", [
        code,
        s.id,
      ]);
    } else {
      profile = z.object({ profile: id }).parse(data).profile;
      const saved = (
        await db.query(
          "select config from profiles where id=$1 and active for share",
          [profile],
        )
      ).rows[0];
      if (!saved)
        throw new Problem("Pilih profil printer yang masih aktif.", 409);
      const shipment = (await shipmentById(db, s.id))!;
      if (
        layout(configSchema.parse(saved.config), printValues(shipment)).some(
          (field) => field.overflow,
        )
      )
        throw new Problem("Data tidak muat. Periksa kalibrasi printer.", 409);
      if (
        !s.reason &&
        (
          await db.query(
            "select 1 from print_events where receipt=$1 and kind='print' limit 1",
            [code],
          )
        ).rowCount
      )
        throw new Problem("Isi alasan cetak ulang.", 409);
    }
    await db.query(
      "insert into print_events(shipment_id,receipt,profile_id,staff_id,kind,reason) values($1,$2,$3,$4,$5,$6)",
      [s.id, s.receipt, profile, u.id, action, s.reason],
    );
    await audit(db, u.id, action, s.id, {
      previous: s.receipt,
      receipt: code,
      profile,
      reason: s.reason,
    });
    return {};
  }
  owner(u);
  if (action === "profile") {
    const p = z
      .strictObject({ name: required(80), config: configSchema })
      .parse(data);
    await db.query(
      "update profiles set active=false where lower(name)=lower($1) and active",
      [p.name],
    );
    const result = await db.query(
      "insert into profiles(name,config) values($1,$2) returning id",
      [p.name, p.config],
    );
    await audit(db, u.id, action, result.rows[0].id, { name: p.name });
  } else if (action === "tariff") {
    const t = z
      .strictObject({
        previous: id.optional(),
        destination: required(120),
        method: z.enum(["air", "sea"]),
        rate: money.positive(),
        minimum: money,
        threshold: z.int().min(0).max(1000000),
      })
      .parse(data);
    if (
      t.previous &&
      !(
        await db.query(
          "update tariffs set active=false where id=$1 and lower(destination)=lower($2) and method=$3 and active",
          [t.previous, t.destination, t.method],
        )
      ).rowCount
    )
      throw new Problem("Versi tarif tidak aktif.", 409);
    const result = await db.query(
      "insert into tariffs(destination,method,rate,minimum,threshold,divisor) values($1,$2,$3,$4,$5,$6) returning id",
      [
        t.destination,
        t.method,
        t.rate,
        t.minimum,
        t.threshold,
        t.method === "air" ? 5000 : 4000,
      ],
    );
    await audit(db, u.id, action, result.rows[0].id, t);
  } else if (action === "user") {
    const a = z
      .strictObject({
        username,
        password,
        name: required(100),
        role: z.enum(["owner", "staff"]),
      })
      .parse(data);
    await db.query(
      "insert into users(username,password_hash,name,role) values($1,$2,$3,$4)",
      [a.username, await hash(a.password), a.name, a.role],
    );
    await audit(db, u.id, action, a.username, { role: a.role });
  } else if (action === "access") {
    const a = z
      .strictObject({
        id,
        active: z.boolean(),
        role: z.enum(["owner", "staff"]),
        password: password.optional(),
      })
      .parse(data);
    if (a.id === u.id)
      throw new Problem("Tidak dapat mengubah hak akses sendiri.");
    if (
      !(
        await db.query(
          "update users set active=$2,role=$3,password_hash=coalesce($4,password_hash) where id=$1",
          [a.id, a.active, a.role, a.password ? await hash(a.password) : null],
        )
      ).rowCount
    )
      throw new Problem("Akun tidak ditemukan.");
    await db.query("delete from sessions where user_id=$1", [a.id]);
    await audit(db, u.id, action, a.id, {
      active: a.active,
      role: a.role,
      passwordReset: !!a.password,
    });
  } else throw new Problem("Aksi tidak dikenal.", 404);
  return {};
}
