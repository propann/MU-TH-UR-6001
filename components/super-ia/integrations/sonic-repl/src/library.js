export const catalog = [
  {
    "id": "bass-sub",
    "category": "Sons",
    "title": "Sub bass",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"c2 ~ c2 g1\").s(\"sine\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "bass-acid",
    "category": "Sons",
    "title": "Basse acide",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"c2 eb2 [g2 c2] ~\").s(\"sawtooth\").gain(.12).lpf(700)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "lead",
    "category": "Sons",
    "title": "Lead triangle",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"c4 eb4 g4 bb4\").s(\"triangle\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "pad",
    "category": "Sons",
    "title": "Pad doux",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"<[c4,eb4,g4] [ab3,c4,eb4]>\").s(\"sine\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "arp",
    "category": "Sons",
    "title": "Arpège",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"c4 eb4 g4 c5\").s(\"triangle\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "square",
    "category": "Sons",
    "title": "Pixel lead",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"c4 ~ g4 eb4\").s(\"square\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "pulse",
    "category": "Sons",
    "title": "Impulsion grave",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"c1*4\").s(\"sine\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "house",
    "category": "Boucles",
    "title": "House / 122",
    "kind": "track",
    "requires": [],
    "description": "Boucle originale multicouche, sans sample externe ; tempo indicatif dans le titre.",
    "code": "$: note(\"c2 [~ c2] eb2 g2\").s(\"triangle\").gain(.12)\n$: note(\"c1*4\").s(\"sine\").decay(.09).sustain(0).gain(.18)\n$: note(\"[~ c5]*4\").s(\"triangle\").decay(.04).sustain(0).gain(.035)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "techno",
    "category": "Boucles",
    "title": "Techno / 132",
    "kind": "track",
    "requires": [],
    "description": "Boucle originale multicouche, sans sample externe ; tempo indicatif dans le titre.",
    "code": "$: note(\"c2*4\").s(\"sawtooth\").gain(.12).lpf(700)\n$: note(\"c1*4\").s(\"sine\").decay(.08).sustain(0).gain(.18)\n$: note(\"c5*8\").s(\"square\").hpf(2500).decay(.025).sustain(0).gain(.025)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "ambient",
    "category": "Boucles",
    "title": "Ambient / 72",
    "kind": "track",
    "requires": [],
    "description": "Boucle originale multicouche, sans sample externe ; tempo indicatif dans le titre.",
    "code": "$: note(\"<[c3,g3] [ab3,eb4] [f3,c4] [g3,d4]>\").s(\"sine\").gain(.12)\n$: note(\"<c2 ab1 f1 g1>\").s(\"sine\").gain(.09)\n$: note(\"~ g4 ~ eb5\").s(\"triangle\").room(.3).gain(.045)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "break",
    "category": "Boucles",
    "title": "Broken beat / 105",
    "kind": "track",
    "requires": [],
    "description": "Boucle originale multicouche, sans sample externe ; tempo indicatif dans le titre.",
    "code": "$: note(\"c2 ~ [c2 c2] eb2\").s(\"triangle\").gain(.12)\n$: note(\"c1 ~ [c1 c1] ~\").s(\"sine\").decay(.07).sustain(0).gain(.16)\n$: note(\"~ c5 ~ c5\").s(\"triangle\").decay(.035).sustain(0).gain(.06)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "dub",
    "category": "Boucles",
    "title": "Dub / 78",
    "kind": "track",
    "requires": [],
    "description": "Boucle originale multicouche, sans sample externe ; tempo indicatif dans le titre.",
    "code": "$: note(\"c2 ~ ~ g1\").s(\"sine\").gain(.12)\n$: note(\"[~ [g3,c4]]*4\").s(\"triangle\").decay(.1).sustain(0).delay(.25).gain(.07)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "minimal",
    "category": "Boucles",
    "title": "Minimal / 116",
    "kind": "track",
    "requires": [],
    "description": "Boucle originale multicouche, sans sample externe ; tempo indicatif dans le titre.",
    "code": "$: note(\"c3(3,8)\").s(\"triangle\").gain(.12)\n$: note(\"c1*4\").s(\"sine\").decay(.07).sustain(0).gain(.15)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "chip",
    "category": "Boucles",
    "title": "Chiptune / 140",
    "kind": "track",
    "requires": [],
    "description": "Boucle originale multicouche, sans sample externe ; tempo indicatif dans le titre.",
    "code": "$: note(\"c4 g4 eb4 [g4 bb4]\").s(\"square\").gain(.12)\n$: note(\"c2 g2 eb2 bb2\").s(\"triangle\").gain(.07)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "lofi",
    "category": "Boucles",
    "title": "Lo-fi / 84",
    "kind": "track",
    "requires": [],
    "description": "Boucle originale multicouche, sans sample externe ; tempo indicatif dans le titre.",
    "code": "$: note(\"<[c3,eb3,g3] [f3,ab3,c4]>\").s(\"triangle\").gain(.12)\n$: note(\"c1 ~ [c1 c1] ~\").s(\"sine\").decay(.08).sustain(0).gain(.12)\n$: note(\"~ c5 ~ c5\").s(\"triangle\").decay(.04).sustain(0).gain(.045)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "polyrhythm",
    "category": "Boucles",
    "title": "Polyrythme / 110",
    "kind": "track",
    "requires": [],
    "description": "Boucle originale multicouche, sans sample externe ; tempo indicatif dans le titre.",
    "code": "$: note(\"c2(5,8)\").s(\"sine\").gain(.12)\n$: note(\"g3(3,8)\").s(\"triangle\").gain(.06)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "drone",
    "category": "Boucles",
    "title": "Drone / 60",
    "kind": "track",
    "requires": [],
    "description": "Boucle originale multicouche, sans sample externe ; tempo indicatif dans le titre.",
    "code": "$: note(\"[c2,g2]\").s(\"sine\").gain(.12)\n$: note(\"<c4 eb4 g4 bb4>/2\").s(\"triangle\").room(.3).gain(.045)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "euclid",
    "category": "Rythmes",
    "title": "Euclidien 3/8",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"c2(3,8)\").s(\"sine\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "euclid5",
    "category": "Rythmes",
    "title": "Euclidien 5/8",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"c3(5,8)\").s(\"triangle\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "sync",
    "category": "Rythmes",
    "title": "Syncope",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"~ c2 [~ c2] c2\").s(\"sine\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "triplet",
    "category": "Rythmes",
    "title": "Triolet",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"[c3 c3 c3] ~ c3 ~\").s(\"triangle\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "offbeat",
    "category": "Rythmes",
    "title": "Contretemps",
    "kind": "track",
    "requires": [],
    "description": "Pattern original à modifier.",
    "code": "$: note(\"[~ c3]*4\").s(\"sine\").gain(.12)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "kick",
    "category": "Samples",
    "title": "Kick",
    "kind": "track",
    "requires": [
      "sample-bank"
    ],
    "description": "Nécessite une banque locale qualifiée.",
    "code": "$: s(\"bd*4\").gain(.2)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "snare",
    "category": "Samples",
    "title": "Snare",
    "kind": "track",
    "requires": [
      "sample-bank"
    ],
    "description": "Nécessite une banque locale qualifiée.",
    "code": "$: s(\"~ sd ~ sd\").gain(.2)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "hat",
    "category": "Samples",
    "title": "Hi-hat",
    "kind": "track",
    "requires": [
      "sample-bank"
    ],
    "description": "Nécessite une banque locale qualifiée.",
    "code": "$: s(\"hh*8\").gain(.2)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "clap",
    "category": "Samples",
    "title": "Clap",
    "kind": "track",
    "requires": [
      "sample-bank"
    ],
    "description": "Nécessite une banque locale qualifiée.",
    "code": "$: s(\"~ cp ~ cp\").gain(.2)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "breakbeat",
    "category": "Samples",
    "title": "Breakbeat",
    "kind": "track",
    "requires": [
      "sample-bank"
    ],
    "description": "Nécessite une banque locale qualifiée.",
    "code": "$: s(\"bd ~ [bd bd] ~\").gain(.2)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "lowpass",
    "category": "Effets",
    "title": "Passe-bas",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": ".lpf(800)",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "highpass",
    "category": "Effets",
    "title": "Passe-haut",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": ".hpf(180)",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "delay",
    "category": "Effets",
    "title": "Écho",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": ".delay(.25)",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "reverb",
    "category": "Effets",
    "title": "Réverbération",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": ".room(.3)",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "pan",
    "category": "Effets",
    "title": "Panoramique",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": ".pan(\"0.2 0.8\")",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "gain",
    "category": "Effets",
    "title": "Gain",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": ".gain(.15)",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "fast",
    "category": "Transformations",
    "title": "Accélérer",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": ".fast(2)",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "slow",
    "category": "Transformations",
    "title": "Ralentir",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": ".slow(2)",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "reverse",
    "category": "Transformations",
    "title": "Inverser",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": ".rev()",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "grid",
    "category": "Visuels",
    "title": "Grille",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": "._punchcard({cycles:4})",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "scope",
    "category": "Visuels",
    "title": "Oscilloscope",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": "._scope()",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "spectrum",
    "category": "Visuels",
    "title": "Spectre",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": "._spectrum()",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "piano",
    "category": "Visuels",
    "title": "Piano roll",
    "kind": "modifier",
    "requires": [],
    "description": "Ajouter à un pattern sélectionné ; ne pas exécuter seul.",
    "code": "._pianoroll()",
    "source": "Original SONIC LAB / API Strudel",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "perc-kick",
    "category": "Sons",
    "title": "Kick synthétique",
    "kind": "track",
    "requires": [],
    "description": "Percussion synthétique, sans fichier audio.",
    "code": "$: note(\"c1*4\").s(\"sine\").decay(.09).sustain(0).gain(.18)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "perc-click",
    "category": "Sons",
    "title": "Click synthétique",
    "kind": "track",
    "requires": [],
    "description": "Percussion synthétique, sans fichier audio.",
    "code": "$: note(\"c6*8\").s(\"triangle\").decay(.025).sustain(0).gain(.04)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "perc-metal",
    "category": "Sons",
    "title": "Percussion métallique",
    "kind": "track",
    "requires": [],
    "description": "Percussion synthétique, sans fichier audio.",
    "code": "$: note(\"~ g5 ~ g5\").s(\"square\").hpf(2000).decay(.035).sustain(0).gain(.035)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  }
];
export const categories=[...new Set(catalog.map(x=>x.category))];
export function searchCatalog(category,query=''){const q=query.trim().toLowerCase();return catalog.filter(x=>(category==='Tout'||x.category===category)&&[x.title,x.description,x.code,x.id].join(' ').toLowerCase().includes(q));}
export function appendTrack(before,fragment){if(typeof before!=='string'||typeof fragment!=='string'||!fragment.trim().startsWith('$:'))throw Error('Une piste $: est attendue');const next=before.trimEnd()+'\n\n'+fragment.trim();if(next.length>12000||next.includes('\0'))throw Error('Limite du morceau');return next;}

 // Cible volontairement limitée aux pistes monolignes autonomes du catalogue.
 // Les expressions complexes/multilignes restent à éditer à la main.
export function simpleTracks(code){
 const lines=code.split('\n'), out=[];
 const simple=/^\s*\$:\s*(?:note|s|sound)\("(?:[^"\\]|\\.)*"\)(?:\.[a-zA-Z_]\w*\((?:[^()"';{}]|"(?:[^"\\]|\\.)*")*\))*\s*;?\s*$/;
 for(let i=0;i<lines.length;i++){if(simple.test(lines[i])&&!/^\s*\./.test(lines[i+1]||''))out.push({line:i,text:lines[i]});}
 return out;
}
export function insertModifier(code,target,modifier){
 if(!simpleTracks(code).some(t=>t.line===target.line&&t.text===target.text))throw Error('Piste modifiée ou complexe : sélectionner à nouveau');
 if(!catalog.some(e=>e.kind==='modifier'&&e.code===modifier))throw Error('Fragment modifié : insertion manuelle requise');
 const lines=code.split('\n');lines[target.line]=target.text.trimEnd().replace(/;$/,'')+modifier;
 const next=lines.join('\n');if(next.length>12000)throw Error('Limite du morceau');return next;
}
