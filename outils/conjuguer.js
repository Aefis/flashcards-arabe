// Génère data/conjugaisons.js : passé et présent des verbes de MOTS (catégorie « Verbes »), 13 personnes.
// Usage : node outils/conjuguer.js
//
// Ordre des 13 personnes (le même que PERSONNES dans app.js) :
//   أَنَا، أَنْتَ، أَنْتِ، هُوَ، هِيَ، أَنْتُمَا، هُمَا (m.)، هُمَا (f.)، نَحْنُ، أَنْتُمْ، أَنْتُنَّ، هُمْ، هُنَّ
//
// Les verbes réguliers sont conjugués automatiquement à partir de `ar` (passé) et `pres` (présent).
// Un verbe dont la racine contient و ي ء أ, ou dont les deux dernières lettres sont identiques,
// doit figurer dans IRREG (conjugaison particulière) ou dans REGULIERS (vérifié : se conjugue normalement),
// sinon le script s'arrête : il faut alors ajouter le verbe à l'une des deux listes.
const fs = require("fs");
const path = require("path");
const racineProjet = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(racineProjet, "data", "mots.js"), "utf8");
const { MOTS } = new Function(code + "; return { MOTS };")();

// Radicaux : sc = passé devant une terminaison consonne (ـْتُ), sv = passé devant une voyelle (ـَ، ـَتْ، ـُوا),
// rv = présent sans préfixe devant une voyelle (ـُ، ـِينَ، ـُونَ), rc = présent devant ـْنَ.
// fix / fixPres : remplacements d'orthographe (hamza, assimilation) sur toutes les formes / le présent seulement.
// passe / present : tableau complet écrit à la main (13 formes).
const IRREG = {
  "ذَابَ": { sc: "ذُب", sv: "ذَاب", rv: "ذُوب", rc: "ذُب" },
  "قَالَ": { sc: "قُل", sv: "قَال", rv: "قُول", rc: "قُل" },
  "صَارَ": { sc: "صِر", sv: "صَار", rv: "صِير", rc: "صِر" },
  "نَامَ": { sc: "نِم", sv: "نَام", rv: "نَام", rc: "نَم" },
  "أَحَبَّ": { sc: "أَحْبَب", sv: "أَحَبّ", rv: "حِبّ", rc: "حْبِب" },
  "جَاءَ": { sc: "جِئ", sv: "جَاء", rv: "جِيء", rc: "جِئ", fixPres: [["ءِي", "ئِي"], ["ءَا", "ئَا"], ["ءُو", "ئُو"]] },
  "قَرَأَ": { fix: [["أَا", "آ"], ["أِي", "ئِي"], ["أُو", "ؤُو"]] },
  "سَكَنَ": { fix: [["نْنَ", "نَّ"]] },
  "أَكَلَ": { fix: [["أَأْ", "آ"]] },
  "أَسِفَ": { fix: [["أَأْ", "آ"]] },
  "بَنَى": {
    passe: "بَنَيْتُ بَنَيْتَ بَنَيْتِ بَنَى بَنَتْ بَنَيْتُمَا بَنَيَا بَنَتَا بَنَيْنَا بَنَيْتُمْ بَنَيْتُنَّ بَنَوْا بَنَيْنَ",
    present: "أَبْنِي تَبْنِي تَبْنِينَ يَبْنِي تَبْنِي تَبْنِيَانِ يَبْنِيَانِ تَبْنِيَانِ نَبْنِي تَبْنُونَ تَبْنِينَ يَبْنُونَ يَبْنِينَ",
  },
  "غَنَّى": {
    passe: "غَنَّيْتُ غَنَّيْتَ غَنَّيْتِ غَنَّى غَنَّتْ غَنَّيْتُمَا غَنَّيَا غَنَّتَا غَنَّيْنَا غَنَّيْتُمْ غَنَّيْتُنَّ غَنَّوْا غَنَّيْنَ",
    present: "أُغَنِّي تُغَنِّي تُغَنِّينَ يُغَنِّي تُغَنِّي تُغَنِّيَانِ يُغَنِّيَانِ تُغَنِّيَانِ نُغَنِّي تُغَنُّونَ تُغَنِّينَ يُغَنُّونَ يُغَنِّينَ",
  },
  "أَرَادَ": { sc: "أَرَد", sv: "أَرَاد", rv: "رِيد", rc: "رِد" },
  "كَانَ": { sc: "كُن", sv: "كَان", rv: "كُون", rc: "كُن", fix: [["نْنَ", "نَّ"]] },
  "بَدَأَ": { fix: [["أَا", "آ"], ["أِي", "ئِي"], ["أُو", "ؤُو"]] },
  "قَضَى": {
    passe: "قَضَيْتُ قَضَيْتَ قَضَيْتِ قَضَى قَضَتْ قَضَيْتُمَا قَضَيَا قَضَتَا قَضَيْنَا قَضَيْتُمْ قَضَيْتُنَّ قَضَوْا قَضَيْنَ",
    present: "أَقْضِي تَقْضِي تَقْضِينَ يَقْضِي تَقْضِي تَقْضِيَانِ يَقْضِيَانِ تَقْضِيَانِ نَقْضِي تَقْضُونَ تَقْضِينَ يَقْضُونَ يَقْضِينَ",
  },
  "اِشْتَرَى": {
    passe: "اِشْتَرَيْتُ اِشْتَرَيْتَ اِشْتَرَيْتِ اِشْتَرَى اِشْتَرَتْ اِشْتَرَيْتُمَا اِشْتَرَيَا اِشْتَرَتَا اِشْتَرَيْنَا اِشْتَرَيْتُمْ اِشْتَرَيْتُنَّ اِشْتَرَوْا اِشْتَرَيْنَ",
    present: "أَشْتَرِي تَشْتَرِي تَشْتَرِينَ يَشْتَرِي تَشْتَرِي تَشْتَرِيَانِ يَشْتَرِيَانِ تَشْتَرِيَانِ نَشْتَرِي تَشْتَرُونَ تَشْتَرِينَ يَشْتَرُونَ يَشْتَرِينَ",
  },
  "تَعَشَّى": {
    passe: "تَعَشَّيْتُ تَعَشَّيْتَ تَعَشَّيْتِ تَعَشَّى تَعَشَّتْ تَعَشَّيْتُمَا تَعَشَّيَا تَعَشَّتَا تَعَشَّيْنَا تَعَشَّيْتُمْ تَعَشَّيْتُنَّ تَعَشَّوْا تَعَشَّيْنَ",
    present: "أَتَعَشَّى تَتَعَشَّى تَتَعَشَّيْنَ يَتَعَشَّى تَتَعَشَّى تَتَعَشَّيَانِ يَتَعَشَّيَانِ تَتَعَشَّيَانِ نَتَعَشَّى تَتَعَشَّوْنَ تَتَعَشَّيْنَ يَتَعَشَّوْنَ يَتَعَشَّيْنَ",
  },
};
// Racine « faible » en apparence, mais conjugaison régulière (vérifié)
const REGULIERS = ["سَأَلَ", "وَصَلَ", "وُلِدَ", "اِسْتَيْقَظَ", "حَدَّدَ", "تَنَاوَلَ"];

