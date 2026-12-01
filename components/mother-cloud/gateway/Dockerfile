# Gateway Mother Cloud — image reproductible, Caddyfile INTÉGRÉ à l'image
# (plus de montage depuis un répertoire temporaire Coolify : cause d'échec f73274c).
# Aucun secret dans l'image : le hash bcrypt est injecté au RUNTIME par entrypoint.sh.
FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile.template
COPY entrypoint.sh /entrypoint.sh
RUN chmod 500 /entrypoint.sh
EXPOSE 8443
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://localhost:8443/healthz || exit 1
ENTRYPOINT ["/entrypoint.sh"]
