// Opens the whole app at an address, as a browser would.

import { render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { App } from "../App";

// The admin's pages come apart (App): here already, no test waits for them.
await import("../pages/admin/AdminRoutes");

/** Returns the person at the keyboard and the mouse. */
export function openApp(address: string) {
  window.history.replaceState(null, "", address);
  render(<App />);
  return userEvent.setup();
}

/** Opens the gift of a text field, and adds one of its emojis. */
export async function addEmoji(user: UserEvent, field: string, emoji: string) {
  const name = `Ajouter un émoji : ${field}`;
  await user.click(screen.getByRole("button", { name }));
  await user.click(within(screen.getByRole("group", { name })).getByRole("button", { name: emoji }));
}
