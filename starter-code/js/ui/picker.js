import { flagUrl, groupCurrencies } from "../currencies.js";

export function initPicker(ctx) {
  const { store, actions } = ctx;

  const picker = document.getElementById("picker");
  const search = document.getElementById("picker-search");
  const results = document.getElementById("picker-results");
  let anchor = null;

  function open(target, anchorEl) {
    anchor = anchorEl;
    store.set((s) => ({ picker: { open: true, target, query: "" } }));
    search.value = "";
    position(anchorEl);
    picker.hidden = false;
    anchorEl.setAttribute("aria-expanded", "true");
    renderResults();
    search.focus();
    document.addEventListener("click", onDocClick, true);
    document.addEventListener("keydown", onKeydown, true);
  }

  function close() {
    if (picker.hidden) return;
    picker.hidden = true;
    store.set((s) => ({ picker: { ...s.picker, open: false } }));
    document.removeEventListener("click", onDocClick, true);
    document.removeEventListener("keydown", onKeydown, true);
    if (anchor) { anchor.setAttribute("aria-expanded", "false"); anchor.focus(); }
  }

  function position(anchorEl) {
    const r = anchorEl.getBoundingClientRect();
    const top = r.bottom + window.scrollY + 8;
    let left = r.left + window.scrollX;
    const width = Math.min(360, window.innerWidth - 32);
    if (left + width > window.innerWidth - 16) left = window.innerWidth - 16 - width;
    picker.style.top = `${top}px`;
    picker.style.left = `${Math.max(16, left)}px`;
  }

  function onDocClick(e) {
    if (!picker.contains(e.target) && e.target !== anchor && !anchor?.contains(e.target)) close();
  }

  function onKeydown(e) {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key === "Tab") trapFocus(e);
  }

  function trapFocus(e) {
    const focusable = picker.querySelectorAll("input, button");
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  search.addEventListener("input", () => {
    store.set((s) => ({ picker: { ...s.picker, query: search.value } }));
    renderResults();
  });

  function optionRow(code, name, selected) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "picker__option";
    btn.setAttribute("role", "option");
    btn.setAttribute("aria-selected", String(selected));
    const url = flagUrl(code);
    btn.innerHTML = `
      ${url ? `<img class="picker__flag" src="${url}" alt="" width="22" height="22" onerror="this.style.visibility='hidden'">`
            : `<span class="picker__flag" aria-hidden="true"></span>`}
      <span class="picker__code">${code}</span>
      <span class="picker__name">${name}</span>
      <img class="picker__check" src="./assets/images/icon-check.svg" alt="" width="16" height="16">`;
    btn.addEventListener("click", () => {
      actions.setCurrency(store.get().picker.target, code);
      close();
    });
    return btn;
  }

  function group(title, count) {
    const h = document.createElement("p");
    h.className = "picker__group-title";
    h.innerHTML = `<span>${title}</span><span>${count}</span>`;
    return h;
  }

  function renderResults() {
    const { currencies, picker: p } = store.get();
    const selected = p.target === "send" ? store.get().send.currency : store.get().receive.currency;
    const q = (p.query || "").trim().toLowerCase();
    results.replaceChildren();

    const codes = Object.keys(currencies);
    if (!codes.length) {
      results.innerHTML = `<p class="picker__empty">Loading currencies…</p>`;
      return;
    }

    if (q) {
      const matches = codes
        .filter((c) => c.toLowerCase().includes(q) || currencies[c].toLowerCase().includes(q))
        .sort();
      if (!matches.length) {
        results.innerHTML = `<p class="picker__empty">No currencies match “${p.query}”.</p>`;
        return;
      }
      const list = document.createElement("div");
      list.setAttribute("role", "listbox");
      matches.forEach((c) => list.append(optionRow(c, currencies[c], c === selected)));
      results.append(list);
      return;
    }

    const { popular, other } = groupCurrencies(currencies);
    const list = document.createElement("div");
    list.setAttribute("role", "listbox");

    const addGroup = (title, items) => {
      if (!items.length) return;
      const g = document.createElement("div");
      g.setAttribute("role", "group");
      g.setAttribute("aria-label", title);
      g.append(group(title, items.length));
      items.forEach((c) => g.append(optionRow(c.code, c.name, c.code === selected)));
      list.append(g);
    };

    addGroup("Popular", popular);
    addGroup("Other currencies", other);
    results.append(list);
  }

  // re-render the list if currencies arrive while open
  store.subscribe(() => { if (!picker.hidden) renderResults(); });

  return { open, close };
}
