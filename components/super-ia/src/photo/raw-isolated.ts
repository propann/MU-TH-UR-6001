/**
 * Exécution isolée du développement RAW (V15B LOT 7) : fork d'un processus
 * fils dédié (dist/photo/raw-runner.js), timeout effectif avec kill, annulation
 * réelle, mesure du RSS réel du fils via /proc/<pid>/status (pas le heap JS).
 * Nettoyage des fichiers temporaires garanti (finally).
 */
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { RawSettings } from "./raw-engine.js";

export interface IsolatedRawResult {
  ok: boolean;
  width?: number;
  height?: number;
  bits?: 8 | 16;
  data?: Uint8Array; // pixels RGB (8 ou 16 bits selon bits)
  durationMs?: number;
  peakRssKb?: number;
  error?: string;
  timedOut?: boolean;
  cancelled?: boolean;
}

const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_OUTPUT_PIXELS = 100_000_000; // 100 MP en sortie max

export async function runRawDevelopIsolated(
  input: Uint8Array,
  settings: RawSettings,
  opts: { timeoutMs?: number; bits?: 8 | 16; cancel?: () => boolean } = {},
): Promise<IsolatedRawResult> {
  const dir = await mkdtemp(join(tmpdir(), "mother-raw-"));
  const jobPath = join(dir, "job.json");
  const inPath = join(dir, "input.raw");
  const outPath = join(dir, "out.raw");
  const metaPath = join(dir, "meta.json");
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  try {
    await writeFile(jobPath, JSON.stringify({ settings, bits: opts.bits ?? 8 }));
    await writeFile(inPath, input);
    const runner = join(import.meta.dirname, "raw-runner.js");
    const child = spawn((process as unknown as { execPath: string }).execPath, [runner, jobPath, inPath, outPath, metaPath], { stdio: ["ignore", "pipe", "pipe"] });
    let peakRssKb = 0;
    let timedOut = false;
    let cancelled = false;
    const sampler = setInterval(() => {
      try {
        if (existsSync(`/proc/${child.pid}/status`)) {
          const m = /VmRSS:\s+(\d+) kB/.exec(readFileSync(`/proc/${child.pid}/status`, "utf8"));
          if (m) peakRssKb = Math.max(peakRssKb, Number(m[1]));
        }
      } catch { /* fils terminé */ }
      if (opts.cancel?.()) { cancelled = true; try { child.kill("SIGKILL"); } catch { /* noop */ } }
    }, 100);
    const timer = setTimeout(() => { timedOut = true; try { child.kill("SIGKILL"); } catch { /* noop */ } }, timeoutMs);
    const exit = await new Promise<{ code: number | null; stdout: string }>((resolve) => {
      let stdout = "";
      child.stdout.on("data", (b: unknown) => { stdout += String(b); });
      child.on("close", (code: number | null) => resolve({ code, stdout }));
      child.on("error", () => resolve({ code: -1, stdout }));
    });
    clearInterval(sampler);
    clearTimeout(timer);
    if (timedOut) return { ok: false, timedOut: true, peakRssKb, error: `Timeout après ${timeoutMs} ms — processus fils tué.` };
    if (cancelled) return { ok: false, cancelled: true, peakRssKb, error: "Annulé par l'opérateur." };
    const meta = JSON.parse(await readFile(metaPath, "utf8").catch(() => "{}")) as { width?: number; height?: number; bits?: 8 | 16; durationMs?: number; error?: string };
    if (exit.code !== 0 || !meta.width) {
      let err = meta.error ?? exit.stdout ?? `Échec décodage (code ${exit.code}).`;
      try { const j = JSON.parse(exit.stdout); if (j.error) err = j.error; } catch { /* stdout non JSON */ }
      return { ok: false, peakRssKb, error: String(err).slice(0, 300) };
    }
    if ((meta.width ?? 0) * (meta.height ?? 0) > MAX_OUTPUT_PIXELS) {
      return { ok: false, peakRssKb, error: "Sortie trop grande (bombe de décompression) — refusée." };
    }
    const buf = await readFile(outPath);
    const bytes = meta.bits === 16 ? new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength) : new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    return { ok: true, width: meta.width, height: meta.height, bits: meta.bits ?? 8, data: bytes, durationMs: meta.durationMs, peakRssKb };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
