// The photos as picked, for the album at the end: those still missing, a way
// to give them back (files found on the phone, compared to the photos), and
// all of them in one zip.

import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import type { PhotoUse } from "../../api/types";
import { CardNote } from "../../components/CardNote";
import { Flash } from "../../components/Flash";
import { PhotoFiles } from "../../components/PhotoFiles";
import { ProgressBar } from "../../components/ProgressBar";
import { useAction } from "../../hooks/useAction";
import { useLoad } from "../../hooks/useLoad";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { findOriginals, type Found, type Proposal } from "./findOriginals";

export function OriginalsCard() {
  const { t } = useTranslation("admin");
  const { data: photos, setData, error, reload } = useLoad(adminApi.library, []);
  const { flash, show } = useAction();
  const [found, setFound] = useState<Found | null>(null);
  const [progress, setProgress] = useState<{ label: string; value: number } | null>(null);

  if (!photos) return <CardNote error={error} onRetry={reload} />;
  const missing = photos.filter((p) => !p.hasOriginal);

  const look = async (files: File[]) => {
    show(null);
    const label = t("originals.comparing");
    setProgress({ label, value: 0 });
    try {
      setFound(await findOriginals(missing, files, (value) => setProgress({ label, value })));
    } finally {
      setProgress(null);
    }
  };

  const attach = async (chosen: Proposal[]) => {
    setFound(null);
    let done = 0;
    const failed: string[] = [];
    for (const [i, { photo, file }] of chosen.entries()) {
      const label = t("originals.sending", { n: i + 1, total: chosen.length });
      try {
        await adminApi.attachOriginal(photo.id, file, (sent) => setProgress({ label, value: (i + sent) / chosen.length }));
        done++;
      } catch {
        failed.push(file.name);
      }
    }
    setProgress(null);
    setData(await adminApi.library());
    const text = t("originals.attached", { count: done });
    show({ ok: failed.length === 0, text: failed.length ? t("originals.failed", { text, names: failed.join(", ") }) : text });
  };

  return (
    <section className="card originals">
      <h2>{t("originals.heading")}</h2>
      <p className="help">
        {t("originals.help")}{" "}
        {missing.length === 0
          ? t("originals.allKept", { count: photos.length })
          : t("originals.someKept", { count: photos.length - missing.length, total: photos.length })}
      </p>
      {missing.length > 0 && !found && <p className="help">{t("originals.lookHelp")}</p>}
      <Flash flash={flash} />

      {found ? (
        <Proposals found={found} onAttach={(chosen) => void attach(chosen)} onCancel={() => setFound(null)} />
      ) : (
        <>
          {/* Above the photos: within reach, however many they are. */}
          <div className="btns">
            {missing.length > 0 && (
              <PhotoFiles label={t("originals.look")} isMultiple disabled={progress !== null} onFiles={(files) => void look(files)} />
            )}
            <a className="btn" href={adminApi.originalsZip} download>
              {t("originals.zip")}
            </a>
          </div>
          {progress && <ProgressBar value={progress.value} label={progress.label} />}
          {missing.length > 0 && (
            <>
              <h3>{t("originals.missing", { n: missing.length })}</h3>
              <ul className="originals-grid">
                {missing.map((p) => (
                  <li key={p.id}>
                    <img src={p.url} alt="" loading="lazy" />
                    <span>{usesLabel(p.uses, t)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

interface ProposalsProps {
  found: Found;
  onAttach: (chosen: Proposal[]) => void;
  onCancel: () => void;
}

/** The pairs found, to confirm one by one; and the files left aside. */
function Proposals({ found, onAttach, onCancel }: ProposalsProps) {
  const { t } = useTranslation("admin");
  const [chosen, setChosen] = useState(() => new Set(found.proposals));
  const toggle = (p: Proposal) => {
    const next = new Set(chosen);
    if (!next.delete(p)) next.add(p);
    setChosen(next);
  };

  return (
    <>
      <h3>{t(found.proposals.length > 0 ? "originals.found" : "originals.noneFound")}</h3>
      {found.unread.length > 0 && <p className="help">{t("originals.unread", { names: found.unread.join(", ") })}</p>}
      <div className="btns">
        <button type="button" className="btn light" onClick={onCancel}>
          {t("shared.cancel")}
        </button>
        <button
          type="button"
          className="btn"
          disabled={chosen.size === 0}
          onClick={() => onAttach(found.proposals.filter((p) => chosen.has(p)))}
        >
          {t("originals.attach", { n: chosen.size })}
        </button>
      </div>
      <ul className="originals-pairs">
        {found.proposals.map((p) => (
          <li key={p.photo.id}>
            <label>
              <input type="checkbox" checked={chosen.has(p)} onChange={() => toggle(p)} />
              <img src={p.photo.url} alt="" />
              <PreviewOf file={p.file} />
              <span>
                <strong>{usesLabel(p.photo.uses, t)}</strong>
                <small>
                  {p.file.name} · {t(p.isExact ? "originals.exact" : "originals.alike")}
                </small>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}

/** A picked file, shown if the browser opens it. */
function PreviewOf({ file }: { file: File }) {
  const url = useObjectUrl(file);
  const [isUnread, setUnread] = useState(false);
  if (isUnread) return <span className="originals-noview">{file.name.split(".").pop()}</span>;
  return url ? <img src={url} alt="" onError={() => setUnread(true)} /> : <span className="originals-noview" />;
}

/** Where a photo shows, in a few words: "Sa réponse 12 · Pêle-mêle". */
export function usesLabel(uses: PhotoUse[], t: TFunction<"admin">): string {
  return uses
    .map((u) => (u.kind === "reply" ? t("originals.reply", { n: u.n }) : t("settings.tabs.souvenirs")))
    .filter((label, i, all) => all.indexOf(label) === i)
    .join(" · ");
}
