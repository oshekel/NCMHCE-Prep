import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/server-auth";
import { readContent } from "@/lib/content-server";

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const kind = req.nextUrl.searchParams.get("kind") ?? "index";
  const id = req.nextUrl.searchParams.get("id") ?? undefined;
  if (kind !== "index" && kind !== "unit" && kind !== "case") {
    return Response.json({ error: "Unknown kind" }, { status: 400 });
  }
  const data = await readContent(kind, id);
  if (!data) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(data, { headers: { "Cache-Control": "private, max-age=300" } });
}
