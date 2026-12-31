"""Pripraví priečinok na-github so všetkým, čo sa nahráva na GitHub.  Použitie:  py zabalit.py"""
import os
import shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "na-github")
ITEMS = ("web", "online", "android", "pc", ".github", "index.html", "stranka", "ikona.png", "README.md", "ZMENY.md", ".gitignore", ".nojekyll", "config.json",
         "server.py", "updater.py", "vydat.py", "zabalit.py", "spustit.bat")

if os.path.isdir(OUT):
    shutil.rmtree(OUT)
os.makedirs(OUT)
open(os.path.join(ROOT, ".nojekyll"), "a").close()
for item in ITEMS:
    src, dst = os.path.join(ROOT, item), os.path.join(OUT, item)
    if os.path.isdir(src):
        shutil.copytree(src, dst, ignore=shutil.ignore_patterns("build", "hotovo", ".gradle", "__pycache__", "local.properties", "skuska.py"))
    else:
        shutil.copy2(src, dst)
count = sum(len(f) for _, _, f in os.walk(OUT))
print(f"Hotovo: {count} súborov v priečinku na-github.")
