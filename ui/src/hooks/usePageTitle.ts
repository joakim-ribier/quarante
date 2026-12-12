// The browser tab's title: the app's name, then the page.

import { useEffect } from "react";

/** The name on the tab: plain text (the page's title is drawn, "quar[AN]te"). */
export const TAB_NAME = "40 quarANte";

/** Titles the tab "40 quarANte - page"; null leaves it to a page shown
 *  over this one. */
export function usePageTitle(page: string | null) {
  useEffect(() => {
    if (page !== null) document.title = `${TAB_NAME} - ${page}`;
  }, [page]);
}
