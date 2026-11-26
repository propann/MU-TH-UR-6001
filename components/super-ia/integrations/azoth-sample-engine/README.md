# AZOTH SAMPLE ENGINE — prototype V1.1

Scanner local Node 22, FFprobe/FFmpeg facultatif pour scan, requis pour préparer un pack. Aucun npm externe. Sources jamais modifiées ; ne pas versionner catalogues ni packs (chemins et audio privés). Les licences inconnues restent inconnues. Le BPM est seulement un indice de nom de fichier, pas une analyse audio. Tonalité et loudness restent à développer.

```bash
node --test scan.test.mjs
MUSIC="$(xdg-user-dir MUSIC)"
AZOTHWAVE="$(find "$MUSIC" -maxdepth 3 -type d -iname azothwave -print -quit)"
test -n "$AZOTHWAVE" || exit 1
mkdir -p "$HOME/.superia/azothwave"
node scan.mjs "$AZOTHWAVE" "$HOME/.superia/azothwave/catalog.json"
jq -r '.entries[] | [.id,.category,.name,.duration] | @tsv' "$HOME/.superia/azothwave/catalog.json" | head -40
```

Préparer un lot de 32 sons max (16 Mio PCM, 30 s par son), avec IDs explicites :
```bash
node prepare.mjs "$HOME/.superia/azothwave/catalog.json" "$HOME/.superia/azothwave/pack.json" az_ID
```
Le pack contient des WAV encodés en base64, uniquement local. Identifiants dérivés du SHA-256 du fichier source, dédoublonnage par contenu, chemins relatifs, pas de suivi des symlinks au scan. Les ID ne dépendent pas du nom. Le pack refuse les entrées dont le contenu a changé. Pas de copie du stock entier dans Obsidian.

Étape suivante : transport de buffers depuis le bridge vers iframe opaque, enregistrement via API registerSound de la version verrouillée et recette audio réelle. Ne pas assouplir connect-src none. Mother ne doit recevoir que les identifiants effectivement enregistrés, pas les chemins, les données audio ni des noms inventés. Ce lot ne branche pas encore le pack au moteur. Aucun auto-play ni téléchargement.
