import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {semanticCandidate} from '../scripts/semantic-candidates.mjs';
import {validateGeneratedCode} from '../src/compat.js';
const {rows}=JSON.parse(await readFile(new URL('../strudel/imports/drive-candidates.json',import.meta.url),'utf8'));
test('22 candidats isolés, corpus V3 intact, objets note bornés',()=>{
 const candidates=rows.map(semanticCandidate).filter(Boolean);
 assert.equal(candidates.length,22);
 assert.equal(candidates.filter(x=>x.after.includes('.add({note:')).length,21);
 for(const x of candidates){assert.notEqual(x.before,x.after);validateGeneratedCode(x.before);validateGeneratedCode(x.after);}
 assert.match(candidates.find(x=>x.id==='drive-v4-1-93').after,/gain\("\.4 \.56 \.4 \.64"\)/);
});

test('add objet strict : un seul champ note numérique borné',()=>{
 for(const a of ['{note:7}','{note:-24}','{note:.15}','{note:24}'])validateGeneratedCode('note("c4").off(1/8,x=>x.add('+a+'))');
 for(const a of ['{note:25}','{note:-25}','{note:7,gain:1}','{note:7,note:8}','{__proto__:7}','{["note"]:7}','{note:foo}','{note:1+2}','{note:"7"}','{note:{note:7}}','{...x}'])assert.throws(()=>validateGeneratedCode('note("c4").off(1/8,x=>x.add('+a+'))'),a);
});
