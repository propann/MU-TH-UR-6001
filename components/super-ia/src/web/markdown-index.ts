import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, realpath, readdir, open, mkdir, chmod } from "node:fs/promises";
import { resolve, relative, sep, join, dirname, isAbsolute } from "node:path";

const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const blocked = (name: string) => name.startsWith(".") || /^(copilot|node_modules|dist|credentials|backups|secrets?|journal|inbox|trading)$/i.test(name) || /secret|credential|token|password/i.test(name);
const inside = (root: string, path: string) => path.startsWith(root + sep);
const MAX_BYTES = 200000;
type Chunk = { section: string; start: number; end: number; text: string };
export type Citation = { path: string; section: string; startLine: number; endLine: number; sha256: string; excerpt: string; score: number };

// Préserve les numéros de lignes et ignore les faux titres dans les blocs de code.
export function splitMarkdown(text: string): Chunk[] {
  const lines = text.split(/\r?\n/), result: Chunk[] = [];
  let section = "", start = 0, fence = "", size = 0;
  const flush = (end: number) => {
    const body = lines.slice(start, end).join("\n");
    if (body.trim()) result.push({section, start:start+1, end, text:body});
    start=end; size=0;
  };
  for (let i=0;i<lines.length;i++) {
    const line=lines[i];
    const marker=line.match(/^ {0,3}(`{3,}|~{3,})/);
    const heading=!fence && line.match(/^ {0,3}#{1,6}\s+(.+?)\s*#*$/);
    if (heading) { flush(i); section=heading[1]; }
    if (size && size+line.length>1800) flush(i);
    size+=line.length+1;
    if (marker) {
      if (!fence) fence=marker[1];
      else if (marker[1][0]===fence[0] && marker[1].length>=fence.length && /^ {0,3}[`~]+\s*$/.test(line)) fence="";
    }
  }
  flush(lines.length);
  return result;
}

