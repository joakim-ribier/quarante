// Her calendar (CalendarView). An open case shows over it (CaseView, its
// child route): the calendar stays.

import { useTranslation } from "react-i18next";
import { useOutlet } from "react-router";
import { CalendarView } from "./CalendarView";
import { MemoriesButton } from "./MemoriesButton";
import { SouvenirsButton } from "./SouvenirsButton";
import { ThemeToggle } from "./ThemeToggle";
import { useVisitor } from "./VisitorShell";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useReloadAt } from "../../hooks/useReloadAt";

const caseLink = (n: number) => `/case/${n}`;

export function Calendar() {
  const { t } = useTranslation("visitor");
  const sheet = useOutlet();
  usePageTitle(sheet ? null : t("calendar.title"));
  const { data, reload } = useVisitor();
  // A countdown at zero: the case is ready, the page shows it.
  useReloadAt(
    data.cases.map((c) => c.opensAt),
    reload,
  );

  return (
    <>
      <CalendarView data={data} themeToggle={<ThemeToggle />} linkTo={caseLink} />
      {/* Her souvenirs above her memories, in the corner across from the theme's button. */}
      <div className="pile-btns">
        <SouvenirsButton count={data.souvenirs.length} />
        {data.memories.length > 0 && <MemoriesButton />}
      </div>
      {sheet}
    </>
  );
}
