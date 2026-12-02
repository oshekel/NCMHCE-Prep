"use client";
import { useCallback, useState } from "react";
import { useUnit, go, orderedUnits } from "@/lib/content";
import { getKey, logActivity, setKey, updateKey, useStore } from "@/lib/store";
import { emptyUnit, quizKey, unitKey, unitListening, unitProgress, unitQuiz, type Mark, type UnitProgress } from "@/lib/progress";
import { authedFetch } from "@/lib/supabase-browser";
import type { ContentIndex, PodcastPart, Unit } from "@/lib/types";
import { Player } from "../Player";
import { Review } from "../Review";
import { Quiz } from "../Quiz";
import { Bar, Box, Btn, Loading, Page, Pill, Prose, Section } from "../ui";

export function Learn({ index }: { index: ContentIndex }) {
  useStore();
  return (
    <Page title="Learn">
      <p className="-mt-3 mb-6 text-stone-500">{index.book.title}. Listen to each unit, then mark what clicked and what didn&apos;t.</p>
      {index.areas.map((a) => (
        <Section key={a.id} title={a.name}>
          <div className="space-y-2.5">
            {orderedUnits(index).filter((u) => u.domain === a.id).map((u) => {
              const l = unitListening(u);
              const q = unitQuiz(u);
              return (
                <Box key={u.id} href={`#/unit/${u.id}`}>
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${l.pct >= 1 ? "bg-teal-700 text-white" : "bg-stone-100 text-stone-500"}`}>{l.pct >= 1 ? "✓" : u.order}</div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-stone-900">{u.title}</div>
                      <div className="mt-0.5 text-sm text-stone-500">{u.parts} parts · ~{u.minutes} min{q.answered ? ` · Quiz ${Math.round((q.acc ?? 0) * 100)}%` : ""}</div>
                      {l.heard > 0 && l.pct < 1 && <div className="mt-2"><Bar value={l.pct} /></div>}
                    </div>
                    {l.confused > 0 && <Pill tone="amber">{l.confused} to revisit</Pill>}
                  </div>
                </Box>
              );
            })}
          </div>
        </Section>
      ))}
    </Page>
  );
}

const TABS = [
  ["listen", "Listen"],
  ["notes", "Notes"],
  ["cards", "Cards"],
  ["quiz", "Quiz"],
] as const;

export function UnitView({ index, id, tab = "listen" }: { index: ContentIndex; id: string; tab?: string }) {
  const { data: unit, error } = useUnit(id);
  const meta = index.units.find((u) => u.id === id);
  if (!meta) return <Loading error="Unit not found" />;
  return (
    <Page title={meta.title} back="#/learn">
      <div className="-mt-2 mb-5 flex gap-1 rounded-xl bg-stone-100 p-1">
        {TABS.map(([k, label]) => (
          <a key={k} href={`#/unit/${id}/${k}`} className={`flex-1 rounded-lg py-2 text-center text-sm font-medium transition ${tab === k ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"}`}>{label}</a>
        ))}
      </div>
      {!unit ? <Loading error={error} /> : tab === "notes" ? <Notes unit={unit} /> : tab === "cards" ? <UnitCards unit={unit} /> : tab === "quiz" ? <UnitQuiz unit={unit} /> : <Listen unit={unit} index={index} />}
    </Page>
  );
}

function setMark(unitId: string, part: number, mark: Mark) {
  updateKey<UnitProgress>(unitKey(unitId), emptyUnit, (p) => ({ ...p, parts: { ...p.parts, [part]: { ...p.parts[part], mark } } }));
  logActivity();
}

function Listen({ unit, index }: { unit: Unit; index: ContentIndex }) {
  useStore();
  const prog = unitProgress(unit.id);
  const firstUnheard = unit.podcast.findIndex((_, i) => !prog.parts[i]?.heard);
  const [part, setPart] = useState(firstUnheard < 0 ? 0 : firstUnheard);
  const [followup, setFollowup] = useState<PodcastPart | null>(null);

  const onPartEnd = useCallback(
    (i: number) => {
      updateKey<UnitProgress>(unitKey(unit.id), emptyUnit, (p) => ({ ...p, parts: { ...p.parts, [i]: { ...p.parts[i], heard: true } } }));
      logActivity(2);
    },
    [unit.id],
  );
  const onFollowEnd = useCallback(() => logActivity(), []);

  const mark = prog.parts[part]?.mark;
  const allHeard = unit.podcast.every((_, i) => prog.parts[i]?.heard);
  const next = orderedUnits(index);
  const nextUnit = next[next.findIndex((u) => u.id === unit.id) + 1];

  return (
    <div>
      <p className="mb-4 text-[15px] leading-relaxed text-stone-600">{unit.summary}</p>
      {followup ? (
        <div className="mb-3">
          <div className="mb-2 flex items-center justify-between">
            <Pill tone="amber">Follow-up episode</Pill>
            <button type="button" className="text-sm text-stone-500 hover:text-teal-700" onClick={() => setFollowup(null)}>Back to the unit</button>
          </div>
          <Player parts={[followup]} part={0} onPart={() => {}} onPartEnd={onFollowEnd} />
        </div>
      ) : (
        <Player key={part} parts={unit.podcast} part={part} onPart={setPart} onPartEnd={onPartEnd} />
      )}

      {!followup && (
        <Box className="mt-4">
          <p className="mb-3 text-[15px] font-medium text-stone-900">How was this part?</p>
          <div className="flex gap-2">
            <Btn kind={mark === "got" ? "primary" : "soft"} className="flex-1" onClick={() => setMark(unit.id, part, "got")}>👍 Got it</Btn>
            <Btn kind={mark === "confused" ? "primary" : "soft"} className={`flex-1 ${mark === "confused" ? "!bg-amber-600" : "!bg-amber-50 !text-amber-900"}`} onClick={() => setMark(unit.id, part, "confused")}>🤔 Confusing</Btn>
          </div>
          {mark === "confused" && <Clarify unit={unit} part={part} onPodcast={setFollowup} />}
        </Box>
      )}

      <div className="mt-5 grid grid-cols-2 gap-2">
        {unit.podcast.map((p, i) => {
          const s = prog.parts[i];
          return (
            <button key={i} type="button" onClick={() => { setFollowup(null); setPart(i); }} className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition ${i === part && !followup ? "border-teal-400 bg-teal-50/50" : "border-stone-200 bg-white hover:border-stone-300"}`}>
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${s?.heard ? "bg-teal-700 text-white" : "bg-stone-100 text-stone-500"}`}>{s?.heard ? "✓" : i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-stone-700">{p.title}</span>
              {s?.mark === "confused" && <span title="Marked confusing">🤔</span>}
            </button>
          );
        })}
      </div>

      {allHeard && (
        <Box className="mt-5 bg-teal-50/50">
          <p className="font-medium text-stone-900">Unit complete 🎉</p>
          <p className="mt-1 text-sm text-stone-600">Lock it in with a quick quiz, then review the new flashcards.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn onClick={() => go(`/unit/${unit.id}/quiz`)}>Take the quiz</Btn>
            {nextUnit && <Btn kind="soft" onClick={() => go(`/unit/${nextUnit.id}`)}>Next: {nextUnit.title}</Btn>}
          </div>
        </Box>
      )}
    </div>
  );
}

function Clarify({ unit, part, onPodcast }: { unit: Unit; part: number; onPodcast: (p: PodcastPart) => void }) {
  useStore();
  const xKey = `x:${unit.id}:${part}`;
  const fKey = `f:${unit.id}:${part}`;
  const explanation = getKey<string | null>(xKey, null);
  const saved = getKey<PodcastPart | null>(fKey, null);
  const [busy, setBusy] = useState<"" | "explain" | "podcast">("");
  const [err, setErr] = useState("");
  const focus = `${unit.podcast[part].title}\n${unit.podcast[part].lines.map((l) => l.t).join(" ")}`;

  const ask = async (mode: "explain" | "podcast") => {
    setBusy(mode);
    setErr("");
    try {
      const r = await authedFetch("/api/ai", { method: "POST", body: JSON.stringify({ mode, unitId: unit.id, focus }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Something went wrong");
      if (mode === "explain") setKey(xKey, d.text);
      else {
        setKey(fKey, d);
        onPodcast(d);
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mt-4 border-t border-stone-100 pt-4">
      <p className="mb-3 text-sm text-stone-600">That&apos;s useful to know. It&apos;s saved to your revisit list. Want another angle?</p>
      <div className="flex flex-wrap gap-2">
        <Btn kind="soft" disabled={!!busy} onClick={() => ask("explain")}>{busy === "explain" ? "Thinking…" : explanation ? "Explain again" : "✨ Explain it differently"}</Btn>
        {saved ? (
          <Btn kind="soft" onClick={() => onPodcast(saved)}>▶ Play follow-up episode</Btn>
        ) : (
          <Btn kind="soft" disabled={!!busy} onClick={() => ask("podcast")}>{busy === "podcast" ? "Writing episode…" : "🎧 Make a follow-up episode"}</Btn>
        )}
        <Btn kind="ghost" onClick={() => go(`/unit/${unit.id}/notes`)}>Read the notes</Btn>
      </div>
      {err && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{err}</p>}
      {explanation && <div className="mt-4 rounded-xl bg-stone-50 p-4"><Prose text={explanation} /></div>}
    </div>
  );
}

function Notes({ unit }: { unit: Unit }) {
  useStore();
  const prog = unitProgress(unit.id);
  const markNote = (i: number, m: Mark) => {
    updateKey<UnitProgress>(unitKey(unit.id), emptyUnit, (p) => ({ ...p, notes: { ...p.notes, [i]: m } }));
    logActivity();
  };
  return (
    <div>
      <Section title="Key points">
        <Box>
          <ul className="space-y-2.5">
            {unit.keyPoints.map((k, i) => (
              <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed text-stone-700"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />{k}</li>
            ))}
          </ul>
        </Box>
      </Section>
      <Section title="Study notes">
        <div className="space-y-3">
          {unit.notes.map((n, i) => (
            <Box key={i}>
              <h3 className="mb-2 font-semibold text-stone-900">{n.h}</h3>
              <Prose text={n.body} />
              <div className="mt-3 flex gap-2 border-t border-stone-100 pt-3">
                <button type="button" onClick={() => markNote(i, "got")} className={`rounded-lg px-3 py-1.5 text-sm ${prog.notes[i] === "got" ? "bg-teal-700 text-white" : "bg-stone-100 text-stone-600"}`}>👍 Clear</button>
                <button type="button" onClick={() => markNote(i, "confused")} className={`rounded-lg px-3 py-1.5 text-sm ${prog.notes[i] === "confused" ? "bg-amber-600 text-white" : "bg-stone-100 text-stone-600"}`}>🤔 Not sure</button>
              </div>
              {prog.notes[i] === "confused" && <NoteHelp unit={unit} note={i} />}
            </Box>
          ))}
        </div>
      </Section>
      <AskBox unit={unit} />
    </div>
  );
}

function NoteHelp({ unit, note }: { unit: Unit; note: number }) {
  useStore();
  const key = `xn:${unit.id}:${note}`;
  const text = getKey<string | null>(key, null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async () => {
    setBusy(true);
    setErr("");
    const n = unit.notes[note];
    const r = await authedFetch("/api/ai", { method: "POST", body: JSON.stringify({ mode: "explain", unitId: unit.id, focus: `${n.h}\n${n.body}` }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) setKey(key, d.text);
    else setErr(d.error ?? "Something went wrong");
    setBusy(false);
  };
  return (
    <div className="mt-3">
      {!text && <Btn kind="soft" disabled={busy} onClick={run}>{busy ? "Thinking…" : "✨ Explain it differently"}</Btn>}
      {err && <p className="mt-2 text-sm text-rose-700">{err}</p>}
      {text && <div className="mt-2 rounded-xl bg-stone-50 p-4"><Prose text={text} /></div>}
    </div>
  );
}

function AskBox({ unit }: { unit: Unit }) {
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setBusy(true);
    const r = await authedFetch("/api/ai", { method: "POST", body: JSON.stringify({ mode: "ask", unitId: unit.id, question: q }) });
    const d = await r.json().catch(() => ({}));
    setA(r.ok ? d.text : d.error ?? "Something went wrong");
    setBusy(false);
  };
  return (
    <Section title="Ask a question">
      <form onSubmit={ask} className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. How is PTSD different from acute stress disorder?" className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-[16px] outline-none focus:border-teal-500" />
        <Btn type="submit" disabled={busy}>{busy ? "…" : "Ask"}</Btn>
      </form>
      {a && <Box className="mt-3"><Prose text={a} /></Box>}
    </Section>
  );
}

function UnitCards({ unit }: { unit: Unit }) {
  useStore();
  const extra = getKey<{ id: string; q: string; a: string }[]>(`aicards:${unit.id}`, []);
  const cards = [...unit.flashcards, ...extra].map((c) => ({ ...c, unit: unit.id }));
  const [session, setSession] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const more = async () => {
    setBusy(true);
    setErr("");
    const r = await authedFetch("/api/ai", { method: "POST", body: JSON.stringify({ mode: "cards", unitId: unit.id }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok && Array.isArray(d.cards)) {
      const stamp = Date.now().toString(36);
      setKey(`aicards:${unit.id}`, [...extra, ...d.cards.map((c: { q: string; a: string }, i: number) => ({ id: `${unit.id}-ai-${stamp}-${i}`, q: c.q, a: c.a }))]);
      setSession((s) => s + 1);
    } else setErr(d.error ?? "Something went wrong");
    setBusy(false);
  };
  return (
    <div>
      <Review key={session} cards={cards} />
      <div className="mt-6 flex flex-col items-center gap-2 text-center">
        <p className="text-sm text-stone-500">{cards.length} cards in this unit{extra.length ? ` (${extra.length} made by AI)` : ""}</p>
        <Btn kind="ghost" disabled={busy} onClick={more}>{busy ? "Writing cards…" : "✨ Make 6 more cards"}</Btn>
        {err && <p className="text-sm text-rose-700">{err}</p>}
      </div>
    </div>
  );
}

function UnitQuiz({ unit }: { unit: Unit }) {
  const [round, setRound] = useState(0);
  const items = unit.quiz.map((q) => ({ ...q, storeKey: quizKey(unit.id) }));
  return <Quiz key={round} items={items} title={unit.title} onDone={() => { setRound((r) => r + 1); go(`/unit/${unit.id}`); }} />;
}
