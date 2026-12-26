#!/bin/bash
# Refait le personnage « athlète » (3d/athlete) : bash tools/body/athlete/fabrique.sh [dossier de travail]
# Dépendances : npm, npx, et pip install bpy numpy scipy pillow. Rien d'autre n'est téléchargé.
set -euo pipefail
ICI=$(cd "$(dirname "$0")" && pwd); W=${1:-/tmp/athlete}; mkdir -p "$W/b" "$W/out" "$W/npm"; cd "$W"
prend() { # paquet version : déballe dans npm/<paquet>/package
  [ -d "npm/$1/package" ] || { mkdir -p "npm/$1"; tar xzf "$(npm pack --silent "$1@$2")" -C "npm/$1"; }
}
prend makehuman-data 0.0.2; prend ara3d-data 1.4.0; prend abussola-med-models 1.2.0
A=npm/abussola-med-models/package
decompresse() { [ -f "$2" ] || npx -y @gltf-transform/cli@4.5.1 dequantize "$1" "$2"; }
decompresse $A/models/anatomy-male.glb dec_anatomy-male.glb
decompresse $A/detail/muscles-male.glb dec_muscles-male.glb
python3 "$ICI/1_corps.py" npm/makehuman-data/package "$W/b/o"
python3 "$ICI/2_recalage.py"
python3 "$ICI/3_muscles.py" 2048
python3 "$ICI/4_textures.py"
python3 "$ICI/5_pieces.py"
python3 "$ICI/6_petites_textures.py"
cp out/* "$ICI/../../../3d/athlete/"
python3 "$ICI/7_pectoraux.py"
