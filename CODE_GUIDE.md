# FX Checker — Code Guide (what every function does)

Read the "Big idea" first. Once that clicks, every file is just a small piece of it.

---

## The big idea: one-way data flow

There is **one object that holds all the app's data** (the *store*). Nothing else keeps its
own copy. The whole app is a loop:

```
user does something  →  an "action" updates the store  →  the store tells everyone
                                                          →  each panel redraws itself
```

That's it. Every file below is either: the store, something that *changes* the store
(actions), something that *feeds* the store (the API), or something that *draws* a piece of
the screen from the store (the `ui/` panels). Helpers (format, rates, currencies) are pure
calculators with no memory.

```
                ┌──────────────┐
   API (api.js) │   STORE      │  ← single source of truth (store.js)
   feeds data → │  (the data)  │
                └──────┬───────┘
        actions.js     │ notifies subscribers
        change it ↑    ▼
                ui/*.js panels redraw from it
```

---

## 1. `store.js` — the data container

The heart. ~20 lines. `createStore(initial)` returns three functions:

- **`get()`** — hand me the current data object.
- **`set(patch)`** — change the data. You pass either an object to merge in, or a function
  `oldState => changes`. After merging, it calls every subscriber so the UI updates.
- **`subscribe(fn)`** — "call `fn` every time the data changes." Returns a function to stop
  listening. Every panel calls this once so it knows when to redraw.

Mental model: it's a box with a value, plus a mailing list. `set` updates the value and
emails the list.

---

## 2. `actions.js` — the only place data changes

`createActions(store, announce)` returns the verbs the UI can perform. Keeping all writes
here means there's exactly one place to look when the data changes. Each one calls
`store.set(...)` and sometimes `announce(...)` (for screen readers):

