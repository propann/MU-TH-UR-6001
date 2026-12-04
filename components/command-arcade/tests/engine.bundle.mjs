// src/engine/nextQueue.ts
var NEXT_COUNT_MIN = 0;
var NEXT_COUNT_MAX = 5;
var NEXT_COUNT_DEFAULT = 5;
function clampNextCount(n) {
  if (typeof n !== "number" || Number.isNaN(n)) return NEXT_COUNT_DEFAULT;
  return Math.min(NEXT_COUNT_MAX, Math.max(NEXT_COUNT_MIN, Math.round(n)));
}
var NextQueue = class {
  /**
   * @param pick fonction de tirage d'une nouvelle entrée (jamais exécutée ici) ;
   *             peut retourner `null` si le pool est vide (file alors non regarnie).
   * @param visibleSize nombre d'entrées visibles dans l'aperçu (0..5) ; la file
   *                    interne garde toujours au moins 1 entrée pour pouvoir spawner.
   */
  constructor(pick, visibleSize) {
    this.pick = pick;
    this.visibleSize = clampNextCount(visibleSize);
    this.refill();
  }
  items = [];
  /** Entrées visibles dans l'aperçu (0..5). */
  visibleSize;
  /** Tampon interne : toujours au moins 1 pour pouvoir spawner même à 0. */
  get bufferSize() {
    return Math.max(1, this.visibleSize);
  }
  /** Nombre d'entrées actuellement en file (aperçu + tampon interne). */
  get length() {
    return this.items.length;
  }
  /** Nombre d'entrées visibles dans l'aperçu NEXT. */
  get visibleLength() {
    return Math.min(this.items.length, this.visibleSize);
  }
  refill() {
    while (this.items.length < this.bufferSize) {
      const item = this.pick();
      if (item === null || item === void 0) break;
      this.items.push(item);
    }
  }
  /**
   * Consomme la prochaine entrée (celle qui va spawner) et regarnit la file.
   * Retourne `undefined` si la file est vide et ne peut pas être regarnie.
   */
  consume() {
    const head = this.items.shift();
    this.refill();
    return head;
  }
  /**
   * Aperçu non destructif des `n` prochaines entrées (par défaut : toutes les
   * entrées visibles). L'ordre renvoyé est identique à l'ordre de spawn.
   */
  peek(n) {
    const limit = n === void 0 ? this.visibleSize : Math.min(n, this.visibleSize);
    return this.items.slice(0, Math.max(0, limit));
  }
  /** Règle le nombre d'entrées visibles (0..5) et regarnit si nécessaire. */
  setVisibleSize(n) {
    this.visibleSize = clampNextCount(n);
    this.refill();
  }
  /** Vide la file et la regarnit depuis zéro (restart / niveau / catégorie). */
  reset() {
    this.items = [];
    this.refill();
  }
};
export {
  NEXT_COUNT_DEFAULT,
  NEXT_COUNT_MAX,
  NEXT_COUNT_MIN,
  NextQueue,
  clampNextCount
};
