# Mother Cloud — image du composant cloud (RC3).
# Contexte de build : racine du dépôt (voir deploy/coolify/docker-compose.yml).
# L'image embarque UNIQUEMENT les artefacts compilés (jamais le dépôt Git) :
#   lib/dist                    = Mother Core (tsc, autonome, lz-string vendored)
#   lib/apps/mother-desktop/dist= cockpit Vite
#   lib/integrations/sonic-repl/dist = Sonic Studio autonome (route /sonic)
# Layout identique au paquet .deb (/opt/mother/<profil>/lib/...) pour que les
# résolutions de chemins du serveur (import.meta.dirname) fonctionnent à l'identique.

FROM node:22-bookworm-slim AS runner
ENV NODE_ENV=production
WORKDIR /app

# Artefacts compilés uniquement — aucun code source, aucun node_modules, aucun secret.
COPY components/super-ia/dist ./lib/dist
COPY components/super-ia/apps/mother-desktop/dist ./lib/apps/mother-desktop/dist
COPY components/super-ia/integrations/sonic-repl/dist ./lib/integrations/sonic-repl/dist
COPY components/super-ia/package.json ./lib/core-package.json

# Données persistantes (identité, coffres, index, veille) dans un volume dédié.
ENV SUPERIA_HOME=/data
ENV SUPERIA_DOCS_ROOT=/data/docs
RUN mkdir -p /data && chown -R node:node /data /app
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

# 0.0.0.0 dans le conteneur uniquement : compose ne publie que 127.0.0.1 côté hôte,
# et le gateway Coolify fait le TLS public. MOTHER_ALLOWED_HOSTS doit contenir le
# domaine public exact (voir deploy/coolify/.env.example).
CMD ["node", "lib/dist/index.js", "web", "serve", "--host", "0.0.0.0", "--port", "3000"]
