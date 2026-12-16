// A day to choose in a month, with what already falls on the others: a gift's,
// or the birthday.

import { useState } from "react";
import { CalendarIcon } from "lucide-react";
import { enGB, fr } from "react-day-picker/locale";
import { useTranslation } from "react-i18next";
import { Calendar } from "../../components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover";
import { currentLang } from "../../i18n";
import { dateOf, fullDate, isoDay } from "../../lib/format";

interface Props {
  /** The field's name, for a screen reader: the day shown says no more. */
  label: string;
  /** YYYY-MM-DD, or empty when none is an answer. */
  value: string;
  onChange: (value: string) => void;
  /** What choosing none means; without it, a day is always chosen. */
  none?: string;
  /** The word under a day (YYYY-MM-DD). */
  markOf?: (day: string) => string | undefined;
  /** What the field shows with no day; without it, "pick a date". */
  placeholder?: string;
  /** The month the calendar opens on with no day (YYYY-MM-DD in it). */
  month?: string;
}

export function DateField({ label, value, onChange, none, markOf, placeholder, month }: Props) {
  const { t } = useTranslation("admin");
  const [isOpen, setOpen] = useState(false);
  const selected = value ? dateOf(value) : undefined;
  const pick = (day: string) => {
    onChange(day);
    setOpen(false);
  };
  const shown = value ? fullDate(value, currentLang(), "short") : (placeholder ?? t("date.pick"));

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger aria-label={t("date.named", { label, day: shown })}>
        <CalendarIcon />
        {shown}
      </PopoverTrigger>
      <PopoverContent aria-label={label}>
        <Calendar
          mode="single"
          required
          autoFocus
          locale={currentLang() === "fr" ? fr : enGB}
          selected={selected}
          defaultMonth={selected ?? (month ? dateOf(month) : undefined)}
          onSelect={(day: Date) => pick(isoDay(day))}
          markOf={(day) => markOf?.(isoDay(day))}
        />
        {none && value && (
          <div className="date-none">
            <button type="button" className="btn light small" onClick={() => pick("")}>
              {none}
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
