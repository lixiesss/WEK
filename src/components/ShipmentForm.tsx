"use client";

import { receiptPrefix } from "@/domain/receipt";
import { ReceiptNumber } from "./ReceiptNumber";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Calculator,
  Copy,
  Plane,
  Plus,
  Save,
  Search,
  Ship,
  Trash2,
} from "lucide-react";
import { price, type Fees, type Parcel } from "@/domain/pricing";
import { rp } from "@/domain/format";
import type {
  Contact,
  Customer,
  Rate,
  ShipmentInput,
  RepeatData,
} from "@/domain/types";
import "./entry.css";

const blankContact: Contact = { name: "", phone: "", address: "" };
const blankParcel: Parcel = {
  description: "",
  weight: "",
  length: "",
  width: "",
  height: "",
};
const noFees: Fees = { packing: 0, pickup: 0, insurance: 0, forwarding: 0 };
const feeFields = [
  ["packing", "Packing"],
  ["pickup", "Pickup"],
  ["insurance", "Asuransi"],
  ["forwarding", "Terusan"],
] as const;
const dimensions = [
  ["weight", "Berat aktual"],
  ["length", "Panjang"],
  ["width", "Lebar"],
  ["height", "Tinggi"],
] as const;
const money = (value?: number) => (value == null ? "-" : rp(value));
const kg = (value?: string | number) =>
  value == null ? "-" : String(value).replace(".", ",") + " kg";

