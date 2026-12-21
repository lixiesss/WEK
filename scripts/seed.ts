import { pool, transaction, audit } from "../src/server/db";
import { hash, sandbox } from "../src/server/auth";
import { createShipment } from "../src/server/operations";
import { tariffs } from "../src/server/queries";
import { today, shift } from "../src/domain/format";
import type { User } from "../src/domain/types";
const names = [
  "Toko Sinar Jaya",
  "Maya Lestari",
  "Hendra Saputra",
  "CV Mitra Teknik",
  "Wahyu Kurniawan",
  "Indah Permata",
  "UD Karya Mandiri",
  "Rizky Pratama",
  "Nabila Putri",
  "PT Arta Niaga",
  "Dimas Wijaya",
  "Farah Azizah",
  "Toko Pelita",
  "Budi Santoso",
  "Dewi Anggraini",
  "Fajar Hidayat",
];
transaction(async (db) => {
  const url = new URL(process.env.DATABASE_URL!);
  const cloudSimulation =
    process.env.WEK_SIMULATION === "1" &&
    url.hostname === process.env.WEK_SIMULATION_DATABASE_HOST &&
    url.hostname.endsWith(".neon.tech") &&
    url.hostname.includes("ap-southeast-1");
  if (!sandbox && !cloudSimulation)
    throw Error(
      "Synthetic seed requires an explicitly selected simulation database.",
    );
  await db.query("select pg_advisory_xact_lock(88001)");
  if ((await db.query("select 1 from users limit 1")).rowCount) return;
  const users = (
    await db.query<User>(
      `insert into users(username,name,role,password_hash) values('owner','Arya Wijaya','owner',$1),('staff','Rani Utami','staff',$2) returning id,name,username,role`,
      [
        await hash(process.env.WEK_OWNER_PASSWORD!),
        await hash(process.env.WEK_STAFF_PASSWORD!),
      ],
    )
  ).rows;
  const contacts = [];
  for (const [i, name] of names.entries()) {
    const address =
      "Jl. Contoh No. " + (i + 1) + ", " + (i < 8 ? "Surabaya" : "Banjarmasin");
    const phone = "0000-0000-" + String(i + 1).padStart(4, "0");
    const { rows } = await db.query(
      "insert into customers(name,address,phone,notes) values($1,$2,$3,'Data sintetis') returning id,name,phone,address",
      [name, address, phone],
    );
    contacts.push(rows[0]);
  }
  const rates = await tariffs(db);
  let serial = 0;
  const counts = [
    14, 21, 16, 23, 19, 27, 18, 11, 19, 22, 12, 18, 17, 13, 15, 27, 17, 22, 13,
    18, 24, 22, 18, 24, 17, 28, 23, 32, 26, 19,
  ];
  for (let d = 0; d < counts.length; d++)
    for (let j = 0; j < counts[d]; j++) {
      const n = ++serial;
      const sea = (j * 7 + d) % 11 < (d % 4) + 3;
      const paid = n % 4 !== 0 && n % 7 !== 0;
      await createShipment(db, users[n % 2], {
        receipt: (sea ? "L " : "U ") + String(24000 + n).padStart(6, "0"),
        date: shift(today(), d - counts.length + 1),
        sender: contacts[n % 8],
        recipient: contacts[8 + ((n * 3 + d) % 8)],
        tariffId: rates.find((t) => t.method === (sea ? "sea" : "air"))!.id,
        parcels: Array.from({ length: (n % 3) + 1 }, (_, k) => ({
          description: ["Suku cadang", "Tekstil", "Perlengkapan toko", "Buku"][
            n % 4
          ],
          weight: String(sea ? 12 + (n % 29) + k : 1 + (n % 6) + k + 0.2),
          length: sea ? "48" : "25",
          width: sea ? "36" : "20",
          height: sea ? "32" : "15",
        })),
        fees: {
          packing: n % 5 ? 0 : 15000,
          pickup: n % 11 ? 0 : 10000,
          insurance: 0,
          forwarding: n % 8 ? 0 : 25000,
        },
        arrangement: paid ? "paid" : "destination",
        notes: "",
      });
    }
  await audit(db, users[0].id, "seed", "simulation", { count: serial });
  console.log("Synthetic shipments:", serial);
}).finally(() => pool.end());
