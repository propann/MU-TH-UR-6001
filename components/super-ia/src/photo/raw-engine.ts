/**
 * Moteur RAW V15B — LibRaw via WASM (libraw-wasm, ISC), exécuté dans un
 * worker isolé. Aucun binaire natif, aucune compilation utilisateur :
 * le paquet npm embarque libraw.wasm précompilé (Linux/macOS/Windows, x64/arm64).
 *
 * Sous Node, un shim Worker (worker_threads) est installé AVANT l'import de
 * libraw-wasm ; dans le navigateur, le Worker natif est utilisé tel quel.
 *
 * Le décodage réel produit les pixels du capteur (16 bits via rawImageData)
 * ou le développement complet (imageData, 8 ou 16 bits). On ne simule jamais
 * un RAW par son aperçu JPEG embarqué : si le décodage échoue, le job échoue.
 */
import { Worker as NodeWorker } from "node:worker_threads";
import { pathToFileURL, fileURLToPath } from "node:url";

const fileURLToPathSafe = (u: string): string => { try { return fileURLToPath(u); } catch { return u; } };

export interface RawSettings {
  expShift?: number;      // exposition, échelle linéaire (2^EV)
  expCorrec?: boolean;
  expPreser?: number;     // préservation des hautes lumières 0..1
  highlight?: number;     // mode de reconstruction des HL 0..9
  userMul?: [number, number, number, number]; // balance des blancs manuelle
  useCameraWb?: boolean;
  useAutoWb?: boolean;
  userBlack?: number;
  userSat?: number;
  threshold?: number;     // débruitage wavelet
  outputBps?: 8 | 16;
  outputColor?: number;   // 0=raw, 1=sRGB, 2=Adobe RGB…
  cropbox?: [number, number, number, number];
  halfSize?: boolean;
  userQual?: number;
  noAutoBright?: boolean;
}

export interface RawMetadata {
  camera_make?: string;
  camera_model?: string;
  iso_speed?: number;
  shutter?: number;
  aperture?: number;
  focal_len?: number;
  width?: number;
  height?: number;
  raw_width?: number;
  raw_height?: number;
  [k: string]: unknown;
}

export interface RawImage {
  width: number;
  height: number;
  channels: 3 | 4;
  data: Uint8Array | Uint16Array;
  bits: 8 | 16;
}

type LibRawLike = {
  open(bytes: Uint8Array, settings: Record<string, unknown>): Promise<unknown>;
  metadata(full?: boolean): Promise<RawMetadata>;
  imageData(): Promise<{ width: number; height: number; data: Uint8Array | Uint16Array }>;
  rawImageData(): Promise<{ width: number; height: number; raw_width: number; raw_height: number; data: Uint16Array }>;
  thumbnailData(): Promise<{ data?: Uint8Array; format?: string }>;
  dispose(): void;
};

let workerShimInstalled = false;

let workerUrl = "";

/** Installe le shim Worker Node (worker_threads + polyfills file://) si absent. */
export function installWorkerShim(): void {
  if (workerShimInstalled || typeof (globalThis as Record<string, unknown>).Worker === "function") { workerShimInstalled = true; return; }
  if (!workerUrl) {
    try { workerUrl = import.meta.resolve("libraw-wasm/dist/worker.js"); } catch { workerUrl = ""; }
  }
  const g = globalThis as Record<string, unknown>;
  g.Worker = class {
    private w: NodeWorker;
    onmessage: ((ev: { data: unknown }) => void) | null = null;
    onerror: ((ev: unknown) => void) | null = null;
    constructor(_url: unknown) {
      // Le worker emscripten a besoin de self/postMessage/fetch(file://) : préambule injecté.
      const preamble = `(async()=>{
        const { parentPort } = await import('node:worker_threads');
        const fs = await import('node:fs');
        // Windows : emscripten tente de lire /proc/self/status (Linux uniquement).
        // On intercepte les lectures /proc/* et on renvoie un buffer vide (comportement
        // de repli natif d'emscripten quand le fichier est absent).
        const _rfs = fs.readFileSync;
        fs.readFileSync = (p, ...a) => String(p).startsWith('/proc/') ? Buffer.from('') : _rfs(p, ...a);
        const { fileURLToPath } = await import('node:url');
        globalThis.WorkerGlobalScope = {}; globalThis.self = globalThis; globalThis.name = '';
        globalThis.postMessage = (m,t) => parentPort.postMessage(m,t);
        parentPort.on('message', (data) => self.onmessage && self.onmessage({ data }));
        const OF = globalThis.fetch;
        globalThis.fetch = async (url, opts) => { try { const p = fileURLToPath(String(url)); const b = fs.readFileSync(p); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; } catch (e) { return OF(url, opts); } };
        globalThis.XMLHttpRequest = class { open(m, u) { this.u = u; } send() { try { const b = fs.readFileSync(fileURLToPath(this.u)); this.response = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); this.responseType = 'arraybuffer'; } catch (e) { this.status = 404; } } };
        await import(${JSON.stringify(workerUrl ? pathToFileURL(fileURLToPathSafe(workerUrl)).href : workerUrl)});
      })();`;
      this.w = new NodeWorker(preamble, { eval: true });
      this.w.on("message", (data) => this.onmessage && this.onmessage({ data }));
      this.w.on("error", (e) => this.onerror && this.onerror(e));
    }
    postMessage(m: unknown, t?: unknown) { this.w.postMessage(m, t as never); }
    terminate() { return this.w.terminate(); }
  };
  workerShimInstalled = true;
}

