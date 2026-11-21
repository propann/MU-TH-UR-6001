# Changelog

## 1.0.0 - 2026-08-28

- demarrage local reproductible en une commande ;
- preflight des secrets, URL et configuration Compose ;
- readiness check connecte a PostgreSQL ;
- sauvegarde avec manifeste et sommes SHA-256 ;
- restauration avec verification et sauvegarde de securite ;
- CI d'integration demarrant n8n, PostgreSQL et le runner ;
- analyse Trivy des secrets et mauvaises configurations ;
- guides Coolify multi-VPS, operations et migration ;
- API publique et Swagger UI desactives par defaut ;
- remplacement de la variable obsolete `WEBHOOK_URL` par `N8N_WEBHOOK_URL`.

## 0.1.0 - 2026-08-28

- stack n8n 2.36.8 + PostgreSQL 16 ;
- task runner externe ;
- configuration Coolify sans reseau personnalise ni port publie ;
- healthchecks et volumes persistants ;
- scripts de secrets, validation et sauvegarde ;
- deux workflows d'exemple inactifs ;
- CI et Dependabot ;
- documentation des limites, mises a jour et retours arriere.
