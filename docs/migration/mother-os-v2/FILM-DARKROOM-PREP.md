# FILM-DARKROOM-PREP — Préparation V16 Darkroom (étude uniquement)

Date : 2026-12-01. Branche : `feat/mother-v2-photo-lab`. Aucune inversion implémentée ici.

## 1. Procédés étudiés

| Procédé | Spécificité | Contrainte |
|---|---|---|
| Négatif N&B argentique | inversion + courbe caractéristique de l'émulsion | ne JAMAIS présenter une inversion naive comme pro |
| Négatif couleur (C-41) | masque orange (~kodak 2574) + 3 couches | correction masque + balance couleur par émulsion |
| Diapositive (E-6) | inversion directe | profil par émulsion |
| Détection des cadres | bords de pellicule, perforations | détection par seuillage + Hough sur le scan |
| Pellicule 35 mm | 24×36, perforations Kodak | gabarit connu |
| Demi-format Olympus Pen FT | 18×24 (half-frame) | 2 vues par cadre 24×36 — gabarit spécifique |
| Numérisation par appareil numérique | APN + macro + source lumineuse | profil de l'appareil, pas de « vraie » émulsion |

## 2. Modèle FilmRoll (contrat proposé, à figer en V16)

```ts
interface FilmRoll {
  id: string;              // ex. roll-2026-12-01-penft-01
  camera?: string;         // appareil de prise de vue
  lens?: string;           // objectif
  emulsion: string;        // ex. "Ilford HP5+ 400", "Kodak Gold 200"
  iso: number;             // sensibilité nominale
  developer?: string;      // révélateur
  developmentNotes?: string;
  date?: string;           // date de la prise de vue
  format: "35mm" | "half-frame-pen" | "120" | "other";
  frames: { index: number; assetId: AssetId; notes?: string }[]; // vues -> assets scannés
  createdAt: string;
}
```

## 3. Règles de probité

- **Aucune inversion couleur approximative présentée comme professionnelle** : le Darkroom V16 devra documenter la chaîne (profil émulsion + masque + balance) et marquer les résultats « simulation » quand le profil exact est inconnu.
- Scans = originaux immuables dans l'Asset Store (SHA256) ; inversions = dérivés (recettes) avec `derivesFrom` + `recipeHash`.
- Planches-contact argentiques = job `contact-sheet` (déjà réel en V15).
- Tout traitement reste local, non destructif, testé sur scans synthétiques ou licences compatibles.
