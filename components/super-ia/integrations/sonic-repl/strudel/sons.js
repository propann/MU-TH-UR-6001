export default [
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
