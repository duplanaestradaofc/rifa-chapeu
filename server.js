const express = require("express");
const crypto = require("crypto");
const QRCode = require("qrcode");
const db = require("./db");
const { price, BASE_CENTS } = require("./pricing");
const { pixPayload } = require("./pix");

const PIX_KEY = "tameirao.controle@gmail.com";
const GOAL_DEFAULT = 1000;
const DRAW_AT = "2026-12-31T12:00:00-03:00";
const app = express();
let initPromise = null;
app.use(async (req, res, next) => {
  try {
    if (!initPromise) initPromise = db.init();
    await initPromise;
    next();
  } catch (e) { next(e); }
});
app.use(express.json());
app.use(express.static(__dirname + "/public"));

const now = () => new Date().toISOString();
const code12 = () =>
  crypto.randomBytes(9).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 12).toUpperCase();
const onlyDigits = (s) => String(s || "").replace(/\D/g, "");
const abbrev = (name) => {
  const p = String(name).trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0];
};

let lock = Promise.resolve();
const withLock = (fn) => (lock = lock.then(fn, fn));

async function goal() {
  const r = await db.q("SELECT value FROM settings WHERE key='goal'");
  return r.length ? parseInt(r[0].value, 10) : GOAL_DEFAULT;
}
async function soldCount() {
  const r = await db.q(
    "SELECT COALESCE(SUM(qty),0) AS s FROM orders WHERE status IN ('pendente','pago')"
  );
  return Number(r[0].s);
}
async function orderNumbers(orderId) {
  const r = await db.q("SELECT n FROM order_numbers WHERE order_id=$1 ORDER BY n", [orderId]);
  return r.map((x) => Number(x.n));
}
async function prizesFor(orderId) {
  const r = await db.q(
    "SELECT p.n, p.prize FROM prize_tickets p JOIN order_numbers o ON o.n=p.n WHERE o.order_id=$1 AND p.revealed_order_id=$2",
    [orderId, orderId]
  );
  return r.map((x) => ({ n: Number(x.n), prize: x.prize }));
}
async function orderView(o, full = false) {
  const numbers = await orderNumbers(o.id);
  const payload = pixPayload({ key: PIX_KEY, amountCents: o.total_cents, txid: "RIFA" + o.id });
  const view = {
    id: o.id, code: o.code, name: o.name, city: o.city, qty: o.qty,
    unitCents: o.unit_cents, totalCents: o.total_cents, status: o.status,
    createdAt: o.created_at, numbers, pixKey: PIX_KEY, pixPayload: payload,
    pixQr: await QRCode.toDataURL(payload, { width: 320, margin: 1 }),
    prizes: o.status === "pago" ? await prizesFor(o.id) : [],
  };
  if (full) view.phone = o.phone;
  return view;
}

// ---------- público ----------
app.get("/api/state", async (req, res) => {
  const [sold, g] = [await soldCount(), await goal()];
  const top = await db.q(
    `SELECT name, city, SUM(qty) AS q FROM orders WHERE status='pago'
     GROUP BY name, city ORDER BY q DESC LIMIT 10`
  );
  const recent = await db.q(
    "SELECT name, city, qty, created_at FROM orders WHERE status IN ('pendente','pago') ORDER BY id DESC LIMIT 8"
  );
  const draw = await db.q("SELECT * FROM draw_result WHERE id=1");
  const prizesTotal = await db.q("SELECT COUNT(*) AS c FROM prize_tickets");
  const prizesLeft = await db.q("SELECT COUNT(*) AS c FROM prize_tickets WHERE revealed_order_id IS NULL");
  res.json({
    percentSold: Math.min(100, Math.floor((sold / g) * 100)),
    baseCents: BASE_CENTS, drawAt: DRAW_AT, pixKey: PIX_KEY,
    ranking: top.map((r) => ({ name: abbrev(r.name), city: r.city, qty: Number(r.q) })),
    recent: recent.map((r) => ({ name: abbrev(r.name), city: r.city, qty: r.qty })),
    prizeTickets: { total: Number(prizesTotal[0].c), left: Number(prizesLeft[0].c) },
    draw: draw.length
      ? { n: Number(draw[0].n), name: abbrev(draw[0].name), city: draw[0].city, drawnAt: draw[0].drawn_at }
      : null,
  });
});

