// Banco de dados: Postgres (Neon) quando DATABASE_URL existe;
// SQLite local (arquivo rifa.db) quando não existe — só para teste local.
const path = require("path");

let query; // async (sql, params) => rows[]
let isPg = false;

async function init() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require("pg");
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
    isPg = true;
    query = async (sql, params = []) => (await pool.query(sql, params)).rows;
  } else {
    const { DatabaseSync } = require("node:sqlite");
    const db = new DatabaseSync(path.join(__dirname, "rifa.db"));
    query = async (sql, params = []) => {
      const sqliteSql = sql.replace(/\$\d+/g, "?");
      const stmt = db.prepare(sqliteSql);
      if (/^\s*(insert|update|delete|create)/i.test(sqliteSql)) {
        stmt.run(...params);
        return [];
      }
      return stmt.all(...params);
    };
  }
  await query(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY ${isPg ? "GENERATED ALWAYS AS IDENTITY" : "AUTOINCREMENT"},
    code TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, city TEXT NOT NULL,
    qty INTEGER NOT NULL, unit_cents INTEGER NOT NULL, total_cents INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendente', created_at TEXT NOT NULL)`);
  await query(`CREATE TABLE IF NOT EXISTS order_numbers (
    order_id INTEGER NOT NULL, n INTEGER NOT NULL)`);
  await query(`CREATE TABLE IF NOT EXISTS prize_tickets (
    n INTEGER PRIMARY KEY, prize TEXT NOT NULL, revealed_order_id INTEGER)`);
  await query(`CREATE TABLE IF NOT EXISTS draw_result (
    id INTEGER PRIMARY KEY, n INTEGER NOT NULL, order_id INTEGER NOT NULL,
    name TEXT NOT NULL, city TEXT NOT NULL, drawn_at TEXT NOT NULL)`);
  await query(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
}

module.exports = { init, q: (sql, p) => query(sql, p) };
