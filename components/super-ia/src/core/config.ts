import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { SuperIaConfig } from "./types.js";

export const defaultConfig: SuperIaConfig = {
  version: 1,
  policy: {
    defaultMode: "worktree",
    allowApi: false,
    monthlyApiBudgetEur: 0,
    requireHumanApprovalBeforeMerge: true,
    redactSecretsBeforeRemoteSend: true,
  },
  preferredProviders: ["ollama"],
};

export async function initializeProject(directory: string): Promise<{ path: string; created: boolean }> {
  const folder = join(directory, ".superia");
  const path = join(folder, "config.json");
  await mkdir(folder, { recursive: true });
  try {
    await readFile(path, "utf8");
    return { path, created: false };
  } catch {
    await writeFile(path, `${JSON.stringify(defaultConfig, null, 2)}\n`, "utf8");
    return { path, created: true };
  }
}

export async function loadProjectConfig(directory: string): Promise<SuperIaConfig> {
  const path = join(directory, ".superia", "config.json");
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (error) {
    // Fichier absent : configuration par défaut, c'est normal.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return defaultConfig;
    throw error;
  }
  try {
    return JSON.parse(raw) as SuperIaConfig;
  } catch {
    // Fichier corrompu : on lève au lieu d'appliquer silencieusement des défauts.
    throw new Error(`Configuration illisible (${path}) : JSON invalide.`);
  }
}
