import { isLeague } from "@fotmob/espn";
import { Title } from "@solidjs/meta";
import { useParams } from "@solidjs/router";
import { Show } from "solid-js";

import { buttonClass } from "~/components/ui/button";
import { EmptyState } from "~/components/ui/states";
import { LeaguePage } from "~/features/league/league-page";
import { useI18n } from "~/i18n";

export default function LeagueRoute() {
  const params = useParams<{ slug: string }>();
  const { t } = useI18n();
  const slug = () => (isLeague(params.slug) ? params.slug : undefined);

  return (
    <Show
      when={slug()}
      fallback={
        <div class="mx-auto w-full max-w-page">
          <Title>{t("league.unknownTitle")}</Title>
          <EmptyState
            title={t("league.unknownTitle")}
            description={t("league.unknownDescription")}
            action={
              <a href="/" class={buttonClass("secondary", "sm")}>
                {t("common.backHome")}
              </a>
            }
          />
        </div>
      }
    >
      {(league) => <LeaguePage league={league()} />}
    </Show>
  );
}
