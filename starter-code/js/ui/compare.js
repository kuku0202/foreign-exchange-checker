import { crossRate } from "../rates.js";
import { flagUrl, groupCurrencies } from "../currencies.js";
import { formatMoney, formatRate } from "../format.js";

export function initCompare(ctx) {
  const { store, actions } = ctx;
  const list = document.getElementById("compare-list");
  const empty = document.getElementById("compare-empty");
  const summary = document.getElementById("compare-summary");
  const countEl = document.getElementById("compare-count");

  function orderedCodes(currencies, exclude) {
    const { popular, other } = groupCurrencies(currencies);
    return [...popular, ...other].map((c) => c.code).filter((c) => c !== exclude);
  }

  function row(code, name, converted, rate, pinned, from) {
    const li = document.createElement("li");
    li.className = "row";
    const url = flagUrl(code);
    li.innerHTML = `
      ${url ? `<img class="row__flag" src="${url}" alt="" width="24" height="24" onerror="this.style.visibility='hidden'">` : `<span class="row__flag"></span>`}
      <span class="row__main">
        <span class="row__title">${code}</span>
        <span class="row__sub">${name}</span>
      </span>
      <span class="row__end">
        <span class="row__value">${formatMoney(converted)}</span>
        <span class="row__rate">@ ${formatRate(rate)}</span>
      </span>`;
    const star = document.createElement("button");
    star.type = "button";
    star.className = "row__btn";
    star.setAttribute("aria-pressed", String(pinned));
    star.setAttribute("aria-label", pinned ? `Unpin ${from} to ${code}` : `Pin ${from} to ${code}`);
    star.innerHTML = `<img src="./assets/images/icon-star${pinned ? "-filled" : ""}.svg" alt="" width="18" height="18">`;
    star.addEventListener("click", () => actions.toggleFavorite(from, code));
    li.append(star);
    return li;
  }

  function render(state) {
    if (state.activeTab !== "compare") return;
    const { send, rates, currencies, favorites } = state;
    const amount = send.amount;
    const haveRates = Object.keys(rates).length > 0;

    if (!Number.isFinite(amount) || amount <= 0 || !haveRates) {
      list.replaceChildren();
      empty.hidden = false;
      summary.textContent = "–";
      countEl.textContent = "0 pairs";
      return;
    }
    empty.hidden = true;
    const codes = orderedCodes(currencies, send.currency);
    summary.textContent = `${formatMoney(amount)} from ${send.currency}`;
    countEl.textContent = `${codes.length} pairs`;

    const frag = document.createDocumentFragment();
    codes.forEach((code) => {
      const rate = crossRate(rates, send.currency, code);
      if (!Number.isFinite(rate)) return;
      const pinned = favorites.some((p) => p.from === send.currency && p.to === code);
      frag.append(row(code, currencies[code], amount * rate, rate, pinned, send.currency));
    });
    list.replaceChildren(frag);
  }

  store.subscribe(render);
  render(store.get());
}
