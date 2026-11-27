export default [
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
  }
];
