export function bdtServer(poisha: number) {
  const hasFraction = Math.round(poisha) % 100 !== 0;
  return "৳" + (poisha / 100).toLocaleString("en-IN", { minimumFractionDigits: hasFraction ? 2 : 0, maximumFractionDigits: 2 });
}
