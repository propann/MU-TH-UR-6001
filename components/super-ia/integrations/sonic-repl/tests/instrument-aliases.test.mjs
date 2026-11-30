import test from 'node:test';
import assert from 'node:assert/strict';
import {requiredAliases,resolveAliases} from '../src/instrument-aliases.js';
const id='az_'+'a'.repeat(64),mapping={bd:id,hh:id};
test('alias : uniquement littéraux sonores, conservation de la mini notation',()=>{const code='stack(s("bd*4 [~ hh]"),note("bd").s("sine")) // sd';assert.deepEqual(requiredAliases(code),['bd','hh']);assert.equal(resolveAliases(code,mapping),'stack(s("'+id+'*4 [~ '+id+']"),note("bd").s("sine")) // sd');});
test('alias : absence ou identifiant non valide interdit',()=>{assert.throws(()=>resolveAliases('s("cp")',mapping));assert.throws(()=>resolveAliases('s("bd")',{bd:'fake'}));assert.deepEqual(requiredAliases('s("bd-other").gain(.1)'),[]);});
