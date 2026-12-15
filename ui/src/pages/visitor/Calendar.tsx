// Her calendar (CalendarView). An open case shows over it (CaseView, its
// child route): the calendar stays. So do her piles thrown on the table.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOutlet } from "react-router";
import { KeptPicture } from "../../components/decor/KeptPicture";
import { MemoryPolaroid } from "../../components/decor/MemoryPolaroid";
import { Table } from "../../components/decor/Table";
import type { Point } from "../../lib/table";
import { CalendarView } from "./CalendarView";
import { MemoriesButton } from "./MemoriesButton";
import { SouvenirsButton } from "./SouvenirsButton";
import { ThemeToggle } from "./ThemeToggle";
import { useVisitor } from "./VisitorShell";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useReloadAt } from "../../hooks/useReloadAt";

const caseLink = (n: number) => `/case/${n}`;

/** A pile thrown on the table: which, where it landed, how fast. */
interface Thrown {
  pile: "memories" | "souvenirs";
  at: Point;
  speed: Point;
}

export function Calendar() {
  const { t } = useTranslation("visitor");
  const sheet = useOutlet();
  usePageTitle(sheet ? null : t("calendar.title"));
  const { data, reload } = useVisitor();
  const [thrown, setThrown] = useState<Thrown | null>(null);
  const throwOf = (pile: Thrown["pile"]) => (at: Point, speed: Point) => setThrown({ pile, at, speed });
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
        <SouvenirsButton count={data.souvenirs.length} onThrow={throwOf("souvenirs")} />
        {data.memories.length > 0 && <MemoriesButton onThrow={throwOf("memories")} />}
      </div>
      {thrown?.pile === "memories" && (
        <Table
          items={data.memories}
          label={t("memoryPile.label")}
          from={thrown.at}
          speed={thrown.speed}
          home=".memories-btn"
          render={(m, seed, isBig) => <MemoryPolaroid photo={m} seed={seed} isThumb={!isBig} />}
          onClose={() => setThrown(null)}
        />
      )}
      {thrown?.pile === "souvenirs" && (
        <Table
          items={data.souvenirs}
          label={t("souvenirPile.label")}
          from={thrown.at}
          speed={thrown.speed}
          home=".souvenirs-btn"
          render={(s, seed, isBig) => <KeptPicture souvenir={s} seed={seed} isThumb={!isBig} />}
          onClose={() => setThrown(null)}
        />
      )}
      {sheet}
    </>
  );
}
