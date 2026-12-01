# Mother Core — image autonome depuis le dépôt (aucun artefact Git requis à l'exécution).
# Multi-stage : build Node 22 (tsc + Vite) puis runtime léger.
FROM node:22.14-alpine AS build
WORKDIR /src
COPY components/super-ia/package*.json components/super-ia/tsconfig.json ./components/super-ia/
COPY components/super-ia/apps/mother-desktop/package*.json components/super-ia/apps/mother-desktop/tsconfig.json components/super-ia/apps/mother-desktop/vite.config.ts ./components/super-ia/apps/mother-desktop/
RUN cd components/super-ia && npm ci --ignore-scripts
COPY components/super-ia ./components/super-ia
RUN cd components/super-ia && npm run build
RUN cd components/super-ia/apps/mother-desktop && npm ci --ignore-scripts && npm run build

FROM node:22.14-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /opt/mother
COPY --from=build /src/components/super-ia/dist ./lib/dist
COPY --from=build /src/components/super-ia/apps/mother-desktop/dist ./lib/apps/mother-desktop/dist
COPY --from=build /src/components/super-ia/package.json ./lib/core-package.json
RUN mkdir -p /var/lib/mother && addgroup -S -g 10001 mother && adduser -S -u 10001 -G mother mother && chown -R 10001:10001 /var/lib/mother
USER mother
EXPOSE 3230
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3230/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "lib/dist/index.js", "web", "serve", "--host", "127.0.0.1", "--port", "3230"]
