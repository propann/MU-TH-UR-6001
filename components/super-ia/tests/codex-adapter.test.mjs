import test from "node:test";
import assert from "node:assert/strict";
import { access, chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { scanRepository } from "../dist/core/repository-scanner.js";
import { createTask } from "../dist/core/task-store.js";
import { executeCodexTask } from "../dist/agents/executor.js";

import { runAgentSecurityPreflight } from "../dist/agents/security-preflight.js";
import { prepareAgentSandbox } from "../dist/agents/sandbox-preflight.js";
const execFileAsync = promisify(execFile);

async function git(cwd, ...args) {
  await execFileAsync("git", args, { cwd });
}

async function writeFakeGitleaks(path, findings = [], exitCode = 0) {
  await writeFile(path, `#!/bin/sh
report=""
while [ "$#" -gt 0 ]; do
  if [ "$1" = "--report-path" ]; then
    shift
    report="$1"
  fi
  shift
done
printf '%s\n' '${JSON.stringify(findings)}' > "$report"
exit ${exitCode}
`);
  await chmod(path, 0o755);
}

async function writeFakeBubblewrap(path, argumentsPath) {
  await writeFile(path, `#!/bin/sh
printf '%s\n' "$@" > ${JSON.stringify(argumentsPath)}
while [ "$#" -gt 0 ]; do
  if [ "$1" = "--" ]; then
    shift
    exec "$@"
  fi
  shift
done
exit 97
`);
  await chmod(path, 0o755);
}

test("Codex real execution is refused; preview and independent preflights remain available", async () => {
  const parent = await mkdtemp(join(tmpdir(), "superia-codex-"));
  const root = join(parent, "repo");
  const home = join(parent, "home");
  const bin = join(parent, "bin");
  const marker = join(parent, "codex-launches.txt");
  const bwrapArguments = join(parent, "bwrap-args.txt");
  const oldPath = process.env.PATH;
  const oldHome = process.env.SUPERIA_HOME;
  await git(parent, "init", "-b", "main", root);
  await mkdir(bin, { recursive: true });
  await writeFile(join(root, ".gitignore"), ".superia/\n");
  await writeFile(join(root, "README.md"), "# Fake Codex project\n");
  await writeFile(join(root, "package.json"), JSON.stringify({ scripts: { test: "node --test" } }));
  await git(root, "config", "user.email", "test@example.invalid");
  await git(root, "config", "user.name", "Super IA Test");
  await git(root, "add", ".");
  await git(root, "commit", "-m", "init");

  const fakeCodex = join(bin, "codex");
  await writeFile(fakeCodex, `#!/bin/sh
printf 'launch\n' >> ${JSON.stringify(marker)}
output=""
while [ "$#" -gt 0 ]; do
  if [ "$1" = "--output-last-message" ]; then
    shift
    output="$1"
  fi
  shift
done
cat >/dev/null
printf '%s\n' '{"type":"thread.started","thread_id":"fake-thread"}'
printf '%s\n' '# Fake Codex completed' > "$output"
`);
  await chmod(fakeCodex, 0o755);
  const fakeGitleaks = join(bin, "gitleaks");
  await writeFakeGitleaks(fakeGitleaks);
  await writeFakeBubblewrap(join(bin, "bwrap"), bwrapArguments);

  try {
    process.env.PATH = `${bin}${delimiter}${oldPath ?? ""}`;
    process.env.SUPERIA_HOME = home;
    const scan = await scanRepository(root);
    const task = await createTask(scan, "Analyser le dépôt sans modifier les fichiers");

    await assert.rejects(() => executeCodexTask(root, task.id, { mode: "plan", timeoutMs: 10_000 }), /Politique IA locale : exécution distante interdite/);
    await assert.rejects(access(marker), {code:"ENOENT"});
    const preview = await executeCodexTask(root, task.id, { mode: "plan", dryRun: true });
    assert.equal(preview.securityPreflight.status, "not-run-dry-run");
    assert.equal(preview.sandboxPreflight.status, "not-run-dry-run");
    assert.ok(preview.args.includes("read-only"));
    assert.ok(!preview.args.includes("--dangerously-bypass-approvals-and-sandbox"));
    const inputs = {cwd:root, projectId:"test-project", taskId:task.id, provider:"codex-cli"};
    const clean = await runAgentSecurityPreflight(inputs);
    assert.equal(clean.status, "passed");
    assert.equal(clean.findings, 0);
    const sandbox = await prepareAgentSandbox({...inputs, mode:"plan", workspaceRoot:root});
    assert.equal(sandbox.preflight.status, "active");
    assert.equal(sandbox.preflight.workspaceAccess, "read-only");
    assert.equal(sandbox.sandbox.engine, "bubblewrap");
    await writeFakeGitleaks(fakeGitleaks, [{ RuleID: "test-secret", File: "README.md" }], 1);
    await assert.rejects(() => runAgentSecurityPreflight(inputs), /Préflight de sécurité refusé/);
    await assert.rejects(access(marker), {code:"ENOENT"});
    await assert.rejects(() => executeCodexTask(root, task.id, { mode:"build", dryRun:true }), /worktree/);
  } finally {
    process.env.PATH = oldPath;
    if (oldHome === undefined) delete process.env.SUPERIA_HOME;
    else process.env.SUPERIA_HOME = oldHome;
    await rm(parent, { recursive: true, force: true });
  }
});
