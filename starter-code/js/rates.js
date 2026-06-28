// Cross-pair rate math derived from a single USD-based rate map.

/** How many `to` per 1 `from`, given USD-based rates (with base included as 1). */
export function crossRate(rates, from, to) {
  const rf = rates[from];
  const rt = rates[to];
  if (!Number.isFinite(rf) || !Number.isFinite(rt) || rf === 0) return NaN;
  return rt / rf;
}

/**
 * 24h (last-close vs previous-close) % change for any pair, from a recent series.
 * recent = { dates: [iso...], byDate: { iso: {code: rate} } } (base-relative, base=1).
 */
export function change24h(recent, from, to) {
  if (!recent?.dates?.length || recent.dates.length < 2) return NaN;
  const dates = recent.dates;
  const last = recent.byDate[dates[dates.length - 1]];
  const prev = recent.byDate[dates[dates.length - 2]];
  const rLast = crossRate(last, from, to);
  const rPrev = crossRate(prev, from, to);
  if (!Number.isFinite(rLast) || !Number.isFinite(rPrev) || rPrev === 0) return NaN;
  return ((rLast - rPrev) / rPrev) * 100;
}

export const pairKey = (from, to) => `${from}-${to}`;
export const samePair = (a, b) => a.from === b.from && a.to === b.to;
