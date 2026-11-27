import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,categories,searchCatalog,appendTrack} from '../src/library.js';
test('catalogue stable et complet',()=>{assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length);assert.ok(catalog.length>=35);for(const e of catalog){assert.ok(e.code&&e.source&&e.license);assert.ok(['track','modifier'].includes(e.kind));if(e.kind==='track')assert.ok(e.code.startsWith('$:'));}});
test('recherche et catégories',()=>{assert.ok(categories.includes('Boucles'));assert.ok(searchCatalog('Boucles','ambient').length===1);assert.ok(searchCatalog('Tout','zzzz').length===0);assert.ok(searchCatalog('Samples').every(x=>x.requires.includes('sample-bank')));});
test('ajout conserve le morceau et refuse un effet isolé',()=>{const old='setcpm(120/4)\n$: note("c2")';const fragment='$: note("g2")';const next=appendTrack(old,fragment);assert.ok(next.startsWith('setcpm(120/4);'));assert.ok(next.includes('note("c2")'));assert.ok(next.includes('note("g2")'));assert.ok(!next.includes('$:'));assert.throws(()=>appendTrack(old,'.room(.3)'));assert.throws(()=>appendTrack('x'.repeat(12000),fragment));});

import {simpleTracks,insertModifier} from '../src/library.js';
test('effet ciblé, conservation du reste et refus des pistes complexes',()=>{const old='setcps(0.5)\n$: note("c2").s("sine")\n$: note("g3")';const target=simpleTracks(old)[0];assert.equal(insertModifier(old,target,'.lpf(800)'),old.replace('.s("sine")','.s("sine").lpf(800)'));assert.throws(()=>insertModifier(old.replace('c2','d2'),target,'.lpf(800)'));assert.throws(()=>insertModifier(old,target,'.unknown()'));assert.equal(simpleTracks('$: note("c2")\n .s("sine")').length,0);});

test('assemblage natif multiligne, tempo et commentaire terminal',()=>{
 const old='setcps(120/240)\nstack(\n note("c4 e4"),\n note("g4")\n) // garder';
 const next=appendTrack(old,'$: note("c2").gain(.1)');
 assert.equal(next,'setcps(120/240);\nstack(\nstack(\n note("c4 e4"),\n note("g4")\n) // garder\n,\nnote("c2").gain(.1)\n)');
 assert.throws(()=>appendTrack(old,'setcps(1)\nnote("c2")'),/tempo/);
 assert.throws(()=>appendTrack(old,'note("c2"); note("g2")'),/complexe/);
 assert.throws(()=>appendTrack(old,'note("c2"'),/incomplète/);
});

import {validateGeneratedCode,formatGeneratedCode} from '../src/compat.js';
test('Mother : grammaire restreinte, sans exécution',()=>{
 const code='setcps(120/240)\nstack(note("c4 e4").s("sine").gain(.1),note("c2").lpf(800))';
 assert.equal(validateGeneratedCode(code),code);
 for(const invalid of ['note(fetch("x"))','note("c4").unknown(1)','note("c4");note("e4")','note("c4").gain(x)','note("c4").gain(1,2)','note("c4").gain(1+2)','note("c4").gain(\x601\x60)','$: note("c4")','stack()','note("c4"'])assert.throws(()=>validateGeneratedCode(invalid));
});
test('Mother : formatage sans changement des notes ou effets',()=>{
 const source='stack(note("c4  e4").gain(.1),note("c2").s("sine"))';
 const expected='stack(\n  note("c4  e4").gain(.1),\n\n  note("c2").s("sine")\n)';
 assert.equal(formatGeneratedCode(source),expected);
 assert.equal(formatGeneratedCode(expected),expected);
 const comment='stack(note("c4"), // basse\nnote("c2"))';
 assert.equal(formatGeneratedCode(comment),comment);
});

import {catalog as sourceCatalog} from '../strudel/index.js';
test('la bibliothèque UI utilise la source Strudel unique',()=>{assert.equal(catalog,sourceCatalog);assert.equal(catalog.length,53);for(const category of categories)assert.ok(searchCatalog(category).every(e=>e.category===category));});

