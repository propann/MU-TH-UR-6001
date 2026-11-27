import {nativeRecipe} from './native-recipe.mjs';
import {semanticCandidate} from './semantic-candidates.mjs';
export function nativeEdition(row,edition='native-v3'){
 const base=nativeRecipe(row.code);
 if(edition==='native-v3')return base;
 if(edition!=='native-v4')throw Error('Édition inconnue');
 const candidate=semanticCandidate(row);
 return candidate?{code:candidate.after,changes:[...base.changes,{kind:'semantic',from:base.code,to:candidate.after,reason:candidate.reason}]}:base;
}
