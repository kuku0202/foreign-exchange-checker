# FX Checker — 30-Minute Walkthrough Script

A take-home presentation script. Timings are guides; the **demo runs first** so the
interviewer sees it working before you talk architecture. Cues in _italics_ are actions,
**bold** lines are roughly what to say. An appendix at the end preps likely questions.

> Setup before you start: `cd starter-code && python3 -m http.server 8000`, open
> `http://localhost:8000`, have DevTools ready, and have the Figma `preview.jpg` open in a tab
> for a side-by-side.

---

## 0:00 – 2:00 · Framing (set expectations)

**"I built FX Checker — a live currency dashboard: convert, compare, chart rate history,
pin favorites, and keep a conversion log. Rates come from the Frankfurter API, and the
user's own data lives in the browser.**

**Two framing notes before the demo. First, the stack: I deliberately stayed on vanilla
HTML, CSS, and JavaScript with ES modules — no framework, no build step. I'll explain why
that was a real decision, not a default. Second, with three hours I optimized for a working,
accessible, correct core over breadth — I'll be explicit at the end about what I consciously
cut and what I'd do next.**

**Let me show it first, then walk through how it's built."**

---

## 2:00 – 6:00 · Live demo (lead with the product)

_Drive the UI while narrating. Keep it crisp — this is the proof._

- _Type in the Send field._ **"Conversion is real-time as you type — that's pure client-side
  math against the latest rate, not a request per keystroke."**
- _Open the currency picker, search "po", pick a currency._ **"Searchable picker, grouped
  into Popular and Other, keyboard-operable, with a check on the active currency."**
- _Hit the swap button._ **"Swap flips the pair and everything recomputes."**
- _Click Favorite, then the Favorites tab._ **"Pinned pairs persist; selecting one loads it
  back into the converter."**
- _Click Log conversion, open the Log tab._ **"The log records each conversion with relative
  time; delete-one and clear-all, and it survives a refresh."** _Refresh to prove it._
- _Open History, click through 1W / 1Y._ **"Rate history with range switching — line and area
  chart, plus open/last/change stats."**
- _Open Compare._ **"One amount across every currency at once, each row pinnable."**
- _Narrow the window._ **"And it's responsive top to bottom."**

**"That's the whole surface. Now the interesting part — how it's built and what broke."**

---

## 6:00 – 11:00 · Architecture & the decisions that mattered

**"The structure is small and deliberate."** _Show the file tree._

**"There's a single source of truth — a tiny pub/sub store, about 20 lines. State changes go
in one door through an `actions` module; every UI panel is its own module that subscribes and
re-renders itself. So data flows one way: action → store → render. That's the discipline a
framework gives you for free, and I wanted to show I understand the mechanism, not just the
abstraction."**

**The three decisions I'd defend:**

1. **Vanilla over React.** **"The app is medium-complexity and the starter was plain HTML.
   A framework would've added tooling and hidden exactly the state-and-rendering mechanics
   this challenge is testing. The cost is manual DOM updates — I paid that down with the
   store pattern. If this were a team codebase that needed to scale to many contributors,
   I'd flip that call and reach for React or Web Components."**

2. **`innerHTML` vs. targeted updates.** **"For static panels — stats, empty states — I
   rebuild with templates because it's simplest. But I never do that to the search field or an
   open popover, because it destroys focus and input state mid-interaction. Knowing where the
   cheap approach is safe and where it isn't is the actual skill."**

3. **A thin API layer.** **"All network access goes through one `api` module with caching,
   an 8-second timeout via AbortController, and typed `{ok, data}` results so no rejected
   promise ever reaches a render function. Each panel has a real error state."**

---

## 11:00 – 17:00 · Three real bugs, and how I caught them (the validation story)

**"I want to spend real time here, because how I found these matters more than the fixes.
I didn't just eyeball the UI — I validated in layers: syntax-checked every module, wrote a
35-assertion harness that hits the live API and tests the pure math, then drove a headless
browser to confirm the DOM populates with zero console errors. That harness caught three bugs
I would not have seen by clicking around."**

1. **Infinite recursion in the store.** **"My converter wrote the derived 'receive amount'
   back into the store during render. On first paint there's no rate yet, so the value was
   `NaN` — and my guard was `oldValue !== newValue`, which is always true for `NaN`, because
   `NaN !== NaN`. Render → set → render, stack overflow. The headless run surfaced it
   immediately as a `RangeError`. The fix was the better design anyway: stop storing a derived
   value, and compute it on demand when logging. Derived state shouldn't live in the store."**

2. **The ticker missing its 24h change.** **"It rendered once when rates arrived, but the
   24h-change data loads a beat later, and a one-shot guard meant it never re-rendered. Fixed
   with a render key so it paints again when the second dataset lands."**

