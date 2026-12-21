import { Pool, type PoolClient } from "pg";
const globalDB = globalThis as typeof globalThis & { wekPool?: Pool };
export const pool = (globalDB.wekPool ??= new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 5000,
}));
export type DB = PoolClient;
export async function transaction<T>(
  work: (db: DB) => Promise<T>,
  read = false,
) {
  if (!process.env.DATABASE_URL) throw Error("Missing DATABASE_URL");
  const db = await pool.connect();
  try {
    await db.query(
      read ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY" : "BEGIN",
    );
    // Neon pools connections by transaction and rejects statement_timeout at startup.
    await db.query(
      "SET LOCAL timezone = 'UTC'; SET LOCAL statement_timeout = '30s'",
    );
    const result = await work(db);
    await db.query("COMMIT");
    return result;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export async function audit(
  db: DB,
  user: string | null,
  action: string,
  subject: string,
  details: object = {},
) {
  await db.query(
    "insert into audit(staff_id,action,subject,details) values($1,$2,$3,$4)",
    [user, action, subject, details],
  );
}
