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


def research_detail(root: Path, name: str, allowed):
    """Read only explicitly approved research strategies; do not import Python."""
    if name not in allowed:
        raise ValueError("Stratégie de recherche non autorisée")
    item = source(root, name + ".py")
    tree = ast.parse(item["code"])
    cls = next((n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == name), None)
    if cls is None:
        raise ValueError("Classe de stratégie absente")
    settings, parameters, methods = {}, [], []
    keys = {"INTERFACE_VERSION", "timeframe", "can_short", "startup_candle_count", "minimal_roi", "stoploss", "trailing_stop", "trailing_stop_positive", "trailing_stop_positive_offset", "use_exit_signal", "exit_profit_only", "ignore_roi_if_entry_signal", "process_only_new_candles", "order_types", "order_time_in_force"}
    def literal(node):
        try:
            value = ast.literal_eval(node)
            # Accept JSON-safe literals only, never evaluate expressions or calls.
            import json
            json.dumps(value, allow_nan=False)
            return value
        except (ValueError, TypeError, SyntaxError, OverflowError):
            return None
    for node in cls.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            methods.append(node.name)
        if not isinstance(node, ast.Assign):
            continue
        for target in node.targets:
            if not isinstance(target, ast.Name):
                continue
            if target.id in keys:
                settings[target.id] = literal(node.value)
            if isinstance(node.value, ast.Call):
                kind = getattr(node.value.func, "id", getattr(node.value.func, "attr", ""))
                if kind in {"IntParameter", "DecimalParameter", "RealParameter", "BooleanParameter", "CategoricalParameter"}:
                    parameters.append({"name":target.id,"kind":kind,"args":[literal(a) for a in node.value.args],"options":{k.arg:literal(k.value) for k in node.value.keywords if k.arg is not None}})
    return {**item,"name":name,"settings":settings,"parameters":parameters,"methods":methods,"documentation":ast.get_docstring(cls) or ast.get_docstring(tree) or "", "execution_allowed":True}
