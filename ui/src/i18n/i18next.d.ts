// Types the keys of t() from the French words: a key missing there, or
// misspelt, does not compile.

import "i18next";
import type { resources } from "./index";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: (typeof resources)["fr"];
    returnNull: false;
  }
}
