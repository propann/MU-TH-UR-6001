import test from 'node:test';import assert from 'node:assert/strict';import {compileNativePattern} from '../scripts/native-pattern-compiler.mjs';
test('compilateur : ordre des appels et callback différé, sans eval',()=>{
 const calls=[];const p={n(){calls.push('n');return this;},scale(x){assert.equal(x,p);calls.push('scale');return this;},off(n,cb){calls.push(n);return cb(this);},add(n){calls.push(n);return this;}};
 const env={mini:{mini(x){calls.push(x);return p;}},core:{}};
 assert.equal(compileNativePattern('n("0 2").scale("C4:minor").off(1/8,x=>x.add(7))',env),p);
 assert.deepEqual(calls,['0 2','n','C4:minor','scale',.125,7]);
 assert.throws(()=>compileNativePattern('n("0").constructor("x")',env));
});
