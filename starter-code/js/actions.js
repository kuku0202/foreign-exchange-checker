// Business logic: the only place that mutates the store for user actions.
import { samePair, crossRate } from "./rates.js";

let idSeq = 0;
function nextId() {
  return `${Date.now().toString(36)}-${(idSeq++).toString(36)}`;
}

export function createActions(store, announce) {
  const setSend = (currency) => store.set((s) => ({ send: { ...s.send, currency } }));
  const setReceive = (currency) => store.set((s) => ({ receive: { ...s.receive, currency } }));

  return {
    setAmount(amount) {
      store.set((s) => ({ send: { ...s.send, amount } }));
    },

    setCurrency(target, currency) {
      if (target === "send") setSend(currency);
      else setReceive(currency);
    },

    swap() {
      store.set((s) => ({
        send: { ...s.send, currency: s.receive.currency },
        receive: { ...s.receive, currency: s.send.currency },
      }));
      announce("Swapped send and receive currencies");
    },

    loadPair(from, to) {
      setSend(from);
      setReceive(to);
      store.set({ activeTab: "history" });
      announce(`Loaded ${from} to ${to} into the converter`);
    },

    isFavorite(from, to) {
      return store.get().favorites.some((p) => samePair(p, { from, to }));
    },

    toggleFavorite(from, to) {
      const s = store.get();
      const exists = s.favorites.some((p) => samePair(p, { from, to }));
      const favorites = exists
        ? s.favorites.filter((p) => !samePair(p, { from, to }))
        : [...s.favorites, { from, to }];
      store.set({ favorites });
      announce(exists ? `Unpinned ${from} to ${to}` : `Pinned ${from} to ${to}`);
    },

    logConversion() {
      const s = store.get();
      const rate = crossRate(s.rates, s.send.currency, s.receive.currency);
      const receiveAmount =
        Number.isFinite(rate) && Number.isFinite(s.send.amount) ? s.send.amount * rate : NaN;
      const entry = {
        id: nextId(),
        ts: Date.now(),
        from: s.send.currency,
        to: s.receive.currency,
        sendAmount: s.send.amount,
        receiveAmount,
      };
      store.set({ log: [entry, ...s.log] });
      announce(`Logged ${s.send.currency} to ${s.receive.currency} conversion`);
    },

    deleteLog(id) {
      store.set((s) => ({ log: s.log.filter((e) => e.id !== id) }));
    },

    clearLog() {
      store.set({ log: [] });
      announce("Cleared the conversion log");
    },

    setTab(tab) {
      store.set({ activeTab: tab });
    },

    setRange(range) {
      store.set((s) => ({ history: { ...s.history, range } }));
    },
  };
}
