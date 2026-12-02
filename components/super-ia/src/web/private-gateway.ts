/**
 * NETWORK-05A-FIX02 — Passerelle privée Mother (finalisation technique).
 *
 * - jeton généré par randomBytes(32), jamais imprimé dans les logs (chemin seul) ;
 * - query string préservée après validation du chemin ;
 * - le jeton interne n'est JAMAIS transmis au navigateur ni au backend : Caddy local
 *   (basicauth navigateur + `header_up Authorization "Bearer …"` vers la passerelle
 *   uniquement) injecte le Bearer interne ; la passerelle le retire avant le backend ;
 * - en-têtes proxy non fiables nettoyés (x-forwarded-*, forwarded, x-real-ip) ;
 * - origines publiques exactes vérifiées avant réécriture Host/Origin (backend strict) ;
 * - chemins ambigus refusés et URL normalisée AVANT filtrage ; allowlist explicite ;
 * - Ollama (11434) refusé ; écoute 127.0.0.1 uniquement ; SSE pipé sans buffering.
 */
import { createServer, request as httpRequest, type OutgoingHttpHeaders, type Server } from "node:http";
import { chmod, lstat, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { extractBearerToken } from "./lan-auth.js";

export interface PrivateGatewayOptions {
  host?: string;
  port?: number;
  backendHost?: string;
  backendPort?: number;
  controlHome: string;
  publicOrigins?: string[];
}

export interface RunningPrivateGateway {
  host: string;
  port: number;
  close(): Promise<void>;
}

const OLLAMA_PORT = 11434;
const GATEWAY_TOKEN_FILE = "gateway-token";
const TOKEN_RE = /^[a-f0-9]{64}$/;

/** Routes distantes autorisées : liste explicite, tout le reste -> 404. */
export const REMOTE_ROUTES: ReadonlyArray<{ method: string; path: string; prefix?: boolean }> = [
  { method: "GET", path: "/healthz" },
  { method: "GET", path: "/" },
  { method: "GET", path: "/desktop" },
  { method: "GET", path: "/desktop/", prefix: true },
  { method: "GET", path: "/matrix" },
  { method: "GET", path: "/sonic/", prefix: true },
  { method: "GET", path: "/assets/", prefix: true },
  { method: "GET", path: "/api/modules" },
  { method: "GET", path: "/api/connect/status" },
  { method: "GET", path: "/api/chat/models" }, // NETWORK-06B : inventaire des modèles locaux
  { method: "POST", path: "/api/chat" }, // correspondance exacte (inclut le streaming SSE) ; /api/chat/* reste bloqué
];

/** En-têtes proxy non fiables : jamais transmis au backend. */
const UNTRUSTED_HEADERS = [
  "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "x-forwarded-port",
  "forwarded", "x-real-ip",
];

function isLoopbackHost(host: string): boolean {
  return host === "127.0.0.1" || host === "::1";
}

/** Jeton passerelle : randomBytes(32) -> 64 hex, stocké 0600 hors Git, distinct du jeton LAN. */
export function generateGatewayToken(): string {
  const bytes = randomBytes(32);
  return Array.from(bytes as unknown as ArrayLike<number>, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function loadGatewayToken(controlHome: string): Promise<string | null> {
  try {
    const info = await lstat(join(controlHome, GATEWAY_TOKEN_FILE));
    if (info.isSymbolicLink()) return null;
    const value = (await readFile(join(controlHome, GATEWAY_TOKEN_FILE), "utf8")).trim();
    return TOKEN_RE.test(value) ? value : null;
  } catch {
    return null;
  }
}

export async function saveGatewayToken(controlHome: string, token: string): Promise<void> {
  if (!TOKEN_RE.test(token)) throw new Error("Format de jeton passerelle invalide.");
  const path = join(controlHome, GATEWAY_TOKEN_FILE);
  const existing = await lstat(path).catch(() => null);
  if (existing?.isSymbolicLink()) await unlink(path);
  const tmp = join(controlHome, `.${GATEWAY_TOKEN_FILE}.tmp`);
  await writeFile(tmp, token + "\n", { encoding: "utf8", mode: 0o600 });
  await chmod(tmp, 0o600);
  await rename(tmp, path);
}

export async function loadOrCreateGatewayToken(controlHome: string): Promise<string> {
  const existing = await loadGatewayToken(controlHome);
  if (existing) {
    await chmod(join(controlHome, GATEWAY_TOKEN_FILE), 0o600).catch(() => {});
    return existing;
  }
  const token = generateGatewayToken();
  await saveGatewayToken(controlHome, token);
  return token;
}

function tokenEquals(provided: string, expected: string): boolean {
  const a = Buffer.from(String(provided), "utf8");
  const b = Buffer.from(String(expected), "utf8");
  return a.byteLength === b.byteLength && timingSafeEqual(a, b);
}

/**
 * Normalise et valide l'URL AVANT filtrage : rejette les chemins ambigus
 * (segments .., slashs doubles, antislash, %2e/%2f/%5c) sur le chemin BRUT
 * (new URL() normaliserait ".." trop tôt) et conserve la query string.
 */
export function normalizeGatewayUrl(raw: string): { path: string; search: string } | null {
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  const lower = raw.toLowerCase();
  if (lower.includes("%2e") || lower.includes("%2f") || lower.includes("%5c") || raw.includes("\\")) return null;
  if (raw.includes("//") || raw.split("?")[0].split("/").includes("..") || raw.includes("\0")) return null;
  let url: URL;
  try {
    url = new URL(raw, "http://passerelle.local");
  } catch {
    return null;
  }
  return { path: url.pathname, search: url.search };
}

/** Compat : retourne uniquement le chemin normalisé (ou null si ambigu). */
export function normalizeGatewayPath(raw: string): string | null {
  const norm = normalizeGatewayUrl(raw);
  return norm ? norm.path : null;
}

function isRouteAllowed(method: string, path: string): boolean {
  return REMOTE_ROUTES.some((r) =>
    r.method === method && (r.prefix ? path.startsWith(r.path) : path === r.path),
  );
}

export async function startPrivateGateway(options: PrivateGatewayOptions): Promise<RunningPrivateGateway> {
  const host = options.host ?? "127.0.0.1";
  const backendHost = options.backendHost ?? "127.0.0.1";
  const backendPort = options.backendPort ?? 3230;
  if (!isLoopbackHost(host) || !isLoopbackHost(backendHost)) {
    throw new Error("La passerelle privée refuse toute adresse hors boucle locale.");
  }
  if (backendPort === OLLAMA_PORT) {
    throw new Error("La passerelle privée ne proxy jamais vers Ollama (127.0.0.1:11434).");
  }
  if (!Number.isInteger(backendPort) || backendPort < 1 || backendPort > 65_535) {
    throw new Error("Port backend invalide.");
  }
  const controlHome = options.controlHome;
  const backendOrigin = `http://${backendHost}:${backendPort}`;
  const publicOrigins = (options.publicOrigins ?? (process.env.MOTHER_GATEWAY_PUBLIC_ORIGINS ?? "").split(","))
    .map((o) => o.trim().toLowerCase()).filter(Boolean);

  const server: Server = createServer((req, res) => {
    void (async () => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      // 1) Authentification : jeton passerelle (injecté par Caddy), relu à chaque requête.
      const expected = await loadGatewayToken(controlHome);
      const provided = extractBearerToken(req);
      if (!expected || !provided || !tokenEquals(provided, expected)) {
        res.writeHead(401, { "Content-Type": "application/json; charset=utf-8", "WWW-Authenticate": "Bearer realm=\"mother-private-gateway\"" });
        res.end(JSON.stringify({ error: "Jeton Bearer requis sur la passerelle privée." }) + "\n");
        return;
      }
      // 2) Validation du chemin AVANT filtrage (chemin brut), query string préservée.
      const norm = normalizeGatewayUrl(String(req.url ?? "/"));
      if (norm === null) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Chemin ambigu refusé." }) + "\n");
        return;
      }
      // 3) Liste explicite des routes distantes autorisées.
      if (!isRouteAllowed(String(req.method), norm.path)) {
        res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Route non publiée sur la passerelle privée." }) + "\n");
        return;
      }
      // 4) Origine publique exacte (correspondance stricte) pour les requêtes à effet.
      if (!["GET", "HEAD", "OPTIONS"].includes(String(req.method))) {
        const origin = String(req.headers.origin ?? "").trim().toLowerCase();
        if (!origin || !publicOrigins.includes(origin)) {
          res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: "Origine publique non autorisée." }) + "\n");
          return;
        }
      }
      // 5) Proxy : Host/Origin réécrits vers le backend (contrôle Origin strict du backend
      //    satisfait) ; en-têtes proxy non fiables nettoyés ; le jeton interne (Authorization)
      //    n'est jamais transmis au backend.
      const headers: OutgoingHttpHeaders = { ...req.headers, host: `${backendHost}:${backendPort}`, origin: backendOrigin };
      delete headers.authorization;
      for (const h of UNTRUSTED_HEADERS) delete headers[h];
      const proxy = httpRequest({ host: backendHost, port: backendPort, method: req.method, path: norm.path + norm.search, headers }, (up) => {
        res.writeHead(up.statusCode ?? 502, up.headers);
        up.pipe(res); // SSE : flux propagé tel quel, sans buffering.
      });
      proxy.on("error", () => {
        if (!res.headersSent) res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Backend Mother injoignable." }) + "\n");
      });
      req.pipe(proxy);
    })().catch(() => {
      if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Erreur interne de la passerelle privée." }) + "\n");
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port ?? 0, host, () => resolve());
  });
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : (options.port ?? 0);
  return {
    host,
    port,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** Point d'entrée exécutable : `npm run gateway`. Le jeton n'est JAMAIS imprimé. */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const controlHome = process.env.MOTHER_CONTROL_HOME ?? join(homedir(), ".superia");
  await loadOrCreateGatewayToken(controlHome);
  const backendPort = Number(process.env.MOTHER_GATEWAY_BACKEND_PORT ?? 3230);
  const gateway = await startPrivateGateway({
    host: "127.0.0.1",
    port: Number(process.env.MOTHER_GATEWAY_PORT ?? 3240),
    backendPort,
    controlHome,
  });
  console.log(`Passerelle privée Mother: http://${gateway.host}:${gateway.port} -> 127.0.0.1:${backendPort}`);
  console.log(`Jeton passerelle stocké (jamais affiché) : ${join(controlHome, GATEWAY_TOKEN_FILE)}`);
}
