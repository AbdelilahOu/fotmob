/**
 * Reference interaction test: render a Solid 2 component, fire a DOM event, assert on the
 * updated output. UI SDK components (#6) are tested the same way.
 */
import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { describe, expect, it } from "vite-plus/test";

function Counter() {
  const [count, setCount] = createSignal(0);
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      Clicked {count()} times
    </button>
  );
}

describe("Solid 2 interaction", () => {
  it("updates the DOM after a click", async () => {
    render(() => <Counter />);
    const button = screen.getByRole("button");
    expect(button.textContent).toBe("Clicked 0 times");

    fireEvent.click(button);

    expect(await screen.findByText("Clicked 1 times")).toBe(button);
  });
});
