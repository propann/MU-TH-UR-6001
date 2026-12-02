/**
 * NETWORK-05A-FIX01 — Passerelle privée Mother (reverse proxy loopback durci).
 *
 * Corrections par rapport à NETWORK-05A :
 * - jeton propre à la passerelle (`gateway-token`, 0600, jamais le jeton LAN) ;
 * - origines publiques vérifiées par correspondance exacte (MOTHER_GATEWAY_PUBLIC_ORIGINS)
 *   avant toute réécriture ; Host/Origin transmis au backend = ceux du backend,
 *   le contrôle Origin strict de server.ts est rétabli et satisfait ;
 * - chemins ambigus refusés et URL normalisée AVANT filtrage ;
 * - liste explicite des routes distantes autorisées (tout le reste -> 404) ;
 * - Ollama (11434) refusé comme backend ; écoute 127.0.0.1 uniquement ;
 * - SSE pipé sans buffering. Point d'entrée exécutable : `npm run gateway`.
 *
 * Authentification navigateur : le jeton passerelle seul ne suffit pas côté navigateur ;
 * la couche TLS (Tailscale Serve -> Caddy, hash bcrypt MOTHER_GATEWAY_BASIC_HASH,
 * voir docs/mother-cloud/COOLIFY-DEPLOYMENT.md) fait office d'authentification primaire.
 */
import { createServer, request as httpRequest, type Server } from "node:http";
import { chmod, lstat, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID, timingSafeEqual } from "node:crypto";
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
  { method: "POST", path: "/api/chat", prefix: true }, // inclut le streaming SSE
];

function isLoopbackHost(host: string): boolean {
  return host === "127.0.0.1" || host === "::1";
}

/** Jeton passerelle distinct du jeton LAN : 256 bits, 64 hex, stocké 0600 hors Git. */
export function generateGatewayToken(): string {
  return (randomUUID() + randomUUID()).replaceAll("-", "");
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
 * Normalise et valide le chemin AVANT filtrage.
 * Retourne null si le chemin est ambigu (segments .., slashs doubles, antislash,
 * encodages %2e/%2f/%5c) — ces requêtes sont refusées, jamais décodées puis servies.
 */
export function normalizeGatewayPath(raw: string): string | null {
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  const lower = raw.toLowerCase();
  if (lower.includes("%2e") || lower.includes("%2f") || lower.includes("%5c") || raw.includes("\\")) return null;
  // Vérifier le chemin BRUT avant parsing : new URL() normaliserait ".." trop tôt.
  if (raw.includes("//") || raw.split("/").includes("..") || raw.includes("\0")) return null;
  let url: URL;
  try {
    url = new URL(raw, "http://passerelle.local");
  } catch {
    return null;
  }
  return url.pathname;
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
      // 1) Authentification : jeton passerelle (distinct du jeton LAN), relu à chaque requête.
      const expected = await loadGatewayToken(controlHome);
      const provided = extractBearerToken(req);
      if (!expected || !provided || !tokenEquals(provided, expected)) {
        res.writeHead(401, { "Content-Type": "application/json; charset=utf-8", "WWW-Authenticate": "Bearer realm=\"mother-private-gateway\"" });
        res.end(JSON.stringify({ error: "Jeton Bearer requis sur la passerelle privée." }) + "\n");
        return;
      }
      // 2) Normalisation et rejet des chemins ambigus AVANT filtrage.
      const path = normalizeGatewayPath(String(req.url ?? "/"));
      if (path === null) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Chemin ambigu refusé." }) + "\n");
        return;
      }
      // 3) Liste explicite des routes distantes autorisées.
      if (!isRouteAllowed(String(req.method), path)) {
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
      // 5) Proxy : Host et Origin réécrits vers le backend (contrôle Origin strict du backend satisfait).
      const headers = { ...req.headers, host: `${backendHost}:${backendPort}`, origin: backendOrigin };
      const proxy = httpRequest({ host: backendHost, port: backendPort, method: req.method, path, headers }, (up) => {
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

/** Point d'entrée exécutable : `npm run gateway` (ou node dist/web/private-gateway.js). */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const controlHome = process.env.MOTHER_CONTROL_HOME ?? join(homedir(), ".superia");
  const token = await loadOrCreateGatewayToken(controlHome);
  const gateway = await startPrivateGateway({
    host: "127.0.0.1",
    port: Number(process.env.MOTHER_GATEWAY_PORT ?? 3240),
    backendPort: Number(process.env.MOTHER_GATEWAY_BACKEND_PORT ?? 3230),
    controlHome,
  });
  console.log(`Passerelle privée Mother: http://${gateway.host}:${gateway.port} -> 127.0.0.1:${process.env.MOTHER_GATEWAY_BACKEND_PORT ?? 3230}`);
  console.log(`Jeton passerelle (${GATEWAY_TOKEN_FILE}, ${controlHome}) : ${token}`);
}
