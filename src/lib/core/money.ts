/**
 * Money helpers. All business calculations run in integer poisha (1 BDT = 100 poisha)
 * to avoid floating-point drift. The database stores Decimal(12,2) BDT.
 */
export type Poisha = number;

export function toPoisha(value: number | string | { toString(): string } | null | undefined): Poisha {
  if (value === null || value === undefined) return 0;
  const n = Number(typeof value === "number" ? value : value.toString());
  if (!Number.isFinite(n)) throw new Error(`Invalid money value: ${String(value)}`);
  return Math.round(n * 100);
}

/** Convert poisha to a decimal string suitable for Prisma Decimal columns. */
export function toDecimalString(p: Poisha): string {
  const sign = p < 0 ? "-" : "";
  const abs = Math.abs(Math.round(p));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function formatBDT(p: Poisha): string {
  const bdt = p / 100;
  const hasFraction = Math.round(p) % 100 !== 0;
  return (
    "৳" +
    bdt.toLocaleString("en-IN", {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}

/** Percentage of an amount, rounded to the nearest poisha. rate is e.g. 15 for 15%. */
export function percentOf(amount: Poisha, rate: number): Poisha {
  return Math.round((amount * rate) / 100);
}

export function sum(values: Poisha[]): Poisha {
  return values.reduce((a, b) => a + b, 0);
}
