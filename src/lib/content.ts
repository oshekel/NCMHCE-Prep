"use client";
import { useEffect, useState } from "react";
import { authedFetch } from "./supabase-browser";
import type { CaseStudy, ContentIndex, Unit } from "./types";

const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

export function loadContent<T>(kind: "index" | "unit" | "case", id?: string): Promise<T> {
  const key = `${kind}:${id ?? ""}`;
  if (cache.has(key)) return Promise.resolve(cache.get(key) as T);
  if (!inflight.has(key)) {
    const p = authedFetch(`/api/content?kind=${kind}${id ? `&id=${encodeURIComponent(id)}` : ""}`)
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Could not load (${r.status})`);
        return r.json();
      })
      .then((d) => {
        cache.set(key, d);
        return d;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return inflight.get(key) as Promise<T>;
}

function useContent<T>(kind: "index" | "unit" | "case", id?: string) {
  const key = `${kind}:${id ?? ""}`;
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key, data: cache.get(key) as T | undefined });
  useEffect(() => {
    let live = true;
    loadContent<T>(kind, id).then(
      (data) => live && setState({ key, data }),
      (e: Error) => live && setState({ key, error: e.message }),
    );
    return () => {
      live = false;
    };
  }, [kind, id, key]);
  const fresh = state.key === key;
  return { data: fresh ? state.data : (cache.get(key) as T | undefined), error: fresh ? state.error : undefined };
}

export const useIndex = () => useContent<ContentIndex>("index");
export const useUnit = (id: string) => useContent<Unit>("unit", id);
export const useCase = (id: string) => useContent<CaseStudy>("case", id);

export function useHashRoute(): string[] {
  const [hash, setHash] = useState("");
  useEffect(() => {
    const on = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    on();
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
}

export const go = (path: string) => {
  window.location.hash = path;
};

export function shuffle<T>(arr: T[], seed = Math.random()): T[] {
  const a = [...arr];
  let s = Math.floor(seed * 2 ** 31) || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function useAllUnits(ids: string[] | undefined) {
  const [units, setUnits] = useState<Unit[] | null>(null);
  const key = ids?.join(",") ?? "";
  useEffect(() => {
    if (!key) return;
    let live = true;
    Promise.all(key.split(",").map((id) => loadContent<Unit>("unit", id))).then((u) => live && setUnits(u), () => live && setUnits([]));
    return () => {
      live = false;
    };
  }, [key]);
  return units;
}

/** Units in study order: Assessment & Diagnosis first, then Core Counseling Attributes. */
export function orderedUnits(index: ContentIndex) {
  const areaOrder = index.areas.map((a) => a.id);
  return [...index.units].sort((a, b) => areaOrder.indexOf(a.domain) - areaOrder.indexOf(b.domain) || a.order - b.order);
}
