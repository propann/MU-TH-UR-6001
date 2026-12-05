import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {buildSyncManifest,planMemorySync} from "../dist/web/memory-sync.js";
const manifest=(entries={})=>({schemaVersion:1,entries:Object.entries(entries).map(([path,value])=>({path,bytes:1,sha256:value.repeat(64)}))});
test("three-way plan preserves divergent edits and requires delete review",()=>{
 const base=manifest({"a.md":"a","b.md":"a","c.md":"a","d.md":"a"});
 const local=manifest({"a.md":"b","b.md":"a","c.md":"b"});
 const master=manifest({"a.md":"a","b.md":"b","c.md":"c","d.md":"a"});
 assert.deepEqual(planMemorySync(base,local,master).map(x=>x.action),["upload","download","conflict","review-delete-master"]);
});
test("initial divergent files conflict and identical files do nothing",()=>{
 assert.equal(planMemorySync(manifest(),manifest({"a.md":"a"}),manifest({"a.md":"b"}))[0].action,"conflict");
 assert.deepEqual(planMemorySync(manifest(),manifest({"a.md":"a"}),manifest({"a.md":"a"})),[]);
});
test("manifest excludes runtime state and hashes documents and attachments",async()=>{
 const root=await mkdtemp(join(tmpdir(),"mother-sync-"));
 try{
  await mkdir(join(root,".versions"));await writeFile(join(root,".versions","x.md"),"old");
  await writeFile(join(root,"note.md"),"hello");await writeFile(join(root,"image.png"),Buffer.from([1,2,3]));
  await writeFile(join(root,"control.sqlite"),"private state");
  const m=await buildSyncManifest(root);assert.deepEqual(m.entries.map(x=>x.path),["image.png","note.md"]);
  assert.equal(m.entries[1].sha256,"2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824");
 }finally{await rm(root,{recursive:true,force:true});}
});
test("rejects cross-manifest case and file/directory collisions",()=>{
 assert.throws(()=>planMemorySync(manifest(),manifest({"Note.md":"a"}),manifest({"note.md":"b"})),/Collision/);
 assert.throws(()=>planMemorySync(manifest(),manifest({"folder":"a"}),manifest({"folder/note.md":"b"})),/Collision/);
});
