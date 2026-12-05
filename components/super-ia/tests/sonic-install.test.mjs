import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {installSonic} from '../scripts/installer-sonic-lab.mjs';
test('installation explicite, plan, conflit et sauvegarde',async()=>{
 const root=await mkdtemp(join(tmpdir(),'sonic-install-'));
 try{
 const vault=join(root,'vault'),target=join(vault,'.obsidian','plugins','superia-bridge'),sourceRoot=join(root,'src'),engine=join(root,'engine.html'),backupRoot=join(root,'backup');
 await mkdir(target,{recursive:true});await mkdir(sourceRoot);
 for(const n of ['main.js','styles.css','manifest.json']){await writeFile(join(target,n),'old '+n);await writeFile(join(sourceRoot,n),'new '+n);}
 await writeFile(engine,'<html>sonic-v2</html>');await writeFile(join(target,'data.json'),'secret local');
 const args={vault,sourceRoot,engine,backupRoot};
 const {plan}=await installSonic(args);
 assert.equal(plan['sonic-engine.html'].before,null);
 await assert.rejects(installSonic({...args,apply:true,expected:{}}));
 const expected=plan;
 await writeFile(join(sourceRoot,'main.js'),'changed after approval');
 await assert.rejects(installSonic({...args,apply:true,expected}),/Empreintes/);
 await writeFile(join(sourceRoot,'main.js'),'new main.js');
 const result=await installSonic({...args,apply:true,expected});
 assert.equal(await readFile(join(result.backup,'main.js'),'utf8'),'old main.js');
 assert.equal(await readFile(join(target,'data.json'),'utf8'),'secret local');
 assert.equal(await readFile(join(target,'sonic-engine.html'),'utf8'),'<html>sonic-v2</html>');
 await assert.rejects(installSonic({...args,apply:true,expected}));
 }finally{await rm(root,{recursive:true,force:true});}
});
