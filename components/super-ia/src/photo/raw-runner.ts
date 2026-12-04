/**
 * Runner RAW isolé (V15B LOT 7) — point d'entrée d'un processus fils dédié.
 * Le décodage de fichiers non fiables a lieu ICI, jamais dans le processus serveur :
 *   node dist/photo/raw-runner.js <job.json> <input.raw> <output.raw16> <output.meta.json>
 * Le parent peut tuer le fils (timeout/annulation) et lire son RSS réel (/proc).
 * Aucune exécution arbitraire : le job ne contient que chemin + réglages validés.
 */
import { readFile, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { RawEngine, type RawSettings } from "./raw-engine.js";

async function main(): Promise<void> {
  const [, , jobPath, inputPath, outPath, metaPath] = process.argv;
  if (!jobPath || !inputPath || !outPath || !metaPath) throw new Error("usage: raw-runner <job.json> <in> <out> <meta>");
  const job = JSON.parse(await readFile(jobPath, "utf8")) as { settings?: RawSettings; bits?: 8 | 16; maxPixels?: number };
  const bytes = new Uint8Array(await readFile(inputPath));
  // RSS réel via /proc sous Linux ; repli process.memoryUsage() sous Windows/macOS.
  const rss = (): number => {
    try {
      if (existsSync("/proc/self/status")) {
        return Number((/VmRSS:\s+(\d+) kB/.exec(readFileSync("/proc/self/status", "utf8"))?.[1] ?? 0));
      }
    } catch { /* non-Linux */ }
    return Math.round((process as unknown as { memoryUsage(): { rss: number } }).memoryUsage().rss / 1024);
  };
  const t0 = Date.now();
  const engine = await RawEngine.open(bytes, job.settings ?? {});
  try {
    const meta = await engine.metadata();
    const img = await engine.develop(job.bits ?? 8);
    // sérialise les pixels 16 bits en binaire brut + métadonnées JSON
    const buf = Buffer.from(img.data as unknown as string);
    await writeFile(outPath, buf as unknown as string);
    await writeFile(metaPath, JSON.stringify({
      width: img.width, height: img.height, channels: img.channels, bits: job.bits ?? 8,
      camera: meta.camera_make, model: meta.camera_model, iso: meta.iso_speed,
      durationMs: Date.now() - t0, peakRssKb: rss(),
    }, null, 2));
    process.stdout.write(JSON.stringify({ ok: true, width: img.width, height: img.height, durationMs: Date.now() - t0, rssKb: rss() }));
  } finally {
    engine.dispose();
  }
}

main().catch((e) => { process.stdout.write(JSON.stringify({ ok: false, error: String(e?.message ?? e) })); (process as unknown as { exit(code?: number): void }).exit(1); });