let librawModule: { default: new () => LibRawLike } | undefined;
let librawTried = false;

export async function loadLibRaw(): Promise<(new () => LibRawLike) | undefined> {
  if (librawTried) return librawModule?.default;
  librawTried = true;
  try {
    installWorkerShim();
    // import via variable pour isoler les types du paquet (shims maison conservés)
    const specifier = "libraw-wasm";
    const mod = (await import(specifier)) as { default: new () => LibRawLike };
    librawModule = mod;
  } catch {
    librawModule = undefined;
  }
  return librawModule?.default;
}

export const rawEngineAvailable = async (): Promise<boolean> => (await loadLibRaw()) !== undefined;

/** Borne anti "bombe de décompression" : capteur max 100 MP. */
export const MAX_RAW_MEGAPIXELS = 100;

export class RawEngine {
  private raw: LibRawLike | undefined;
  private constructor() {}

  static async open(bytes: Uint8Array, settings: RawSettings = {}): Promise<RawEngine> {
    const LibRaw = await loadLibRaw();
    if (!LibRaw) throw new Error("Moteur RAW indisponible (libraw-wasm non installé) — décodage non simulé.");
    if (bytes.length > 300 * 1024 * 1024) throw new Error("Fichier RAW trop volumineux (max 300 Mo).");
    const engine = new RawEngine();
    const raw = new LibRaw();
    const params: Record<string, unknown> = {
      bright: 1.0,
      use_camera_wb: settings.useCameraWb ?? true,
      use_auto_wb: settings.useAutoWb ?? false,
      output_bps: settings.outputBps ?? 8,
      output_color: settings.outputColor ?? 1, // sRGB
      exp_shift: settings.expShift,
      exp_correc: settings.expCorrec ?? (settings.expShift !== undefined),
      exp_preser: settings.expPreser,
      highlight: settings.highlight,
      user_mul: settings.userMul,
      user_black: settings.userBlack,
      user_sat: settings.userSat,
      threshold: settings.threshold,
      cropbox: settings.cropbox,
      half_size: settings.halfSize,
      user_qual: settings.userQual ?? 3,
      no_auto_bright: settings.noAutoBright ?? false,
    };
    await raw.open(bytes, params);
    engine.raw = raw;
    return engine;
  }

  async metadata(): Promise<RawMetadata> {
    if (!this.raw) throw new Error("Moteur non ouvert.");
    const m = await this.raw.metadata(true);
    const mp = ((m.raw_width ?? 0) * (m.raw_height ?? 0)) / 1e6;
    if (mp > MAX_RAW_MEGAPIXELS) throw new Error(`Capteur trop grand (${mp.toFixed(0)} MP > ${MAX_RAW_MEGAPIXELS} MP) — refusé.`);
    return m;
  }

  /** Développement complet : pixels RGB post-dématriçage, 8 ou 16 bits. */
  async develop(bits: 8 | 16 = 8): Promise<RawImage> {
    if (!this.raw) throw new Error("Moteur non ouvert.");
    const img = await this.raw.imageData();
    return { width: img.width, height: img.height, channels: (img.data.length / (img.width * img.height)) as 3 | 4, data: img.data, bits };
  }

  /** Mosaïque capteur 16 bits (non dématricée) — précision maximale. */
  async rawSensor(): Promise<{ width: number; height: number; rawWidth: number; rawHeight: number; data: Uint16Array }> {
    if (!this.raw) throw new Error("Moteur non ouvert.");
    const r = await this.raw.rawImageData();
    return { width: r.width, height: r.height, rawWidth: r.raw_width, rawHeight: r.raw_height, data: r.data };
  }

  /** Aperçu intégré au fichier (vignette constructeur) — jamais utilisé comme "décodage". */
  async embeddedThumbnail(): Promise<Uint8Array | undefined> {
    if (!this.raw) throw new Error("Moteur non ouvert.");
    try { const t = await this.raw.thumbnailData(); return t.data ? new Uint8Array(t.data) : undefined; } catch { return undefined; }
  }

  dispose(): void { try { this.raw?.dispose(); } catch { /* noop */ } this.raw = undefined; }
}
