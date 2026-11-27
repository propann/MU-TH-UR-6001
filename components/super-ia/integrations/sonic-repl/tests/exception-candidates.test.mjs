import test from 'node:test';import assert from 'node:assert/strict';import {exceptionRecipe,exceptionCandidates} from '../scripts/exception-candidates.mjs';import {validateGeneratedCode} from '../src/compat.js';
test('trois exceptions isolées et validées statiquement',()=>{for(const c of exceptionCandidates){assert.notEqual(c.before,c.after);assert.equal(exceptionRecipe({id:c.id,code:c.before}).code,c.after);validateGeneratedCode(c.after);assert.throws(()=>exceptionRecipe({id:c.id,code:'changed'}));}assert.equal(exceptionRecipe({id:'other',code:'x'}).code,'x');});

import {nativeRecipe} from '../scripts/native-recipe.mjs';
test('Native V3 intègre exactement les trois candidats audio validés',()=>{for(const c of exceptionCandidates){const migrated=nativeRecipe(c.before);assert.equal(migrated.code,c.after);assert.equal(migrated.changes.at(-1).kind,'exception');assert.equal(nativeRecipe(c.after).changes.length,0);}});
