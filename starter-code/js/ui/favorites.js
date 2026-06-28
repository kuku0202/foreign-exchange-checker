import { crossRate, change24h } from "../rates.js";
import { formatRate, formatPct } from "../format.js";

export function initFavorites(ctx) {
  const { store, actions } = ctx;
  const list = document.getElementById("favorites-list");
  const empty = document.getElementById("favorites-empty");
  const countEl = document.getElementById("favorites-count");

  function row(fav, rate, chg) {
    const li = document.createElement("li");
    li.className = "row";

    const select = document.createElement("button");
    select.type = "button";
    select.className = "row__select";
    select.setAttribute("aria-label", `Load ${fav.from} to ${fav.to} into the converter`);
    const chgClass = chg > 0 ? "pos" : chg < 0 ? "neg" : "dim";
    const chgText = Number.isFinite(chg) ? `${chg >= 0 ? "▲" : "▼"} ${formatPct(chg)}` : "–";
    select.innerHTML = `
      <span class="row__main">
        <span class="row__title">${fav.from} → ${fav.to}</span>
        <span class="row__sub">24h <span class="${chgClass}">${chgText}</span></span>
      </span>
      <span class="row__end">
        <span class="row__value">${formatRate(rate)}</span>
        <span class="row__rate">1 ${fav.from}</span>
      </span>`;
    select.addEventListener("click", () => actions.loadPair(fav.from, fav.to));

    const star = document.createElement("button");
    star.type = "button";
    star.className = "row__btn";
    star.setAttribute("aria-label", `Unpin ${fav.from} to ${fav.to}`);
    star.innerHTML = `<img src="./assets/images/icon-star-filled.svg" alt="" width="18" height="18">`;
    star.addEventListener("click", () => actions.toggleFavorite(fav.from, fav.to));

    li.append(select, star);
    return li;
  }

  function render(state) {
    if (state.activeTab !== "favorites") return;
    const { favorites, rates, recent } = state;
    countEl.textContent = `${favorites.length} favorite${favorites.length === 1 ? "" : "s"}`;

    if (!favorites.length) {
      list.replaceChildren();
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    const frag = document.createDocumentFragment();
    favorites.forEach((fav) => {
      const rate = crossRate(rates, fav.from, fav.to);
      const chg = recent ? change24h(recent, fav.from, fav.to) : NaN;
      frag.append(row(fav, rate, chg));
    });
    list.replaceChildren(frag);
  }

  store.subscribe(render);
  render(store.get());
}
