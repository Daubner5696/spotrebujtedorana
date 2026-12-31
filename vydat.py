"""Pripraví novú verziu na nahratie na GitHub.

Použitie:  py vydat.py "Čo je nové"
Skontroluje obsah, zvýši číslo verzie a zapíše web/version.json.
"""
import hashlib
import json
import os
import re
import sys

from updater import REQUIRED, SAFE_PATH, SHELL

WEB = os.environ.get("KVIZ_WEB", os.path.join(os.path.dirname(os.path.abspath(__file__)), "web"))
POWERS = {"ice", "ketchup", "mould", "slam", "dark", "flip", "foil", "double"}
COLORS = {"wall", "wall2", "shelf", "text", "ink", "paper", "tag", "pop"}


def load(name):
    with open(os.path.join(WEB, "content", name), encoding="utf-8") as f:
        return json.load(f)


def problems():
    lang = load("lang.json")
    langs = set(lang)
    if "en" not in langs:
        yield "Angličtina (en) musí ostať, používa sa ako náhrada."
    keys = set().union(*lang.values())
    for code, texts in lang.items():
        if keys - texts.keys():
            yield f"Jazyku {code} chýbajú texty: {', '.join(sorted(keys - texts.keys()))}"

    def names(where, obj):
        if not isinstance(obj, dict) or langs - obj.keys():
            yield f"{where}: chýba preklad do niektorého jazyka"

    packs = load("packs.json")
    ids = [p["id"] for p in packs["packs"]]
    if len(ids) != len(set(ids)):
        yield "Dve témy majú rovnaké id."
    seasons, small = load("seasons.json"), load("img/male.json")
    for s in seasons:
        moving = s.get("easter")
        if moving is not None and not (isinstance(moving, list) and len(moving) == 2 and all(isinstance(x, int) for x in moving) and moving[0] <= moving[1]):
            yield f"Sezóna {s['id']}: easter má byť [koľko dní pred nedeľou začína, koľko dní po nej končí], napríklad [-14, 1]."
        if s["id"] in ids or moving is None and not all(re.fullmatch(r"(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])", s[k]) for k in ("from", "to")):
            yield f"Sezóna {s['id']}: id už má iná téma alebo je zlý dátum (má byť MM-DD)."
        if s.get("on", "auto") not in (True, False, "auto"):
            yield f"Sezóna {s['id']}: on môže byť true, false alebo \"auto\"."
    for p in packs["packs"] + seasons:
        yield from names(f"Téma {p['id']}", p["name"])
        if p["id"] == "matika":  # príklady si hra vymýšľa sama
            continue
        path = os.path.join(WEB, "content", "q", p["id"] + ".json")
        if not os.path.exists(path):
            yield f"Téme {p['id']} chýba súbor s otázkami"
            continue
        questions = load(f"q/{p['id']}.json")
        yield from names(f"Otázky {p['id']}", questions)
        levels, skip = questions.pop("levels", []), questions.pop("skip", None)
        tunes, songs = questions.pop("tune", None) or [""] * len(levels), load("melodies.json")
        if len(tunes) != len(levels) or any(x and x not in songs for x in tunes):
            yield f"Otázky {p['id']}: tune musí mať pre každú otázku názov melódie z melodies.json alebo \"\""
        pictures = questions.pop("img", None) or [""] * len(levels)
        if len(pictures) != len(levels) or any(x and x not in small and not os.path.exists(os.path.join(WEB, "content", "img", x + ".webp")) for x in pictures):
            yield f"Otázky {p['id']}: img musí mať pre každú otázku názov existujúceho obrázka alebo \"\""
        if skip is not None and (len(skip) != len(levels) or set(skip) - {"", "sk", "ua"}):
            yield f"Otázky {p['id']}: skip musí mať pre každú otázku \"\", \"sk\" alebo \"ua\""
        full = questions
        if any(x not in (1, 2, 3) for x in levels) or any(len(rows) != len(levels) for rows in full.values()):
            yield f"Otázky {p['id']}: levels musí mať pre každú otázku číslo 1, 2 alebo 3"
        if len({len(rows) for rows in full.values()}) != 1 or not all(full.values()):
            yield f"Otázky {p['id']}: každý jazyk musí mať rovnaký počet otázok v rovnakom poradí"
        for code, rows in questions.items():
            seen = set()
            for q, picture in zip(rows, [a or b for a, b in zip(pictures, tunes)]):
                if len(q) not in (5, 6) or not all(isinstance(x, str) and x.strip() for x in q):
                    yield f"{p['id']}/{code}: otázka musí mať text, 4 odpovede a prípadne zaujímavosť: {q}"
                elif len(set(q[1:5])) != 4:
                    yield f"{p['id']}/{code}: odpovede sa opakujú: {q[0]}"
                elif (q[0], picture) in seen:
                    yield f"{p['id']}/{code}: otázka je tam dvakrát: {q[0]}"
                else:
                    seen.add((q[0], picture))
    for p in packs["packs"]:
        if p.get("for", "sk") not in ("sk", "ua"):
            yield f"Téma {p['id']}: for môže byť \"sk\" alebo \"ua\""

    remarks = load("remarks.json")
    yield from names("Komentáre", remarks)
    for code, rows in remarks.items():
        for kind, lines in remarks["sk"].items():
            if len(rows.get(kind, [])) != len(lines) or not all(rows[kind]): yield f"remarks.json: {code} / {kind} nemá rovnaký počet viet"
    quips, art = load("quips.json"), open(os.path.join(WEB, "art.js"), encoding="utf-8").read()
    foods = set(re.findall(r"^  (\w+): \{ color:", art, re.M))
    yield from names("Hlášky", quips)
    for code, rows in quips.items():
        for food in foods:
            q = rows.get(food, {})
            if not q.get("name") or not all(q.get(k) and all(isinstance(x, str) and x.strip() for x in q[k]) for k in ("in", "ok", "bad", "win", "last")):
                yield f"Hlášky {code}/{food}: chýba názov alebo niektorá hláška."

    modes, themes = load("modes.json"), load("themes.json")
    if not modes or not themes:
        yield "Treba aspoň jeden režim a jednu schému."
    for m in modes:
        yield from names(f"Režim {m['id']}", m["name"])
        yield from names(f"Popis režimu {m['id']}", m["desc"])
        for key in () if m.get("battle") else ("how", "how_spicy", "how_shy") if m.get("duo") else ("how",):
            yield from names(f"Pravidlá režimu {m['id']}", m.get(key))
            if any(len(rows) != 4 or not all(len(x.split("|")) == 2 and all(y.strip() for y in x.split("|")) for x in rows) for rows in (m.get(key) or {}).values()):
                yield f"Pravidlá režimu {m['id']}: treba 4 kroky v tvare nadpis|text."
        if set(m["powers"]) - POWERS or not 5 <= m["answerSeconds"] <= 120:
            yield f"Režim {m['id']}: neznámy trik alebo zlý čas."
    hints = load("hints.json")
    yield from names("Nápovedy", hints)
    if len({len(rows) for rows in hints.values()}) != 1:
        yield "Nápovedy: každý jazyk musí mať rovnaký počet otázok v rovnakom poradí"
    for code, rows in hints.items():
        for q in rows:
            if len(q) != 9 or not all(isinstance(x, str) and x.strip() for x in q) or len(set(q[4:8])) != 4:
                yield f"Nápovedy/{code}: treba otázku, 3 nápovedy, 4 rôzne odpovede a zaujímavosť: {q[0]}"
    words = load("words.json")
    for row in words["words"]:
        if len(row) != 4 or row[0] not in (1, 2, 3) or not all(isinstance(x, str) and all(y.strip() for y in x.split("|")) for x in row[1:]):
            yield f"Kreslenie: slovo má mať zložitosť 1 až 3 a text po slovensky, anglicky a ukrajinsky: {row}"
    for row in words["themes"]:
        if len(row) != 3 or not all(isinstance(x, str) and x.strip() for x in row):
            yield f"Kreslenie: námet má mať text v troch jazykoch: {row}"
    if any(sum(row[0] == n for row in words["words"]) < 3 for n in (1, 2, 3)):
        yield "Kreslenie: každá zložitosť potrebuje aspoň tri slová."
    soul, parts = load("therapy.json"), {"couch": 4, "rather": 2, "order": 5}
    for kind in ("couch", "who", "rather", "yesno", "confess", "open", "meter", "order", "task"):
        for row in soul[kind]:
            if row[0] not in (1, 2, 3) or len(row) != (5 if kind == "open" else 4) or not all(isinstance(x, str) and len(x.split("|")) == parts.get(kind, 1) and all(y.strip() for y in x.split("|")) for x in row[1:4]):
                yield f"Terapia/{kind}: treba náladu 1 až 3 a text v troch jazykoch s rovnakým počtom možností: {row}"
        if {row[0] for row in soul[kind]} != {1, 2, 3}:
            yield f"Terapia/{kind}: každá nálada potrebuje aspoň jednu otázku."
    if any(len(row) != 3 or not all(row) for rows in soul["role"].values() for row in rows):
        yield "Terapia: úloha k postavičke má mať text v troch jazykoch."
    extra, need = load("extra.json"), {"order": 6, "pairs": 6, "tf": 2}
    for pack, kinds in extra.items():
        if pack not in ids + [s["id"] for s in seasons]:
            yield f"extra.json: téma {pack} neexistuje"
        for kind, rows in kinds.items():
            for row in rows:
                texts = row[-3:]
                if row[0] not in (1, 2, 3) or len(row) != (5 if kind == "tf" else 4) or not all(len(x.split("|")) == need[kind] and all(y.strip() for y in x.split("|")) for x in texts) or (kind == "tf" and not isinstance(row[1], bool)) or (kind == "pairs" and any(y.count("=") != 1 for x in texts for y in x.split("|")[1:5])):
                    yield f"extra.json {pack}/{kind}: chybný riadok {row}"
    for book in ("duo", "spicy"):
        for kind, rows in soul[book].items():
            for row in rows:
                if len(row) != (5 if kind == "open" else 4) + (book == "spicy") or (book == "spicy" and row[-1] not in (1, 2, 3)) or not all(len(x.split("|")) == parts.get(kind, 1) and all(y.strip() for y in x.split("|")) for x in row[1:4]):
                    yield f"Terapia {book}/{kind}: chybný riadok {row}"
            if not any(row[0] in (0, 1) for row in rows):
                yield f"Terapia {book}/{kind}: treba aspoň jeden riadok bez obmedzenia."
    need = {"ends": 5, "couch": 4, "spot": 6}
    for kind, rows in soul["shy"].items():
        for row in rows:
            if row[0] not in (1, 2, 3) or len(row) != 4 + (kind == "do") or not all(len(x.split("|")) == need.get(kind, 1) and all(y.strip() for y in x.split("|")) for x in row[1:4]):
                yield f"Pre hanblivých/{kind}: chybný riadok {row}"
    if any(sum(r[0] == n for r in soul["shy"]["warm"]) < 6 for n in (1, 2, 3)):
        yield "Pre hanblivých: každý stupeň potrebuje aspoň šesť vecí v kole Teplo, teplejšie."
    lies = load("lies.json")
    yield from names("Klamár", lies)
    if len({len(rows) for rows in lies.values()}) != 1:
        yield "Klamár: každý jazyk musí mať rovnaký počet otázok v rovnakom poradí"
    for code, rows in lies.items():
        for q in rows:
            if len(q) != 5 or not all(isinstance(x, str) and x.strip() for x in q) or len(set(q[1:4])) != 3 or max(map(len, q[1:4])) > 28:
                yield f"Klamár/{code}: treba otázku, pravdu, 2 klamstvá (najviac 28 znakov) a zaujímavosť: {q[0]}"
    for t in themes:
        yield from names(f"Schéma {t['id']}", t["name"])
        if not COLORS <= t["colors"].keys() or not all(
                re.fullmatch(r"#[0-9a-f]{6}", x) for x in t["colors"].values()):
            yield f"Schéma {t['id']} má chýbajúcu alebo zlú farbu."
    for e in load("estimates.json"):
        yield from names("Odhad", e["text"])
        if not e["min"] <= e["answer"] <= e["max"] or e["step"] <= 0:
            yield f"Odhad má zlý rozsah: {e['text']}"
    for s in load("sorts.json"):
        for obj in (s["left"], s["right"], *(x["text"] for x in s["items"])):
            yield from names("Triedenie", obj)
        if {x["side"] for x in s["items"]} != {0, 1}:
            yield "Triedenie musí mať položky na oboch stranách."


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    errors = list(problems())
    # Číslo verzie sa ukazuje v Nastaveniach, preto ho treba zapísať do tv.js ešte pred výpočtom odtlačkov
    if not errors:
        with open(os.path.join(WEB, "version.json"), encoding="utf-8") as f:
            number = json.load(f)["version"] + 1
        script = os.path.join(WEB, "tv.js")
        with open(script, encoding="utf-8", newline="") as f:
            code, found = re.subn(r"const VERSION = \d+;", f"const VERSION = {number};", f.read())
        if found != 1:
            errors.append("V tv.js chýba riadok const VERSION.")
        else:
            with open(script, "w", encoding="utf-8", newline="") as f:
                f.write(code)
    files = {}
    for folder, _, names in os.walk(WEB):
        for name in names:
            full = os.path.join(folder, name)
            path = os.path.relpath(full, WEB).replace(os.sep, "/")
            if path == "version.json":
                continue
            if not SAFE_PATH.fullmatch(path):
                errors.append(f"Nepovolený názov súboru: {path}")
                continue
            with open(full, "rb") as f:
                body = f.read()
            # GitHub a Git môžu meniť konce riadkov, preto ich zjednotíme.
            if path.endswith((".html", ".js", ".css", ".json", ".svg")) and b"\r\n" in body:
                body = body.replace(b"\r\n", b"\n")
                with open(full, "wb") as f:
                    f.write(body)
            files[path] = hashlib.sha256(body).hexdigest()
    errors += [f"Chýba súbor {p}" for p in sorted(REQUIRED - files.keys())]
    if errors:
        print("Verziu nejde vydať:\n- " + "\n- ".join(errors))
        return 1
    target = os.path.join(WEB, "version.json")
    old = 0
    if os.path.exists(target):
        with open(target, encoding="utf-8") as f:
            old = json.load(f)["version"]
    manifest = {"version": old + 1, "shell": SHELL, "notes": " ".join(sys.argv[1:]),
                "files": dict(sorted(files.items()))}
    with open(target, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"Verzia {old + 1} je pripravená. Nahraj na GitHub celý priečinok web.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
