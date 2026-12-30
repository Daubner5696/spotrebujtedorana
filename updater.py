"""Aktualizácie obsahu hry z verejného GitHub repozitára.

Pribalená verzia je v priečinku web/. Stiahnuté verzie idú do data/v<číslo>/
a použijú sa až vtedy, keď sú kompletné a sedia im kontrolné súčty.
Ak sa nová verzia ani raz nerozbehne na TV, ďalšie spustenie ju zahodí.
"""
import hashlib
import json
import os
import re
import shutil
import urllib.request

SHELL = 1  # verzia obalu; obsah môže vyžadovať novší
ROOT = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ROOT, "web")
DATA = os.environ.get("KVIZ_DATA", os.path.join(ROOT, "data"))
ACTIVE = os.path.join(DATA, "active.json")
SAFE_PATH = re.compile(r"[a-z0-9_-]+(/[a-z0-9_-]+)*\.(html|js|css|json|svg|png|webp|mp3)")
REQUIRED = {"tv.html", "tv.js", "phone.html", "qr.js", "art.js", "fx.js"} | {
    f"content/{n}.json" for n in ("lang", "packs", "modes", "themes", "estimates", "sorts")}
MAX_FILE = 8 * 1024 * 1024
MAX_FILES = 300


def read_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def write_active(state):
    os.makedirs(DATA, exist_ok=True)
    with open(ACTIVE + ".tmp", "w", encoding="utf-8") as f:
        json.dump(state, f)
    os.replace(ACTIVE + ".tmp", ACTIVE)


def base_url():
    if os.environ.get("KVIZ_UPDATE_URL"):  # iba na testovanie
        return os.environ["KVIZ_UPDATE_URL"].rstrip("/")
    cfg = read_json(os.path.join(ROOT, "config.json"))
    repo, branch = cfg.get("repo", ""), cfg.get("branch", "main")
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", repo):
        return None
    return f"https://raw.githubusercontent.com/{repo}/{branch}/web"


def fetch(url):
    with urllib.request.urlopen(url, timeout=15) as r:
        body = r.read(MAX_FILE + 1)
    if len(body) > MAX_FILE:
        raise ValueError("Súbor je príliš veľký")
    return body


def parse_manifest(raw):
    m = json.loads(raw)
    files = m["files"]
    if not (isinstance(m["version"], int) and m["version"] > 0 and isinstance(files, dict)
            and len(files) <= MAX_FILES and REQUIRED <= files.keys()
            and all(SAFE_PATH.fullmatch(p) for p in files)):
        raise ValueError("Neplatný súbor version.json")
    return m


class Updater:
    def __init__(self):
        self.dir, self.version = WEB, read_json(os.path.join(WEB, "version.json"))["version"]
        self.confirmed = True
        try:
            state = read_json(ACTIVE)
            folder = os.path.join(DATA, f"v{int(state['version'])}")
            if not state["ok"]:
                print(f"Verzia {state['version']} sa nerozbehla, vraciam predchádzajúcu.")
                shutil.rmtree(folder, ignore_errors=True)
                state = {"version": state["previous"], "ok": True}
                write_active(state)
                folder = os.path.join(DATA, f"v{int(state['version'])}")
            if state["version"] > self.version and os.path.isdir(folder):
                self.dir, self.version = folder, state["version"]
        except (OSError, ValueError, KeyError, TypeError):
            pass  # nič stiahnuté, hrá sa pribalená verzia

    def confirm(self):
        """TV stránka sa rozbehla, novú verziu si môžeme nechať."""
        if not self.confirmed:
            self.confirmed = True
            write_active({"version": self.version, "ok": True})

    def check(self):
        base = base_url()
        if not base:
            return {"current": self.version, "available": False, "configured": False}
        m = parse_manifest(fetch(f"{base}/version.json"))
        return {"current": self.version, "configured": True, "version": m["version"],
                "available": m["version"] > self.version, "notes": str(m.get("notes", ""))[:200],
                "needsApp": m.get("shell", 1) > SHELL}

    def install(self):
        base = base_url()
        if not base:
            raise ValueError("Repozitár nie je nastavený")
        m = parse_manifest(fetch(f"{base}/version.json"))
        if m["version"] <= self.version:
            return self.version
        if m.get("shell", 1) > SHELL:
            raise ValueError("Táto verzia potrebuje novšiu aplikáciu")
        folder = os.path.join(DATA, f"v{m['version']}")
        tmp = folder + ".tmp"
        shutil.rmtree(tmp, ignore_errors=True)
        try:
            for path, digest in m["files"].items():
                body = fetch(f"{base}/{path}")
                if hashlib.sha256(body).hexdigest() != digest:
                    raise ValueError(f"Súbor {path} sa nestiahol správne")
                target = os.path.join(tmp, *path.split("/"))
                os.makedirs(os.path.dirname(target), exist_ok=True)
                with open(target, "wb") as f:
                    f.write(body)
            shutil.rmtree(folder, ignore_errors=True)
            os.replace(tmp, folder)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        write_active({"version": m["version"], "ok": False, "previous": self.version})
        self.dir, self.version, self.confirmed = folder, m["version"], False
        return self.version
