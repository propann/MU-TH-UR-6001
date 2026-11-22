#!/usr/bin/env python3
"""Préparer hors Git un override Hyperliquid ; ne contacte pas l'exchange."""
import argparse
import getpass
import json
import os
import re
import stat
from pathlib import Path


def private_payload(address: str, api_private_key: str) -> dict:
    if not re.fullmatch(r"0x[0-9a-fA-F]{40}", address):
        raise ValueError("Adresse publique du compte principal invalide.")
    if not re.fullmatch(r"0x[0-9a-fA-F]{64}", api_private_key):
        raise ValueError("Clé privée du portefeuille API invalide.")
    return {"dry_run": True, "exchange": {"name": "hyperliquid", "walletAddress": address, "privateKey": api_private_key}}


def save_private(path: Path, payload: dict) -> None:
    path = path.expanduser().resolve()
    if any(((parent / ".git").is_file() or (parent / ".git/HEAD").is_file()) for parent in (path.parent, *path.parents)):
        raise ValueError("Le fichier privé doit être placé hors d'un dépôt Git.")
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    # O_EXCL refuse de remplacer un fichier ou lien existant.
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
        json.dump(payload, stream, separators=(",", ":"))
        stream.write("\n")
        stream.flush()
        os.fsync(stream.fileno())


def check_private(path: Path) -> None:
    """Vérifier le fichier déjà créé sans afficher ses valeurs ni le remplacer."""
    path = path.expanduser()
    if path.is_symlink() or not path.is_file():
        raise ValueError("Un fichier privé ordinaire est attendu, sans lien symbolique.")
    if stat.S_IMODE(path.stat().st_mode) & 0o077:
        raise ValueError("Permissions trop ouvertes : appliquer chmod 600 au fichier privé.")
    try:
        data = json.loads(path.read_text())
        exchange = data["exchange"]
        if exchange.get("name") != "hyperliquid":
            raise ValueError()
        private_payload(exchange["walletAddress"], exchange["privateKey"])
    except (ValueError, KeyError, TypeError, AttributeError):
        raise ValueError("Le fichier existant n'a pas le format Hyperliquid attendu ; il est conservé.") from None


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path.home() / ".superia/trading/hyperliquid.private.json")
    args = parser.parse_args()
    if args.output.expanduser().exists() or args.output.expanduser().is_symlink():
        try:
            check_private(args.output)
        except ValueError as error:
            print(str(error))
            return 1
        except OSError:
            print("Fichier privé existant illisible ; vérifier les droits et le stockage local.")
            return 1
        print("Configuration privée déjà présente, format et permissions vérifiés. Aucun fichier remplacé.")
        print("Étape suivante : raccorder_hyperliquid.py --mode live-stopped pour vérifier le compte sans modifier le moteur.")
        return 0
    print("Utiliser la clé d'un portefeuille API dédié, jamais celle du portefeuille principal.")
    address = input("Adresse publique du compte principal (0x…) : ").strip()
    key = getpass.getpass("Clé privée du portefeuille API (saisie masquée) : ").strip()
    try:
        payload = private_payload(address, key)
    except ValueError as error:
        print(str(error) + " Formats attendus : adresse 0x + 40 caractères hexadécimaux ; clé API 0x + 64.")
        return 1
    try:
        save_private(args.output, payload)
    except FileExistsError:
        print("Le fichier privé existe déjà : aucun remplacement effectué. Relancer pour le vérifier.")
        return 1
    except ValueError:
        print("Le fichier privé doit être placé hors d'un dépôt Git.")
        return 1
    except PermissionError:
        print("Écriture refusée : vérifier les droits du dossier privé. Aucun secret affiché.")
        return 1
    except OSError:
        print("Erreur d'écriture sur le stockage local. Aucun secret affiché ; vérifier le fichier avant de réessayer.")
        return 1
    print("Configuration privée créée en 0600, dry-run imposé. Aucun service modifié ; liaison non encore vérifiée.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
