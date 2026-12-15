// A memory as the collage shows it: a taped polaroid, tilted, at its final
// size. The admin shows the same to check a framing.

import type { CSSProperties } from "react";
import type { FramedPhoto } from "../../api/types";
import { memoryCaption, tape, tilt } from "../../lib/look";
import { FramedPhoto as Framed } from "../FramedPhoto";
import "./decor.css";

interface Props {
  photo: FramedPhoto;
  /** Picks the tilt and the tape colour. */
  seed: number;
  className?: string;
  style?: CSSProperties;
  /** Its thumbnail, where it shows small (the collage); else the photo whole. */
  isThumb?: boolean;
}

export function MemoryPolaroid({ photo, seed, className, style, isThumb = false }: Props) {
  const caption = memoryCaption(photo);
  return (
    <figure className={"memory " + (className ?? "")} style={{ ...style, "--r": `${tilt(seed) * 3}deg` } as CSSProperties}>
      <span className="tape" style={{ background: tape(seed) }} />
      <Framed src={isThumb ? photo.thumb : photo.url} crop={photo.crop} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
