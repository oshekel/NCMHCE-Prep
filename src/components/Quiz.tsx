"use client";
import { useState } from "react";
import { logActivity, today, updateKey } from "@/lib/store";
import type { QResult } from "@/lib/progress";
import type { Question } from "@/lib/types";
import { Box, Btn, Pill } from "./ui";

export type QuizItem = Question & { storeKey: string; source?: string };

/** One-question-at-a-time quiz with instant feedback. */
export function Quiz({ items, onDone, title }: { items: QuizItem[]; onDone?: () => void; title?: string }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const q = items[i];

  if (!items.length) return <Box><p className="text-stone-600">No questions here yet.</p></Box>;

  if (i >= items.length) {
    const correct = results.filter(Boolean).length;
    const pct = Math.round((correct / items.length) * 100);
    return (
      <Box className="text-center">
        <div className="py-4">
          <div className="text-5xl font-semibold text-stone-900">{pct}%</div>
          <p className="mt-2 text-stone-600">{correct} of {items.length} correct{title ? ` · ${title}` : ""}</p>
          <p className="mt-1 text-sm text-stone-500">{pct >= 80 ? "Excellent work." : pct >= 65 ? "Solid. Review the misses and try again soon." : "Good practice. The misses show exactly what to review."}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Btn kind="soft" onClick={() => { setI(0); setPicked(null); setResults([]); }}>Try again</Btn>
          {onDone && <Btn onClick={onDone}>Done</Btn>}
        </div>
      </Box>
    );
  }

  const choose = (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    const c = k === q.answer;
    setResults((r) => [...r, c]);
    updateKey<Record<string, QResult>>(q.storeKey, {}, (prev) => ({ ...prev, [q.id]: { c, t: today(), ...(q.cur ? { cur: q.cur } : {}), ...(q.n27 ? { n27: q.n27 } : {}) } }));
    logActivity();
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-sm text-stone-500">
        <span>Question {i + 1} of {items.length}</span>
        {q.source && <Pill>{q.source}</Pill>}
      </div>
      <div className="mb-3 h-1 overflow-hidden rounded-full bg-stone-100"><div className="h-full bg-teal-600 transition-all" style={{ width: `${(i / items.length) * 100}%` }} /></div>
      <Box>
        <p className="mb-4 text-[17px] font-medium leading-snug text-stone-900">{q.q}</p>
        <div className="space-y-2">
          {q.options.map((o, k) => {
            const state = picked === null ? "idle" : k === q.answer ? "right" : k === picked ? "wrong" : "dim";
            const cls = {
              idle: "border-stone-200 hover:border-teal-400 hover:bg-teal-50/40",
              right: "border-emerald-500 bg-emerald-50 text-emerald-900",
              wrong: "border-rose-400 bg-rose-50 text-rose-900",
              dim: "border-stone-100 text-stone-400",
            }[state];
            return (
              <button key={k} type="button" onClick={() => choose(k)} className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-[15px] leading-snug transition ${cls}`}>
                <span className="mt-px font-semibold text-stone-400">{"ABCD"[k]}</span>
                <span>{o}</span>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className={`mt-4 rounded-xl p-3.5 text-[15px] leading-relaxed ${picked === q.answer ? "bg-emerald-50 text-emerald-950" : "bg-amber-50 text-amber-950"}`}>
            <div className="mb-1 font-semibold">{picked === q.answer ? "Correct" : `Answer: ${"ABCD"[q.answer]}`}</div>
            {q.why}
          </div>
        )}
      </Box>
      {picked !== null && (
        <div className="mt-4 flex justify-end">
          <Btn onClick={() => { setI(i + 1); setPicked(null); }}>{i + 1 < items.length ? "Next question" : "See results"}</Btn>
        </div>
      )}
    </div>
  );
}
