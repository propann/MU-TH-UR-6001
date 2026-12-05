// NET-04 LOT 4 — l'overlay NOVPN ne doit rien publier côté hôte, rester sur le réseau
// interne, et ne jamais toucher aux services existants de la stack officielle.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const overlay = readFileSync(resolve(here, "../docker-compose.novpn.yml"), "utf8");
const compose = readFileSync(resolve(here, "../docker-compose.yml"), "utf8");

test("overlay NOVPN : coordinateur uniquement sur mother-private, aucun port hôte publié", () => {
  assert.match(overlay, /mother-coordinator:/);
  assert.match(overlay, /networks:\s*\[mother-private\]/);
  assert.doesNotMatch(overlay, /ports:/);
  assert.doesNotMatch(overlay, /network_mode/);
});

test("overlay NOVPN : la stack officielle reste intacte (pas de modification des services existants)", () => {
  for (const svc of ["mother-gateway", "mother-core", "mother-storage"]) {
    assert.match(compose, new RegExp(`  ${svc}:`), `service ${svc} présent dans la stack officielle`);
    assert.doesNotMatch(overlay, new RegExp(`  ${svc}:`), `overlay ne redéfinit pas ${svc}`);
  }
});

test("overlay NOVPN : état persistant + certificats montés en lecture seule", () => {
  assert.match(overlay, /mother-coordinator-state:\/state/);
  assert.match(overlay, /\.\/certs:\/certs:ro/);
});

 test("overlay NOVPN : pas d’ancre YAML inter-fichier ni de redéclaration réseau", () => {
  assert.doesNotMatch(overlay, /<<:\s*\*resources/);
  assert.doesNotMatch(overlay, /^networks:/m);
 });
 test("overlay NOVPN : sonde distroless sans wget ni HTTP clair", () => {
  assert.match(overlay, /mother-cloud-coordinator", "--healthcheck"/);
  assert.doesNotMatch(overlay, /wget|http:\/\/localhost:8444/);
 });
