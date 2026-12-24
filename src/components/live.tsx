"use client";

import type { RealtimeClient } from "@supabase/realtime-js";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

type News = { lead_id: string; actor: string; action: string; detail: { name?: string; service?: string } };

/**
 * Keeps the page true without a reload. The database reports each change, and the page is then rendered again on the server.
 * If the connection is down, it asks every 20 seconds instead. The token is short-lived, and only reads what this visitor may read.
 */
export function Live({ url, apiKey, token, business }: { url: string; apiKey: string; token: string; business: string }) {
  const router = useRouter();
  const client = useRef<RealtimeClient>(undefined);
  const latest = useRef(token);
  const [on, setOn] = useState(false);
  const [news, setNews] = useState<News>();
  // The notice belongs to the page it appeared on. Afterwards the lead is in the list.
  const path = usePathname(), [shownOn, setShownOn] = useState(path);
  if (path !== shownOn) { setShownOn(path); setNews(undefined); }

  // One refresh at a time. A change that arrives during a refresh asks for another one right after it, so none is missed.
  const [asked, setAsked] = useState(0), answered = useRef(0);
  const [pending, start] = useTransition();
  const refresh = useCallback(() => setAsked((n) => n + 1), []);
  useEffect(() => {
    if (pending || answered.current === asked) return;
    answered.current = asked;
    start(() => router.refresh());
  }, [asked, pending, router]);

  useEffect(() => { latest.current = token; client.current?.setAuth(token); }, [token]);
  useEffect(() => {
    let left = false;
    void import("@supabase/realtime-js").then(async ({ RealtimeClient }) => {
      const live = new RealtimeClient(`${url.replace(/^http/, "ws")}/realtime/v1`, { params: { apikey: apiKey }, accessToken: async () => latest.current });
      await live.setAuth(); // Before joining. Without it, the database takes the visitor for a stranger.
      if (left) return void live.disconnect();
      client.current = live;
      live.channel("activity").on("postgres_changes", { event: "INSERT", schema: "public", table: "activity", filter: `business_id=eq.${business}` }, ({ new: row }) => {
        refresh();
        if ((row as News).actor === "customer") setNews(row as News);
      }).on("system", {}, (answer: { extension?: string; status?: string }) => {
        // "Subscribed" only means that the channel is open. This is the database's own yes or no.
        if (!left && answer.extension === "postgres_changes") { setOn(answer.status === "ok"); refresh(); }
      }).subscribe((status) => { if (!left && status !== "SUBSCRIBED") setOn(false); });
    }).catch(() => {});
    return () => { left = true; client.current?.disconnect(); client.current = undefined; };
  }, [url, apiKey, business, refresh]);
  useEffect(() => {
    // Waiting times grow even when nothing happens.
    const look = () => { if (document.visibilityState === "visible") refresh(); };
    const timer = setInterval(look, on ? 60_000 : 20_000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [on, refresh]);

  return (
    <div role="status" data-live={on} className="fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-md empty:hidden sm:bottom-6">
      {news && (
        <div className="news flex items-center gap-4 rounded-lg bg-ink py-3 pr-2 pl-4 text-page shadow-lg">
          <p className="min-w-0 flex-1"><strong className="font-semibold">{news.action === "created" ? "New lead" : "New message"} from {news.detail.name}</strong><br />{news.detail.service}</p>
          <Link href={`/leads/${news.lead_id}`} onClick={() => setNews(undefined)} className="flex min-h-11 items-center rounded-md px-3 font-semibold underline underline-offset-4">Open</Link>
          <button type="button" onClick={() => setNews(undefined)} className="grid size-11 place-items-center rounded-md" aria-label="Dismiss"><svg viewBox="0 0 16 16" className="size-4" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
        </div>
      )}
    </div>
  );
}
