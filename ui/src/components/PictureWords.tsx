// What she writes on "Mon souvenir" beside her word: the day the gift took
// place, the case's until she gives another (a box often opens before its
// gift), the gift's caption, blank to start with, and a caption on each
// photo laid beside it, the collage's title to start with, hers blank.

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Crop, FramedPhoto as Photo } from "../api/types";
import { CENTERED } from "../lib/frame";
import { memoryCaption } from "../lib/look";
import { FramedPhoto } from "./FramedPhoto";
import "./PictureWords.css";

/** As long as a collage's caption can be (server: gift.maxCaption), the
 *  picture ending it with an ellipsis when it does not fit. */
const CAPTION_MAX = 53;

interface Props {
  day: string;
  onDayChange: (day: string) => void;
  /** The gift's photo, shown by its caption; none for a drawn stand-in. */
  gift: { photo?: string; crop?: Crop };
  giftCaption: string;
  onGiftCaptionChange: (caption: string) => void;
  /** The photos beside the gift, slot by slot, captioned as on the picture. */
  slots: (Photo | null)[];
  onCaptionChange: (slot: number, caption: string) => void;
}

export function PictureWords({ day, onDayChange, gift, giftCaption, onGiftCaptionChange, slots, onCaptionChange }: Props) {
  const { t } = useTranslation("visitor");
  return (
    <div className="picture-words">
      <label className="picture-words-day">
        {t("pictureWords.day")}
        <input type="date" value={day} required onChange={(e) => e.target.value && onDayChange(e.target.value)} />
      </label>
      <Caption
        label={t("pictureWords.giftCaption")}
        thumb={gift.photo && <FramedPhoto src={gift.photo} crop={gift.crop ?? CENTERED} />}
        value={giftCaption}
        onChange={onGiftCaptionChange}
      />
      {slots.map(
        (photo, i) =>
          photo && (
            <Caption
              key={i}
              label={t("pictureWords.caption", { place: i + 1 })}
              thumb={<FramedPhoto src={photo.thumb} crop={photo.crop} />}
              value={memoryCaption(photo)}
              onChange={(caption) => onCaptionChange(i, caption)}
            />
          ),
      )}
    </div>
  );
}

/** A caption's line, the photo it goes on at its start: which is which
 *  stays plain once written. */
function Caption({ label, thumb, value, onChange }: { label: string; thumb: ReactNode; value: string; onChange: (v: string) => void }) {
  return (
    <div className="picture-words-caption">
      <span className="picture-words-thumb" aria-hidden="true">
        {thumb}
      </span>
      <input
        type="text"
        value={value}
        maxLength={CAPTION_MAX}
        placeholder={label}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
