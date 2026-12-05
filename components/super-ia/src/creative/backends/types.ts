/**
 * Backend de stockage Asset Store (V14) — interface volontairement étroite.
 *
 * Le moteur métier (AssetService) ne dépend que de cette interface : le backend
 * local SSD est le premier implémenté ; les backends distants futurs (Mother
 * Cloud, S3/MinIO, Pi 5) se brancheront ici sans toucher à la logique métier.
 *
 * Règles : originaux immuables adressés par SHA256 ; dérivés = cache régénérable
 * sous derivatives/<assetId>/<recipeHash>.<ext>.
 */
export interface StorageBackend {
  readonly kind: string;
  /** Écrit un original immuable. Si l'id existe déjà, doit être identique (id = contenu). */
  putOriginal(id: string, bytes: Uint8Array): Promise<void>;
  getOriginal(id: string): Promise<Uint8Array | undefined>;
  hasOriginal(id: string): Promise<boolean>;
  listOriginals(): Promise<string[]>;
  putDerivative(key: string, bytes: Uint8Array): Promise<void>;
  getDerivative(key: string): Promise<Uint8Array | undefined>;
  deleteDerivative(key: string): Promise<void>;
  listDerivatives(): Promise<string[]>;
  stats(): Promise<{ originals: number; derivatives: number; originalBytes: number; derivativeBytes: number }>;
}
