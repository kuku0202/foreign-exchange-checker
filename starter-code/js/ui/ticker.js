import { crossRate, change24h } from "../rates.js";
import { formatRate, formatPct } from "../format.js";

// Pairs shown in the live-markets ticker (matches the design's mix).
const PAIRS = [
  ["EUR", "USD"], ["USD", "JPY"], ["GBP", "USD"], ["USD", "CHF"],
  ["EUR", "GBP"], ["AUD", "USD"], ["USD", "CAD"], ["NZD", "USD"],
  ["USD", "CNY"], ["USD", "MXN"],
];

export function initTicker(ctx) {
  const { store } = ctx;
  const listEl = document.getElementById("ticker-list");
  let renderKey = null;

  function item(from, to, rate, chg) {
    const li = document.createElement("li");
    li.className = "ticker__item";
    const cls = chg > 0 ? "pos" : chg < 0 ? "neg" : "dim";
    const arrow = chg > 0 ? "▲" : chg < 0 ? "▼" : "·";
    li.innerHTML = `
      <span class="ticker__pair">${from}/${to}</span>
      <span class="ticker__rate">${formatRate(rate)}</span>
      <span class="${cls}">${arrow} ${Number.isFinite(chg) ? formatPct(chg) : "–"}</span>`;
    return li;
  }

  function render(state) {
    const { rates, recent } = state;
    if (!Object.keys(rates).length) return;
    // render once on rates; re-render once when recent (24h change) arrives
    const key = recent ? "rates+recent" : "rates";
    if (key === renderKey) return;
    renderKey = key;

    const items = [];
    PAIRS.forEach(([from, to]) => {
      const rate = crossRate(rates, from, to);
      if (!Number.isFinite(rate)) return;
      const chg = recent ? change24h(recent, from, to) : NaN;
      items.push(item(from, to, rate, chg));
    });
    if (!items.length) return;

    // duplicate the set so the -50% translate loop is seamless
    const frag = document.createDocumentFragment();
    items.forEach((el) => frag.append(el));
    items.forEach((el) => frag.append(el.cloneNode(true)));
    listEl.replaceChildren(frag);
  }

  store.subscribe(render);
  render(store.get());
}
