// The tests run in jsdom, the app's words in French, its default (jsdom's
// language is English). What jsdom lacks is given here, as little as the
// pages need; it lays nothing out: sizes and places are not for these tests.

import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Someone on a computer, by day, who asks for less motion: no animation to wait for.
vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduced-motion"), addEventListener: () => undefined }));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
// Popovers: jsdom hides them, and has no button open them.
document.addEventListener("click", (e) => {
  const id = e.target instanceof Element && e.target.closest("[popovertarget]")?.getAttribute("popovertarget");
  const popover = id ? document.getElementById(id) : null;
  if (popover) popover.style.display = popover.style.display ? "" : "block";
});
HTMLElement.prototype.setPointerCapture = () => undefined;
HTMLElement.prototype.hasPointerCapture = () => false;
HTMLElement.prototype.scrollIntoView = () => undefined;
URL.createObjectURL = () => "blob:picture";
URL.revokeObjectURL = () => undefined;
HTMLImageElement.prototype.decode = () => Promise.resolve();
HTMLCanvasElement.prototype.getContext = () => null;

const { setLang } = await import("./i18n");
setLang("fr");

// A CI runner is slower than a laptop, most of all on a file's first render
// (its modules loaded then): 1 s, the default, failed there for no bug.
configure({ asyncUtilTimeout: 5000 });

afterEach(cleanup);
