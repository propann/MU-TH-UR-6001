# Identité machine (V06B)

Chaque machine Mother possède une identité cryptographique propre, persistée localement, jamais exportée.

## Format

- Paire de clés **ECDSA P-256** (`<home>/connect/identity.key`, mode 0600).
- Certificat d'identité = manifeste JSON signé (`{v, id, role, iat, pub}`) en PEM custom `MOTHER IDENTITY`.
- **Empreinte** = SHA256 du certificat PEM — identifiant vérifiable présenté aux pairs.
- L'identifiant machine est `MOTHER_NODE_ID` (défaut `mother-core`), pattern `^[a-z0-9][a-z0-9._-]{1,62}$`.

## Règles

- La **clé privée ne quitte jamais la machine** : jamais transmise, jamais dans les réponses API (testé), jamais dans Git.
- Vérification mutuelle par empreinte épinglée : un certificat dont l'empreinte ne correspond pas à l'enregistrement est refusé (401/403).
- Preuve de possession par défi signé (challenge/response), jamais par échange de clé.
- Rotation : nouvelle paire → nouvel empreinte → ré-appairage + approbation opérateur.
- Révocation : heartbeats refusés immédiatement ; la levée nécessite une nouvelle approbation explicite.
- Le transport mTLS (certificats X.509) reste assuré par l'agent Mother Link Go (`pairing.go`) ; V06B ajoute la vérification d'identité applicative au-dessus.
