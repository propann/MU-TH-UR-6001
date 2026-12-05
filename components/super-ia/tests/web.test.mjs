import test, {after} from "node:test";
import {memoryHttp} from "./http-memory.mjs";
const transport=memoryHttp();
const fetch=transport.request;
after(()=>transport.restore());
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openControlPlane } from "../dist/control/control-plane.js";
import { writeNotificationRecord } from "../dist/notifications/store.js";
import { engageEmergencyStop } from "../dist/safety/store.js";
import { normalizeChatTemperature, startWebServer } from "../dist/web/server.js";
import { saveEncryptedApiKey } from "../dist/security/vault.js";
import { saveMachine } from "../dist/machines/store.js";
import { saveConnection } from "../dist/connections/store.js";

function scan(root) {
  return {
    root,
    name: "web-demo",
    isGitRepository: true,
    branch: "main",
    dirty: false,
    manifests: [],
    languages: ["TypeScript"],
    instructions: [],
    scripts: {},
    recommendedChecks: [],
  };
}

function readiness(root) {
  return {
    schemaVersion: 1,
    generatedAt: "2026-08-15T00:00:00.000Z",
    repositoryRoot: root,
    overall: "warn",
    readyForLocalControl: true,
    readyForRealAgents: false,
    checks: [{ id: "test", label: "Test", level: "warn", summary: "Preuve injectée", details: [] }],
    counts: { pass: 0, warn: 1, fail: 0 },
    networkChecked: false,
    secretsRead: false,
  };
}

test("chat temperature stays in the stable operating range", () => {
  assert.equal(normalizeChatTemperature(undefined), 0.7);
  assert.equal(normalizeChatTemperature("invalid"), 0.7);
  assert.equal(normalizeChatTemperature(-1), 0);
  assert.equal(normalizeChatTemperature(0.6), 0.6);
  assert.equal(normalizeChatTemperature(2), 1);
});

async function fixture() {
  const home = await mkdtemp(join(tmpdir(), "superia-web-home-"));
  const root = await mkdtemp(join(tmpdir(), "superia-web-project-"));
  const vault = join(home, "vault");
  await mkdir(join(vault, "Inbox"), { recursive: true });
  await writeFile(join(vault, "Référence locale.md"), "# Référence locale\n\nOllama et Obsidian travaillent ensemble.\n", "utf8");
  const control = await openControlPlane(home);
  const project = control.registerProject(scan(root));
  control.syncTasks(project.id, [{
    id: "TASK-0001",
    title: "Interface locale",
    goal: "Afficher l'état",
    status: "ready",
    branchName: "agent/task-0001",
    checks: ["npm test"],
    notes: [],
    createdAt: "2026-08-15T00:00:00.000Z",
    updatedAt: "2026-08-15T00:00:00.000Z",
  }]);
  const run = control.createRun({ projectId: project.id, taskId: "TASK-0001", provider: "test" });
  control.finishRun(run.id, "completed");
  control.close();
  await writeNotificationRecord({
    schemaVersion: 1,
    id: "NTF-WEB",
    key: "web-test-notification",
    createdAt: "2026-08-15T00:02:00.000Z",
    level: "success",
    kind: "run",
    title: "Run terminé",
    message: `${run.id} · TASK-0001`,
    projectId: project.id,
    taskId: "TASK-0001",
    runId: run.id,
  }, home);
  return { home, root, vault, project };
}