const sansFin = (s) => s.replace(/[ً-ْ]+$/, "");

function conjuguer(v) {
  const sp = IRREG[v.ar] || {};
  const norm = (s) => s.normalize("NFC");
  if (sp.passe) return { passe: sp.passe.split(" ").map(norm), present: sp.present.split(" ").map(norm) };
  const p = sansFin(v.pres);            // يَكْتُب
  const vp = p[1];                      // voyelle du préfixe : َ ou ُ
  const r = p.slice(2);                 // كْتُب
  const sc = sp.sc || sansFin(v.ar), sv = sp.sv || sansFin(v.ar);
  const rv = sp.rv || r, rc = sp.rc || r;
  const a = "أ" + vp, t = "ت" + vp, y = "ي" + vp, n = "ن" + vp;
  let passe = [sc + "ْتُ", sc + "ْتَ", sc + "ْتِ", sv + "َ", sv + "َتْ", sc + "ْتُمَا", sv + "َا", sv + "َتَا",
    sc + "ْنَا", sc + "ْتُمْ", sc + "ْتُنَّ", sv + "ُوا", sc + "ْنَ"];
  let present = [a + rv + "ُ", t + rv + "ُ", t + rv + "ِينَ", y + rv + "ُ", t + rv + "ُ", t + rv + "َانِ", y + rv + "َانِ", t + rv + "َانِ",
    n + rv + "ُ", t + rv + "ُونَ", t + rc + "ْنَ", y + rv + "ُونَ", y + rc + "ْنَ"];
  const remplacer = (formes, regles) => formes.map((f) => (regles || []).reduce((s, [de, vers]) => s.split(de).join(vers), f));
  passe = remplacer(passe, sp.fix);
  present = remplacer(remplacer(present, sp.fix), sp.fixPres);
  // Deux voyelles ou un sukun suivi d'une voyelle sur la même lettre = erreur de génération
  const bizarre = [...passe, ...present].find((f) => /[َ-ْ]{2}/.test(f.replace(/ّ/g, "")));
  if (bizarre) throw new Error(`${v.ar} : forme suspecte ${bizarre}`);
  return { passe: passe.map(norm), present: present.map(norm) };
}

const verbes = MOTS.filter((m) => m.cat === "Verbes");
const aVerifier = verbes.filter((v) => {
  if (IRREG[v.ar] || REGULIERS.includes(v.ar)) return false;
  const r = (v.racine || "").split(" ");
  return /[ويءأؤئى]/.test(v.racine || "") || (r.length === 3 && r[1] === r[2]);
});
if (aVerifier.length) {
  console.error("Verbes à conjugaison particulière, à ajouter dans IRREG ou REGULIERS :\n" +
    aVerifier.map((v) => `  ${v.ar} (${v.racine})`).join("\n"));
  process.exit(1);
}

let out = "// Conjugaisons générées par outils/conjuguer.js — ne pas modifier à la main.\n" +
  "// 13 personnes : أَنَا، أَنْتَ، أَنْتِ، هُوَ، هِيَ، أَنْتُمَا، هُمَا (m.)، هُمَا (f.)، نَحْنُ، أَنْتُمْ، أَنْتُنَّ، هُمْ، هُنَّ\n" +
  "const CONJ = {\n";
for (const v of verbes) {
  const c = conjuguer(v);
  out += `  ${JSON.stringify(v.ar)}: {\n    passe: ${JSON.stringify(c.passe)},\n    present: ${JSON.stringify(c.present)},\n  },\n`;
}
fs.writeFileSync(path.join(racineProjet, "data", "conjugaisons.js"), out + "};\n", "utf8");
console.log(`conjugaisons : ${verbes.length} verbes`);
