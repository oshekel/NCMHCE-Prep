import Anthropic from "@anthropic-ai/sdk";
import { requireUser } from "@/lib/server-auth";
import { readContent } from "@/lib/content-server";

export const maxDuration = 120;

type Mode = "explain" | "podcast" | "cards" | "ask";

const SYSTEM = `You are a warm, precise tutor helping a counselor prepare for the NCMHCE (National Clinical Mental Health Counseling Examination).
Teach in plain, friendly language. Be accurate to the DSM-5-TR, the ACA Code of Ethics, and standard counseling practice.
When it helps, end with a short "On the exam" tip about how the topic shows up in NCMHCE case questions.
Never invent citations. If something is uncertain or debated, say so briefly.`;

const podcastSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "lines"],
  properties: {
    title: { type: "string" },
    lines: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["s", "t"],
        properties: { s: { type: "string", enum: ["Maya", "Sam"] }, t: { type: "string" } },
      },
    },
  },
};

const cardsSchema = {
  type: "object",
  additionalProperties: false,
  required: ["cards"],
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["q", "a"],
        properties: { q: { type: "string" }, a: { type: "string" } },
      },
    },
  },
};

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "AI is not set up yet. Add ANTHROPIC_API_KEY in Vercel." }, { status: 501 });
  }

  const body = (await req.json().catch(() => null)) as {
    mode?: Mode;
    unitId?: string;
    focus?: string;
    question?: string;
  } | null;
  if (!body?.mode) return Response.json({ error: "Missing mode" }, { status: 400 });

  const unit = body.unitId ? await readContent("unit", body.unitId) : null;
  const context = unit
    ? `Study unit: ${unit.title}\n\nKey points:\n${(unit.keyPoints ?? []).map((p: string) => `- ${p}`).join("\n")}\n\nNotes:\n${(unit.notes ?? []).map((n: { h: string; body: string }) => `## ${n.h}\n${n.body}`).join("\n\n")}`
    : "";
  const focus = (body.focus ?? "").slice(0, 4000);
  const question = (body.question ?? "").slice(0, 2000);

  let prompt: string;
  let schema: Record<string, unknown> | null = null;
  switch (body.mode) {
    case "explain":
      prompt = `The learner marked this part as confusing:\n"""${focus}"""\n\nExplain it again a different way: start with a one-sentence plain-language summary, then a concrete clinical example (a short client vignette), then 2-3 bullet points to remember. Keep it under 300 words.`;
      break;
    case "ask":
      prompt = `The learner asks: ${question}\n\nAnswer clearly in under 250 words.`;
      break;
    case "podcast":
      schema = podcastSchema;
      prompt = `Write a short follow-up podcast segment (about 3 minutes spoken, 14-22 lines) between two hosts: Maya (a seasoned clinical supervisor) and Sam (a curious counselor preparing for the exam). It should re-teach this part the learner found confusing, using a fresh analogy and one mini case example, and end with a quick self-check question and its answer:\n"""${focus}"""\nLines should sound natural when read aloud: no stage directions, no markdown.`;
      break;
    case "cards":
      schema = cardsSchema;
      prompt = `Write 6 new flashcards for this unit${focus ? `, focused on: """${focus}"""` : ""}. Each question should test one fact or distinction likely to matter on the NCMHCE. Answers under 40 words.`;
      break;
    default:
      return Response.json({ error: "Unknown mode" }, { status: 400 });
  }

  const client = new Anthropic();
  try {
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "medium", ...(schema ? { format: { type: "json_schema", schema } } : {}) },
      messages: [{ role: "user", content: `${context}\n\n${prompt}` }],
    });
    if (res.stop_reason === "refusal") {
      return Response.json({ error: "The AI couldn't answer this one. Try rephrasing." }, { status: 422 });
    }
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    if (!schema) return Response.json({ text });
    return Response.json(JSON.parse(text));
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return Response.json({ error: "The AI is busy. Try again in a minute." }, { status: 429 });
    }
    if (err instanceof Anthropic.APIError) {
      return Response.json({ error: `AI error (${err.status})` }, { status: 502 });
    }
    return Response.json({ error: "AI request failed" }, { status: 500 });
  }
}
