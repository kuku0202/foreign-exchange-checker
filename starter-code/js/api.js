// Frankfurter API client: caching, timeouts, typed results, stale fallback.
// Endpoint shapes verified against the live API (ECB end-of-day, weekdays only).

const BASE = "https://api.frankfurter.dev/v1";
const TIMEOUT_MS = 8000;
const STALE_KEY = "fxchecker.latest-cache.v1";

// In-memory cache: url -> { data, ts }
const cache = new Map();
const TTL = { currencies: 6 * 3600e3, latest: 10 * 60e3, series: 30 * 60e3 };

function lsGet(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function lsSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* storage off */ }
}

async function getJSON(url, ttl) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.ts < ttl) return { ok: true, data: hit.data, cached: true };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    cache.set(url, { data, ts: Date.now() });
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err.message || "network error" };
  } finally {
    clearTimeout(timer);
  }
}

/** -> { ok, data: {CODE:name} } */
export async function fetchCurrencies() {
  return getJSON(`${BASE}/currencies`, TTL.currencies);
}

/**
 * Latest rates from a base. Falls back to a persisted copy when offline.
 * -> { ok, data: { base, date, rates }, stale? }
 */
export async function fetchLatest(base = "USD", symbols) {
  const q = symbols?.length ? `&symbols=${symbols.join(",")}` : "";
  const url = `${BASE}/latest?base=${base}${q}`;
  const res = await getJSON(url, TTL.latest);
  if (res.ok) {
    const rates = { ...res.data.rates, [res.data.base]: 1 };
    const data = { base: res.data.base, date: res.data.date, rates };
    if (!symbols) lsSet(STALE_KEY, data);
    return { ok: true, data };
  }
  // stale fallback (only for the full base set)
  if (!symbols) {
    const stale = lsGet(STALE_KEY);
    if (stale?.base === base) return { ok: true, data: stale, stale: true, error: res.error };
  }
  return res;
}

const RANGE_DAYS = { "1d": 5, "1w": 9, "1m": 31, "3m": 93, "1y": 366, "5y": 1827 };

function isoDaysAgo(days, ref = new Date()) {
  const d = new Date(ref);
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * Time series for one pair. base=from, symbol=to => "how many `to` per 1 `from`".
 * -> { ok, data: { from, to, points: [{date, rate}] } }
 */
export async function fetchSeries(from, to, range) {
  if (from === to) return { ok: false, error: "same-currency" };
  const days = RANGE_DAYS[range] ?? 31;
  const start = isoDaysAgo(days);
  const url = `${BASE}/${start}..?base=${from}&symbols=${to}`;
  const res = await getJSON(url, TTL.series);
  if (!res.ok) return res;
  const rates = res.data.rates || {};
  let points = Object.keys(rates)
    .sort()
    .map((date) => ({ date, rate: rates[date][to] }))
    .filter((p) => Number.isFinite(p.rate));
  // For 1d, EOD data means "today vs previous close" — keep the last two points.
  if (range === "1d") points = points.slice(-2);
  return { ok: true, data: { from, to, points } };
}

/**
 * Recent series across all symbols (~last week) for computing 24h change of any
 * cross pair in one request. -> { ok, data: { dates: [iso], byDate: {iso:{code:rate}} } }
 */
export async function fetchRecent(base = "USD") {
  const start = isoDaysAgo(9);
  const url = `${BASE}/${start}..?base=${base}`;
  const res = await getJSON(url, TTL.series);
  if (!res.ok) return res;
  const byDate = res.data.rates || {};
  const dates = Object.keys(byDate).sort();
  // inject base=1 on each date for cross-pair math
  for (const d of dates) byDate[d][base] = 1;
  return { ok: true, data: { base, dates, byDate } };
}
