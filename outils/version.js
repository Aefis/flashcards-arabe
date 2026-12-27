// Ajoute à index.html un numéro de version (?v=…) pour chaque fichier du site, calculé d'après son contenu.
// Sans cela, le navigateur peut garder l'ancien app.js avec le nouvel index.html, et le site ne s'affiche plus.
// Usage : node outils/version.js        (met à jour index.html)
//         node outils/version.js --verifier   (signale seulement si index.html n'est pas à jour)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const racine = path.join(__dirname, "..");
const fichiers = ["style.css", "data/mots.js", "data/conjugaisons.js", "app.js"];
const pageChemin = path.join(racine, "index.html");
const page = fs.readFileSync(pageChemin, "utf8");
let nouvelle = page;
for (const f of fichiers) {
  const v = crypto.createHash("sha1").update(fs.readFileSync(path.join(racine, f))).digest("hex").slice(0, 8);
  const re = new RegExp(`((?:src|href)=")${f.replace(/[.]/g, "\\.")}(\\?v=[0-9a-f]+)?(")`);
  if (!re.test(nouvelle)) throw new Error(`index.html ne charge pas ${f}`);
  nouvelle = nouvelle.replace(re, `$1${f}?v=${v}$3`);
}
if (process.argv.includes("--verifier")) {
  if (nouvelle !== page) { console.error("index.html : versions à mettre à jour → node outils/version.js"); process.exit(1); }
  console.log("versions : à jour");
} else {
  fs.writeFileSync(pageChemin, nouvelle);
  console.log(nouvelle === page ? "versions : déjà à jour" : "versions : index.html mis à jour");
}
