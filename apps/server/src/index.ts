import { initLogger } from "evlog";

import { createApp } from "./http/app";

// Durable Object classes must be exported from the Worker's main module (#10).
export { LiveMatch } from "./live/live-match";

initLogger({
  env: { service: "fotmob-server" },
});

const app = createApp();

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<Env>;
