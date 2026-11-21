# Politique de securite

## Ne jamais publier

- mots de passe PostgreSQL ;
- `N8N_ENCRYPTION_KEY` ;
- token d'authentification du task runner ;
- credentials n8n, cookies, exports contenant des secrets ;
- sauvegardes ou fichiers `.env`.

Si un secret apparait dans Git, supprimer le fichier ne suffit pas : revoquer le
secret, en creer un nouveau, verifier l'historique et les journaux d'utilisation.
La CI analyse les commits avec Trivy, mais ce controle ne remplace pas la
rotation d'un secret deja expose.

## Avant exposition a Internet

- utiliser exclusivement HTTPS ;
- garder PostgreSQL et le broker sans port public ;
- utiliser un mot de passe unique et activer la double authentification n8n ;
- conserver la cle de chiffrement dans un coffre distinct du VPS ;
- limiter les acces administrateur Coolify et GitHub ;
- garder API publique, Swagger UI et community nodes desactives s'ils sont inutiles ;
- configurer SMTP pour permettre la recuperation du compte ;
- examiner chaque workflow importe avant activation ;
- sauvegarder, verifier les sommes SHA-256 et tester une restauration isolee ;
- maintenir n8n, PostgreSQL, Docker et l'hote a jour.

## Signaler un probleme

Ne pas ouvrir d'issue publique contenant une preuve exploitable ou un secret.
Contacter d'abord le mainteneur via son profil GitHub avec un resume non
sensible, la version concernee et une reproduction expurgee.
