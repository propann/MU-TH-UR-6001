#!/usr/bin/env bash
# Retire le service RSS et confie l'entrée Obsidian au processus Super IA existant.
set -euo pipefail
umask 077

project_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
ai_root="/home/azoth/serveur-local/worktrees/super-ia-obsidian-memory"
node_bin="/home/azoth/.local/bin/node"
unit_root="/home/azoth/.config/systemd/user"
deployment_root="/home/azoth/.superia/deployments"
legacy_source="/home/azoth/serveur-local/sources/veille-azoth"
legacy_env="/home/azoth/.config/azoth/veille-azoth.env"
legacy_token="/home/azoth/.superia/web/access.token"
action="${1:-activate}"
paths=(azoth-vault.service superia-web.service superia-web.service.d/obsidian-memory.conf veille-azoth.service veille-azoth.service.d superia-local.target azoth.target)

if [[ "$action" != activate && "$action" != rollback ]]; then
  printf 'Usage : bash %s [activate | rollback DOSSIER_DE_SAUVEGARDE]\n' "$0" >&2
  exit 2
fi
if ! systemctl --user show-environment >/dev/null 2>&1; then
  printf 'Session systemd inaccessible ici : lancer ce script dans le terminal du poste Azoth.\n' >&2
  exit 1
fi
mkdir -p -- "$deployment_root"
exec 9>"$deployment_root/obsidian.lock"
if ! flock -n 9; then
  printf 'Une migration Obsidian est déjà en cours.\n' >&2
  exit 1
fi

restore_deployment() {
  trap - ERR
  if [[ -d "$backup_dir/retired/veille-azoth-source" && -e "$legacy_source" ]]; then
    printf 'Le chemin de l’ancienne source a été réutilisé : restauration refusée sans écrasement.\n' >&2
    return 1
  fi
  if [[ -d "$backup_dir/retired/veille-azoth-source" ]]; then
    mv -- "$backup_dir/retired/veille-azoth-source" "$legacy_source"
  fi
  systemctl --user stop superia-web.service || true
  mkdir -p -- "$backup_dir/apres-migration"
  for relative in "${paths[@]}"; do
    if [[ -e "$unit_root/$relative" || -L "$unit_root/$relative" ]]; then
      mkdir -p -- "$(dirname -- "$backup_dir/apres-migration/$relative")"
      mv -- "$unit_root/$relative" "$backup_dir/apres-migration/$relative"
    fi
    if [[ -e "$backup_dir/original/$relative" || -L "$backup_dir/original/$relative" ]]; then
      mkdir -p -- "$(dirname -- "$unit_root/$relative")"
      cp -a -- "$backup_dir/original/$relative" "$unit_root/$relative"
    fi
  done
  for name in veille-azoth.env access.token; do
    if [[ -f "$backup_dir/retired/$name" ]]; then
      if [[ "$name" == access.token ]]; then destination="$legacy_token"; else destination="$legacy_env"; fi
      mkdir -p -- "$(dirname -- "$destination")"
      if [[ ! -e "$destination" ]]; then mv -- "$backup_dir/retired/$name" "$destination"; fi
    fi
  done
  systemctl --user daemon-reload
  if [[ -f "$backup_dir/veille-enabled" ]]; then systemctl --user enable veille-azoth.service; fi
  if [[ -f "$backup_dir/veille-active" ]]; then systemctl --user start veille-azoth.service; fi
  systemctl --user restart superia-web.service
  printf 'Configuration des services rétablie. Les modèles et le bot sont conservés.\n'
}

if [[ "$action" == rollback ]]; then
  backup_dir="${2:-}"
  if [[ "$backup_dir" != "$deployment_root"/obsidian-natif-* || ! -f "$backup_dir/migration-ready" || -f "$backup_dir/rollback-complete" ]]; then
    printf 'Dossier de migration absent, invalide ou déjà restauré.\n' >&2
    exit 2
  fi
  restore_deployment
  touch -- "$backup_dir/rollback-complete"
  exit 0
fi

cd -- "$ai_root"
"$node_bin" node_modules/typescript/bin/tsc -p tsconfig.json
# TypeScript ne retire pas les sorties d'un module supprimé.
rm -f -- dist/web/auth.js dist/web/auth.js.map dist/web/auth.d.ts dist/web/auth.d.ts.map
for test_file in tests/knowledge-chat.test.mjs tests/ollama-stream.test.mjs tests/obsidian-bridge.test.mjs tests/obsidian-entry.test.mjs tests/trading.test.mjs tests/web.test.mjs; do
  "$node_bin" "$test_file"
