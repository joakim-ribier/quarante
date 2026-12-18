import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import "../i18n";
import { Modal } from "./Modal";
import { notify, Toasts } from "./Toasts";

describe("toasts", () => {
  it("says how an action went, an error kept until she closes it", async () => {
    const user = userEvent.setup();
    render(<Toasts />);

    act(() => void notify({ ok: false, text: "Une légende : trop long." }));

    expect(await screen.findByText("Une légende : trop long.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Fermer le message" }));
    await waitFor(() => expect(screen.queryByText("Une légende : trop long.")).toBeNull());
  });

  it("shows in the window open, not under it", async () => {
    render(
      <>
        <Toasts />
        <Modal label="Mon souvenir" onClose={() => undefined}>
          <p>Le souvenir</p>
        </Modal>
      </>,
    );

    act(() => void notify({ ok: true, text: "Enregistré." }));

    const dialog = screen.getByRole("dialog", { name: "Mon souvenir" });
    expect(await within(dialog).findByText("Enregistré.")).toBeTruthy();
    expect(within(dialog).getByRole("region", { name: "Messages" })).toBeTruthy();
  });
});
