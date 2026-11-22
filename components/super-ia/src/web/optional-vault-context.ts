// Le montage documentaire est facultatif pour une réponse du modèle local.
// Une erreur interne de l'index ne doit toutefois pas passer pour une panne Drive.
const UNAVAILABLE = new Set(["EIO", "ENOTCONN", "ESTALE", "EHOSTDOWN", "ENETUNREACH", "ENOENT", "EACCES", "ETIMEDOUT"]);
export const VAULT_WARNING = "Coffre indisponible : réponse sans notes. Vérifie la synchronisation Drive avant de créer un brouillon.";

export async function optionalVaultContext<T>(search: () => Promise<T[]>, timeoutMs = 8_000): Promise<{ sources: T[]; warnings: string[] }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(new Error("Délai du coffre dépassé"), { code: "ETIMEDOUT" })), timeoutMs);
    });
    return { sources: await Promise.race([search(), deadline]), warnings: [] };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (!code || !UNAVAILABLE.has(code)) throw error;
    return { sources: [], warnings: [VAULT_WARNING] };
  } finally {
    clearTimeout(timer);
  }
}
