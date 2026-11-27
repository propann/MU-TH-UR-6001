# Audit tonal : dictionnaires et moteur réel

Le corpus emploie sept noms de gammes : minor (77 occurrences), harmonicMinor (5), dorian (6), phrygianDominant (5), minorPentatonic (5), major (3), lydian (7). Trente symboles d'accord distincts ont été recensés, notamment les accords 9, 13 et alt. Ces comptages sont lexicaux, pas des preuves de compatibilité.

Depuis sonic-repl :
```bash
node scripts/audit-tonal.mjs > /tmp/sonic-tonal.json
jq '.scales' /tmp/sonic-tonal.json
jq '.chords[] | select(.recognized == false)' /tmp/sonic-tonal.json
```

Le script consulte Tonal installé par le lockfile, sans mutation du coffre. Une reconnaissance par Tonal ne démontre pas la compatibilité du voicing Strudel : celui-ci peut employer un dictionnaire et une logique distincts. Les alternatives avec espaces sont des candidates, non des substitutions automatiques. Ne pas modifier le corpus avant un test réel de ces formes.

Pour isoler le moteur avec les recettes existantes, en conservant les WAV locaux et le BPM original :
```bash
node scripts/qualify-audio.mjs --ids drive-v1-3-4,drive-v1-3-10,drive-v1-3-14,drive-v1-3-15,drive-v1-3-31,drive-v1-4-4 --cycles 4 --out /tmp/sonic-tonal-audio-$(date +%s).jsonl
```

Cette sélection couvre gamme harmonique, silence initial, gamme phrygienne dominante, pentatonique mineure, accord complexe et nappe avec signal sans compteur. Les 55 anomalies ne sont pas prouvées être dues à Tonal. La campagne rapide reste conservée.
