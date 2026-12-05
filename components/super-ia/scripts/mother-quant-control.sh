#!/usr/bin/env bash
# Explicit, reversible operator opt-in. No trading commands or model downloads.
set -euo pipefail
umask 077
action="${1:-status}"
unit=superia-web.service
drop="$HOME/.config/systemd/user/$unit.d/40-mother-quant.conf"
case "$action" in
 status)
  systemctl --user is-active "$unit"
  curl -fsS --max-time 10 http://127.0.0.1:3210/api/ai/nodes | python3 -c 'import json,sys; d=json.load(sys.stdin); print("Quant tools:",d.get("quantTools"),"| router:",d.get("router"))'
  ;;
 enable|disable)
  systemctl --user is-active --quiet "$unit"
  if [[ "$action" == enable ]]; then
   for route in inventory experiments backtest/status hyperopt/history strategies; do
    echo "Contrôle lecture seule : $route"
    curl -fsS --max-time 15 "http://127.0.0.1:8787/api/$route" | python3 -c 'import json,sys; d=json.load(sys.stdin); assert isinstance(d,(dict,list)) and not (isinstance(d,dict) and d.get("error"))'
   done
   value=1
  else value=0; fi
  mkdir -p "$(dirname "$drop")"
  [[ ! -L "$drop" ]] || { echo "Lien symbolique refusé"; exit 1; }
  previous=$(mktemp)
  existed=0
  if [[ -e "$drop" ]]; then
   [[ -f "$drop" ]] || exit 1
   cp "$drop" "$previous"; existed=1
   # Only own the exact two configurations emitted by this script.
   if ! cmp -s "$drop" <(printf '[Service]\nEnvironment=MOTHER_QUANT_ENABLED=1\n') && ! cmp -s "$drop" <(printf '[Service]\nEnvironment=MOTHER_QUANT_ENABLED=0\n'); then
    rm -f "$previous"; echo "Drop-in personnalisé : arrêt"; exit 1
   fi
  fi
  tmp=$(mktemp "$(dirname "$drop")/.mother-quant.XXXXXXXX")
  printf '[Service]\nEnvironment=MOTHER_QUANT_ENABLED=%s\n' "$value" > "$tmp"
  mv "$tmp" "$drop"
  expected=0; [[ "$value" == 0 ]] || expected=9
  verify(){
   for i in $(seq 1 30); do
    if curl -fsS --max-time 5 http://127.0.0.1:3210/api/ai/nodes 2>/dev/null | python3 -c 'import json,sys; assert json.load(sys.stdin).get("quantTools")==int(sys.argv[1])' "$expected" 2>/dev/null; then return 0; fi
    sleep 1
   done
   return 1
  }
  if systemctl --user daemon-reload && systemctl --user restart "$unit" && verify; then
   rm -f "$previous"; echo "Mother Quant : $expected outils déclarés. Aucun conteneur redémarré."
  else
   echo "Échec de validation : restauration du drop-in précédent."
   if [[ "$existed" == 1 ]]; then mv "$previous" "$drop"; else rm -f "$drop" "$previous"; fi
   systemctl --user daemon-reload
   systemctl --user restart "$unit"
   exit 1
  fi
  ;;
 *) echo "Usage : bash mother-quant-control.sh {status|enable|disable}"; exit 2;;
esac
