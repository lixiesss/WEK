"use client";

import { receiptPrefix } from "@/domain/receipt";
import { ReceiptNumber } from "./ReceiptNumber";

import { useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { Printer, SlidersHorizontal } from "lucide-react";
import type { Shipment, Profile, PrintEvent } from "@/domain/types";
import { timeLabel } from "@/domain/format";
import {
  configSchema,
  defaultPrintConfig,
  fieldKeys,
  labels,
  layout,
  printValues,
  sheet,
  type PrintConfig,
  type Field,
} from "@/domain/print";
import "./print.css";

type Props = {
  shipment: Shipment;
  profiles: Profile[];
  history: PrintEvent[];
  owner: boolean;
  mutate: (action: string, data: unknown) => Promise<void>;
};

function Overlay({
  config,
  cells,
  focus,
  test,
}: {
  config: PrintConfig;
  cells: ReturnType<typeof layout>;
  focus?: Field;
  test?: boolean;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={sheet.width + "mm"}
      height={sheet.height + "mm"}
      viewBox="0 0 210 110"
      fill="#000"
      fontFamily="Courier New, monospace"
      fontSize={config.pitch * 1.6}
    >
      {cells.map(({ key, area, overflow, rows }) => (
        <g key={key}>
          {(focus || test) && (
            <rect
              {...area}
              fill="none"
              strokeWidth={0.25}
              stroke={
                test
                  ? "#000"
                  : overflow || key === focus
                    ? "#a5242e"
                    : "#cbc8c0"
              }
            />
          )}
          {test ? (
            <text
              x={area.x}
              y={area.y + config.pitch * 1.25}
              textLength={Math.min(
                labels[key].length * config.pitch,
                area.width,
              )}
              lengthAdjust="spacingAndGlyphs"
            >
              {labels[key]}
            </text>
          ) : (
            rows.map(({ row, x, y, length }, index) => (
              <text
                key={index}
                x={x}
                y={y}
                textLength={length}
                lengthAdjust="spacingAndGlyphs"
              >
                {row}
              </text>
            ))
          )}
        </g>
      ))}
    </svg>
  );
}

function Calibration({
  config,
  setConfig,
  focus,
  setFocus,
}: {
  config: PrintConfig;
  setConfig: (value: PrintConfig) => void;
  focus: Field;
  setFocus: (field: Field) => void;
}) {
  const field = config.fields[focus];
  const update = (change: Partial<typeof field>) =>
    setConfig({
      ...config,
      fields: { ...config.fields, [focus]: { ...field, ...change } },
    });
  function number(
    label: string,
    value: number,
    change: (n: number) => void,
    step = 0.1,
  ) {
    return (
      <label>
        {label}
        <input
          type="number"
          step={step}
          required
          value={Number.isFinite(value) ? value : ""}
          onChange={(e) => change(e.target.valueAsNumber)}
        />
      </label>
    );
  }
  return (
    <>
      <div className="wek-print-grid">
        {number("Geser X (mm)", config.offsetX, (offsetX) =>
          setConfig({ ...config, offsetX }),
        )}
        {number("Geser Y (mm)", config.offsetY, (offsetY) =>
          setConfig({ ...config, offsetY }),
        )}
        {number("Lebar huruf (mm)", config.pitch, (pitch) =>
          setConfig({ ...config, pitch }),
        )}
        {number("Tinggi baris (mm)", config.lineHeight, (lineHeight) =>
          setConfig({ ...config, lineHeight }),
        )}
      </div>
      <label>
        Posisi kolom dari kiri atas
        <select
          value={focus}
          onChange={(e) => setFocus(e.target.value as Field)}
        >
          {fieldKeys.map((key) => (
            <option key={key} value={key}>
              {labels[key]}
              {config.fields[key].visible ? "" : " (nonaktif)"}
            </option>
          ))}
        </select>
      </label>
      <div className="wek-print-grid">
        {number("X (mm)", field.x, (x) => update({ x }))}
        {number("Y (mm)", field.y, (y) => update({ y }))}
        {number("Lebar (mm)", field.width, (width) => update({ width }))}
        {number("Jumlah baris", field.lines, (lines) => update({ lines }), 1)}
      </div>
      {!["biaya", "forwarding", "total"].includes(focus) && (
        <label className="wek-print-check">
          <input
            type="checkbox"
            checked={field.visible}
            onChange={(e) => update({ visible: e.target.checked })}
          />
          Cetak kolom {labels[focus].toLowerCase()}
        </label>
      )}
    </>
  );
}

export default function PrintPanel({
  shipment,
  profiles,
  history,
  owner,
  mutate,
}: Props) {
  const [selected, setSelected] = useState(
    profiles.length === 1 ? profiles[0].name : "",
  );
  const profile = profiles.find((p) => p.name === selected);
  const [draft, setDraft] = useState<PrintConfig | null>(null);
  const [name, setName] = useState("");
  const [focus, setFocus] = useState<Field>("destination");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [page, setPage] = useState<ReactNode>(null);
  const [reason, setReason] = useState("");
  const [replacementKey, setReplacementKey] = useState(0);
  const { id, receipt } = shipment;
  const reprint = history.some(
    (event) => event.kind === "print" && event.receipt === receipt,
  );
  const parsed = configSchema.safeParse(
    draft ?? profile?.config ?? defaultPrintConfig,
  );
  const config = parsed.data ?? defaultPrintConfig;
  const cells = layout(config, printValues(shipment));
  const overflow = cells
    .filter((cell) => cell.overflow)
    .map((cell) => labels[cell.key]);
  const issue = parsed.error?.issues[0];
  const issueText =
    issue?.code === "custom"
      ? issue.message
      : "Periksa ukuran dan posisi kolom.";

  async function perform(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Permintaan gagal. Silakan coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  function print(test: boolean) {
    // Only the authorized dialog receives a print surface. Ctrl+P has no overlay to reuse.
    flushSync(() =>
      setPage(<Overlay config={config} cells={cells} test={test} />),
    );
    try {
      if (!document.querySelector("body > .wek-print-page > svg"))
        throw new Error(
          "Pratinjau ditutup. Buka kembali transaksi sebelum mencetak.",
        );
      window.print();
    } finally {
      setPage(null);
    }
  }

  return (
    <section className="panel wek-print">
      <div className="wek-print-bar">
        <h2>Cetak resi</h2>
        <span>210 × 110 mm</span>
      </div>
      <div className="wek-print-bar">
        <label>
          Profil printer
          <select
            disabled={busy || !!draft}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">
              {profiles.length ? "Pilih profil" : "Belum ada profil"}
            </option>
            {profiles.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {owner && !draft && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setName(selected);
              setDraft(config);
              setError("");
              setMessage("");
            }}
          >
            <SlidersHorizontal size={16} />
            Kalibrasi
          </button>
        )}
      </div>
      {!profile && (
        <p>
          Posisi awal hanya contoh.{" "}
          {owner
            ? "Uji pada kertas kosong, lalu cocokkan dengan blangko asli sebelum menyimpan profil."
            : "Pilih profil yang sudah dikalibrasi oleh pemilik."}
        </p>
      )}
      <div
        className="wek-print-preview"
        aria-label="Pratinjau data cetak"
        role="img"
      >
        {parsed.success ? (
          <Overlay
            config={config}
            cells={cells}
            focus={draft ? focus : undefined}
          />
        ) : (
          <p role="alert">{issueText}</p>
        )}
      </div>
      {parsed.success && overflow.length > 0 && (
        <p role="alert">
          Ruang tidak cukup untuk kolom {overflow.join(", ")}. Sesuaikan
          kalibrasi sebelum mencetak.
        </p>
      )}
      <p>
        Gunakan kertas mendatar, skala 100%, tanpa margin dan tanpa kepala atau
        kaki halaman. Pastikan nomor pada blangko <strong>{receipt}</strong>.
      </p>
      {draft && owner ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!parsed.success || !name.trim()) return;
            void perform(async () => {
              await mutate("profile", { name: name.trim(), config });
              setSelected(name.trim());
              setDraft(null);
              setMessage("Profil printer tersimpan.");
            });
          }}
        >
          <Calibration
            config={draft}
            setConfig={setDraft}
            focus={focus}
            setFocus={setFocus}
          />
          <label>
            Nama profil printer
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={80}
              placeholder="Nama printer dan lokasi"
            />
          </label>
          {profiles.some(
            (p) => p.name.toLowerCase() === name.trim().toLowerCase(),
          ) && (
            <p>
              Profil ini akan menggunakan pengaturan baru untuk cetakan
              berikutnya.
            </p>
          )}
          <div className="wek-print-bar">
            <button
              type="button"
              disabled={busy || !parsed.success}
              onClick={() => print(true)}
            >
              Uji di kertas kosong
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setDraft(null);
                setError("");
              }}
            >
              Batal
            </button>
            <button
              className="primary"
              disabled={busy || !name.trim() || !parsed.success}
            >
              Simpan profil
            </button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (
              !profile ||
              overflow.length ||
              !parsed.success ||
              (reprint && !reason.trim())
            )
              return;
            void perform(async () => {
              await mutate("print", {
                id,
                receipt,
                profile: profile.id,
                reason: reason.trim(),
              });
              setReason("");
              print(false);
              setMessage(
                "Permintaan dicatat. Periksa hasil cetak fisik sebelum melanjutkan.",
              );
            });
          }}
        >
          {reprint && (
            <label>
              Alasan cetak ulang
              <input
                required
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          )}
          <button
            className="primary"
            disabled={
              busy ||
              !profile ||
              !!overflow.length ||
              !parsed.success ||
              (reprint && !reason.trim())
            }
          >
            <Printer size={16} />
            {busy ? "Memproses…" : reprint ? "Cetak ulang" : "Cetak resi"}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {owner && !draft && (
        <details>
          <summary>Ganti blangko rusak atau salah cetak</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = new FormData(form);
              void perform(async () => {
                await mutate("replace", {
                  id,
                  receipt,
                  newReceipt:
                    receiptPrefix(shipment.tariff.method) +
                    " " +
                    String(data.get("newReceipt")).trim(),
                  reason: String(data.get("reason")).trim(),
                });
                form.reset();
                setReplacementKey((key) => key + 1);
                form.closest("details")?.removeAttribute("open");
                setReason("");
                setMessage("Nomor resi diganti pada transaksi yang sama.");
              });
            }}
          >
            <ReceiptNumber
              key={replacementKey}
              method={shipment.tariff.method}
              label="Nomor pada blangko baru"
              name="newReceipt"
            />
            <label>
              Alasan penggantian
              <input name="reason" required maxLength={500} pattern=".*\S.*" />
            </label>
            <label className="wek-print-check">
              <input required type="checkbox" />
              Blangko {receipt} tidak akan digunakan lagi.
            </label>
            <button disabled={busy}>Ganti nomor resi</button>
          </form>
        </details>
      )}
      <details>
        <summary>Riwayat cetak dan penggantian ({history.length})</summary>
        <p>Permintaan cetak tetap dicatat meski dialog printer dibatalkan.</p>
        {history.map((event, i) => (
          <div className="wek-print-event" key={i}>
            <strong>
              {event.kind === "print"
                ? "Permintaan cetak"
                : "Penggantian blangko"}{" "}
              · {event.receipt}
            </strong>
            <span>
              {timeLabel(event.at)} · {event.staff}{" "}
              {event.profile && "· " + event.profile}
            </span>
            {event.reason && <span>{event.reason}</span>}
          </div>
        ))}
      </details>
      {page &&
        createPortal(
          <div className="wek-print-page">{page}</div>,
          document.body,
        )}
    </section>
  );
}
