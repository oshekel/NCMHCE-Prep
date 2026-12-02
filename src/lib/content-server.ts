import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

const SAFE = /^[a-z0-9-]+$/;

export async function readContent(kind: "index" | "unit" | "case", id?: string) {
  let file: string;
  if (kind === "index") file = path.join(process.cwd(), "content", "index.json");
  else if (!id || !SAFE.test(id)) return null;
  else if (kind === "unit") file = path.join(process.cwd(), "content", "units", `${id}.json`);
  else file = path.join(process.cwd(), "content", "cases", `${id}.json`);
  try {
    // Files are bundled via outputFileTracingIncludes in next.config.ts.
    return JSON.parse(await readFile(/*turbopackIgnore: true*/ file, "utf8"));
  } catch {
    return null;
  }
}
