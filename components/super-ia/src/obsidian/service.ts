import { constants } from "node:fs";
import { lstat, open, realpath, writeFile } from "node:fs/promises";
import { join, sep } from "node:path";
import { sourcePaths } from "../web/knowledge-store.js";

const MAX_NOTE_BYTES = 200_000;
const MAX_READ_CHARS = 20_000;

export async function readObsidianNote(vault: string, relativePath: string): Promise<{ path: string; content: string; truncated: boolean }> {
  const [safePath] = sourcePaths([relativePath]);
  if (!vault || !safePath || safePath !== relativePath) throw new Error("Chemin de note Obsidian invalide.");
  const root = await realpath(vault);
  const candidate = join(root, safePath);
  const resolved = await realpath(candidate);
  if (!resolved.startsWith(root + sep)) throw new Error("Note hors du coffre autorisé.");
  const info = await lstat(candidate);
  if (!info.isFile() || info.isSymbolicLink() || info.size > MAX_NOTE_BYTES) throw new Error("Note absente, liée ou trop volumineuse.");
  const file = await open(candidate, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const content = await file.readFile("utf8");
    return { path: safePath, content: content.slice(0, MAX_READ_CHARS), truncated: content.length > MAX_READ_CHARS };
  } finally { await file.close(); }
}

export async function createObsidianDraft(inbox: string, input: { title?: string; content: string; sources?: unknown }): Promise<{ ok: true; path: string }> {
  if (!inbox) throw new Error("Inbox Obsidian non configurée.");
  const info = await lstat(inbox);
  if (!info.isDirectory() || info.isSymbolicLink()) throw new Error("Inbox Obsidian indisponible.");
  const title = String(input.title || "Note IA").trim().slice(0, 100);
  const content = String(input.content || "").trim().slice(0, 80_000);
  if (!content) throw new Error("Contenu vide.");
  const safeTitle = title.normalize("NFKD").replace(/[^a-zA-Z0-9À-ÿ _-]/g, "").replace(/\s+/g, " ").trim() || "Note IA";
  const fileName = `${new Date().toISOString().replace(/[:.]/g, "-")} — ${safeTitle}.md`;
  const sources = sourcePaths(input.sources);
  const note = `---\ncreated: ${new Date().toISOString()}\nsource: MOTHER / MAMAN\nstatus: brouillon\n---\n\n# ${title}\n\n${content}\n${sources.length ? `\n## Sources\n\n${sources.map(item => `- [[${item.replace(/\.md$/i, "")}]]`).join("\n")}\n` : ""}`;
  await writeFile(join(inbox, fileName), note, { encoding: "utf8", flag: "wx", mode: 0o600 });
  return { ok: true, path: `Inbox/${fileName}` };
}
