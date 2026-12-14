import { LEAGUES } from "@fotmob/espn";
import { For } from "solid-js";

import { cx, focusRing } from "~/components/ui/cx";
import { IconBall } from "~/components/ui/icons";
import { useI18n } from "~/i18n";
import { leagueLogo } from "~/lib/leagues";

export function AppHeader() {
  const { t } = useI18n();
  return (
    <header class="sticky top-0 z-30 border-b border-white/10 bg-stage/95 text-white backdrop-blur">
      <div class="mx-auto flex h-14 w-full max-w-page items-center gap-4 px-4 sm:px-6">
        <a
          href="/"
          class={cx("flex shrink-0 items-center gap-2 rounded-control font-bold", focusRing)}
        >
          <span class="flex size-8 items-center justify-center rounded-full bg-pitch text-white">
            <IconBall class="size-5" />
          </span>
          <span class="hidden tracking-tight sm:inline">{t("app.name")}</span>
        </a>
        <nav aria-label={t("nav.leagues")} class="ms-auto overflow-x-auto [scrollbar-width:none]">
          <ul class="flex items-center gap-1">
            <For each={LEAGUES}>
              {(league) => (
                <li>
                  <a
                    href={`/league/${league.slug}`}
                    class={cx(
                      "flex h-10 items-center gap-2 rounded-full px-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white data-active:bg-white/15 data-active:text-white",
                      focusRing,
                    )}
                  >
                    <img src={leagueLogo(league.slug, true)} alt="" class="size-6 object-contain" />
                    <span class="hidden lg:inline">{league.name}</span>
                    <span class="sr-only lg:hidden">{league.name}</span>
                  </a>
                </li>
              )}
            </For>
          </ul>
        </nav>
      </div>
    </header>
  );
}
