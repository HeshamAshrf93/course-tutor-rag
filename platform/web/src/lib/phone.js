/** Egyptian mobile in any common form (01…, 1…, 201…, +20…, 0020…, Arabic digits) → 201xxxxxxxxx for wa.me.
 *  Other countries work only when written with + or 00. Returns "" when the number can't be right. */
export function waNumber(phone) {
  const raw = String(phone ?? "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).trim();
  const intl = /^(\+|00)/.test(raw);
  const d = raw.replace(/\D/g, "").replace(/^00/, "");
  const eg = d.match(/^(?:20|0|200)?(1[0125]\d{8})$/);
  if (eg) return `20${eg[1]}`;
  return intl && !d.startsWith("20") && d.length >= 9 && d.length <= 15 ? d : "";
}

export const waLink = (phone, text) => { const n = waNumber(phone); return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : ""; };
