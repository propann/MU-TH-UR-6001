import {exceptionCandidates} from './exception-candidates.mjs';
// Migration déterministe du corpus historique, sans exécution.
export function nativeRecipe(code){
 const changes=[];
 let next=code.replace(/(\.scale\((["'])[^"'\n:]+:)(harmonicMinor|minorPentatonic|phrygianDominant)(\2\))/g,(_,prefix,quote,name,suffix)=>{const to={harmonicMinor:'harmonic:minor',minorPentatonic:'minor:pentatonic',phrygianDominant:'phrygian:dominant'}[name];changes.push({kind:'scale',from:name,to});return prefix+to+suffix;});
 // Uniquement les progressions littérales de ce corpus, sans réécrire les autres chaînes.
 next=next.replace(/\bchord\((["'])([A-Za-z0-9#<> /.*^+\-]+)\1\)\.voicing\(\)/g,(whole,quote,pattern)=>{
  const converted=pattern.replace(/\b([A-G][#b]?)maj([79])\b/g,'$1^$2').replace(/\bG7sus4\b/g,'G7sus');
  changes.push({kind:'voicing',from:pattern,to:converted,dictionary:'ireal'});
  return 'chord('+quote+converted+quote+').dict("ireal").voicing()';
 });
 const exception=exceptionCandidates.find(x=>x.before===next);
 if(exception){changes.push({kind:'exception',from:next,to:exception.after,reason:exception.reason});next=exception.after;}
 return {code:next,changes};
}
