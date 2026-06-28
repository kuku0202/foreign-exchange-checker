// WAI-ARIA tabs: roving tabindex + arrow-key navigation, badge counts.
export function initTabs(ctx) {
  const { store, actions } = ctx;
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  const order = tabs.map((t) => t.id.replace("tab-", ""));

  function select(name, focus = false) {
    actions.setTab(name);
    if (focus) document.getElementById(`tab-${name}`)?.focus();
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => select(tab.id.replace("tab-", "")));
    tab.addEventListener("keydown", (e) => {
      const i = order.indexOf(tab.id.replace("tab-", ""));
      let next = null;
      if (e.key === "ArrowRight") next = order[(i + 1) % order.length];
      else if (e.key === "ArrowLeft") next = order[(i - 1 + order.length) % order.length];
      else if (e.key === "Home") next = order[0];
      else if (e.key === "End") next = order[order.length - 1];
      if (next) { e.preventDefault(); select(next, true); }
    });
  });

  const badgeFav = document.getElementById("badge-favorites");
  const badgeLog = document.getElementById("badge-log");

  function render(state) {
    const active = state.activeTab;
    tabs.forEach((tab) => {
      const name = tab.id.replace("tab-", "");
      const on = name === active;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(`panel-${name}`);
      if (panel) panel.hidden = !on;
    });
    setBadge(badgeFav, state.favorites.length);
    setBadge(badgeLog, state.log.length);
  }

  function setBadge(el, n) {
    if (!el) return;
    el.textContent = String(n);
    el.hidden = n === 0;
  }

  store.subscribe(render);
  render(store.get());
}
