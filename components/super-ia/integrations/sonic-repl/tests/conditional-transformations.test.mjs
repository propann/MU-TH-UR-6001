import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGeneratedCode} from '../src/compat.js';
test('transformations conditionnelles : chaînes musicales bornées',()=>{
 for(const s of ['off(1/16,x=>x.add(12).s("triangle").gain(.35))','every(4,x=>x.rev())','sometimes(x=>x.add(-12))','rarely(x=>x.ply(4))','lastOf(4,x=>x.fast(2))','every(2,x=>x.rarely(y=>y.ply(2)))']){const code='note("c3").'+s;assert.equal(validateGeneratedCode(code),code);}
});
test('transformations : refus accès arbitraires, captures, blocs et amplification',()=>{
 for(const s of ['off(1/0,x=>x.rev())','off(1/128,x=>x.rev())','every(2.5,x=>x.rev())','every(100,x=>x.rev())','every(2,x=>fetch("x"))','every(2,x=>x.constructor("x"))','every(2,x=>x["rev"]())','every(2,x=>{return x.rev()})','every(2,x=>y.rev())','every(2,x=>x.fast(100))','every(2,x=>x.gain(globalThis.x))','every(2,x=>x.every(2,y=>y.every(2,p=>p.rev())))'])assert.throws(()=>validateGeneratedCode('note("c3").'+s),s);
});
