#!/usr/bin/env bash
set -u

project_root="/home/azoth/Projets/Azoth-Ultime"
source_root="/home/azoth/serveur-local/sources"
errors=0

check_command() {
  if command -v "$1" >/dev/null 2>&1; then
    printf 'OK      commande %s\n' "$1"
  else
    printf 'ATTENTE commande %s\n' "$1"
    errors=$((errors + 1))
  fi
}

for command_name in git docker flatpak rclone nvidia-smi; do
  check_command "$command_name"
done

if curl -fsS --max-time 2 http://127.0.0.1:11434/api/version >/dev/null; then
  printf 'OK      API Ollama locale\n'
else
  printf 'ATTENTE API Ollama locale\n'
  errors=$((errors + 1))
fi

for repo in freqtrade super-ia; do
  repo_path="$source_root/$repo"
  if [[ "$repo" == "super-ia" && -e "/home/azoth/serveur-local/worktrees/super-ia-obsidian-memory/.git" ]]; then
    repo_path="/home/azoth/serveur-local/worktrees/super-ia-obsidian-memory"
  fi
  if git -C "$repo_path" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    printf 'OK      depot %s (%s) : %s\n' "$repo" "$(git -C "$repo_path" rev-parse --short HEAD)" "$repo_path"
  else
    printf 'ATTENTE depot %s : %s\n' "$repo" "$repo_path"
    errors=$((errors + 1))
  fi
done

printf 'Projet : %s\n' "$project_root"
printf 'Points en attente : %s\n' "$errors"
exit "$errors"
