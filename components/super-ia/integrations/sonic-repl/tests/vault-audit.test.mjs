import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inspectNote,auditVault} from '../../../scripts/audit-sonic-vault.mjs';
import {newProject,compileProject,encodeProject} from '../src/project.js';
const fence=String.fromCharCode(96).repeat(3);
const block=(lang,s)=>fence+lang+'\n'+s+'\n'+fence+'\n';
test('audit : distinction document, fragment, projet et divergence',()=>{
 const p=newProject('note("c4")'),code=compileProject(p);
 assert.equal(inspectNote('guide').status,'document');
 assert.equal(inspectNote(block('strudel','note("c4")')).status,'fragment-compatible');
 assert.equal(inspectNote(block('strudel',code)+block('sonic-project',encodeProject(p))).status,'project-compatible');
 assert.equal(inspectNote(block('strudel','note("c4")')+block('sonic-project',encodeProject(p))).status,'review');
 assert.equal(inspectNote(block('strudel','note("c4").shape(.2)')).status,'fragment-compatible');
});
test('audit : inventaire sans modification et doublons',async()=>{
 const root=await mkdtemp(join(tmpdir(),'sonic-audit-'));
 try{const dir=join(root,'Strudel');await mkdir(dir);const content=block('strudel','note("c4")');await writeFile(join(dir,'a.md'),content);await writeFile(join(dir,'b.md'),content);await writeFile(join(dir,'c.gdoc'),'{}');
 const result=await auditVault(root);assert.equal(result.totals['fragment-compatible'],2);assert.equal(result.totals['google-doc-pointer'],1);assert.equal(result.duplicateContent.length,1);assert.equal(await readFile(join(dir,'a.md'),'utf8'),content);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('audit : guide historique non classé morceau, diagnostic de profil',()=>{
 assert.equal(inspectNote(block('strudel','stack( ... )'),{path:'Strudel/CONVENTION.md'}).status,'document');
 const row=inspectNote(block('strudel','n("0 2").scale("C:minor").s("triangle").every(4,"ply 2")'));
 assert.equal(row.status,'review');assert.deepEqual(row.outsideProfile,[]);assert.equal(inspectNote(block('strudel','note("c4").every(4,x=>x.rev())')).status,'fragment-compatible');assert.ok(row.codeHash);
});
test('audit : doublons musicaux malgré métadonnées différentes',async()=>{
 const root=await mkdtemp(join(tmpdir(),'sonic-audit-'));
 try{const dir=join(root,'Strudel');await mkdir(dir);
 const p=newProject('note("c4")'),body=block('strudel',compileProject(p))+block('sonic-project',encodeProject(p));
 await writeFile(join(dir,'a.md'),'---\ntitle: A\n---\n'+body);await writeFile(join(dir,'b.md'),'---\ntitle: B\n---\n'+body);
 const result=await auditVault(root);assert.equal(result.duplicateContent.length,0);assert.equal(result.duplicateCode.length,1);assert.equal(result.duplicateProjects.length,1);
 }finally{await rm(root,{recursive:true,force:true});}
});