test("web dashboard stays local, direct and read-only", async () => {
  const env = await fixture();
  const server = await startWebServer({
    controlHome: env.home,
    port: 0,
    vaultPath: env.vault,
    inboxPath: join(env.vault, "Inbox"),
    readiness: async (root) => readiness(root),
  });
  const base = `http://${server.host}:${server.port}`;
  try {
    const now = new Date().toISOString();
    await saveMachine({ id: "pi5", label: "Pi 5", platform: "linux", transport: "ssh", host: "192.0.2.10", port: 22, user: "azoth", enabled: true, authMode: "key", shell: "bash", sessionName: "super-agent-pi", notes: "test", createdAt: now, updatedAt: now }, env.home);
    await saveConnection({ id: "test-ai", label: "IA de test", kind: "local-endpoint", providerId:"ollama", baseUrl:"http://127.0.0.1:11434", enabled: false, authMode: "none", args: [], requiredEnv: [], notes: "test", createdAt: now, updatedAt: now }, env.home);
    assert.equal((await fetch(`${base}/healthz`)).status,200);
    await assert.rejects(stat(join(env.home,'web','access.token')),error=>error.code==='ENOENT');
    for(const [path,method] of [['/login','GET'],['/session','POST'],['/logout','POST']]) {
      const removed=await fetch(base+path,{method});assert.equal(removed.status,404);assert.equal(removed.headers.get('set-cookie'),null);
    }
    const page = await fetch(`${base}/`, { headers: {} });
    assert.equal(page.status, 200);
    const pageHtml = await page.text();
    assert.match(pageHtml, /AZOTH/);
    assert.match(pageHtml, /INFÉRENCE LOCALE/);
    assert.doesNotMatch(pageHtml, /Mistral API|mistralConfig/);
    assert.match(pageHtml, /Utiliser Obsidian avec citations/);
    assert.match(pageHtml, /Profil stable : 0,6 avec raisonnement, 0,7 sans/);
    assert.doesNotMatch(pageHtml, /id="temperature"/);

    const matrixPage = await fetch(`${base}/matrix`, { headers: {} });
    assert.equal(matrixPage.status, 200);
    const matrixHtml = await matrixPage.text();
    assert.match(matrixHtml, /SUPER IA \/\/ CONTROL MATRIX/);
    assert.doesNotMatch(matrixHtml, /CONFIGURER MISTRAL|id="credentials-modal"/);
    for (const [path,method] of [["/api/credentials","GET"],["/api/credentials/save","POST"],["/api/credentials/delete","POST"],["/api/credentials/set-mode","POST"]]) {
      assert.equal((await fetch(base+path,{method})).status,410);
    }
    assert.equal((await fetch(base+"/api/agent/order",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({order:"test"})})).status,501);
    assert.match(matrixHtml, /console-preview/);

    const vaultStatus = await fetch(`${base}/api/vault/status`, { headers: {} });
    assert.equal(vaultStatus.status, 200);
    assert.deepEqual(await vaultStatus.json(), {
      available: true,
      path: env.vault,
      notes: null,
      indexState: "on-demand",
      mode: "inbox-write",
      inbox: join(env.vault, "Inbox"),
    });

    const vaultSearch = await fetch(`${base}/api/vault/search`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "Ollama Obsidian" }),
    });
    assert.equal(vaultSearch.status, 200);
    assert.equal((await vaultSearch.json()).matches[0].path, "Référence locale.md");

    const draft = await fetch(`${base}/api/vault/draft`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Synthèse locale", content: "Brouillon validé.", sources: ["Référence locale.md", "../secret"] }),
    });
    assert.equal(draft.status, 201);
    const draftResult = await draft.json();
    assert.match(draftResult.path, /^Inbox\/.*Synthese locale\.md$/);
    const draftContent = await readFile(join(env.vault, draftResult.path), "utf8");
    assert.match(draftContent, /status: brouillon/);
    assert.match(draftContent, /\[\[Référence locale\]\]/);
    assert.doesNotMatch(draftContent, /secret/);

    const overview = await fetch(`${base}/api/overview`, { headers: {} });
    assert.equal(overview.status, 200);
    const data = await overview.json();
    assert.equal(data.readOnly, true);
    assert.equal(data.networkChecked, false);
    assert.equal(data.status.projects, 1);
    assert.equal(data.projects[0].id, env.project.id);
    assert.equal(data.tasks[0].id, "TASK-0001");
    assert.equal(data.runs[0].status, "completed");
    assert.equal(data.notifications.length, 1);
    assert.equal(data.notifications[0].title, "Run terminé");
    assert.equal(data.emergencyStop.engaged, false);
    assert.equal(data.machines[0].id, "pi5");
    assert.equal(data.connections.find((item) => item.id === "test-ai")?.id, "test-ai");
    const arena = await fetch(`${base}/api/arena`, { headers: {} });
    assert.equal(arena.status, 200);
    const arenaState = await arena.json();
    assert.deepEqual(arenaState.groups, []);
    const savedArena = await fetch(`${base}/api/arena`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ selected: ["agent:test-ai", "machine:pi5"], groups: [["agent:test-ai", "machine:pi5"]] }) });
    assert.equal(savedArena.status, 200);
    assert.deepEqual((await savedArena.json()).groups, [["agent:test-ai", "machine:pi5"]]);
    assert.match(await readFile(join(env.home, "arena.json"), "utf8"), /agent:test-ai/);
    assert.equal(data.readiness.overall, "warn");

    await engageEmergencyStop("maintenance", env.home);
    const stopped = await fetch(`${base}/api/overview`, { headers: {} });
    assert.equal(stopped.status, 200);
    const stoppedData = await stopped.json();
    assert.equal(stoppedData.emergencyStop.engaged, true);
    assert.equal(stoppedData.emergencyStop.category, "maintenance");

    const bearer = await fetch(`${base}/api/overview`, { headers: {} });
    assert.equal(bearer.status, 200);

    const destructive = await fetch(`${base}/api/overview`, { method: "DELETE", headers: {} });
    assert.equal(destructive.status, 405);
  } finally {
    await server.close();
    await rm(env.home, { recursive: true, force: true });
    await rm(env.root, { recursive: true, force: true });
  }
});

