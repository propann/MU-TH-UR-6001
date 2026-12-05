#!/usr/bin/env bash
# Télécharge les fixtures RAW pleine taille (voir MANIFEST.md) et vérifie les SHA256.
# Usage : bash tests/fixtures/raw-full/fetch.sh [dossier-destination]
set -euo pipefail
DEST="${1:-$(cd "$(dirname "$0")" && pwd)}"
cd "$DEST"
dl() { # url fichier sha256
  local url="$1" name="$2" want="$3"
  if [ -f "$name" ] && [ "$(sha256sum "$name" | cut -d' ' -f1)" = "$want" ]; then echo "OK  $name (déjà présent)"; return; fi
  echo "DL  $name"
  curl -sL --retry 2 --max-time 600 -o "$name" "$url"
  got="$(sha256sum "$name" | cut -d' ' -f1)"
  [ "$got" = "$want" ] || { echo "SHA INVALIDE pour $name ($got != $want)" >&2; exit 1; }
}
dl "https://www.rawsamples.ch/raws/canon/5dm2/RAW_CANON_5DMARK2_PREPROD.CR2" RAW_CANON_5DMARK2.CR2 0da28f6f2718ea82fdf95c35a1790597a3a7ecbe328a3f5b60a05f4e95e380e6
dl "https://www.rawsamples.ch/raws/canon/RAW_CANON_EOS_5DS.CR2" RAW_CANON_EOS5DS.CR2 8d24674dc6845efd89fc0df8cc0f6a79a6fde891e26026dd52e35768ef6fa6b3
dl "https://www.rawsamples.ch/raws/olympus/RAW_OLYMPUS_EM5.ORF" RAW_OLYMPUS_EM5.ORF 44dd85802388526b7206a0fa832b09473bb7405ebdc2f2b482137e0639b90855
dl "https://raw.githubusercontent.com/lclevy/canon_cr3/master/samples/IMG_0483_craw.CR3" IMG_0483_craw.CR3 f44c0f2f24f99bbe9dfa99bb9c861327eac87cafe8d881377fe8e80b9c0326b1
dl "https://raw.githubusercontent.com/lclevy/canon_cr3/master/samples/canon_eos_m50_02.cr3" canon_eos_m50_02.cr3 850e4c292fb98f32c29fe5d041ad8c8020348ee95690fbba9c680fee7dd12576
echo "Toutes les fixtures pleine taille sont présentes et vérifiées dans $DEST"
