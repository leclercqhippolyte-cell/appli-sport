#!/usr/bin/env python3
"""Prépare une version à publier : apk/appli-sport-<version>.apk et apk/version.json, lus par l'appli (systeme/MiseAJour.kt).

    python3 android/outils/publie.py "Ce qui change, en une ou deux phrases."

À lancer après `./gradlew :app:assembleRelease` avec la clé habituelle. Le dossier apk/ est servi avec le site du projet :
la version n'est proposée aux téléphones qu'une fois ces fichiers en ligne.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SORTIE = os.path.join(RACINE, "android/app/build/outputs/apk/release")
SITE = "https://leclercqhippolyte-cell.github.io/appli-sport/apk/"
# certificat de la clé de l'appli : avec une autre clé, Android refuserait la mise à jour
EMPREINTE = os.environ.get("APPLI_SPORT_EMPREINTE", "8fd78a23eee5d060094c99d719c710da5ce9f7d7d260752b082c0af98d0bb9e5")

if len(sys.argv) != 2 or not sys.argv[1].strip():
    sys.exit(__doc__)
m = json.load(open(os.path.join(SORTIE, "output-metadata.json")))["elements"][0]
code, nom, apk = m["versionCode"], m["versionName"], os.path.join(SORTIE, m["outputFile"])

outils = os.path.join(os.environ["ANDROID_HOME"], "build-tools")
signe = subprocess.run([os.path.join(outils, sorted(os.listdir(outils))[-1], "apksigner"), "verify", "--print-certs", apk], capture_output=True, text=True, check=True).stdout
if re.search(r"SHA-256 digest: (\w+)", signe).group(1) != EMPREINTE:
    sys.exit("L'APK n'est pas signé avec la clé de l'appli.")

dossier = os.path.join(RACINE, "apk")
os.makedirs(dossier, exist_ok=True)
ancien = os.path.join(dossier, "version.json")
if os.path.exists(ancien) and json.load(open(ancien))["code"] >= code:
    sys.exit("versionCode doit être plus grand que celui de la version publiée (app/build.gradle.kts).")
for f in os.listdir(dossier):
    if f.endswith(".apk"):
        os.remove(os.path.join(dossier, f))
fichier = f"appli-sport-{nom}.apk"
shutil.copyfile(apk, os.path.join(dossier, fichier))
octets = open(apk, "rb").read()
with open(ancien, "w", encoding="utf-8") as s:
    json.dump({"code": code, "nom": nom, "url": SITE + fichier, "taille": len(octets), "sha256": hashlib.sha256(octets).hexdigest(), "nouveautes": sys.argv[1].strip()}, s, ensure_ascii=False, indent=1)
print(f"Version {nom} ({code}), {len(octets) / 1e6:.1f} Mo, prête dans apk/")