3. **A CSS Grid blowout on mobile.** **"Horizontal overflow on narrow screens. The cause:
   `grid-template-columns: 1fr` won't shrink below its content's intrinsic width, and my amount
   input is 32px font — so the track refused to get small. `minmax(0, 1fr)` lets it shrink to
   zero. Classic gotcha; I confirmed the fix by measuring `scrollWidth` against viewport width
   at several breakpoints rather than trusting a screenshot."**

**"The theme across all three: I trust validation over assumption. Two of these were invisible
to the naked eye."**

---

## 17:00 – 21:00 · Accessibility (treated as a requirement, not a polish pass)

**"The brief called accessibility out explicitly, so I built it in rather than bolting it on."**

- **"Tabs use the real ARIA tabs pattern — roving tabindex, arrow-key navigation, `aria-selected`."**
- **"The currency picker traps focus while open, closes on Escape, and returns focus to the
  trigger."**
- **"Dynamic changes go to a polite live region — the converted amount, pinning a pair,
  logging a conversion — so a screen-reader user isn't left guessing."**
- **"Focus rings are deliberately high-contrast, because weak rings disappear on a dark UI."**
- **"And the auto-scrolling ticker respects `prefers-reduced-motion` — it stops for users who
  ask for less motion."**
- **"One honest gap: I'd still want to test with an actual screen reader, not just the
  semantics, before calling it done."**

---

## 21:00 – 24:00 · The domain detail most people miss

**"Here's the thing I'm proudest of catching, because it's a correctness trap. The Frankfurter
API serves European Central Bank *end-of-day* rates — weekdays only, no intraday data.**

**That has consequences. 'Real-time as you type' can't mean live ticks — it's client-side math
on the last close. '24h change' really means last close versus the previous close. And the '1D'
chart range can't be a literal calendar day — over a weekend the previous point is two or three
days back. The API even proves it: ask for a series starting on a Saturday and it quietly
clamps the start to the prior trading day.**

**So I handle it honestly: '1D' takes the last two available data points, and a series too short
to chart degrades into the friendly error state instead of drawing a broken line. Reading the
data source's actual behavior instead of assuming it's tick-by-tick is the difference between a
demo and something correct."**

---

## 24:00 – 27:00 · What I cut, and what's next (scoping judgment)

**"With a three-hour box, I made explicit trade-offs.**

**What I deprioritized:** **"The mobile tab bar is a scrollable row rather than the collapsing
dropdown the design shows — a visual refinement, not a function. A handful of API currencies,
like the shekel, ship without a flag asset, so I render a clean placeholder rather than a broken
image. And my design tokens are read off the preview image because the Figma file needed
authentication I didn't have — they're close, and structured so correcting them is a one-file
change, not a refactor."**

**What I'd do next, in order:** **"Pull the exact Figma values. Add the light theme — it's
already wired at the token level, so it's a toggle, not a rebuild. Then the stretch goals:
URL-persisted pair for shareable links, a chart hover crosshair, and a stale-cache 'offline'
banner — I already persist the last good rates, so that one's nearly free."**

---

## 27:00 – 30:00 · Close

**"To sum up: a framework-free, accessible currency dashboard with a clean one-way data flow,
a thin resilient API layer, and a correctness story driven by layered validation that caught
three bugs I couldn't see by hand. I scoped to a solid, honest core and I know exactly what the
next hour buys.**

**I'd love to dig into any part of it — the state model, the accessibility work, or the data
handling. What would you like to look at?"**

---

## Appendix · Likely questions & crisp answers

- **"Why no framework — wouldn't React be faster?"** _For this scope and an existing static
  starter, the framework's main win (state/render) was the exact thing under test. For a
  multi-person, growing codebase I'd choose React. It's a context call, not a religion._

- **"How does the store scale?"** _Fine to a point. The next step is selector-based subscriptions
  so panels only re-render on relevant slices, or a Proxy/signals approach for fine-grained
  reactivity. I'd add that when re-render cost shows up in a profile, not before._

- **"Is re-rendering whole lists a performance problem?"** _For ~30 rows, no. If lists grew, I'd
  move to keyed diffing — patch by a stable key instead of rebuilding — which I already do
  conceptually for the focus-sensitive bits._

- **"How do you test this?"** _Pure functions and the API client are unit-tested headless today.
  Next I'd add DOM-level tests with Playwright for the flows — open picker, swap, log, persist —
  and an axe accessibility assertion in CI._

- **"What about API rate limits / failure?"** _Frankfurter has none, but I still cache, time out,
  and fall back to the last persisted rates with an out-of-date banner. The app degrades instead
  of breaking._

- **"What's the weakest part?"** _The tokens aren't pixel-exact to Figma yet, and I've validated
  accessibility semantically but not with a live screen reader. Both are known and bounded._

- **"What would you refactor first with more time?"** _Selector-based store subscriptions, and
  extracting the row-rendering into one shared list component — compare/favorites/log repeat a
  pattern I'd DRY up._
