# Mother Cloud — image du composant cloud (convergence session 6 : multi-stage autonome).
# Contexte de build : racine du dépôt. L'image embarque UNIQUEMENT les artefacts
# compilés (jamais le dépôt Git, jamais de secrets) :
#   lib/dist                          = Mother Core (tsc)
#   lib/apps/mother-desktop/dist      = cockpit Vite
#   lib/integrations/sonic-repl/dist  = Sonic Studio autonome (route /sonic)
# Layout identique au paquet .deb pour réutiliser les résolutions de chemins telles quelles.

FROM node:22-bookworm-slim AS build
WORKDIR /src
COPY components/super-ia/package*.json components/super-ia/tsconfig.json ./components/super-ia/
COPY components/super-ia/src ./components/super-ia/src
COPY components/super-ia/server.ts ./components/super-ia/server.ts
COPY components/super-ia/scripts ./components/super-ia/scripts
COPY components/super-ia/apps/mother-desktop/package*.json components/super-ia/apps/mother-desktop/tsconfig.json components/super-ia/apps/mother-desktop/vite.config.ts components/super-ia/apps/mother-desktop/index.html ./components/super-ia/apps/mother-desktop/
COPY components/super-ia/apps/mother-desktop/src ./components/super-ia/apps/mother-desktop/src
RUN cd components/super-ia && npm ci --ignore-scripts && npm run build \
 && cd apps/mother-desktop && npm ci --ignore-scripts && npm run build
COPY components/super-ia/integrations/sonic-repl ./components/super-ia/integrations/sonic-repl
RUN cd components/super-ia/integrations/sonic-repl && npm ci --ignore-scripts 2>/dev/null; \
    (test -f dist/sonic-engine.html || npm run build 2>/dev/null || true)

FROM node:22-bookworm-slim AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /src/components/super-ia/dist ./lib/dist
COPY --from=build /src/components/super-ia/apps/mother-desktop/dist ./lib/apps/mother-desktop/dist
COPY --from=build /src/components/super-ia/integrations/sonic-repl/dist ./lib/integrations/sonic-repl/dist
COPY --from=build /src/components/super-ia/package.json ./lib/core-package.json

# Données persistantes (identité, coffres, index, veille) dans le volume /data.
ENV SUPERIA_HOME=/data
ENV SUPERIA_DOCS_ROOT=/data/docs
RUN mkdir -p /data && chown -R node:node /data /app
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

# 0.0.0.0 DANS le conteneur uniquement (opt-in MOTHER_ALLOW_NON_LOOPBACK=1) :
# compose ne publie que 127.0.0.1 côté hôte, le proxy Coolify fait le TLS public,
# et MOTHER_ALLOWED_HOSTS restreint les Host acceptés (anti DNS-rebinding).
CMD ["node", "lib/dist/index.js", "web", "serve", "--host", "0.0.0.0", "--port", "3000"]
