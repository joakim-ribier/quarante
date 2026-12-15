// The calendar's header: who it is for, the title and the subtitle, over
// what lies on the desk (Keepsakes). A text not written yet shows its place,
// named as in the admin: the desk keeps its room.

import { useTranslation } from "react-i18next";
import type { Settings } from "../../api/types";
import { GiftTag } from "../../components/decor/GiftTag";
import { Keepsakes } from "../../components/decor/Keepsakes";
import { AppTitle } from "../../components/AppTitle";
import { Underline } from "../../components/icons";
import "./calendar.css";

export function CalendarHeader({ settings }: { settings: Settings }) {
  const { t } = useTranslation("visitor");
  return (
    <header className="cal-header">
      <Keepsakes />
      <GiftTag recipient={settings.recipient || t("placeholders.recipient")} date={settings.startDate} />
      <AppTitle />
      <Underline />
      <p>{settings.subtitle || t("placeholders.subtitle")}</p>
    </header>
  );
}