app.post("/api/orders", async (req, res) => {
  const { name, phone, city, qty } = req.body || {};
  const q = parseInt(qty, 10);
  if (!name || String(name).trim().length < 2) return res.status(400).json({ error: "Informe seu nome." });
  if (onlyDigits(phone).length < 10) return res.status(400).json({ error: "Informe um WhatsApp válido com DDD." });
  if (!city || String(city).trim().length < 2) return res.status(400).json({ error: "Informe sua cidade." });
  if (!q || q < 1 || q > 10000) return res.status(400).json({ error: "Quantidade inválida." });
  const result = await withLock(async () => {
    const p = price(q);
    const code = code12();
    await db.q(
      "INSERT INTO orders (code,name,phone,city,qty,unit_cents,total_cents,status,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,'pendente',$8)",
      [code, String(name).trim(), onlyDigits(phone), String(city).trim(), q, p.unitCents, p.totalCents, now()]
    );
    const rows = await db.q("SELECT * FROM orders WHERE code=$1", [code]);
    const order = rows[0];
    const max = await db.q("SELECT COALESCE(MAX(n),0) AS m FROM order_numbers");
    let start = Number(max[0].m);
    for (let i = 1; i <= q; i++) {
      await db.q("INSERT INTO order_numbers (order_id,n) VALUES ($1,$2)", [order.id, start + i]);
    }
    return orderView(order);
  });
  res.json(result);
});

app.post("/api/lookup", async (req, res) => {
  const { phone, code } = req.body || {};
  const rows = await db.q("SELECT * FROM orders WHERE phone=$1 AND code=$2", [
    onlyDigits(phone), String(code || "").trim().toUpperCase(),
  ]);
  if (!rows.length) return res.status(404).json({ error: "Pedido não encontrado. Confira o WhatsApp e o código." });
  res.json(await orderView(rows[0]));
});

// ---------- admin ----------
function admin(req, res, next) {
  const pass = process.env.ADMIN_PASSWORD;
  if (!pass) return res.status(503).json({ error: "ADMIN_PASSWORD não configurada no servidor." });
  const given = req.headers["x-admin-password"] || "";
  const a = Buffer.from(given), b = Buffer.from(pass);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b))
    return res.status(401).json({ error: "Senha incorreta." });
  next();
}

app.get("/api/admin/state", admin, async (req, res) => {
  const orders = await db.q("SELECT * FROM orders ORDER BY id DESC");
  const views = [];
  for (const o of orders) views.push(await orderView(o, true));
  const paid = orders.filter((o) => o.status === "pago");
  const pending = orders.filter((o) => o.status === "pendente");
  const prizes = await db.q("SELECT * FROM prize_tickets ORDER BY n");
  const draw = await db.q("SELECT * FROM draw_result WHERE id=1");
  res.json({
    goal: await goal(),
    accounting: {
      arrecadadoCents: paid.reduce((s, o) => s + o.total_cents, 0),
      aReceberCents: pending.reduce((s, o) => s + o.total_cents, 0),
      bilhetesPagos: paid.reduce((s, o) => s + o.qty, 0),
      bilhetesPendentes: pending.reduce((s, o) => s + o.qty, 0),
      compradores: new Set(paid.map((o) => o.phone)).size,
      pedidos: orders.length,
    },
    orders: views,
    prizeTickets: prizes.map((p) => ({ n: Number(p.n), prize: p.prize, revealedOrderId: p.revealed_order_id })),
    draw: draw.length ? draw[0] : null,
  });
});

app.post("/api/admin/orders/:id/status", admin, async (req, res) => {
  const { status } = req.body || {};
  if (!["pago", "cancelado", "pendente"].includes(status))
    return res.status(400).json({ error: "Status inválido." });
  await withLock(async () => {
    await db.q("UPDATE orders SET status=$1 WHERE id=$2", [status, req.params.id]);
    if (status === "pago") {
      await db.q(
        `UPDATE prize_tickets SET revealed_order_id=$1 WHERE revealed_order_id IS NULL
         AND n IN (SELECT n FROM order_numbers WHERE order_id=$2)`,
        [req.params.id, req.params.id]
      );
    }
  });
  const rows = await db.q("SELECT * FROM orders WHERE id=$1", [req.params.id]);
  res.json(await orderView(rows[0], true));
});

