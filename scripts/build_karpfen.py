#!/usr/bin/env python3
"""
Baut die Magikarp-Bibliothek fuer die Galerie.

Aus assets/karpfen werden echte Duplikate entfernt (auch ueber alte und neue
Dateinamen hinweg), die restlichen Motive sprechend benannt und grosse
Animationen auf Galerie-Groesse geschrumpft.

Ergebnis:
  assets/karpfen/         -> nur noch die Unikate, benannt <kat>-<farbe>-<nr>.<ext>
  assets/karpfen-galerie.json -> Liste fuer die Startseite

Aufruf: python3 scripts/build_karpfen.py
"""
import json
import os
import re
import shutil
from collections import defaultdict

from PIL import Image, ImageChops, ImageStat

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "karpfen")
JSON_ZIEL = os.path.join(ROOT, "assets", "karpfen-galerie.json")

# Animationen groesser als das werden fuer die Galerie verkleinert
MAX_ANIM = 240
MAX_ANIM_BYTES = 350 * 1024

FARBE_DE = {"rot": "Rot", "gold": "Gold", "orange": "Orange", "grau": "Grau",
            "gruen": "Gruen", "blau": "Blau", "lila": "Lila", "pink": "Pink",
            "dunkel": "Dunkel"}


def dateien():
    return sorted(f for f in os.listdir(SRC)
                  if f.lower().endswith((".gif", ".png", ".webp")))


def norm(f, size=(48, 48)):
    im = Image.open(os.path.join(SRC, f))
    try:
        im.seek(0)
    except EOFError:
        pass
    im = im.convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
    bg.alpha_composite(im)
    return bg.convert("RGB").resize(size, Image.LANCZOS)


def distanz(a, b):
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3


def gruppieren(dateien_, cache, schwelle=6.0):
    parent = {f: f for f in dateien_}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for i, a in enumerate(dateien_):
        for b in dateien_[i + 1:]:
            if distanz(cache[a], cache[b]) < schwelle:
                ra, rb = find(a), find(b)
                if ra != rb:
                    parent[rb] = ra

    g = defaultdict(list)
    for f in dateien_:
        g[find(f)].append(f)
    return [sorted(v) for v in g.values()]


def info(f):
    im = Image.open(os.path.join(SRC, f))
    frames = getattr(im, "n_frames", 1)
    try:
        im.seek(0)
    except EOFError:
        pass
    return dict(datei=f, ext=f.rsplit(".", 1)[1].lower(), frames=frames,
                w=im.size[0], h=im.size[1],
                bytes=os.path.getsize(os.path.join(SRC, f)))


def farbe(f):
    im = Image.open(os.path.join(SRC, f))
    try:
        im.seek(0)
    except EOFError:
        pass
    im = im.convert("RGBA")
    im.thumbnail((40, 40))
    px = [p for p in im.getdata() if p[3] > 128]
    if not px:
        return "grau"
    import colorsys
    r = sum(p[0] for p in px) / len(px)
    g = sum(p[1] for p in px) / len(px)
    b = sum(p[2] for p in px) / len(px)
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    hd = h * 360
    if s < 0.18:
        return "grau"
    if v < 0.25:
        return "dunkel"
    if hd < 15 or hd >= 345:
        return "rot"
    if hd < 40:
        return "orange"
    if hd < 68:
        return "gold"
    if hd < 160:
        return "gruen"
    if hd < 255:
        return "blau"
    if hd < 300:
        return "lila"
    return "pink"


def qualitaet(i):
    """Echte Animation schlaegt Standbild, dann die hoehere Aufloesung."""
    p = 0
    if i["frames"] > 1:
        p += 1000 + min(i["frames"], 200)
    p += {"webp": 300, "gif": 200}.get(i["ext"], 0)
    p += min(i["w"], 512) / 8
    return p


def pose_bestimmen(pfad):
    """Grobe Haltung aus dem Seitenverhaeltnis der sichtbaren Flaeche."""
    im = Image.open(pfad)
    try:
        im.seek(0)
    except EOFError:
        pass
    im = im.convert("RGBA")
    bb = im.split()[3].getbbox()
    if not bb:
        return "Karpfen"
    bw = (bb[2] - bb[0]) / im.size[0]
    bh = max((bb[3] - bb[1]) / im.size[1], 0.01)
    asp = bw / bh
    if asp > 1.9:
        return "im Sprung"
    if asp > 1.35:
        return "in Seitenlage"
    if asp < 0.62:
        return "hoch aufgerichtet"
    return "Karpfen"


