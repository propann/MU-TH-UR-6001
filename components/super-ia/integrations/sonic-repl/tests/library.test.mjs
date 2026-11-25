import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,categories,searchCatalog,appendTrack} from '../src/library.js';
test('catalogue stable et complet',()=>{assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length);assert.ok(catalog.length>=35);for(const e of catalog){assert.ok(e.code&&e.source&&e.license);assert.ok(['track','modifier'].includes(e.kind));if(e.kind==='track')assert.ok(e.code.startsWith('$:'));}});
test('recherche et catégories',()=>{assert.ok(categories.includes('Boucles'));assert.ok(searchCatalog('Boucles','ambient').length===1);assert.ok(searchCatalog('Tout','zzzz').length===0);assert.ok(searchCatalog('Samples').every(x=>x.requires.includes('sample-bank')));});
test('ajout conserve le morceau et refuse un effet isolé',()=>{const old='setcpm(120/4)\\n$: note("c2")';const fragment='$: note("g2")';assert.equal(appendTrack(old,fragment),old+'\n\n'+fragment);assert.throws(()=>appendTrack(old,'.room(.3)'));assert.throws(()=>appendTrack('x'.repeat(12000),fragment));});
