// Her pages drawn by hand (drawn.css), their lines wobbled by the SVG
// filters below, the way a pen and a pencil would leave them. The page's
// root carries data-style while one of her pages shows (and the admin's
// preview of them): the admin's own pages are not drawn.

import { useEffect } from "react";
import "../../styles/drawn.css";

export function PageStyle() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.style = "drawn";
    return () => {
      delete root.dataset.style;
    };
  }, []);

  return <SketchFilters />;
}

/** The hand's wobble: a slow noise moves the lines a few pixels, each filter
 *  differently, so no two strokes match. "crayon" also lets the paper show
 *  through, as a coloured pencil does. */
function SketchFilters() {
  return (
    <svg className="sketch-filters" width="0" height="0" aria-hidden="true" focusable="false">
      <Wobble id="sketch-pen" frequency={0.014} scale={5} seed={3} />
      <Wobble id="sketch-pen-2" frequency={0.018} scale={6} seed={9} />
      <Wobble id="sketch-pen-3" frequency={0.011} scale={6} seed={17} octaves={2} />
      <filter id="sketch-crayon" x="-10%" y="-20%" width="120%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={4} result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.4" result="holes" />
        <feComposite in="SourceGraphic" in2="holes" operator="in" result="grainy" />
        <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves={1} seed={5} result="wave" />
        <feDisplacementMap in="grainy" in2="wave" scale={4} />
      </filter>
    </svg>
  );
}

interface WobbleProps {
  id: string;
  frequency: number;
  scale: number;
  seed: number;
  octaves?: number;
}

function Wobble({ id, frequency, scale, seed, octaves = 1 }: WobbleProps) {
  return (
    <filter id={id} x="-10%" y="-20%" width="120%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency={frequency} numOctaves={octaves} seed={seed} />
      <feDisplacementMap in="SourceGraphic" scale={scale} />
    </filter>
  );
}
