import test from 'node:test';
import assert from 'node:assert/strict';
import {searchCatalog} from '../src/library.js';

test('recherche insensible aux accents : arpege = arpège',()=>{
 const a=searchCatalog('Tout','arpege').map(e=>e.id);
 const b=searchCatalog('Tout','arpège').map(e=>e.id);
 assert.deepEqual(a,b);
 assert.ok(a.includes('arp'),'arpège trouvé sans accent : '+a.join(','));
 assert.ok(searchCatalog('Tout','BASSE').length>0,'majuscules aussi');
 assert.equal(searchCatalog('Sons','').length, searchCatalog('Sons').length,'requête vide = toute la catégorie');
});
