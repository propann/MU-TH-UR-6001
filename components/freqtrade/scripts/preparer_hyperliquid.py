#!/usr/bin/env python3
"""Préparer hors Git un override Hyperliquid ; ne contacte pas l'exchange."""
import argparse
import getpass
import json
import os
import re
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


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path.home() / ".superia/trading/hyperliquid.private.json")
    args = parser.parse_args()
    print("Utiliser la clé d'un portefeuille API dédié, jamais celle du portefeuille principal.")
    address = input("Adresse publique du compte principal (0x…) : ").strip()
    key = getpass.getpass("Clé privée du portefeuille API (saisie masquée) : ").strip()
    try:
        save_private(args.output, private_payload(address, key))
    except (ValueError, OSError):
        # Une exception système ne doit jamais imprimer le payload.
        print("Échec : vérifier le format, le chemin hors Git et l'absence de fichier existant.")
        return 1
    print("Configuration privée créée en 0600, dry-run imposé. Aucun service modifié ; liaison non encore vérifiée.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
