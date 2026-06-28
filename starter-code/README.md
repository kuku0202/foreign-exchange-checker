# Frontend Mentor - FX Checker solution

This is a solution to the [FX Checker challenge on Frontend Mentor](https://www.frontendmentor.io/challenges/foreign-exchange-currency-converter). Built with vanilla HTML, CSS, and JavaScript (ES modules), no framework and no build step.

## Table of contents

- [Overview](#overview)
  - [The challenge](#the-challenge)
  - [Screenshot](#screenshot)
  - [Links](#links)
- [My process](#my-process)
  - [Built with](#built-with)
  - [What I learned](#what-i-learned)
  - [Continued development](#continued-development)
  - [Useful resources](#useful-resources)
  - [AI Collaboration](#ai-collaboration)
- [Author](#author)

## Overview

### The challenge

Users can:

- **Converter** — enter an amount and convert in real time, pick send/receive currencies from a searchable picker, see the live rate (`1 USD = 0.8530 EUR`), swap currencies, favorite the pair, and log a conversion
- **Currency picker** — search by code or name, grouped into Popular / Other, with a check on the selected currency
- **Live markets ticker** — auto-scrolling pairs with rate and 24h change (pauses on hover, respects reduced-motion)
- **Rate history** — line + area chart over 1D/1W/1M/3M/1Y/5Y, with open / last / change / % change stats
- **Compare** — the send amount across many currencies at once, each pinnable to favorites
- **Favorites** — pinned pairs with live rate and 24h change; select to load back into the converter; unpin
- **Conversion log** — relative-time entries with delete-one and clear-all
- Responsive layout, full keyboard navigation, visible focus, and screen-reader announcements

### Screenshot

![FX Checker screenshot](./screenshot.jpg)

> Add your own screenshot here (the design preview lives one level up as `preview.jpg`).

### Links

- Solution URL: [Add your Frontend Mentor solution URL]
- Live Site URL: [Add your live site URL]

## My process

### Built with

- Semantic HTML5
- CSS custom properties (design tokens) with a dark/light theme seam
- CSS Grid + Flexbox, mobile-first
- Vanilla JavaScript **ES modules** — no framework, no build step
- A tiny pub/sub **store** as the single source of truth
- [Frankfurter API](https://frankfurter.dev/) for ECB end-of-day rates
- [Chart.js](https://www.chartjs.org/) for the rate-history chart (the only third-party dependency)
- `localStorage` for favorites, the conversion log, and the last active tab/pair

### Architecture

```
index.html            semantic structure
styles/               reset · tokens · base · layout · components
js/
  store.js            pub/sub state container
  actions.js          the only place user actions mutate state
  api.js              Frankfurter client (cache, timeout, stale fallback)
  rates.js            cross-pair rate + 24h change math
  format.js           number / currency / date / relative-time
  currencies.js       popular grouping + flag resolution
  persistence.js      versioned localStorage slice
  ui/                 one module per panel (converter, picker, tabs, history, compare, favorites, log, ticker)
  main.js             boot: hydrate → init → fetch
```

### What I learned

- **The data is end-of-day, not real-time.** Frankfurter serves ECB weekday closes, so "real-time as you type" is pure client-side math against the latest cached rate, and "24h change" / the 1D range mean *last close vs. previous close*. The series endpoint even clamps a weekend start date to the nearest trading day.
- **When `innerHTML` is and isn't OK.** Static panels rebuild freely, but the search field and any open popover must never be blown away mid-interaction — those use targeted updates.
- **A CSS Grid blowout.** `grid-template-columns: 1fr` wouldn't shrink below a 32px-font input's intrinsic width; `minmax(0, 1fr)` fixed the horizontal overflow.
- **Re-entrancy in a pub/sub store.** Writing a derived value back into the store from inside a render caused infinite recursion (`NaN !== NaN`); the fix was to compute the receive amount on demand instead of storing it.

```js
// cross-pair rate from a single USD-based rate map
export function crossRate(rates, from, to) {
  const rf = rates[from], rt = rates[to];
  if (!Number.isFinite(rf) || !Number.isFinite(rt) || rf === 0) return NaN;
  return rt / rf;
}
```

### Continued development

- Light theme is wired at the token level (`[data-theme]`) and just needs a toggle
- Stretch ideas: URL-persisted pair, keyboard shortcuts, CSV export, a chart hover crosshair

### Useful resources

- [Frankfurter API docs](https://frankfurter.dev/) — endpoints, history time series, no key required
- [MDN: WAI-ARIA tabs pattern](https://developer.mozilla.org/) — roving tabindex and arrow-key navigation
- [web.dev](https://web.dev) — accessibility and performance guidance

### AI Collaboration

Describe how you used AI tools on this project (what worked, what didn't).

## Author

- Frontend Mentor - [@yourusername](https://www.frontendmentor.io/profile/yourusername)
