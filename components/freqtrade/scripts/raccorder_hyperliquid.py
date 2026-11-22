#!/usr/bin/env python3
"""Raccorder le moteur existant au compte Hyperliquid, démarrage arrêté."""
import argparse
import json
import os
import stat
import subprocess
import sys
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
COMPONENT = ROOT / "components/freqtrade"

RPC = r'''
import base64,json,os,urllib.request
try:
 h=urllib.request.build_opener(urllib.request.ProxyHandler({}))
 auth=base64.b64encode((os.environ['FREQTRADE__API_SERVER__USERNAME']+':'+os.environ['FREQTRADE__API_SERVER__PASSWORD']).encode()).decode()
 def read(path,token):
  q=urllib.request.Request('http://127.0.0.1:8080/api/v1/'+path,headers={'Authorization':token})
  with h.open(q,timeout=4) as r:return json.load(r)
 q=urllib.request.Request('http://127.0.0.1:8080/api/v1/token/login',data=b'',headers={'Authorization':'Basic '+auth})
 with h.open(q,timeout=4) as r:token='Bearer '+json.load(r)['access_token']
 c=read('show_config',token);trades=read('status',token)
 print(json.dumps({'dry_run':c['dry_run'],'exchange':c['exchange'],'state':c['state'],'max_open_trades':c['max_open_trades'],'open_trades':len(trades)}))
except Exception:
 print('{}');raise SystemExit(1)
'''

INSTALL = r'''
import json,os,sys
try:
 p=json.load(sys.stdin)
 if not os.path.isfile('/freqtrade/user_data/strategies/QuantCoreBaseline.py'):raise ValueError()
 if os.path.exists(p['database']):raise ValueError()
 fd=os.open(p['path'],os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
 with os.fdopen(fd,'w') as f:json.dump(p['profile'],f);f.flush();os.fsync(f.fileno())
 print('installed')
except Exception:
 print('Installation privée refusée : stratégie, chemin ou base existante.',file=sys.stderr);raise SystemExit(1)
'''


def command(args, payload=None, timeout=45):
    result = subprocess.run(args, input=payload, text=True, capture_output=True, timeout=timeout, check=False)
    if result.returncode:
        # Ne jamais relayer des logs réseau/Compose susceptibles de contenir un secret.
        raise RuntimeError("Commande locale échouée : " + args[0] + " (détails privés non affichés)")
    return result.stdout


def private_write(path, value):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w") as stream:
        json.dump(value, stream, indent=2)
        stream.write("\n")


