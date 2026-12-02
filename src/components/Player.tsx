"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { authedFetch } from "@/lib/supabase-browser";
import { settings, setKey, getKey } from "@/lib/store";
import type { PodcastPart } from "@/lib/types";

const audioCache = new Map<string, Promise<string | null>>();
let naturalAvailable = true;

function fetchLine(text: string, speaker: string): Promise<string | null> {
  const k = `${speaker}|${text}`;
  if (!audioCache.has(k)) {
    audioCache.set(
      k,
      authedFetch("/api/tts", { method: "POST", body: JSON.stringify({ text, speaker }) })
        .then(async (r) => {
          if (r.status === 501) naturalAvailable = false;
          if (!r.ok) {
            audioCache.delete(k);
            return null;
          }
          return URL.createObjectURL(await r.blob());
        })
        .catch(() => {
          audioCache.delete(k);
          return null;
        }),
    );
  }
  return audioCache.get(k)!;
}

function deviceVoices() {
  const all = typeof speechSynthesis !== "undefined" ? speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en")) : [];
  const pref = (names: string[]) => all.find((v) => names.some((n) => v.name.includes(n)));
  const maya = pref(["Samantha", "Ava", "Allison", "Google US English", "Jenny", "Aria", "Zira"]) ?? all[0];
  const sam = pref(["Daniel", "Alex", "Tom", "Aaron", "Guy", "Google UK English Male", "David"]) ?? all.find((v) => v !== maya) ?? all[0];
  return { Maya: maya, Sam: sam } as Record<string, SpeechSynthesisVoice | undefined>;
}

const SPEEDS = [0.8, 1, 1.15, 1.3, 1.5];

export function Player({
  parts,
  part,
  onPart,
  onPartEnd,
}: {
  parts: PodcastPart[];
  part: number;
  onPart: (i: number) => void;
  onPartEnd: (i: number) => void;
}) {
  const [line, setLine] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [speed, setSpeed] = useState(() => settings().speed);
  const [usingDevice, setUsingDevice] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const token = useRef(0);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const speedRef = useRef(speed);

  const lines = useMemo(() => parts[part]?.lines ?? [], [parts, part]);

  const stop = useCallback(() => {
    token.current++;
    audio.current?.pause();
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    setPlaying(false);
    setLoading(false);
  }, []);

  // The parent remounts the player (key) when the part changes; stop audio on unmount.
  useEffect(() => stop, [stop]);

  useEffect(() => {
    lineRefs.current[line]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [line]);

  const playFrom = useCallback(
    async (start: number) => {
      const my = ++token.current;
      setPlaying(true);
      if (!audio.current) audio.current = new Audio();
      const el = audio.current;
      const wantNatural = settings().voice === "natural" && naturalAvailable;
      for (let i = start; i < lines.length; i++) {
        if (token.current !== my) return;
        setLine(i);
        const { s, t } = lines[i];
        let url: string | null = null;
        if (wantNatural && naturalAvailable) {
          setLoading(true);
          url = await fetchLine(t, s);
          setLoading(false);
          if (token.current !== my) return;
          if (i + 1 < lines.length) fetchLine(lines[i + 1].t, lines[i + 1].s);
        }
        if (url) {
          setUsingDevice(false);
          el.src = url;
          el.playbackRate = speedRef.current;
          await new Promise<void>((resolve) => {
            el.onended = () => resolve();
            el.onerror = () => resolve();
            el.onpause = () => {
              if (token.current !== my) resolve();
            };
            el.play().catch(() => resolve());
          });
        } else {
          setUsingDevice(true);
          await new Promise<void>((resolve) => {
            const u = new SpeechSynthesisUtterance(t);
            const v = deviceVoices()[s];
            if (v) u.voice = v;
            u.rate = speedRef.current;
            u.pitch = s === "Sam" ? 0.9 : 1.05;
            u.onend = () => resolve();
            u.onerror = () => resolve();
            speechSynthesis.speak(u);
          });
        }
      }
      if (token.current !== my) return;
      setPlaying(false);
      setLine(lines.length - 1);
      onPartEnd(part);
    },
    [lines, onPartEnd, part],
  );

  const toggle = () => (playing ? stop() : playFrom(line >= lines.length - 1 && line > 0 ? 0 : line));

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
    setSpeed(next);
    speedRef.current = next;
    if (audio.current) audio.current.playbackRate = next;
    setKey("settings", { ...getKey("settings", {}), speed: next });
  };

  return (
    <div className="rounded-2xl border border-stone-200/80 bg-white">
      <div className="flex items-center gap-3 border-b border-stone-100 p-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause" : "Play"}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white shadow-sm transition hover:bg-teal-800 active:scale-95"
        >
          {loading ? (
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : playing ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
          )}
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-stone-500">Part {part + 1} of {parts.length}</div>
          <div className="truncate font-medium text-stone-900">{parts[part]?.title}</div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-stone-100">
            <div className="h-full bg-teal-600 transition-all" style={{ width: `${lines.length ? ((line + (playing ? 0.5 : 0)) / lines.length) * 100 : 0}%` }} />
          </div>
        </div>
        <button type="button" onClick={cycleSpeed} className="rounded-lg px-2 py-1 text-sm font-medium text-stone-600 hover:bg-stone-100">{speed}×</button>
      </div>
      <div className="flex items-center justify-between gap-2 px-4 py-2 text-sm">
        <button type="button" disabled={part === 0} onClick={() => onPart(part - 1)} className="rounded-lg px-2 py-1 text-stone-600 hover:bg-stone-100 disabled:opacity-30">‹ Previous part</button>
        {usingDevice && <span className="text-xs text-stone-400">Device voice</span>}
        <button type="button" disabled={part >= parts.length - 1} onClick={() => onPart(part + 1)} className="rounded-lg px-2 py-1 text-stone-600 hover:bg-stone-100 disabled:opacity-30">Next part ›</button>
      </div>
      <div className="max-h-[46vh] space-y-1 overflow-y-auto border-t border-stone-100 p-3">
        {lines.map((l, i) => (
          <button
            key={i}
            ref={(el) => {
              lineRefs.current[i] = el;
            }}
            type="button"
            onClick={() => playFrom(i)}
            className={`block w-full rounded-xl px-3 py-2 text-left text-[15px] leading-relaxed transition ${i === line ? "bg-teal-50 text-stone-900" : "text-stone-600 hover:bg-stone-50"}`}
          >
            <span className={`mr-1.5 text-xs font-semibold uppercase tracking-wide ${l.s === "Maya" ? "text-teal-700" : "text-amber-700"}`}>{l.s}</span>
            {l.t}
          </button>
        ))}
      </div>
    </div>
  );
}
