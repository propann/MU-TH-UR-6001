import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleBank,sampleSoundName} from '../src/sample-bank.js';
import {resolveAliases} from '../src/instrument-aliases.js';
import {noteToMidi,valueToMidi} from '../node_modules/superdough/util.mjs';
const id='az_'+'a'.repeat(64);
test('piano C3 : banque native distincte du sample percussion',()=>{assert.deepEqual(sampleBank(id,'c3'),{c3:['azoth:'+id]});assert.deepEqual(sampleBank(id),['azoth:'+id]);assert.notEqual(sampleSoundName(id,'c3'),sampleSoundName(id));assert.throws(()=>sampleBank(id,'c2'));assert.equal(resolveAliases('note("c3").s("piano")',{piano:id+'_c3'}),'note("c3").s("'+id+'_c3")');assert.throws(()=>resolveAliases('s("piano")',{piano:id}));});
test('convention réelle SuperDough : C3=48, C4=60, octave double',()=>{assert.equal(noteToMidi('c3'),48);assert.equal(noteToMidi('c4'),60);assert.equal(2**((noteToMidi('c4')-noteToMidi('c3'))/12),2);assert.ok(Math.abs(valueToMidi({freq:130.812782},36)-48)<1e-5);});
