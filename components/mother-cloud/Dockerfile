# Mother Cloud — image du core (FIX-CLOUD-01, multi-stage autonome).
# Contexte de build : racine du dépôt (Base Directory Coolify = /components/mother-cloud,
# le clone complet du dépôt est disponible, donc context ../.. fonctionne).
# L'image embarque UNIQUEMENT les artefacts compilés (jamais le dépôt Git, jamais de secrets).

FROM node:22-bookworm-slim AS build
# SHA de release injecté à la construction (Coolify build arg MOTHER_BUILD_SHA=develop@d8e74c1)
# pour que /healthz expose un build identifiable même sans .git dans le contexte.
ARG MOTHER_BUILD_SHA=""
ARG MOTHER_BUILD_BRANCH=""
ENV MOTHER_BUILD_SHA=${MOTHER_BUILD_SHA}
ENV MOTHER_BUILD_BRANCH=${MOTHER_BUILD_BRANCH}
WORKDIR /src
COPY components/super-ia/package*.json components/super-ia/tsconfig.json ./components/super-ia/
COPY components/super-ia/src ./components/super-ia/src
COPY components/super-ia/server.ts ./components/super-ia/server.ts
COPY components/super-ia/scripts ./components/super-ia/scripts
COPY components/super-ia/apps/mother-desktop/package*.json components/super-ia/apps/mother-desktop/tsconfig.json components/super-ia/apps/mother-desktop/vite.config.ts components/super-ia/apps/mother-desktop/index.html ./components/super-ia/apps/mother-desktop/
COPY components/super-ia/apps/mother-desktop/src ./components/super-ia/apps/mother-desktop/src
RUN cd components/super-ia && npm ci --ignore-scripts && npm run build \
 && cd apps/mother-desktop && npm ci --ignore-scripts && npm run build
# Sonic Studio autonome : sonic-engine.html n'est produit QUE par build-embedded.mjs
# (npm run build = vite build ne produit que index.html → /sonic 404, anomalie f73274c+).
COPY components/super-ia/integrations/sonic-repl ./components/super-ia/integrations/sonic-repl
RUN cd components/super-ia/integrations/sonic-repl && npm ci --ignore-scripts && npm run build && node build-embedded.mjs
# Command Arcade autonome (servi sous /arcade par le core) : build embarqué dans l'image.
COPY components/command-arcade/package*.json components/command-arcade/tsconfig.json components/command-arcade/vite.config.ts components/command-arcade/index.html ./components/command-arcade/
COPY components/command-arcade/src ./components/command-arcade/src
COPY components/command-arcade/musique ./components/command-arcade/musique
RUN cd components/command-arcade && npm ci --ignore-scripts && npm run build

FROM node:22-bookworm-slim AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /src/components/super-ia/dist ./lib/dist
COPY --from=build /src/components/super-ia/apps/mother-desktop/dist ./lib/apps/mother-desktop/dist
COPY --from=build /src/components/super-ia/integrations/sonic-repl/dist ./lib/integrations/sonic-repl/dist
# La route /arcade résout ../../../command-arcade/dist depuis lib/dist/web → /app/command-arcade/dist
COPY --from=build /src/components/command-arcade/dist ./command-arcade/dist
COPY --from=build /src/components/super-ia/package.json ./lib/core-package.json

# État persistant (identités, index, sessions) dans le volume /state — PAS le coffre.
ENV SUPERIA_HOME=/state
ENV AZOTH_VAULT_PATH=/vault
RUN mkdir -p /state /vault && chown -R node:node /state /vault /app
USER node

EXPOSE 3230
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3230/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

# 0.0.0.0 DANS le conteneur uniquement (opt-in MOTHER_ALLOW_NON_LOOPBACK=1) :
# le port n'est JAMAIS publié côté hôte (pas de section ports pour ce service),
# le core ne rejoint que le réseau privé interne, le gateway est la seule entrée.
CMD ["node", "lib/dist/index.js", "web", "serve", "--host", "0.0.0.0", "--port", "3230"]
