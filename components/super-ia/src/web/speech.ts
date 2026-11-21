import { spawn } from "node:child_process";
import { access, stat, readdir } from "node:fs/promises";
import { Buffer as NodeBuffer } from "node:buffer";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";

export type SpeechResult = { audio: string; mimeType: string; engine: string };
export interface SpeechEngine {
  status(): Promise<{ available: boolean; engine: string; voice: string; message: string; voices?: {id: string; label: string}[] }>;
  synthesize(text: unknown, rate?: unknown, voice?: unknown): Promise<SpeechResult>;
}
export function speechText(input: unknown): string {
  if (typeof input !== "string" || !input.trim() || input.length > 4000) throw new Error("Texte vocal attendu : 1 à 4 000 caractères.");
  const text = input.replace(/```[\s\S]*?```/g, " [bloc de code omis] ").replace(/https?:\/\/\S+/g, "").replace(/[#*_`]/g, "").trim().slice(0, 2000);
  if (!text) throw new Error("Aucun texte à lire.");
  return text;
}
export class PiperSpeech implements SpeechEngine {
  private busy = false;
  private python: string;
  private model: string;
  private worker: string;
  constructor(home: string, overrides: { python?: string; model?: string; worker?: string; timeoutMs?: number } = {}) {
    this.python = overrides.python ?? join(home, "tts", "venv", "bin", "python");
    this.model = overrides.model ?? join(home, "tts", "models", "fr_FR-siwis-medium.onnx");
    this.worker = overrides.worker ?? fileURLToPath(new URL("../../scripts/piper-worker.py", import.meta.url));
    this.timeoutMs = overrides.timeoutMs ?? 60_000;
  }
  private timeoutMs: number;
  private async installedVoices() {
    const directory = dirname(this.model);
    const names = await readdir(directory).catch(() => [] as string[]);
    const voices: {id: string; label: string}[] = [];
    for (const name of names.sort()) {
      if (!/^[a-zA-Z0-9_-]{1,100}\.onnx$/.test(name)) continue;
      try {
        await access(join(directory, name + ".json"));
        if (!(await stat(join(directory, name))).isFile() || !(await stat(join(directory, name))).size) continue;
        const id = name.slice(0, -5); voices.push({id, label: id});
      } catch { /* Modèle incomplet : ne pas le proposer. */ }
    }
    return voices;
  }
  async status() {
    const voices = await this.installedVoices();
    const voice = basename(this.model, ".onnx");
    try {
      await Promise.all([access(this.python), access(this.worker)]);
      if (!voices.length) throw new Error("Modèle absent");
      return { available: true, engine: "piper", voice: voices.some(item => item.id === voice) ? voice : voices[0].id, voices, message: "Voix du serveur prêtes." };
    } catch {
      return { available: false, engine: "piper", voice, voices, message: "Piper à installer sur le serveur avec scripts/installer-voix-piper.sh." };
    }
  }
  async synthesize(input: unknown, requestedRate: unknown = 0.9, requestedVoice?: unknown): Promise<SpeechResult> {
    const text = speechText(input);
    const rate = Number(requestedRate);
    if (!Number.isFinite(rate) || rate < 0.75 || rate > 1.25) throw new Error("Débit vocal attendu entre 0,75 et 1,25.");
    if (this.busy) throw new Error("Une synthèse est déjà en cours. Réessaie après sa fin.");
    this.busy = true;
    try {
      const status = await this.status();
      if (!status.available) throw new Error("Piper n’est pas encore installé sur le serveur.");
      const voice = requestedVoice === undefined || requestedVoice === "" ? status.voice : requestedVoice;
      if (typeof voice !== "string" || !status.voices.some(item => item.id === voice)) throw new Error("Voix absente de l’inventaire installé.");
      const model = join(dirname(this.model), voice + ".onnx");
      const audio = await new Promise<any>((resolve, reject) => {
        const child = spawn(this.python, [this.worker, model], { stdio: ["pipe", "pipe", "pipe"], shell: false, env: { ...process.env, OMP_NUM_THREADS: "4" } });
        const chunks: any[] = [];
        let bytes = 0, failure = "";
        const timer = setTimeout(() => { failure = "Délai de synthèse dépassé."; child.kill("SIGKILL"); }, this.timeoutMs);
        child.stdout.on("data", (chunk: any) => {
          bytes += chunk.length;
          if (bytes > 8 * 1024 * 1024) { failure = "Audio trop volumineux."; child.kill("SIGKILL"); }
          else chunks.push(chunk);
        });
        // Ne pas journaliser les erreurs du moteur, qui peuvent reprendre du texte privé.
        child.stderr.on("data", () => {});
        child.stdin.on("error", () => {});
        child.once("error", () => { clearTimeout(timer); reject(new Error("Impossible de lancer le moteur vocal local.")); });
        child.once("close", (code: number | null) => {
          clearTimeout(timer);
          if (failure || code !== 0) { reject(new Error(failure || "Le moteur vocal local a échoué.")); return; }
          const result = NodeBuffer.concat(chunks);
          if (result.length < 44 || result.toString("ascii", 0, 4) !== "RIFF" || result.toString("ascii", 8, 12) !== "WAVE") { reject(new Error("Audio WAV invalide.")); return; }
          resolve(result);
        });
        child.stdin.end(JSON.stringify({ text, rate }));
      });
      return { audio: audio.toString("base64"), mimeType: "audio/wav", engine: "piper" };
    } finally { this.busy = false; }
  }
}
