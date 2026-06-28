import { fetchSeries } from "../api.js";
import { formatRate, formatSigned, formatPct, formatShortDate } from "../format.js";

export function initHistory(ctx) {
  const { store, actions } = ctx;

  const ranges = Array.from(document.querySelectorAll(".range"));
  const pairEl = document.getElementById("chart-pair");
  const metaEl = document.getElementById("chart-meta");
  const errorEl = document.getElementById("chart-error");
  const errorBody = document.getElementById("chart-error-body");
  const canvas = document.getElementById("chart");
  const statEls = {
    open: document.getElementById("stat-open"),
    last: document.getElementById("stat-last"),
    change: document.getElementById("stat-change"),
    pct: document.getElementById("stat-pct"),
  };

  let chart = null;
  let lastKey = null;

  ranges.forEach((b) => b.addEventListener("click", () => actions.setRange(b.dataset.range)));

  async function maybeFetch(state) {
    if (state.activeTab !== "history") return;
    const { send, receive } = state;
    const range = state.history.range;
    const key = `${send.currency}-${receive.currency}-${range}`;
    if (key === lastKey) return;
    lastKey = key;
    store.set((s) => ({ history: { ...s.history, status: "loading" } }));
    const res = await fetchSeries(send.currency, receive.currency, range);
    if (res.ok && res.data.points.length >= 2) {
      store.set((s) => ({ history: { ...s.history, status: "ok", series: res.data } }));
    } else {
      const reason = res.error === "same-currency"
        ? "Choose two different currencies to see a rate history."
        : `We couldn't load rate history for ${send.currency}/${receive.currency} right now. This usually clears up in a minute.`;
      store.set((s) => ({ history: { ...s.history, status: "error", series: null, error: reason } }));
    }
  }

  function renderStats(points) {
    const open = points[0].rate;
    const last = points[points.length - 1].rate;
    const change = last - open;
    const pct = open ? (change / open) * 100 : NaN;
    statEls.open.textContent = formatRate(open);
    statEls.last.textContent = formatRate(last);
    sign(statEls.change, formatSigned(change), change);
    sign(statEls.pct, `${change >= 0 ? "▲" : "▼"} ${formatPct(pct)}`, change);
  }

  function sign(el, text, val) {
    el.textContent = text;
    el.classList.toggle("pos", val > 0);
    el.classList.toggle("neg", val < 0);
  }

  function drawChart(points) {
    if (typeof window.Chart === "undefined") return false;
    const ctxCanvas = canvas.getContext("2d");
    const grad = ctxCanvas.createLinearGradient(0, 0, 0, canvas.height || 280);
    const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    grad.addColorStop(0, css("--chart-fill-top") || "rgba(196,245,70,0.35)");
    grad.addColorStop(1, css("--chart-fill-bottom") || "rgba(196,245,70,0)");

    const data = {
      labels: points.map((p) => formatShortDate(p.date)),
      datasets: [{
        data: points.map((p) => p.rate),
        borderColor: css("--chart-line") || "#c4f546",
        backgroundColor: grad,
        borderWidth: 2,
        fill: true,
        tension: 0.25,
        pointRadius: 0,
        pointHoverRadius: 4,
      }],
    };
    const gridColor = css("--chart-grid") || "rgba(255,255,255,0.06)";
    const tickColor = css("--text-dim") || "#6b7177";
    const options = {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: { legend: { display: false }, tooltip: { enabled: true } },
      scales: {
        x: { grid: { display: false }, ticks: { color: tickColor, maxTicksLimit: 6 } },
        y: { position: "left", grid: { color: gridColor }, ticks: { color: tickColor, maxTicksLimit: 3 } },
      },
    };
    if (chart) chart.destroy();
    chart = new window.Chart(canvas, { type: "line", data, options });
    return true;
  }

  function render(state) {
    if (state.activeTab !== "history") return;
    const { send, receive } = state;
    pairEl.textContent = `${send.currency}/${receive.currency}`;
    const h = state.history;

    if (h.status === "ok" && h.series?.points?.length >= 2) {
      const pts = h.series.points;
      renderStats(pts);
      metaEl.textContent = `${formatRate(pts[pts.length - 1].rate)} · ${formatShortDate(pts[pts.length - 1].date)}`;
      errorEl.hidden = true;
      canvas.style.visibility = "visible";
      const drawn = drawChart(pts);
      if (!drawn) {
        errorBody.textContent = "Chart library failed to load. Check your connection and refresh.";
        errorEl.hidden = false;
      }
    } else if (h.status === "error") {
      if (chart) { chart.destroy(); chart = null; }
      canvas.style.visibility = "hidden";
      errorBody.textContent = h.error || "No chart data available.";
      errorEl.hidden = false;
      ["open", "last", "change", "pct"].forEach((k) => (statEls[k].textContent = "–"));
    }

    ranges.forEach((b) => {
      const on = b.dataset.range === h.range;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }

  store.subscribe((state) => { maybeFetch(state); render(state); });
  // initial: if history is the active tab, kick a fetch
  maybeFetch(store.get());
  render(store.get());
}
