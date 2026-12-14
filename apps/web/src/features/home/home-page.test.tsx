import { cleanup, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { renderWithI18n } from "~/test/render-with-i18n";

import { HomePage } from "./home-page";

describe("HomePage", () => {
  afterEach(cleanup);

  it("names the app and lists the five leagues", () => {
    renderWithI18n(() => <HomePage />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Goal Replays");
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByText(/Premier League/)).toBeTruthy();
  });
});
