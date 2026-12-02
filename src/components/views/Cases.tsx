"use client";
import { useEffect, useMemo, useState } from "react";
import { go, loadContent, shuffle, useCase } from "@/lib/content";
import { activeOutline, getKey, logActivity, setKey, today, updateKey, useStore } from "@/lib/store";
import { caseQKey, type QResult } from "@/lib/progress";
import type { CaseStudy, ContentIndex, Question } from "@/lib/types";
import { Box, Btn, Loading, Page, Pill, Section } from "../ui";

type Answers = Record<string, number>;
type CaseAttempt = { date: string; mode: "practice" | "exam"; score: number; total: number };

function recordCase(cs: CaseStudy, answers: Answers, mode: "practice" | "exam") {
  const qs = cs.sections.flatMap((s) => s.questions);
  const score = qs.filter((q) => answers[q.id] === q.answer).length;
  updateKey<Record<string, QResult>>(caseQKey(cs.id), {}, (prev) => {
    const next = { ...prev };
    for (const q of qs) if (q.id in answers) next[q.id] = { c: answers[q.id] === q.answer, t: today(), cur: q.cur, n27: q.n27 };
    return next;
  });
  updateKey<CaseAttempt[]>(`case:${cs.id}`, [], (a) => [...a, { date: today(), mode, score, total: qs.length }]);
  logActivity(3);
  return { score, total: qs.length };
}

export function CasesView({ index }: { index: ContentIndex }) {
  useStore();
  return (
    <Page title="Case studies" back="#/practice">
      <p className="-mt-3 mb-5 text-[15px] text-stone-500">Each case follows the NCMHCE layout: an intake summary, then follow-up sessions with 4-option questions. Practice mode explains each answer right away. Exam mode holds feedback until the end.</p>
      <div className="space-y-3">
        {index.cases.map((c) => {
          const attempts = getKey<CaseAttempt[]>(`case:${c.id}`, []);
          const best = attempts.reduce((m, a) => Math.max(m, a.score / a.total), -1);
          return (
            <Box key={c.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-stone-900">{c.title}</div>
                  <div className="mt-0.5 text-sm text-stone-500">{c.summary}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">{c.focus.map((f) => <Pill key={f}>{f}</Pill>)}</div>
                </div>
                {best >= 0 && <Pill tone={best >= 0.8 ? "emerald" : best >= 0.65 ? "teal" : "amber"}>Best {Math.round(best * 100)}%</Pill>}
              </div>
              <div className="mt-3 flex gap-2">
                <Btn kind="soft" onClick={() => go(`/case/${c.id}`)}>Practice</Btn>
                <Btn kind="ghost" onClick={() => go(`/case/${c.id}/exam`)}>Exam mode</Btn>
              </div>
            </Box>
          );
        })}
      </div>
      <Section title="More free practice">
        <div className="mt-1 space-y-2">
          {index.resources.map((r) => (
            <a key={r.url} href={r.url} target="_blank" rel="noreferrer" className="block rounded-xl border border-stone-200 bg-white p-3 hover:border-teal-300">
              <div className="font-medium text-teal-800">{r.title} ↗</div>
              <div className="text-sm text-stone-500">{r.note}</div>
            </a>
          ))}
        </div>
      </Section>
    </Page>
  );
}

export function CaseRun({ index, id, mode }: { index: ContentIndex; id: string; mode: "practice" | "exam" }) {
  const { data, error } = useCase(id);
  const [result, setResult] = useState<{ answers: Answers } | null>(null);
  void index;
  return (
    <Page title={data?.title ?? "Case study"} back="#/cases">
      {!data ? <Loading error={error} /> : result ? (
        <CaseReview cases={[data]} answers={result.answers} onAgain={() => setResult(null)} />
      ) : (
        <CaseRunner key={id} cs={data} mode={mode} onFinish={(answers) => { recordCase(data, answers, mode); setResult({ answers }); }} />
      )}
    </Page>
  );
}

export function Intake({ cs }: { cs: CaseStudy }) {
  return (
    <Box className="bg-stone-50/60">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">Intake</div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
        {Object.entries(cs.intake).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-stone-500">{k}</dt>
            <dd className="text-stone-800">{v}</dd>
          </div>
        ))}
      </dl>
    </Box>
  );
}

