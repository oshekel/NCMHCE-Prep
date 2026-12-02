"use client";
import { useMemo, useState } from "react";
import { cardState, fmtIvl, gradeCard, nextIntervals, type Grade } from "@/lib/srs";
import { logActivity, settings, today, getKey, setKey } from "@/lib/store";
import type { Card } from "@/lib/types";
import { Box, Btn } from "./ui";

export type DeckCard = Card & { unit: string };

/** Builds today's queue: due reviews first, then up to N new cards. */
export function buildQueue(cards: DeckCard[], newLimit = settings().newCardsPerDay) {
  const t = today();
  const due: DeckCard[] = [];
  const fresh: DeckCard[] = [];
  for (const c of cards) {
    const s = cardState(c.id);
    if (!s) fresh.push(c);
    else if (s.due <= t) due.push(c);
  }
  const introducedToday = getKey<Record<string, number>>("newcards", {})[t] ?? 0;
  const allowance = Math.max(0, newLimit - introducedToday);
  due.sort((a, b) => (cardState(a.id)!.due < cardState(b.id)!.due ? -1 : 1));
  return { due, fresh: fresh.slice(0, allowance), totalNew: fresh.length };
}

export function Review({ cards, onDone }: { cards: DeckCard[]; onDone?: () => void }) {
  const initial = useMemo(() => {
    const { due, fresh } = buildQueue(cards);
    return [...due, ...fresh];
  }, [cards]);
  const [queue, setQueue] = useState<DeckCard[]>(initial);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(0);

  const card = queue[0];
  if (!card) {
    return (
      <Box className="py-8 text-center">
        <div className="text-4xl">🌿</div>
        <p className="mt-3 font-medium text-stone-900">{done ? `Nice. ${done} cards reviewed.` : "All caught up."}</p>
        <p className="mt-1 text-sm text-stone-500">New cards unlock as you listen to more units. Come back tomorrow for your next reviews.</p>
        {onDone && <Btn className="mt-4" onClick={onDone}>Done</Btn>}
      </Box>
    );
  }

  const s = cardState(card.id);
  const ivls = nextIntervals(s);
  const grade = (g: Grade) => {
    if (!s) {
      const t = today();
      const counts = getKey<Record<string, number>>("newcards", {});
      setKey("newcards", { [t]: (counts[t] ?? 0) + 1 });
    }
    gradeCard(card.id, g);
    logActivity();
    setFlipped(false);
    setDone((d) => d + 1);
    setQueue((q) => {
      const rest = q.slice(1);
      if (g === 0) return [...rest.slice(0, 3), card, ...rest.slice(3)];
      return rest;
    });
  };

  return (
    <div>
      <div className="mb-3 flex justify-between text-sm text-stone-500">
        <span>{queue.length} left</span>
        <span>{s ? "Review" : "New card"}</span>
      </div>
      <button
        type="button"
        onClick={() => setFlipped(true)}
        className="flex min-h-[280px] w-full flex-col justify-center rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-sm transition active:scale-[0.99]"
      >
        <p className="text-lg font-medium leading-snug text-stone-900">{card.q}</p>
        {flipped ? (
          <p className="mt-5 border-t border-stone-100 pt-5 text-[16px] leading-relaxed text-teal-900">{card.a}</p>
        ) : (
          <p className="mt-6 text-sm text-stone-400">Tap to show answer</p>
        )}
      </button>
      {flipped && (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {([
            [0, "Again", "bg-rose-50 text-rose-800"],
            [1, "Hard", "bg-amber-50 text-amber-800"],
            [2, "Good", "bg-teal-50 text-teal-800"],
            [3, "Easy", "bg-emerald-50 text-emerald-800"],
          ] as const).map(([g, label, cls]) => (
            <button key={g} type="button" onClick={() => grade(g)} className={`rounded-xl px-2 py-2.5 text-center transition active:scale-95 ${cls}`}>
              <div className="text-[15px] font-medium">{label}</div>
              <div className="text-xs opacity-70">{fmtIvl(ivls[g])}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
