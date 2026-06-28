# FX Checker — Build Specification

A full, executable implementation spec for the Frontend Mentor **FX Checker** challenge,
written for a **vanilla HTML / CSS / JS** build with no framework and no build step.

This document is prescriptive — follow it top to bottom and you have a complete app —
but at every significant fork it first lays out the candidate approaches and their
trade-offs, then commits to one. Where you disagree with a chosen trade-off, the
alternatives are documented so you can swap deliberately.

> **Relationship to `AGENTS.md`.** `AGENTS.md` governs the *interactive tone* an AI
> assistant should take while pairing with you (discuss, hint, don't hand over finished
> code). This file is the opposite artifact on purpose: a concrete build plan you asked
> for, so you can execute the project end to end. Use `AGENTS.md` when you want to be
> taught; use this when you want the blueprint. The two are complementary — this spec
> still *explains the reasoning* behind each decision rather than asserting it, which is
> the part of the `AGENTS.md` spirit worth keeping.

---

## 0. Reference summary

- **What you're building:** a dark-themed currency dashboard — converter, live-markets
  ticker, rate-history chart, multi-currency compare, pinned favorites, conversion log.
- **Data source:** [Frankfurter API](https://frankfurter.dev/) — free, no key, CORS-enabled,
  ECB end-of-day rates. User data (favorites, log, last tab) lives in `localStorage`.
- **Given to you:** `starter-code/index.html` (unstructured static copy with `Dynamic:`
  markers), all icons/flags as optimized assets, the JetBrains Mono variable font, the
  Figma design, `preview.jpg`.
- **Hard rules:** keep the `.gitignore` files; never commit the `.fig`; apply uppercase
  labels with `text-transform`, not capital letters in markup (screen-reader friendliness).

---

## 1. Tech stack & rationale

**Decision: vanilla HTML5 + CSS (custom properties) + JavaScript ES modules. No bundler.**

Approaches considered:

- **Vanilla + ES modules (chosen).** Matches the starter and the no-build static deploy the
  challenge expects. Forces you to own state and rendering, which is the strongest
  "fundamentals" portfolio signal. Cost: you hand-write a small render-on-change loop.
- **React + Vite (rejected for this build).** Less state glue, but a toolchain to set up,
  diverges from the starter markup, and hides the very mechanics this challenge is meant to
  demonstrate.
- **Web Components (viable alternative).** Native encapsulation and a component model with no
  framework. Reasonable here; rejected only because the ceremony (`customElements`, shadow
  DOM styling) outweighs the benefit at this app's size. Revisit if the codebase grows.

The one real cost of vanilla — manual DOM updates — is handled by the render pattern in §5.

**Allowed third-party code:** exactly one charting library (§11). Everything else is yours.
Keep dependencies to zero where practical; load the chart lib from a CDN with
`<script type="module">` import or a pinned `<script>` tag so there's still no build step.

---

## 2. Project structure

```
fx-checker/
├── index.html                 # built up from the starter copy
├── styles/
│   ├── reset.css              # small modern reset
│   ├── tokens.css             # design-system custom properties (§4)
│   ├── base.css               # element + typography defaults
│   ├── layout.css             # page grid, header, responsive breakpoints
│   └── components.css         # converter, picker, tabs, ticker, chart, lists, states
├── js/
│   ├── main.js                # entry point: boot sequence, wires modules to the store
│   ├── store.js               # state container + pub/sub (§5)
│   ├── api.js                 # Frankfurter client + cache + errors (§3)
│   ├── format.js              # number/currency/date/relative-time formatters
│   ├── persistence.js         # localStorage read/write, schema versioning (§6)
│   ├── currencies.js          # popular list, flag lookup, code→name helpers
│   └── ui/
│       ├── ticker.js
│       ├── converter.js
│       ├── picker.js          # currency picker popover
│       ├── tabs.js
│       ├── history.js         # stats + chart wiring
│       ├── compare.js
│       ├── favorites.js
│       └── log.js
└── assets/                    # provided — flags, icons, logo, font (unchanged)
```

**Trade-off — one big `main.js` vs. per-feature modules (chosen).** A single file is faster
to start but becomes a merge/readability problem and hides boundaries. Per-feature `ui/`
modules each export an `init(root, store)` and a `render(state)` so responsibilities stay
obvious and each panel is testable in isolation. This is the maintainability call an
employer will look for.

**Trade-off — CSS in one file vs. split (chosen split).** Split by concern (tokens / base /
layout / components) keeps the cascade legible and mirrors how design systems are organized.
If you prefer a single file for zero extra HTTP requests on a static host, concatenate at the
end; during development keep them split. Either way, **tokens come first** so everything
downstream can reference the variables.

---

## 3. API layer (`api.js`)

Frankfurter endpoints in play:

| Need | Endpoint |
|---|---|
| Currency list for the picker | `GET /v2/currencies` |
| All rates from a base (converter, ticker, compare) | `GET /v2/latest?base=USD` |
| Single pair (light lookup) | `GET /v2/latest?base=USD&symbols=EUR` |
| Time series for the chart | `GET /v2/{start}..{end}?base=USD&symbols=EUR` |

> Base URL: `https://api.frankfurter.dev/v1` is the documented host. Confirm the exact base
> path against the live docs before wiring (the challenge README writes endpoints as `/v2/…`;
> use whatever the current docs specify and centralize it as one `BASE` constant here).

**Data caveat you must design around (important).** Frankfurter serves **ECB end-of-day**
rates — weekdays only, no intraday. Consequences:
- "Real-time as you type" conversion is **pure client-side math** against the latest cached
  rate, not a request per keystroke.
- "24h change" and the **1D** chart range mean *latest close vs. previous close*. Over a
  weekend/holiday the "previous" point may be 2–3 days back. Compute change from the two most
  recent available data points, not a naive calendar day. Surface this honestly in the UI
  copy if a range returns a single point.

**Module shape:**

```
fetchCurrencies()                  -> { USD: "United States Dollar", ... }   (cached for session)
fetchLatest(base, symbols?)        -> { base, date, rates: {CODE: number} }
fetchSeries(base, symbol, range)   -> { base, symbol, points: [{date, rate}] }  (range = '1d'|'1w'|...)
```

`fetchSeries` translates a UI range token into a `{start}..{end}` window (compute `start`
from today minus the range; `5Y` ≈ today − 5 years). End date can be omitted to mean "today".

**Caching & resilience — approaches:**

- **No cache (rejected).** Simplest, but re-fetches identical data on every tab switch and
  hammers nothing useful.
- **In-memory cache keyed by request (chosen baseline).** A `Map` of `url -> {data, ts}` with
  a short TTL (e.g. 10 min for `latest`, longer for `currencies` which is effectively static
  for a session). Cheap, removes redundant calls.
- **`localStorage` cache + stale-fallback (chosen for `latest`, recommended stretch).** Persist
  the last successful `latest` payload. On a failed fetch, fall back to it and show an
  "out-of-date" banner (this is also a listed stretch goal — wiring the cache now makes it
  free). Decide the TTL trade-off explicitly: longer TTL = fewer requests but staler numbers.

**Error handling:** wrap fetches in `try/catch`; return a typed result so callers can branch:
`{ ok: true, data }` or `{ ok: false, error }`. Never let a rejected promise reach a render
function — each panel has an error/empty state (§9). Add a small timeout (e.g. `AbortController`
at ~8s) so a hung network shows the error state instead of a spinner forever.

---

## 4. Design system / tokens (`tokens.css`)

Extract exact values from the Figma file — the design system page lists colors, type, and
spacing. The values below are **read off the preview as a starting point; verify each against
Figma and correct.** Put them all in `:root` as custom properties so theming (the light-mode
stretch goal) is a variable swap, not a refactor.

```css
:root {
  /* surfaces (dark-first) */
  --bg:            #0a0b0d;   /* page */
  --surface:       #141518;   /* cards */
  --surface-2:     #1c1e22;   /* inset rows, inputs */
  --border:        #26282d;

  /* text */
  --text:          #f4f5f6;
  --text-muted:    #9aa0a6;
  --text-dim:      #6b7177;

  /* accent + semantics */
  --accent:        #c4f546;   /* lime: brand, active states, primary numbers */
  --accent-ink:    #0a0b0d;   /* text on accent */
  --pos:           #4ade80;   /* gains */
  --neg:           #ef5350;   /* losses */

  /* type */
  --font: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;

  /* spacing scale (verify) */
  --sp-1: 4px; --sp-2: 8px; --sp-3: 12px; --sp-4: 16px;
  --sp-5: 24px; --sp-6: 32px; --sp-7: 48px;

  /* radii, focus */
  --radius:    12px;
  --radius-sm: 8px;
  --focus:     2px solid var(--accent);
  --focus-offset: 2px;
}
```

**Trade-off — class-toggle vs. `data-theme` for light mode (do this now even if you build
light later).** Define semantic tokens (`--bg`, `--text`, …) rather than literal colors in
components, and override them under `[data-theme="light"]`. Choosing `data-theme` over a bare
class reads more semantically and pairs naturally with `prefers-color-scheme` for the default.
Cost: one extra attribute. Worth it.

**Font:** either link Google Fonts or self-host the provided
`assets/fonts/jetbrains-mono/jetbrains-mono-variable.ttf` via `@font-face` with
`font-display: swap`. Self-hosting avoids a third-party request and a layout-shift flash —
prefer it for a portfolio piece, and it works offline.

---

## 5. State & rendering (`store.js`)

**State shape (single source of truth):**

```js
const state = {
  currencies: {},            // code -> name   (from API)
  rates: {},                 // code -> rate from current base (from API /latest)
  base: 'USD',
  send:    { currency: 'USD', amount: 1000 },
  receive: { currency: 'EUR' },
  picker:  { open: false, target: null, query: '' },   // target: 'send'|'receive'
  activeTab: 'history',      // persisted
  history: { range: '1m', series: null, status: 'idle' }, // status: idle|loading|ok|error
  favorites: [],             // [{ from, to }]            persisted
  log: [],                   // [{ id, ts, from, to, sendAmount, receiveAmount }] persisted
  ticker: [],                // [{ pair, rate, change24h }]
  status: { latest: 'idle' },
};
```

**Pattern decision — pub/sub store with full re-render of dirty panels.**

Approaches:

- **Direct DOM mutation everywhere (rejected).** Fast to type, but state and view drift; you
  end up chasing "this number didn't update" bugs. This is exactly the failure mode the
  starter's `Dynamic:` comments hint at.
- **Tiny pub/sub store + per-panel render (chosen).** `store.get()`, `store.set(patch)`,
  `store.subscribe(fn)`. On `set`, shallow-merge and notify. Each `ui/*` module subscribes and
  re-renders its own subtree from state. Predictable, debuggable, framework-free.
- **Reactive proxy / signals (viable, more advanced).** A `Proxy`-based reactive store auto-
  tracks reads. Elegant but more machinery than this app needs; mention it in your README as a
  considered alternative.

**Render cost trade-off — `innerHTML` vs. node reconciliation.**
- `innerHTML = template(state)` is simple and fine for *static-ish* panels (stats, empty
  states). But it **destroys focus and input state** — never use it on the search field, the
  amount input, or any open popover while the user is typing.
- For lists that change item-by-item (log, favorites, compare, picker results), prefer keyed
  updates: build rows once, then add/remove/patch by a stable key (`from→to`, log `id`). This
  preserves focus and avoids flicker. A minimal helper that diffs an array against existing
  `data-key` nodes is enough — you don't need a vdom.

Document this split in the README; "I knew when `innerHTML` was acceptable and when it wasn't"
is a senior-sounding distinction.

**Boot sequence (`main.js`):**
1. Load persisted slice (`favorites`, `log`, `activeTab`, last pair) and hydrate state.
2. `init(root, store)` every `ui/*` module (attaches listeners, first render from state).
3. Fetch `currencies` and `latest(base)` in parallel; on success patch state → panels react.
4. Kick off the active tab's data (e.g. history series for the current range) lazily.

---

## 6. Persistence (`persistence.js`)

Persist only user-owned, durable data: `favorites`, `log`, `activeTab`, and the last active
pair. **Do not** persist live rates in the user-data store (that's the API cache's job, §3).

```
KEY = 'fxchecker.v1'
load()  -> { favorites, log, activeTab, pair } | defaults
save(slice)   // called on any mutation to those slices
```

**Trade-off — write-through on every change vs. debounced batch.** Write-through is simplest
and these payloads are tiny, so choose it; reach for a debounce only if profiling shows churn.
**Version the key** (`.v1`) so a future schema change can migrate instead of corrupting old
data — cheap insurance, and a detail reviewers notice.

Edge cases: `localStorage` can be disabled/full (private mode, quotas). Wrap reads/writes in
`try/catch`; on failure, run in-memory only and don't crash. A user with storage off should
still get a working (just non-persistent) app.

---

## 7. Build phases (milestones)

Build in this order; each phase is shippable and testable before the next. Don't start CSS
polish until the HTML structure of a section is right (the challenge's own suggested workflow).

1. **Skeleton & tokens.** Restructure the starter copy into semantic HTML (§8). Wire
   `tokens.css` + reset + base typography. No JS yet. Page should look roughly laid out.
2. **API + store.** Implement `api.js`, `store.js`, `format.js`. Fetch currencies + latest;
   log to console; confirm shapes. No UI binding yet beyond a smoke test.
3. **Converter + currency picker.** The core loop: type amount → live convert; pick/swap
   currencies; show the live rate line. Picker search + groups + selected check.
4. **Tabs + persistence.** Tab switching (accessible, §10), persist active tab; hydrate on
   load.
5. **History (stats + chart).** Range selector → fetch series → stats (open/last/change/%);
   render chart via the library (§11); empty/error state.
6. **Compare.** Send amount across currencies; pin/unpin wired to favorites; empty state.
7. **Favorites.** Pinned list with live rate + 24h change; load-into-converter on select;
   unpin; empty state.
8. **Log.** Log conversion writes an entry; relative-time render; delete one; clear all; empty
   state.
9. **Ticker.** Auto-scroll marquee of pairs; pause on hover; up/down coloring.
10. **A11y pass + responsive pass + states audit.** §9, §10, §12.
11. **README + screenshot + deploy.** §13–14.

---

## 8. HTML structure guidance

Turn the flat starter copy into semantic landmarks. Key calls:

- **Header:** `<header>` with the logo (`<img alt="FX Checker">`) and the
  "[n] Currencies · EOD · ECB data" status line.
- **Ticker:** a labelled region (`<section aria-label="Live markets">`). The scrolling list is
  a `<ul>`; each pair an `<li>`. The auto-scroll is decorative motion — see §10 for the
  reduced-motion requirement.
- **Converter:** a `<form>` (so Enter/submit semantics work). Amount is `<input
  type="text" inputmode="decimal">` (not `type="number"` — see trade-off below). Each currency
  button is a `<button aria-haspopup="listbox" aria-expanded>` that opens the picker.
- **Currency picker:** a popover. Approaches: the native **Popover API**
  (`popover` attribute) is the modern, accessible-by-default choice (top-layer, light-dismiss);
  fall back to a manually managed absolutely-positioned `<div>` if you need wider browser
  support. Inside, use a `role="listbox"` with `role="option"` rows, or a filtered `<ul>` of
  buttons — pick one accessibility pattern and implement it fully (half a listbox is worse than
  a clean button list).
- **Tabs:** the WAI-ARIA tabs pattern — `role="tablist"` / `role="tab"` /
  `role="tabpanel"`, `aria-selected`, roving tabindex, arrow-key navigation. On mobile these
  collapse into a `<select>`-style dropdown (still a real `<select>` for free a11y, or a
  disclosure menu — trade-off: native select = zero a11y work but less styleable).
- **Lists (compare / favorites / log):** real `<ul>`/`<li>`. Each interactive control (star,
  delete, select-row) is a `<button>` with an accessible name.

**Trade-off — `type="number"` vs. `type="text" inputmode="decimal"` for the amount.**
`type="number"` gives you a numeric keypad and built-in validation but brings spinner UI,
locale/grouping headaches (it won't accept `1,000`), and inconsistent caret behavior. The
common production choice is `type="text"` + `inputmode="decimal"` + your own parse/format, so
you control grouping (`1,000`) and validation. Choose that; sanitize input to a number in JS.

---

## 9. Empty & error states (don't skip)

Each must be a real state the UI can enter, not just static copy:

- **Empty favorites** → prompt to pin a pair (not an empty list).
- **Empty log** → explain conversions are recorded on "Log conversion".
- **Empty compare** → when send amount is blank/0, prompt to enter an amount.
- **Chart error / no data** → friendly "couldn't load rate history for [pair]" message;
  interpolate the active pair. Also covers the single-data-point weekend case (§3) — treat a
  series too short to chart as this state.

Each panel's `render(state)` chooses among: loading / empty / error / data. Centralize that
branch at the top of each render function so it's obvious and exhaustive.

---

## 10. Accessibility spec (core requirement, not an add-on)

This is graded territory for the challenge. Concrete checklist:

- **Keyboard:** every interactive element reachable and operable — pickers, swap, tabs, chart
  range buttons, favorite/pin toggles, log delete/clear. Test the whole app with the mouse
  unplugged.
- **Focus styles:** visible, high-contrast focus rings. Dark UI hides weak rings — use the
  `--focus` token with `:focus-visible` and an offset so it reads against dark surfaces.
- **Focus management:** opening the picker moves focus into it; Escape closes and returns focus
  to the trigger; focus is trapped while open; the rest of the page is inert/`aria-hidden`
  while a modal-like popover is open.
- **Tabs:** arrow-key navigation per the ARIA tabs pattern; `aria-selected`; panels labelled by
  their tab.
- **Live regions:** announce dynamic changes with `aria-live="polite"` — the converted receive
  amount updating, a pair being pinned/unpinned, a conversion being logged, the rate line
  changing. Don't over-announce; one polite region per concern.
- **Reduced motion:** the ticker marquee and chart transitions must respect
  `@media (prefers-reduced-motion: reduce)` — pause/disable the auto-scroll and drop nonessential
  transitions.
- **Semantics over ARIA:** prefer real `<button>`/`<ul>`/`<select>`; add ARIA only where HTML
  can't express the relationship (tabs, listbox). ARIA on top of wrong semantics is worse than
  none.

Test with keyboard and at least one screen reader (VoiceOver / NVDA), plus an axe/Lighthouse
pass before submission.

---

## 11. Charting — library choice

**Decision: use a library (per your call), and the recommended pick is a lightweight, canvas-
or-SVG line/area lib.** Trade-offs among the realistic candidates:

- **Chart.js** — batteries-included, easy area/line, good docs, sensible defaults. Heaviest of
  the three (~tens of KB) and canvas-based (harder to style to pixel-exact Figma, but fine).
  Best if you want it working fast.
- **uPlot** — tiny (~40KB → very small footprint), extremely fast for time series, but lower-
  level: you style and configure more yourself. Best fit *if* you want a tiny dependency and
  are comfortable wiring axes/gradients.
- **ApexCharts / Recharts (Recharts is React-only — excluded here).** ApexCharts is featureful
  with nice gradients out of the box but larger; viable if you want the gradient area look with
  minimal effort.

**Recommendation:** start with **Chart.js** for speed (line dataset + `fill` for the area +
a vertical gradient to match the lime fill in the design), and note uPlot as the swap if bundle
size matters to you. Wrap whichever you choose behind `history.js` so the rest of the app only
calls `renderChart(el, points, opts)` / `destroyChart()` — that wrapper is what lets you change
libraries later without touching anything else (a deliberate seam worth calling out in the
README).

Chart must show: line + filled area, Y-axis high/mid/low labels, X-axis date labels, and update
on range change. Stretch: hover crosshair with exact date/rate (listed bonus).

---

## 12. Responsive layout

- **Approach:** mobile-first. Author base styles for narrow screens, layer
  `min-width` media queries up. The challenge expects a different layout per screen size.
- The desktop reference (preview.jpg) is a wide single-column dashboard; on mobile the
  converter stacks (send above receive with the swap control between), the ticker stays a
  horizontal scroller, and the **tabs collapse into a dropdown** (§8).
- Use CSS Grid for the page/converter regions and Flexbox for row-level alignment — pick per
  axis-count (Grid for 2D card layouts, Flex for 1D rows). Don't force one tool everywhere.
- Verify the exact breakpoints and paddings in Figma rather than guessing; encode spacing with
  the `--sp-*` tokens so it stays consistent.

---

## 13. README & submission

A complete README is **required** for the hackathon entry. Use `README-template.md` as the
base. Fill in: overview, screenshot, live + repo links, **Built with** (vanilla HTML/CSS/JS,
custom properties, Frankfurter API, your chart lib), **What I learned** (call out the
`innerHTML`-vs-keyed-update decision, the EOD-data caveat handling, the picker a11y pattern),
**Continued development**, **Useful resources**, and the **AI Collaboration** section (be honest
about how you used assistants). Replace every "Note:" placeholder.

Submission = (1) submit on the Frontend Mentor platform, then (2) share the solution-page link
in the Discord `#hackathon-submissions` FX Checker thread.

---

## 14. Deployment

Static host, no build: **GitHub Pages**, **Vercel**, or **Netlify**. Push the renamed
`starter-code` as a public repo (keep the `.gitignore` files; the `.fig` stays out). Confirm the
font path and asset paths are relative so they resolve on the host's subpath.

---

## 15. Definition of done (acceptance checklist)

Converter
- [ ] Amount converts live as you type (client-side math, grouped formatting like `1,000`)
- [ ] Send/receive pickers open, search by code or name, show Popular/Other groups + selected check
- [ ] Live rate line renders, e.g. `1 USD = 0.8530 EUR`
- [ ] Swap button exchanges send/receive and updates everything
- [ ] Favorite toggle reflects pinned state; Log conversion writes an entry

Ticker
- [ ] Auto-scrolls, pauses on hover, respects reduced-motion; up/down colored correctly

History
- [ ] 1D/1W/1M/3M/1Y/5Y switch the series; open/last/change/%change correct and color-signed
- [ ] Chart shows line + area + axes; error/empty state on failure or too-short series

Compare
- [ ] Send amount across multiple currencies with reference rate; pin/unpin → favorites; empty state

Favorites
- [ ] Pinned pairs show live rate + 24h change; selecting a row loads it into the converter; unpin works; empty state

Log
- [ ] Entries show relative time + pair + amounts; delete one; clear all; empty state; persists across reloads

Cross-cutting
- [ ] Responsive at mobile / tablet / desktop matching Figma
- [ ] Full keyboard operability + visible focus everywhere
- [ ] Live-region announcements for converted amount, pin, log
- [ ] Active tab + favorites + log persist in `localStorage` (and survive storage being disabled)
- [ ] Lighthouse/axe a11y pass; tested with a screen reader

---

## 16. Stretch goals (after DoD)

Light theme (token swap is already set up), URL-persisted pair (bookmarkable), keyboard
shortcuts (focus search / swap / change range), CSV export of the log, chart hover crosshair,
and the stale-cache "out-of-date" banner (the §3 cache makes this nearly free). Pick the ones
that show range without risking the core; ship the core first.
```
