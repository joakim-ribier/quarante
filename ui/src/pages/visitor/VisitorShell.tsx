// The visitor's side: logs in with the link's token (?k=…), then loads the
// calendar once for every visitor page.

import { createContext, useContext, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import type { CalendarData } from "../../api/types";
import { visitorApi } from "../../api/visitor";
import { PageStyle } from "../../components/decor/PageStyle";
import { Failure, Loading, Notice } from "../../components/Notice";
import { useLoad } from "../../hooks/useLoad";
import { setAccent } from "../../lib/theme";

interface Visitor {
  data: CalendarData;
  reload: () => Promise<void>;
}

const VisitorContext = createContext<Visitor | null>(null);

export function useVisitor(): Visitor {
  const v = useContext(VisitorContext);
  if (!v) throw new Error("useVisitor outside VisitorShell");
  return v;
}

/** Logs in with the link's token, if the address carries one. The token
 *  leaves the address bar as soon as it is in a cookie. */
async function loginFromLink() {
  const url = new URL(window.location.href);
  const token = url.searchParams.get("k");
  if (!token) return;
  url.searchParams.delete("k");
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  await visitorApi.login(token);
}

async function loadCalendar(): Promise<CalendarData> {
  await loginFromLink();
  return visitorApi.calendar();
}

export function VisitorShell() {
  const { t } = useTranslation("visitor");
  const { data, error, reload } = useLoad(loadCalendar, []);

  useEffect(() => {
    if (data) setAccent(data.settings.accent);
  }, [data?.settings.accent]);

  if (error?.status === 401) {
    return (
      <Notice title={t("shell.badLink")}>
        <p>{t("shell.askLink")}</p>
      </Notice>
    );
  }
  if (error) return <Failure error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <VisitorContext.Provider value={{ data, reload }}>
      <PageStyle />
      <Outlet />
    </VisitorContext.Provider>
  );
}
