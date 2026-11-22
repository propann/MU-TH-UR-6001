#!/usr/bin/env python3
"""Choisir l'identifiant FreqUI et son mot de passe, uniquement sur le poste."""
import argparse
import getpass
import json
import os
import re
import secrets
import subprocess
import sys
import time
import uuid
from pathlib import Path

if __package__:
    from .raccorder_hyperliquid import command, private_write, RPC
else:
    from raccorder_hyperliquid import command, private_write, RPC


def update_env(text, values):
    """Double quotes dotenv ; dollars littéraux et échappement JSON explicites."""
    remaining = dict(values)
    lines = []
    for line in text.splitlines():
        match = re.match(r"^\s*(?:export\s+)?([A-Z0-9_]+)\s*=", line)
        if match and match[1] in values:
            key = match[1]
            if key in remaining:
                lines.append(key + "=" + json.dumps(remaining.pop(key).replace("$", "$$"), ensure_ascii=False))
        else:
            lines.append(line)
    lines.extend(key + "=" + json.dumps(value.replace("$", "$$"), ensure_ascii=False) for key, value in remaining.items())
    return "\n".join(lines) + "\n"


def replace_checked(path, previous, content):
    if path.is_symlink() or path.read_text() != previous:
        raise ValueError("Modification concurrente du fichier privé : aucun remplacement")
    temporary = path.with_name("." + path.name + "." + uuid.uuid4().hex)
    try:
        fd = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w") as stream:
            stream.write(content);stream.flush();os.fsync(stream.fileno())
        if path.read_text() != previous:
            raise ValueError("Modification concurrente du fichier privé : arrêt")
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def rendered_matches(value, expected):
    # Compose échappe les dollars lors de la sérialisation de « config ».
    return isinstance(value, str) and (value == expected or value.replace("$$", "$") == expected)


