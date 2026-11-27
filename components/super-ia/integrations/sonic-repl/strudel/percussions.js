export default [
  {
    "id": "drum-kick-deep",
    "category": "Percussions",
    "title": "Kick profond",
    "kind": "track",
    "requires": [],
    "description": "Percussion originale par oscillateurs, sans banque audio. Approximation synthétique.",
    "code": "$: note(\"c1*4\").s(\"sine\").attack(.002).decay(.14).sustain(0).release(.02).gain(.25)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "drum-kick-hard",
    "category": "Percussions",
    "title": "Kick sec",
    "kind": "track",
    "requires": [],
    "description": "Percussion originale par oscillateurs, sans banque audio. Approximation synthétique.",
    "code": "$: stack(note(\"c2*4\").s(\"sine\").decay(.07).sustain(0).gain(.2),note(\"c5*4\").s(\"triangle\").decay(.012).sustain(0).gain(.025))",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "drum-snare",
    "category": "Percussions",
    "title": "Caisse claire synthétique",
    "kind": "track",
    "requires": [],
    "description": "Percussion originale par oscillateurs, sans banque audio. Approximation synthétique.",
    "code": "$: stack(note(\"~ d3 ~ d3\").s(\"triangle\").decay(.09).sustain(0).gain(.12),note(\"~ [c6,g6] ~ [c6,g6]\").s(\"square\").hpf(1800).decay(.045).sustain(0).gain(.03))",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "drum-hat-closed",
    "category": "Percussions",
    "title": "Charleston fermé métallique",
    "kind": "track",
    "requires": [],
    "description": "Percussion originale par oscillateurs, sans banque audio. Approximation synthétique.",
    "code": "$: note(\"[c7,eb7,g7]*8\").s(\"square\").hpf(3500).decay(.018).sustain(0).release(.01).gain(.025)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "drum-hat-open",
    "category": "Percussions",
    "title": "Charleston ouvert métallique",
    "kind": "track",
    "requires": [],
    "description": "Percussion originale par oscillateurs, sans banque audio. Approximation synthétique.",
    "code": "$: note(\"[~ [c6,f#6,b6]]*4\").s(\"square\").hpf(2500).decay(.13).sustain(0).gain(.025)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "drum-clap",
    "category": "Percussions",
    "title": "Clap synthétique",
    "kind": "track",
    "requires": [],
    "description": "Percussion originale par oscillateurs, sans banque audio. Approximation synthétique.",
    "code": "$: note(\"~ [c6 c6 c6] ~ [c6 c6 c6]\").s(\"square\").hpf(1500).decay(.025).sustain(0).room(.15).gain(.045)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "drum-toms",
    "category": "Percussions",
    "title": "Toms mélodiques",
    "kind": "track",
    "requires": [],
    "description": "Percussion originale par oscillateurs, sans banque audio. Approximation synthétique.",
    "code": "$: note(\"c3 ~ g2 [d3 c3]\").s(\"sine\").decay(.14).sustain(0).gain(.18)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "drum-metal-bell",
    "category": "Percussions",
    "title": "Cloche métallique",
    "kind": "track",
    "requires": [],
    "description": "Percussion originale par oscillateurs, sans banque audio. Approximation synthétique.",
    "code": "$: note(\"~ [c5,f#5] ~ [d5,ab5]\").s(\"sine\").decay(.22).sustain(0).gain(.075)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "drum-cymbal",
    "category": "Percussions",
    "title": "Cymbale synthétique",
    "kind": "track",
    "requires": [],
    "description": "Percussion originale par oscillateurs, sans banque audio. Approximation synthétique.",
    "code": "$: note(\"[c6,db6,f#6,b6] ~ ~ ~\").s(\"square\").hpf(2800).decay(.35).sustain(0).gain(.025)",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  },
  {
    "id": "drum-kit-techno",
    "category": "Percussions",
    "title": "Kit techno autonome",
    "kind": "track",
    "requires": [],
    "description": "Percussion originale par oscillateurs, sans banque audio. Approximation synthétique.",
    "code": "$: stack(note(\"c1*4\").s(\"sine\").decay(.1).sustain(0).gain(.18),note(\"~ d3 ~ d3\").s(\"triangle\").decay(.08).sustain(0).gain(.09),note(\"c7*8\").s(\"square\").hpf(3500).decay(.025).sustain(0).gain(.025))",
    "source": "Original SONIC LAB",
    "license": "AGPL-3.0-or-later"
  }
];
