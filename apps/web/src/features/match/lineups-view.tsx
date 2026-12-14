import {
  slotForPosition,
  slotToPitch,
  type Lineup,
  type MatchSummary,
  type Team,
} from "@fotmob/espn";
import { createMemo, For, Show } from "solid-js";

import { TeamLogo } from "~/components/team-logo";
import { Card } from "~/components/ui/layout";
import { EmptyState } from "~/components/ui/states";
import { useI18n } from "~/i18n";
import { matchPaints, type TeamPaint } from "~/lib/colors";

import { PitchPlayerMarker, PitchSvg } from "./pitch-svg";

export function LineupsView(props: { summary: MatchSummary }) {
  const { t } = useI18n();
  const paints = createMemo(() =>
    matchPaints(props.summary.header.home, props.summary.header.away),
  );
  const home = () => props.summary.lineups.home;
  const away = () => props.summary.lineups.away;
  const hasLineups = () => home().starters.length > 0 || away().starters.length > 0;

  const placedStarters = (lineup: Lineup) =>
    lineup.starters
      .map((entry) => {
        const player = props.summary.players[entry.playerId];
        if (!player) return undefined;
        const slot = entry.slot ?? slotForPosition(player.position);
        const point = slotToPitch(slot, lineup.side);
        return { player, point };
      })
      .filter((x): x is NonNullable<typeof x> => x !== undefined);

  const homePlaced = createMemo(() => placedStarters(home()));
  const awayPlaced = createMemo(() => placedStarters(away()));

  return (
    <Show
      when={hasLineups()}
      fallback={
        <EmptyState
          title={t("match.lineups.noLineupsTitle")}
          description={t("match.lineups.noLineupsDescription")}
        />
      }
    >
      <div class="flex flex-col gap-5">
        <div class="overflow-hidden rounded-card bg-stage text-white shadow-raised">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div class="flex items-center gap-2.5">
              <TeamLogo team={props.summary.header.home} class="size-6" />
              <span class="font-semibold">{props.summary.header.home.short}</span>
              <span class="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-white/85">
                {home().formation || t("match.lineups.formationUnknown")}
              </span>
            </div>
            <span class="text-xs font-medium text-white/65">{t("match.lineups.heading")}</span>
            <div class="flex items-center gap-2.5">
              <span class="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-white/85">
                {away().formation || t("match.lineups.formationUnknown")}
              </span>
              <span class="font-semibold">{props.summary.header.away.short}</span>
              <TeamLogo team={props.summary.header.away} class="size-6" />
            </div>
          </div>

          <div class="p-2 sm:p-4">
            <PitchSvg label={t("match.lineups.pitchLabel")}>
              <For each={homePlaced()}>
                {(item) => (
                  <PitchPlayerMarker
                    point={item.point}
                    paint={paints().home}
                    label={item.player.lastName}
                    player={item.player}
                    radius={2.5}
                  />
                )}
              </For>
              <For each={awayPlaced()}>
                {(item) => (
                  <PitchPlayerMarker
                    point={item.point}
                    paint={paints().away}
                    label={item.player.lastName}
                    player={item.player}
                    radius={2.5}
                  />
                )}
              </For>
            </PitchSvg>
          </div>

          <p class="border-t border-white/10 bg-stage-raised/70 px-4 py-2.5 text-xs text-white/70">
            {t("match.lineups.disclaimer")}
          </p>
        </div>

        <div class="grid gap-4 md:grid-cols-2">
          <BenchCard
            team={props.summary.header.home}
            lineup={home()}
            paint={paints().home}
            players={props.summary.players}
          />
          <BenchCard
            team={props.summary.header.away}
            lineup={away()}
            paint={paints().away}
            players={props.summary.players}
          />
        </div>
      </div>
    </Show>
  );
}

function BenchCard(props: {
  team: Team;
  lineup: Lineup;
  paint: TeamPaint;
  players: MatchSummary["players"];
}) {
  const { t } = useI18n();
  const benchPlayers = createMemo(() =>
    props.lineup.bench
      .map((entry) => props.players[entry.playerId])
      .filter((p): p is NonNullable<typeof p> => p !== undefined),
  );

  return (
    <Card class="p-4 sm:p-5">
      <div class="mb-3 flex items-center justify-between gap-2 border-b border-line pb-2.5">
        <div class="flex items-center gap-2">
          <TeamLogo team={props.team} class="size-5" />
          <h3 class="text-sm font-semibold text-ink">{props.team.short}</h3>
        </div>
        <span class="text-xs font-medium text-ink-subtle">{t("match.lineups.benchHeading")}</span>
      </div>
      <ul class="flex flex-col divide-y divide-line/60">
        <For each={benchPlayers()}>
          {(player) => (
            <li class="flex items-center gap-2.5 py-2 text-sm">
              <span
                class="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums"
                style={{ background: props.paint.fill, color: props.paint.ink }}
              >
                {player.jersey || "–"}
              </span>
              <span class="min-w-0 flex-1 truncate font-medium text-ink">{player.name}</span>
              <Show when={player.subbedIn}>
                <span class="rounded-full bg-success-soft px-2 py-0.5 text-[0.7rem] font-semibold text-success">
                  {t("match.lineups.subbedIn")}
                </span>
              </Show>
              <span class="shrink-0 text-xs font-medium text-ink-subtle">{player.position}</span>
            </li>
          )}
        </For>
      </ul>
    </Card>
  );
}