- **`setAmount(n)`** — user typed a new amount.
- **`setCurrency(target, code)`** — picked a currency for "send" or "receive".
- **`swap()`** — swap the send and receive currencies.
- **`loadPair(from, to)`** — load a saved pair back into the converter (used by Favorites).
- **`isFavorite(from, to)`** — true/false: is this pair pinned?
- **`toggleFavorite(from, to)`** — pin it if not pinned, unpin if it is.
- **`logConversion()`** — read the current pair + amount, compute the received amount, and
  add an entry to the log. (It computes the amount here on purpose — see the recursion bug
  story; derived values don't live in the store.)
- **`deleteLog(id)` / `clearLog()`** — remove one / all log entries.
- **`setTab(name)`** — switch the active tab.
- **`setRange(range)`** — change the chart's time range (1d/1w/...).
- **`nextId()`** (private) — makes a unique id for each log entry.

---

## 3. `api.js` — talking to the rate server

One module owns all network access, so caching and error handling live in one spot.

- **`getJSON(url, ttl)`** (private, the engine) — fetches a URL, but: checks an in-memory
  cache first (don't refetch the same thing within `ttl`), aborts after 8 seconds so a hung
  request can't freeze the UI, and **always returns `{ok:true, data}` or `{ok:false, error}`**
  — never throws. Callers branch on `ok`, so a network failure becomes an error state, not a
  crash.
- **`lsGet` / `lsSet`** (private) — read/write `localStorage`, wrapped so a disabled storage
  doesn't break anything.
- **`fetchCurrencies()`** — the full code→name list for the picker.
- **`fetchLatest(base, symbols?)`** — current rates from a base currency. Two extra touches:
  it **adds `USD: 1`** (or whatever base) into the rates so cross-pair math is uniform, and if
  the network fails it **falls back to the last saved rates** and flags them `stale`.
- **`fetchSeries(from, to, range)`** — the time series for the chart. Converts a range like
  `1m` into a start date, asks the server, sorts the points oldest→newest. For `1d` it keeps
  only the last two points (because the data is end-of-day — "1 day" = last close vs previous).
- **`fetchRecent(base)`** — one request for ~a week of all currencies, used to compute the
  24h change for any pair without a request per pair.
- **`isoDaysAgo(n)` / `RANGE_DAYS`** (private) — date math helpers for the ranges.

---

## 4. `rates.js` — pure money math (no state, no network)

- **`crossRate(rates, from, to)`** — given USD-based rates, how many `to` per 1 `from`. The
  trick: `rate = rates[to] / rates[from]`. Returns `NaN` if data is missing.
- **`change24h(recent, from, to)`** — percentage change between the last two days for any pair.
- **`samePair(a, b)` / `pairKey(from, to)`** — compare/identify pairs (used by favorites).

---

## 5. `format.js` — turning numbers/dates into display text (pure)

- **`parseAmount(str)`** — `"1,000.5"` → `1000.5` (strips commas/spaces). `NaN` if invalid.
- **`formatMoney(n)`** — `853.0234` → `"853.02"` (grouped, 2 decimals).
- **`formatAmountField(n)`** — what the amount input shows, e.g. `"1,000"`.
- **`formatRate(n)`** — `0.853` → `"0.8530"` (4 decimals — FX convention).
- **`formatSigned(n)`** — `0.0014` → `"+0.0014"` (keeps the sign for change values).
- **`formatPct(n)`** — `0.16` → `"+0.16%"`.
- **`formatShortDate(iso)`** — `"2026-05-14"` → `"May 14"` (chart axis labels).
- **`formatRelative(ts)`** — a timestamp → `"20m"`, `"1h"`, or `"13 May"` (log timestamps).

---

## 6. `currencies.js` — currency metadata (pure)

- **`POPULAR`** — the short list shown in the picker's "Popular" group.
- **`flagUrl(code)`** — currency code → flag image path (e.g. `USD` → `.../us.webp`). Returns
  `""` if no flag asset exists (this is the ILS-404 fix), so we show a placeholder, not a
  broken request.
- **`isPopular(code)`** — is this in the popular list?
- **`groupCurrencies(map)`** — splits all currencies into `{popular, other}`, popular in a set
  order and the rest alphabetical. Used to build the picker and compare lists.
- **`CCY_TO_COUNTRY` / `AVAILABLE_FLAGS`** (private data) — the code→country map and the set of
  flags that actually ship.

---

## 7. `persistence.js` — saving to the browser

- **`load()`** — read saved favorites, log, active tab, and last pair from `localStorage`
  (returns sensible defaults if nothing's there or storage is off).
- **`save(slice)`** — write that slice back (wrapped in try/catch so it never crashes).
- **`persistableSlice(state)`** — picks *only* the durable bits out of the full state (we don't
  persist live rates — those come fresh from the API). The `KEY` is versioned (`fxchecker.v1`)
  so the schema can change later without corrupting old data.

---

## 8. `main.js` — startup / wiring

The conductor. It runs once on load:

1. Build the starting state (with saved data merged in via `load()`).
2. Create `announce()` — writes messages into a hidden live region for screen readers.
3. Create the actions, then **initialize every `ui/` panel**, handing each the store + actions.
4. Subscribe persistence to the store (save on every change).
5. **`boot()`** — fetch currencies + latest rates + recent series in parallel, drop them into
   the store (which makes every panel redraw with real data), and show an offline banner if a
   fetch failed.
- **`showBanner(text)`** — the small "rates are stale/unavailable" message.

---

## 9. The `ui/` panels — drawing the screen

Every panel follows the **same shape**: an `init(ctx)` that (a) grabs its DOM elements,
(b) attaches event listeners that call actions, and (c) `store.subscribe(render)` so it
redraws when data changes. `render(state)` reads the store and updates its part of the page.
Most also have a private `row(...)` / `item(...)` helper that builds one list element.

- **`converter.js`** — the top card. Listeners: typing → `setAmount`, currency buttons →
  open picker, swap → `swap`, favorite → `toggleFavorite`, submit → `logConversion`.
  `render` updates the flags, the live rate line, the converted amount, and the favorite state.
  `setCcyButton` updates one currency button's flag + code.
- **`picker.js`** — the search popover. `open/close` show/hide it and manage focus (trap focus,
  Escape to close, return focus to the button). `position` places it under the clicked button.
  `renderResults` builds the grouped, filtered currency list. `optionRow`/`group` build pieces.
- **`tabs.js`** — the tab bar. `select` switches tabs; keyboard arrows move between them
  (`render` toggles which panel is visible + which tab is selected). `setBadge` shows the
  favorites/log counts.
- **`history.js`** — stats + chart. `maybeFetch` requests the series only when needed (guards
  against refetching the same pair/range). `renderStats` fills open/last/change/%. `drawChart`
  draws the Chart.js line+area. `render` shows the chart or the error state. `sign` colors a
  value green/red.
- **`compare.js`** — one row per currency for the current amount. `orderedCodes` picks/sorts
  them; `row` builds each (flag, amount, rate, pin star); `render` rebuilds the list or shows
  the empty state.
- **`favorites.js`** — the pinned pairs. `row` shows the pair + live rate + 24h change + unpin;
  clicking the row loads it into the converter; `render` lists them or shows the empty state.
- **`log.js`** — the conversion history. `row` shows time + pair + amounts + delete; `render`
  lists them, shows the count, and the empty state.
- **`ticker.js`** — the scrolling strip. `item` builds one pair; `render` builds the list once
  (and again when 24h-change data arrives) and duplicates it so the CSS scroll loops smoothly.

---

## How to trace any feature (use this in the interview)

Pick a feature and follow the loop. Example — **"I pin a favorite":**

1. I click the star → `compare.js`'s listener calls **`actions.toggleFavorite(from, to)`**.
2. `toggleFavorite` updates the `favorites` array via **`store.set`** and **`announce`**s it.
3. The store notifies subscribers. **`favorites.js`** and **`tabs.js`** (badge) re-render.
4. Persistence's subscriber **`save`**s the new favorites to `localStorage`.

Every feature is that same four-step trace. If you can narrate one, you understand the app.
