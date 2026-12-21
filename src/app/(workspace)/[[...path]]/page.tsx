import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { transaction, Problem, type DB } from "@/server/db";
import { session, cookieName, owner } from "@/server/auth";
import { tariffs, shipmentById, receiptSuggestions } from "@/server/queries";
import { today, type Params } from "@/domain/format";
import type { User } from "@/domain/types";
import { Dashboard, Records, Heading } from "@/components/Reports";
import { Entry } from "@/components/ShipmentClient";
import { Detail } from "@/components/Detail";
import { Customers, Accounts, Audit, Rates } from "@/components/Admin";
async function screen(
  db: DB,
  user: User,
  route: string,
  id: string,
  p: Params,
  date: string,
) {
  if (route === "/pengiriman" && id === "baru") {
    const source = p.repeat ? await shipmentById(db, p.repeat) : null;
    if (p.repeat && !source)
      throw new Problem("Pengiriman acuan tidak ditemukan.");
    const repeat = source
      ? {
          sender: source.sender,
          recipient: source.recipient,
          destination: source.tariff.destination,
          method: source.tariff.method,
        }
      : undefined;
    return (
      <>
        <Heading title="Pengiriman baru" />
        <Entry
          key={p.repeat || "new"}
          repeat={repeat}
          tariffs={await tariffs(db)}
          suggestions={await receiptSuggestions(db)}
          today={date}
          staff={user.name}
        />
      </>
    );
  }
  if (route === "/pengiriman" && id)
    return Detail(db, id, user.role === "owner", p.saved === "1");
  if (id) notFound();
  if (route === "/") return Dashboard({ db, today: date, p });
  if (route === "/pengiriman") return Records({ db, p, report: false });
  if (route === "/pelanggan") return Customers(db, p, user.role === "owner");
  owner(user);
  if (route === "/laporan") return Records({ db, p, report: true });
  if (route === "/tarif") return Rates(db);
  if (route === "/pengguna") return Accounts(db, user);
  if (route === "/audit") return Audit(db, p);
  notFound();
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) redirect("/login");
  const path = (await params).path ?? [];
  if (path.length > 2) notFound();
  const route = "/" + (path[0] ?? "");
  const date = today();
  const p: Params = {};
  for (const [k, v] of Object.entries(await searchParams))
    if (typeof v === "string") p[k] = v;
  try {
    return await transaction(async (db) => {
      const user = await session(db, token);
      let view;
      try {
        view = await screen(db, user, route, path[1], p, date);
      } catch (e) {
        if (!(e instanceof Problem)) throw e;
        view = (
          <section className="panel">
            <p role="alert">{e.message}</p>
            <Link href="/">Kembali ke dasbor</Link>
          </section>
        );
      }
      return view;
    }, true);
  } catch (e) {
    if (e instanceof Problem && e.status === 401) redirect("/login");
    throw e;
  }
}
