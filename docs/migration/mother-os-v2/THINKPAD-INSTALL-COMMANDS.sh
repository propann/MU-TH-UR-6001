#!/usr/bin/env bash
# V18C — commandes exactes d'installation physique (à exécuter par l'opérateur, sudo ponctuel).
# Aucun mot de passe n'est demandé ni stocké par l'agent.
set -euo pipefail
REPO=/home/azoth/MU-TH-UR-6001-vibe
DEB=$REPO/components/super-ia/distributions/mother-os_2.0.0-local_amd64.deb
REL=$REPO/components/super-ia/distributions/release.json
PUB=$REPO/components/super-ia/distributions/release.pub

# 0. Vérification cryptographique (sans sudo) : signature épinglée + sha256
node - "$REL" "$PUB" "$DEB" <<'EOF'
const fs=require('fs'),{createHash,createPublicKey,verify}=require('crypto');
const [rel,pub,deb]=process.argv.slice(2);
const r=JSON.parse(fs.readFileSync(rel,'utf8')), pinned=fs.readFileSync(pub,'utf8').trim();
if(r.publicKey.trim()!==pinned) throw new Error('clé inconnue');
const {signature,...rest}=r;
if(!verify(null,Buffer.from(JSON.stringify(rest)),createPublicKey(pinned),Buffer.from(signature,'base64'))) throw new Error('signature invalide');
const a=r.artifacts.find(x=>x.name.endsWith('amd64.deb'));
const h=createHash('sha256').update(fs.readFileSync(deb)).digest('hex');
if(h!==a.sha256) throw new Error('sha256 mismatch');
console.log('signature + sha256 OK');
EOF

# 1. Extraction du paquet profil workstation vers /opt/mother-thinkpad (sudo)
sudo rm -rf /tmp/mother-os-extract
sudo mkdir -p /tmp/mother-os-extract
sudo dpkg-deb -x "$DEB" /tmp/mother-os-extract
sudo mkdir -p /opt/mother-thinkpad/var/lib/mother
sudo cp -r /tmp/mother-os-extract/opt/mother/workstation/bin /opt/mother-thinkpad/
sudo cp -r /tmp/mother-os-extract/opt/mother/workstation/lib /opt/mother-thinkpad/
sudo cp -r /tmp/mother-os-extract/opt/mother/workstation/etc /opt/mother-thinkpad/
sudo cp -r /tmp/mother-os-extract/opt/mother/workstation/share /opt/mother-thinkpad/
sudo chown -R root:root /opt/mother-thinkpad
sudo chmod 0755 /opt/mother-thinkpad/bin/*

# 2. Service systemd (unité durcie, port 3230, données dans var/)
sudo tee /etc/systemd/system/mother-thinkpad.service >/dev/null <<'EOF'
[Unit]
Description=Mother OS V2 — ThinkPad (Core + Desktop, loopback 3230)
After=network-online.target
[Service]
Type=simple
Environment=SUPERIA_HOME=/opt/mother-thinkpad/var/lib/mother
Environment=SUPERIA_DOCS_ROOT=/opt/mother-thinkpad/var/lib/mother/docs
ExecStart=/usr/bin/node /opt/mother-thinkpad/lib/dist/index.js web serve --host 127.0.0.1 --port 3230
Restart=on-failure
RestartSec=5s
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=read-only
UMask=0077
[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now mother-thinkpad.service

# 3. Raccourci menu applications (niveau utilisateur, déjà en place dans ~/.local/share/applications)
#    mother-thinkpad.desktop créé par l'agent — aucune action requise.

# 4. Vérifications
sleep 3
curl -s http://127.0.0.1:3230/healthz
curl -s -o /dev/null -w "desktop: %{http_code}\n" http://127.0.0.1:3230/desktop
sudo systemctl status mother-thinkpad.service --no-pager | head -5
echo "Mother Desktop : http://127.0.0.1:3230/desktop"
