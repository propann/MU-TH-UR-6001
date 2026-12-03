/**
 * Politique de stockage photographique (décision opérateur, GAMMA-01) :
 * les originaux, miniatures, prévisualisations et exports restent EXCLUSIVEMENT
 * sur les machines personnelles. Aucun stockage photographique sur IONOS (Cloud).
 *
 * Côté serveur, pas seulement côté interface : les routes photo refusent imports
 * et traitements (403) quand le profil courant n'est pas une machine personnelle
 * configurée. Mother Memory (coffre documentaire) n'est PAS affecté.
 */

export interface PhotoStoragePolicy {
  allowed: boolean;
  reason?: string;
}

export const PHOTO_STORAGE_DENIED_REASON =
  "Stockage photographique indisponible sur ce profil (Cloud IONOS) — originaux et dérivés restent sur les machines personnelles.";

/** Profil Cloud IONOS détecté par variable d'environnement explicite. */
export function isCloudProfile(env: Record<string, string | undefined> = process.env): boolean {
  const profile = (env.MOTHER_MACHINE_PROFILE ?? env.MOTHER_PROFILE ?? "").trim().toLowerCase();
  return profile === "cloud" || profile === "ionos";
}

export function photoStoragePolicy(env: Record<string, string | undefined> = process.env): PhotoStoragePolicy {
  if (env.MOTHER_PHOTO_STORAGE === "deny") {
    return { allowed: false, reason: "Stockage photographique désactivé par configuration (MOTHER_PHOTO_STORAGE=deny)." };
  }
  if (isCloudProfile(env)) {
    return { allowed: false, reason: PHOTO_STORAGE_DENIED_REASON };
  }
  return { allowed: true };
}
