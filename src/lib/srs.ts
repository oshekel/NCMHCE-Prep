import { addDays, getKey, setKey, today } from "./store";

/** Simplified SM-2 spaced repetition. */
export type CardState = { ease: number; ivl: number; due: string; reps: number; lapses: number; seen: string };
export type Grade = 0 | 1 | 2 | 3; // again, hard, good, easy

export const cardKey = (id: string) => `c:${id}`;

export function cardState(id: string): CardState | null {
  return getKey<CardState | null>(cardKey(id), null);
}

export function nextIntervals(s: CardState | null): Record<Grade, number> {
  const ease = s?.ease ?? 2.5;
  const ivl = s?.ivl ?? 0;
  if (!s || s.reps === 0) return { 0: 0, 1: 1, 2: 1, 3: 3 };
  return {
    0: 0,
    1: Math.max(1, Math.round(ivl * 1.2)),
    2: Math.max(2, Math.round(ivl * ease)),
    3: Math.max(4, Math.round(ivl * ease * 1.3)),
  };
}

export function gradeCard(id: string, g: Grade) {
  const s = cardState(id);
  const ivls = nextIntervals(s);
  const ease = Math.min(3, Math.max(1.3, (s?.ease ?? 2.5) + [-0.2, -0.15, 0, 0.15][g]));
  const next: CardState = {
    ease,
    ivl: ivls[g],
    due: addDays(today(), ivls[g]),
    reps: g === 0 ? 0 : (s?.reps ?? 0) + 1,
    lapses: (s?.lapses ?? 0) + (g === 0 && s && s.reps > 0 ? 1 : 0),
    seen: s?.seen ?? today(),
  };
  setKey(cardKey(id), next);
  return next;
}

export const fmtIvl = (d: number) => (d === 0 ? "now" : d === 1 ? "1 day" : d < 30 ? `${d} days` : `${Math.round(d / 30)} mo`);

/** A card counts as learned once its interval reaches 3 weeks. */
export const isMastered = (s: CardState | null) => !!s && s.ivl >= 21;