test("remote listening is refused unless explicitly enabled",async()=>{
  await assert.rejects(()=>startWebServer({host:'0.0.0.0',port:0}),/refuse toute écoute hors boucle locale/);
});

test("Mistral is refused before any upstream request or Obsidian disclosure", async () => {
  const env = await fixture();
  const inbox = join(env.vault, "Inbox");
  await saveEncryptedApiKey("mistral", "test-key-never-sent", { root: env.home });
  const server = await startWebServer({
    controlHome: env.home,
    port: 0,
    vaultPath: env.vault,
    inboxPath: inbox,
    readiness: async (root) => readiness(root),
  });
  const originalFetch = globalThis.fetch;
  let upstreamCalls = 0;
  try {
    globalThis.fetch = async () => {
      upstreamCalls++;
      throw new Error("Unexpected upstream request");
    };
    const response = await fetch(`http://${server.host}:${server.port}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        provider: "mistral",
        model: "mistral-small-latest",
        vaultContext: true,
        messages: [{ role: "user", content: "Ollama Obsidian" }],
      }),
    });
    assert.equal(response.status, 403);
    assert.equal(upstreamCalls, 0);
    assert.match(await response.text(), /fournisseur distant interdit/);
  } finally {
    globalThis.fetch = originalFetch;
    await server.close();
    await rm(env.home, { recursive: true, force: true });
    await rm(env.root, { recursive: true, force: true });
  }
});

test("Ollama chat reports progress before inference returns", async () => {
  const env = await fixture();
  const server = await startWebServer({
    controlHome: env.home,
    port: 0,
    vaultPath: env.vault,
    inboxPath: join(env.vault, "Inbox"),
    readiness: async (root) => readiness(root),
  });
  const originalFetch = globalThis.fetch;
  let releaseInference;
  let markInferenceStarted;
  const inferenceStarted = new Promise((resolve) => { markInferenceStarted = resolve; });
  try {
    globalThis.fetch = async (input) => {
      assert.equal(String(input), "http://127.0.0.1:11434/api/chat");
      markInferenceStarted();
      return await new Promise((resolve) => { releaseInference = resolve; });
    };
    const response = await fetch(`http://${server.host}:${server.port}/api/chat?stream=1`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider: "ollama", model: "qwen3:8b", think: true, messages: [{ role: "user", content: "Réponds." }] }),
    });
    assert.equal(response.status, 200);
    const reader = response.body.getReader();
    let firstText='';
    while(!firstText.includes('"type":"status"')) {const part=await reader.read();assert.equal(part.done,false);firstText+=new TextDecoder().decode(part.value);}
    assert.match(firstText,/prépare (sa réponse|le contexte local)/);
    await inferenceStarted;
    releaseInference(new Response(JSON.stringify({
      message: { content: "Réponse locale." },
      done_reason: "stop",
      prompt_eval_count: 4,
      eval_count: 3,
    }), { status: 200, headers: { "content-type": "application/json" } }));
    let rest = "";
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      rest += new TextDecoder().decode(part.value);
    }
    assert.match(rest, /"type":"delta","text":"Réponse locale\."/);
    assert.match(rest, /"type":"done"/);
  } finally {
    globalThis.fetch = originalFetch;
    await server.close();
    await rm(env.home, { recursive: true, force: true });
    await rm(env.root, { recursive: true, force: true });
  }
});

