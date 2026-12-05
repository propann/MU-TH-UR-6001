import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ensureVaultMasterKey, loadVaultStore } from "../dist/security/vault.js";

test("concurrent initialisation uses one master key", async () => {
 const home=await mkdtemp(join(tmpdir(),"mother-key-"));
 try {
  const first=await ensureVaultMasterKey(home);
  const keys=await Promise.all(Array.from({length:8},()=>ensureVaultMasterKey(home)));
  for(const key of keys) assert.deepEqual(key,first);
 } finally { await rm(home,{recursive:true,force:true}); }
});
test("invalid existing key is preserved", async () => {
 const home=await mkdtemp(join(tmpdir(),"mother-key-invalid-"));
 try {
  const dir=join(home,"credentials");await mkdir(dir);
  const path=join(dir,".vault.key");await writeFile(path,"invalid");
  await assert.rejects(ensureVaultMasterKey(home),/récupération requise/);
  assert.equal(await readFile(path,"utf8"),"invalid");
 } finally { await rm(home,{recursive:true,force:true}); }
});
test("missing key with existing vault fails closed", async () => {
 const home=await mkdtemp(join(tmpdir(),"mother-key-missing-"));
 try {
  const dir=join(home,"credentials");await mkdir(dir);
  await writeFile(join(dir,"vault.enc"),"{}");
  await assert.rejects(ensureVaultMasterKey(home),/récupération requise/);
  await assert.rejects(readFile(join(dir,".vault.key")),/ENOENT/);
  await assert.rejects(loadVaultStore(home),/récupération requise/);
 } finally { await rm(home,{recursive:true,force:true}); }
});
