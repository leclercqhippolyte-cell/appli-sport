// node tools/rig.js <id> [k] : positions des articulations d'une animation (k = 0 départ … 1 arrivée)
const fs = require("fs");
global.window = { matchMedia: () => ({ matches: false }) }; global.matchMedia = global.window.matchMedia;
global.performance = { now: () => 0 };
global.requestAnimationFrame = () => 0; global.cancelAnimationFrame = () => 0;
const dir = require("path").join(__dirname, "..") + "/";
eval(fs.readFileSync(dir + "data.js", "utf8") + "\n" + fs.readFileSync(dir + "exos.js", "utf8") + "\n;global.EXERCISES=EXERCISES;");
eval(fs.readFileSync(dir + "anims.js", "utf8"));
eval(fs.readFileSync(dir + "anim.js", "utf8"));
const id = process.argv[2], k = +(process.argv[3] || 0);
const J = window.Anim.rig(id, k);
for (const n of ["shoulder", "elbow", "hand", "grip", "hip", "knee", "ankle", "toe", "shoulder2", "elbow2", "hand2", "knee2", "ankle2", "head"]) if (J[n]) console.log(n.padEnd(10), J[n].map(v => v.toFixed(1)).join(", "));
