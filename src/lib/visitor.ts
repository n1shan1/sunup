import { createHash } from "node:crypto";
import { admin } from "./admin";
import { env, limit } from "./env";
import type { session } from "./session";

/**
 * The visitor's IP address, used only for limits.
 * The last entry is the one our own proxy added. Earlier ones come from the
 * visitor, who could invent a new one for each request.
 */
export function clientAddress(headers: Headers): string {
  const name = process.env.CLIENT_IP_HEADER || "x-forwarded-for";
  return headers.get(name)?.split(",").at(-1)?.trim() || "unknown";
}

/** Stands in for the address in the database, so the address itself is never stored. */
export const clientKey = (headers: Headers) => createHash("sha256").update(env("SUPABASE_SECRET_KEY") + clientAddress(headers)).digest("hex");

/** Gives the visitor a private area, tied to a cookie. Returns what went wrong, or nothing. */
export async function startVisitor(db: Awaited<ReturnType<typeof session>>, headers: Headers): Promise<string | undefined> {
  const { data: allowed } = await admin().rpc("allow_use", { p_client: `start ${clientKey(headers)}`, p_limit: limit("DEMO_START_LIMIT", 10) }).throwOnError();
  if (!allowed) return "You’ve started several demos in the last hour. Try again later.";
  const { error } = await db.auth.signInAnonymously();
  if (error) {
    console.error("Couldn’t start a visitor", error);
    return "That didn’t work. Try again in a minute.";
  }
}
