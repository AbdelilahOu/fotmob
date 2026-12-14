/**
 * Deterministic Worker name (ADR-003). Pure: no Alchemy, no env.
 *
 * The app Worker gets a fixed name instead of Alchemy's random-suffixed physical name, so its
 * workers.dev URL (`https://<name>.<account subdomain>.workers.dev`) stays the same across deploys.
 */

/** A workers.dev hostname label: lowercase letters, digits and dashes, at most 63 characters. */
const toDnsLabel = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63)
    .replace(/-+$/g, "");

/** The app Worker's script name for a stage, e.g. `fotmob-prod`. */
export const appWorkerName = (stage: string) => toDnsLabel(`fotmob-${stage}`);
