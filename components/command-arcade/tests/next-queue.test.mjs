// GAMMA-02 LOT 04/07 — Tests de non-régression du moteur de la file NEXT.
// Vérifie : ordre aperçu == ordre de spawn, aucun double tirage, pas de
// consommation sans consume() (pause), réinitialisation, bornes 0..5.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NextQueue,
  clampNextCount,
  NEXT_COUNT_MIN,
  NEXT_COUNT_MAX,
  NEXT_COUNT_DEFAULT,
} from './engine.bundle.mjs';

/** Fabrique un picker déterministe qui émet seq[0], seq[1], ... */
function makePicker(seq) {
  let i = 0;
  const calls = [];
  return {
    pick: () => {
      const v = seq[i % seq.length];
      calls.push(v);
      i++;
      return v;
    },
    calls,
  };
}

test('bornes du réglage NEXT : 0..5, défaut 5', () => {
  assert.equal(NEXT_COUNT_MIN, 0);
  assert.equal(NEXT_COUNT_MAX, 5);
  assert.equal(NEXT_COUNT_DEFAULT, 5);
  assert.equal(clampNextCount(-3), 0);
  assert.equal(clampNextCount(9), 5);
  assert.equal(clampNextCount(3), 3);
  assert.equal(clampNextCount(NaN), 5);
  assert.equal(clampNextCount(2.6), 3);
});

test('aperçu de 5 commandes par défaut, ordre identique à l’ordre de spawn', () => {
  const { pick } = makePicker(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  const q = new NextQueue(pick, 5);
  assert.deepEqual(q.peek(), ['a', 'b', 'c', 'd', 'e']);
  // Le premier spawn consomme exactement la tête de l'aperçu.
  assert.equal(q.consume(), 'a');
  assert.deepEqual(q.peek(), ['b', 'c', 'd', 'e', 'f']);
  assert.equal(q.consume(), 'b');
  assert.equal(q.consume(), 'c');
  assert.deepEqual(q.peek(), ['d', 'e', 'f', 'g', 'a']);
});

test('aucun double tirage : consume() retire la tête et regarnit la file', () => {
  const { pick, calls } = makePicker(['x', 'y', 'z']);
  const q = new NextQueue(pick, 3);
  const seen = [q.consume(), q.consume(), q.consume(), q.consume()];
  assert.deepEqual(seen, ['x', 'y', 'z', 'x']);
  // Chaque valeur n'a été tirée qu'une fois par cycle de 3.
  assert.equal(new Set(calls.slice(0, 3)).size, 3);
});

test('pause : sans appel à consume(), la file ne bouge pas', () => {
  const { pick, calls } = makePicker(['a', 'b', 'c', 'd', 'e', 'f']);
  const q = new NextQueue(pick, 5);
  const before = q.peek();
  const callsBefore = calls.length;
  // Simulation d'une pause : aucun consume() pendant N "frames".
  assert.deepEqual(q.peek(), before);
  assert.equal(q.length, 5);
  assert.equal(calls.length, callsBefore, 'aucun tirage supplémentaire en pause');
});

test('reset() vide et regarnit la file (restart / niveau / catégorie)', () => {
  const { pick } = makePicker(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  const q = new NextQueue(pick, 5);
  q.consume(); // 'a'
  q.consume(); // 'b'
  q.reset();
  assert.equal(q.length, 5);
  // Après reset, l'aperçu repart sur les tirages suivants du picker (h, a, b, c, d),
  // sans relire l'ancien contenu de la file.
  assert.deepEqual(q.peek(), ['h', 'a', 'b', 'c', 'd']);
});

test('setVisibleSize règle l’aperçu de 0 à 5', () => {
  const { pick } = makePicker(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  const q = new NextQueue(pick, 5);
  q.setVisibleSize(0);
  assert.deepEqual(q.peek(), [], 'aperçu masqué à 0');
  assert.ok(q.length >= 1, 'tampon interne conservé pour pouvoir spawner');
  assert.equal(q.consume(), 'a', 'le spawn fonctionne encore avec aperçu à 0');
  q.setVisibleSize(2);
  assert.equal(q.peek().length, 2);
  q.setVisibleSize(5);
  assert.equal(q.peek().length, 5);
});

test('pool vide : pick() null ne bloque pas et consume() finit par undefined', () => {
  let n = 0;
  const q = new NextQueue(() => (n++ < 3 ? `c${n}` : null), 5);
  assert.deepEqual(q.peek(), ['c1', 'c2', 'c3']);
  assert.equal(q.consume(), 'c1');
  assert.equal(q.consume(), 'c2');
  assert.equal(q.consume(), 'c3');
  assert.equal(q.consume(), undefined);
});
