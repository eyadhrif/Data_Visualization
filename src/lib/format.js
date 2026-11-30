const nf = (d) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });

export function fmt(v, digits = 1) {
  if (v == null || Number.isNaN(v)) return "—";
  return nf(digits).format(v);
}

// Format compact pour les axes (1 200 → 1,2 k)
export function compact(v) {
  if (v == null) return "";
  const a = Math.abs(v);
  if (a >= 1e9) return nf(1).format(v / 1e9) + " Md";
  if (a >= 1e6) return nf(1).format(v / 1e6) + " M";
  if (a >= 1e4) return nf(0).format(v / 1e3) + " k";
  return nf(a < 10 && a % 1 ? 1 : 0).format(v);
}

export function fmtMetric(v, m) {
  if (v == null) return "—";
  return `${fmt(v, m.digits)} ${m.unit}`;
}

export function delta(now, before) {
  if (now == null || before == null || before === 0) return null;
  return ((now - before) / Math.abs(before)) * 100;
}
