#!/usr/bin/env python3
"""Vérifier le compte réel et la délégation API sans signer ni envoyer d'ordre."""
import json
import math
import re
import sys
import time
import urllib.request


def account_report(payload, info, derive_address, now_ms):
    exchange = payload.get("exchange", {})
    master, key = exchange.get("walletAddress", ""), exchange.get("privateKey", "")
    if not re.fullmatch(r"0x[0-9a-fA-F]{40}", master) or not re.fullmatch(r"0x[0-9a-fA-F]{64}", key):
        raise ValueError("Format des identifiants Hyperliquid invalide")
    agent = derive_address(key)
    if agent.lower() == master.lower():
        raise ValueError("Clé du compte principal refusée : utiliser un portefeuille API dédié")
    agents = info({"type": "extraAgents", "user": master})
    valid = [a for a in agents if a.get("address", "").lower() == agent.lower() and int(a.get("validUntil", 0)) > now_ms]
    if not valid:
        raise ValueError("Portefeuille API absent, non autorisé ou expiré sur le compte principal")
    state = info({"type": "clearinghouseState", "user": master})
    orders = info({"type": "openOrders", "user": master})
    spot = info({"type": "spotClearinghouseState", "user": master})
    fees = info({"type": "userFees", "user": master})
    maker_fee, taker_fee = float(fees["userAddRate"]), float(fees["userCrossRate"])
    if not all(math.isfinite(rate) and abs(rate) < 1 for rate in (maker_fee, taker_fee)):
        raise ValueError("Montants du compte invalides : frais")
    value = float(state["marginSummary"]["accountValue"])
    withdrawable = float(state["withdrawable"])
    if not all(math.isfinite(v) and v >= 0 for v in (value, withdrawable)):
        raise ValueError("Montants du compte invalides")
    positions = sum(float(p["position"]["szi"]) != 0 for p in state["assetPositions"])
    spot_usdc = sum(float(b["total"]) for b in spot.get("balances", []) if b.get("coin") == "USDC")
    if not math.isfinite(spot_usdc) or spot_usdc < 0:
        raise ValueError("Montants du compte invalides")
    return {"exchange": "hyperliquid", "network": "mainnet", "agent_authorized": True,
            "agent_valid_until_ms": min(int(a["validUntil"]) for a in valid),
            "perps_account_value_usdc": value, "withdrawable_usdc": withdrawable,
            "spot_usdc": spot_usdc, "positions": positions, "open_orders": len(orders),
            "maker_fee_rate": maker_fee, "taker_fee_rate": taker_fee,
            "checked_at_ms": now_ms, "signed_request_tested": False, "orders_sent": 0}


def main():
    try:
        # Disponible dans l'image CCXT du moteur ; aucun paquet téléchargé ici.
        import ccxt
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
        payload = json.load(sys.stdin)
        def derive_address(key):
            public = ec.derive_private_key(int(key, 16), ec.SECP256K1()).public_key()
            point = public.public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
            return "0x" + ccxt.Exchange.hash(point[1:], "keccak", "hex")[-40:]
        def info(body):
            request = urllib.request.Request("https://api.hyperliquid.xyz/info", data=json.dumps(body).encode(), headers={"Content-Type":"application/json"})
            with urllib.request.urlopen(request, timeout=20) as response:
                return json.load(response)
        report = account_report(payload, info, derive_address, int(time.time() * 1000))
        print(json.dumps({"ok": True, "report": report}))
        return 0
    except ValueError as error:
        # Messages locaux exclusivement ; une erreur de bibliothèque peut contenir des entrées.
        allowed = ("Format des identifiants", "Clé du compte principal", "Portefeuille API absent", "Montants du compte")
        message = str(error) if str(error).startswith(allowed) else "Identifiants ou réponse Hyperliquid invalides"
        print(json.dumps({"ok": False, "error": message}))
        return 1
    except Exception:
        print(json.dumps({"ok": False, "error": "Vérification Hyperliquid indisponible : réseau, dépendance ou réponse inattendue"}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
