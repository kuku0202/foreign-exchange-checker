import { crossRate } from "../rates.js";
import { flagUrl } from "../currencies.js";
import { parseAmount, formatMoney, formatAmountField, formatRate } from "../format.js";

export function initConverter(ctx) {
  const { store, actions, openPicker } = ctx;

  const form = document.getElementById("converter");
  const amountEl = document.getElementById("send-amount");
  const sendBtn = document.getElementById("send-currency");
  const receiveBtn = document.getElementById("receive-currency");
  const receiveOut = document.getElementById("receive-amount");
  const rateLine = document.getElementById("rate-line");
  const favBtn = document.getElementById("fav-toggle");
  const swapBtn = document.getElementById("swap");

  // ---- listeners ----
  amountEl.addEventListener("input", () => {
    actions.setAmount(parseAmount(amountEl.value));
  });
  amountEl.addEventListener("blur", () => {
    const n = parseAmount(amountEl.value);
    amountEl.value = Number.isFinite(n) ? formatAmountField(n) : "";
  });

  sendBtn.addEventListener("click", () => openPicker("send", sendBtn));
  receiveBtn.addEventListener("click", () => openPicker("receive", receiveBtn));
  swapBtn.addEventListener("click", () => actions.swap());

  favBtn.addEventListener("click", () => {
    const s = store.get();
    actions.toggleFavorite(s.send.currency, s.receive.currency);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!Number.isFinite(store.get().send.amount)) return;
    actions.logConversion();
  });

  function setCcyButton(btn, code) {
    const flag = btn.querySelector(".ccy__flag");
    const url = flagUrl(code);
    if (url) { flag.src = url; flag.style.visibility = "visible"; }
    else { flag.removeAttribute("src"); flag.style.visibility = "hidden"; }
    flag.onerror = () => { flag.style.visibility = "hidden"; };
    btn.querySelector(".ccy__code").textContent = code;
  }

  function render(state) {
    const { send, receive, rates } = state;
    setCcyButton(sendBtn, send.currency);
    setCcyButton(receiveBtn, receive.currency);

    // amount field: only rewrite when not focused (don't fight the caret)
    if (document.activeElement !== amountEl) {
      amountEl.value = Number.isFinite(send.amount) ? formatAmountField(send.amount) : "";
    }

    const rate = crossRate(rates, send.currency, receive.currency);
    const amount = Number.isFinite(send.amount) ? send.amount : 0;
    const converted = Number.isFinite(rate) ? amount * rate : NaN;

    receiveOut.textContent = formatMoney(converted);
    rateLine.textContent = Number.isFinite(rate)
      ? `1 ${send.currency} = ${formatRate(rate)} ${receive.currency}`
      : "Rate unavailable";

    const pinned = state.favorites.some(
      (p) => p.from === send.currency && p.to === receive.currency
    );
    favBtn.setAttribute("aria-pressed", String(pinned));
  }

  store.subscribe(render);
  render(store.get());
}
