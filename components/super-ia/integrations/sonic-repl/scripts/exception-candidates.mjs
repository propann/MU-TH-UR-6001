// Candidats ciblés, non activés par défaut. Correspondance exacte du texte source.
export const exceptionCandidates=Object.freeze([
  {
    "id": "drive-v1-2-17",
    "before": "note(\"d2 f2 a2 c3 g2 b2 d3 f3 c2 e2 g2 b2 a1 c#2 e2 g2\")/2.s(\"triangle\").lpf(500).decay(.3).sustain(.2)",
    "after": "note(\"d2 f2 a2 c3 g2 b2 d3 f3 c2 e2 g2 b2 a1 c#2 e2 g2\").slow(2).s(\"triangle\").lpf(500).decay(.3).sustain(.2)",
    "reason": "Interprétation explicite de /2 comme ralentissement par deux"
  },
  {
    "id": "drive-v2-2-33",
    "before": "note(\"c2 c3 g2 eb2 c2 bb1 c3 [g2 eb2]\").s(\"sawtooth\").lpf(sine.range(200,3200).slow(4)).lpq(13).decay(.11).sustain(.05).shape(.55)",
    "after": "note(\"c2 c3 g2 eb2 c2 bb1 c3 [g2 eb2]\").s(\"sawtooth\").lpf(sine.range(200,3200).slow(4)).lpq(12).decay(.11).sustain(.05).shape(.55)",
    "reason": "Résonance limitée au profil Mother, modification sonore volontaire"
  },
  {
    "id": "drive-v4-1-93",
    "before": "stack(s(\"bd*4\").lpf(180).gain(1.1), s(\"~ sd ~ sd\").room(.35).gain(.9), s(\"hh*8\").gain(\".5 .7 .5 .8\").pan(sine.range(.3,.7)))",
    "after": "stack(s(\"bd*4\").lpf(180).gain(1.1), s(\"~ sd ~ sd\").room(.35).gain(.9), s(\"hh*8\").gain(\".5 .7 .5 .8\").pan(sine.range(.3,.7))).gain(.8)",
    "reason": "Marge de niveau candidate ; vérifier le mixage et les crêtes sur plusieurs cycles"
  }
].map(Object.freeze));
export function exceptionRecipe(row){const c=exceptionCandidates.find(x=>x.id===row.id);if(!c)return row;if(row.code!==c.before)throw Error('Source exception modifiée : '+row.id);return {...row,code:c.after};}
