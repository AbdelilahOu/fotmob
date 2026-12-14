import { cleanup, screen } from "@solidjs/testing-library";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { renderWithI18n } from "~/test/render-with-i18n";

import { HomePage } from "./home-page";

describe("HomePage", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("names the app and lists the five leagues", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    renderWithI18n(() => (
      <QueryClientProvider client={queryClient}>
        <HomePage />
      </QueryClientProvider>
    ));

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Goal Replays");
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByText(/Premier League/)).toBeTruthy();
  });
});
