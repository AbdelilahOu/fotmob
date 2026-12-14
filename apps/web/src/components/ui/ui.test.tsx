/**
 * Interaction tests for the styled base components: the behaviour comes from UI SDK, these
 * check it survives our wrappers (keyboard, labelling).
 */
import { cleanup, fireEvent, screen, waitFor } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { renderWithI18n } from "~/test/render-with-i18n";

import { Button } from "./button";
import { Select } from "./select";

const options = [
  { value: "eng.1", label: "Premier League" },
  { value: "esp.1", label: "LaLiga" },
  { value: "ita.1", label: "Serie A" },
];

afterEach(cleanup);

function key(target: Element, name: string) {
  fireEvent.keyDown(target, { key: name, code: name });
  fireEvent.keyUp(target, { key: name, code: name });
}

describe("Button", () => {
  it("renders a native button that responds to clicks", () => {
    let clicks = 0;
    renderWithI18n(() => <Button onClick={() => clicks++}>Replay</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    expect(clicks).toBe(1);
  });
});

describe("Select", () => {
  it("opens with the keyboard, moves with arrows and chooses with Enter", async () => {
    const [value, setValue] = createSignal<string | null>(null);
    renderWithI18n(() => (
      <Select
        label="League"
        placeholder="Choose"
        options={options}
        value={value()}
        onValueChange={(next: string | null) => setValue(next)}
      />
    ));
    const trigger = screen.getByRole("combobox", { name: "League" });
    trigger.focus();
    key(trigger, "ArrowDown");

    const listbox = await screen.findByRole("listbox");
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("data-highlighted")).not.toBeNull(),
    );
    const first = document.activeElement as HTMLElement;
    expect(first.textContent).toContain("Premier League");

    key(first, "ArrowDown");
    await waitFor(() => expect(document.activeElement?.textContent).toContain("LaLiga"));
    key(document.activeElement as HTMLElement, "Enter");

    await waitFor(() => expect(value()).toBe("esp.1"));
    await waitFor(() => expect(trigger.getAttribute("aria-expanded")).toBe("false"));
    expect(listbox.hidden).toBe(true);
    expect(trigger.textContent).toContain("LaLiga");
  });
});
