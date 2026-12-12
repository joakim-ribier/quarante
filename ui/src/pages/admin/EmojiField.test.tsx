import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { EMOJI_AN } from "../../lib/emoji";
import { EmojiField } from "./EmojiField";

/** The field, holding its text as the forms do. */
function Form({ text, maxLength = 80 }: { text: string; maxLength?: number }) {
  const [value, setValue] = useState(text);
  return <EmojiField label="Titre" value={value} maxLength={maxLength} onChange={setValue} />;
}

function openField(text: string, maxLength?: number) {
  render(<Form text={text} maxLength={maxLength} />);
  return { user: userEvent.setup(), field: screen.getByRole<HTMLInputElement>("textbox", { name: "Titre" }) };
}

const gift = () => screen.getByRole("button", { name: "Ajouter un émoji : Titre" });
const emoji = (name: string) => screen.getByRole("button", { name });

describe("the emojis", () => {
  it("show once the gift is opened", async () => {
    const { user } = openField("Bonjour");

    expect(screen.queryByRole("button", { name: "🎁" })).toBeNull();
    await user.click(gift());
    expect(emoji("🎁")).toBeTruthy();
  });
});

describe("an emoji", () => {
  it("goes where the cursor is, and the writing goes on after it", async () => {
    const { user, field } = openField("Bonjour toi");

    await user.click(field);
    field.setSelectionRange(7, 7);
    await user.click(gift());
    await user.click(emoji("🥰"));
    await user.keyboard("!");

    expect(field.value).toBe("Bonjour🥰! toi");
  });

  it("takes the place of the selected text", async () => {
    const { user, field } = openField("Bonjour toi");

    await user.click(field);
    field.setSelectionRange(8, 11);
    await user.click(gift());
    await user.click(emoji("🌹"));

    expect(field.value).toBe("Bonjour 🌹");
  });

  it("goes at the end when the field is not being written in", async () => {
    const { user, field } = openField("Bonjour");

    await user.click(gift());
    await user.click(emoji("🎁"));
    await user.click(emoji("🎉"));

    expect(field.value).toBe("Bonjour🎁🎉");
  });

  it("can be the title's stamped AN, inside a word", async () => {
    const { user, field } = openField("quarte");

    await user.click(field);
    field.setSelectionRange(4, 4);
    await user.click(gift());
    await user.click(emoji("AN"));

    expect(field.value).toBe(`quar${EMOJI_AN}te`);
  });

  it("is left out when the text would be too long", async () => {
    const { user, field } = openField("Bonjour", 8);

    await user.click(gift());
    await user.click(emoji("🎂"));

    expect(field.value).toBe("Bonjour");
  });
});
