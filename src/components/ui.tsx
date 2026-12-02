"use client";
import type { ReactNode } from "react";

export function Page({ title, back, children, action }: { title?: ReactNode; back?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-28 pt-5 md:pb-12">
      {(title || back) && (
        <div className="mb-5 flex items-center gap-3">
          {back && (
            <a href={back} aria-label="Back" className="-ml-2 rounded-full p-2 text-stone-500 hover:bg-stone-200/60">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
            </a>
          )}
          {title && <h1 className="flex-1 text-2xl font-semibold tracking-tight text-stone-900">{title}</h1>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export function Box({ children, className = "", href, onClick }: { children: ReactNode; className?: string; href?: string; onClick?: () => void }) {
  const cls = `block rounded-2xl border border-stone-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${href || onClick ? "transition hover:border-teal-300 active:scale-[0.99] cursor-pointer" : ""} ${className}`;
  if (href) return <a href={href} className={cls}>{children}</a>;
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} w-full text-left`}>{children}</button>;
  return <div className={cls}>{children}</div>;
}

export function Btn({
  children,
  onClick,
  kind = "primary",
  disabled,
  className = "",
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  kind?: "primary" | "soft" | "ghost" | "danger";
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  const k = {
    primary: "bg-teal-700 text-white hover:bg-teal-800",
    soft: "bg-teal-50 text-teal-800 hover:bg-teal-100",
    ghost: "text-stone-600 hover:bg-stone-100",
    danger: "bg-rose-50 text-rose-700 hover:bg-rose-100",
  }[kind];
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[15px] font-medium transition disabled:opacity-40 ${k} ${className}`}>
      {children}
    </button>
  );
}

export function Bar({ value, tone = "teal" }: { value: number; tone?: "teal" | "amber" | "emerald" | "stone" }) {
  const c = { teal: "bg-teal-600", amber: "bg-amber-500", emerald: "bg-emerald-600", stone: "bg-stone-400" }[tone];
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
      <div className={`h-full rounded-full ${c} transition-all`} style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }} />
    </div>
  );
}

export function Pill({ children, tone = "stone" }: { children: ReactNode; tone?: "stone" | "teal" | "amber" | "emerald" | "rose" }) {
  const c = {
    stone: "bg-stone-100 text-stone-600",
    teal: "bg-teal-50 text-teal-800",
    amber: "bg-amber-50 text-amber-800",
    emerald: "bg-emerald-50 text-emerald-800",
    rose: "bg-rose-50 text-rose-700",
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${c}`}>{children}</span>;
}

export function Section({ title, children, more }: { title: string; children: ReactNode; more?: ReactNode }) {
  return (
    <section className="mb-7">
      <div className="mb-2.5 flex items-baseline justify-between">
        <h2 className="text-[13px] font-semibold uppercase tracking-wider text-stone-500">{title}</h2>
        {more}
      </div>
      {children}
    </section>
  );
}

export function Loading({ error }: { error?: string }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-stone-500">
      {error ? <p className="max-w-sm">{error}</p> : <div className="h-6 w-6 animate-spin rounded-full border-2 border-stone-300 border-t-teal-600" />}
    </div>
  );
}

export function Prose({ text }: { text: string }) {
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-stone-700">
      {text.split(/\n{2,}/).map((para, i) => {
        const lines = para.split("\n");
        if (lines.every((l) => /^\s*[-•*]\s+/.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => <li key={j}>{fmt(l.replace(/^\s*[-•*]\s+/, ""))}</li>)}
            </ul>
          );
        }
        return <p key={i}>{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{fmt(l)}</span>)}</p>;
      })}
    </div>
  );
}

function fmt(s: string): ReactNode {
  const parts = s.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i} className="font-semibold text-stone-900">{p.slice(2, -2)}</strong> : p));
}