import {catalogPage} from '../src/library.js';
test('pagination bornée même avec 100000 fragments',()=>{const entries=Array.from({length:100000},(_,id)=>({id}));const first=catalogPage(entries);assert.equal(first.entries.length,30);assert.equal(first.pages,3334);assert.equal(catalogPage(entries,99999).entries.length,10);assert.equal(catalogPage(entries,-1).page,0);assert.deepEqual(catalogPage([],9).entries,[]);});

import {catalogReferences} from '../src/library.js';
test('références Mother : recherche française, provenance, budget et exclusion samples',()=>{const refs=catalogReferences('Ajoute une basse acid',1500);assert.ok(refs.some(r=>r.source.includes('bass-acid')));assert.ok(refs.length<=3);assert.ok(refs.every(r=>r.license&&r.source.startsWith('builtin:strudel/')));assert.deepEqual(catalogReferences('zzzz'),[]);assert.deepEqual(catalogReferences('basse',100),[]);});

test('Profil harmonique : gamme et accords littéraux uniquement',()=>{
 for(const code of ['n("0 2 4 7").scale("C4:minor").s("triangle")','chord("<Cm7 Fm7 G7>").voicing().s("triangle")','stack(chord("Cm7").voicing(),n("0 2").scale("C:minor"))'])assert.equal(validateGeneratedCode(code),code);
 for(const code of ['chord(fetch("x")).voicing()','n("0").scale(globalThis.x)','n("0").scale(7)','chord("Cm7").voicing(x=>x)','chord("Cm7").voicing().constructor("x")','note("c4").every(4,"ply 2")'])assert.throws(()=>validateGeneratedCode(code));
});

test('Profil rythmique : arp, ply, dec et cut sans callbacks',()=>{for(const code of ['note("[c4,e4,g4]").arp("0 1 2 1").s("triangle")','note("c4").ply(4).dec(.1).cut(1)'])assert.equal(validateGeneratedCode(code),code);for(const code of ['note("c4").arp(x=>x)','note("c4").ply(1000000)','note("c4").cut(1.5)','note("c4").every(4,"ply 2")'])assert.throws(()=>validateGeneratedCode(code));});

test('LFO : modulation bornée, sans exécution ni accès libre',()=>{for(const code of ['note("c2").lpf(sine.range(200,3000).slow(4))','note("c4").pan(cosine.range(0,1).fast(2))','note("c4").gain(sine.range(.05,.2).slow(2))'])assert.equal(validateGeneratedCode(code),code);for(const code of ['note("c4").lpf(sine.range(0,3000).slow(4))','note("c4").pan(sine.range(1,0).slow(2))','note("c4").gain(sine.range(0,2).slow(1))','note("c4").pan(sine.range(0,1).slow(1000))','note("c4").pan(sine.range(0,1).slow(2).constructor("x"))','note("c4").scale(sine.range(0,1).slow(2))','note("c4").pan(sine.range(fetch("x"),1).slow(2))'])assert.throws(()=>validateGeneratedCode(code));});

test('Synthèse : paramètres numériques et modulation bornés',()=>{for(const code of ['note("c2").lpf(800).lpq(6).shape(.3)','note("c4").s("sine").fm(2).fmh(1.5)','note("c4").hpf(400).hpq(2)','note("c4").fm(sine.range(0,4).slow(2))'])assert.equal(validateGeneratedCode(code),code);for(const code of ['note("c4").fm(100)','note("c4").shape("1 2")','note("c4").lpq(0)','note("c4").fmh(0)','note("c4").shape(sine.range(0,1).slow(2))','note("c4").fm(fetch("x"))'])assert.throws(()=>validateGeneratedCode(code));});

test('Banque percussions autonome : dix recettes sans samples',()=>{const drums=searchCatalog('Percussions');assert.equal(drums.length,10);for(const e of drums){assert.deepEqual(e.requires,[]);validateGeneratedCode(e.code.replace(/^\$:\s*/,''));}});

test('ajouts répétés : stack nu aplati, groupe transformé préservé',()=>{let code='note("c4")';for(let i=0;i<30;i++)code=appendTrack(code,'note("g4")');assert.equal((code.match(/stack\(/g)||[]).length,1);validateGeneratedCode(code);const group='stack(note("c4"),note("e4")).slow(2)';assert.ok(appendTrack(group,'note("g4")').includes(group));const nested='stack(note("c4"),stack(note("e4"),note("g4")))';assert.equal((appendTrack(nested,'note("a4")').match(/stack\(/g)||[]).length,1);});
