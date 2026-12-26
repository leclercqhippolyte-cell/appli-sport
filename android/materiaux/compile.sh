#!/bin/sh
# Compile les matériaux pour Filament. Usage : materiaux/compile.sh <matc> [dossier de sortie] [options de matc]
# matc : com.google.android.filament:matc, de la même version que la bibliothèque filament-android.
set -e
ici=$(cd "$(dirname "$0")" && pwd); matc=$1; out=${2:-$ici/../app/src/main/assets/materiaux}; opt=${3:--p mobile -a opengl}
mkdir -p "$out"
for m in ${MAT:-peau short piece cils cheveux sol contact}; do "$matc" $opt -o "$out/$m.filamat" "$ici/$m.mat" & p="$p $!"; done
"$matc" $opt -TNOM=machine -TMELANGE=opaque -TPASSES=default -o "$out/machine.filamat" "$ici/machine.mat" & p="$p $!"
"$matc" $opt -TNOM=machine_estompee -TMELANGE=fade -TPASSES=twoPassesOneSide -o "$out/machine-estompee.filamat" "$ici/machine.mat" & p="$p $!"
for k in $p; do wait $k; done
ls -la "$out"
