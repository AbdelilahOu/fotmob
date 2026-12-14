# Product overview

**Goal Replays** lets one person check the goals of the top five European leagues (Premier
League, LaLiga, Serie A, Bundesliga, Ligue 1):

1. Pick a date (today, yesterday, any past day).
2. See that day's matches per league.
3. Open a match: its goals, each with the scorer and the assister.
4. Open a goal: a 2D pitch replay of the buildup, from the ball events ESPN records.

Data must be current, including yesterday's matches. It comes from ESPN's public, unofficial
JSON feed ([DATA_SOURCES](DATA_SOURCES.md)).

## Out of scope (for now)

- Accounts, favourites, stored data, notifications, background jobs.
- Player tracking: the feed has ball events only, so the replay shows the ball and the player on
  the ball, never invented positions of the other 21.
- Heatmaps and other statistics: later ([ROADMAP](ROADMAP.md)).
- Languages other than English (the i18n setup is ready for them).

## Constraints

- Cloudflare Workers **Free plan** only.
- The feed is unofficial and can change without notice; the app must fail visibly, not silently.
