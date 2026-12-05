#!/usr/bin/env bash
set -euo pipefail
# Package modes must not depend on the operator's umask.
umask 022
cd "$(dirname "$0")/.."
arch="$(dpkg --print-architecture)"
case "$arch" in amd64|arm64) ;; *) echo "Architecture non prise en charge" >&2; exit 1;; esac
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
pkg="$out/mother-link"
install -d "$pkg/DEBIAN" "$pkg/usr/bin" "$pkg/lib/systemd/system" "$pkg/usr/share/doc/mother-link"
CGO_ENABLED=0 go build -trimpath -o "$pkg/usr/bin/mother-link" .
sed 's@/usr/local/bin/mother-link@/usr/bin/mother-link@g' deploy/mother-link.service > "$pkg/lib/systemd/system/mother-link.service"
cp README.md "$pkg/usr/share/doc/mother-link/README.md"
cat > "$pkg/DEBIAN/control" <<EOF
Package: mother-link
Version: 0.1.0~rc5
Architecture: $arch
Maintainer: Mother Link project
Depends: systemd, adduser
Description: Authenticated local AI compute agent
EOF
cat > "$pkg/DEBIAN/postinst" <<'EOF'
#!/bin/sh
set -e
if [ "$1" = configure ]; then
  getent group mother-link >/dev/null || addgroup --system mother-link
  id mother-link >/dev/null 2>&1 || adduser --system --ingroup mother-link --no-create-home --home /nonexistent mother-link
  install -d -o root -g mother-link -m 0750 /etc/mother-link
  if [ -d /run/systemd/system ]; then systemctl daemon-reload; fi
fi
EOF
cat > "$pkg/DEBIAN/prerm" <<'EOF'
#!/bin/sh
set -e
if [ "$1" = remove ] && [ -d /run/systemd/system ]; then
  systemctl disable --now mother-link.service
fi
EOF
chmod 0755 "$pkg/DEBIAN/postinst" "$pkg/DEBIAN/prerm" "$pkg/usr/bin/mother-link"
chmod 0644 "$pkg/DEBIAN/control" "$pkg/lib/systemd/system/mother-link.service" "$pkg/usr/share/doc/mother-link/README.md"
find "$pkg" -type d -exec chmod 0755 {} +
mkdir -p dist
dpkg-deb --root-owner-group --build "$pkg" "dist/mother-link_0.1.0~rc5_$arch.deb"
