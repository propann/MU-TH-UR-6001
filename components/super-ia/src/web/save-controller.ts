/**
 * Knowledge Studio — contrôleur de sauvegarde partagé par Memory et Writer.
 *
 * Référence unique de "contenu confirmé" : le texte chargé à l'ouverture de la
 * note, puis exactement le contenu envoyé lors de chaque écriture réussie, avec
 * le SHA256 renvoyé par le serveur pour ce même contenu. Le brouillon (draft)
 * n'est jamais utilisé comme référence : comparer le brouillon à lui-même rend
 * l'autosave et le bouton Enregistrer aveugles.
 *
 * Garanties :
 * - un seul PUT en vol à la fois (pas d'écriture concurrente avec un SHA périmé) ;
 *   si le brouillon change pendant la requête, il est renvoyé ensuite avec le
 *   nouveau SHA confirmé, et seul le texte envoyé est confirmé par le succès ;
 * - une réponse tardive après changement de note ou de coffre est sans effet ;
 * - sur 409 ou erreur réseau, la référence confirmée ne bouge pas et le
 *   brouillon reste disponible.
 */

export interface SaveTransportResult {
  ok: boolean;
  path: string;
  sha256: string;
  conflict: boolean;
  currentSha256?: string;
}

export interface SaveTransport {
  put(vault: string, path: string, content: string, baseSha256?: string): Promise<SaveTransportResult>;
}

export type SaveOutcome = "saved" | "conflict" | "error" | "skipped" | "stale";

export type SaveEvent =
  | { type: "busy"; saving: boolean }
  | { type: "saved"; vault: string; path: string; content: string; sha256: string }
  | { type: "conflict"; vault: string; path: string; currentSha256?: string }
  | { type: "error"; vault: string; path: string; message: string };

export class SaveController {
  private identity = "";
  private savedContent = "";
  private savedSha = "";
  private saving = false;
  private pendingDraft: string | null = null;
  private seq = 0;

  constructor(
    private readonly transport: SaveTransport,
    private readonly onEvent?: (event: SaveEvent) => void,
  ) {}

  /** Ouvre une note : la référence confirmée devient le contenu chargé + son SHA. */
  open(vault: string, path: string, content: string, sha256: string): void {
    this.seq += 1;
    this.identity = `${vault}\n${path}`;
    this.savedContent = content;
    this.savedSha = sha256;
    this.saving = false;
    this.pendingDraft = null;
  }

  /** Invalide toute sauvegarde en cours (changement de coffre, fermeture). */
  invalidate(): void {
    this.seq += 1;
    this.saving = false;
    this.pendingDraft = null;
  }

  get confirmedContent(): string { return this.savedContent; }
  get confirmedSha(): string { return this.savedSha; }
  get isSaving(): boolean { return this.saving; }
  isDirty(draft: string): boolean { return draft !== this.savedContent; }

  /**
   * Sauvegarde le brouillon via l'unique parcours PUT /api/docs/file.
   * Ne bloque pas si une sauvegarde est en vol : le brouillon est mis en
   * attente puis renvoyé avec le SHA nouvellement confirmé.
   */
  async save(vault: string, path: string, draft: string): Promise<SaveOutcome> {
    if (this.identity !== `${vault}\n${path}`) return "stale";
    if (this.saving) {
      this.pendingDraft = draft;
      return "skipped";
    }
    const mySeq = this.seq;
    const content = draft; // capture : seul ce texte sera confirmé par ce succès
    const baseSha = this.savedSha;
    this.saving = true;
    this.onEvent?.({ type: "busy", saving: true });
    try {
      const res = await this.transport.put(vault, path, content, baseSha);
      if (mySeq !== this.seq) return "stale"; // note/coffre changé entre-temps
      if (res.conflict) {
        this.onEvent?.({ type: "conflict", vault, path, currentSha256: res.currentSha256 });
        return "conflict";
      }
      this.savedContent = content;
      this.savedSha = res.sha256;
      this.onEvent?.({ type: "saved", vault, path, content, sha256: res.sha256 });
      return "saved";
    } catch (e) {
      if (mySeq !== this.seq) return "stale";
      const err = e as Error & { status?: number; data?: { currentSha256?: string; error?: string } };
      if (err.status === 409) {
        this.onEvent?.({ type: "conflict", vault, path, currentSha256: err.data?.currentSha256 });
        return "conflict";
      }
      this.onEvent?.({ type: "error", vault, path, message: err.message || String(e) });
      return "error";
    } finally {
      this.saving = false;
      this.onEvent?.({ type: "busy", saving: false });
      // Le brouillon a pu changer pendant la requête : renvoyer la suite avec
      // le SHA confirmé, jamais avec un SHA périmé.
      if (mySeq === this.seq && this.pendingDraft !== null) {
        const next = this.pendingDraft;
        this.pendingDraft = null;
        if (next !== this.savedContent) await this.save(vault, path, next);
      }
    }
  }
}