function ContactFields({
  title,
  value,
  onChange,
}: {
  title: string;
  value: Contact;
  onChange: (contact: Contact) => void;
}) {
  const [addresses, setAddresses] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Customer[]>([]);
  const [status, setStatus] = useState("");
  const [index, setIndex] = useState(-1);
  const nameField = useRef<HTMLInputElement>(null);
  const query = open && !value.id ? value.name.trim() : "";
  const list = "contacts-" + title;

  useEffect(() => {
    setIndex(-1);
    setResults([]);
    setStatus("");
    if (!query) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("Mencari pelanggan…");
      try {
        const response = await fetch(
          "/api/customers?q=" + encodeURIComponent(query),
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error();
        const { rows }: { rows: Customer[] } = await response.json();
        if (controller.signal.aborted) return;
        setResults(rows.slice(0, 6));
        setStatus(
          rows.length
            ? ""
            : "Belum terdaftar. Lanjutkan untuk menambahkan pelanggan.",
        );
      } catch {
        if (!controller.signal.aborted)
          setStatus("Pencarian gagal. Ketik ulang untuk mencoba lagi.");
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function choose({ id, name, phone, address, addresses }: Customer) {
    setOpen(false);
    setAddresses([...new Set([address, ...addresses].filter(Boolean))]);
    onChange({ id, name, phone, address });
  }
  const previous = addresses.filter((address) => address !== value.address);
  const show = Boolean(query && results.length);
  const role = title.toLowerCase();
  return (
    <section className="entry-contact">
      <h2>{title}</h2>
      <div className="entry-search">
        <label htmlFor={list + "-name"}>Nama {role}</label>
        <div className="entry-unit">
          {!value.id && <Search size={16} aria-hidden />}
          <input
            id={list + "-name"}
            ref={nameField}
            autoComplete="off"
            required
            maxLength={150}
            pattern=".*\S.*"
            placeholder="Cari atau ketik nama baru"
            readOnly={Boolean(value.id)}
            value={value.name}
            role="combobox"
            aria-autocomplete="list"
            aria-controls={list}
            aria-expanded={show}
            aria-activedescendant={
              show && index >= 0 ? list + index : undefined
            }
            onChange={(e) => {
              setOpen(true);
              onChange({ ...value, name: e.target.value });
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setOpen(true);
                if (results.length)
                  setIndex(
                    e.key === "ArrowDown"
                      ? (index + 1) % results.length
                      : index <= 0
                        ? results.length - 1
                        : index - 1,
                  );
              }
              if (e.key === "Enter" && show) {
                e.preventDefault();
                if (results[index]) choose(results[index]);
              }
            }}
          />
          {value.id && (
            <button
              type="button"
              onClick={() => {
                setAddresses([]);
                onChange(blankContact);
                nameField.current?.focus();
              }}
            >
              Ganti
            </button>
          )}
        </div>
        <div
          role="listbox"
          id={list}
          hidden={!show}
          aria-label={"Pelanggan " + role}
        >
          {results.map((row, i) => (
            <button
              type="button"
              key={row.id}
              role="option"
              id={list + i}
              tabIndex={-1}
              aria-selected={index === i}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => choose(row)}
            >
              <b>{row.name}</b>
              <span>
                {[row.phone, row.address].filter(Boolean).join(" · ")}
              </span>
            </button>
          ))}
        </div>
        <span role="status">{query && status}</span>
      </div>
      <label>
        Telepon {role} (opsional)
        <input
          type="tel"
          value={value.phone}
          maxLength={40}
          placeholder="Nomor telepon"
          onChange={(e) => onChange({ ...value, phone: e.target.value })}
        />
      </label>
      <label>
        Alamat {role} (opsional)
        <textarea
          value={value.address}
          rows={2}
          maxLength={500}
          placeholder="Jalan, nomor, kecamatan, kota"
          onChange={(e) => onChange({ ...value, address: e.target.value })}
        />
      </label>
      {previous.length > 0 && (
        <select
          value=""
          aria-label={"Riwayat alamat " + role}
          onChange={(e) => onChange({ ...value, address: e.target.value })}
        >
          <option value="" disabled>
            Gunakan alamat sebelumnya
          </option>
          {previous.map((address) => (
            <option key={address}>{address}</option>
          ))}
        </select>
      )}
    </section>
  );
}

type Props = {
  tariffs: Rate[];
  suggestions: Record<Rate["method"], string>;
  repeat?: RepeatData;
  today: string;
  staff: string;
  onSave: (data: ShipmentInput) => Promise<void>;
};

export default function ShipmentForm({
  tariffs,
  suggestions,
  today,
  staff,
  onSave,
  repeat,
}: Props) {
  const destinations = [...new Set(tariffs.map((t) => t.destination))];
  const [destination, setDestination] = useState(
    repeat?.destination ?? (destinations.length === 1 ? destinations[0] : ""),
  );
  const [tariffId, setTariffId] = useState(
    tariffs.find(
      (t) =>
        t.destination === repeat?.destination && t.method === repeat.method,
    )?.id ?? "",
  );
  const rates = tariffs.filter((t) => t.destination === destination);
  const tariff =
    rates.length === 1 ? rates[0] : rates.find((t) => t.id === tariffId);
  const [sender, setSender] = useState(repeat?.sender ?? blankContact);
  const [recipient, setRecipient] = useState(repeat?.recipient ?? blankContact);
  const [rows, setRows] = useState([{ key: 0, parcel: blankParcel }]);
  const nextKey = useRef(1);
  const [fees, setFees] = useState(noFees);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const errorBox = useRef<HTMLParagraphElement>(null);

  function add(parcel: Parcel) {
    const key = nextKey.current++;
    setRows([...rows, { key, parcel }]);
    requestAnimationFrame(() =>
      document.getElementById("parcel-" + key)?.focus(),
    );
  }

  const calculation = useMemo(() => {
    if (!tariff)
      return { hint: "Pilih tujuan dan layanan untuk melihat tarif." };
    if (
      rows.some(({ parcel }) => dimensions.some(([key]) => !parcel[key].trim()))
    ) {
      return { hint: "Lengkapi berat dan dimensi setiap koli." };
    }
    try {
      return {
        quote: price(
          tariff,
          rows.map((row) => row.parcel),
          fees,
        ),
      };
    } catch (e) {
      return {
        hint: e instanceof Error ? e.message : "Periksa berat dan biaya.",
      };
    }
  }, [tariff, rows, fees]);
  const { quote, hint } = calculation;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || !tariff) return;
    const data = new FormData(e.currentTarget);
    const read = (name: string) => String(data.get(name) || "").trim();
    setError("");
    try {
      if (!quote) throw new Error(hint);
      setSaving(true);
      await onSave({
        receipt: receiptPrefix(tariff.method) + " " + read("receipt"),
        date: read("date"),
        sender,
        recipient,
        tariffId: tariff.id,
        parcels: rows.map((row) => row.parcel),
        fees,
        notes: read("notes"),
        arrangement: read("arrangement") === "paid" ? "paid" : "destination",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pengiriman gagal disimpan.");
      requestAnimationFrame(() => errorBox.current?.focus());
    } finally {
      setSaving(false);
    }
  }

  if (!tariffs.length)
    return (
      <div className="panel">
        Belum ada tarif aktif. Hubungi pemilik untuk menambahkan tarif.
      </div>
    );

  return (
    <form
      className="entry"
      autoComplete="off"
      onSubmit={submit}
      aria-busy={saving}
      onChange={(e) => {
        if (e.target instanceof HTMLInputElement && e.target.type === "radio")
          e.target.setCustomValidity("");
      }}
      onInput={(e) => {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLSelectElement
        ) {
          e.target.setCustomValidity("");
        }
      }}
      onInvalid={(e) => {
        const field = e.target;
        if (field instanceof HTMLSelectElement)
          field.setCustomValidity("Pilih salah satu opsi.");
        if (field instanceof HTMLInputElement && field.type !== "radio") {
          field.setCustomValidity(field.title || "Lengkapi kolom ini.");
        }
      }}
    >
      <fieldset className="entry-fields" disabled={saving}>
        <section className="panel">
          <h2>Informasi resi</h2>
          {repeat && (
            <p className="repeat-info">
              Kontak dan rute disalin dari pengiriman sebelumnya. Periksa
              kembali alamat dan tarif aktif.
            </p>
          )}
          <div className="entry-pair">
            <label>
              Tanggal transaksi
              <input type="date" name="date" required defaultValue={today} />
            </label>
            <label>
              Tujuan
              <select
                required
                value={destination}
                onChange={(e) => {
                  setDestination(e.target.value);
                  setTariffId("");
                }}
              >
                <option value="" disabled>
                  Pilih tujuan
                </option>
                {destinations.map((place) => (
                  <option key={place}>{place}</option>
                ))}
              </select>
            </label>
            <fieldset className="entry-options">
              <legend>Layanan</legend>
              {(["air", "sea"] as const).map((method) => {
                const rate = rates.find((t) => t.method === method);
                return (
                  <label key={method}>
                    <input
                      type="radio"
                      required
                      name="method"
                      disabled={!rate}
                      checked={tariff?.method === method}
                      onChange={() => rate && setTariffId(rate.id)}
                    />
                    {method === "air" ? (
                      <>
                        <Plane size={17} />
                        Pesawat
                      </>
                    ) : (
                      <>
                        <Ship size={17} />
                        Kapal
                      </>
                    )}
                  </label>
                );
              })}
            </fieldset>
            {tariff && (
              <ReceiptNumber
                key={tariff.method}
                method={tariff.method}
                label="Nomor resi"
                name="receipt"
                initial={suggestions[tariff.method]}
              />
            )}
          </div>
        </section>
        <div className="panel entry-pair">
          <ContactFields title="Pengirim" value={sender} onChange={setSender} />
          <ContactFields
            title="Penerima"
            value={recipient}
            onChange={setRecipient}
          />
        </div>
        <section className="panel">
          <h2>Rincian koli</h2>
          {rows.map(({ key, parcel }, i) => {
            function edit(field: keyof Parcel, value: string) {
              setRows(
                rows.map((row) =>
                  row.key === key
                    ? { key, parcel: { ...parcel, [field]: value } }
                    : row,
                ),
              );
            }
            return (
              <fieldset className="entry-parcel" key={key}>
                <legend>Koli {i + 1}</legend>
                <label>
                  Isi kiriman
                  <input
                    id={"parcel-" + key}
                    maxLength={250}
                    value={parcel.description}
                    placeholder="Deskripsi barang (opsional)"
                    onChange={(e) => edit("description", e.target.value)}
                  />
                </label>
                <div className="entry-measures">
                  {dimensions.map(([field, name]) => (
                    <label key={field}>
                      {name}
                      <span className="entry-unit">
                        <input
                          required
                          inputMode="decimal"
                          value={parcel[field]}
                          placeholder="0"
                          pattern="(?=.*[1-9])([0-9]{1,16}|[0-9]{0,16}[.,][0-9]{1,6})"
                          title="Gunakan angka positif dengan maksimal 6 desimal."
                          onChange={(e) => edit(field, e.target.value)}
                        />
                        <span>{field === "weight" ? "kg" : "cm"}</span>
                      </span>
                    </label>
                  ))}
                </div>
                <div className="entry-parcel-tools">
                  <ParcelWeights tariff={tariff} parcel={parcel} />
                  <button
                    type="button"
                    aria-label={"Salin koli " + (i + 1)}
                    disabled={rows.length >= 200}
                    onClick={() => add(parcel)}
                  >
                    <Copy size={15} />
                    Salin
                  </button>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      className="entry-remove"
                      aria-label={"Hapus koli " + (i + 1)}
                      onClick={() =>
                        setRows(rows.filter((row) => row.key !== key))
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </fieldset>
            );
          })}
          <button
            type="button"
            className="entry-add"
            onClick={() => add(blankParcel)}
            disabled={rows.length >= 200}
          >
            <Plus size={17} />
            Tambah koli
          </button>
        </section>
        <section className="panel">
          <h2>Biaya tambahan</h2>
          <div className="entry-pair">
            {feeFields.map(([field, name]) => (
              <label key={field}>
                {name}
                <span className="entry-unit">
                  <span>Rp</span>
                  <input
                    inputMode="numeric"
                    placeholder="0"
                    pattern="[0-9]{1,12}"
                    title="Gunakan rupiah bulat hingga 12 digit, tanpa pemisah."
                    onChange={(e) =>
                      setFees({
                        ...fees,
                        [field]: e.target.validity.valid
                          ? Number(e.target.value)
                          : NaN,
                      })
                    }
                  />
                </span>
              </label>
            ))}
          </div>
        </section>
        <section className="panel">
          <h2>Pembayaran dan catatan</h2>
          <fieldset className="entry-options">
            <legend>Pembayaran ongkir</legend>
            <label>
              <input type="radio" name="arrangement" value="paid" required />
              Lunas
            </label>
            <label>
              <input
                type="radio"
                name="arrangement"
                value="destination"
                required
              />
              Bayar Tujuan
            </label>
          </fieldset>
          <label>
            Catatan
            <textarea
              name="notes"
              rows={2}
              maxLength={2000}
              placeholder="Informasi tambahan (opsional)"
            />
          </label>
        </section>
      </fieldset>
      <aside className="panel entry-summary">
        <h2>
          <Calculator size={19} />
          Ringkasan biaya
        </h2>
        <dl>
          <div>
            <dt>Jumlah koli</dt>
            <dd>{rows.length}</dd>
          </div>
          <div>
            <dt>Berat aktual</dt>
            <dd>{kg(quote?.actual)}</dd>
          </div>
          <div>
            <dt>Berat tagih</dt>
            <dd>{kg(quote?.chargeable)}</dd>
          </div>
          <div>
            <dt>Tarif per kg</dt>
            <dd>{money(tariff?.rate)}</dd>
          </div>
          <div>
            <dt>Minimum per resi</dt>
            <dd>{money(tariff?.minimum)}</dd>
          </div>
          {tariff && tariff.threshold > 0 && (
            <div>
              <dt>Berat minimum</dt>
              <dd>{kg(tariff.threshold)}</dd>
            </div>
          )}
        </dl>
        <dl>
          <div>
            <dt>Ongkir dasar</dt>
            <dd>{money(quote?.base)}</dd>
          </div>
          <div>
            <dt>Packing, pickup, asuransi</dt>
            <dd>{money(quote && quote.biaya - quote.base)}</dd>
          </div>
          <div>
            <dt>Terusan</dt>
            <dd>
              {money(
                Number.isFinite(fees.forwarding) ? fees.forwarding : undefined,
              )}
            </dd>
          </div>
        </dl>
        <div className="entry-total" aria-live="polite">
          <span>Total biaya</span>
          <strong>{money(quote?.total)}</strong>
          {hint && <span>{hint}</span>}
        </div>
        <span>Petugas · {staff}</span>
        {error && (
          <p role="alert" ref={errorBox} tabIndex={-1}>
            {error}
          </p>
        )}
        <button type="submit" disabled={saving} className="primary">
          <Save size={17} />
          {saving ? "Menyimpan…" : "Simpan pengiriman"}
        </button>
      </aside>
    </form>
  );
}

function ParcelWeights({ tariff, parcel }: { tariff?: Rate; parcel: Parcel }) {
  // Keep completed rows visible while the operator fills the next parcel.
  const item = useMemo(() => {
    if (!tariff || dimensions.some(([key]) => !parcel[key])) return;
    try {
      return price(tariff, [parcel], noFees).items[0];
    } catch {
      return;
    }
  }, [tariff, parcel]);
  return (
    <div>
      <span>
        Volumetrik <b>{kg(item?.volume)}</b>
      </span>
      <span>
        Berat tagih <b>{kg(item?.chargeable)}</b>
      </span>
    </div>
  );
}
