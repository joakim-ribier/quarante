// The calendar's header: who it is for, the title and the subtitle, over
// what lies on the desk (Keepsakes).

import type { Settings } from "../../api/types";
import { GiftTag } from "../../components/decor/GiftTag";
import { Keepsakes } from "../../components/decor/Keepsakes";
import { AppTitle } from "../../components/AppTitle";
import { Underline } from "../../components/icons";
import "./calendar.css";

export function CalendarHeader({ settings }: { settings: Settings }) {
  return (
    <header className="cal-header">
      <Keepsakes />
      <GiftTag recipient={settings.recipient} date={settings.startDate} />
      <AppTitle />
      <Underline />
      {settings.subtitle && <p>{settings.subtitle}</p>}
    </header>
  );
}
