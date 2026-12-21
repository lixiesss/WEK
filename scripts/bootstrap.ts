import { pool, transaction, audit } from "../src/server/db";
import { username, hash, sandbox } from "../src/server/auth";
import { z } from "zod";
transaction(async (db) => {
  if (sandbox || process.env.WEK_SANDBOX)
    throw Error("Use the sandbox seed instead");
  await db.query("lock table users in exclusive mode");
  if ((await db.query("select 1 from users limit 1")).rowCount)
    throw Error("A user already exists");
  const name = z
    .string()
    .trim()
    .min(1)
    .max(100)
    .parse(process.env.WEK_OWNER_NAME);
  const login = username.parse(process.env.WEK_OWNER_USERNAME);
  const password = await hash(process.env.WEK_OWNER_PASSWORD!);
  const { rows } = await db.query(
    "insert into users(name,username,password_hash,role) values($1,$2,$3,'owner') returning id",
    [name, login, password],
  );
  await audit(db, rows[0].id, "bootstrap", login);
}).finally(() => pool.end());
