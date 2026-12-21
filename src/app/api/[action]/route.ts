import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { Problem, transaction } from "@/server/db";
import { cookieName, login, logout, sandbox, session } from "@/server/auth";
import { customers } from "@/server/queries";
import { mutate } from "@/server/operations";
import { download, getExport } from "@/server/export";
type Context = { params: Promise<{ action: string }> };
function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
function failure(e: unknown) {
  if (e instanceof Problem) return json({ error: e.message }, e.status);
  if (e instanceof ZodError || e instanceof SyntaxError)
    return json({ error: "Data tidak valid. Periksa isian formulir." }, 400);
  const err = e as { code?: string; constraint?: string };
  if (err.code === "23505")
    return json(
      {
        error:
          err.constraint === "receipts_pkey"
            ? "Nomor resi sudah digunakan."
            : "Data sudah terdaftar. Periksa kembali.",
      },
      409,
    );
  console.error("Request failed", err.code ?? "internal");
  return json({ error: "Permintaan gagal. Periksa data dan coba lagi." }, 500);
}
export async function POST(req: NextRequest, ctx: Context) {
  try {
    const { action } = await ctx.params;
    const origin = req.headers.get("origin");
    const allowed = sandbox
      ? [
          "http://127.0.0.1:3100",
          "http://localhost:3100",
          "http://127.0.0.1:3101",
        ]
      : [
          process.env.APP_ORIGIN ??
            (process.env.VERCEL_PROJECT_PRODUCTION_URL
              ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
              : undefined),
        ];
    if (
      !origin ||
      !allowed.includes(origin) ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      throw new Problem("Permintaan ditolak.", 403);
    if (Number(req.headers.get("content-length")) > 512000)
      throw new Problem("Data terlalu besar.", 413);
    const payload = await req.text();
    if (payload.length > 512000) throw new Problem("Data terlalu besar.", 413);
    const data = JSON.parse(payload);
    const token = req.cookies.get(cookieName)?.value || "";
    if (action === "login" || action === "logout") {
      const response = json({});
      if (action === "logout") await logout(token);
      response.cookies.set(
        cookieName,
        action === "login" ? await login(data) : "",
        {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: !sandbox,
          maxAge: action === "login" ? 43200 : 0,
        },
      );
      return response;
    }
    const result = await transaction(async (db) =>
      mutate(db, await session(db, token, true), action, data),
    );
    return json(result);
  } catch (e) {
    return failure(e);
  }
}
export async function GET(req: NextRequest, ctx: Context) {
  try {
    const { action } = await ctx.params;
    const token = req.cookies.get(cookieName)?.value || "";
    const p = Object.fromEntries(req.nextUrl.searchParams);
    if (action === "customers")
      return json(
        await transaction(async (db) => {
          await session(db, token);
          return customers(db, p);
        }, true),
      );
    if (action === "export") {
      const rows = await transaction(async (db) =>
        getExport(db, await session(db, token, true), p),
      );
      return await download(rows, p.format === "xlsx");
    }
    throw new Problem("Tidak ditemukan.", 404);
  } catch (e) {
    return failure(e);
  }
}
