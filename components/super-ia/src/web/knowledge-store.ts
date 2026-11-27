import { constants } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { chmod, lstat, mkdir, open, readdir, realpath } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { join, relative, sep } from "node:path";
import { MarkdownIndex } from "./markdown-index.js";

export type Embedding = (texts: string[]) => Promise<number[][]>;
export type Memory = { id: string; content: string; kind: string; status: string; model: string; sources: string[]; created: string };
export type ConversationMessage = { role: "user" | "assistant"; content: string; sources?: string[] };
export type Conversation = { id: string; title: string; model: string; messages: ConversationMessage[]; revision: number; created: string; updated: string };
type Chunk = { path: string; part: number; text: string; hash: string; vector: string | null };
const STOP = new Set("avec dans pour les des une est que qui sur mon mes ton tes comment peux peut faire suis sont aux ces cette tout plus pas par et du le la un de je tu il on nous vous".split(" "));
const tokens = (text: string) => [...new Set(text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}\p{N}_-]+/u).filter(x => x.length > 2 && !STOP.has(x)))];
const digest = (text: string) => createHash("sha256").update(text).digest("hex");
const excluded = (name: string) => name.startsWith(".") || /^(node_modules|dist|credentials|backups|secrets?|copilot)$/i.test(name) || /credentials|secret|\.pem$|\.key$/i.test(name);

export function sourcePaths(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter((p): p is string => typeof p === "string" && p.length < 500 && p.endsWith(".md") && !p.startsWith("/") && !p.includes("\\") && !/[\r\n\[\]]/.test(p) && !p.split("/").some(x => !x || x === ".." || excluded(x))))].slice(0, 20);
}

