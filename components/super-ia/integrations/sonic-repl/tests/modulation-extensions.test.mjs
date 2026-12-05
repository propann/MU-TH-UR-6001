import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGeneratedCode} from '../src/compat.js';
test('pan aléatoire et LFO sans vitesse explicite',()=>{
 for(const code of ['note("c3").pan(rand)','note("c3").pan(sine.range(.2,.8))','note("c3").pan(cosine.range(.2,.8).slow(2))'])assert.equal(validateGeneratedCode(code),code);
 for(const code of ['note("c3").gain(rand)','note("c3").pan(rand.constructor("x"))','note("c3").pan(rand())','note("c3").pan(sine.range(0,2))','note("c3").pan(sine.range(0,1).constructor("x"))'])assert.throws(()=>validateGeneratedCode(code));
});
test('off : fractions bornées avec numérateur entier supérieur à un',()=>{
 const code='note("c3").off(3/16,x=>x.rev())';assert.equal(validateGeneratedCode(code),code);
 for(const x of ['3','3/2','1/128','1.5/16','3/0'])assert.throws(()=>validateGeneratedCode('note("c3").off('+x+',x=>x.rev())'));
});
