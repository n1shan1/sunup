"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { RANGES, type Filters } from "@/lib/filters";
import { SOURCES } from "@/lib/words";

/** Writes the choices into the address, so that a link shows the same view. It works as a plain form too. */
export function FilterBar({ filters: f, today, more }: { filters: Filters; today: string; more?: { name: string; label: string; value: string; options: Record<string, string> } }) {
  const router = useRouter(), path = usePathname(), now = useSearchParams();
  const [pending, start] = useTransition();
  const [custom, setCustom] = useState(f.range === "custom");
  const go = (form: HTMLFormElement) => {
    const query = new URLSearchParams(now.toString());
    query.delete("page");
    const data = new FormData(form);
    for (const name of ["range", "source", "from", "to", more?.name].filter((n) => n !== undefined)) {
      const value = String(data.get(name) ?? "");
      if (value) query.set(name, value); else query.delete(name);
    }
    start(() => router.replace(query.size ? `${path}?${query}` : path, { scroll: false }));
  };
  return (
    <form method="get" action={path} data-pending={pending || undefined} className="filters flex flex-wrap items-end gap-x-3 gap-y-2" onSubmit={(e) => { e.preventDefault(); go(e.currentTarget); }}>
      <label className="field w-[calc(50%-0.375rem)] sm:w-40">Period
        <select name="range" defaultValue={f.range} key={f.range} onChange={(e) => { const own = e.target.value === "custom"; setCustom(own); if (!own) go(e.target.form!); }}>
          {Object.entries(RANGES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      {custom && (
        <>
          <label className="field">From<input type="date" name="from" defaultValue={f.from} max={today} required /></label>
          <label className="field">To<input type="date" name="to" defaultValue={f.to} max={today} required /></label>
        </>
      )}
      <label className="field w-[calc(50%-0.375rem)] sm:w-40">Source
        <select name="source" defaultValue={f.source ?? ""} key={`s${f.source}`} onChange={(e) => go(e.target.form!)}>
          <option value="">All sources</option>
          {Object.entries(SOURCES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      {more && (
        <label className="field w-[calc(50%-0.375rem)] sm:w-40">{more.label}
          <select name={more.name} defaultValue={more.value} key={`m${more.value}`} onChange={(e) => go(e.target.form!)}>
            {Object.entries(more.options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
      )}
      {custom ? <button type="submit" className="button-quiet">Show</button> : <noscript><button type="submit" className="button-quiet">Show</button></noscript>}
    </form>
  );
}
