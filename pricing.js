// Bilhete R$ 2,99; a cada 10 bilhetes no mesmo pedido, cada bilhete baixa 1 centavo.
const BASE_CENTS = 299;
function unitCents(qty) {
  const steps = Math.floor(qty / 10);
  return Math.max(1, BASE_CENTS - steps);
}
function price(qty) {
  const unit = unitCents(qty);
  return { qty, unitCents: unit, totalCents: unit * qty };
}
module.exports = { BASE_CENTS, unitCents, price };
