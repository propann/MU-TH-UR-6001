.PHONY: validate preflight secrets local-up local-down health logs backup restore

ENV_FILE ?= .env.local
COMPOSE_FILE ?= compose.yaml

validate:
	bash scripts/validate.sh

preflight:
	bash scripts/preflight.sh --env-file "$(ENV_FILE)"

secrets:
	bash scripts/generate-secrets.sh

local-up:
	bash scripts/bootstrap-local.sh

local-down:
	docker compose --env-file .env.local -f compose.yaml -f compose.local.yaml down

health:
	bash scripts/healthcheck.sh --env-file "$(ENV_FILE)" --compose-file "$(COMPOSE_FILE)"

logs:
	docker compose --env-file "$(ENV_FILE)" -f "$(COMPOSE_FILE)" logs --tail=200 postgres n8n n8n-runner

backup:
	bash scripts/backup.sh --env-file "$(ENV_FILE)" --compose-file "$(COMPOSE_FILE)"

restore:
	@test -n "$(BACKUP)" || (echo "Usage: make restore BACKUP=backups/<date>" >&2; exit 2)
	bash scripts/restore.sh "$(BACKUP)" --env-file "$(ENV_FILE)" --compose-file "$(COMPOSE_FILE)" --yes
