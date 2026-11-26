"""Read-only inventory of packaged strategy sources; never import user Python."""
import ast
import hashlib
import re
from pathlib import Path

MAX_SOURCE = 128 * 1024
NAME = re.compile(r"[A-Za-z0-9_]{1,120}\.py\Z")

def source(root: Path, name: str):
    if not NAME.fullmatch(name):
        raise ValueError("Nom de stratégie invalide")
    path = root / name
    if path.is_symlink() or not path.is_file() or path.resolve().parent != root.resolve():
        raise ValueError("Source indisponible")
    with path.open("rb") as handle:
        raw = handle.read(MAX_SOURCE + 1)
    if len(raw) > MAX_SOURCE:
        raise ValueError("Source trop volumineuse")
    return {"file": name, "sha256": hashlib.sha256(raw).hexdigest(), "code": raw.decode("utf-8")}

def inventory(root: Path):
    records = []
    for path in sorted(root.glob("*.py"))[:250]:
        try:
            item = source(root, path.name)
            tree = ast.parse(item["code"])
            for node in tree.body:
                if not isinstance(node, ast.ClassDef):
                    continue
                methods = {n.name for n in node.body if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))}
                bases = {getattr(n, "id", getattr(n, "attr", "")) for n in node.bases}
                if "IStrategy" not in bases and not {"populate_indicators", "populate_entry_trend"}.issubset(methods):
                    continue
                values = {}
                for n in node.body:
                    if isinstance(n, ast.Assign):
                        for t in n.targets:
                            if isinstance(t, ast.Name) and t.id in {"timeframe", "stoploss", "can_short", "INTERFACE_VERSION"}:
                                try:
                                    v = ast.literal_eval(n.value)
                                    if type(v) in (str, int, float, bool) and (not isinstance(v, str) or len(v) <= 40):
                                        values[t.id] = v
                                except (ValueError, TypeError):
                                    pass
                records.append({"file": path.name, "name": node.name, "sha256": item["sha256"],
                    "timeframe": values.get("timeframe"), "stoploss": values.get("stoploss"),
                    "can_short": values.get("can_short"), "interface_version": values.get("INTERFACE_VERSION"),
                    "freqai": any(m.startswith("feature_engineering_") for m in methods),
                    "reference": node.name == "IchiV1Research"})
        except (OSError, ValueError, SyntaxError):
            records.append({"file": path.name, "name": path.stem, "unavailable": True})
    return records
