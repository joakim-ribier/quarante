// The site's copyright, at the very bottom of every page, as on her
// souvenir.

import { copyright } from "../lib/app";

export function Copyright() {
  return <p className="copyright">{copyright()}</p>;
}
