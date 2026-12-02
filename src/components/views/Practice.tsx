"use client";
import { useMemo, useState } from "react";
import { go, orderedUnits, shuffle, useAllUnits } from "@/lib/content";
import { getKey, useStore } from "@/lib/store";
import { quizKey, unitListening, type QResult } from "@/lib/progress";
import type { ContentIndex, Unit } from "@/lib/types";
import { buildQueue, Review, type DeckCard } from "../Review";
import { Quiz, type QuizItem } from "../Quiz";
import { Box, Loading, Page, Pill, Section } from "../ui";

/** Units she has started listening to; if none yet, the first unit. */
export function startedUnits(index: ContentIndex) {
  const started = orderedUnits(index).filter((u) => unitListening(u).heard > 0);
  return started.length ? started : orderedUnits(index).slice(0, 1);
}

export function deckFrom(units: Unit[]): DeckCard[] {
  return units.flatMap((u) => [...u.flashcards, ...getKey<{ id: string; q: string; a: string }[]>(`aicards:${u.id}`, [])].map((c) => ({ ...c, unit: u.id })));
}

export function Practice({ index }: { index: ContentIndex }) {
  useStore();
  const started = startedUnits(index);
  const units = useAllUnits(started.map((u) => u.id));
  const q = units ? buildQueue(deckFrom(units)) : null;
  const caseCount = index.cases.length;
  return (
    <Page title="Practice">
      <div className="grid gap-3 sm:grid-cols-2">
        <Tile href="#/cards" emoji="🃏" title="Flashcards" sub={q ? (q.due.length + q.fresh.length ? `${q.due.length} due · ${q.fresh.length} new` : "All caught up") : "…"} />
        <Tile href="#/quiz" emoji="✏️" title="Mixed quiz" sub="15 questions from units you've studied" />
        <Tile href="#/cases" emoji="🗂️" title="Case studies" sub={`${caseCount} NCMHCE-style cases`} />
        <Tile href="#/test" emoji="⏱️" title="Practice exam" sub="Timed, full exam format" />
      </div>
      <Section title="Quiz by unit">
        <div className="space-y-2">
          {orderedUnits(index).map((u) => {
            const r = Object.values(getKey<Record<string, QResult>>(quizKey(u.id), {}));
            const acc = r.length ? Math.round((r.filter((x) => x.c).length / r.length) * 100) : null;
            return (
              <Box key={u.id} href={`#/unit/${u.id}/quiz`} className="!py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[15px] text-stone-800">{u.title}</span>
                  {acc !== null ? <Pill tone={acc >= 80 ? "emerald" : acc >= 65 ? "teal" : "amber"}>{acc}%</Pill> : <Pill>{u.quiz} Qs</Pill>}
                </div>
              </Box>
            );
          })}
        </div>
      </Section>
    </Page>
  );
}

function Tile({ href, emoji, title, sub }: { href: string; emoji: string; title: string; sub: string }) {
  return (
    <Box href={href}>
      <div className="text-2xl">{emoji}</div>
      <div className="mt-2 font-semibold text-stone-900">{title}</div>
      <div className="text-sm text-stone-500">{sub}</div>
    </Box>
  );
}

export function CardsView({ index, unit }: { index: ContentIndex; unit?: string }) {
  const [scope, setScope] = useState<"started" | "all">("started");
  const ids = unit ? [unit] : (scope === "all" ? orderedUnits(index) : startedUnits(index)).map((u) => u.id);
  const units = useAllUnits(ids);
  const cards = useMemo(() => (units ? deckFrom(units) : null), [units]);
  return (
    <Page title="Flashcards" back="#/practice">
      {!unit && (
        <div className="-mt-2 mb-4 flex gap-2 text-sm">
          {(["started", "all"] as const).map((s) => (
            <button key={s} type="button" onClick={() => setScope(s)} className={`rounded-full px-3 py-1.5 ${scope === s ? "bg-teal-700 text-white" : "bg-stone-100 text-stone-600"}`}>{s === "started" ? "Units I've started" : "All units"}</button>
          ))}
        </div>
      )}
      {cards ? <Review key={`${scope}-${cards.length}`} cards={cards} onDone={() => go("/practice")} /> : <Loading />}
    </Page>
  );
}

export function QuizView({ index, unit }: { index: ContentIndex; unit?: string }) {
  const ids = unit ? [unit] : startedUnits(index).map((u) => u.id);
  const units = useAllUnits(ids);
  const [round, setRound] = useState(0);
  const items = useMemo<QuizItem[] | null>(() => {
    if (!units) return null;
    void round;
    const all = units.flatMap((u) => u.quiz.map((q) => ({ ...q, storeKey: quizKey(u.id), source: u.title })));
    // Prefer questions never answered or answered wrong.
    const weight = (q: QuizItem) => {
      const r = getKey<Record<string, QResult>>(q.storeKey, {})[q.id];
      return !r ? 0 : r.c ? 2 : 1;
    };
    const mixed = shuffle(all);
    return shuffle(mixed.sort((a, b) => weight(a) - weight(b)).slice(0, 15));
  }, [units, round]);
  return (
    <Page title="Mixed quiz" back="#/practice">
      {items ? <Quiz key={round} items={items} onDone={() => setRound((r) => r + 1)} /> : <Loading />}
    </Page>
  );
}
