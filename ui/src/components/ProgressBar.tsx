// How far a long task has gone: a bar filling up, and what it is doing. With
// no value, a single request whose progress cannot be measured: the bar full
// and running, never a made-up percentage, shown only once it lasts.

import { useTranslation } from "react-i18next";
import "./ProgressBar.css";

interface Props {
  /** From 0 to 1; left out while waiting on the server. */
  value?: number;
  label: string;
}

export function ProgressBar({ value, label }: Props) {
  const { t } = useTranslation();
  if (value === undefined) {
    return (
      <div className="progress-bar waiting" role="progressbar" aria-label={label}>
        <div className="bar-text">
          <span>{label}</span>
        </div>
        <div className="bar-track">
          <div className="bar-fill" />
        </div>
      </div>
    );
  }
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="progress-bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="bar-text">
        <span>{label}</span>
        <span>{t("progressBar.percent", { percent })}</span>
      </div>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
