import type { Row, Params } from "@/domain/format";
import { arrangementName, methodName } from "@/domain/format";
import { audit, type DB, Problem } from "./db";
import { exportRows } from "./queries";
import { owner } from "./auth";
import type { User } from "@/domain/types";
const headings = [
  "No. resi",
  "Tanggal",
  "Pengirim",
  "Penerima",
  "Tujuan",
  "Layanan",
  "Koli",
  "Aktual (kg)",
  "Tagih (kg)",
  "Ongkir",
  "Packing",
  "Pickup",
  "Asuransi",
  "Terusan",
  "Nilai transaksi",
  "Pembayaran",
  "Status",
  "Petugas",
];
function values(r: Row) {
  return [
    r.receipt,
    r.date,
    r.sender,
    r.recipient,
    r.destination,
    methodName(r.method),
    r.koli,
    Number(r.actual),
    r.chargeable,
    r.base,
    r.packing,
    r.pickup,
    r.insurance,
    r.forwarding,
    r.total,
    arrangementName(r.arrangement),
    r.settled ? "Lunas" : "Belum lunas",
    r.staff,
  ];
}
export function csvCell(v: string | number) {
  const s = String(v);
  return (
    '"' +
    (/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(s) ? "'" : "") +
    s.replaceAll('"', '""') +
    '"'
  );
}
export async function getExport(db: DB, u: User, p: Params) {
  owner(u);
  const rows = await exportRows(db, p);
  if (rows.length > 25000)
    throw new Problem(
      "Maksimal 25.000 pengiriman per ekspor. Persempit rentang tanggal.",
    );
  await audit(db, u.id, "export", p.format === "xlsx" ? "xlsx" : "csv", {
    count: rows.length,
  });
  return rows.map(values);
}
export async function download(
  rows: ReturnType<typeof values>[],
  excel: boolean,
) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Content-Disposition":
      'attachment; filename="WEK-pengiriman.' + (excel ? "xlsx" : "csv") + '"',
    "Content-Type": excel
      ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      : "text/csv; charset=utf-8",
  };
  if (excel) {
    const write = (await import("write-excel-file/node")).default;
    const data = await write(
      [
        headings.map((value) => ({ value, fontWeight: "bold" as const })),
        ...rows,
      ],
      { columns: headings.map(() => ({ width: 22 })) },
    ).toArrayBuffer();
    return new Response(data, { headers });
  }
  const encoder = new TextEncoder();
  let i = 0;
  return new Response(
    new ReadableStream({
      start(c) {
        c.enqueue(encoder.encode("\uFEFF" + headings.join(",") + "\r\n"));
      },
      pull(c) {
        if (i >= rows.length) return c.close();
        c.enqueue(
          encoder.encode(
            rows
              .slice(i, i + 500)
              .map((r) => r.map(csvCell).join(",") + "\r\n")
              .join(""),
          ),
        );
        i += 500;
      },
    }),
    { headers },
  );
}