test("web tools reject private, internal and non-http targets (anti-SSRF)", async () => {
  const { isPrivateIp, assertPublicHttpUrl } = await import("../dist/web/server.js");
  assert.equal(isPrivateIp("127.0.0.1"), true);
  assert.equal(isPrivateIp("10.1.2.3"), true);
  assert.equal(isPrivateIp("172.16.0.9"), true);
  assert.equal(isPrivateIp("192.168.1.10"), true);
  assert.equal(isPrivateIp("169.254.169.254"), true);
  assert.equal(isPrivateIp("100.64.0.1"), true);
  assert.equal(isPrivateIp("::1"), true);
  assert.equal(isPrivateIp("::ffff:10.0.0.1"), true);
  assert.equal(isPrivateIp("fe80::1"), true);
  assert.equal(isPrivateIp("8.8.8.8"), false);
  assert.equal(isPrivateIp("2606:4700:4700::1111"), false);
  await assert.rejects(() => assertPublicHttpUrl("http://127.0.0.1/"), /privée/i);
  await assert.rejects(() => assertPublicHttpUrl("http://localhost/"), /interne/i);
  await assert.rejects(() => assertPublicHttpUrl("http://169.254.169.254/latest/meta-data"), /privée/i);
  await assert.rejects(() => assertPublicHttpUrl("http://[::1]/"), /privée/i);
  await assert.rejects(() => assertPublicHttpUrl("http://10.0.0.5/"), /privée/i);
  await assert.rejects(() => assertPublicHttpUrl("http://example.com:8080/"), /Port/i);
  await assert.rejects(() => assertPublicHttpUrl("file:///etc/passwd"), /Protocole/i);
  await assert.rejects(() => assertPublicHttpUrl("ftp://example.com/"), /Protocole/i);
  await assert.rejects(() => assertPublicHttpUrl("http://user:pass@example.com/"), /identifiants/i);
  await assert.rejects(() => assertPublicHttpUrl("pas une url"), /URL invalide/i);
});