app.post("/api/admin/manual-sale", admin, async (req, res) => {
  req.body = req.body || {};
  // reaproveita a criação pública, já nasce pendente; organizador confirma em seguida
  const { name, phone, city, qty } = req.body;
  const q = parseInt(qty, 10);
  if (!name || !city || !q) return res.status(400).json({ error: "Preencha nome, cidade e quantidade." });
  const result = await withLock(async () => {
    const p = price(q), code = code12();
    await db.q(
      "INSERT INTO orders (code,name,phone,city,qty,unit_cents,total_cents,status,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,'pago',$8)",
      [code, String(name).trim(), onlyDigits(phone) || "manual", String(city).trim(), q, p.unitCents, p.totalCents, now()]
    );
    const order = (await db.q("SELECT * FROM orders WHERE code=$1", [code]))[0];
    const max = await db.q("SELECT COALESCE(MAX(n),0) AS m FROM order_numbers");
    let start = Number(max[0].m);
    for (let i = 1; i <= q; i++)
      await db.q("INSERT INTO order_numbers (order_id,n) VALUES ($1,$2)", [order.id, start + i]);
    await db.q(
      `UPDATE prize_tickets SET revealed_order_id=$1 WHERE revealed_order_id IS NULL
       AND n IN (SELECT n FROM order_numbers WHERE order_id=$2)`, [order.id, order.id]);
    return orderView(order, true);
  });
  res.json(result);
});

app.post("/api/admin/prize-tickets", admin, async (req, res) => {
  const { n, prize } = req.body || {};
  if (!parseInt(n, 10) || !prize) return res.status(400).json({ error: "Informe número e prêmio." });
  try {
    await db.q("INSERT INTO prize_tickets (n,prize) VALUES ($1,$2)", [parseInt(n, 10), String(prize)]);
  } catch (e) { return res.status(400).json({ error: "Esse número já tem bilhete premiado." }); }
  res.json({ ok: true });
});

app.post("/api/admin/goal", admin, async (req, res) => {
  const g = parseInt(req.body.goal, 10);
  if (!g || g < 1) return res.status(400).json({ error: "Meta inválida." });
  await db.q("DELETE FROM settings WHERE key='goal'");
  await db.q("INSERT INTO settings (key,value) VALUES ('goal',$1)", [String(g)]);
  res.json({ ok: true, goal: g });
});

app.get("/api/admin/export.csv", admin, async (req, res) => {
  const orders = await db.q("SELECT * FROM orders ORDER BY id");
  const lines = ["id;nome;whatsapp;cidade;quantidade;valor_total;status;numeros;codigo_consulta;data"];
  for (const o of orders) {
    const nums = await orderNumbers(o.id);
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    lines.push([o.id, esc(o.name), o.phone, esc(o.city), o.qty,
      (o.total_cents / 100).toFixed(2).replace(".", ","), o.status,
      esc(nums.join(" ")), o.code, o.created_at].join(";"));
  }
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=compradores-rifa.csv");
  res.send("\ufeff" + lines.join("\n"));
});

app.post("/api/admin/draw", admin, async (req, res) => {
  const existing = await db.q("SELECT * FROM draw_result WHERE id=1");
  if (existing.length)
    return res.status(400).json({ error: "Sorteio já realizado. Use o reset se precisar sortear de novo." });
  const pool = await db.q(
    `SELECT o.n, o.order_id, ord.name, ord.city FROM order_numbers o
     JOIN orders ord ON ord.id=o.order_id WHERE ord.status='pago'`
  );
  if (!pool.length) return res.status(400).json({ error: "Nenhum bilhete pago para sortear." });
  const win = pool[crypto.randomInt(pool.length)];
  await db.q(
    "INSERT INTO draw_result (id,n,order_id,name,city,drawn_at) VALUES (1,$1,$2,$3,$4,$5)",
    [win.n, win.order_id, win.name, win.city, now()]
  );
  res.json({ n: Number(win.n), name: win.name, city: win.city, poolSize: pool.length });
});

app.post("/api/admin/draw/reset", admin, async (req, res) => {
  await db.q("DELETE FROM draw_result WHERE id=1");
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  db.init().then(() => {
    app.listen(PORT, () => console.log("Rifa do Chapéu rodando na porta " + PORT));
  });
}
module.exports = app;
