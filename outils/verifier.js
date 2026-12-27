// Contrôle de data/mots.js : syntaxe, champs obligatoires, sources connues, doublons.
// Usage : node outils/verifier.js
const fs = require("fs");
const path = require("path");

const code = fs.readFileSync(path.join(__dirname, "..", "data", "mots.js"), "utf8");
const { MOTS, FICHIERS_TRAITES } = new Function(code + "; return { MOTS, FICHIERS_TRAITES };")();

const erreurs = [];
const vus = new Set();
const parCours = {};

MOTS.forEach((m, i) => {
  const ref = `#${i + 1} ${m.ar || "?"}`;
  for (const champ of ["ar", "fr", "cat"]) if (!m[champ]) erreurs.push(`${ref} : champ « ${champ} » manquant`);
  if (!Array.isArray(m.src) || !m.src.length) erreurs.push(`${ref} : « src » doit être une liste non vide`);
  (m.src || []).forEach((f) => {
    if (!FICHIERS_TRAITES[f]) erreurs.push(`${ref} : source absente de FICHIERS_TRAITES : ${f}`);
  });
  if (m.cat === "Verbes" && (!m.pres || !m.racine)) erreurs.push(`${ref} : verbe sans « pres » (présent) ou « racine »`);
  if (m.ecrit && !m.corr) erreurs.push(`${ref} : « ecrit » sans explication « corr »`);
  const cle = m.ar.replace(/[ً-ْٰ]/g, "") + "|" + m.fr;
  if (vus.has(cle)) erreurs.push(`${ref} : doublon`);
  vus.add(cle);
  // Premier cours où le mot apparaît (même règle que app.js)
  const cours = (m.src || []).map((f) => FICHIERS_TRAITES[f]).sort((a, b) => String(a).localeCompare(b, "fr", { numeric: true }))[0];
  parCours[cours] = (parCours[cours] || 0) + 1;
});

// Conjugaisons (onglet Verbes) : chaque verbe doit avoir ses 13 formes au passé et au présent
const fConj = path.join(__dirname, "..", "data", "conjugaisons.js");
const { CONJ } = new Function(fs.readFileSync(fConj, "utf8") + "; return { CONJ };")();
for (const v of MOTS.filter((m) => m.cat === "Verbes")) {
  const c = CONJ[v.ar];
  if (!c) erreurs.push(`${v.ar} : conjugaison absente (lancer node outils/conjuguer.js)`);
  else for (const t of ["passe", "present"]) if (!Array.isArray(c[t]) || c[t].length !== 13 || c[t].some((f) => !f))
    erreurs.push(`${v.ar} : conjugaison « ${t} » incomplète`);
}
for (const ar of Object.keys(CONJ)) if (!MOTS.some((m) => m.cat === "Verbes" && m.ar === ar))
  erreurs.push(`${ar} : conjugaison d'un verbe absent de MOTS (relancer node outils/conjuguer.js)`);

console.log(`${MOTS.length} mots`, parCours);
if (erreurs.length) {
  console.error(erreurs.join("\n"));
  process.exit(1);
}
console.log("OK");

// Numéros de version des fichiers dans index.html (évite qu'un navigateur mélange ancien et nouveau fichier)
require("child_process").execFileSync(process.execPath, [require("path").join(__dirname, "version.js")], { stdio: "inherit" });
