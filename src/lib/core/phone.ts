/**
 * Bangladesh mobile numbers: 11 digits starting 01[3-9], e.g. 01712345678.
 * Accepts local (017…), 8801…, +8801… and spaced/dashed input. Returns E.164 (+8801…) or null.
 */
export function normalizeBdPhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "");
  let local: string;
  if (/^\+8801\d{9}$/.test(digits)) local = digits.slice(3);
  else if (/^8801\d{9}$/.test(digits)) local = digits.slice(2);
  else if (/^01\d{9}$/.test(digits)) local = digits;
  else return null;
  if (!/^01[3-9]\d{8}$/.test(local)) return null;
  return `+88${local}`;
}

/** Display a stored E.164 number in local format with partial masking for third parties. */
export function displayBdPhone(e164: string, mask = false): string {
  const local = e164.startsWith("+88") ? e164.slice(3) : e164;
  if (!mask) return `${local.slice(0, 5)}-${local.slice(5)}`;
  return `${local.slice(0, 3)}****${local.slice(-4)}`;
}
