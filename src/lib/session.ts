import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Database } from "./database.types";
import { env } from "./env";

type NewCookies = { name: string; value: string; options: CookieOptions }[];
interface CookieJar {
  getAll(): { name: string; value: string }[];
  setAll(cookies: NewCookies): void;
}

/** Acts as the visitor, so row-level security limits what it can reach. */
export function userClient(jar: CookieJar) {
  return createServerClient<Database>(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    cookies: jar,
    // Only the server reads the session, so page scripts never need it.
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
  });
}

export const session = cache(async () => {
  const jar = await cookies();
  return userClient({
    getAll: () => jar.getAll(),
    setAll(changes) {
      try {
        for (const { name, value, options } of changes) jar.set(name, value, options);
      } catch {
        // Pages cannot set cookies. The proxy has already refreshed the session by then.
      }
    },
  });
});

export type Business = NonNullable<Awaited<ReturnType<typeof myBusiness>>>;
/** The business's time. A demo starts at 7 in the morning, so its clock differs from the real one. */
export const businessNow = (b: Pick<Business, "clock_ahead_seconds">) => new Date(Date.now() + (b.clock_ahead_seconds ?? 0) * 1000);

/** The visitor's business, or nothing if they haven't started a demo. */
export const myBusiness = cache(async () => {
  if (!(await cookies()).getAll().some((c) => c.name.includes("auth-token"))) return null;
  const { data } = await (await session()).from("business").select("id, form_id, name, phone, time_zone, services, reply_target_minutes, clock_ahead_seconds, member(role)").maybeSingle().throwOnError();
  return data && { ...data, role: data.member[0].role as "owner" | "staff" };
});
