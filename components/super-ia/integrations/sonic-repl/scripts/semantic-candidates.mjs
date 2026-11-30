import {nativeRecipe} from './native-recipe.mjs';
// Candidats V4 isolés : aucune activation ni modification du corpus V3.
const ids=new Set(["drive-v1-2-14","drive-v1-3-2","drive-v1-3-3","drive-v1-3-4","drive-v1-3-7","drive-v1-3-8","drive-v1-3-9","drive-v1-3-11","drive-v2-2-34","drive-v2-3-34","drive-v2-3-59","drive-v3-3-65","drive-v3-3-66","drive-v3-3-92","drive-v5-3-94","drive-v5-3-95","drive-v5-3-96","drive-v5-3-99","drive-v5-3-100","drive-v5-3-101","drive-v5-3-103"]);
export function semanticCandidate(row){
 const before=nativeRecipe(row.code).code;
 if(ids.has(row.id)){
  const after=before.replace(/\.add\((12|7|4|\.15)\)/g,'.add({note:$1})');
  if(after===before||/\.add\((?!\{note:)/.test(after))throw Error('Source de transposition inattendue '+row.id);
  return {id:row.id,before,after,reason:'Interprétation chromatique en demi-tons, à écouter'};
 }
 if(row.id==='drive-v4-1-93'){
  const expected="stack(s(\"bd*4\").lpf(180).gain(1.1), s(\"~ sd ~ sd\").room(.35).gain(.9), s(\"hh*8\").gain(\".5 .7 .5 .8\").pan(sine.range(.3,.7))).gain(.8)";
  if(before!==expected)throw Error('Source Motorik inattendue');
  return {id:row.id,before,after:"stack(s(\"bd*4\").lpf(180).gain(.88), s(\"~ sd ~ sd\").room(.35).gain(.72), s(\"hh*8\").gain(\".4 .56 .4 .64\").pan(sine.range(.3,.7)))",reason:'Atténuation par voix, conservation des proportions'};
 }
 return null;
}
