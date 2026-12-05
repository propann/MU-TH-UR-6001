#!/usr/bin/env node
/**
 * MES-02 LOT 5 — métadonnées de build générées À LA CONSTRUCTION (jamais déclarées à la main) :
 * version (package.json), SHA Git complet, date ISO, canal (BUILD_CHANNEL=dev|recette|production),
 * indicateur de working tree modifié. Écrit dist/build-info.json, exposé par /healthz.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const git = (args) => { try { return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim(); } catch { return null; } };
const info = {
  name: pkg.name,
  version: pkg.version,
  // En conteneur (pas de .git dans le contexte de build) : SHA passé par ARG/ENV (Coolify build arg).
  sha: process.env.MOTHER_BUILD_SHA || git(["rev-parse", "HEAD"]),
  branch: process.env.MOTHER_BUILD_BRANCH || git(["rev-parse", "--abbrev-ref", "HEAD"]),
  builtAt: new Date().toISOString(),
  channel: process.env.BUILD_CHANNEL || "development",
  dirty: process.env.MOTHER_BUILD_SHA ? false : (git(["status", "--porcelain"]) ? true : false),
};
mkdirSync(resolve(root, "dist"), { recursive: true });
writeFileSync(resolve(root, "dist/build-info.json"), JSON.stringify(info, null, 2) + "\n");
console.log(`build-info: ${info.name}@${info.version} ${info.sha?.slice(0, 12)} (${info.channel})`);
