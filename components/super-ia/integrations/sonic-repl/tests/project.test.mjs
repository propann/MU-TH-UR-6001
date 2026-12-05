import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,normalizeProject,compileProject,projectFingerprint,applyProjectChanges,encodeProject,decodeProject} from '../src/project.js';

test('trois partitions, tempo unique et aller-retour sans perte',()=>{
 const p=newProject('note("c4").gain(.1)',120);
 const next=applyProjectChanges(p,projectFingerprint(p),[{partitionId:'02',code:'note("c2").gain(.12)'},{partitionId:'03',code:'note("g4").gain(.08)'}]);
 assert.deepEqual(next.scores.map(s=>s.id),['01','02','03']);
 assert.equal(next.scores[0].code,p.scores[0].code);
 const code=compileProject(next);
 assert.equal(code.match(/setcps/g).length,1);
 for(const note of ['c4','c2','g4'])assert.ok(code.includes('note("'+note+'")'));
 assert.deepEqual(decodeProject(encodeProject(next)),next);
});
test('conflit et lot invalide : aucun changement partiel',()=>{
 const p=newProject('note("c4")');
 const snapshot=projectFingerprint(p);
 assert.throws(()=>applyProjectChanges(p,snapshot,[{partitionId:'02',code:'note("c2")'},{partitionId:'03',code:'fetch("x")'}]));
 assert.equal(p.scores[1].code,'');
 assert.throws(()=>applyProjectChanges({...p,bpm:140},snapshot,[{partitionId:'02',code:'note("c2")'}]),/modifié/);
 assert.throws(()=>applyProjectChanges(p,snapshot,[{partitionId:'02',code:'note("c2")'},{partitionId:'02',code:'note("g2")'}]),/dupliquée/);
 assert.throws(()=>applyProjectChanges(p,snapshot,[{partitionId:'03',code:''}]));
 assert.equal(projectFingerprint({...p,active:'02'}),snapshot);
});
test('tempo local interdit, audition temporaire sans mutation',()=>{
 const p=newProject('note("c4")');
 assert.throws(()=>applyProjectChanges(p,projectFingerprint(p),[{partitionId:'02',code:'setcps(1)\nnote("c2")'}]),/Tempo global/);
 const before=encodeProject(p);
 assert.match(compileProject(p,{muted:['01']}),/gain\(0\)/);
 assert.equal(encodeProject(p),before);
 assert.throws(()=>normalizeProject({...p,bpm:NaN}));
 assert.throws(()=>normalizeProject({...p,scores:[p.scores[0],p.scores[0],p.scores[2]]}));
});

test('orbits distincts, racks manuels et rédaction IA sans modification FX',()=>{
 const p=newProject('note("c4").gain(.1)');p.scores[0].fx={room:.3,pan:.2};p.scores[1].fx={delay:.2};
 const next=applyProjectChanges(p,projectFingerprint(p),[{partitionId:'02',code:'note("c2")'}]);
 const code=compileProject(next);assert.match(code,/\.orbit\(1\)\.pan\(0\.2\)\.room\(0\.3\)/);assert.match(code,/\.orbit\(2\)\.delay\(0\.2\)/);assert.equal(next.scores[0].code,p.scores[0].code);assert.deepEqual(next.scores.map(s=>s.fx),p.scores.map(s=>s.fx));
 assert.throws(()=>applyProjectChanges(next,projectFingerprint(next),[{partitionId:'01',fx:{room:null}}]),/rédaction/);
 assert.throws(()=>applyProjectChanges(next,projectFingerprint(next),[{partitionId:'02',code:'note("c3")',fx:{gain:0}}]),/rédaction/);
});

import {importScoreFragment} from '../src/compat.js';
import {catalog} from '../src/library.js';
test('Catalogue historique : tous les fragments musicaux deviennent des partitions natives',()=>{for(const entry of catalog.filter(e=>e.kind==='track')){const code=importScoreFragment(entry.code);assert.ok(!/^\s*\$:/m.test(code));assert.doesNotThrow(()=>compileProject(newProject(code)));}assert.throws(()=>importScoreFragment('setcps(1)\nnote("c4")'),/Tempo global/);});
