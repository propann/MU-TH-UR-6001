# RELEASE ENGINEERING 01 — build & install local reproductibles (Alpha + Beta)

Problème constaté : le dernier déploiement local a nécessité une restauration manuelle des
dists Desktop et Sonic, et Command Arcade n'était jamais embarqué par le paquet utilisateur.

## Chaîne corrigée

1. **Build complet vérifié** : `node components/super-ia/scripts/build-local-all.mjs`
   (ou `npm run build:local` dans `components/super-ia`) build dans l'ordre Mother Core,
   Mother Desktop, Sonic Studio, Command Arcade, puis **échoue si un point d'entrée manque**
   (`dist/index.js`, `apps/mother-desktop/dist/index.html`,
   `integrations/sonic-repl/dist/{sonic-engine.html,index.html}`,
   `../command-arcade/dist/index.html`). Manifeste : `dist/build-local-manifest.json`.
2. **Staging** : `bash components/super-ia/install/pop-os/stage-pop-os.sh [out.tar.gz]`
   embarque désormais Core + Desktop + Sonic + **Arcade** (`opt/mother-pop-os/command-arcade/dist`,
   chemin attendu par Core pour `/arcade`) et **refuse de produire un paquet incomplet**.
3. **Install utilisateur** : `bash install-pop-os-user.sh <stage.tar.gz> [--port N]`
   vérifie le paquet **avant** toute modification, copie `command-arcade/`, puis vérifie
   les 4 modules **après** installation. Données `var/` jamais écrasées ; backup
   `mother-pop-os.bak-<ts>` avant chaque mise à jour ; rollback = restaurer le plus récent backup.

## Procédure reproductible (Alpha et Beta)

```bash
git pull --ff-only origin develop
node components/super-ia/scripts/build-local-all.mjs   # exit != 0 => ne pas packager
bash components/super-ia/install/pop-os/stage-pop-os.sh /tmp/mother-stage.tar.gz
~/.local/bin/mother-stop.sh                              # libère le port
bash components/super-ia/install/pop-os/install-pop-os-user.sh /tmp/mother-stage.tar.gz --port 3230
~/.local/bin/mother-start.sh
for p in /healthz /desktop /sonic /arcade; do curl -s -o /dev/null -w "$p %{http_code}\n" http://127.0.0.1:3230$p; done
# rollback si anomalie : restaurer ~/.local/share/mother-pop-os.bak-* le plus récent
```

## Tests effectués (environnement isolé, HOME=/tmp/iso-home, port 3299)

- Build 4/4 modules OK, manifeste généré.
- Install complète : /healthz /desktop /sonic /arcade = 200.
- Mise à jour : backup créé, marqueur `var/lib/mother` persistant, 4 routes 200.
- Arrêt/redémarrage : persistance OK.
- Paquet incomplet (arcade absent) : **rejeté avant modification**, install intacte.
- Rollback : backup restauré → 4 routes 200, données conservées.
- Tests unitaires super-ia : 444/444 pass. Production 3230 non modifiée (92f25cb4).
