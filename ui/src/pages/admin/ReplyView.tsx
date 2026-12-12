// What she sent back about the case, once she did: her souvenir once she
// made it (her word and photos of the moment are on it), else her heart,
// word and photos of the moment so far.

import { useTranslation } from "react-i18next";
import type { Reply } from "../../api/types";
import { FramedPhoto } from "../../components/FramedPhoto";
import { Heart } from "../../components/icons";
import { dayAndTime } from "../../lib/format";

export function ReplyView({ reply }: { reply: Reply }) {
  const { t } = useTranslation("admin");
  const { souvenir } = reply;
  if (souvenir) {
    return (
      <section className="card reply-view">
        <h2>
          {t("reply.souvenir")} {reply.heart && <Heart filled size={22} />}
        </h2>
        <p className="help">{t("reply.souvenirMade", { date: dayAndTime(souvenir.at) })}</p>
        <a href={souvenir.url} target="_blank" rel="noopener" className="reply-souvenir" aria-label={t("reply.souvenirBig")}>
          <img src={souvenir.url} alt={t("reply.souvenir")} />
        </a>
      </section>
    );
  }
  return (
    <section className="card reply-view">
      <h2>
        {t("reply.heading")} {reply.heart && <Heart filled size={22} />}
      </h2>
      <p className="help">{t("reply.on", { date: dayAndTime(reply.at) })}</p>
      {reply.word ? <blockquote>{reply.word}</blockquote> : reply.photos.length === 0 && <p className="help">{t("reply.heartOnly")}</p>}
      {reply.photos.length > 0 && (
        <div className="reply-photos">
          {reply.photos.map((p, i) => (
            <a
              key={p.id}
              href={p.url}
              target="_blank"
              rel="noopener"
              className="memory-polaroid"
              aria-label={t("reply.photoBig", { n: i + 1 })}
            >
              <FramedPhoto src={p.url} crop={p.crop} />
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
