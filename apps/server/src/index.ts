import { initLogger } from "evlog";

import { createApp } from "./http/app";

initLogger({
  env: { service: "fotmob-server" },
});

const app = createApp();

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<Env>;
