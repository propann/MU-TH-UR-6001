import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGeneratedCode} from '../src/compat.js';
test('struct : masque littéral et rythme euclidien',()=>{
 for(const mask of ['x(5,8)','~ x ~ [~ x]','x*8?0.4']){const code='note("c3").struct("'+mask+'")';assert.equal(validateGeneratedCode(code),code);}
 for(const code of ['note("c3").struct(fetch("x"))','note("c3").struct("'+ 'x'.repeat(257)+'")','note("c3").struct("hello")','note("c3").struct(3)'])assert.throws(()=>validateGeneratedCode(code));
});
test('add : nombre signé borné, jamais expression libre',()=>{
 for(const n of ['12','-12','.15','0']){const code='note("c3").add('+n+')';assert.equal(validateGeneratedCode(code),code);}
 for(const n of ['25','-25','1+2','rand','"7"','fetch("x")'])assert.throws(()=>validateGeneratedCode('note("c3").add('+n+')'));
});
