// The app's words in French and English (i18next): "common" for what both
// sides share, "visitor" for her calendar, "admin" for the admin. Each reads
// them in their browser's language; only her souvenir is drawn in the one
// set for her (Settings.lang), like her mails.

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "../locales/en.json";
import fr from "../locales/fr.json";

/** The languages the app speaks; French first, the default. */
export const LANGS = ["fr", "en"] as const;
export type Lang = (typeof LANGS)[number];

/** One file a language (src/locales), its namespaces at the top. */
export const resources = { fr, en } as const;

/** The browser's language if the app speaks it, else French. */
function browserLang(): Lang {
  return navigator.language.toLowerCase().startsWith("en") ? "en" : "fr";
}

void i18n.use(initReactI18next).init({
  resources,
  lng: browserLang(),
  fallbackLng: "fr",
  ns: ["common", "visitor", "admin"],
  defaultNS: "common",
  interpolation: { escapeValue: false }, // React escapes
  returnNull: false,
});
document.documentElement.lang = i18n.language;

/** Shows the app in this language from now on. */
export function setLang(lang: Lang) {
  if (i18n.language === lang) return;
  void i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
}

/** The language shown now. */
export function currentLang(): Lang {
  return i18n.language === "en" ? "en" : "fr";
}

/** The locale dates and numbers are written in, for Intl. */
export function localeOf(lang: Lang = currentLang()): string {
  return lang === "en" ? "en-GB" : "fr-FR";
}

export default i18n;
