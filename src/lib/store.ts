"use client";
import { useSyncExternalStore } from "react";
import { DEMO, supabase } from "./supabase-browser";

/**
 * Progress store: a key/value map mirrored to the `progress` table in Supabase
 * (one row per key) and to localStorage so the app opens instantly and keeps
 * working offline. Writes are batched and retried.
 */
type Json = unknown;
let userId: string | null = null;
let data: Record<string, Json> = {};
let version = 0;
const listeners = new Set<() => void>();
const dirty = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let syncState: "idle" | "saving" | "offline" = "idle";

const lsKey = () => `ncmhce:${userId}`;
const lsDirtyKey = () => `ncmhce-dirty:${userId}`;

function emit() {
  version++;
  listeners.forEach((l) => l());
}

function persistLocal() {
  try {
    localStorage.setItem(lsKey(), JSON.stringify(data));
    localStorage.setItem(lsDirtyKey(), JSON.stringify([...dirty]));
  } catch {}
}

export async function loadStore(uid: string) {
  userId = uid;
  try {
    data = JSON.parse(localStorage.getItem(lsKey()) ?? "{}");
    for (const k of JSON.parse(localStorage.getItem(lsDirtyKey()) ?? "[]")) dirty.add(k);
  } catch {
    data = {};
  }
  emit();
  if (DEMO) return;
  const { data: rows, error } = await supabase().from("progress").select("key,value");
  if (!error && rows) {
    const remote: Record<string, Json> = {};
    for (const r of rows) remote[r.key] = r.value;
    // Local unsynced edits win over the server copy.
    for (const k of dirty) if (k in data) remote[k] = data[k];
    data = remote;
    persistLocal();
    emit();
  }
  if (dirty.size) scheduleFlush(0);
}

export function clearStore() {
  userId = null;
  data = {};
  dirty.clear();
  emit();
}

export function getKey<T>(key: string, fallback: T): T {
  return (key in data ? (data[key] as T) : fallback);
}

export function setKey<T>(key: string, value: T) {
  data = { ...data, [key]: value };
  dirty.add(key);
  persistLocal();
  emit();
  scheduleFlush(800);
}

export function updateKey<T>(key: string, fallback: T, fn: (prev: T) => T) {
  setKey(key, fn(getKey(key, fallback)));
}

export function allKeys(prefix: string): [string, Json][] {
  return Object.entries(data).filter(([k]) => k.startsWith(prefix));
}

function scheduleFlush(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, ms);
}

async function flush() {
  if (!userId || !dirty.size) return;
  if (DEMO) {
    dirty.clear();
    persistLocal();
    return;
  }
  const keys = [...dirty];
  const rows = keys.map((key) => ({ user_id: userId, key, value: data[key] ?? null, updated_at: new Date().toISOString() }));
  syncState = "saving";
  emit();
  const { error } = await supabase().from("progress").upsert(rows, { onConflict: "user_id,key" });
  if (error) {
    syncState = "offline";
    emit();
    scheduleFlush(15000);
    return;
  }
  keys.forEach((k) => dirty.delete(k));
  syncState = "idle";
  persistLocal();
  emit();
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => scheduleFlush(0));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Re-renders the caller whenever any progress changes. */
export function useStore() {
  useSyncExternalStore(subscribe, () => version, () => 0);
  return { get: getKey, set: setKey, update: updateKey, sync: syncState };
}

// ---------- shared helpers built on the store ----------

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type Activity = Record<string, number>;
export function logActivity(points = 1) {
  updateKey<Activity>("activity", {}, (a) => ({ ...a, [today()]: (a[today()] ?? 0) + points }));
}

export function streak(): { days: number; doneToday: boolean } {
  const a = getKey<Activity>("activity", {});
  const t = today();
  const doneToday = (a[t] ?? 0) > 0;
  let d = doneToday ? t : addDays(t, -1);
  let n = 0;
  while ((a[d] ?? 0) > 0) {
    n++;
    d = addDays(d, -1);
  }
  return { days: n, doneToday };
}

export type Settings = {
  name: string;
  examDate: string;
  outline: "auto" | "cur" | "n27";
  newCardsPerDay: number;
  speed: number;
  voice: "natural" | "device";
};
export const defaultSettings: Settings = {
  name: "",
  examDate: "",
  outline: "auto",
  newCardsPerDay: 20,
  speed: 1,
  voice: "natural",
};
export function settings(): Settings {
  return { ...defaultSettings, ...getKey<Partial<Settings>>("settings", {}) };
}
/** Exams on or after July 1, 2027 use the new outline. */
export function activeOutline(): "cur" | "n27" {
  const s = settings();
  if (s.outline !== "auto") return s.outline;
  return s.examDate && s.examDate >= "2027-07-01" ? "n27" : "cur";
}
