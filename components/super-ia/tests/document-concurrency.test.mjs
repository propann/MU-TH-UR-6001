import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {DocumentStore} from "../dist/web/document-store.js";

test("concurrent saves with same base cannot both overwrite",async()=>{
 const root=await mkdtemp(join(tmpdir(),"mother-doc-lock-"));
 try {
  const a=await DocumentStore.open(root), b=await DocumentStore.open(root);
  const initial=await a.create("note.md","initial");
  const results=await Promise.all([a.save("note.md","alpha",initial.sha256),b.save("note.md","beta",initial.sha256)]);
  assert.equal(results.filter(x=>x.ok).length,1);
  assert.equal(results.filter(x=>x.conflict).length,1);
  assert.equal((await a.listVersions("note.md")).length,1);
  const current=await a.read("note.md");
  await a.delete("note.md");
  assert.equal((await b.save("note.md","stale",current.sha256)).conflict,true);
 } finally {await rm(root,{recursive:true,force:true});}
});
test("read-only store rejects mutations",async()=>{
 const root=await mkdtemp(join(tmpdir(),"mother-doc-ro-"));
 try {
  const a=await DocumentStore.open(root);await a.create("note.md","original");
  const b=await DocumentStore.openReadOnly(root);
  await assert.rejects(b.save("note.md","changed"),/lecture seule/);
  await assert.rejects(b.delete("note.md"),/lecture seule/);
  assert.equal((await a.read("note.md")).content,"original");
 } finally {await rm(root,{recursive:true,force:true});}
});

test("concurrent daily journal initialization does not overwrite",async()=>{
 const root=await mkdtemp(join(tmpdir(),"mother-journal-"));
 try {
  const a=await DocumentStore.open(root), b=await DocumentStore.open(root);
  const [x,y]=await Promise.all([a.journal("2026-01-01"),b.journal("2026-01-01")]);
  assert.equal(x.sha256,y.sha256);
  assert.equal((await a.listVersions("Journal/2026-01-01.md")).length,0);
 } finally {await rm(root,{recursive:true,force:true});}
});