def anim_verkleinern(pfad):
    """Grosse Animationen auf Galerie-Groesse bringen (WebP, falls kleiner)."""
    i = info(os.path.basename(pfad))
    if i["bytes"] <= MAX_ANIM_BYTES and max(i["w"], i["h"]) <= MAX_ANIM:
        return os.path.basename(pfad), None

    im = Image.open(pfad)
    frames = []
    try:
        for n in range(getattr(im, "n_frames", 1)):
            im.seek(n)
            fr = im.convert("RGBA")
            fr.thumbnail((MAX_ANIM, MAX_ANIM), Image.LANCZOS)
            frames.append(fr)
    except EOFError:
        pass
    if not frames:
        return os.path.basename(pfad), None

    basis = os.path.splitext(os.path.basename(pfad))[0]
    # WebP ist fuer Animationen meist deutlich kleiner
    ziel_webp = os.path.join(os.path.dirname(pfad), basis + ".webp")
    if os.path.abspath(ziel_webp) == os.path.abspath(pfad):
        # gleiche Endung: erst in eine Temp-Datei, dann ersetzen
        tmp = ziel_webp + ".tmp.webp"
        frames[0].save(tmp, save_all=True, append_images=frames[1:],
                       duration=90, loop=0, quality=72, method=4)
        os.replace(tmp, pfad)
        return os.path.basename(pfad), "verkleinert"
    frames[0].save(ziel_webp, save_all=True, append_images=frames[1:],
                   duration=90, loop=0, quality=72, method=4)
    if not os.path.exists(ziel_webp) or os.path.getsize(ziel_webp) == 0:
        raise RuntimeError("Konnte " + ziel_webp + " nicht schreiben")
    if os.path.exists(pfad):
        os.remove(pfad)
    return os.path.basename(ziel_webp), "verkleinert"


SPIEL_SPRITES = ["froh-gold.gif", "mini-gelb.gif", "mini-glubsch.gif", "mini-rot.gif",
                 "pixel-gelb.gif", "pixel-gold-2.gif", "pixel-gold-3.gif", "pixel-gold.gif",
                 "pixel-grau.gif", "pixel-rot-3.gif", "pixel-schimmer.gif", "quick-rot.gif",
                 "render-3d-rot.gif", "sitz-gold.gif", "sitz-gross.gif", "spring-rot.gif",
                 "standard-gold.gif", "standard-rot.gif", "wackel-gold.gif"]


def spiel_mapping(orig_dir, reps):
    """Findet fuer die Sprite-Namen, die tycoon.js benutzt, die neuen Dateien."""
    if not os.path.isdir(orig_dir):
        print("  (kein Original-Ordner, Mapping uebersprungen)")
        return {}
    alt_cache = {}
    for f in SPIEL_SPRITES:
        p = os.path.join(orig_dir, f)
        if os.path.exists(p):
            alt_cache[f] = norm(p)
    neu_cache = {r["neu"]: norm(os.path.join(SRC, r["neu"])) for r in reps}

    mapping = {}
    for f, bild in alt_cache.items():
        d, ziel = min(((distanz(bild, v), k) for k, v in neu_cache.items()))
        mapping[f] = ziel
        if d > 8:
            mapping[f] = None
    return mapping


def spiel_js_anpassen(mapping):
    """Schreibt die neuen Dateinamen in assets/tycoon.js."""
    ziel = os.path.join(ROOT, "assets", "tycoon.js")
    if not os.path.exists(ziel):
        return 0
    s = open(ziel, encoding="utf-8").read()
    n = 0
    for alt_name, neu_name in mapping.items():
        if not neu_name or alt_name == neu_name:
            continue
        vorher = s
        s = s.replace('"' + alt_name + '"', '"' + neu_name + '"')
        s = s.replace("assets/karpfen/" + alt_name, "assets/karpfen/" + neu_name)
        s = s.replace("/" + alt_name + "'", "/" + neu_name + "'")
        if s != vorher:
            n += 1
    open(ziel, "w", encoding="utf-8").write(s)
    return n