/** Walks through one case question by question. */
export function CaseRunner({ cs, mode, onFinish, header }: { cs: CaseStudy; mode: "practice" | "exam"; onFinish: (a: Answers) => void; header?: React.ReactNode }) {
  const flat = useMemo(() => cs.sections.flatMap((s, si) => s.questions.map((q) => ({ q, si }))), [cs]);
  const [pos, setPos] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [revealed, setRevealed] = useState(false);
  const cur = flat[pos];
  const section = cs.sections[cur.si];
  const picked = answers[cur.q.id];

  const choose = (k: number) => {
    if (mode === "practice" && revealed) return;
    setAnswers((a) => ({ ...a, [cur.q.id]: k }));
    if (mode === "practice") setRevealed(true);
  };
  const next = () => {
    setRevealed(false);
    if (pos + 1 >= flat.length) onFinish(answers);
    else setPos(pos + 1);
  };

  return (
    <div>
      {header}
      <div className="mb-3 flex items-center justify-between text-sm text-stone-500">
        <span>{section.heading}</span>
        <span>Question {pos + 1} of {flat.length}</span>
      </div>
      <div className="mb-4 h-1 overflow-hidden rounded-full bg-stone-100"><div className="h-full bg-teal-600 transition-all" style={{ width: `${(pos / flat.length) * 100}%` }} /></div>
      <details className="group mb-3" open={cur.si === 0 && pos === 0}>
        <summary className="cursor-pointer list-none text-sm font-medium text-teal-700">Intake summary <span className="group-open:hidden">▸</span><span className="hidden group-open:inline">▾</span></summary>
        <div className="mt-2"><Intake cs={cs} /></div>
      </details>
      <div className="mb-4 space-y-3">
        {cs.sections.slice(0, cur.si + 1).map((s, i) => (
          <details key={i} open={i === cur.si} className="rounded-2xl border border-stone-200/80 bg-white p-4">
            <summary className="cursor-pointer list-none font-semibold text-stone-900">{s.heading}</summary>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-stone-700">{s.text}</p>
          </details>
        ))}
      </div>
      <QuestionCard q={cur.q} picked={picked} reveal={mode === "practice" && revealed} onPick={choose} />
      <div className="mt-4 flex justify-between">
        <Btn kind="ghost" disabled={pos === 0 || mode === "practice"} onClick={() => { setRevealed(false); setPos(pos - 1); }}>{mode === "exam" ? "‹ Back" : ""}</Btn>
        <Btn disabled={picked === undefined} onClick={next}>{pos + 1 >= flat.length ? "Finish case" : "Next"}</Btn>
      </div>
    </div>
  );
}

