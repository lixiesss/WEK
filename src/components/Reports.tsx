import Form from "next/form";
import Link from "next/link";
import {
  Plus,
  Plane,
  Ship,
  ArrowRight,
  Package,
  Wallet,
  Clock3,
  CircleCheck,
  ChevronRight,
  Download,
  Search,
  Inbox,
  FileSpreadsheet,
  ArrowUpRight,
} from "lucide-react";
import {
  type Params,
  type Row,
  type Totals,
  methodName,
  num,
  rp,
  dateLabel,
  arrangementName,
  shift,
} from "@/domain/format";
import { type DB } from "@/server/db";
import {
  dashboard,
  records,
  shipmentList,
  pageOf,
  pageSize,
} from "@/server/queries";
import { Period } from "./Chrome";
export function Heading({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="heading">
      <h1>{title}</h1>
      <div className="actions">{children}</div>
    </div>
  );
}
export function NewButton() {
  return (
    <Link className="btn primary" href="/pengiriman/baru">
      <Plus />
      Pengiriman baru
    </Link>
  );
}
export function Status({ settled }: { settled: boolean }) {
  return (
    <span className={"badge " + (settled ? "paid" : "due")}>
      {settled ? "Lunas" : "Belum lunas"}
    </span>
  );
}
export function Method({ method }: { method: string }) {
  return (
    <span className="inline method">
      {method === "air" ? <Plane /> : <Ship />}
      {methodName(method)}
    </span>
  );
}
export function Empty() {
  return (
    <div className="empty">
      <Inbox />
      Belum ada data untuk ditampilkan.
    </div>
  );
}
export function Pagination({ count, p }: { count: number; p: Params }) {
  const page = pageOf(p),
    pages = Math.ceil(count / pageSize);
  const url = (n: number) =>
    "?" + new URLSearchParams({ ...p, page: String(n) });
  return (
    <footer className="pages">
      <small>{num(count)} data</small>
      {(pages > 1 || page > 1) && (
        <div className="actions">
          {page > 1 && <Link href={url(page - 1)}>Sebelumnya</Link>}
          <span>
            {page} / {pages}
          </span>
          {page < pages && <Link href={url(page + 1)}>Berikutnya</Link>}
        </div>
      )}
    </footer>
  );
}
function List({ rows, full = false }: { rows: Row[]; full?: boolean }) {
  if (!rows.length) return <Empty />;
  return (
    <div className="scroll">
      <table className="shipments">
        <thead>
          <tr>
            {[
              "No. resi",
              "Tanggal",
              "Pengirim",
              "Penerima",
              "Tujuan",
              "Layanan",
              ...(full ? ["Koli", "Pembayaran"] : []),
              "Total",
              "Status",
              "",
            ].map((x) => (
              <th className={x === "Total" ? "right" : ""} key={x}>
                {x}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <Link href={"/pengiriman/" + r.id}>{r.receipt}</Link>
              </td>
              <td>{dateLabel(r.date)}</td>
              <td>{r.sender}</td>
              <td>{r.recipient}</td>
              <td>{r.destination}</td>
              <td>
                <Method method={r.method} />
              </td>
              {full && (
                <>
                  <td>{r.koli}</td>
                  <td>{arrangementName(r.arrangement)}</td>
                </>
              )}
              <td className="right">
                <b>{rp(r.total)}</b>
              </td>
              <td>
                <Status settled={r.settled} />
              </td>
              <td>
                <Link
                  className="arrow"
                  aria-label={"Buka " + r.receipt}
                  href={"/pengiriman/" + r.id}
                >
                  <ChevronRight />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Metrics({ t, query }: { t: Totals; query: string }) {
  const items = [
    ["Total pengiriman", Package, num(t.count), num(t.koli) + " koli", ""],
    [
      "Nilai transaksi",
      Wallet,
      rp(t.value),
      num(t.chargeable) + " kg berat tagih",
      "",
    ],
    [
      "Sudah lunas",
      CircleCheck,
      rp(t.settled),
      num(t.paid) + " pengiriman",
      "&status=settled",
    ],
    [
      "Belum lunas",
      Clock3,
      rp(t.outstanding),
      num(t.count - t.paid) + " pengiriman",
      "&status=due",
    ],
  ] as const;
  return (
    <section className="metrics">
      {items.map(([title, Icon, value, caption, filter], i) => (
        <Link
          href={"/pengiriman?" + query + filter}
          key={title}
          className={"panel metric m" + i}
        >
          <div>
            <span>
              <Icon />
            </span>
            {title}
          </div>
          <strong>{value}</strong>
          <small>
            {caption}
            <ArrowUpRight />
          </small>
        </Link>
      ))}
    </section>
  );
}
export async function Dashboard({
  db,
  today,
  p,
}: {
  db: DB;
  today: string;
  p: Params;
}) {
  const length = [7, 14, 30].includes(+p.days) ? +p.days : 7;
  const range = { from: shift(today, 1 - length), to: today };
  const { rows, totals: t, days, locations } = await dashboard(db, range);
  const query = new URLSearchParams(range).toString();
  const points = Array.from({ length }, (_, i) => {
    const date = shift(range.from, i);
    return days.find((x) => x.date === date) ?? { date, air: 0, sea: 0 };
  });
  const highest = Math.max(...points.flatMap((d) => [d.air, d.sea]));
  const tick = highest <= 4 ? 1 : Math.ceil(highest / 20) * 5;
  const pct = (n: number) => (t.count ? Math.round((100 * n) / t.count) : 0);
  const gap = length === 7 ? 1 : length === 14 ? 2 : 5;
  return (
    <>
      <Heading title="Dasbor">
        <Period days={length} />
        <NewButton />
      </Heading>
      <Metrics t={t} query={query} />
      <div className="charts">
        <section className="panel">
          <div className="row">
            <h2>Tren pengiriman</h2>
            <div className="legend">
              <span>Pesawat</span>
              <span>Kapal</span>
            </div>
          </div>
          {t.count ? (
            <div
              className="plot"
              role="group"
              aria-label="Jumlah pengiriman per hari"
            >
              {[4, 3, 2, 1, 0].map((n) => (
                <div className="axis" key={n}>
                  <span>{num(n * tick)}</span>
                </div>
              ))}
              <div className="bars">
                {points.map((day, i) => (
                  <div
                    className="group"
                    key={day.date}
                    tabIndex={0}
                    aria-label={
                      dateLabel(day.date) +
                      ", " +
                      day.air +
                      " pesawat, " +
                      day.sea +
                      " kapal"
                    }
                  >
                    <div
                      className="bar air"
                      style={{ height: (day.air * 25) / tick + "%" }}
                    />
                    <div
                      className="bar sea"
                      style={{ height: (day.sea * 25) / tick + "%" }}
                    />
                    <div className="tip">
                      {dateLabel(day.date, "day")} · Pesawat {day.air} · Kapal{" "}
                      {day.sea}
                    </div>
                    {i % gap === 0 && <span>{dateLabel(day.date, "day")}</span>}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <Empty />
          )}
        </section>
        <section className="panel service">
          <h2>Komposisi layanan</h2>
          {t.count ? (
            <>
              <div className="ring">
                <svg viewBox="0 0 120 120" aria-hidden>
                  <circle
                    cx="60"
                    cy="60"
                    r="51"
                    stroke="var(--gold)"
                    strokeWidth="13"
                    fill="none"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="51"
                    stroke="var(--chart)"
                    strokeWidth="13"
                    pathLength="100"
                    strokeDasharray={(t.air * 100) / t.count + " 100"}
                    transform="rotate(-90 60 60)"
                    fill="none"
                  />
                </svg>
                <div>
                  <strong>{num(t.count)}</strong>
                  <small>Pengiriman</small>
                </div>
              </div>
              <div className="mix">
                {(["air", "sea"] as const).map((m) => (
                  <Link key={m} href={"/pengiriman?" + query + "&method=" + m}>
                    <span className={"dot " + m} />
                    <Method method={m} />
                    <b>{num(t[m])}</b>
                    <small>
                      {m === "air" ? pct(t.air) : 100 - pct(t.air)}%
                    </small>
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <Empty />
          )}
        </section>
      </div>
      <section className="panel list">
        <div className="row">
          <h2>Pengiriman terbaru</h2>
          <Link className="inline" href={"/pengiriman?" + query}>
            Lihat semua <ArrowRight />
          </Link>
        </div>
        <List rows={rows} />
      </section>
      <section className="panel destinations">
        <div>
          <h2>Pengiriman per tujuan</h2>
          <small>
            {num(t.actual)} kg aktual · {num(t.chargeable)} kg tagih
          </small>
        </div>
        <div>
          {locations.map((l) => (
            <Link
              key={l.destination}
              href={
                "/pengiriman?" +
                query +
                "&destination=" +
                encodeURIComponent(l.destination)
              }
            >
              {l.destination}
              <b>{num(l.count)}</b>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
function Summary({ t }: { t: Totals }) {
  return (
    <section className="panel">
      <h2>Rekap transaksi</h2>
      <div className="recap">
        {Object.entries({
          Pengiriman: num(t.count),
          "Total koli": num(t.koli),
          "Berat aktual": num(t.actual) + " kg",
          "Berat tagih": num(t.chargeable) + " kg",
          Ongkir: rp(t.base),
          Packing: rp(t.packing),
          Pickup: rp(t.pickup),
          Asuransi: rp(t.insurance),
          Terusan: rp(t.forwarding),
          "Sudah lunas": rp(t.settled),
          "Belum lunas": rp(t.outstanding),
          "Nilai transaksi": rp(t.value),
        }).map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
    </section>
  );
}
export async function Records({
  db,
  p,
  report,
}: {
  db: DB;
  p: Params;
  report: boolean;
}) {
  const summary = report ? await records(db, p) : null;
  const { rows, count } = summary
    ? { rows: summary.rows, count: summary.totals.count }
    : await shipmentList(db, p);
  const places = (
    await db.query(
      "select distinct destination from tariffs order by destination",
    )
  ).rows;
  const customer = p.customer
    ? (await db.query("select name from customers where id=$1", [p.customer]))
        .rows[0]?.name
    : null;
  const url = report ? "/laporan" : "/pengiriman";
  const query = new URLSearchParams(p);
  const controls = [
    ["method", "Layanan", { air: "Pesawat", sea: "Kapal" }],
    [
      "arrangement",
      "Pembayaran",
      { paid: "Lunas", destination: "Bayar Tujuan" },
    ],
    ["status", "Status", { settled: "Lunas", due: "Belum lunas" }],
  ] as const;
  return (
    <>
      <Heading title={report ? "Laporan" : "Pengiriman"}>
        {report ? (
          count <= 25000 ? (
            <>
              <a className="btn" href={"/api/export?" + query + "&format=csv"}>
                <Download />
                CSV
              </a>
              <a
                className="btn primary"
                href={"/api/export?" + query + "&format=xlsx"}
              >
                <FileSpreadsheet />
                Ekspor Excel
              </a>
            </>
          ) : (
            <small>
              Persempit filter ke maksimal 25.000 pengiriman untuk ekspor.
            </small>
          )
        ) : (
          <NewButton />
        )}
      </Heading>
      <Form className="panel filters" key={query.toString()} action={url}>
        {p.customer && (
          <>
            <input type="hidden" name="customer" value={p.customer} />
            <b>Pelanggan · {customer || "Tidak ditemukan"}</b>
          </>
        )}
        <label>
          Resi atau nama
          <input
            name="q"
            placeholder="Cari resi, pengirim, penerima"
            defaultValue={p.q}
          />
        </label>
        <label>
          Dari tanggal
          <input type="date" name="from" defaultValue={p.from} />
        </label>
        <label>
          Sampai tanggal
          <input type="date" name="to" defaultValue={p.to} />
        </label>
        <label>
          Tujuan
          <select name="destination" defaultValue={p.destination}>
            <option value="">Semua tujuan</option>
            {places.map((x) => (
              <option key={x.destination}>{x.destination}</option>
            ))}
          </select>
        </label>
        {controls.map(([key, title, values]) => (
          <label key={key}>
            {title}
            <select name={key} defaultValue={p[key]}>
              <option value="">Semua</option>
              {Object.entries(values).map(([v, name]) => (
                <option key={v} value={v}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ))}
        <div className="actions">
          <button className="primary">
            <Search />
            Terapkan
          </button>
          <Link href={url}>Reset</Link>
        </div>
      </Form>
      {summary && <Summary t={summary.totals} />}
      <section className="panel list">
        <div className="row">
          <h2>{report ? "Rincian transaksi" : "Daftar pengiriman"}</h2>
          <small>{num(count)} pengiriman</small>
        </div>
        <List rows={rows} full />
        <Pagination p={p} count={count} />
      </section>
    </>
  );
}
