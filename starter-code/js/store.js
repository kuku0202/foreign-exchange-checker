// Minimal pub/sub store: single source of truth, shallow-merge updates.

export function createStore(initial) {
  let state = initial;
  const subs = new Set();

  function get() {
    return state;
  }

  function set(patch) {
    const next = typeof patch === "function" ? patch(state) : patch;
    state = { ...state, ...next };
    for (const fn of subs) fn(state);
  }

  function subscribe(fn) {
    subs.add(fn);
    return () => subs.delete(fn);
  }

  return { get, set, subscribe };
}
