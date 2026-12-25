// Recopie dans les ressources de l'appli Android ce que l'appli web sait déjà : exercices, muscles, matériel, images, machines.
//   node android/outils/donnees.cjs
const fs = require("fs"), path = require("path"), vm = require("vm");
const R = path.join(__dirname, "..", ".."), A = path.join(__dirname, "..", "app", "src", "main", "assets");
const lit = ["data.js", "exos.js", "figs.js", "muscles.js"].map(f => fs.readFileSync(path.join(R, f), "utf8")).join("\n");
const d = vm.runInNewContext(lit + "\n;({ zones: ZONES, groupes: GROUPS, materiel: EQUIP_LIST, rubriques: EQUIP_CATS, filtres: FILTERS, reglages: REGLAGES, exercices: EXERCISES, figures: FIGS, muscles: MUSCLES })");
const copie = (de, vers, ok = () => true) => {
  fs.rmSync(path.join(A, vers), { recursive: true, force: true }); fs.mkdirSync(path.join(A, vers), { recursive: true });
  for (const f of fs.readdirSync(path.join(R, de))) if (ok(f)) fs.copyFileSync(path.join(R, de, f), path.join(A, vers, f));
};
copie("fig", "fig"); copie("muscles", "muscles"); copie("3d/machines", "3d/machines");
fs.writeFileSync(path.join(A, "donnees.json"), JSON.stringify(d));
console.log(d.exercices.length, "exercices,", Object.keys(d.figures).length, "images");
