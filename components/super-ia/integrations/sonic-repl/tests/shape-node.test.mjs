import test from 'node:test';
import assert from 'node:assert/strict';
import {shapeCurve,createShapeNode} from '../src/shape-node.js';
test('shape : identité à zéro, symétrie, monotonie, zéro et saturation',()=>{
 for(const a of [0,.3,.8]){const c=shapeCurve(a);assert.equal(c[0],-1);assert.equal(c[2048],0);assert.equal(c[4096],1);for(let i=0;i<c.length;i++){assert.ok(Number.isFinite(c[i]));assert.ok(Math.abs(c[i]+c[4096-i])<1e-6);if(i)assert.ok(c[i]>=c[i-1]);}assert.ok(Math.abs(c[2560]-(1+2*a/(1-a))*.25/(1+2*a/(1-a)*.25))<1e-6);}
 assert.equal(shapeCurve(0)[2560],.25);assert.ok(shapeCurve(.8)[2560]>shapeCurve(.3)[2560]);for(const x of [-1,1,NaN,Infinity])assert.throws(()=>shapeCurve(x));
});
test('shape : noeud natif avec courbe, sans worklet',()=>{const node={};assert.equal(createShapeNode({createWaveShaper:()=>node},.3),node);assert.equal(node.curve.length,4097);});
