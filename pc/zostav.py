"""Zostaví PC verziu hry pre Windows: jeden súbor pc/hotovo/Spotrebujte-do-rana.exe.  Použitie:  py pc/zostav.py

Netreba nič inštalovať, prekladač jazyka C# je súčasťou Windows. V súbore je celý priečinok web.
"""
import json
import os
import re
import subprocess
import sys
import zipfile

PC = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(PC)
sys.path.insert(0, ROOT)
from updater import SAFE_PATH  # noqa: E402

BUILD, OUT = os.path.join(PC, "build"), os.path.join(PC, "hotovo")
CSC = os.path.join(os.environ["WINDIR"], "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe")
os.makedirs(BUILD, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

web, count = os.path.join(ROOT, "web"), 0
with zipfile.ZipFile(os.path.join(BUILD, "web.zip"), "w") as z:
    for folder, _, files in os.walk(web):
        for name in sorted(files):
            full = os.path.join(folder, name)
            path = os.path.relpath(full, web).replace("\\", "/")
            if SAFE_PATH.fullmatch(path):
                packed = re.search(r"\.(webp|png|mp3)$", path)
                z.write(full, path, zipfile.ZIP_STORED if packed else zipfile.ZIP_DEFLATED)
                count += 1
cfg = json.load(open(os.path.join(ROOT, "config.json"), encoding="utf-8"))
with open(os.path.join(BUILD, "zdroj.txt"), "w", encoding="ascii") as f:
    f.write(f"https://raw.githubusercontent.com/{cfg['repo']}/{cfg['branch']}/web")

exe = os.path.join(OUT, "Spotrebujte-do-rana.exe")
subprocess.run([CSC, "/nologo", "/target:winexe", "/platform:anycpu", "/optimize+", "/codepage:65001", "/out:" + exe,
                "/win32icon:" + os.path.join(PC, "ikona.ico"),
                "/resource:" + os.path.join(BUILD, "web.zip") + ",web.zip", "/resource:" + os.path.join(BUILD, "zdroj.txt") + ",zdroj.txt",
                "/r:System.Core.dll", "/r:System.Drawing.dll", "/r:System.Windows.Forms.dll", "/r:System.Web.Extensions.dll",
                "/r:System.IO.Compression.dll", os.path.join(PC, "Hra.cs")], check=True)
print(f"Hotovo: {exe}, {count} súborov hry, {os.path.getsize(exe) / 1048576:.1f} MB")
