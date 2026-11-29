"""Cooperative maintenance gate for local operator and configuration tools."""
from contextlib import contextmanager
import fcntl
import os
from pathlib import Path
import stat

class MaintenanceBusy(RuntimeError):
    pass

@contextmanager
def maintenance_gate(directory):
    root = Path(directory)
    # Provision this directory explicitly; missing storage is not permission to act.
    if not root.is_dir():
        raise RuntimeError("Maintenance gate unavailable")
    fd = os.open(root / "maintenance.lock",
                 os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_CLOEXEC, 0o600)
    try:
        if not stat.S_ISREG(os.fstat(fd).st_mode):
            raise RuntimeError("Invalid maintenance lock")
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise MaintenanceBusy("Maintenance operation already active") from exc
        yield
    finally:
        os.close(fd)

def require_stopped(call, token):
    config = call("show_config", token)
    if not isinstance(config, dict) or config.get("dry_run") is not True:
        raise RuntimeError("Dry-run not confirmed")
    if config.get("state") != "stopped":
        raise RuntimeError("Engine not stopped")
    positions = call("status", token)
    if not isinstance(positions, list) or positions:
        raise RuntimeError("Open positions or unknown status")
    count = call("count", token)
    if not isinstance(count, dict) or type(count.get("current")) is not int or count["current"] != 0:
        raise RuntimeError("Open trades or unknown count")
    return config
