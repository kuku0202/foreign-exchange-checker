// Currency metadata: popularity grouping and flag resolution.

export const POPULAR = ["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "CNY"];

// ISO 4217 currency code -> ISO 3166-1 alpha-2 country code used for the flag asset.
const CCY_TO_COUNTRY = {
  AUD: "au", BGN: "bg", BRL: "br", CAD: "ca", CHF: "ch", CNY: "cn", CZK: "cz",
  DKK: "dk", EUR: "eu", GBP: "gb", HKD: "hk", HUF: "hu", IDR: "id", ILS: "il",
  INR: "in", ISK: "is", JPY: "jp", KRW: "kr", MXN: "mx", MYR: "my", NOK: "no",
  NZD: "nz", PHP: "ph", PLN: "pl", RON: "ro", SEK: "se", SGD: "sg", THB: "th",
  TRY: "tr", USD: "us", ZAR: "za",
  // extra mappings in case the API list grows
  AED: "ae", ARS: "ar", CLP: "cl", COP: "co", EGP: "eg", KES: "ke", MAD: "ma",
  NGN: "ng", PKR: "pk", QAR: "qa", RUB: "ru", SAR: "sa", TWD: "tw", UAH: "ua",
  VND: "vn", BDT: "bd", LKR: "lk", NPR: "np", OMR: "om", KWD: "kw", BHD: "bh",
  JOD: "jo", LBP: "lb", PEN: "pe",
};

const FLAG_BASE = "./assets/images/flags/";

// Country codes that actually ship as .webp assets in this starter. Some API
// currencies (e.g. ILS) have no provided flag — return "" so we render a
// placeholder instead of requesting a file that 404s on every render.
const AVAILABLE_FLAGS = new Set([
  "ae", "ar", "au", "bd", "bg", "bh", "br", "ca", "ch", "cl", "cn", "co", "cy",
  "cz", "dk", "eg", "eu", "gb", "hk", "hm", "hn", "hr", "ht", "hu", "id", "in",
  "is", "jo", "jp", "ke", "kr", "kw", "lb", "lc", "lk", "ma", "mx", "my", "ng",
  "no", "np", "nz", "om", "pe", "ph", "pk", "pl", "qa", "ro", "ru", "sa", "se",
  "sg", "th", "tr", "tw", "ua", "us", "vn", "za",
]);

export function flagUrl(code) {
  const cc = CCY_TO_COUNTRY[code];
  return cc && AVAILABLE_FLAGS.has(cc) ? `${FLAG_BASE}${cc}.webp` : "";
}

export function isPopular(code) {
  return POPULAR.includes(code);
}

/**
 * Split a {code:name} map into ordered popular + other lists.
 * Popular keeps the POPULAR ordering; other is alphabetical by code.
 */
export function groupCurrencies(currencies, codes = Object.keys(currencies)) {
  const set = new Set(codes);
  const popular = POPULAR.filter((c) => set.has(c)).map((c) => ({ code: c, name: currencies[c] }));
  const other = codes
    .filter((c) => !isPopular(c))
    .sort()
    .map((c) => ({ code: c, name: currencies[c] }));
  return { popular, other };
}
