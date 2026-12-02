"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase-browser";
import { Btn } from "./ui";

export function Login({ recovery, onRecovered }: { recovery?: boolean; onRecovered?: () => void }) {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const sb = supabase();
    try {
      if (recovery) {
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        onRecovered?.();
      } else if (mode === "in") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "up") {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (!data.session) setMsg({ ok: true, text: "Check your email to confirm your account, then sign in." });
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
        if (error) throw error;
        setMsg({ ok: true, text: "We sent you a link to reset your password." });
      }
    } catch (err) {
      setMsg({ text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const input = "w-full rounded-xl border border-stone-200 bg-white px-3.5 py-3 text-[16px] outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100";

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-2xl text-white">◐</div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">NCMHCE Prep</h1>
          <p className="mt-1 text-stone-500">{recovery ? "Choose a new password" : mode === "up" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back"}</p>
        </div>
        <div className="space-y-3">
          {!recovery && <input className={input} type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />}
          {mode !== "forgot" && (
            <input className={input} type="password" autoComplete={mode === "in" && !recovery ? "current-password" : "new-password"} placeholder={recovery ? "New password" : "Password"} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
          )}
          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? "One moment…" : recovery ? "Save password" : mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Send reset link"}
          </Btn>
        </div>
        {msg && <p className={`mt-4 rounded-xl p-3 text-sm ${msg.ok ? "bg-teal-50 text-teal-900" : "bg-rose-50 text-rose-800"}`}>{msg.text}</p>}
        {!recovery && (
          <div className="mt-6 flex justify-center gap-4 text-sm text-stone-500">
            {mode !== "in" && <button type="button" onClick={() => setMode("in")} className="hover:text-teal-700">Sign in</button>}
            {mode !== "up" && <button type="button" onClick={() => setMode("up")} className="hover:text-teal-700">Create account</button>}
            {mode !== "forgot" && <button type="button" onClick={() => setMode("forgot")} className="hover:text-teal-700">Forgot password?</button>}
          </div>
        )}
      </form>
    </div>
  );
}