def build_profile(example, credentials, mode):
    # Seul cet override final possède les champs Hyperliquid. La console générique
    # continue de gérer runtime-secrets.json sans pouvoir effacer cet override.
    profile = json.loads(json.dumps(example))
    profile.pop("telegram", None)
    exchange = credentials.get("exchange", {})
    profile["exchange"].update({"walletAddress":exchange["walletAddress"], "privateKey":exchange["privateKey"],
                                "key":"", "secret":"", "password":"", "uid":""})
    profile.update({"dry_run": mode == "dry-run", "initial_state":"stopped", "max_open_trades":0,
                    "force_entry_enable":False, "bot_name":"quant-core-hyperliquid-"+mode})
    profile["exchange"]["pair_whitelist"] = ["BTC/USDC:USDC", "ETH/USDC:USDC", "SOL/USDC:USDC"]
    return profile


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=["dry-run","live-stopped"], default="dry-run")
    parser.add_argument("--private", type=Path, default=Path.home()/".superia/trading/hyperliquid.private.json")
    parser.add_argument("--env-file", type=Path, default=Path.home()/"serveur-local/sources/freqtrade/.env")
    parser.add_argument("--engine", default="quantapex-freqtrade-core")
    parser.add_argument("--apply", action="store_true", help="Installer le raccordement ; sinon vérifier et afficher le plan")
    args = parser.parse_args()
    credential_path = args.private.expanduser()
    if credential_path.is_symlink() or not credential_path.is_file() or stat.S_IMODE(credential_path.stat().st_mode) & 0o077:
        raise ValueError("Fichier privé ordinaire en 0600 attendu ; lancer d'abord preparer_hyperliquid.py")
    credentials = json.loads(credential_path.read_text())
    labels = json.loads(command(["docker","inspect","-f","{{json .Config.Labels}}",args.engine]))
    project = labels.get("com.docker.compose.project")
    if not project:
        raise ValueError("Projet Compose du moteur introuvable ; aucun second moteur créé")
    def rpc():
        return json.loads(command(["docker","exec",args.engine,"python","-c",RPC], timeout=18))
    def wait_rpc(expected):
        deadline = time.monotonic() + 120
        for attempt in range(30):
            try:
                state = rpc()
                if expected(state):
                    return state
            except (RuntimeError, ValueError, subprocess.TimeoutExpired):
                pass
            if time.monotonic() >= deadline:
                break
            if attempt and attempt % 5 == 0:
                print("Attente de la confirmation API du moteur…", flush=True)
            time.sleep(2)
        raise RuntimeError("Le moteur ne confirme pas les paramètres prévus")
    before = rpc()
    if before.get("dry_run") is not True:
        raise ValueError("Le moteur est déjà réel : raccordement initial refusé ; inspecter son état séparément")
    print("[1/4] Moteur existant identifié, simulation confirmée.", flush=True)
    probe_source = (COMPONENT/"scripts/hyperliquid_probe.py").read_text()
    # La clé passe seulement sur stdin du processus, jamais dans les arguments ou logs.
    probe_result = subprocess.run(["docker","exec","-i",args.engine,"python","-c",probe_source],
                                  input=json.dumps(credentials), text=True, capture_output=True, timeout=100)
    try:
        result = json.loads(probe_result.stdout)
    except ValueError:
        raise RuntimeError("Vérification du portefeuille impossible ; aucun moteur modifié") from None
    if probe_result.returncode or not result.get("ok"):
        raise ValueError(result.get("error", "Portefeuille non vérifié"))
    report = result["report"]
    print("[2/4] Compte principal et délégation API vérifiés, sans signature d'ordre.", flush=True)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if args.mode == "live-stopped" and (report["perps_account_value_usdc"] <= 0 or report["positions"] or report["open_orders"]):
        raise ValueError("Raccordement réel initial exige du collatéral perpétuel disponible, sans position ni ordre existant ; aucun transfert automatique")
    profile = build_profile(json.loads((COMPONENT/"config_examples/quantcore.hyperliquid.dry-run.json").read_text()), credentials, args.mode)
    print("Plan : Hyperliquid futures USDC, mode " + args.mode + ", état STOPPED, nouvelles entrées interdites (max_open_trades=0).")
    if not args.apply:
        print("Vérification seule. Ajouter --apply pour appliquer exactement ce raccordement.")
        return 0
    if not args.env_file.is_file():
        raise ValueError("Fichier d'environnement privé du projet existant introuvable")
    backup = Path.home()/".superia/trading"/("raccordement-"+uuid.uuid4().hex)
    backup.mkdir(parents=True, mode=0o700)
    image = command(["docker","inspect","-f","{{.Image}}",args.engine]).strip()
    old_entry = json.loads(command(["docker","inspect","-f","{{json .Config.Entrypoint}}",args.engine]))
    old_cmd = json.loads(command(["docker","inspect","-f","{{json .Config.Cmd}}",args.engine]))
    old_env = dict(line.split("=", 1) for line in json.loads(command(["docker","inspect","-f","{{json .Config.Env}}",args.engine])) if "=" in line)
    suffix = uuid.uuid4().hex
    connection = "/freqtrade/user_data/private/hyperliquid-"+suffix+".json"
    database = "/freqtrade/user_data/trades-hyperliquid-"+args.mode+"-"+suffix+".sqlite"
    install = {"path":connection, "database":database, "profile":profile}
    command(["docker","exec","-i",args.engine,"python","-c",INSTALL], json.dumps(install))
    environment = {"FREQTRADE__DRY_RUN":str(profile["dry_run"]).lower(), "FREQTRADE__INITIAL_STATE":"stopped",
                   "FREQTRADE__MAX_OPEN_TRADES":"0", "FREQTRADE__FORCE_ENTRY_ENABLE":"false"}
    override = {"services":{"freqtrade-engine":{"image":image,"pull_policy":"never","entrypoint":["freqtrade"],
                  "environment":environment, "command":["trade","--config","/freqtrade/user_data/config.json",
                  "--config","/freqtrade/user_data/private/runtime-secrets.json","--config",connection,
                  "--db-url","sqlite:///"+database]}}}
    rollback = {"services":{"freqtrade-engine":{"image":image,"pull_policy":"never","entrypoint":old_entry,"command":old_cmd,
                "environment":{name:old_env.get(name) for name in environment}}}}
    private_write(backup/"compose-hyperliquid.json", override)
    private_write(backup/"compose-previous.json", rollback)
    private_write(backup/"verification-compte.json", report)
    source_files = labels.get("com.docker.compose.project.config_files", "")
    files = [Path(path) for path in source_files.split(",") if path] or [COMPONENT/"docker-compose.coolify.yml", COMPONENT/"docker-compose.frequi.yml"]
    if not all(path.is_file() for path in files):
        raise ValueError("Un fichier Compose actif est absent ; aucun moteur remplacé")
    compose = ["docker","compose","--env-file",str(args.env_file),"-p",project]
    for path in files:
        compose.extend(["-f",str(path)])
    def activate(path):
        command([*compose,"-f",str(path),"up","-d","--no-deps","--no-build","freqtrade-engine"], timeout=90)
    print("[3/4] Raccordement du seul moteur ; image existante et base séparée. Sauvegarde : "+str(backup), flush=True)
    if rpc() != before:
        raise ValueError("État du moteur modifié pendant la préparation : arrêt avant remplacement")
    try:
        activate(backup/"compose-hyperliquid.json")
        after = wait_rpc(lambda state: state.get("exchange") == "hyperliquid" and state.get("dry_run") == profile["dry_run"]
                         and str(state.get("state", "")).lower() == "stopped" and state.get("max_open_trades") == 0 and state.get("open_trades") == 0)
    except Exception:
        try:
            activate(backup/"compose-previous.json")
            wait_rpc(lambda state: state == before)
            print("Retour à la configuration précédente : vérifié", file=sys.stderr)
        except Exception:
            print("Retour automatique échoué : utiliser compose-previous.json et vérifier le moteur depuis Pop!_OS.", file=sys.stderr)
        raise RuntimeError("Raccordement non validé. Aucun démarrage des ordres demandé") from None
    private_write(backup/"verification-moteur.json", after)
    print("[4/4] OK — Hyperliquid raccordé, mode "+args.mode+", STOPPED, aucune entrée autorisée. FreqUI conserve son adresse.")
    print("Les montants, paires et levier d'exécution restent à définir avant l'activation des ordres.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (ValueError, RuntimeError) as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1)
    except Exception:
        print("Raccordement interrompu : fichier, réseau ou Docker indisponible. Aucun détail privé affiché.", file=sys.stderr)
        raise SystemExit(1)
