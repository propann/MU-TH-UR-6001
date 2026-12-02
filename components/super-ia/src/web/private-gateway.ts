/**
 * NETWORK-05A — Passerelle privée Mother (reverse proxy loopback).
 *
 * Objectif : exposer Mother (127.0.0.1:3230) derrière une passerelle privée
 * compatible Tailscale Serve (`tailscale serve --bg https://<magicdns> http://127.0.0.1:<port>`)
 * et future intégration Coolify, sans aucune exposition publique directe.
 *
 * Règles :
 * - écoute strictement 127.0.0.1 (refus hors boucle locale, comme le serveur web) ;
 * - authentification Bearer obligatoire, jeton LAN réutilisé (src/web/lan-auth.ts),
 *   jamais versionné, relu à chaque requête (rotation/révocation effectives) ;
 * - routes administratives/ internes filtrées (403) avant tout proxy ;
 * - aucun proxy vers Ollama (127.0.0.1:11434 refusé comme backend) ;
 * - en-têtes Host/Origin/CSRF du backend préservés : le Host transmis est celui
 *   du backend (allowlist backend satisfaite), l'Origin du client est transmis tel quel
 *   (le correctif CSRF du serveur accepte les origines loopback autorisées) ;
 * - streaming SSE traversant : réponse pipée sans buffering.
 */
import { createServer, request as httpRequest, type Server } from "node:http";
import { isLanRequestAuthorized } from "./lan-auth.js";

export interface PrivateGatewayOptions {
  host?: string;
  port?: number;
  backendHost?: string;
  backendPort?: number;
  controlHome: string;
  blockedPrefixes?: string[];
}

export interface RunningPrivateGateway {
  host: string;
  port: number;
  close(): Promise<void>;
}

const OLLAMA_PORT = 11434;

/** Routes administratives et internes jamais servies par la passerelle. */
export const DEFAULT_BLOCKED_PREFIXES = ["/api/console", "/api/obsidian/token"];

function isLoopbackHost(host: string): boolean {
  return host === "127.0.0.1" || host === "::1";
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
  const blocked = options.blockedPrefixes ?? DEFAULT_BLOCKED_PREFIXES;
  const controlHome = options.controlHome;

  const server: Server = createServer((req, res) => {
    void (async () => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      // Authentification Bearer (jeton LAN, comparaison à temps constant).
      if (!(await isLanRequestAuthorized(req, controlHome))) {
        res.writeHead(401, { "Content-Type": "application/json; charset=utf-8", "WWW-Authenticate": "Bearer realm=\"mother-private-gateway\"" });
        res.end(JSON.stringify({ error: "Jeton Bearer requis sur la passerelle privée." }) + "\n");
        return;
      }
      const path = String(req.url ?? "/");
      // Filtrage des routes administratives / internes.
      if (blocked.some((p) => path === p || path.startsWith(p + "/") || path.startsWith(p + "?"))) {
        res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Route administrative ou interne non servie par la passerelle privée." }) + "\n");
        return;
      }
      // Proxy vers le backend Mother : Host fixé à celui du backend (allowlist OK),
      // Origin/Authorization transmis tels quels (CSRF géré côté backend).
      const headers = { ...req.headers, host: `${backendHost}:${backendPort}` };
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
