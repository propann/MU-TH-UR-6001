import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {semanticCandidate} from '../scripts/semantic-candidates.mjs';
import {validateGeneratedCode} from '../src/compat.js';
const {rows}=JSON.parse(await readFile(new URL('../strudel/imports/drive-candidates.json',import.meta.url),'utf8'));
test('22 candidats isolés, corpus V3 intact, objets non autorisés en production',()=>{
 const candidates=rows.map(semanticCandidate).filter(Boolean);
 assert.equal(candidates.length,22);
 assert.equal(candidates.filter(x=>x.after.includes('.add({note:')).length,21);
 for(const x of candidates){assert.notEqual(x.before,x.after);validateGeneratedCode(x.before);if(x.after.includes('.add({note:'))assert.throws(()=>validateGeneratedCode(x.after));else validateGeneratedCode(x.after);}
 assert.match(candidates.find(x=>x.id==='drive-v4-1-93').after,/gain\("\.4 \.56 \.4 \.64"\)/);
});
