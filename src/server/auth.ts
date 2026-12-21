import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { Problem, audit, transaction, type DB } from "./db";
import type { User } from "@/domain/types";
export const sandbox =
  process.env.WEK_SANDBOX === "1" &&
  /^postgresql:\/\/wek_dev:[\w-]+@127\.0\.0\.1:55439\/wek_(sandbox|test)$/.test(
    process.env.DATABASE_URL || "",
  );
export const cookieName = sandbox
  ? process.env.DATABASE_URL?.endsWith("/wek_test")
    ? "wek-test"
    : "wek-local"
  : "__Host-wek";
export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.-]{3,50}$/);
export const passwordMinLength =
  sandbox || process.env.WEK_SIMULATION === "1" ? 1 : 12;
export const password = z.string().min(passwordMinLength).max(128);
function digest(input: string) {
  return createHash("sha256").update(input).digest("hex");
}
function derive(value: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      value,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export async function hash(value: string) {
  const salt = randomBytes(16).toString("hex");
  return (
    salt + ":" + (await derive(password.parse(value), salt)).toString("hex")
  );
}
export function owner(user: User) {
  if (user.role !== "owner") throw new Problem("Akses khusus pemilik.", 403);
}
export async function session(
  db: DB,
  token: string,
  lock = false,
): Promise<User> {
  if (!token) throw new Problem("Silakan masuk kembali.", 401);
  const { rows } = await db.query(
    `select u.id,u.username,u.name,u.role from sessions s join users u on s.user_id=u.id
 where s.token=$1 and s.expires>now() and u.active ${lock ? "for share of u" : ""}`,
    [digest(token)],
  );
  if (!rows[0]) throw new Problem("Sesi berakhir. Silakan masuk kembali.", 401);
  return rows[0];
}
export async function login(data: unknown) {
  const input = z
    .object({ username, password: z.string().max(128) })
    .parse(data);
  const result = await transaction(async (db) => {
    await db.query(
      "delete from login_limits where started<now()-interval '10 minutes'",
    );
    const attempts = await db.query(
      "insert into login_limits values($1,1,now()) on conflict(username) do update set attempts=login_limits.attempts+1 returning attempts",
      [input.username],
    );
    if (attempts.rows[0].attempts > 8)
      throw new Problem(
        "Terlalu banyak percobaan. Coba lagi dalam 10 menit.",
        429,
      );
    const { rows } = await db.query(
      "select * from users where username=$1 and active for share",
      [input.username],
    );
    const u = rows[0];
    const [salt, key] = (u?.password_hash || "missing:").split(":");
    const calculated = await derive(input.password, salt);
    if (!u || !timingSafeEqual(calculated, Buffer.from(key, "hex"))) {
      await audit(db, u?.id || null, "login_failed", "session");
      return null;
    }
    const token = randomBytes(32).toString("hex");
    await db.query("delete from login_limits where username=$1", [
      input.username,
    ]);
    await db.query("delete from sessions where expires<=now()");
    await db.query(
      "insert into sessions values($1,$2,now()+interval '12 hours')",
      [digest(token), u.id],
    );
    await audit(db, u.id, "login", u.username);
    return token;
  });
  if (!result) throw new Problem("Nama pengguna atau kata sandi salah.", 401);
  return result;
}
export async function logout(token: string) {
  await transaction(async (db) => {
    await db.query("delete from sessions where token=$1", [digest(token)]);
  });
}
