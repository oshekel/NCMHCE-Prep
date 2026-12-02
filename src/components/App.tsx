"use client";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { DEMO, supabase } from "@/lib/supabase-browser";
import { clearStore, loadStore, useStore } from "@/lib/store";
import { useHashRoute, useIndex } from "@/lib/content";
import { Login } from "./Login";
import { Loading } from "./ui";
import { Today } from "./views/Today";
import { Learn, UnitView } from "./views/Learn";
import { Practice, CardsView, QuizView } from "./views/Practice";
import { CasesView, CaseRun, TestView } from "./views/Cases";
import { ProgressView } from "./views/Progress";
import { SettingsView } from "./views/Settings";

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(DEMO ? ({ user: { id: "demo" } } as Session) : undefined);
  const [recovery, setRecovery] = useState(false);
  const [readyUid, setReadyUid] = useState<string | null>(null);
  const [configError] = useState<string | null>(() => {
    if (DEMO) return null;
    try {
      supabase();
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  });

  useEffect(() => {
    if (DEMO || configError) return;
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, [configError]);

  const uid = session?.user.id;
  useEffect(() => {
    if (!uid) {
      clearStore();
      return;
    }
    loadStore(uid).finally(() => setReadyUid(uid));
  }, [uid]);
  const ready = !!uid && readyUid === uid;

  if (configError) return <Loading error={configError} />;
  if (session === undefined) return <Loading />;
  if (!session || recovery) return <Login recovery={recovery} onRecovered={() => setRecovery(false)} />;
  if (!ready) return <Loading />;
  return <Shell />;
}

const NAV = [
  { href: "#/", id: "", label: "Today", icon: "M3 11.5 12 4l9 7.5M5 10v9h5v-5h4v5h5v-9" },
  { href: "#/learn", id: "learn", label: "Learn", icon: "M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13z" },
  { href: "#/practice", id: "practice", label: "Practice", icon: "M9 11l3 3 8-8M20 12v6.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4H15" },
  { href: "#/progress", id: "progress", label: "Progress", icon: "M5 20V10M12 20V4M19 20v-7" },
];

const SECTION: Record<string, string> = { unit: "learn", cards: "practice", quiz: "practice", cases: "practice", case: "practice", test: "practice", settings: "progress" };

function Shell() {
  const route = useHashRoute();
  const { data: index, error } = useIndex();
  const { sync } = useStore();
  const [head, ...rest] = route;
  const active = SECTION[head ?? ""] ?? head ?? "";

  let view;
  if (!index) view = <Loading error={error} />;
  else
    switch (head) {
      case "learn": view = <Learn index={index} />; break;
      case "unit": view = <UnitView index={index} id={rest[0]} tab={rest[1]} />; break;
      case "practice": view = <Practice index={index} />; break;
      case "cards": view = <CardsView index={index} unit={rest[0]} />; break;
      case "quiz": view = <QuizView index={index} unit={rest[0]} />; break;
      case "cases": view = <CasesView index={index} />; break;
      case "case": view = <CaseRun index={index} id={rest[0]} mode={rest[1] === "exam" ? "exam" : "practice"} />; break;
      case "test": view = <TestView index={index} />; break;
      case "progress": view = <ProgressView index={index} />; break;
      case "settings": view = <SettingsView />; break;
      default: view = <Today index={index} />;
    }

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <nav className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-stone-200/70 bg-white/60 p-4 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2 text-lg font-semibold text-stone-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">◐</span> NCMHCE Prep
        </div>
        {NAV.map((n) => (
          <a key={n.id} href={n.href} className={`mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition ${active === n.id ? "bg-teal-50 font-medium text-teal-800" : "text-stone-600 hover:bg-stone-100"}`}>
            <Icon d={n.icon} /> {n.label}
          </a>
        ))}
        <div className="mt-auto px-3 text-xs text-stone-400">{sync === "saving" ? "Saving…" : sync === "offline" ? "Offline: will sync later" : "All changes saved"}</div>
      </nav>
      <main className="flex-1">{view}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {NAV.map((n) => (
          <a key={n.id} href={n.href} className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${active === n.id ? "text-teal-700" : "text-stone-500"}`}>
            <Icon d={n.icon} /> {n.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
