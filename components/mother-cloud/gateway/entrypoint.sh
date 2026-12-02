#!/bin/sh
# Gateway Mother Cloud — injection runtime du secret + démarrage Caddy.
# Règles : aucun mot de passe en clair, aucun secret dans l'image ni les logs,
# refus de démarrer sans hash bcrypt valide (échec propre, pas de boucle silencieuse).
set -eu

HASH="${MOTHER_GATEWAY_BASIC_HASH:-}"
PUBLIC_HOST="${MOTHER_PUBLIC_HOST:-}"
if ! printf '%s' "$PUBLIC_HOST" | grep -Eq '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?

if [ -z "$HASH" ]; then
  echo "ERREUR: MOTHER_GATEWAY_BASIC_HASH absent — le gateway refuse de démarrer sans authentification." >&2
  echo "Générez-le avec : caddy hash-password --plaintext '<mot de passe>' (ou docker run caddy ...)" >&2
  exit 1
fi

# bcrypt : $2a$/$2b$/$2y$ + coût 2 chiffres + 53 caractères base64 bcrypt ([./A-Za-z0-9])
if ! printf '%s' "$HASH" | grep -Eq '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$'; then
  echo "ERREUR: MOTHER_GATEWAY_BASIC_HASH n'est pas un hash bcrypt valide — démarrage refusé." >&2
  exit 1
fi

# sed : dans la partie remplacement, $ est littéral (seuls & et \ sont spéciaux) →
# le hash bcrypt passe intact. On n'affiche jamais la valeur.
sed -e "s|__BASIC_HASH__|${HASH}|" /etc/caddy/Caddyfile.template > /etc/caddy/Caddyfile
chmod 600 /etc/caddy/Caddyfile

# Vérification de chargement de la config (fail fast si Caddyfile invalide)
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null

exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
 || [ "${#PUBLIC_HOST}" -gt 253 ]; then
  echo "ERREUR: MOTHER_PUBLIC_HOST invalide ou absent." >&2
  exit 1
fi

if [ -z "$HASH" ]; then
  echo "ERREUR: MOTHER_GATEWAY_BASIC_HASH absent — le gateway refuse de démarrer sans authentification." >&2
  echo "Générez-le avec : caddy hash-password --plaintext '<mot de passe>' (ou docker run caddy ...)" >&2
  exit 1
fi

# bcrypt : $2a$/$2b$/$2y$ + coût 2 chiffres + 53 caractères base64 bcrypt ([./A-Za-z0-9])
if ! printf '%s' "$HASH" | grep -Eq '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$'; then
  echo "ERREUR: MOTHER_GATEWAY_BASIC_HASH n'est pas un hash bcrypt valide — démarrage refusé." >&2
  exit 1
fi

# sed : dans la partie remplacement, $ est littéral (seuls & et \ sont spéciaux) →
# le hash bcrypt passe intact. On n'affiche jamais la valeur.
sed -e "s|__BASIC_HASH__|${HASH}|" /etc/caddy/Caddyfile.template > /etc/caddy/Caddyfile
chmod 600 /etc/caddy/Caddyfile

# Vérification de chargement de la config (fail fast si Caddyfile invalide)
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null

exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
