import { passwordMinLength } from "@/server/auth";
import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import { type DB } from "@/server/db";
import { customers, tariffs, pageOf } from "@/server/queries";
import { type Params, num, rp, timeLabel } from "@/domain/format";
import type { User } from "@/domain/types";
import { Editor } from "./Editor";
import { Heading, Method, Pagination, Empty } from "./Reports";
export async function Customers(db: DB, p: Params, owner: boolean) {
  const { rows, count } = await customers(db, p);
  return (
    <>
      <Heading title="Pelanggan">
        <Editor kind="customer" />
      </Heading>
      <section className="panel list">
        <Form className="row" action="/pelanggan">
          <input
            aria-label="Nama atau telepon"
            name="q"
            placeholder="Cari nama atau telepon"
            defaultValue={p.q}
          />
          <button>
            <Search />
            Cari
          </button>
        </Form>
        {!rows.length ? (
          <Empty />
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Pelanggan</th>
                  <th>Alamat</th>
                  <th>Pengiriman</th>
                  <th>Nilai transaksi</th>
                  <th>Riwayat</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <b>{c.name}</b>
                      <small>{c.phone}</small>
                    </td>
                    <td className="wrap">
                      {c.address}
                      <small>{c.notes}</small>
                    </td>
                    <td>{num(c.count)}</td>
                    <td>{rp(c.value)}</td>
                    <td>
                      <Link href={"/pengiriman?customer=" + c.id}>
                        Pengiriman
                      </Link>
                      {owner && (
                        <>
                          {" "}
                          ·{" "}
                          <Link href={"/laporan?customer=" + c.id}>Rekap</Link>
                        </>
                      )}
                    </td>
                    <td>
                      <Editor kind="customer" item={c} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination p={p} count={count} />
      </section>
    </>
  );
}
export async function Rates(db: DB) {
  const rates = await tariffs(db);
  return (
    <>
      <Heading title="Tujuan & tarif">
        <Editor kind="tariff" />
      </Heading>
      <section className="panel list">
        <div className="row">
          <h2>Tarif aktif</h2>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Tujuan</th>
                <th>Layanan</th>
                <th>Tarif / kg</th>
                <th>Min. resi</th>
                <th>Ambang resi</th>
                <th>Pembagi volume</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rates.map((t) => (
                <tr key={t.destination + "-" + t.method}>
                  <td>
                    <b>{t.destination}</b>
                  </td>
                  <td>
                    <Method method={t.method} />
                  </td>
                  <td>{rp(t.rate)}</td>
                  <td>{rp(t.minimum)}</td>
                  <td>{num(t.threshold)} kg</td>
                  <td>{num(t.divisor)}</td>
                  <td>
                    <Editor kind="tariff" item={t} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
export async function Accounts(db: DB, user: User) {
  const { rows } = await db.query<User & { active: boolean }>(
    "select id,name,username,role,active from users order by name",
  );
  return (
    <>
      <Heading title="Pengguna">
        <Editor kind="user" passwordMinLength={passwordMinLength} />
      </Heading>
      <section className="panel list">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Nama pengguna</th>
                <th>Peran</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.username}</td>
                  <td>{u.role === "owner" ? "Pemilik" : "Staf"}</td>
                  <td>{u.active ? "Aktif" : "Nonaktif"}</td>
                  <td>
                    {u.id === user.id ? (
                      "Akun Anda"
                    ) : (
                      <Editor
                        kind="user"
                        passwordMinLength={passwordMinLength}
                        item={u}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
const verbs: Record<string, string> = {
  login: "Masuk",
  login_failed: "Gagal masuk",
  shipment: "Pengiriman baru",
  customer: "Tambah pelanggan",
  update_customer: "Ubah pelanggan",
  user: "Tambah pengguna",
  access: "Ubah akses",
  settle: "Pelunasan",
  print: "Permintaan cetak",
  replace: "Ganti resi",
  profile: "Profil printer",
  tariff: "Tarif baru",
  export: "Ekspor",
  seed: "Data simulasi",
};
export async function Audit(db: DB, p: Params) {
  const { rows } = await db.query(
    `select a.id,a.at::text at,u.name,a.action,a.subject,a.details from audit a left join users u on u.id=a.staff_id order by a.id desc limit 20 offset ${(pageOf(p) - 1) * 20}`,
  );
  const count = (await db.query("select count(*)::int n from audit")).rows[0].n;
  return (
    <>
      <Heading title="Log aktivitas" />
      <section className="panel list">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Pengguna</th>
                <th>Aktivitas</th>
                <th>Referensi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>{timeLabel(a.at)}</td>
                  <td>{a.name || "Sistem"}</td>
                  <td>{verbs[a.action] || a.action}</td>
                  <td className="wrap">
                    {["shipment", "replace", "settle", "print"].includes(
                      a.action,
                    ) ? (
                      <Link href={"/pengiriman/" + a.subject}>
                        {a.details.receipt}
                      </Link>
                    ) : (
                      a.subject
                    )}
                    {Object.keys(a.details).length > 0 && (
                      <details>
                        <summary>Rincian</summary>
                        <code>{JSON.stringify(a.details)}</code>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination p={p} count={count} />
      </section>
    </>
  );
}
