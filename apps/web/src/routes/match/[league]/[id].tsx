import { isLeague } from "@fotmob/espn";
import { Title } from "@solidjs/meta";
import { useParams } from "@solidjs/router";
import { Show } from "solid-js";

import { buttonClass } from "~/components/ui/button";
import { EmptyState } from "~/components/ui/states";
import { MatchPage } from "~/features/match/match-page";
import { useI18n } from "~/i18n";

export default function MatchRoute() {
  const params = useParams<{ league: string; id: string }>();
  const { t } = useI18n();
  const valid = () =>
    isLeague(params.league) && params.id ? { league: params.league, id: params.id } : undefined;

  return (
    <Show
      when={valid()}
      fallback={
        <div class="mx-auto w-full max-w-page">
          <Title>{t("match.notFoundTitle")}</Title>
          <EmptyState
            title={t("match.notFoundTitle")}
            description={t("match.notFoundDescription")}
            action={
              <a href="/" class={buttonClass("secondary", "sm")}>
                {t("common.backHome")}
              </a>
            }
          />
        </div>
      }
    >
      {(match) => <MatchPage league={match().league} id={match().id} />}
    </Show>
  );
}
