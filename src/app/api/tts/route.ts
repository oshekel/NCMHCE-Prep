import { createHash } from "node:crypto";
import { requireUser } from "@/lib/server-auth";

export const maxDuration = 60;

const VOICES: Record<string, string> = { Maya: "coral", Sam: "ash" };
const BUCKET = "tts";

/**
 * Turns one podcast line into speech. Audio is cached in a private Supabase
 * Storage bucket so each line is only generated once.
 */
export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const key = process.env.OPENAI_API_KEY;
  if (!key) return Response.json({ error: "Voices not set up" }, { status: 501 });

  const body = (await req.json().catch(() => null)) as { text?: string; speaker?: string } | null;
  const text = (body?.text ?? "").trim().slice(0, 3500);
  if (!text) return Response.json({ error: "Missing text" }, { status: 400 });
  const voice = VOICES[body?.speaker ?? ""] ?? "coral";
  const style =
    voice === "coral"
      ? "Warm, calm, encouraging clinical supervisor. Natural podcast pace."
      : "Curious, friendly counselor in training. Natural podcast pace.";

  const name = `${createHash("sha256").update(`v1|${voice}|${text}`).digest("hex")}.mp3`;
  const storage = auth.supabase.storage.from(BUCKET);

  const cached = await storage.download(name);
  if (cached.data) {
    return new Response(cached.data, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=31536000, immutable" },
    });
  }

  const r = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4o-mini-tts", voice, input: text, instructions: style, response_format: "mp3" }),
  });
  if (!r.ok) return Response.json({ error: `Voice error (${r.status})` }, { status: 502 });
  const audio = await r.arrayBuffer();
  await storage.upload(name, audio, { contentType: "audio/mpeg", upsert: true }).catch(() => null);
  return new Response(audio, {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
