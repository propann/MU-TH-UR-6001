import test from 'node:test';
import assert from 'node:assert/strict';
import {tracks,changeEffect,addEffect,scan,trackAnnotations} from '../src/track-editor.js';
const code='// note("fake")\nstack(\n note("c2").s("sine").gain(.1),\n note("c4").s("triangle").gain(.2)\n)';
test('deux pistes dans stack, commentaires ignorés',()=>assert.equal(tracks(code).length,2));
test('slider ne modifie que la piste choisie',()=>assert.equal(changeEffect(code,tracks(code)[1],'gain',.3),code.replace('gain(.2)','gain(0.3)')));
test('effet avant la virgule',()=>assert.equal(addEffect(code,tracks(code)[0],'.lpf(800)'),code.replace('gain(.1),','gain(.1).lpf(800),')));
test('refus doublon et modulation',()=>{assert.throws(()=>addEffect(code,tracks(code)[0],'.gain(.3)'));const s='note("c4").gain("0.1 0.2")';assert.throws(()=>changeEffect(s,tracks(s)[0],'gain',.3));});
test('coloration conserve exactement le texte',()=>assert.equal(scan(code).map(t=>t.text).join(''),code));

test('annotations : instruments et effets réels, sans modifier le texte',()=>{
 const before=code;
 const labels=trackAnnotations(code);
 assert.deepEqual(labels.map(x=>x.label),['Piste 1 / sine / gain','Piste 2 / triangle / gain']);
 assert.equal(labels[0].start,tracks(code)[0].start);
 assert.equal(code,before);
 assert.equal(trackAnnotations('// note("fake")').length,0);
});

import {mixPlayback} from '../src/mixer.js';
test('mixeur audition non destructive, mute et solo',()=>{
 const original='stack(note("c4").gain(.1),note("c2").gain(.2))';
 assert.equal(mixPlayback(original,new Set([0]),null),'stack(note("c4").gain(0),note("c2").gain(.2))');
 assert.equal(mixPlayback(original,new Set(),0),'stack(note("c4").gain(.1),note("c2").gain(0))');
 assert.equal(mixPlayback(original,new Set(),null),original);
 assert.throws(()=>mixPlayback(original,new Set([4]),null));
 assert.throws(()=>mixPlayback('note("c4").gain("0.1 0.2")',new Set([0]),null));
});