def validate_password(password, confirmation):
    if not password.isascii():
        raise ValueError("Utiliser un mot de passe sans accents ni emoji pour l'authentification du bot")
    if password != confirmation or len(password) < 8 or not password.strip() or any(ord(c) < 32 for c in password):
        raise ValueError("Confirmation différente, mot de passe trop court ou caractère de contrôle")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", default="quantapex-freqtrade-core")
    parser.add_argument("--env-file", type=Path, default=Path.home()/"serveur-local/sources/freqtrade/.env")
    args = parser.parse_args()
    env_file = args.env_file.expanduser()
    if env_file.is_symlink() or not env_file.is_file():
        raise ValueError("Fichier d'environnement existant ordinaire attendu")
    print("[1/5] Vérification du moteur et de sa configuration active…",flush=True)
    before = json.loads(command(["docker","exec",args.engine,"python","-c",RPC],timeout=18))
    if before.get("state") not in {"running","stopped","paused"} or not isinstance(before.get("dry_run"), bool):
        raise ValueError("État du moteur non confirmé ; aucun service modifié")
    if before.get("dry_run") is not True and (str(before.get("state", "")).lower() != "stopped" or before.get("open_trades") != 0):
        raise ValueError("Configurer cet accès lorsque le moteur réel est arrêté et sans trade ouvert")
    labels = json.loads(command(["docker","inspect","-f","{{json .Config.Labels}}",args.engine]))
    project, source_files = labels.get("com.docker.compose.project"), labels.get("com.docker.compose.project.config_files", "")
    files = [Path(p) for p in source_files.split(",") if p]
    if not project or not files or not all(p.is_file() for p in files):
        raise ValueError("Fichiers Compose actifs introuvables ; aucun service modifié")
    running = command(["docker","ps","--filter","label=com.docker.compose.project="+project,"--format",'{{.ID}} {{.Label "com.docker.compose.service"}}'])
    targets = {service:ident for line in running.splitlines() if len(parts := line.split()) == 2 for ident,service in [parts]
               if service in {"freqtrade-engine","trading-terminal","rack-agent"}}
    if "freqtrade-engine" not in targets:
        raise ValueError("Moteur actif introuvable")
    print("[2/5] Choix de l'accès FreqUI…",flush=True)
    username = input("Identifiant de connexion au bot [azoth] : ").strip() or "azoth"
    if not re.fullmatch(r"[A-Za-z0-9_.-]{1,64}", username):
        raise ValueError("Identifiant : lettres, chiffres, point, tiret ou underscore")
    password = getpass.getpass("Nouveau mot de passe FreqUI (8 caractères minimum, sans accents) : ")
    confirmation = getpass.getpass("Confirmer le mot de passe : ")
    validate_password(password, confirmation)
    values = {"FREQTRADE_USERNAME":username,"FREQTRADE_PASSWORD":password,
              "FREQTRADE_API_JWT_SECRET":secrets.token_urlsafe(48),"FREQTRADE_WS_TOKEN":secrets.token_urlsafe(32)}
    previous = env_file.read_text()
    candidate = update_env(previous, values)
    print("[3/5] Sauvegarde et validation Compose ; aucun service modifié à ce stade…",flush=True)
    backup = Path.home()/".superia/bot-access"/uuid.uuid4().hex
    backup.mkdir(parents=True, mode=0o700)
    for name, content in [("previous.env",previous),("candidate.env",candidate)]:
        fd=os.open(backup/name,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,"w") as stream:stream.write(content)
    pins = {"services":{}}
    for service, ident in targets.items():
        image = command(["docker","inspect","-f","{{.Image}}",ident]).strip()
        pins["services"][service] = {"image":image,"pull_policy":"never"}
    pins["services"]["freqtrade-engine"]["environment"] = {"FREQTRADE__INITIAL_STATE":str(before["state"]).lower()}
    private_write(backup/"images.json",pins)
    def compose(environment_file):
        cmd=["docker","compose","--env-file",str(environment_file),"-p",project,"--profile","trading-engine"]
        for file in files:cmd.extend(["-f",str(file)])
        return [*cmd,"-f",str(backup/"images.json")]
    rendered = json.loads(command([*compose(backup/"candidate.env"),"config","--format","json"]))
    service = rendered.get("services", {}).get("freqtrade-engine")
    if not isinstance(service, dict) or not isinstance(service.get("environment"), dict):
        raise ValueError("Le moteur est absent de la configuration Compose rendue ; vérifier le profil trading-engine. Aucun fichier actif remplacé")
    actual = service["environment"]
    if not rendered_matches(actual.get("FREQTRADE__API_SERVER__USERNAME"), username) or not rendered_matches(actual.get("FREQTRADE__API_SERVER__PASSWORD"), password):
        raise ValueError("Un réglage existant impose d'autres identifiants ; aucun fichier remplacé")
    def activate():
        command([*compose(env_file),"up","-d","--no-deps","--no-build",*targets],timeout=120)
    print("Sauvegarde privée : "+str(backup),flush=True)
    current=json.loads(command(["docker","exec",args.engine,"python","-c",RPC],timeout=18))
    current_labels=json.loads(command(["docker","inspect","-f","{{json .Config.Labels}}",args.engine]))
    if any(current.get(k)!=before.get(k) for k in ["dry_run","exchange","state","max_open_trades"]) or current_labels.get("com.docker.compose.project.config_files")!=source_files:
        raise ValueError("Configuration du moteur modifiée pendant la préparation ; relancer sans écraser ces changements")
    print("[4/5] Application du nouvel accès aux seuls services déjà actifs…",flush=True)
    replace_checked(env_file,previous,candidate)
    expected_env={"FREQTRADE__API_SERVER__USERNAME":username,"FREQTRADE__API_SERVER__PASSWORD":password,
                  "FREQTRADE__API_SERVER__JWT_SECRET_KEY":values["FREQTRADE_API_JWT_SECRET"],"FREQTRADE__API_SERVER__WS_TOKEN":values["FREQTRADE_WS_TOKEN"]}
    verify = "import json,os,sys\nexpected=json.load(sys.stdin)\nif any(os.environ.get(k)!=v for k,v in expected.items()):raise SystemExit(1)\n" + RPC
    try:
        activate()
        print("[5/5] Vérification de la nouvelle authentification API…",flush=True)
        deadline=time.monotonic()+120
        for _ in range(30):
            try:
                after=json.loads(command(["docker","exec","-i",args.engine,"python","-c",verify],json.dumps(expected_env),timeout=18))
                if all(after.get(k)==before.get(k) for k in ["dry_run","exchange","state","max_open_trades"]):
                    break
            except (RuntimeError,ValueError,subprocess.TimeoutExpired):pass
            if time.monotonic()>=deadline:raise RuntimeError("API non confirmée après changement d'accès")
            time.sleep(2)
        else:raise RuntimeError("API non confirmée après changement d'accès")
    except BaseException:
        try:
            replace_checked(env_file,candidate,previous);activate()
            print("Ancienne configuration réinstallée ; santé du moteur à vérifier.",file=sys.stderr)
        except Exception:print("Retour automatique non confirmé ; sauvegarde disponible dans le dossier annoncé.",file=sys.stderr)
        raise RuntimeError("Nouvel accès non validé") from None
    print("OK — nouvel accès API actif, mode et état du bot conservés. Identifiant : "+username)
    print("Ouvrir Quant Trading dans Obsidian, puis Connexion avec cet identifiant et le mot de passe choisi.")
    print("Les anciennes sessions API sont invalidées. Les identifiants Hyperliquid et le compte de la console Quant Core sont distincts.")
    return 0


if __name__ == "__main__":
    try:raise SystemExit(main())
    except (ValueError,RuntimeError) as error:print(str(error),file=sys.stderr);raise SystemExit(1)
    except Exception as error:print("Configuration interrompue à l'étape affichée ("+type(error).__name__+"). Aucun détail privé affiché.",file=sys.stderr);raise SystemExit(1)
