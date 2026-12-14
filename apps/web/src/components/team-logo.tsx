import type { Team } from "@fotmob/espn";
import { createSignal, Show } from "solid-js";

import { cx } from "~/components/ui/cx";
import { teamFill } from "~/lib/colors";

/** ESPN team crest, or a badge with the team code in its colour when the logo is missing. */
export function TeamLogo(props: { team: Team; class?: string }) {
  const [failed, setFailed] = createSignal(false);
  return (
    <Show
      when={props.team.logo && !failed()}
      fallback={
        <span
          aria-hidden="true"
          class={cx(
            "inline-flex shrink-0 items-center justify-center rounded-full text-[0.55rem] font-bold text-white",
            props.class ?? "size-6",
          )}
          style={{ background: teamFill(props.team) }}
        >
          {props.team.abbr.slice(0, 3)}
        </span>
      }
    >
      <img
        src={props.team.logo}
        alt=""
        loading="lazy"
        decoding="async"
        width="40"
        height="40"
        onError={() => setFailed(true)}
        class={cx("shrink-0 object-contain", props.class ?? "size-6")}
      />
    </Show>
  );
}
