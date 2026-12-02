import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

export type Authed = { user: User; supabase: SupabaseClient };

/** Verifies the Supabase access token sent as `Authorization: Bearer <token>`. */
export async function requireUser(req: Request): Promise<Authed | Response> {
  if (process.env.NEXT_PUBLIC_DEMO === "1" && process.env.NODE_ENV !== "production") {
    const supabase = createClient("http://localhost:1", "demo", { auth: { persistSession: false } });
    return { user: { id: "demo", email: "demo@example.com" } as User, supabase };
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return Response.json({ error: "Server is missing Supabase settings" }, { status: 500 });
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "Not signed in" }, { status: 401 });
  const supabase = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const allowed = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length && !allowed.includes((data.user.email ?? "").toLowerCase())) {
    return Response.json({ error: "This account is not allowed" }, { status: 403 });
  }
  return { user: data.user, supabase };
}
