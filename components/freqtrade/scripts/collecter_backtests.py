#!/usr/bin/env python3
"""Archives publiques Binance USD-M vérifiées ; aucun identifiant ni ordre."""
import argparse
import calendar
import csv
import hashlib
import io
import json
import math
import re
import time
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

INTERVALS = {"1m": 60_000, "5m": 300_000, "15m": 900_000, "1h": 3_600_000, "1d": 86_400_000}
BASE = "https://data.binance.vision/data/futures/um/monthly/klines"


def validate(rows: list, step: int) -> None:
    if not rows:
        raise ValueError("Série vide")
    for index, row in enumerate(rows):
        if len(row) != 6 or not all(math.isfinite(value) for value in row):
            raise ValueError("Bougie mal formée")
        timestamp, opening, high, low, close, volume = row
        if timestamp != int(timestamp) or timestamp % step or min(opening, high, low, close) <= 0 or volume < 0:
            raise ValueError("Horodatage, prix ou volume invalide")
        if not low <= min(opening, close) <= max(opening, close) <= high:
            raise ValueError("Bornes OHLC incohérentes")
        if index and timestamp - rows[index - 1][0] != step:
            raise ValueError("Trou, doublon ou désordre dans l'historique")


def decode_archive(data: bytes, filename: str, step: int) -> list:
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        expected = filename.removesuffix(".zip") + ".csv"
        if archive.namelist() != [expected] or archive.getinfo(expected).file_size > 100_000_000:
            raise ValueError("Contenu ZIP inattendu")
        # Lecture en mémoire : aucun chemin du ZIP n'est extrait sur le disque.
        text = archive.read(expected).decode("utf-8-sig")
    rows = []
    for index, fields in enumerate(csv.reader(io.StringIO(text))):
        if index == 0 and fields and fields[0] == "open_time":
            continue
        if len(fields) != 12:
            raise ValueError("Schéma Binance inattendu")
        rows.append([int(fields[0]), *map(float, fields[1:6])])
    validate(rows, step)
    return rows


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "Azoth-Backtest-Research/1.0"})
    with urllib.request.urlopen(request, timeout=30) as response:
        data = response.read(30_000_001)
    if len(data) > 30_000_000:
        raise ValueError("Archive au-delà de la limite de taille")
    return data


def month_rows(directory: Path, symbol: str, interval: str, month: str) -> tuple[list, dict]:
    filename = f"{symbol}-{interval}-{month}.zip"
    url = f"{BASE}/{symbol}/{interval}/{filename}"
    cache = directory / "archives" / symbol / interval
    cache.mkdir(parents=True, exist_ok=True)
    target = cache / filename
    checksum_file = cache / (filename + ".CHECKSUM")
    # Toujours vérifier le SHA, y compris lors d'une reprise depuis le cache.
    checksum = checksum_file.read_bytes() if checksum_file.exists() else fetch(url + ".CHECKSUM")
    fields = checksum.decode("ascii").strip().split()
    if len(fields) != 2 or not re.fullmatch("[0-9a-fA-F]{64}", fields[0]) or fields[1].lstrip("*") != filename:
        raise ValueError("Fichier CHECKSUM inattendu")
    data = target.read_bytes() if target.exists() else fetch(url)
    digest = hashlib.sha256(data).hexdigest()
    if digest != fields[0].lower():
        raise ValueError(f"SHA256 incorrect : {filename}")
    rows = decode_archive(data, filename, INTERVALS[interval])
    year, number = map(int, month.split("-"))
    first = int(datetime(year, number, 1, tzinfo=timezone.utc).timestamp() * 1000)
    expected_count = calendar.monthrange(year, number)[1] * 86_400_000 // INTERVALS[interval]
    if len(rows) != expected_count or rows[0][0] != first:
        raise ValueError(f"Mois incomplet : {filename} (cotation récente ou archive tronquée)")
    if not target.exists():
        target.with_suffix(".zip.part").write_bytes(data)
        target.with_suffix(".zip.part").replace(target)
    if not checksum_file.exists():
        checksum_file.write_bytes(checksum)
    return rows, {"url": url, "sha256": digest, "rows": len(rows)}


def months(start: str, end: str) -> list[str]:
    if not all(re.fullmatch(r"\d{4}-\d{2}", value) for value in (start, end)):
        raise ValueError("Format de mois attendu : YYYY-MM")
    a = datetime.strptime(start, "%Y-%m")
    b = datetime.strptime(end, "%Y-%m")
    current = datetime.now(timezone.utc).strftime("%Y-%m")
    if a > b or end >= current:
        raise ValueError("Choisir une période croissante de mois UTC terminés")
    result = []
    while a <= b:
        result.append(a.strftime("%Y-%m"))
        a = a.replace(year=a.year + (a.month == 12), month=a.month % 12 + 1)
    return result


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--symbols", nargs="+", default=["BTCUSDT", "ETHUSDT", "SOLUSDT"])
    parser.add_argument("--interval", choices=INTERVALS, default="15m")
    parser.add_argument("--start", default="2021-01")
    parser.add_argument("--end", required=True, help="Dernier mois UTC terminé, YYYY-MM")
    parser.add_argument("--output", type=Path, default=Path.home() / "serveur-local/donnees/backtests/binance-usdm")
    parser.add_argument("--download", action="store_true", help="Sans ce drapeau, afficher uniquement le plan")
    args = parser.parse_args()
    period = months(args.start, args.end)
    directory = args.output.expanduser().resolve()
    if any(((parent / ".git").is_file() or (parent / ".git/HEAD").is_file()) for parent in (directory, *directory.parents)):
        parser.error("Les historiques doivent rester hors Git")
    if not all(re.fullmatch(r"[A-Z0-9]{2,20}USDT", symbol) for symbol in args.symbols):
        parser.error("Symboles USD-M USDT attendus")
    print(f"Binance USD-M : {len(args.symbols)} paires, {len(period)} mois, {args.interval}. Source distincte d'Hyperliquid.")
    if not args.download:
        print("Plan uniquement. Ajouter --download pour télécharger les archives publiques.")
        return 0
    for symbol in args.symbols:
        combined, sources = [], []
        for month in period:
            rows, source = month_rows(directory, symbol, args.interval, month)
            combined.extend(rows)
            sources.append(source)
            print(f"OK {symbol} {month} : {len(rows)} bougies vérifiées", flush=True)
            time.sleep(0.2)
        validate(combined, INTERVALS[args.interval])
        target = directory / f"{symbol[:-4]}_USDT_USDT-{args.interval}-futures.json"
        data = json.dumps(combined, separators=(",", ":")).encode()
        temporary = target.with_suffix(".json.part")
        temporary.write_bytes(data)
        temporary.replace(target)
        manifest = {"provider": "binance", "market": "usdm-futures", "timeframe": args.interval, "symbol": symbol,
                    "rows": len(combined), "start": args.start, "end": args.end, "sha256": hashlib.sha256(data).hexdigest(),
                    "purpose": "Recherche proxy ; pas des bougies Hyperliquid", "archives": sources}
        target.with_suffix(".manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
