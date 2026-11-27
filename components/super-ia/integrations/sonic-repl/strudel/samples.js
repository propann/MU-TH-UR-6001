export default [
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
  }
];
