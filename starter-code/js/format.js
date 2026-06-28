// Pure formatting/parsing helpers. No DOM, no state — easy to unit test.

const groupFmt = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const intFmt = new Intl.NumberFormat("en-US");

/** Parse a user-typed amount ("1,000.5", " 12 ") into a number, or NaN. */
export function parseAmount(str) {
  if (typeof str === "number") return str;
  if (!str) return NaN;
  const cleaned = String(str).replace(/[,\s]/g, "");
  if (cleaned === "" || cleaned === ".") return NaN;
  return Number(cleaned);
}

/** Money display, grouped with 2 decimals: 1000 -> "1,000.00". */
export function formatMoney(n) {
  if (!Number.isFinite(n)) return "0.00";
  return groupFmt.format(n);
}

/** Grouped integer for the amount field while typing: 1000 -> "1,000". */
export function formatAmountField(n) {
  if (!Number.isFinite(n)) return "";
  // Preserve a trailing decimal portion the user is mid-typing.
  return intFmt.format(Math.trunc(n)) + decimalTail(n);
}

function decimalTail(n) {
  const s = String(n);
  const i = s.indexOf(".");
  return i === -1 ? "" : s.slice(i);
}

/** Exchange rate with 4 dp: 0.853 -> "0.8530". */
export function formatRate(n, dp = 4) {
  if (!Number.isFinite(n)) return "–";
  return n.toFixed(dp);
}

/** Signed change, 4 dp: -> "+0.0014" / "-0.0021". */
export function formatSigned(n, dp = 4) {
  if (!Number.isFinite(n)) return "–";
  const s = n.toFixed(dp);
  return n > 0 ? `+${s}` : s;
}

/** Signed percentage: 0.16 -> "+0.16%". */
export function formatPct(n, dp = 2) {
  if (!Number.isFinite(n)) return "–";
  const s = n.toFixed(dp);
  return `${n > 0 ? "+" : ""}${s}%`;
}

/** "May 14" style short date from a YYYY-MM-DD string. */
export function formatShortDate(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Relative time from a ms timestamp: "20m", "1h", "13 May". */
export function formatRelative(ts, now = Date.now()) {
  const diff = Math.max(0, now - ts);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "now";
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const d = new Date(ts);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
