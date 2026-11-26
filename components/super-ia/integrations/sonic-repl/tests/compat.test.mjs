import test from 'node:test';
import assert from 'node:assert/strict';
import {playbackCode} from '../src/compat.js';
test('expression native intacte',()=>{const s='stack(note("c4"),note("g4"))';assert.equal(playbackCode(s),s);});
test('pistes historiques et tempo',()=>{const s='setcps(120/240)\n$: note("c2").s("sine")\n$: note("c4")\n .gain(.1)';assert.equal(playbackCode(s),'setcps(120/240);\nstack(\nnote("c2").s("sine"),\nnote("c4")\n.gain(.1)\n)');});
test('expression initiale et ajout catalogue',()=>assert.match(playbackCode('note("c4")\n$: note("c2")'),/stack\(\nnote\("c4"\),\nnote\("c2"\)/));
test('refus des formes ambiguës',()=>assert.throws(()=>playbackCode('$: note("c4")\nlet x=2'),/complexes/));
