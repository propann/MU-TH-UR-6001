#!/usr/bin/env python3
from __future__ import annotations

import json
import sys
from pathlib import Path


def contains_key(value: object, forbidden: str) -> bool:
    if isinstance(value, dict):
        return forbidden in value or any(contains_key(item, forbidden) for item in value.values())
    if isinstance(value, list):
        return any(contains_key(item, forbidden) for item in value)
    return False


def main() -> int:
    paths = sorted(Path("examples/workflows").glob("*.json"))
    if not paths:
        print("Aucun workflow d'exemple trouve.", file=sys.stderr)
        return 1

    failed = False
    for path in paths:
        try:
            workflow = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            print(f"{path}: JSON invalide: {exc}", file=sys.stderr)
            failed = True
            continue

        if workflow.get("active") is not False:
            print(f"{path}: le workflow doit etre inactif.", file=sys.stderr)
            failed = True
        if contains_key(workflow, "credentials"):
            print(f"{path}: un bloc credentials est interdit dans les exemples.", file=sys.stderr)
            failed = True
        if not workflow.get("nodes"):
            print(f"{path}: aucun noeud trouve.", file=sys.stderr)
            failed = True

    if failed:
        return 1
    print(f"Workflows valides: {len(paths)} exemple(s), inactifs et sans credentials.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