done

backup_dir="$(mktemp -d "$deployment_root/obsidian-natif-XXXXXXXX")"
mkdir -p -- "$backup_dir/original" "$backup_dir/retired"
for relative in "${paths[@]}"; do
  if [[ -e "$unit_root/$relative" || -L "$unit_root/$relative" ]]; then
    mkdir -p -- "$(dirname -- "$backup_dir/original/$relative")"
    cp -a -- "$unit_root/$relative" "$backup_dir/original/$relative"
  fi
done
if systemctl --user is-enabled --quiet veille-azoth.service; then touch -- "$backup_dir/veille-enabled"; fi
if systemctl --user is-active --quiet veille-azoth.service; then touch -- "$backup_dir/veille-active"; fi
touch -- "$backup_dir/migration-ready"
trap 'printf "Migration échouée : restauration des services.\n" >&2; restore_deployment; touch -- "$backup_dir/rollback-complete"; exit 1' ERR

for name in superia-web.service superia-local.target azoth.target azoth-vault.service; do
  install -m 600 -- "$project_root/config/$name" "$unit_root/$name"
done
if [[ -f "$unit_root/superia-web.service.d/obsidian-memory.conf" ]]; then
  mv -- "$unit_root/superia-web.service.d/obsidian-memory.conf" "$backup_dir/retired/obsidian-memory.conf"
fi
# Recharger d'abord les cibles sans dépendance RSS, puis libérer le port 8765.
systemctl --user daemon-reload
if [[ -f "$unit_root/veille-azoth.service" ]]; then
  systemctl --user disable --now veille-azoth.service
  mv -- "$unit_root/veille-azoth.service" "$backup_dir/retired/veille-azoth.service"
fi
if [[ -d "$unit_root/veille-azoth.service.d" ]]; then
  mv -- "$unit_root/veille-azoth.service.d" "$backup_dir/retired/veille-azoth.service.d"
fi
# Ces deux fichiers ne servent plus : archivage privé sans lecture de leur contenu.
if [[ -f "$legacy_env" ]]; then mv -- "$legacy_env" "$backup_dir/retired/veille-azoth.env"; fi
if [[ -f "$legacy_token" ]]; then mv -- "$legacy_token" "$backup_dir/retired/access.token"; fi
systemctl --user daemon-reload
systemctl --user restart superia-web.service
ready=false
for attempt in {1..20}; do
  if curl -fsS --max-time 3 http://127.0.0.1:8765/healthz 2>/dev/null | "$node_bin" --input-type=module -e 'let s="";for await(const c of process.stdin)s+=c;try{process.exit(JSON.parse(s).mode==="obsidian"?0:1)}catch{process.exit(1)}' \
    && curl -fsS --max-time 8 http://127.0.0.1:8765/ia/api/chat/models 2>/dev/null | "$node_bin" --input-type=module -e 'let s="";for await(const c of process.stdin)s+=c;try{process.exit(Array.isArray(JSON.parse(s).models)?0:1)}catch{process.exit(1)}' \
    && curl -fsS --max-time 12 http://127.0.0.1:3210/api/trading/status 2>/dev/null | "$node_bin" --input-type=module -e 'let s="";for await(const c of process.stdin)s+=c;try{process.exit(JSON.parse(s).readOnly===true?0:1)}catch{process.exit(1)}'; then
    ready=true
    break
  fi
  sleep 1
done
if [[ "$ready" != true ]]; then
  printf 'Contrôle HTTP échoué.\n' >&2
  false
fi
if [[ -d "$legacy_source/.git" ]]; then
  # Préserver entièrement les modifications et caches de l'ancien dépôt, sans copie Drive.
  worktree_count="$(git -C "$legacy_source" worktree list --porcelain | awk '/^worktree / { count++ } END { print count + 0 }')"
  if [[ "$worktree_count" == 1 ]]; then
    mv -- "$legacy_source" "$backup_dir/retired/veille-azoth-source"
  else
    printf 'Ancien dépôt conservé sur place : plusieurs worktrees existent ; aucune dépendance active ne l’utilise.\n'
  fi
fi
trap - ERR
printf 'Obsidian est servi directement par Super IA, sans code d’entrée ni ancien service RSS.\n'
printf 'Les RSS restent dans leur plugin Obsidian. Le moteur du bot est conservé.\n'
printf 'Retour arrière : bash %s rollback %s\n' "${BASH_SOURCE[0]}" "$backup_dir"
