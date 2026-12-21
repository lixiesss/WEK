"use client";
import { useRef, useState, useEffect, type ReactNode } from "react";
import Link from "next/link";
import Form from "next/form";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Users,
  ChartNoAxesCombined,
  MapPinned,
  UserRoundCog,
  ScrollText,
  Search,
  Menu,
  LogOut,
  PanelLeft,
  CalendarDays,
  Eye,
  EyeOff,
  ArrowRight,
  X,
  ChevronDown,
  FlaskConical,
} from "lucide-react";
import { dateLabel } from "@/domain/format";
import type { User } from "@/domain/types";
export async function post(action: string, data: unknown) {
  const res = await fetch("/api/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await res.json();
  if (!res.ok) throw Error(body.error || "Permintaan gagal.");
  return body;
}
function Logo() {
  return (
    <div className="logo" aria-label="WEK, Wijaya Ekspress Kencana">
      <svg viewBox="0 0 153 42" aria-hidden="true">
        <g fill="#e6ad2e">
          <path d="M2 5h28l2 7H6zM9 16h24l2 7H14zM17 27h19l2 7H22z" />
        </g>
        <g fill="currentColor" transform="skewX(-12)">
          <path d="M37 5h11l3 18 8-18h10l3 18 8-18h11L75 37H63l-2-16-7 16H42zM94 5h28l-2 8h-17v4h15l-2 7h-13v5h17l-2 8H92zM125 5h10l-1 12 12-12h13l-17 16 13 16h-14l-8-12-1 12h-10z" />
        </g>
      </svg>
      <span>Wijaya Ekspress Kencana</span>
    </div>
  );
}
export function Login({ demo }: { demo: boolean }) {
  const [error, setError] = useState(""),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <main className="login">
      <section className="port">
        <Logo />
        <div className="port-art" aria-hidden="true">
          <svg viewBox="0 0 760 480" fill="none">
            <defs>
              <pattern
                id="container"
                width="98"
                height="39"
                patternUnits="userSpaceOnUse"
              >
                <rect
                  width="94"
                  height="35"
                  x="2"
                  y="2"
                  stroke="currentColor"
                  strokeWidth="2"
                  rx="1"
                />
                {Array.from({ length: 13 }, (_, i) => (
                  <path
                    key={i}
                    stroke="currentColor"
                    d={`M${8 + 7 * i} 6v27`}
                  />
                ))}
              </pattern>
            </defs>
            <circle cx="507" cy="204" r="145" fill="#e4aa32" />
            <g stroke="currentColor" strokeWidth="2">
              <path d="M0 250Q152 6 435 73" strokeDasharray="8 9" />
              <path
                fill="currentColor"
                d="M427 71l16-3-9-18 7 1 20 17q43 3 32 11l-34 1-22 14h-8l14-16-16-2-6-8z"
                transform="rotate(12 455 75)"
              />
              <path d="M20 357V107h345v8H30v242m0-250 108-70v70l-9-64v64m9-70 211 70M55 115v242m-26-247 25 36-25 35 25 35-25 35 25 35-25 35M275 115v64m25-64v64m-38 24 25-24 25 24" />
              <g transform="translate(236 197)">
                <rect
                  width="98"
                  height="39"
                  fill="url(#container)"
                  stroke="none"
                />
              </g>
              <path
                d="M0 360h760M90 363l54 49h470l93-82H473l-12 32z"
                fill="var(--hull)"
              />
              <path d="M138 360v-69h-16v-21h98v21h-18v69m-79-69h95m-52-21v-42m-12 18h24M145 282h10m5 0h10m5 0h10m5 0h10" />
              <path
                d="M221 351V273h74v-1h96v-38h98v39h98v39h98v14H470l-12 25z"
                fill="url(#container)"
                stroke="none"
              />
              <path d="M530 349h108m-520 36h508M0 415h760M95 429h188m41 0h344m-523 15h250m-22 17h110m-68-17h169" />
            </g>
          </svg>
        </div>
        <div className="port-foot">PT Wijaya Ekspress Kencana</div>
      </section>
      <section className="login-box">
        <Logo />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await post(
                "login",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
              location.assign("/");
            } catch (e) {
              setError((e as Error).message);
              setBusy(false);
            }
          }}
        >
          <div>
            <h1>Masuk ke WEK</h1>
            <p>Gunakan akun Anda untuk mengakses sistem.</p>
          </div>
          <label>
            Nama pengguna
            <input
              autoFocus
              autoComplete="username"
              name="username"
              required
              placeholder="Nama pengguna"
            />
          </label>
          <label>
            Kata sandi
            <div className="password">
              <input
                type={show ? "text" : "password"}
                name="password"
                required
                autoComplete="current-password"
                placeholder="Kata sandi"
              />
              <button
                type="button"
                className="quiet"
                aria-label={
                  show ? "Sembunyikan kata sandi" : "Lihat kata sandi"
                }
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary">
            {busy ? "Memeriksa…" : "Masuk"} <ArrowRight />
          </button>
          {demo && (
            <small className="inline">
              <FlaskConical /> Lingkungan lokal · Data simulasi
            </small>
          )}
        </form>
      </section>
    </main>
  );
}
const menu = [
  ["/", "Dasbor", LayoutDashboard],
  ["/pengiriman", "Pengiriman", Package],
  ["/pelanggan", "Pelanggan", Users],
  ["/laporan", "Laporan", ChartNoAxesCombined],
  ["/tarif", "Tujuan & tarif", MapPinned],
  ["/pengguna", "Pengguna", UserRoundCog],
  ["/audit", "Log aktivitas", ScrollText],
] as const;
export function Shell({
  children,
  user,
  demo,
  today,
}: {
  children: ReactNode;
  user: User;
  demo: boolean;
  today: string;
}) {
  const pathname = usePathname();
  const route = "/" + (pathname.split("/")[1] ?? "");
  const [open, setOpen] = useState(false),
    [compact, setCompact] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        search.current?.focus();
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => setOpen(false), [route]);
  const avatar = user.name
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("");
  return (
    <div
      className={"shell " + (open ? "open " : "") + (compact ? "compact" : "")}
    >
      {open && (
        <button
          className="shade"
          aria-label="Tutup navigasi"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className="sidebar">
        <Link href="/">
          <Logo />
        </Link>
        <button
          className="mobile quiet close"
          aria-label="Tutup menu"
          onClick={() => setOpen(false)}
        >
          <X />
        </button>
        <nav>
          {menu.map(([url, name, Icon], i) =>
            user.role !== "owner" && i >= 3 ? null : (
              <div key={url}>
                {(i === 0 || i === 4) && (
                  <h3>{i ? "Administrasi" : "Menu utama"}</h3>
                )}
                <Link
                  title={name}
                  aria-current={route === url ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  href={url}
                >
                  <Icon />
                  <span>{name}</span>
                </Link>
              </div>
            ),
          )}
        </nav>
        <div className="account">
          <span className="avatar">{avatar}</span>
          <div>
            <b>{user.name}</b>
            <small>{user.role === "owner" ? "Pemilik" : "Staf"}</small>
          </div>
          <button
            className="quiet"
            aria-label="Keluar"
            title="Keluar"
            onClick={async () => {
              await post("logout", {});
              location.assign("/");
            }}
          >
            <LogOut />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="top">
          <button
            className="quiet mobile"
            aria-label="Buka menu"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </button>
          <button
            className="quiet desktop"
            aria-label="Ubah lebar menu"
            onClick={() => setCompact(!compact)}
          >
            <PanelLeft />
          </button>
          <Form action="/pengiriman" className="search">
            <Search />
            <input
              ref={search}
              name="q"
              aria-label="Cari resi atau pelanggan"
              placeholder="Cari resi atau pelanggan…"
            />
            <kbd>Ctrl K</kbd>
          </Form>
          <div className="top-meta">
            {demo && (
              <small className="inline demo">
                <FlaskConical />
                Simulasi
              </small>
            )}
            <span className="inline date">
              <CalendarDays />
              {dateLabel(today, "full")}
            </span>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
export function Period({ days }: { days: number }) {
  const router = useRouter();
  return (
    <div className="period">
      <CalendarDays />
      <select
        aria-label="Periode dasbor"
        value={days}
        onChange={(e) => router.push("/?days=" + e.target.value)}
      >
        {[7, 14, 30].map((n) => (
          <option key={n} value={n}>
            {n} hari terakhir
          </option>
        ))}
      </select>
      <ChevronDown />
    </div>
  );
}
