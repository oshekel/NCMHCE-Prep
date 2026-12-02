"use client";
import { orderedUnits, useAllUnits } from "@/lib/content";
import { getKey, settings, streak, today, useStore, addDays } from "@/lib/store";
import { unitListening, unitProgress } from "@/lib/progress";
import type { ContentIndex } from "@/lib/types";
import { buildQueue } from "../Review";
import { deckFrom, startedUnits } from "./Practice";
import { Bar, Box, Btn, Page, Section } from "../ui";

function daysUntil(date: string) {
  if (!date) return null;
  const ms = new Date(`${date}T12:00:00`).getTime() - new Date(`${today()}T12:00:00`).getTime();
  return Math.round(ms / 86400000);
}

export function Today({ index }: { index: ContentIndex }) {
  useStore();
  const s = settings();
  const st = streak();
  const units = orderedUnits(index);
  const nextUnit = units.find((u) => unitListening(u).pct < 1);
  const nextPart = nextUnit ? Object.keys(unitProgress(nextUnit.id).parts).filter((k) => unitProgress(nextUnit.id).parts[k].heard).length : 0;
  const loaded = useAllUnits(startedUnits(index).map((u) => u.id));
  const q = loaded ? buildQueue(deckFrom(loaded)) : null;
  const days = daysUntil(s.examDate);
  const unitsLeft = units.filter((u) => unitListening(u).pct < 1).length;
  const weeks = days !== null ? Math.max(1, Math.floor(days / 7)) : null;
  const perWeek = weeks ? Math.ceil(unitsLeft / Math.max(1, weeks - 4)) : null; // leave the last month for exams and review

  const revisit = units.flatMap((u) => {
    const p = unitProgress(u.id);
    return Object.entries(p.parts).filter(([, v]) => v.mark === "confused").map(([i]) => ({ u, i: Number(i) }));
  });

  const week = Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6));
  const activity = getKey<Record<string, number>>("activity", {});
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <Page>
      <div className="mb-6 mt-2">
        <h1 className="text-[26px] font-semibold tracking-tight text-stone-900">{hello}{s.name ? `, ${s.name}` : ""}</h1>
        <p className="mt-1 text-stone-500">
          {days === null ? <a href="#/settings" className="text-teal-700 underline-offset-2 hover:underline">Set your exam date</a> : days > 0 ? `${days} days until your exam` : days === 0 ? "Exam day. You've got this." : "Exam date has passed"}
          {perWeek && unitsLeft ? ` · aim for ${perWeek} unit${perWeek > 1 ? "s" : ""} a week` : ""}
        </p>
      </div>

      <Box className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm text-stone-500">Streak</div>
            <div className="text-2xl font-semibold text-stone-900">{st.days} day{st.days === 1 ? "" : "s"} {st.days >= 3 ? "🔥" : ""}</div>
          </div>
          <div className="flex gap-1.5">
            {week.map((d) => (
              <div key={d} className="flex flex-col items-center gap-1">
                <div className={`h-7 w-7 rounded-full ${(activity[d] ?? 0) > 0 ? "bg-teal-600" : d === today() ? "border-2 border-dashed border-stone-300" : "bg-stone-100"}`} />
                <span className="text-[10px] text-stone-400">{"SMTWTFS"[new Date(`${d}T12:00:00`).getDay()]}</span>
              </div>
            ))}
          </div>
        </div>
        {!st.doneToday && <p className="mt-3 text-sm text-stone-500">One podcast part or a few flashcards keeps the streak going.</p>}
      </Box>

      <Section title="Up next">
        <div className="space-y-3">
          {nextUnit && (
            <Box href={`#/unit/${nextUnit.id}`}>
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white">▶</div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-stone-500">{nextPart ? "Continue listening" : "Start listening"}</div>
                  <div className="font-semibold text-stone-900">{nextUnit.title}</div>
                  <div className="mt-2"><Bar value={unitListening(nextUnit).pct} /></div>
                </div>
              </div>
            </Box>
          )}
          <Box href="#/cards">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-stone-900">Flashcards</div>
                <div className="text-sm text-stone-500">{q ? (q.due.length + q.fresh.length ? `${q.due.length} to review · ${q.fresh.length} new` : "All caught up for today") : "…"}</div>
              </div>
              <span className="text-2xl">🃏</span>
            </div>
          </Box>
          <div className="grid grid-cols-2 gap-3">
            <Box href="#/quiz"><div className="text-xl">✏️</div><div className="mt-1 font-medium text-stone-900">Quick quiz</div><div className="text-sm text-stone-500">15 questions</div></Box>
            <Box href="#/cases"><div className="text-xl">🗂️</div><div className="mt-1 font-medium text-stone-900">A case study</div><div className="text-sm text-stone-500">About 15 minutes</div></Box>
          </div>
        </div>
      </Section>

      {revisit.length > 0 && (
        <Section title="Worth revisiting">
          <div className="space-y-2">
            {revisit.slice(0, 5).map(({ u, i }) => (
              <Box key={`${u.id}-${i}`} href={`#/unit/${u.id}`} className="!py-3">
                <div className="text-sm text-stone-500">{u.title}</div>
                <div className="font-medium text-stone-800">🤔 Part {i + 1}</div>
              </Box>
            ))}
          </div>
        </Section>
      )}

      {!s.examDate && (
        <Box className="bg-teal-50/60">
          <p className="font-medium text-stone-900">Personalize your plan</p>
          <p className="mt-1 text-sm text-stone-600">Add your name and exam date so the app can pace your weeks and pick the right exam format.</p>
          <Btn className="mt-3" onClick={() => (window.location.hash = "/settings")}>Open settings</Btn>
        </Box>
      )}
    </Page>
  );
}