function QuestionCard({ q, picked, reveal, onPick }: { q: Question; picked?: number; reveal: boolean; onPick: (k: number) => void }) {
  return (
    <Box>
      <p className="mb-4 text-[17px] font-medium leading-snug text-stone-900">{q.q}</p>
      <div className="space-y-2">
        {q.options.map((o, k) => {
          const st = reveal ? (k === q.answer ? "right" : k === picked ? "wrong" : "dim") : k === picked ? "sel" : "idle";
          const cls = {
            idle: "border-stone-200 hover:border-teal-400",
            sel: "border-teal-600 bg-teal-50",
            right: "border-emerald-500 bg-emerald-50",
            wrong: "border-rose-400 bg-rose-50",
            dim: "border-stone-100 text-stone-400",
          }[st];
          return (
            <button key={k} type="button" onClick={() => onPick(k)} className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-[15px] leading-snug transition ${cls}`}>
              <span className="mt-px font-semibold text-stone-400">{"ABCD"[k]}</span><span>{o}</span>
            </button>
          );
        })}
      </div>
      {reveal && (
        <div className={`mt-4 rounded-xl p-3.5 text-[15px] leading-relaxed ${picked === q.answer ? "bg-emerald-50 text-emerald-950" : "bg-amber-50 text-amber-950"}`}>
          <div className="mb-1 font-semibold">{picked === q.answer ? "Correct" : `Best answer: ${"ABCD"[q.answer]}`}</div>
          {q.why}
        </div>
      )}
    </Box>
  );
}

function CaseReview({ cases, answers, onAgain, title }: { cases: CaseStudy[]; answers: Answers; onAgain?: () => void; title?: string }) {
  const qs = cases.flatMap((c) => c.sections.flatMap((s) => s.questions));
  const score = qs.filter((q) => answers[q.id] === q.answer).length;
  const pct = Math.round((score / qs.length) * 100);
  const outline = activeOutline();
  const domains = index_domains(qs, answers, outline);
  return (
    <div>
      <Box className="mb-5 text-center">
        <div className="py-3">
          <div className="text-5xl font-semibold text-stone-900">{pct}%</div>
          <p className="mt-2 text-stone-600">{score} of {qs.length} correct{title ? ` · ${title}` : ""}</p>
        </div>
        {domains.length > 1 && (
          <div className="mt-2 space-y-1.5 border-t border-stone-100 pt-3 text-left text-sm">
            {domains.map((d) => (
              <div key={d.id} className="flex justify-between"><span className="text-stone-600">Domain {d.id}</span><span className="font-medium text-stone-900">{d.c}/{d.n}</span></div>
            ))}
          </div>
        )}
        <div className="mt-4 flex justify-center gap-2">
          {onAgain && <Btn kind="soft" onClick={onAgain}>Try again</Btn>}
          <Btn onClick={() => go("/cases")}>All cases</Btn>
        </div>
      </Box>
      <Section title="Review every question">
        <div className="space-y-3">
          {qs.map((q, i) => (
            <Box key={q.id}>
              <div className="mb-1 flex items-center gap-2 text-sm">
                <span className="text-stone-500">Q{i + 1}</span>
                {answers[q.id] === q.answer ? <Pill tone="emerald">Correct</Pill> : <Pill tone="rose">Missed</Pill>}
              </div>
              <p className="font-medium text-stone-900">{q.q}</p>
              {answers[q.id] !== q.answer && answers[q.id] !== undefined && <p className="mt-2 text-sm text-rose-700">You chose: {q.options[answers[q.id]]}</p>}
              <p className="mt-1 text-sm text-emerald-800">Best answer: {q.options[q.answer]}</p>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{q.why}</p>
            </Box>
          ))}
        </div>
      </Section>
    </div>
  );
}

function index_domains(qs: Question[], answers: Answers, outline: "cur" | "n27") {
  const m: Record<string, { id: string; n: number; c: number }> = {};
  for (const q of qs) {
    const d = q[outline];
    if (!d) continue;
    m[d] ??= { id: d, n: 0, c: 0 };
    m[d].n++;
    if (answers[q.id] === q.answer) m[d].c++;
  }
  return Object.values(m).sort((a, b) => a.id.localeCompare(b.id));
}

// ---------------- Practice exam ----------------

type TestState = { format: "cur" | "n27"; caseIds: string[]; answers: Answers; caseIdx: number; endsAt: number; started: string };
type TestRecord = { date: string; format: "cur" | "n27"; score: number; total: number; cases: number };

export function TestView({ index }: { index: ContentIndex }) {
  useStore();
  const state = getKey<TestState | null>("test:current", null);
  const history = getKey<TestRecord[]>("tests", []);
  const [format, setFormat] = useState<"cur" | "n27">(activeOutline());
  const [finished, setFinished] = useState<{ cases: CaseStudy[]; answers: Answers } | null>(null);

  if (finished) {
    return (
      <Page title="Exam results" back="#/practice">
        <CaseReview cases={finished.cases} answers={finished.answers} title={index.outlines[format].short} />
      </Page>
    );
  }

  if (state) return <TestRunning index={index} state={state} onFinish={setFinished} />;

  const o = index.outlines[format];
  const n = Math.min(o.cases, index.cases.length);
  const minutes = Math.round((o.minutes * n) / o.cases);
  const start = () => {
    const attempted = (id: string) => getKey<CaseAttempt[]>(`case:${id}`, []).length;
    const ids = shuffle(index.cases.map((c) => c.id)).sort((a, b) => attempted(a) - attempted(b)).slice(0, n);
    setKey<TestState>("test:current", { format, caseIds: ids, answers: {}, caseIdx: 0, endsAt: Date.now() + minutes * 60_000, started: today() });
  };

  return (
    <Page title="Practice exam" back="#/practice">
      <Box>
        <div className="mb-4 flex gap-1 rounded-xl bg-stone-100 p-1">
          {(["cur", "n27"] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFormat(f)} className={`flex-1 rounded-lg py-2 text-sm font-medium ${format === f ? "bg-white shadow-sm" : "text-stone-500"}`}>{index.outlines[f].short}</button>
          ))}
        </div>
        <p className="text-[15px] leading-relaxed text-stone-700">
          The real exam ({o.name}) has <strong>{o.cases} cases</strong> in <strong>{Math.floor(o.minutes / 60)} h {o.minutes % 60} min</strong>. {n < o.cases ? `The app has ${index.cases.length} cases so far, so this run uses ${n} cases with the time scaled to ${minutes} minutes.` : `This run uses ${n} cases in ${minutes} minutes.`}
        </p>
        <p className="mt-2 text-sm text-stone-500">No feedback until the end, like the real thing. You can leave and come back; the timer keeps running.</p>
        <Btn className="mt-4 w-full" onClick={start}>Start the exam</Btn>
      </Box>
      {history.length > 0 && (
        <Section title="Past exams">
          <div className="space-y-2">
            {[...history].reverse().map((h, i) => (
              <Box key={i} className="!py-3"><div className="flex justify-between text-[15px]"><span>{h.date} · {index.outlines[h.format].short} · {h.cases} cases</span><span className="font-semibold">{Math.round((h.score / h.total) * 100)}%</span></div></Box>
            ))}
          </div>
        </Section>
      )}
    </Page>
  );
}

function TestRunning({ index, state, onFinish }: { index: ContentIndex; state: TestState; onFinish: (r: { cases: CaseStudy[]; answers: Answers }) => void }) {
  const [now, setNow] = useState(() => Date.now());
  const [cases, setCases] = useState<CaseStudy[] | null>(null);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    Promise.all(state.caseIds.map((id) => loadContent<CaseStudy>("case", id))).then(setCases);
  }, [state.caseIds]);

  const finish = (answers: Answers) => {
    if (!cases) return;
    let score = 0;
    let total = 0;
    for (const c of cases) {
      const r = recordCase(c, Object.fromEntries(Object.entries(answers).filter(([k]) => c.sections.some((s) => s.questions.some((q) => q.id === k)))), "exam");
      score += r.score;
      total += r.total;
    }
    updateKey<TestRecord[]>("tests", [], (h) => [...h, { date: today(), format: state.format, score, total, cases: cases.length }]);
    setKey("test:current", null);
    onFinish({ cases, answers });
  };

  const left = Math.max(0, state.endsAt - now);
  const timeUp = left === 0;
  const mm = Math.floor(left / 60000);
  const hh = Math.floor(mm / 60);
  const clock = `${hh}:${String(mm % 60).padStart(2, "0")}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}`;
  const cs = cases?.[state.caseIdx];

  return (
    <Page
      title={`Case ${state.caseIdx + 1} of ${state.caseIds.length}`}
      action={<span className={`rounded-lg px-2.5 py-1 font-mono text-sm ${left < 600000 ? "bg-amber-50 text-amber-800" : "bg-stone-100 text-stone-700"}`}>{clock}</span>}
    >
      {!cases || !cs ? <Loading /> : timeUp ? (
        <Box className="text-center"><p className="mb-3 font-medium">Time is up.</p><Btn onClick={() => finish(state.answers)}>See results</Btn></Box>
      ) : (
        <CaseRunner
          key={cs.id}
          cs={cs}
          mode="exam"
          header={<p className="mb-3 text-sm text-stone-500">{index.outlines[state.format].short} practice exam · {cs.title}</p>}
          onFinish={(a) => {
            const answers = { ...state.answers, ...a };
            if (state.caseIdx + 1 >= cases.length) finish(answers);
            else setKey<TestState>("test:current", { ...state, answers, caseIdx: state.caseIdx + 1 });
          }}
        />
      )}
      <div className="mt-8 text-center">
        <button type="button" className="text-sm text-stone-400 hover:text-rose-600" onClick={() => setKey("test:current", null)}>Quit this exam</button>
      </div>
    </Page>
  );
}
