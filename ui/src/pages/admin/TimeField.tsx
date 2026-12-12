// An hour to choose, in two lists: the hours, then the minutes by five.

import { useTranslation } from "react-i18next";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";

const two = (n: number) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, h) => two(h));
const MINUTES = Array.from({ length: 12 }, (_, i) => two(i * 5));

/** The list's value for none: it takes no empty one. */
const NONE = "none";

interface Props {
  /** HH:MM, or empty when none is an answer. */
  value: string;
  onChange: (value: string) => void;
  /** What choosing none means; without it, an hour is always chosen. */
  none?: string;
}

export function TimeField({ value, onChange, none }: Props) {
  const { t } = useTranslation("admin");
  const [hour = "", minute = "00"] = value.split(":");
  // One set before to the minute stays as it is.
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort();

  return (
    <div className="time">
      <Select value={hour || NONE} onValueChange={(h) => onChange(h === NONE ? "" : `${h}:${minute}`)}>
        <SelectTrigger aria-label={t("time.hour")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {none !== undefined && <SelectItem value={NONE}>{none}</SelectItem>}
          {HOURS.map((h) => (
            <SelectItem key={h} value={h}>
              {h}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hour && (
        <>
          <span aria-hidden="true">:</span>
          <Select value={minute} onValueChange={(m) => onChange(`${hour}:${m}`)}>
            <SelectTrigger aria-label={t("time.minutes")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {minutes.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      )}
    </div>
  );
}