def main():
    alle = dateien()
    print(f"{len(alle)} Bilddateien")
    cache = {f: norm(f) for f in alle}
    gruppen = gruppieren(alle, cache)
    print(f"{len(gruppen)} unterschiedliche Motive")

    reps = []
    for g in gruppen:
        rep = sorted(g, key=lambda f: qualitaet(info(f)), reverse=True)[0]
        d = info(rep)
        d["gruppe"] = g
        d["farbe"] = farbe(rep)
        reps.append(d)

    # Kategorie
    for r in reps:
        r["kat"] = ("anim" if r["frames"] > 1
                    else "render" if max(r["w"], r["h"]) >= 240
                    else "pixel")

    print("Kategorien:", {k: sum(1 for r in reps if r["kat"] == k)
                          for k in ("anim", "pixel", "render")})

    # Nummerierung: erst nach Kategorie, dann nach Groesse/Frames
    reps.sort(key=lambda r: ({"anim": 0, "render": 1, "pixel": 2}[r["kat"]],
                             -r["frames"], -r["bytes"], r["farbe"]))
    for n, r in enumerate(reps, 1):
        r["nr"] = n

    # Aufraeumen + Umbenennen
    behalten = set()
    for r in reps:
        alt = r["datei"]
        ext = alt.rsplit(".", 1)[1].lower()
        neu = f"{r['kat']}-{r['farbe']}-{r['nr']:03d}.{ext}"
        r["neu"] = neu
        behalten.add(neu)

    # Erst umbenennen (ueber Temp-Namen, damit sich Ziele nicht in die Quere
    # kommen), dann die ueberzaehligen Dateien loeschen.
    for r in reps:
        if r["datei"] != r["neu"]:
            tmp = os.path.join(SRC, "_tmp_" + r["neu"])
            os.rename(os.path.join(SRC, r["datei"]), tmp)
    for r in reps:
        if r["datei"] != r["neu"]:
            os.rename(os.path.join(SRC, "_tmp_" + r["neu"]),
                      os.path.join(SRC, r["neu"]))

    for f in alle:
        if f in behalten:
            continue
        pfad = os.path.join(SRC, f)
        if os.path.exists(pfad):
            os.remove(pfad)

    # Animationen verkleinern
    for r in reps:
        if r["kat"] != "anim":
            continue
        name, was = anim_verkleinern(os.path.join(SRC, r["neu"]))
        r["neu"] = name
        r["was"] = was

    # JSON fuer die Galerie - Namen aus Pose und Farbe ableiten
    liste = []
    for r in reps:
        p = os.path.join(SRC, r["neu"])
        i = info(r["neu"])
        pose = pose_bestimmen(os.path.join(SRC, r["neu"]))
        farbe_de = FARBE_DE.get(r["farbe"], r["farbe"])
        if r["kat"] == "anim":
            name = f"Animiertes {farbe_de}"
        elif r["kat"] == "render":
            name = f"Porträt {farbe_de}"
        else:
            name = f"{farbe_de} {pose}"
        liste.append(dict(
            datei=r["neu"], name=name,
            kat=r["kat"], farbe=r["farbe"], pose=pose,
            frames=i["frames"], w=i["w"], h=i["h"],
            kb=round(os.path.getsize(p) / 1024),
        ))
    liste.sort(key=lambda x: ({"anim": 0, "render": 1, "pixel": 2}[x["kat"]], x["datei"]))
    # Namen eindeutig machen (sonst heissen 40 Kacheln gleich)
    zaehler = {}
    for x in liste:
        basis = x["name"]
        zaehler[basis] = zaehler.get(basis, 0) + 1
        if zaehler[basis] > 1:
            x["name"] = f"{basis} {zaehler[basis]}"
    json.dump(liste, open(JSON_ZIEL, "w"), ensure_ascii=False, indent=1)

    # Spiel-Sprites umbiegen (tycoon.js benutzt feste Dateinamen)
    mapping = spiel_mapping("/tmp/karpfen_orig", reps)
    fehlt = [k for k, v in mapping.items() if not v]
    print(f"\nSpiel-Sprites: {len(mapping)-len(fehlt)}/{len(SPIEL_SPRITES)} zugeordnet",
          ("| nicht gefunden: " + ", ".join(fehlt)) if fehlt else "")
    if mapping:
        geaendert = spiel_js_anpassen(mapping)
        print(f"  tycoon.js: {geaendert} Namen ersetzt")

    gesamt = sum(os.path.getsize(os.path.join(SRC, x["datei"])) for x in liste)
    print(f"\nFertig: {len(liste)} Sprites, {gesamt/1024/1024:.1f} MB")
    print("  ", {k: sum(1 for x in liste if x['kat'] == k) for k in ('anim', 'pixel', 'render')})
    print("  JSON:", JSON_ZIEL)


if __name__ == "__main__":
    main()
