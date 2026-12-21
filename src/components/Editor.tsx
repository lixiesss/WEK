"use client";
import { useRef, useState } from "react";
import { Pencil, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { post } from "./Chrome";
import type { User, Customer, Rate } from "@/domain/types";
type Account = User & { active: boolean };
type Props =
  | { kind: "customer"; item?: Customer }
  | { kind: "tariff"; item?: Rate }
  | { kind: "user"; item?: Account; passwordMinLength: number };
export function Editor(props: Props) {
  const { kind, item } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(false);
  const router = useRouter();
  const title =
    (item ? "Ubah " : "Tambah ") +
    { customer: "pelanggan", tariff: "tarif", user: "pengguna" }[kind];
  return (
    <>
      <button
        className={item ? "edit" : "primary"}
        onClick={() => {
          setError("");
          dialog.current?.showModal();
        }}
      >
        {item ? (
          <>
            <Pencil />
            Ubah
          </>
        ) : (
          <>
            <Plus />
            {title}
          </>
        )}
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        onClose={() => {
          dialog.current?.querySelector("form")?.reset();
        }}
      >
        <form
          key={item?.id}
          className="editor"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const values = Object.fromEntries(new FormData(form)) as Record<
              string,
              string
            >;
            const data =
              kind === "tariff"
                ? {
                    ...values,
                    rate: +values.rate,
                    minimum: +values.minimum,
                    threshold: +values.threshold,
                    previous: item?.id,
                  }
                : kind === "user" && item
                  ? {
                      id: item.id,
                      role: values.role,
                      active: values.active === "yes",
                      password: values.password || undefined,
                    }
                  : { ...values, id: item?.id };
            setBusy(true);
            setError("");
            try {
              await post(kind === "user" && item ? "access" : kind, data);
              dialog.current?.close();
              form.reset();
              router.refresh();
              setSaved(true);
              setTimeout(() => setSaved(false), 2500);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="row">
            <h2>{title}</h2>
            <button
              type="button"
              aria-label="Tutup"
              className="quiet"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          {kind === "customer" ? (
            <>
              <label>
                Nama
                <input
                  name="name"
                  defaultValue={item?.name}
                  required
                  maxLength={150}
                />
              </label>
              <label>
                Telepon
                <input name="phone" defaultValue={item?.phone} maxLength={40} />
              </label>
              <label>
                Alamat
                <textarea
                  name="address"
                  defaultValue={item?.address}
                  maxLength={500}
                />
              </label>
              <label>
                Catatan
                <textarea
                  name="notes"
                  defaultValue={item?.notes}
                  maxLength={2000}
                />
              </label>
              {item && (
                <small>Perubahan kontak berlaku untuk transaksi baru.</small>
              )}
            </>
          ) : kind === "tariff" ? (
            <>
              <label>
                Tujuan
                <input
                  name="destination"
                  required
                  maxLength={120}
                  readOnly={!!item}
                  defaultValue={item?.destination}
                />
              </label>
              <label>
                Layanan
                <select name="method" defaultValue={item?.method}>
                  {(!item || item.method === "air") && (
                    <option value="air">Pesawat</option>
                  )}
                  {(!item || item.method === "sea") && (
                    <option value="sea">Kapal</option>
                  )}
                </select>
              </label>
              <label>
                Tarif per kg (Rp)
                <input
                  type="number"
                  required
                  name="rate"
                  min="1"
                  max="999999999999"
                  defaultValue={item?.rate}
                />
              </label>
              <label>
                Biaya minimum per resi (Rp)
                <input
                  type="number"
                  required
                  name="minimum"
                  min="0"
                  max="999999999999"
                  defaultValue={item?.minimum}
                />
              </label>
              <label>
                Ambang berat per resi (kg)
                <input
                  type="number"
                  required
                  name="threshold"
                  min="0"
                  max="1000000"
                  defaultValue={item?.threshold}
                />
              </label>
              <small>
                Gunakan 0 bila tanpa ambang. Tarif baru berlaku saat pengiriman
                berikutnya disimpan.
              </small>
            </>
          ) : (
            <>
              {item ? (
                <label>
                  Status
                  <select
                    name="active"
                    defaultValue={item.active ? "yes" : "no"}
                  >
                    <option value="yes">Aktif</option>
                    <option value="no">Nonaktif</option>
                  </select>
                </label>
              ) : (
                <>
                  <label>
                    Nama lengkap
                    <input name="name" required maxLength={100} />
                  </label>
                  <label>
                    Nama pengguna
                    <input
                      name="username"
                      required
                      pattern="[A-Za-z0-9_.\-]{3,50}"
                      autoComplete="off"
                    />
                  </label>
                </>
              )}
              <label>
                Peran
                <select name="role" defaultValue={item?.role || "staff"}>
                  <option value="staff">Staf</option>
                  <option value="owner">Pemilik</option>
                </select>
              </label>
              <label>
                Kata sandi baru
                <input
                  type="password"
                  name="password"
                  required={!item}
                  autoComplete="new-password"
                  placeholder={
                    item
                      ? "Kosongkan jika tetap"
                      : props.passwordMinLength > 1
                        ? "Minimal " + props.passwordMinLength + " karakter"
                        : undefined
                  }
                  minLength={props.passwordMinLength}
                  maxLength={128}
                />
              </label>
              {item && <small>Sesi aktif pengguna akan berakhir.</small>}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Menyimpan…" : "Simpan"}
          </button>
        </form>
      </dialog>
      {saved && (
        <span className="toast" role="status">
          Perubahan tersimpan.
        </span>
      )}
    </>
  );
}
