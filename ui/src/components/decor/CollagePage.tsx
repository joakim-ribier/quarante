// A visitor page over the collage background: the photos all around, the
// page flat and readable in the middle. With no photos, just the page.

import type { ReactNode } from "react";
import type { FramedPhoto } from "../../api/types";
import { Copyright } from "../Copyright";
import { Collage } from "./Collage";
import "./decor.css";

interface Props {
  photos: FramedPhoto[];
  /** The cases she can open: a new one has the photos drawn again. */
  openable: number[];
  /** The page's own classes, besides "page". */
  className: string;
  children?: ReactNode;
}

export function CollagePage({ photos, openable, className, children }: Props) {
  return (
    <div className="collage-wrap">
      <Collage photos={photos} openable={openable} />
      <main className={`page ${className}` + (photos.length > 0 ? " on-collage" : "")}>
        {children}
        <Copyright />
      </main>
    </div>
  );
}