export class MarkdownIndex {
  private constructor(private db: DatabaseSync, private root: string, private scopes: string[]) {}
  static async open(vault: string, database: string, scopes: string[]): Promise<MarkdownIndex> {
    const root=await realpath(vault);
    if (!(await lstat(root)).isDirectory() || !scopes.length) throw new Error("Coffre ou périmètre absent.");
    if (scopes.some(p=>isAbsolute(p)||p.includes("\\")||p.includes(":")||p.split("/").some(x=>!x||x===".."||blocked(x)))) throw new Error("Périmètre invalide.");
    const target=resolve(database);
    if (target===root||inside(root,target)) throw new Error("Index hors coffre obligatoire.");
    await mkdir(dirname(target),{recursive:true,mode:0o700});
    const parent=await realpath(dirname(target));
    if(parent===root||inside(root,parent)) throw new Error("Index hors coffre obligatoire.");
    const existing=await lstat(target).catch(e=>{if(e.code==="ENOENT")return null;throw e;});
    if(existing && (!existing.isFile()||existing.isSymbolicLink())) throw new Error("Index non régulier.");
    const db=new DatabaseSync(target);
    try {
      await chmod(target,0o600);
      db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=DELETE; CREATE TABLE IF NOT EXISTS rag_meta(key TEXT PRIMARY KEY,value TEXT); CREATE TABLE IF NOT EXISTS rag_docs(path TEXT PRIMARY KEY,sha256 TEXT NOT NULL); CREATE VIRTUAL TABLE IF NOT EXISTS rag_fts USING fts5(path,section,body,start_line UNINDEXED,end_line UNINDEXED,sha256 UNINDEXED,tokenize='unicode61 remove_diacritics 2');");
      const identity=JSON.stringify([root,[...new Set(scopes)].sort(),1]);
      const previous=db.prepare("SELECT value FROM rag_meta WHERE key='identity'").get() as {value:string}|undefined;
      if(previous && previous.value!==identity) throw new Error("Index lié à un autre périmètre ou schéma.");
      db.prepare("INSERT OR IGNORE INTO rag_meta VALUES ('identity',?)").run(identity);
      return new MarkdownIndex(db,root,[...new Set(scopes)]);
    } catch(e){db.close();throw e;}
  }
  close(){this.db.close();}
  async refresh(){
    const files=new Map<string,{sha:string;chunks:Chunk[]}>();
    const known = new Map((this.db.prepare("SELECT path,sha256 FROM rag_docs").all() as {path:string;sha256:string}[]).map(x=>[x.path,x.sha256]));
    let totalBytes=0;
    let visited=0;
    const walk=async(path:string,depth:number):Promise<void>=>{
      if(depth>20||++visited>20000) throw new Error("Parcours incomplet : limite atteinte.");
      const info=await lstat(path);
      if(info.isSymbolicLink()) return;
      const actual=await realpath(path);
      if(!inside(this.root,actual)) throw new Error("Chemin hors coffre.");
      if(info.isDirectory()){
        for(const name of (await readdir(path)).sort()) if(!blocked(name)) await walk(join(path,name),depth+1);
        return;
      }
      if(!info.isFile()||!path.toLowerCase().endsWith(".md"))return;
      const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
      try{
        const st=await file.stat();
        if(!st.isFile()||st.size>MAX_BYTES)throw new Error("Note trop volumineuse ou non régulière.");
        const bytes=await file.readFile();
        if(bytes.length>MAX_BYTES)throw new Error("Note trop volumineuse.");
        const source=relative(this.root,path).split(sep).join("/");
        totalBytes+=bytes.length;
        if(totalBytes>64*1024*1024)throw new Error("Corpus trop volumineux pour ce pilote.");
        const sha=hash(bytes);
        files.set(source,{sha,chunks:known.get(source)===sha?[]:splitMarkdown(bytes.toString())});
      }finally{await file.close();}
    };
    for(const scope of this.scopes){
      // Vérifie également les parents du périmètre avant la lecture.
      let path=this.root;
      for(const part of scope.split("/")){path=join(path,part);if((await lstat(path)).isSymbolicLink())throw new Error("Périmètre symbolique interdit.");}
      await walk(path,0);
    }


    let changed=0,removed=0,unchanged=0;
    this.db.exec("BEGIN IMMEDIATE");
    try{
      const old=this.db.prepare("SELECT path,sha256 FROM rag_docs").all() as {path:string;sha256:string}[];
      // Si un autre processus a modifié l'index pendant le parcours, ne jamais
      // publier des chunks vides issus d'un snapshot devenu obsolète.
      if(old.length!==known.size || old.some(row=>known.get(row.path)!==row.sha256))throw new Error("Index modifié pendant le parcours : relancer la recherche.");
      const del=this.db.prepare("DELETE FROM rag_fts WHERE path=?");
      const delDoc=this.db.prepare("DELETE FROM rag_docs WHERE path=?");
      const put=this.db.prepare("INSERT OR REPLACE INTO rag_docs VALUES (?,?)");
      const add=this.db.prepare("INSERT INTO rag_fts(path,section,body,start_line,end_line,sha256) VALUES (?,?,?,?,?,?)");
      for(const row of old) if(!files.has(row.path)){del.run(row.path);delDoc.run(row.path);removed++;}
      for(const [path,f] of files){
        if(known.get(path)===f.sha){unchanged++;continue;}
        del.run(path);put.run(path,f.sha);
        for(const c of f.chunks)add.run(path,c.section,c.text,c.start,c.end,f.sha);
        changed++;
      }
      this.db.exec("COMMIT");
    }catch(e){this.db.exec("ROLLBACK");throw e;}
    return {changed,removed,unchanged,notes:files.size};
  }
  search(query:string,limit=6):Citation[]{
    const terms=[...new Set(query.slice(0,2000).match(/[\p{L}\p{N}]+/gu)||[])].filter(x=>x.length>=2).slice(0,40);
    if(!terms.length)return [];
    if(!Number.isInteger(limit)||limit<1||limit>50)throw new Error("Limite invalide.");
    const expression=terms.map(x=>'"'+x.replace(/"/g,'""')+'"').join(" OR ");
    return this.db.prepare("SELECT path,section,body AS excerpt,CAST(start_line AS INTEGER) AS startLine,CAST(end_line AS INTEGER) AS endLine,sha256,bm25(rag_fts,2,3,1) AS score FROM rag_fts WHERE rag_fts MATCH ? ORDER BY score,path,startLine LIMIT ?").all(expression,limit) as Citation[];
  }
}
