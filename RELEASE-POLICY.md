# Politique de livraison — Mother OS

## Canaux

RECETTE : SHA candidat isolé, données fictives ou copies autorisées, accès authentifié.
STABLE : version qualifiée, promue sur main après validation opérateur.

## Gates

1. P0 sécurité clôturé ou décision explicite de l'opérateur documentée.
2. SHA candidat figé sur develop, inventaire des tags et releases existants.
3. Builds, tests automatisés, contrôle confidentialité et dépendances.
4. Recette réelle des fonctions et des profils matériels concernés.
5. Distributions hors Git, empreintes SHA256, signature selon mécanisme existant, manifeste du SHA.
6. Sauvegarde et rollback vérifiés ; validation opérateur avant promotion main.
7. Publication manuelle autorisée et vérification du SHA effectivement servi.

Les versions Mother OS suivent SemVer ; les candidats utilisent v2.0.0-rc.N avec N déterminé après inventaire. Les versions indépendantes de Mother Link et NOVPN ne fixent pas la version Mother OS. Les tags archive/* existants sont conservés. Ne jamais annoncer stable sans qualification générale.

Aucun force-push, aucun trading réel, aucune suppression de branche sans autorisation, aucun déploiement automatique implicite.
