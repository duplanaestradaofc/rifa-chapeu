// Teste de ponta a ponta contra um servidor local (porta 3100, senha "teste123").
const { crc16 } = require("./pix");
const B = "http://localhost:3100";
const H = { "Content-Type": "application/json", "x-admin-password": "teste123" };
const assert = (c, m) => { if (!c) { console.error("FALHOU:", m); process.exit(1); } console.log("OK:", m); };
(async () => {
  assert(crc16("123456789") === "29B1", "CRC16 conhecido = 29B1");
  let s = await (await fetch(B + "/api/state")).json();
  assert(s.percentSold === 0 && !("goal" in s) && !("sold" in s), "público só vê porcentagem");
  // compra de 10 bilhetes
  let r = await fetch(B + "/api/orders", { method: "POST", headers: H, body: JSON.stringify({ name: "Maria Silva", phone: "31999998888", city: "Contagem - MG", qty: 10 }) });
  let o = await r.json();
  assert(o.totalCents === 2980 && o.unitCents === 298, "10 bilhetes = R$ 29,80 (R$ 2,98 cada)");
  assert(o.numbers.length === 10 && o.numbers[0] === 1 && o.numbers[9] === 10, "números sequenciais 1–10");
  assert(o.pixPayload.includes("tameirao.controle@gmail.com"), "payload Pix com a chave certa");
  assert(o.pixPayload.includes("540529.80"), "payload Pix com valor 29.80");
  assert(crc16(o.pixPayload.slice(0, -4)) === o.pixPayload.slice(-4), "CRC do payload válido");
  assert(o.pixQr.startsWith("data:image/png"), "QR Code gerado");
  assert(o.code.length === 12, "código de consulta de 12 caracteres");
  // sem cidade recusa
  r = await fetch(B + "/api/orders", { method: "POST", headers: H, body: JSON.stringify({ name: "X Y", phone: "31999998888", qty: 1 }) });
  assert(r.status === 400, "sem cidade a reserva é recusada");
  // bilhete premiado escondido no número 7 + confirmação revela
  await fetch(B + "/api/admin/prize-tickets", { method: "POST", headers: H, body: JSON.stringify({ n: 7, prize: "R$ 50 no Pix" }) });
  s = await (await fetch(B + "/api/state")).json();
  assert(s.prizeTickets.left === 1 && s.percentSold === 1, "porcentagem 1% e premiado escondido");
  r = await fetch(B + "/api/admin/orders/" + o.id + "/status", { method: "POST", headers: H, body: JSON.stringify({ status: "pago" }) });
  o = await r.json();
  assert(o.prizes.length === 1 && o.prizes[0].n === 7, "premiado revelado ao confirmar pagamento");
  // contabilidade + CSV + ranking
  let a = await (await fetch(B + "/api/admin/state", { headers: H })).json();
  assert(a.accounting.arrecadadoCents === 2980 && a.accounting.bilhetesPagos === 10, "contabilidade: R$ 29,80 arrecadado");
  let csv = await (await fetch(B + "/api/admin/export.csv", { headers: H })).text();
  assert(csv.includes("Maria Silva") && csv.includes("Contagem - MG") && csv.includes("29,80"), "CSV com nome/cidade/valor");
  s = await (await fetch(B + "/api/state")).json();
  assert(s.ranking[0].name === "Maria S." && !JSON.stringify(s).includes("31999998888"), "ranking abreviado, telefone fora do público");
  // consulta do comprador
  r = await fetch(B + "/api/lookup", { method: "POST", headers: H, body: JSON.stringify({ phone: "31999998888", code: o.code }) });
  assert((await r.json()).status === "pago", "consulta com WhatsApp + código funciona");
  r = await fetch(B + "/api/lookup", { method: "POST", headers: H, body: JSON.stringify({ phone: "31999998888", code: "ERRADO123456" }) });
  assert(r.status === 404, "código errado não mostra nada");
  // admin sem senha
  r = await fetch(B + "/api/admin/state");
  assert(r.status === 401, "admin exige senha");
  // sorteio + trava de segundo sorteio + reset
  r = await fetch(B + "/api/admin/draw", { method: "POST", headers: H, body: "{}" });
  let d = await r.json();
  assert(d.n >= 1 && d.n <= 10 && d.name === "Maria Silva", "sorteio entre pagos: número " + d.n);
  r = await fetch(B + "/api/admin/draw", { method: "POST", headers: H, body: "{}" });
  assert(r.status === 400, "segundo sorteio bloqueado sem reset");
  console.log("\nTODOS OS TESTES PASSARAM ✅");
})();
