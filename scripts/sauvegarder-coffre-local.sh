#!/usr/bin/env bash
# Copie indépendante du coffre officiel ; aucune écriture dans Google Drive.
set -euo pipefail
umask 077

config_path="/home/azoth/.config/azoth/drive-folders.env"
backup_path="/home/azoth/Sauvegardes/SuperIA-Vault"
remote_name="gdrive"
vault_folder_id=""

if [[ "${1:-}" == "--help" ]]; then
  printf 'Usage : bash %s\nCopie complète et vérifiée vers %s ; refuse une cible existante.\n' "$0" "$backup_path"
  exit 0
fi
if [[ $# -ne 0 ]]; then
  printf 'Argument inconnu. Utiliser --help.\n' >&2
  exit 2
fi
if [[ ! -r "$config_path" ]]; then
  printf 'Configuration du coffre absente : %s\n' "$config_path" >&2
  exit 1
fi
while IFS='=' read -r key value; do
  if [[ "$key" == AZOTH_VAULT_FOLDER_ID ]]; then
    vault_folder_id="$value"
  fi
done < "$config_path"
if [[ ! "$vault_folder_id" =~ ^[A-Za-z0-9_-]{20,}$ ]]; then
  printf 'Identifiant du coffre officiel invalide.\n' >&2
  exit 1
fi
if [[ -e "$backup_path" || -L "$backup_path" ]]; then
  printf 'Une copie existe déjà : %s. Elle est conservée ; nouvelle sauvegarde refusée.\n' "$backup_path" >&2
  exit 1
fi
command -v rclone >/dev/null
command -v python3 >/dev/null
# Échouer avant toute copie si Drive ne répond pas.
rclone lsf "$remote_name:" --drive-root-folder-id "$vault_folder_id" \
  --max-depth 1 --dirs-only --retries 1 --low-level-retries 1 \
  --timeout 15s --contimeout 5s >/dev/null

backup_parent="/home/azoth/Sauvegardes"
mkdir -p -- "$backup_parent"
chmod 700 -- "$backup_parent"
staging_path="$(mktemp -d "$backup_parent/.SuperIA-Vault-en-cours-XXXXXXXX")"
copy_complete=false
cleanup() {
  if [[ "$copy_complete" != true ]]; then
    printf 'Sauvegarde incomplète conservée pour diagnostic : %s\n' "$staging_path" >&2
  fi
}
trap cleanup EXIT
printf 'Copie indépendante du coffre officiel en cours…\n'
rclone copy "$remote_name:" "$staging_path" \
  --drive-root-folder-id "$vault_folder_id" \
  --create-empty-src-dirs --drive-export-formats docx,xlsx,pptx,svg \
  --retries 2 --low-level-retries 2 --timeout 60s --contimeout 10s
printf 'Vérification du contenu copié…\n'
rclone check "$remote_name:" "$staging_path" \
  --drive-root-folder-id "$vault_folder_id" \
  --drive-export-formats docx,xlsx,pptx,svg --one-way --download \
  --retries 1 --low-level-retries 1 --timeout 60s --contimeout 10s
# Enregistrer une preuve locale sans recopier les contenus dans les journaux.
python3 - "$staging_path" "$vault_folder_id" <<'PY'
import datetime
import hashlib
import json
import sys
from pathlib import Path
root = Path(sys.argv[1])
records = []
for path in sorted(root.rglob('*')):
    if path.is_file():
        h = hashlib.sha256()
        with path.open('rb') as stream:
            for block in iter(lambda: stream.read(1024 * 1024), b''):
                h.update(block)
        records.append({'path': str(path.relative_to(root)), 'bytes': path.stat().st_size, 'sha256': h.hexdigest()})
with (root / '.sauvegarde-azoth.json').open('x', encoding='utf8') as manifest:
    manifest.write(json.dumps({
    'created_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'source_folder_id': sys.argv[2],
    'verification': 'rclone check --download réussi',
    'files': records,
}, ensure_ascii=False, indent=2) + '\n')
print(f'{len(records)} fichiers vérifiés ; manifeste local créé.')
PY
# Ne jamais remplacer silencieusement une copie créée pendant l’opération.
if [[ -e "$backup_path" || -L "$backup_path" ]]; then
  printf 'Une cible est apparue pendant la copie ; arrêt sans remplacement.\n' >&2
  exit 1
fi
mv -T -n -- "$staging_path" "$backup_path"
if [[ -d "$staging_path" ]]; then
  printf 'Cible déjà présente : aucun remplacement effectué.\n' >&2
  exit 1
fi
copy_complete=true
printf 'Sauvegarde indépendante complète : %s\n' "$backup_path"
printf 'Aucun fichier Drive modifié ou supprimé.\n'
