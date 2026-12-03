// CLOUD-HOTFIX-01 — contrôle de non-régression : le label traefik.docker.network=coolify
// doit être présent sur mother-gateway, Traefik ne doit JAMAIS viser mother-private,
// et l'authentification (MOTHER_GATEWAY_BASIC_HASH runtime) doit rester en place.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const compose = readFileSync(resolve(here, "../docker-compose.yml"), "utf8");

// Découpe le fichier en blocs de services nommés (indent 2) : { name, body }
function serviceBlocks(text) {
  const re = /^  ([a-zA-Z0-9_-]+):[ \t]*$/gm;
  const blocks = [];
  let m;
  const hits = [];
  while ((m = re.exec(text)) !== null) hits.push({ name: m[1], index: m.index });
  for (let i = 0; i < hits.length; i++) {
    const end = i + 1 < hits.length ? hits[i + 1].index : text.length;
    blocks.push({ name: hits[i].name, body: text.slice(hits[i].index, end) });
  }
  return blocks;
}

const blocks = serviceBlocks(compose);
const gw = blocks.find((b) => b.name === "mother-gateway");

test("mother-gateway existe et porte le label traefik.docker.network=coolify", () => {
  assert.ok(gw, "service mother-gateway introuvable");
  assert.match(gw.body, /traefik\.docker\.network=coolify/, "label manquant sur mother-gateway");
});

test("les labels Traefik du gateway ne visent jamais mother-private", () => {
  const labelEntries = [...gw.body.matchAll(/^      - "([^"]+)"$/gm)].map((x) => x[1]);
  assert.ok(labelEntries.some((l) => l === "traefik.docker.network=coolify"), "label coolify manquant");
  assert.ok(!labelEntries.some((l) => l.includes("mother-private")), "mother-private ne doit pas être ciblé par Traefik");
  // le gateway reste sur les deux réseaux applicatifs (inchangé)
  assert.match(gw.body, /networks:\s*\[mother-private,\s*coolify\]/);
});

test("authentification préservée : secret runtime requis, port toujours loopback", () => {
  assert.match(gw.body, /MOTHER_GATEWAY_BASIC_HASH=\$\{MOTHER_GATEWAY_BASIC_HASH:-\}/);
  assert.match(gw.body, /127\.0\.0\.1:8443:8443/);
});

test("aucun autre service n'expose de label traefik.docker.network", () => {
  for (const b of blocks) {
    if (b.name === "mother-gateway") continue;
    assert.doesNotMatch(b.body, /traefik\.docker\.network/, `label Traefik inattendu sur ${b.name}`);
  }
});
