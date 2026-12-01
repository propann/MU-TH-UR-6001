# CERTIFICATE-LIFECYCLE — cycle de vie des certificats (LINK-SECURITY-01, 2026-12-01)

- **Émission** : `IdentityStore.generate(id)` — paire de clés locale, certificat `MOTHER IDENTITY` auto-signé portant id + clé publique + date, signé ; empreinte SHA256 = identifiant épinglé.
- **Vérification** : `IdentityStore.verifyCert(cert, empreinte?)` — refus si certificat illisible/forgé ou si l'empreinte épinglée ne correspond pas (testé).
- **Preuve de possession** : signature de défi (`signChallenge`) sans transmettre la clé privée.
- **Rotation** : nouvelle identité → ré-enrôlement (nouvelle invitation + pair) ; l'ancienne est révoquée. L'empreinte change, l'id peut rester (l'épinglage detecte toute substitution).
- **Expiration** : invitations à TTL ; heartbeats sans renouvellement → machine offline (timeout, testé).
- **Révocation** : immédiate côté registre (`/revoke`), heartbeats refusés (testé).
- **Suppression d'une machine** : revoke + purge du registre ; la clé privée locale est détruite côté machine.
- **Duplication** : deux machines avec la même empreinte = même identité (refus de la seconde côté éplinglage).
- Certificats jamais dans Git ; registre `machines.json` en 0600 dans le home de contrôle.
