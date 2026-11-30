import { startWebServer } from "./server.js";
import { syncRepositoryToGlobalControl } from "../control/repository-sync.js";
import { loadLanToken, loadOrCreateLanToken, revokeLanToken, rotateLanToken } from "./lan-auth.js";
import { resolveSuperIaHome } from "../control/home.js";

function flagValue(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function positionals(args: string[]): string[] {
  const result: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value.startsWith("--")) {
      if (!["--json"].includes(value)) index += 1;
      continue;
    }
    result.push(value);
  }
  return result;
}

function portOption(args: string[]): number {
  const raw = flagValue(args, "--port") ?? process.env.PORT;
  if (raw === undefined) return 3210;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 65_535) {
    throw new Error("--port doit être un entier compris entre 1 et 65535.");
  }
  return value;
}

export async function handleWebCommand(command: string, args: string[], asJson: boolean): Promise<boolean> {
  if (command !== "web") return false;
  const [action = "serve"] = positionals(args);

  // Gestion du jeton Bearer de l'entrée LAN (hors serveur) : show | rotate | revoke.
  if (action === "token") {
    const sub = positionals(args)[1] ?? "show";
    const home = resolveSuperIaHome();
    if (sub === "show") {
      const token = await loadOrCreateLanToken(home);
      console.log(asJson ? JSON.stringify({ token }) : token);
    } else if (sub === "rotate") {
      const token = await rotateLanToken(home);
      console.log(asJson ? JSON.stringify({ token, rotated: true }) : token);
    } else if (sub === "revoke") {
      await revokeLanToken(home);
      console.log(asJson ? JSON.stringify({ revoked: true }) : "Jeton LAN révoqué : l’entrée 8765 refusera toute requête jusqu’à régénération.");
    } else {
      throw new Error("Usage : superia web token [show|rotate|revoke]");
    }
    return true;
  }

  if (action !== "serve") {
    throw new Error("Usage : superia web [serve] [--port 3210] [--host 127.0.0.1] [--obsidian-port 8765]");
  }

  // Écoute strictement locale : toute adresse hors boucle locale est refusée par startWebServer.
  const host = flagValue(args, "--host") ?? process.env.HOST ?? "127.0.0.1";

  // Pre-sync current project into control plane if accessible
  await syncRepositoryToGlobalControl(process.cwd()).catch(() => {});

  const running = await startWebServer({
    port: portOption(args),
    host,
    obsidianPort: flagValue(args, "--obsidian-port") === undefined ? undefined : Number(flagValue(args, "--obsidian-port")),
  });
  const url = `http://${running.host.includes(":") ? `[${running.host}]` : running.host}:${running.port}`;
  if (asJson) console.log(JSON.stringify({ url, host: running.host, port: running.port, obsidianPort: running.obsidianPort, localOnly: true }, null, 2));
  else {
    console.log("SUPER IA — WEB LOCAL\n");
    console.log(`Adresse  ${url}`);
    if (running.obsidianPort) console.log(`Obsidian : port LAN ${running.obsidianPort}, préfixe /ia/`);
    console.log(`Écoute sur ${running.host}:${running.port}. Ctrl+C pour arrêter.`);
  }

  const stop = () => {
    void running.close().finally(() => {
      process.exitCode = 0;
    });
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  return true;
}