test("nouveaux outils : calc sandboxé, inbox_save sans écrasement, search_files borné", async () => {
  const mod = await import("../dist/web/server.js");
  const { calcSafe, inboxSave, searchFiles } = mod;
  assert.equal(calcSafe("2+3*4"), "14");
  assert.equal(calcSafe("(17*6)/2"), "51");
  assert.throws(() => calcSafe("process.exit(1)"), /refusée/i);
  assert.throws(() => calcSafe("Math.max(1,2)"), /refusée/i);
  assert.throws(() => calcSafe("1/0"), /non numérique/i);

  const dir = await mkdtemp(join(tmpdir(), "inbox-"));
  process.env.SUPERIA_INBOX_DIR = dir;
  try {
    const r1 = await inboxSave("Ma note", "# Titre\ncontenu");
    assert.match(r1, /Inbox\/Ma_note\.md/);
    const saved = await readFile(join(dir, "Ma_note.md"), "utf8");
    assert.equal(saved, "# Titre\ncontenu");
    await assert.rejects(() => inboxSave("Ma note", "autre"), /existe|déjà|création refusée/i);
    await assert.rejects(() => inboxSave("../escape", "x"), /invalide|refusé/i);
    await assert.rejects(() => inboxSave("vide", "   "), /vide/i);
  } finally {
    delete process.env.SUPERIA_INBOX_DIR;
    await rm(dir, { recursive: true, force: true });
  }

  const root = await mkdtemp(join(tmpdir(), "ws-"));
  try {
    await mkdir(join(root, "src"), { recursive: true });
    await writeFile(join(root, "src", "a.ts"), "const TODO_A = 1;\n// rien\n");
    await writeFile(join(root, "README.md"), "pas de mot clé ici\n");
    await mkdir(join(root, "node_modules", "x"), { recursive: true });
    await writeFile(join(root, "node_modules", "x", "b.js"), "TODO_INTERDIT\n");
    await writeFile(join(root, ".env"), "TODO_SECRET=1\n");
    const out = JSON.parse(await searchFiles(root, "TODO"));
    assert.equal(out.matches.length, 1);
    assert.match(out.matches[0], /src\/a\.ts:1:/);
    await assert.rejects(() => searchFiles(root, "("), /regex invalide/i);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('list_files : dossier courant utilisable, éléments privés masqués et symlinks extérieurs refusés',async()=>{
  const {runChatTool}=await import('../dist/web/server.js');
  const {symlink}=await import('node:fs/promises');
  const root=await mkdtemp(join(tmpdir(),'list-files-')),outside=await mkdtemp(join(tmpdir(),'list-files-outside-'));
  const previous=process.cwd();
  try {
    await writeFile(join(root,'note.md'),'contenu de test');await writeFile(join(root,'.env'),'valeur de test');
    await mkdir(join(root,'node_modules'));await mkdir(join(root,'docs'));await symlink(outside,join(root,'exterieur'));
    process.chdir(root);
    const items=JSON.parse(await runChatTool('list_files',{}));
    assert.ok(items.some(item=>item.name==='note.md'));assert.ok(items.some(item=>item.name==='docs'));
    assert.ok(!items.some(item=>item.name==='.env' || item.name==='node_modules'));
    await assert.rejects(()=>runChatTool('list_files',{path:'exterieur'}),/hors workspace/);
    await assert.rejects(()=>runChatTool('list_files',{path:'../'}),/hors workspace/);
  } finally {process.chdir(previous);await rm(root,{recursive:true,force:true});await rm(outside,{recursive:true,force:true});}
});

test('Ollama réel en NDJSON : texte transmis avant la fin, trace privée hors HTTP et historique, interruption refusée',async()=>{
  const env=await fixture(),native=globalThis.fetch;
  const server=await startWebServer({controlHome:env.home,port:0,embedding:null,vaultPath:env.vault});
  const base=`http://${server.host}:${server.port}`;let finish;
  try {
    const conversation=await (await fetch(base+'/api/conversations',{method:'POST',body:JSON.stringify({model:'qwen3:8b'})})).json();
    globalThis.fetch=async(url,init)=>{
      const body=JSON.parse(init.body);assert.equal(body.stream,true);assert.equal(body.think,true);
      return new Response(new ReadableStream({start(controller){
        const push=value=>controller.enqueue(new TextEncoder().encode(JSON.stringify(value)+'\n'));
        push({message:{thinking:'trace modèle de test'}});push({message:{content:'Bon'}});
        finish=()=>{push({message:{content:'jour'}});push({done:true,prompt_eval_count:4,eval_count:2});controller.close();};
      }}),{headers:{'content-type':'application/x-ndjson'}});
    };
    const response=await fetch(base+'/api/chat?stream=1',{method:'POST',body:JSON.stringify({model:'qwen3:8b',think:true,memoryContext:false,vaultContext:false,conversationId:conversation.id,conversationRevision:0,messages:[{role:'user',content:'Bonjour'}]})});
    const reader=response.body.getReader();let raw='';
    while(!raw.includes('"type":"delta"')){const chunk=await reader.read();assert.equal(chunk.done,false);raw+=new TextDecoder().decode(chunk.value);}
    assert.match(raw,/"type":"thinking"/);assert.doesNotMatch(raw,/trace modèle de test/);
    assert.equal((await (await fetch(base+'/api/conversations/item?id='+conversation.id)).json()).revision,0);
    finish();finish=null;
    while(true){const part=await reader.read();if(part.done)break;raw+=new TextDecoder().decode(part.value);}
    const events=raw.split('\n').filter(line=>line.startsWith('data:')).map(line=>JSON.parse(line.slice(5)));
    assert.equal(events.filter(event=>event.type==='delta').map(event=>event.text).join(''),'Bonjour');
    assert.ok(events.some(event=>event.type==='conversation' && event.conversation.revision===1));
    const saved=await (await fetch(base+'/api/conversations/item?id='+conversation.id)).json();
    assert.equal(saved.messages[1].content,'Bonjour');assert.doesNotMatch(JSON.stringify(saved),/trace modèle de test/);
    globalThis.fetch=async()=>new Response('{"message":{"content":"incomplet"}}\n',{headers:{'content-type':'application/x-ndjson'}});
    const interrupted=await fetch(base+'/api/chat?stream=1',{method:'POST',body:JSON.stringify({model:'qwen3:8b',memoryContext:false,vaultContext:false,conversationId:conversation.id,conversationRevision:1,messages:[{role:'user',content:'Interruption'}]})});
    assert.match(await interrupted.text(),/"type":"error"/);
    assert.equal((await (await fetch(base+'/api/conversations/item?id='+conversation.id)).json()).revision,1);
  } finally {finish?.();globalThis.fetch=native;await server.close();await rm(env.home,{recursive:true,force:true});await rm(env.root,{recursive:true,force:true});}
});

test('client fermé : annulation envoyée à Ollama, pas de faux tour sauvegardé et verrou libéré',async()=>{
  const env=await fixture(),native=globalThis.fetch;
  const server=await startWebServer({controlHome:env.home,port:0,embedding:null,vaultPath:env.vault});
  const base=`http://${server.host}:${server.port}`;let started,aborted=false;
  const active=new Promise(resolve=>{started=resolve;});
  try {
    const conversation=await (await fetch(base+'/api/conversations',{method:'POST',body:JSON.stringify({model:'qwen3:8b'})})).json();
    globalThis.fetch=async(url,options)=>new Promise((resolve,reject)=>{
      options.signal.addEventListener('abort',()=>{aborted=true;reject(new Error('Génération annulée'));},{once:true});started();
    });
    const body={model:'qwen3:8b',memoryContext:false,vaultContext:false,conversationId:conversation.id,conversationRevision:0,messages:[{role:'user',content:'Question annulée'}]};
    const response=await fetch(base+'/api/chat?stream=1',{method:'POST',body:JSON.stringify(body)});
    const reader=response.body.getReader();await reader.read();await active;await reader.cancel();await new Promise(setImmediate);
    assert.equal(aborted,true);
    assert.equal((await (await fetch(base+'/api/conversations/item?id='+conversation.id)).json()).revision,0);
    globalThis.fetch=async()=>Response.json({message:{content:'Nouvelle réponse'}});
    const retry=await fetch(base+'/api/chat',{method:'POST',body:JSON.stringify(body)});
    assert.equal(retry.status,200);assert.equal((await retry.json()).conversation.revision,1);
  } finally {globalThis.fetch=native;await server.close();await rm(env.home,{recursive:true,force:true});await rm(env.root,{recursive:true,force:true});}
});
