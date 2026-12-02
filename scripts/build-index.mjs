// Builds content/index.json from the unit and case files, and checks their shape.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "content");
const meta = JSON.parse(readFileSync(path.join(root, "meta.json"), "utf8"));
const errors = [];
const seen = new Set();
const uniq = (id, where) => {
  if (seen.has(id)) errors.push(`${where}: duplicate id ${id}`);
  seen.add(id);
};
const checkQ = (q, where) => {
  uniq(q.id, where);
  if (!q.q || !Array.isArray(q.options) || q.options.length !== 4) errors.push(`${where} ${q.id}: needs 4 options`);
  if (!(q.answer >= 0 && q.answer < 4)) errors.push(`${where} ${q.id}: bad answer`);
  if (!q.why) errors.push(`${where} ${q.id}: missing why`);
};

const units = readdirSync(path.join(root, "units"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => {
    const u = JSON.parse(readFileSync(path.join(root, "units", f), "utf8"));
    const where = `units/${f}`;
    if (`${u.id}.json` !== f) errors.push(`${where}: id mismatch`);
    for (const k of ["title", "domain", "summary", "cur", "n27"]) if (!u[k]) errors.push(`${where}: missing ${k}`);
    for (const p of u.podcast) for (const l of p.lines) if (!["Maya", "Sam"].includes(l.s) || !l.t) errors.push(`${where}: bad line in ${p.title}`);
    u.flashcards.forEach((c) => uniq(c.id, where));
    u.quiz.forEach((q) => checkQ(q, where));
    const words = u.podcast.flatMap((p) => p.lines).reduce((n, l) => n + l.t.split(/\s+/).length, 0);
    return {
      id: u.id, title: u.title, domain: u.domain, area: u.area, order: u.order, summary: u.summary, cur: u.cur, n27: u.n27,
      parts: u.podcast.length, cards: u.flashcards.length, quiz: u.quiz.length, minutes: Math.max(1, Math.round(words / 150)),
    };
  })
  .sort((a, b) => a.domain.localeCompare(b.domain) || a.order - b.order);

const cases = readdirSync(path.join(root, "cases"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => {
    const c = JSON.parse(readFileSync(path.join(root, "cases", f), "utf8"));
    const where = `cases/${f}`;
    if (`${c.id}.json` !== f) errors.push(`${where}: id mismatch`);
    const qs = c.sections.flatMap((s) => s.questions);
    qs.forEach((q) => {
      checkQ(q, where);
      if (!q.cur || !q.n27) errors.push(`${where} ${q.id}: missing domains`);
    });
    return { id: c.id, title: c.title, summary: c.summary, questions: qs.length, focus: c.focus ?? [] };
  })
  .sort((a, b) => a.id.localeCompare(b.id));

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
writeFileSync(path.join(root, "index.json"), JSON.stringify({ ...meta, units, cases }, null, 1) + "\n");
console.log(`index.json: ${units.length} units, ${cases.length} cases`);
