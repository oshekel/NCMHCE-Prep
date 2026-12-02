import { allKeys, getKey } from "./store";
import type { ContentIndex, UnitMeta } from "./types";

export type Mark = "got" | "confused";
export type UnitProgress = {
  parts: Record<string, { heard?: boolean; mark?: Mark }>;
  notes: Record<string, Mark>;
};
export const emptyUnit: UnitProgress = { parts: {}, notes: {} };
export const unitKey = (id: string) => `u:${id}`;
export const unitProgress = (id: string) => getKey<UnitProgress>(unitKey(id), emptyUnit);

export type QResult = { c: boolean; t: string; cur?: string; n27?: string };
/** Question results: `q:<unitId>` for quizzes, `cq:<caseId>` for cases. */
export const quizKey = (unitId: string) => `q:${unitId}`;
export const caseQKey = (caseId: string) => `cq:${caseId}`;

export function unitListening(u: UnitMeta) {
  const p = unitProgress(u.id);
  const heard = Object.values(p.parts).filter((x) => x.heard).length;
  const confused = Object.values(p.parts).filter((x) => x.mark === "confused").length + Object.values(p.notes).filter((m) => m === "confused").length;
  return { heard, total: u.parts, pct: u.parts ? heard / u.parts : 0, confused };
}

export function unitQuiz(u: UnitMeta) {
  const r = getKey<Record<string, QResult>>(quizKey(u.id), {});
  const vals = Object.values(r);
  const correct = vals.filter((x) => x.c).length;
  return { answered: vals.length, correct, total: u.quiz, acc: vals.length ? correct / vals.length : null };
}

export type DomainScore = { id: string; name: string; weight: number; answered: number; correct: number };

/** Accuracy per exam domain from every quiz and case answer, for the chosen outline. */
export function domainScores(index: ContentIndex, outline: "cur" | "n27"): DomainScore[] {
  const scores: Record<string, DomainScore> = {};
  for (const d of index.outlines[outline].domains) scores[d.id] = { ...d, answered: 0, correct: 0 };
  const unitDomain = Object.fromEntries(index.units.map((u) => [u.id, u[outline]]));
  for (const [k, v] of [...allKeys("q:"), ...allKeys("cq:")]) {
    const src = k.slice(k.indexOf(":") + 1);
    for (const [qid, res] of Object.entries(v as Record<string, QResult>)) {
      void qid;
      const d = res[outline] ?? (k.startsWith("q:") ? unitDomain[src] : undefined);
      if (!d || !scores[d]) continue;
      scores[d].answered++;
      if (res.c) scores[d].correct++;
    }
  }
  return Object.values(scores);
}

export function readiness(acc: number | null, answered: number) {
  if (acc === null || answered < 5) return { label: "Not enough data", tone: "stone" as const };
  if (acc >= 0.8) return { label: "Strong", tone: "emerald" as const };
  if (acc >= 0.65) return { label: "Getting there", tone: "teal" as const };
  return { label: "Needs work", tone: "amber" as const };
}
