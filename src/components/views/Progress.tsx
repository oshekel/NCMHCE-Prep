"use client";
import { useState } from "react";
import { orderedUnits, useAllUnits } from "@/lib/content";
import { activeOutline, allKeys, streak, useStore, getKey } from "@/lib/store";
import { domainScores, readiness, unitListening, unitQuiz } from "@/lib/progress";
import { cardState, isMastered } from "@/lib/srs";
import type { ContentIndex } from "@/lib/types";
import { deckFrom } from "./Practice";
import { Bar, Box, Page, Pill, Section } from "../ui";

export function ProgressView({ index }: { index: ContentIndex }) {
  useStore();
  const [outline, setOutline] = useState<"cur" | "n27">(activeOutline());
  const units = orderedUnits(index);
  const all = useAllUnits(units.map((u) => u.id));
  const deck = all ? deckFrom(all) : [];
  const seen = deck.filter((c) => cardState(c.id)).length;
  const mastered = deck.filter((c) => isMastered(cardState(c.id))).length;
  const listened = units.reduce((n, u) => n + unitListening(u).heard, 0);
  const parts = units.reduce((n, u) => n + u.parts, 0);
  const qs = [...allKeys("q:"), ...allKeys("cq:")].flatMap(([, v]) => Object.values(v as Record<string, { c: boolean }>));
  const acc = qs.length ? qs.filter((x) => x.c).length / qs.length : null;
  const domains = domainScores(index, outline);
  const tests = getKey<{ score: number; total: number }[]>("tests", []);
  const st = streak();

  return (
    <Page title="Progress" action={<a href="#/settings" className="rounded-lg px-2 py-1 text-sm text-stone-500 hover:bg-stone-100">Settings</a>}>
      <div className="mb-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Podcast parts" value={`${listened}/${parts}`} bar={parts ? listened / parts : 0} />
        <Stat label="Cards learned" value={`${mastered}/${deck.length || "…"}`} sub={`${seen} started`} bar={deck.length ? mastered / deck.length : 0} />
        <Stat label="Accuracy" value={acc === null ? "–" : `${Math.round(acc * 100)}%`} sub={`${qs.length} answers`} bar={acc ?? 0} />
        <Stat label="Streak" value={`${st.days} d`} sub={tests.length ? `${tests.length} practice exams` : "no exams yet"} />
      </div>

      <Section
        title="Exam domains"
        more={
          <div className="flex gap-1 rounded-lg bg-stone-100 p-0.5 text-xs">
            {(["cur", "n27"] as const).map((o) => (
              <button key={o} type="button" onClick={() => setOutline(o)} className={`rounded-md px-2 py-1 ${outline === o ? "bg-white shadow-sm" : "text-stone-500"}`}>{index.outlines[o].short}</button>
            ))}
          </div>
        }
      >
        <div className="space-y-2">
          {domains.map((d) => {
            const a = d.answered ? d.correct / d.answered : null;
            const r = readiness(a, d.answered);
            return (
              <Box key={d.id} className="!py-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[15px] font-medium text-stone-900">{d.id}. {d.name}</div>
                    <div className="text-xs text-stone-500">{d.weight ? `${d.weight}% of the exam · ` : "Tested through cases · "}{d.answered} answered</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-stone-900">{a === null ? "–" : `${Math.round(a * 100)}%`}</div>
                    <Pill tone={r.tone}>{r.label}</Pill>
                  </div>
                </div>
                <Bar value={a ?? 0} tone={r.tone === "amber" ? "amber" : r.tone === "emerald" ? "emerald" : "teal"} />
              </Box>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-stone-500">Grades come from your quiz and case answers. 80% or better is a comfortable margin.</p>
      </Section>

      {index.areas.map((area) => (
        <Section key={area.id} title={area.name}>
          <Box className="!p-0">
            {units.filter((u) => u.domain === area.id).map((u, i) => {
              const l = unitListening(u);
              const q = unitQuiz(u);
              return (
                <a key={u.id} href={`#/unit/${u.id}`} className={`flex items-center gap-3 px-4 py-3 hover:bg-stone-50 ${i ? "border-t border-stone-100" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] text-stone-800">{u.title}</div>
                    <div className="mt-1.5 w-full max-w-48"><Bar value={l.pct} /></div>
                  </div>
                  {l.confused > 0 && <span title="Marked confusing">🤔</span>}
                  <span className={`w-12 text-right text-sm font-medium ${q.acc === null ? "text-stone-300" : q.acc >= 0.8 ? "text-emerald-700" : q.acc >= 0.65 ? "text-teal-700" : "text-amber-700"}`}>{q.acc === null ? "–" : `${Math.round(q.acc * 100)}%`}</span>
                </a>
              );
            })}
          </Box>
        </Section>
      ))}
    </Page>
  );
}

function Stat({ label, value, sub, bar }: { label: string; value: string; sub?: string; bar?: number }) {
  return (
    <Box className="!p-3.5">
      <div className="text-xs text-stone-500">{label}</div>
      <div className="mt-0.5 text-xl font-semibold text-stone-900">{value}</div>
      {sub && <div className="text-xs text-stone-400">{sub}</div>}
      {bar !== undefined && <div className="mt-2"><Bar value={bar} /></div>}
    </Box>
  );
}
