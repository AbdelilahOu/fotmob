import type { Session } from "@fotmob/auth";
import type { Database } from "@fotmob/db";

export type Context = {
  session: Session | null;
  db: Database;
};
