import { LEAGUES } from "@fotmob/espn";
import { For } from "solid-js";

import { Card, Page } from "~/components/ui";
import { useI18n } from "~/i18n";

/** Landing screen. The date picker, match list and replay arrive with issue #5 (ROADMAP). */
export function HomePage() {
  const { t } = useI18n();
  return (
    <Page title={t("app.name")} description={t("home.description")}>
      <Card>
        <h2 class="text-heading font-semibold">{t("home.leagues")}</h2>
        <ul class="mt-3 flex flex-col gap-1 text-ink-muted">
          <For each={LEAGUES}>
            {(league) => (
              <li>
                {league.name} <span class="text-ink-subtle">· {league.country}</span>
              </li>
            )}
          </For>
        </ul>
      </Card>
    </Page>
  );
}
