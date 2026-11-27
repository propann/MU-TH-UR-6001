export default [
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
  }
];
