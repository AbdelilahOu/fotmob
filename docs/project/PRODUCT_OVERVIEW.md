# Product overview

**Goal Replays** is a full-match app for the top five European leagues (Premier League, LaLiga,
Serie A, Bundesliga, Ligue 1):

1. **Home:** the five leagues with their logos, and each league's latest or today's matches with
   team logos and scores.
2. **League page:** the league logo, **fixtures** by matchday (from the league calendar: kickoff
   time or score and status) and the **table** (rank, team and logo, P W D L GF GA GD Pts).
3. **Match page:** header with both teams' logos, score, status and scorers, and a **2D replay
   of the whole match**:
   - a pitch where the ball moves along the events ESPN records, with the player on the ball;
   - an event feed (passes, shots, saves, goals, cards, subs…), newest first, click to jump;
   - a timeline over both halves with markers for goals, cards and subs, play/pause,
     **speed-up** (1× to 60×), "next key event" and "play this goal" (the goal's buildup);
   - a lineups tab: both formations as a diagram with shirt numbers and names, plus the bench.

Data must be current, including today's and yesterday's matches, and live matches move on. It
comes from ESPN's public, unofficial JSON feed ([DATA_SOURCES](DATA_SOURCES.md)): scoreboard,
summary and standings through our Worker, plays fetched by the browser directly (ADR-010).

## Out of scope (for now)

- Accounts, favourites, stored data, notifications, background jobs.
- Player tracking: the feed has ball events only, so the replay shows the ball and the player on
  the ball, never invented positions of the other 21. Lineup positions are a formation diagram.
- Heatmaps and other statistics: later ([ROADMAP](ROADMAP.md)).
- Languages other than English (the i18n setup is ready for them).

## Constraints

- Cloudflare Workers **Free plan** only.
- The feed is unofficial and can change without notice; the app must fail visibly, not silently.
