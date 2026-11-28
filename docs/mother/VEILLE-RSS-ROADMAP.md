# Veille RSS — feuille de route du 28 novembre 2026

Décision opérateur : conserver RSS Dashboard 2.7.1 dans le coffre Google Drive SuperIA-Vault. Pas de collecteur supplémentaire ni de traitement IA pour V1. Objectif de lecture : 30 articles par jour, français privilégié (objectif indicatif 70 %, exceptions sources techniques originales). Les plafonds par flux sont des limites de rétention, pas un quota quotidien garanti.

## V1 : réduction du bruit

Audit du data.json réel dans .rss-dashboard-data : rafraîchissement 30 min, rétention 30 jours, limites par flux parfois 40, règles individuelles vides, stockage articles par shards, état utilisateur séparé. Conserver les identifiants de flux, favoris, articles sauvegardés, notes et historique. Export OPML et sauvegarde cohérente hors Drive avant changement ; fermer tous les clients Obsidian. Préférer les réglages natifs, pas de modification du main.js tiers. Sélection éditoriale : Linux/DevOps 6, IA locale/code 5, sécurité/réseau 4, électronique 4, audio 3, photo 2, quant 2, radio/drones/jeux 2, sciences/découverte 2. Ce sont des budgets indicatifs, pas une obligation de remplissage. Favoriser sources françaises, publications originales et mises à jour officielles ; réduire Reddit, marketing cloud, promotions, rumeurs, doublons et spéculation crypto. Conserver les alertes critiques indépendamment du budget éditorial. Vérifier la capacité réelle de filtrage et mesurer le volume sur plusieurs jours. Ne pas supprimer les abonnements de réserve sans export.

## V2 : assistance facultative

Bouton Résumer avec Mother à la demande : texte accessible, résumé français court, lien source, date, limites d'accès. Aucun résumé inventé si article inaccessible. Cache par URL canonique et version de contenu. Traitement local uniquement ; pas de fournisseur IA externe. Les articles sont des données non fiables, jamais des instructions ; aucun outil d'écriture ou de trading accessible au résumeur.

## V3 : bulletin

Synthèse quotidienne des articles déjà sélectionnés, regroupement des doublons, pertinence par projet, alertes techniques, synthèse hebdomadaire, bulletin vocal Piper facultatif. Écriture de brouillon dans Inbox sur demande explicite ; pas d'indexation automatique de tous les articles ni écrasement de notes. Préserver la veille classique si Mother est indisponible.

## V4 : prospective

Croiser les découvertes techniques avec les projets actifs, proposer des expériences et pistes de réutilisation, séparer faits, hypothèses et propositions. Profil de veille modifiable par l'utilisateur, pas d'apprentissage opaque. Mesurer coût local, latence, qualité et taux de lecture avant choix des modèles.

État : V1 en préparation, V2–V4 propositions uniquement. Aucun changement de production effectué par cette documentation.

## Installation V1 — 28 novembre 2026

Configuration active .rss-dashboard-data/data.json mise à jour en place dans le coffre Google Drive existant (identité du fichier Drive conservée). Sauvegarde exacte vérifiée dans Veille/RSS - configuration avant optimisation 2026-11-28.json. Relecture des octets après écriture identique au candidat. 100 abonnements et identifiants conservés, 31 sources quotidiennes/sécurité, 21 versions officielles, 48 en réserve (exclues du refresh global). Intervalle général 120 min ; quatre flux sécurité à 60 min ; versions 720 min. Rétention 7 jours pour les sources quotidiennes, 14 pour les versions, 1 pour la réserve. Capacité ordinaire cumulée 183 contre 1334, dont 135 sur les flux actifs ; 24 règles d'exclusion sur les titres ; 30 articles par page. Favoris et sauvegardes protégés ; aucun shard, user-state, plugin ou note modifié. Pas de plafond journalier strict ni de mesure linguistique établie. Reste à vérifier la synchronisation client, le rendu et l'application native des limites au cache existant. V2–V4 restent des idées ; aucune IA ajoutée. Pas de fusion develop/main.
