/**
 * @file nextQueue.ts
 * @description GAMMA-02 LOT 04 — File d'attente NEXT intégrée au moteur de jeu.
 *
 * Principe (comme Tetris) : le joueur voit à l'avance les prochaines commandes,
 * dans l'ordre EXACT où elles apparaîtront (spawn). La file est unique et elle
 * est consommée par le spawn réel : aucun double tirage possible.
 *
 * - `consume()` retire la tête de file (le prochain spawn) puis regarnit la file.
 * - `peek(n)` expose les n prochaines entrées SANS les consommer (affichage).
 * - Tant que le jeu est en pause, aucun `consume()` n'est appelé : pas de conso.
 * - `reset()` vide et regarnit la file (restart, changement de niveau/cat./mode).
 *
 * Les commandes restent du texte de jeu : jamais exécutées sur la machine.
 */

export const NEXT_COUNT_MIN = 0;
export const NEXT_COUNT_MAX = 5;
export const NEXT_COUNT_DEFAULT = 5;

export function clampNextCount(n: number): number {
  if (typeof n !== 'number' || Number.isNaN(n)) return NEXT_COUNT_DEFAULT;
  return Math.min(NEXT_COUNT_MAX, Math.max(NEXT_COUNT_MIN, Math.round(n)));
}

export class NextQueue<T> {
  private items: T[] = [];
  /** Entrées visibles dans l'aperçu (0..5). */
  private visibleSize: number;
  /** Tampon interne : toujours au moins 1 pour pouvoir spawner même à 0. */
  private get bufferSize(): number {
    return Math.max(1, this.visibleSize);
  }

  /**
   * @param pick fonction de tirage d'une nouvelle entrée (jamais exécutée ici) ;
   *             peut retourner `null` si le pool est vide (file alors non regarnie).
   * @param visibleSize nombre d'entrées visibles dans l'aperçu (0..5) ; la file
   *                    interne garde toujours au moins 1 entrée pour pouvoir spawner.
   */
  constructor(
    private readonly pick: () => T | null,
    visibleSize: number
  ) {
    this.visibleSize = clampNextCount(visibleSize);
    this.refill();
  }

  /** Nombre d'entrées actuellement en file (aperçu + tampon interne). */
  get length(): number {
    return this.items.length;
  }

  /** Nombre d'entrées visibles dans l'aperçu NEXT. */
  get visibleLength(): number {
    return Math.min(this.items.length, this.visibleSize);
  }

  private refill(): void {
    while (this.items.length < this.bufferSize) {
      const item = this.pick();
      if (item === null || item === undefined) break;
      this.items.push(item);
    }
  }

  /**
   * Consomme la prochaine entrée (celle qui va spawner) et regarnit la file.
   * Retourne `undefined` si la file est vide et ne peut pas être regarnie.
   */
  consume(): T | undefined {
    const head = this.items.shift();
    this.refill();
    return head;
  }

  /**
   * Aperçu non destructif des `n` prochaines entrées (par défaut : toutes les
   * entrées visibles). L'ordre renvoyé est identique à l'ordre de spawn.
   */
  peek(n?: number): T[] {
    const limit = n === undefined ? this.visibleSize : Math.min(n, this.visibleSize);
    return this.items.slice(0, Math.max(0, limit));
  }

  /** Règle le nombre d'entrées visibles (0..5) et regarnit si nécessaire. */
  setVisibleSize(n: number): void {
    this.visibleSize = clampNextCount(n);
    this.refill();
  }

  /** Vide la file et la regarnit depuis zéro (restart / niveau / catégorie). */
  reset(): void {
    this.items = [];
    this.refill();
  }
}
