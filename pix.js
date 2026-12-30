// Pix BR Code (EMV) — geração do copia e cola com CRC16-CCITT-FALSE.
function crc16(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
const f = (id, v) => id + String(v.length).padStart(2, "0") + v;

function pixPayload({ key, amountCents, txid, name = "DUPLA NA ESTRADA", city = "BELO HORIZONTE" }) {
  const mai = f("00", "br.gov.bcb.pix") + f("01", key);
  const amount = (amountCents / 100).toFixed(2);
  const cleanTxid = String(txid).replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  let p =
    f("00", "01") +
    f("26", mai) +
    f("52", "0000") +
    f("53", "986") +
    f("54", amount) +
    f("58", "BR") +
    f("59", name.slice(0, 25)) +
    f("60", city.slice(0, 15)) +
    f("62", f("05", cleanTxid)) +
    "6304";
  return p + crc16(p);
}
module.exports = { pixPayload, crc16 };