export async function ollamaEmbeddings(texts: string[]): Promise<number[][]> {
  const response = await fetch("http://127.0.0.1:11434/api/embed", {
    method: "POST", headers: { "content-type": "application/json" }, redirect: "error",
    body: JSON.stringify({ model: process.env.SUPERIA_EMBED_MODEL || "embeddinggemma", input: texts, keep_alive: 0 }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error("Modèle d’indexation local indisponible.");
  return (await response.json() as { embeddings: number[][] }).embeddings;
}

export class KnowledgeStore {
  private db: DatabaseSync;
  private refreshing: Promise<void> | undefined;
  private lastRefresh = 0;
  private root = "";
  private semanticRetryAt = 0;
  private semanticState = "en attente";
  private truncated = false;
  private pilotDirectory: string;
  private lexicalQueue: Promise<unknown> = Promise.resolve();
  constructor(directory: string, private embed: Embedding | null, private model: string) {
    this.pilotDirectory=directory;
    this.db = new DatabaseSync(join(directory, "knowledge.sqlite"));
    this.db.exec(`PRAGMA journal_mode=DELETE; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS chunks(path TEXT, part INTEGER, text TEXT, hash TEXT, vector TEXT, PRIMARY KEY(path,part));
      CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT);
      CREATE TABLE IF NOT EXISTS memories(id TEXT PRIMARY KEY,content TEXT,kind TEXT,status TEXT,model TEXT,sources TEXT,created TEXT);
      CREATE TABLE IF NOT EXISTS conversations(id TEXT PRIMARY KEY,title TEXT,model TEXT,messages TEXT,revision INTEGER,created TEXT,updated TEXT);`);
    // Les anciens prompts, skills et conversations de Copilot ne sont pas des notes métier.
    // Retirer aussi leurs extraits déjà mémorisés, sans modifier le coffre ni l’historique.
    const obsoletePaths = (this.db.prepare("SELECT DISTINCT path FROM chunks").all() as Array<{path:string}>)
      .filter(row => sourcePaths([row.path]).length === 0);
    if (obsoletePaths.length) {
      this.db.exec("BEGIN IMMEDIATE");
      try {
        const remove = this.db.prepare("DELETE FROM chunks WHERE path=?");
        for (const row of obsoletePaths) remove.run(row.path);
        this.db.exec("COMMIT");
      } catch (error) { this.db.exec("ROLLBACK"); throw error; }
    }
    if (this.meta("model") !== model) {
      this.db.exec("UPDATE chunks SET vector=NULL");
      this.setMeta("model", model);
    }
  }
  static async open(home: string, embed: Embedding | null = ollamaEmbeddings, model = process.env.SUPERIA_EMBED_MODEL || "embeddinggemma"): Promise<KnowledgeStore> {
    const directory = join(home, "knowledge");
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await chmod(directory, 0o700);
    const store = new KnowledgeStore(directory, embed, model);
    await chmod(join(directory, "knowledge.sqlite"), 0o600);
    return store;
  }
  close(): void { this.db.close(); }
  private meta(key: string): string { return String((this.db.prepare("SELECT value FROM metadata WHERE key=?").get(key) as any)?.value || ""); }
  private setMeta(key: string, value: string): void { this.db.prepare("INSERT OR REPLACE INTO metadata VALUES (?,?)").run(key, value); }
  status() {
    return { notes: (this.db.prepare("SELECT COUNT(DISTINCT path) AS n FROM chunks").get() as any).n,
      chunks: (this.db.prepare("SELECT COUNT(*) AS n FROM chunks").get() as any).n,
      embedded: (this.db.prepare("SELECT COUNT(*) AS n FROM chunks WHERE vector IS NOT NULL").get() as any).n,
      semantic: this.embed ? this.semanticState : "désactivée", model: this.model, updatedAt: this.meta("updated"), truncated: this.truncated,
      memories: (this.db.prepare("SELECT COUNT(*) AS n FROM memories").get() as any).n };
  }
  async refresh(vault: string, force = false, lexicalOnly = false): Promise<void> {
    // Vérifier le montage même lorsque l’index est récent : aucun extrait périmé hors ligne.
    if (!vault) throw new Error("Coffre Obsidian non configuré.");
    const canonical = await realpath(vault);
    if (!(await lstat(canonical)).isDirectory()) throw new Error("Coffre Obsidian indisponible.");
    if (this.refreshing) { await this.refreshing; return this.refresh(vault, force, lexicalOnly); }
    if (!force && canonical === this.root && Date.now() - this.lastRefresh < 60_000) return;
    this.refreshing = this.rebuild(canonical, lexicalOnly);
    try { await this.refreshing; this.root = canonical; this.lastRefresh = Date.now(); }
    finally { this.refreshing = undefined; }
  }
  private async rebuild(root: string, lexicalOnly = false): Promise<void> {
    const entries: Chunk[] = [];
    let notes = 0, visited = 0;
    this.truncated = false;
    const walk = async (dir: string, depth: number): Promise<void> => {
      if (depth > 12) { this.truncated = true; return; }
      const names = await readdir(dir, { withFileTypes: true });
      for (const entry of names.sort((a, b) => a.name.localeCompare(b.name))) {
        if (notes >= 2000 || entries.length >= 24000 || ++visited > 20000) { this.truncated = true; break; }
        if (excluded(entry.name) || entry.isSymbolicLink()) continue;
        const path = join(dir, entry.name);
        const actual = await realpath(path);
        if (!actual.startsWith(root + sep)) continue;
        if (entry.isDirectory()) { await walk(path, depth + 1); continue; }
        if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".md")) continue;
        const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
        let text: string;
        try { const info = await file.stat(); if (!info.isFile() || info.size > 200000) { this.truncated = true; continue; } text = await file.readFile("utf8"); }
        finally { await file.close(); }
        notes++;
        const source = relative(root, path);
        for (let start = 0, part = 0; start < text.length; start += 1000, part++) {
          if (part >= 32 || entries.length >= 24000) { this.truncated = true; break; }
          const excerpt = text.slice(start, start + 1200);
          entries.push({ path: source, part, text: excerpt, hash: digest(excerpt), vector: null });
        }
      }
    };
    // Un parcours incomplet dû à une erreur I/O conserve l’ancien index intact.
    await walk(root, 0);
    const sameRoot = this.meta("root") === root;
    const old = new Map((this.db.prepare("SELECT * FROM chunks").all() as Chunk[]).map(c => [`${c.path}:${c.part}`, c]));
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db.exec("DELETE FROM chunks");
      const insert = this.db.prepare("INSERT INTO chunks VALUES (?,?,?,?,?)");
      for (const c of entries) {
        const previous = old.get(`${c.path}:${c.part}`);
        insert.run(c.path, c.part, c.text, c.hash, sameRoot && previous?.hash === c.hash ? previous.vector : null);
      }
      this.setMeta("root", root);
      this.setMeta("updated", new Date().toISOString());
      this.db.exec("COMMIT");
    } catch (error) { this.db.exec("ROLLBACK"); throw error; }
    if (lexicalOnly || !this.embed || Date.now() < this.semanticRetryAt) return;
    // Progression bornée pour ne pas monopoliser le GPU avant le chat.
    try {
      const pending = this.db.prepare("SELECT * FROM chunks WHERE vector IS NULL LIMIT 32").all() as Chunk[];
      for (let i = 0; i < pending.length; i += 16) {
        const batch = pending.slice(i, i + 16);
        const vectors = await this.vectors(batch.map(c => `${c.path}\n${c.text}`));
        batch.forEach((c, n) => this.db.prepare("UPDATE chunks SET vector=? WHERE path=? AND part=?").run(JSON.stringify(vectors[n]), c.path, c.part));
      }
      this.semanticState = "prête";
    } catch { this.semanticState = "indisponible · recherche par mots active"; this.semanticRetryAt = Date.now() + 60_000; }
  }
  private async vectors(texts: string[]): Promise<number[][]> {
    const vectors = await this.embed!(texts);
    if (!Array.isArray(vectors) || vectors.length !== texts.length || vectors.some(v => !Array.isArray(v) || !v.length || v.length > 8192 || v.some(x => !Number.isFinite(x)) || !v.some(x => x !== 0)) || vectors.some(v => v.length !== vectors[0].length)) throw new Error("Vecteurs locaux invalides.");
    return vectors;
  }
  async search(vault: string, query: string, lexicalOnly = false): Promise<Array<{ path: string; excerpt: string; section?: string; startLine?: number; endLine?: number; sha256?: string }>> {
    if (!query.trim()) return [];
    const rawScopes=process.env.SUPERIA_RAG_SCOPES;
    if(rawScopes){
      const scopes:unknown=JSON.parse(rawScopes);
      if(!Array.isArray(scopes)||!scopes.length||!scopes.every(s=>typeof s==="string"))throw Error("Périmètre RAG invalide.");
      // Sérialiser les actualisations du pilote. Ne jamais mélanger des notes hors périmètre.
      const run=async()=>{
        const index=await MarkdownIndex.open(vault,join(this.pilotDirectory,"rag-pilot.sqlite"),scopes);
        try{await index.refresh();return index.search(query,12);}finally{index.close();}
      };
      const pending=this.lexicalQueue.then(run,run);
      this.lexicalQueue=pending.catch(()=>{});
      const hits=await pending;
      // Fusion sémantique bornée sur les extraits autorisés uniquement.
      let vectorScores=new Map<number,number>();
      if(!lexicalOnly&&this.embed&&hits.length&&Date.now()>=this.semanticRetryAt){
        try{
          const [q,...vectors]=await this.vectors([query.slice(0,2000),...hits.map(h=>h.excerpt.slice(0,2000))]);
          vectorScores=new Map(vectors.map((v,i)=>[i,v.reduce((sum,x,j)=>sum+x*q[j],0)/(Math.hypot(...v)*Math.hypot(...q))]));
        }catch{this.semanticRetryAt=Date.now()+60000;}
      }
      return hits.map((h,i)=>({h,score:1/(i+1)+(vectorScores.get(i)??0)*0.5})).sort((a,b)=>b.score-a.score).slice(0,6).map(({h})=>h);
    }
    await this.refresh(vault, false, lexicalOnly);
    let vector: number[] | undefined;
    if (!lexicalOnly && this.embed && Date.now() >= this.semanticRetryAt) {
      try { [vector] = await this.vectors([query.slice(0, 2000)]); }
      catch { this.semanticState = "indisponible · recherche par mots active"; this.semanticRetryAt = Date.now() + 60_000; }
    }
    const terms = tokens(query.slice(0, 2000)).slice(0, 40);
    const chunks = this.db.prepare("SELECT * FROM chunks").all() as Chunk[];
    const rank = chunks.map(c => {
      const words = tokens(`${c.path} ${c.text}`);
      const lexical = terms.filter(t => words.some(w => w.includes(t))).length / Math.max(1, terms.length);
      let similarity = 0;
      if (vector && c.vector) {
        const v = JSON.parse(c.vector) as number[];
        if (v.length === vector.length) similarity = v.reduce((sum, x, i) => sum + x * vector![i], 0) / (Math.hypot(...v) * Math.hypot(...vector));
      }
      return { ...c, score: lexical + (similarity > 0.45 ? similarity : 0) };
    }).filter(c => c.score > 0).sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
    const seen = new Set<string>();
    return rank.filter(c => { if (seen.has(c.path)) return false; seen.add(c.path); return true; }).slice(0, 6).map(c => ({ path: c.path, excerpt: c.text }));
  }
  createConversation(model: unknown): Conversation {
    if (typeof model !== "string" || !/^[a-zA-Z0-9._:/-]{1,180}$/.test(model)) throw new Error("Modèle de conversation invalide.");
    if ((this.db.prepare("SELECT COUNT(*) AS n FROM conversations").get() as any).n >= 100) throw new Error("Historique plein : supprimer une conversation avant de continuer.");
    const now = new Date().toISOString();
    const item: Conversation = { id: randomUUID(), title: "Nouvelle conversation", model, messages: [], revision: 0, created: now, updated: now };
    this.db.prepare("INSERT INTO conversations VALUES (?,?,?,?,?,?,?)").run(item.id,item.title,item.model,"[]",0,now,now);
    return item;
  }
  listConversations(): Array<Omit<Conversation, "messages"> & { messageCount: number }> {
    return (this.db.prepare("SELECT id,title,model,revision,created,updated,json_array_length(messages) AS messageCount FROM conversations ORDER BY updated DESC,id LIMIT 100").all() as any[]);
  }
  conversation(id: string): Conversation {
    const row = this.db.prepare("SELECT * FROM conversations WHERE id=?").get(id) as any;
    if (!row) throw new Error("Conversation introuvable.");
    return { ...row, messages: JSON.parse(row.messages) };
  }
  appendConversationTurn(id: string, revision: number, question: string, answer: string, model: string, sources: unknown): Conversation {
    const conversation = this.conversation(id);
    if (conversation.revision !== revision) throw new Error("Conversation modifiée sur un autre appareil. Rouvre-la depuis Historique.");
    if (conversation.messages.length >= 200) throw new Error("Conversation pleine : ouvre une nouvelle discussion.");
    if (!question.trim() || question.length > 8000 || !answer.trim() || answer.length > 80000) throw new Error("Échange trop long pour l’historique.");
    const messages: ConversationMessage[] = [...conversation.messages, { role:"user",content:question }, { role:"assistant",content:answer,sources:sourcePaths(sources) }];
    const title = conversation.messages.length ? conversation.title : question.replace(/\s+/g," ").slice(0,80);
    const result = this.db.prepare("UPDATE conversations SET title=?,model=?,messages=?,revision=revision+1,updated=? WHERE id=? AND revision=?")
      .run(title,model,JSON.stringify(messages),new Date().toISOString(),id,revision);
    if (!result.changes) throw new Error("Conversation modifiée sur un autre appareil.");
    return this.conversation(id);
  }
  deleteConversation(id: string, revision: number): void {
    const result = this.db.prepare("DELETE FROM conversations WHERE id=? AND revision=?").run(id,revision);
    if (!result.changes) throw new Error("Conversation absente ou modifiée sur un autre appareil.");
  }
  listMemories(): Memory[] {
    return (this.db.prepare("SELECT * FROM memories ORDER BY created DESC,id LIMIT 500").all() as any[]).map(row => ({ ...row, sources: JSON.parse(row.sources) }));
  }
  remember(input: { content: string; kind?: string; sources?: unknown; model?: string }, confirmed = false): Memory {
    if (typeof input.content !== "string" || !input.content.trim() || input.content.length > 2000) throw new Error("Mémoire attendue : 1 à 2 000 caractères.");
    if ((this.db.prepare("SELECT COUNT(*) AS n FROM memories").get() as any).n >= 500) throw new Error("Mémoire pleine : retirer une entrée avant de continuer.");
    const memory: Memory = { id: randomUUID(), content: input.content.trim(), kind: ["preference", "decision", "task"].includes(input.kind || "") ? input.kind! : "decision", status: confirmed ? "confirmed" : "proposal", model: String(input.model || "utilisateur").slice(0, 180), sources: sourcePaths(input.sources), created: new Date().toISOString() };
    this.db.prepare("INSERT INTO memories VALUES (?,?,?,?,?,?,?)").run(memory.id, memory.content, memory.kind, memory.status, memory.model, JSON.stringify(memory.sources), memory.created);
    return memory;
  }
  changeMemory(id: string, action: "confirm" | "delete"): void {
    const result = action === "confirm" ? this.db.prepare("UPDATE memories SET status='confirmed' WHERE id=?").run(id) : this.db.prepare("DELETE FROM memories WHERE id=?").run(id);
    if (!result.changes) throw new Error("Mémoire introuvable.");
  }
  recall(query: string): Memory[] {
    const terms = tokens(query.slice(0, 2000)).slice(0, 40);
    return this.listMemories().filter(m => m.status === "confirmed").map(m => ({ m, score: terms.filter(t => tokens(m.content).some(w => w.includes(t))).length + (m.kind === "preference" ? 0.5 : 0) })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 5).map(x => x.m);
  }
}
