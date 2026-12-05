# NATIVE-DEPENDENCIES — PC fixe Pop!_OS

Audit réel du 2026-12-01. « Installé » = fonctionne réellement sur cette machine.

| Moteur | État réel | Détail |
|---|---|---|
| **sharp / libvips** | ✅ installé (npm, embarqué dans le paquet) | binaires précompilés musl/glibc ; thumbnail 19 ms, preview 66 ms mesurés |
| **LibRaw** | ✅ double : `libraw-wasm` 1.6.0 (npm, WASM précompilé, décodage réel DNG/NEF/RW2) + `libraw.so.23` natif présent système | raw-develop isolé 2,5 s / 284 Mo RSS sur DNG 3474×2314 |
| **ExifTool** | ✅ **13.11 installé en utilisateur** (`~/.local/bin/exiftool` → `~/.local/share/mother-pop-os/opt/exiftool`, embarqué dans le paquet par `stage-pop-os.sh`) | lit CR2/CR3/DNG/NEF/RW2/TIFF des fixtures (Canon 350D/M50, Nikon D70, Panasonic LX3). Alternative sudo : `sudo apt install libimage-exiftool-perl` (candidat 12.76) |
| **LittleCMS** | ✅ `liblcms2.so.2` présent système ; gestion ICC via sharp/libvips | conversion sRGB/AdobeRGB OK, TIFF 16 bits via writer maison |
| **vips CLI** | ❌ non installé (inutile : sharp embarque libvips) | commande opérateur si besoin : `sudo apt install libvips-tools` |
| **OpenCV** | ❌ non installé, non requis à ce stade | — |
| **GPhoto2** | ❌ non installé (import par carte SD/USB direct) | commande opérateur si besoin : `sudo apt install gphoto2` |
| **Perl** | ✅ 5.38.2 (requis par ExifTool) | — |

## Formats qualifiés (fixtures sous licence libre, `tests/fixtures/raw/`)

| Format | Détection | Métadonnées ExifTool | Décodage réel | Développement complet |
|---|---|---|---|---|
| CR2 (EOS 350D) | ✅ | ✅ | ⚠️ fixture header-only (pas de données capteur) | ⚠️ idem — fixture CI cc à prévoir |
| CR3 (EOS M50) | ✅ (`ftyp`+`crx `) | ✅ | ⚠️ idem | ⚠️ idem |
| DNG | ✅ | ✅ | ✅ 3474×2314 pixels réels | ✅ raw-develop 2,5 s |
| NEF (D70) | ✅ | ✅ | ✅ 3039×2014 | ✅ |
| RW2 (LX3) | ✅ (`IIU\0`) | ✅ | ✅ 3664×2754 | ✅ |
| ORF (E-M5 II) | ✅ (`IIRO`) | ✅ | à qualifier (fixture synthétique) | à qualifier |
| TIFF 16 bits | ✅ | ✅ | ✅ | ✅ export writeTiff16 |
| JPEG / PNG | ✅ | ✅ | ✅ | ✅ |

Aucune simulation : un RAW sans données capteur n'est jamais présenté comme décodé (voir PHOTO-FORMAT-COMPATIBILITY.md).
