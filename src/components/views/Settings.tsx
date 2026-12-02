"use client";
import { supabase } from "@/lib/supabase-browser";
import { activeOutline, getKey, setKey, settings, useStore, type Settings } from "@/lib/store";
import { Box, Btn, Page, Section } from "../ui";

export function SettingsView() {
  const { sync } = useStore();
  const s = settings();
  const save = (patch: Partial<Settings>) => setKey("settings", { ...getKey("settings", {}), ...patch });
  const field = "w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-[16px] outline-none focus:border-teal-500";
  const ao = activeOutline();
  return (
    <Page title="Settings" back="#/progress">
      <Section title="You">
        <Box className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm text-stone-600">First name</span>
            <input className={field} value={s.name} onChange={(e) => save({ name: e.target.value })} placeholder="Optional" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-stone-600">Exam date</span>
            <input className={field} type="date" value={s.examDate} onChange={(e) => save({ examDate: e.target.value })} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-stone-600">Exam format</span>
            <select className={field} value={s.outline} onChange={(e) => save({ outline: e.target.value as Settings["outline"] })}>
              <option value="auto">Automatic from exam date (now: {ao === "n27" ? "2027 format" : "current format"})</option>
              <option value="cur">Current format (11 cases)</option>
              <option value="n27">2027 format (10 cases, from July 1, 2027)</option>
            </select>
          </label>
        </Box>
      </Section>
      <Section title="Study">
        <Box className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm text-stone-600">New flashcards per day</span>
            <select className={field} value={s.newCardsPerDay} onChange={(e) => save({ newCardsPerDay: Number(e.target.value) })}>
              {[10, 15, 20, 30, 40].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-stone-600">Podcast voices</span>
            <select className={field} value={s.voice} onChange={(e) => save({ voice: e.target.value as Settings["voice"] })}>
              <option value="natural">Natural voices (needs internet)</option>
              <option value="device">This device&apos;s built-in voice</option>
            </select>
          </label>
        </Box>
      </Section>
      <Section title="Account">
        <Box>
          <p className="text-sm text-stone-500">{sync === "offline" ? "Some changes are waiting to sync." : "Your progress is saved to your account and syncs across devices."}</p>
          <Btn kind="danger" className="mt-3" onClick={() => supabase().auth.signOut()}>Sign out</Btn>
        </Box>
      </Section>
    </Page>
  );
}
