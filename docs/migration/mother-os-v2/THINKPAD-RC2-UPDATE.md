# THINKPAD — préparation de la mise à jour vers RC2

Date : 2026-12-01. À ce jour, seul le tag **`v2.0.0-rc.1`** (@ `1490cef`) est publié ; aucune branche/tag RC2 n'existe encore (`git ls-remote` vérifié en début de session 3). Procédure prête pour le jour où RC2 sera publié.

## Procédure de mise à jour (sans perte de données)

```bash
cd /home/azoth/MU-TH-UR-6001
git fetch origin --tags
git tag | grep rc          # attendre v2.0.0-rc.2
git checkout workstation/thinkpad-v2 && git pull --ff-only   # jamais de merge auto avec l'intégration
# rebase propre de la branche dédiée sur le nouveau checkpoint si demandé :
#   git rebase origin/v2.0.0-rc.2   (résoudre, tester, ne jamais forcer de push)

# build + paquet (Go 1.23.4 installé en user-level : ~/go/bin/go)
cd components/super-ia && npm ci --ignore-scripts && npm run build
cd apps/mother-desktop && npm ci --ignore-scripts && npm run build
cd ../.. && bash components/super-ia/install/thinkpad/stage-thinkpad.sh /home/azoth/mother-thinkpad-stage.tar.gz

# arrêt propre de l'instance live, remplacement, redémarrage (données conservées)
curl -s http://127.0.0.1:3230/healthz   # vérifier qu'elle tourne
pkill -f 'mother-thinkpad/lib/dist/index.js' || true
rm -rf /home/azoth/.local/mother-thinkpad && mkdir -p /home/azoth/.local/mother-thinkpad
tar -xzf /home/azoth/mother-thinkpad-stage.tar.gz -C /home/azoth/.local/mother-thinkpad --strip-components=2
~/.local/bin/mother-thinkpad-start.sh &
sleep 5; curl -s http://127.0.0.1:3230/healthz; curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3230/desktop
curl -s http://127.0.0.1:3230/api/vaults    # coffre toujours monté, index conservé
```

## Ce qui est préservé automatiquement

- `SUPERIA_HOME=~/.mother-thinkpad` : identité Connect, coffres montés (`vaults.json`), index documentaire (`vault-index/`), veille (`watch.sqlite`), conversations, journaux — **hors du paquet**, jamais écrasés.
- Montage FUSE RO du coffre : inchangé (vérifier `mount | grep SuperIA-Vault-RO`).
- Anciennes instances 3210/8765/3220 : non touchées. Rollback : re-extraire l'ancien tar.gz (conservé) et relancer.

## Check-list post-update

- [ ] `node --test tests/*.test.mjs` → 354/354 (ou plus) PASS
- [ ] `/healthz`, `/desktop` 200, `/sonic` 200
- [ ] `/api/vaults` : coffre dispo, index conservé ; rescan si RC2 change le format d'index
- [ ] `/api/watch/status` : 100 flux présents
- [ ] chat local (qwen2.5:3b) + sélection modèle OK
- [ ] commit des écarts éventuels sur `workstation/thinkpad-v2`, push (jamais de force)
