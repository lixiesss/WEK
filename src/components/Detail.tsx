import type { DB } from "@/server/db";
import { detail } from "@/server/queries";
import {
  arrangementName,
  dateLabel,
  num,
  rp,
  timeLabel,
} from "@/domain/format";
import { Printing, Settle } from "./ShipmentClient";
import { Heading, Method, Status } from "./Reports";
import { Problem } from "@/server/db";
import Link from "next/link";
export async function Detail(
  db: DB,
  id: string,
  owner: boolean,
  saved: boolean,
) {
  const data = await detail(db, id);
  if (!data) throw new Problem("Pengiriman tidak ditemukan.", 404);
  const { shipment: s, payments } = data;
  const t = s.tariff;
  return (
    <>
      <Heading title={"Resi " + s.receipt}>
        <Link href="/pengiriman">Semua pengiriman</Link>
        <Link className="btn" href={"/pengiriman/baru?repeat=" + s.id}>
          Gunakan kontak & rute
        </Link>
        <Link className="btn" href="#cetak">
          Cetak resi
        </Link>
      </Heading>
      {saved && (
        <div className="success" role="status">
          Pengiriman tersimpan.
        </div>
      )}
      <section className="panel stack">
        <div className="row">
          <h2>
            {t.destination} · <Method method={t.method} />
          </h2>
          <span>
            {dateLabel(s.date)} · {s.staff}
          </span>
        </div>
        <div className="contacts">
          {[s.sender, s.recipient].map((c, i) => (
            <div key={i}>
              <small>{i ? "Penerima" : "Pengirim"}</small>
              <Link href={"/pengiriman?customer=" + c.id}>{c.name}</Link>
              <div>{c.phone}</div>
              {c.address}
            </div>
          ))}
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Koli</th>
                <th>Isi kiriman</th>
                <th>P × L × T (cm)</th>
                <th>Aktual (kg)</th>
                <th>Volume (kg)</th>
                <th>Tagih (kg)</th>
              </tr>
            </thead>
            <tbody>
              {s.pricing.items.map((r, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td className="wrap">{r.description}</td>
                  <td>{[r.length, r.width, r.height].map(num).join(" × ")}</td>
                  <td>{num(r.weight)}</td>
                  <td>{r.volume.replace(".", ",")}</td>
                  <td>{num(r.chargeable)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <small>
          Tarif {rp(t.rate)}/kg · Minimum {rp(t.minimum)} · Ambang{" "}
          {num(t.threshold)} kg · Berat tagih {num(s.pricing.chargeable)} kg
        </small>
        <div className="recap">
          {Object.entries({
            Ongkir: s.pricing.base,
            Packing: s.fees.packing,
            Pickup: s.fees.pickup,
            Asuransi: s.fees.insurance,
            Terusan: s.fees.forwarding,
            Total: s.pricing.total,
          }).map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{rp(v)}</b>
            </div>
          ))}
        </div>
        {s.notes && <p>{s.notes}</p>}
      </section>
      <section className="panel stack">
        <div className="row">
          <h2>Pembayaran · {arrangementName(s.arrangement)}</h2>
          <Status settled={s.settled} />
        </div>
        {payments.map((p) => (
          <div key={p.at}>
            {timeLabel(p.at)} · {p.settled ? "Lunas" : "Belum lunas"} ·{" "}
            {p.staff}
          </div>
        ))}
        {!s.settled && (
          <div>
            <Settle id={s.id} receipt={s.receipt} />
          </div>
        )}
      </section>
      <div id="cetak">
        <Printing {...data} owner={owner} />
      </div>
    </>
  );
}
