// localStorage persistence for user-owned data (versioned, fault-tolerant).

const KEY = "fxchecker.v1";

const DEFAULTS = {
  favorites: [], // [{ from, to }]
  log: [],       // [{ id, ts, from, to, sendAmount, receiveAmount }]
  activeTab: "history",
  pair: { send: "USD", receive: "EUR" },
};

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULTS, ...parsed };
  } catch {
    return { ...DEFAULTS };
  }
}

export function save(slice) {
  try {
    localStorage.setItem(KEY, JSON.stringify(slice));
  } catch {
    // storage disabled or full — run in-memory only
  }
}

/** Pull just the persistable slice out of full app state. */
export function persistableSlice(state) {
  return {
    favorites: state.favorites,
    log: state.log,
    activeTab: state.activeTab,
    pair: { send: state.send.currency, receive: state.receive.currency },
  };
}
