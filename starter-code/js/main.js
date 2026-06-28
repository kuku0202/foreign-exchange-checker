import { createStore } from "./store.js";
import { createActions } from "./actions.js";
import { load, save, persistableSlice } from "./persistence.js";
import { fetchCurrencies, fetchLatest, fetchRecent } from "./api.js";

import { initConverter } from "./ui/converter.js";
import { initPicker } from "./ui/picker.js";
import { initTabs } from "./ui/tabs.js";
import { initHistory } from "./ui/history.js";
import { initCompare } from "./ui/compare.js";
import { initFavorites } from "./ui/favorites.js";
import { initLog } from "./ui/log.js";
import { initTicker } from "./ui/ticker.js";

// ---- state ----
const persisted = load();
const store = createStore({
  currencies: {},
  rates: {},
  recent: null,
  base: "USD",
  send: { currency: persisted.pair.send, amount: 1000 },
  receive: { currency: persisted.pair.receive, amount: NaN },
  picker: { open: false, target: null, query: "" },
  activeTab: persisted.activeTab,
  history: { range: "1m", series: null, status: "idle" },
  favorites: persisted.favorites,
  log: persisted.log,
});

// ---- announce (screen reader live region) ----
const srStatus = document.getElementById("sr-status");
function announce(msg) {
  srStatus.textContent = "";
  // next tick so repeated identical messages are re-announced
  requestAnimationFrame(() => { srStatus.textContent = msg; });
}

const actions = createActions(store, announce);
const picker = initPicker({ store, actions });
const ctx = { store, actions, announce, openPicker: picker.open };

// ---- init UI ----
initConverter(ctx);
initTabs(ctx);
initHistory(ctx);
initCompare(ctx);
initFavorites(ctx);
initLog(ctx);
initTicker(ctx);

// ---- persistence (write-through) ----
store.subscribe((state) => save(persistableSlice(state)));

// ---- offline / stale banner ----
function showBanner(text) {
  let el = document.getElementById("data-banner");
  if (!el) {
    el = document.createElement("p");
    el.id = "data-banner";
    el.className = "banner";
    document.querySelector(".page").prepend(el);
  }
  el.textContent = text;
}

// ---- boot ----
async function boot() {
  const [cur, latest, recent] = await Promise.all([
    fetchCurrencies(),
    fetchLatest("USD"),
    fetchRecent("USD"),
  ]);

  if (cur.ok) {
    store.set({ currencies: cur.data });
    document.getElementById("currency-count").textContent = Object.keys(cur.data).length;
  }

  if (latest.ok) {
    store.set({ rates: latest.data.rates });
    if (latest.stale) showBanner(`Showing the last saved rates from ${latest.data.date} — live data is unavailable right now.`);
  } else {
    showBanner("Live exchange rates are unavailable right now. Please try again shortly.");
  }

  if (recent.ok) store.set({ recent: recent.data });
}

boot();
