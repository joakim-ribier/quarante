// A whole photo framed in a polaroid's window by its crop. The admin's
// editor and the visitor's collage both show photos through it.

import type { HTMLAttributes, Ref } from "react";
import type { Crop } from "../api/types";
import { useNaturalSize } from "../hooks/useNaturalSize";
import { clampCrop, imageStyle } from "../lib/frame";
import { PHOTO_ASPECT } from "../lib/look";
import "./FramedPhoto.css";

interface Props extends HTMLAttributes<HTMLDivElement> {
  src: string;
  crop: Crop;
  ref?: Ref<HTMLDivElement>;
}

export function FramedPhoto({ src, crop, className, ...rest }: Props) {
  const natural = useNaturalSize(src);
  return (
    <div className={"framed " + (className ?? "") + (natural === null ? " loading" : "")} {...rest}>
      {natural && (
        <img src={src} alt="" draggable={false} style={imageStyle(clampCrop(crop, natural, PHOTO_ASPECT), natural, PHOTO_ASPECT)} />
      )}
    </div>
  );
}
