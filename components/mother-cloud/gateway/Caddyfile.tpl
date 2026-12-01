# Gateway Mother Cloud — point d'entrée distant authentifié.
# TLS terminé par le proxy Coolify (domaine public) ; Caddy interne sur 8443 loopback.
# Auth : HTTP Basic (hash bcrypt injecté depuis le secret MOTHER_GATEWAY_BASIC_HASH).
# Le core reste en loopback strict (network_mode: service:mother-gateway) : le gateway
# est la SEULE face exposée. /healthz reste public (ne révèle rien).
# TODO Phase 2 (agent principal) : remplacer par sessions cookie signées côté core.
{
	auto_https off
	admin off
}

:8443 {
	handle /healthz {
		respond "OK" 200
	}

	handle {
		# hash bcrypt injecté au démarrage (sed) depuis le secret — les $ du hash
		# casseraient la substitution d'env Caddyfile, d'où le template.
		basic_auth {
			mother __BASIC_HASH__
		}
		reverse_proxy 127.0.0.1:3230 {
			# le core n'accepte que les Host loopback sur SON port (anti DNS-rebinding)
			header_up Host 127.0.0.1:3230
		}
	}

	header {
		Strict-Transport-Security "max-age=31536000"
		X-Content-Type-Options "nosniff"
		Referrer-Policy "no-referrer"
		Content-Security-Policy "default-src 'self'; frame-ancestors 'self'"
	}
}
