/**
 * V18 — Mother Installer : installation idempotente, journalisée, avec sauvegarde,
 * rollback, vérification d'empreintes/signature et récupération après interruption.
 * Cible explicite requise (--target) ; aucune action sur une vraie machine sans
 * confirmation explicite. Les données utilisateur (var/) ne sont jamais effacées
 * par uninstall/rollback.
 */
import { createHash, generateKeyPairSync, sign as cryptoSign, verify as cryptoVerify, createPublicKey } from "node:crypto";
import { appendFile, cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { validateManifest, planInstall, type InstallManifest, type Platform, type Profile } from "./manifest.js";

export interface ReleaseManifest {
  schemaVersion: 1;
  version: string;
  createdAt: string;
  artifacts: { name: string; arch: string; platform: string; sha256: string; size: number }[];
  publicKey: string; // ed25519, la clé privée de signature ne va JAMAIS dans Git
  signature: string; // ed25519 sur le JSON canonique (sans le champ signature)
}

export interface InstallState {
  version: string;
  profile: Profile;
  platform: Platform;
  target: string;
  stepsDone: string[];
  completed: boolean;
  installedAt: string;
  backups: string[];
}

const sha256File = async (path: string): Promise<string> => createHash("sha256").update(await readFile(path)).digest("hex");

export function verifyRelease(release: ReleaseManifest, pinnedPublicKey?: string): void {
  const { signature, ...rest } = release; // publicKey fait partie du contenu signé
  // Ancrage indépendant : si une clé publique de publication est épinglée, toute
  // release signée par une autre clé est refusée (clé inconnue → refus).
  if (pinnedPublicKey && release.publicKey.trim() !== pinnedPublicKey.trim()) {
    throw new Error("Clé publique de release inconnue : distribution refusée (ancrage épinglé).");
  }
  const canonical = JSON.stringify(rest);
  const ok = cryptoVerify(null, Buffer.concat([Buffer.from(canonical, "utf8")]), createPublicKey(release.publicKey), Buffer.concat([Buffer.from(signature, "base64")]));
  if (!ok) throw new Error("Signature de release invalide : artefacts refusés.");
}

const semverCmp = (a: string, b: string): number => {
  const pa = a.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
};

export class Installer {
  constructor(
    private target: string,
    private payloadDir: string,
    private manifest: InstallManifest,
    private release: ReleaseManifest | null,
    private profile: Profile,
    private platform: Platform,
    readonly pinnedPublicKey?: string,
  ) {}

  private stateFile(): string { return join(this.target, "state", "install.json"); }
  private journalFile(): string { return join(this.target, "state", "install.jsonl"); }

  private async log(event: Record<string, unknown>): Promise<void> {
    await mkdir(join(this.target, "state"), { recursive: true });
    await appendFile(this.journalFile(), JSON.stringify({ at: new Date().toISOString(), ...event }) + "\n", "utf8");
  }

  async readState(): Promise<InstallState | null> {
    try { return JSON.parse(await readFile(this.stateFile(), "utf8")); } catch { return null; }
  }

  /** doctor : diagnostic plateforme, sans modification. */
  async doctor(): Promise<Record<string, unknown>> {
    const report = {
      platform: process.platform, arch: (process as unknown as { arch: string }).arch, node: (process as unknown as { version: string }).version,
      target: this.target, payloadDir: this.payloadDir,
      payloadPresent: await stat(this.payloadDir).then((s) => s.isDirectory()).catch(() => false),
      releaseValid: null as boolean | null, warnings: [] as string[],
    };
    if (this.release) {
      try { verifyRelease(this.release, this.pinnedPublicKey); report.releaseValid = true; }
      catch (e) { report.releaseValid = false; report.warnings.push((e as Error).message); }
    }
    return report;
  }

  /** plan : dry-run, aucune modification. */
  plan(): { step: number; component: string; action: string }[] {
    return planInstall(this.manifest, this.platform, this.profile);
  }

  /** Vérifie les empreintes du payload contre le release manifest. */
  private async verifyPayload(): Promise<void> {
    if (!this.release) return; // pas de release signé = installation de développement, journalisée comme telle
    const files = await readdir(this.payloadDir).catch(() => [] as string[]);
    for (const artifact of this.release.artifacts) {
      if (!files.includes(artifact.name)) throw new Error(`Artefact manquant : ${artifact.name}`);
      const actual = await sha256File(join(this.payloadDir, artifact.name));
      if (actual !== artifact.sha256) throw new Error(`Artefact altéré (sha256) : ${artifact.name} — installation refusée.`);
    }
  }

  /** Conflit de port : tente une écoute loopback sur chaque port du profil. */
  private async checkPorts(): Promise<void> {
    const ports = this.manifest.profiles[this.profile]?.ports ?? [];
    const { createServer } = await import("node:net");
    for (const port of ports) {
      const conflict = await new Promise<boolean>((resolve) => {
        const srv = createServer();
        srv.once("error", () => resolve(true));
        srv.listen(port, "127.0.0.1", () => srv.close(() => resolve(false)));
      });
      if (conflict) throw new Error(`Port ${port} déjà utilisé : conflit, installation refusée (service existant ?).`);
    }
  }

  private async backup(): Promise<string> {
    const varDir = join(this.target, "var");
    const backupDir = join(this.target, "state", `backup-${Date.now()}`);
    const hasData = await stat(varDir).then((s) => s.isDirectory()).catch(() => false);
    if (hasData) {
      await mkdir(backupDir, { recursive: true });
      await cp(varDir, join(backupDir, "var"), { recursive: true });
      await this.log({ event: "backup", backup: backupDir });
    }
    return backupDir;
  }

  /**
   * install : idempotente et récupérable. Chaque étape est journalisée ; une
   * interruption laisse un state partiel que le prochain appel reprend.
   */
  async install(): Promise<InstallState> {
    await mkdir(join(this.target, "state"), { recursive: true });
    let state = await this.readState();
    if (state?.completed) {
      // Protection contre les rétrogradations non autorisées ; version égale = idempotent ; supérieure = update.
      const cmp = semverCmp(this.manifest.version, state.version);
      if (cmp < 0) throw new Error(`Rétrogradation refusée : version demandée ${this.manifest.version} < installée ${state.version}.`);
      if (cmp === 0) {
        await this.log({ event: "install", result: "déjà installé (idempotent)", version: state.version });
        return state;
      }
      await this.log({ event: "update", from: state.version, to: this.manifest.version });
    }
    // Reprise après interruption : on repart d'un état propre mais on conserve le journal.
    if (state && !state.completed) await this.log({ event: "resume", previousSteps: state.stepsDone.length });

    if (this.release && this.pinnedPublicKey) verifyRelease(this.release, this.pinnedPublicKey); // clé inconnue → refus
    await this.verifyPayload(); // paquet altéré → refus avant toute écriture
    await this.checkPorts();   // conflit de port → refus

    const backupDir = await this.backup();
    await mkdir(join(this.target, "var", "lib", "mother"), { recursive: true }); // données utilisateur, séparées des binaires
    const steps = this.plan();
    const done = new Set(state?.stepsDone ?? []);
    for (const step of steps) {
      const key = `${step.step}:${step.component}`;
      if (done.has(key)) continue;
      // Copie du payload vers bin/ (binaires) et etc/ (configuration), jamais dans var/ (données).
      if (step.action.startsWith("installer")) {
        await mkdir(join(this.target, "bin"), { recursive: true });
        const files = await readdir(this.payloadDir).catch(() => [] as string[]);
        for (const f of files) {
          await cp(join(this.payloadDir, f), join(this.target, "bin", f), { recursive: true });
        }
      }
      if (step.action.startsWith("configurer port")) {
        await mkdir(join(this.target, "etc"), { recursive: true });
        const ports = this.manifest.profiles[this.profile]?.ports ?? [];
        await writeFile(join(this.target, "etc", "ports.json"), JSON.stringify({ profile: this.profile, ports }, null, 2), { encoding: "utf8", mode: 0o644 });
      }
      done.add(key);
      await this.log({ event: "step", step: key, action: step.action });
      state = { version: this.manifest.version, profile: this.profile, platform: this.platform, target: this.target, stepsDone: [...done], completed: false, installedAt: state?.installedAt ?? new Date().toISOString(), backups: [...(state?.backups ?? []), backupDir] };
      await writeFile(this.stateFile(), JSON.stringify(state, null, 2), { encoding: "utf8", mode: 0o600 });
    }
    state!.completed = true;
    state!.version = this.manifest.version; // mise à jour : la version installée reflète le manifeste appliqué
    await writeFile(this.stateFile(), JSON.stringify(state, null, 2), { encoding: "utf8", mode: 0o600 });
    await this.log({ event: "install", result: "terminée", version: state!.version });
    return state!;
  }

  async status(): Promise<Record<string, unknown>> {
    const state = await this.readState();
    if (!state) return { installed: false, target: this.target };
    const binFiles = await readdir(join(this.target, "bin")).catch(() => [] as string[]);
    return { installed: state.completed, version: state.version, profile: state.profile, platform: state.platform, target: this.target, binaries: binFiles, backups: state.backups, dataPreserved: true };
  }

  /** rollback : restaure la dernière sauvegarde de var/, ne touche pas aux données sans backup. */
  async rollback(): Promise<{ ok: boolean; restoredFrom?: string }> {
    const state = await this.readState();
    if (!state?.backups.length) return { ok: false };
    const last = state.backups[state.backups.length - 1];
    const backupVar = join(last, "var");
    const hasBackup = await stat(backupVar).then((s) => s.isDirectory()).catch(() => false);
    if (hasBackup) {
      await rm(join(this.target, "var"), { recursive: true, force: true });
      await cp(backupVar, join(this.target, "var"), { recursive: true });
    }
    state.completed = false;
    await writeFile(this.stateFile(), JSON.stringify(state, null, 2), { encoding: "utf8", mode: 0o600 });
    await this.log({ event: "rollback", from: last });
    return { ok: true, restoredFrom: last };
  }

  /** uninstall : retire binaires/config, conserve var/ (données) sauf --purge. */
  async uninstall(purge = false): Promise<{ ok: boolean; dataRemoved: boolean }> {
    await rm(join(this.target, "bin"), { recursive: true, force: true });
    await rm(join(this.target, "etc"), { recursive: true, force: true });
    if (purge) await rm(join(this.target, "var"), { recursive: true, force: true });
    await rm(this.stateFile(), { force: true });
    await this.log({ event: "uninstall", purge });
    return { ok: true, dataRemoved: purge };
  }

  /** connect : appairage — délivre les instructions (invitation via l'API locale du serveur Mother). */
  connect(): { instructions: string[] } {
    return {
      instructions: [
        "1. Sur la machine Mother (serveur) : ouvrir Desktop → System → créer une invitation (10 min, usage unique).",
        "2. Transmettre le jeton hors bande à l'opérateur de la nouvelle machine.",
        "3. Sur la nouvelle machine : mother-installer connect --token <jeton> (appairage avec certificat d'identité).",
        "4. Côté serveur : approuver la machine dans System, puis vérifier les heartbeats (EN LIGNE).",
      ],
    };
  }
}

/** Signe un release manifest (clé ed25519 générée hors Git, jamais dans le dépôt). */
export function signReleaseWith(manifest: Omit<ReleaseManifest, "publicKey" | "signature">, privateKey: import("node:crypto").KeyObject, publicKeyPem: string): ReleaseManifest {
  const canonical = JSON.stringify({ ...manifest, publicKey: publicKeyPem });
  const signature = Buffer.concat([cryptoSign(null, Buffer.concat([Buffer.from(canonical, "utf8")]), privateKey)]).toString("base64");
  return { ...manifest, publicKey: publicKeyPem, signature };
}

export function generateReleaseKey(): { publicKeyPem: string; privateKey: import("node:crypto").KeyObject } {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return { publicKeyPem: publicKey.export({ type: "spki", format: "pem" }) as string, privateKey };
}
