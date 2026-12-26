#!/bin/sh
# Refait les ressources de l'appli Android à partir de l'atelier 3D et des données du dépôt (exercices, images, poses, machines, personnage).
# À relancer quand data.js, exos*.js, anims3d.js, fig/, muscles/ ou 3d/ changent. Demande Node avec Playwright, et Python avec numpy, scipy, Pillow.
set -e
ici=$(cd "$(dirname "$0")" && pwd); poses=$(mktemp -d); trap 'rm -rf "$poses"' EXIT
node "$ici/releve.cjs" "$poses"
python3 "$ici/emballe.py" "$poses"
node "$ici/donnees.cjs"
