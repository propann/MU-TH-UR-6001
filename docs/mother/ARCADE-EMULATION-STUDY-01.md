# ARCADE-EMULATION-STUDY-01 — Étude d'intégration des émulateurs Game Boy / GBC / GBA

- **Mission** : MU-TH-UR 6001 · GAMMA-02 LOT 05
- **Date** : 2026-12-03 · **Branche** : `fix/command-arcade-layout`
- **Statut** : étude réalisée — **aucun moteur choisi définitivement ni intégré** (validation opérateur requise avant toute intégration).
- **Règle absolue** : aucune ROM commerciale, aucun BIOS propriétaire dans Git ; aucune ROM stockée sur IONOS ; ROM/BIOS/sauvegardes uniquement sur les machines personnelles ; qualification future avec ROM de test autorisées / homebrew uniquement.

## 1. Contraintes de cible

| Critère | Exigence |
|---|---|
| Environnement | Navigateur (Chromium/Firefox récents), 100 % hors ligne après chargement |
| Moteur | JavaScript + WebAssembly, intégrable dans React 18 / Vite 6 existant (aucun nouveau framework) |
| Plates-formes | Windows 11 et Linux (Pop!_OS) — build WASM identique, testés des deux côtés |
| Entrées | Clavier (AZERTY/QWERTY) + manettes USB (Gamepad API) |
| Audio | Web Audio, volume réglable, arrêt propre au retour au sélecteur |
| Persistance | SRAM (sauvegardes in-game) + save states, stockage local machine uniquement (localStorage/IndexedDB) |
| Taille | Dépendance raisonnable embarquée dans le bundle (pas de CDN) |
| Licences | compatibles avec un projet privé ; préférer MIT/MPL/BSD ; GPL acceptable si moteur isolé en dépendance (vérifier les obligations) |

## 2. Candidats étudiés — Game Boy / Game Boy Color

| Moteur | Langage/WASM | Licence | Précision | Audio | Taille dép. | États |
|---|---|---|---|---|---|---|
| **SameBoy** (libretro core WASM) | C → WASM | GPL-2.0 (à confirmer à l'intégration) | Excellente (accuracy-focused, passe les suites de tests) | Web Audio OK | ~1 Mo core | SRAM + save states OK |
| **binjgb** (binji) | C → WASM | **MIT** | Très bonne (passe ~tous les tests Blargg) | Web Audio OK | **~100 Ko** (le plus léger) | Save states OK, SRAM OK |
| **gambatte** (sinamas) + build WASM | C++ → WASM | GPL-2.0 | Très bonne | OK | ~300 Ko | Save states OK |
| **Emulicious** | C# → WASM (WPF/Blazor) | Licence custom gratuite (non OSI) | Excellente | OK | ~2 Mo | Debugger riche ; intégration React moins directe |
| **Gearboy** | C++ → WASM (libretro) | MIT | Bonne | OK | ~500 Ko | Bon compromis |

## 3. Candidats étudiés — Game Boy Advance

| Moteur | Langage/WASM | Licence | Précision | Audio | Taille dép. | États |
|---|---|---|---|---|---|---|
| **mGBA** (core libretro WASM) | C → WASM | **MPL-2.0** | Excellente (référence GBA) | Excellente (GPSound) | ~1–2 Mo | Save states + SRAM excellents ; **supporte aussi GB/GBC** |
| **nanoBoyAdvance** | C++ → WASM | GPL-3.0 | Excellente (passe les suites agb/pyrite) | Très bonne | ~1 Mo | Save states OK |
| **SkyEmu** | C++ → WASM | GPL-3.0 | Très bonne | Bonne | ~1 Mo | Interface standalone ; intégration React à enrober |
| **VBA-M** (core libretro WASM) | C++ → WASM | GPL-2.0 | Bonne (âgée) | Moyenne | ~1 Mo | Save states OK |

## 4. Faisabilité d'un moteur partagé GB/GBC + GBA

- **mGBA couvre les trois plates-formes** (GB, GBC, GBA) dans un seul core WASM, licence MPL-2.0 (permissive, compatible projet privé). Une **seule dépendance moteur** servirait les deux tuiles du sélecteur, avec **deux interfaces distinctes** (rendu, réglages, bibliothèque de ROM séparés par namespace `mother.gb.` / `mother.gba.`).
- Alternative « précision maximale » : SameBoy (GB/GBC) + nanoBoyAdvance (GBA) — deux moteurs, deux licences GPL, mais meilleure exactitude GB/GBC.
- **Recommandation d'étude** : mGBA partagé (un moteur, deux interfaces) ; repli SameBoy + nanoBoyAdvance si la précision GB/GBC est jugée insuffisante en qualification.

## 5. Contrat commun d'intégration (proposé, à valider)

```ts
interface EmulatorContract {
  loadRom(rom: Uint8Array, meta: { name: string; sha256: string }): Promise<void>;
  start(): void;            // démarre la boucle (rAF + WASM)
  pause(): void;            // gèle la boucle, coupe le son, aucune consommation
  resume(): void;
  restart(): void;          // reset du core, ROM rechargée
  stop(): void;             // arrêt propre : boucle, timers, audio, listeners clavier/manette
  setVolume(v: number): void;              // 0..1
  configureInput(map: InputMap): void;     // clavier AZERTY/QWERTY + gamepad USB
  saveState(): Promise<Uint8Array>;        // save state complet
  restoreState(data: Uint8Array): Promise<void>;
  persistSram(): Promise<void>;            // flush SRAM vers stockage local
}
```

Règles : la boucle WASM est stoppée au retour au Mother Arcade Center (un seul jeu actif) ; aucune donnée ROM hors de la machine ; la bibliothèque de ROM locales pointe vers un dossier choisi par l'utilisateur (File System Access API), jamais vers IONOS.

## 6. Plan de qualification futur (hors périmètre GAMMA-02)

1. Intégrer le moteur retenu derrière le contrat, dans une branche dédiée après validation.
2. ROM de test autorisées uniquement (homebrew : ex. suite Blargg, ROM de test libres de droits).
3. Recette : chargement ROM, start/pause/resume/restart/stop, volume, clavier + manette USB, SRAM persistée après rechargement, save state, hors ligne, 1366×768 et 1920×1080, Windows + Linux.

## 7. Limites de cette étude

Comparaison basée sur la documentation publique des moteurs au 2026-12-03 ; licences et tailles à **revérifier au moment de l'intégration** (pinning de version + vérification de licence dans le dépôt du moteur). Aucun code d'émulateur n'a été téléchargé ni installé pendant GAMMA-02.
