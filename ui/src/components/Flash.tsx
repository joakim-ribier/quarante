import type { Flash as FlashMessage } from "../hooks/useAction";

/** The outcome of an admin action, or an error. */
export function Flash({ flash }: { flash: FlashMessage | null }) {
  if (!flash) return null;
  return (
    <p className={"msg " + (flash.ok ? "ok" : "error")} role={flash.ok ? "status" : "alert"}>
      {flash.text}
    </p>
  );
}
