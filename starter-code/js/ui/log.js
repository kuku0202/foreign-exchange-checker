import { formatMoney, formatRelative } from "../format.js";

export function initLog(ctx) {
  const { store, actions } = ctx;
  const list = document.getElementById("log-list");
  const empty = document.getElementById("log-empty");
  const countEl = document.getElementById("log-count");
  const clearBtn = document.getElementById("log-clear");

  clearBtn.addEventListener("click", () => actions.clearLog());

  function row(entry) {
    const li = document.createElement("li");
    li.className = "row";
    li.innerHTML = `
      <span class="row__sub" style="width:3.5em">${formatRelative(entry.ts)}</span>
      <span class="row__main">
        <span class="row__title">${entry.from} → ${entry.to}</span>
        <span class="row__sub">${formatMoney(entry.sendAmount)} ${entry.from}</span>
      </span>
      <span class="row__end">
        <span class="row__value">${formatMoney(entry.receiveAmount)}</span>
        <span class="row__rate">${entry.to}</span>
      </span>`;
    const del = document.createElement("button");
    del.type = "button";
    del.className = "row__btn";
    del.setAttribute("aria-label", `Delete ${entry.from} to ${entry.to} log entry`);
    del.innerHTML = `<img src="./assets/images/icon-delete.svg" alt="" width="18" height="18">`;
    del.addEventListener("click", () => actions.deleteLog(entry.id));
    li.append(del);
    return li;
  }

  function render(state) {
    if (state.activeTab !== "log") return;
    const { log } = state;
    countEl.textContent = `${log.length} logged`;
    clearBtn.hidden = log.length === 0;

    if (!log.length) {
      list.replaceChildren();
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    const frag = document.createDocumentFragment();
    log.forEach((e) => frag.append(row(e)));
    list.replaceChildren(frag);
  }

  store.subscribe(render);
  render(store.get());
}
