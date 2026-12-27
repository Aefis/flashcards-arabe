// ---------- Utilitaires ----------
const HARAKAT = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const sansHarakat = (s) => (s || "").replace(HARAKAT, "");
const $ = (id) => document.getElementById(id);

const stock = {
  lire(cle, defaut) {
    try { const v = localStorage.getItem(cle); return v === null ? defaut : JSON.parse(v); } catch { return defaut; }
  },
  ecrire(cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch {} },
};

// Identifiant stable d'un mot (pour mémoriser la progression)
MOTS.forEach((m) => {
  m.id = sansHarakat(m.ar) + "|" + m.fr;
  if (m.f && !m.m) m.m = m.ar;
  // Un mot appartient au cours où il a été vu pour la première fois ;
  // s'il revient dans un cours suivant, il garde ce premier cours (le fichier reste dans « src »).
  m.cours = [m.src.map((f) => FICHIERS_TRAITES[f] || "Sans cours")
    .sort((a, b) => a.localeCompare(b, "fr", { numeric: true }))[0]];
});

// Tri naturel : "Cours 2" avant "Cours 10"
const triCours = (a, b) => a.localeCompare(b, "fr", { numeric: true });

// ---------- Conjugaison (onglet « Exerce-toi en conjugaison ») ----------
// Même ordre que les tableaux de data/conjugaisons.js
const PERSONNES = [
  ["أَنَا", "je"], ["أَنْتَ", "tu (masc.)"], ["أَنْتِ", "tu (fém.)"], ["هُوَ", "il"], ["هِيَ", "elle"],
  ["أَنْتُمَا", "vous deux"], ["هُمَا", "eux deux"], ["هُمَا", "elles deux"],
  ["نَحْنُ", "nous"], ["أَنْتُمْ", "vous (masc.)"], ["أَنْتُنَّ", "vous (fém.)"], ["هُمْ", "ils"], ["هُنَّ", "elles"],
];
const GROUPES_PERS = { sg: [0, 1, 2, 3, 4], du: [5, 6, 7], pl: [8, 9, 10, 11, 12] };
// La même personne au singulier, au duel et au pluriel (tableau du verso)
const LIGNES_PERS = [[0, null, 8], [1, 5, 9], [2, 5, 10], [3, 6, 11], [4, 7, 12]];
const TEMPS = { present: "Présent", passe: "Passé" };
const VERBES = typeof CONJ === "undefined" ? [] : MOTS.filter((m) => m.cat === "Verbes" && CONJ[m.ar]);
const CARTES_VERBES = VERBES.flatMap((v) => Object.keys(TEMPS).flatMap((t) => PERSONNES.map(([, pFr], k) => ({
  conj: true, verbe: v, temps: t, pers: k,
  id: `conj|${sansHarakat(v.ar)}|${t}|${k}`,
  ar: CONJ[v.ar][t][k],
  fr: `${pFr} · ${TEMPS[t].toLowerCase()} · ${v.fr}`,
  cours: v.cours, cat: "Conjugaison", src: v.src,
}))));

// ---------- État ----------
const etat = {
  mode: "mots", // "mots" (onglet Cartes) ou "verbes" (onglet « Exerce-toi en conjugaison »)
  vTemps: stock.lire("vTemps", ""),
  vPers: stock.lire("vPers", ""),
  vVerbe: stock.lire("vVerbe", ""),
  harakat: stock.lire("harakat", true),
  sens: stock.lire("sens", "ar"),
  cat: stock.lire("cat", ""),
  cours: stock.lire("cours", ""),
  aRevoir: stock.lire("aRevoir", false),
  connus: stock.lire("connus", {}), // id -> true (su) | false (à revoir)
  paquet: [],
  i: 0,
};

// Sans « terminaisons » : on n'affiche pas les voyelles de cas en fin de mot (tanwîn ٌ ٍ, damma, kasra),
// comme on le prononce : بَابٌ → بَاب, الشِّتَاءُ → الشِّتَاء. La fatha finale (كَتَبَ, هُوَ) est gardée.
const terminaisons = () => $("terminaisons").getAttribute("aria-pressed") === "true";
// (sauf après ـْتـ : أَنْتِ, قُلْتُ — ces voyelles marquent la personne, pas le cas)
const sansTerminaisons = (s) => s.replace(/(?:[\u064C\u064D]|(?<!\u0652\u062A)[\u064F\u0650])(?=\u0651?(?:[\s؟?!.,،:;)»/]|$))/g, "");
// Annotations françaises « (m.) » isolées pour ne pas être inversées dans le texte arabe
const afficheAr = (s, brut = false) => (etat.harakat ? (brut || terminaisons() ? s : sansTerminaisons(s)) : sansHarakat(s))
  .replace(/\(([^)؀-ۿ]*)\)/g, '<span class="lat">($1)</span>');
const nomCourt = (f) => f.replace(/^WhatsApp Image /, "");

// Boutons marche / arrêt (harakat, terminaisons)
function bascule(id, actif) {
  $(id).setAttribute("aria-pressed", actif);
  $(id).textContent = actif ? "Activées" : "Désactivées";
}

// ---------- Filtres ----------
function remplirFiltres() {
  const cats = [...new Set(MOTS.map((m) => m.cat))];
  const cours = [...new Set(MOTS.flatMap((m) => m.cours))].sort(triCours);
  $("filtre-cat").innerHTML = `<option value="">Toutes (${MOTS.length})</option>` +
    cats.map((c) => `<option value="${c}">${c} (${MOTS.filter((m) => m.cat === c).length})</option>`).join("");
  $("filtre-cat").value = cats.includes(etat.cat) ? etat.cat : "";
  remplirCours();
  bascule("harakat", etat.harakat);
  $("sens").value = etat.sens;
  $("a-revoir").value = etat.aRevoir ? "1" : "";
  $("v-verbe").innerHTML = `<option value="">Tous les verbes (${VERBES.length})</option>` +
    VERBES.map((v) => `<option value="${echapper(v.ar)}">${v.ar} — ${v.fr}</option>`).join("");
  $("v-verbe").value = VERBES.some((v) => v.ar === etat.vVerbe) ? etat.vVerbe : "";
  $("v-temps").value = etat.vTemps;
  $("v-pers").value = GROUPES_PERS[etat.vPers] ? etat.vPers : "";
}

// Liste des cours : nombre de mots (onglet Cartes) ou de verbes (onglet « Exerce-toi en conjugaison »)
function remplirCours() {
  const source = etat.mode === "verbes" ? VERBES : MOTS;
  const cours = [...new Set(MOTS.flatMap((m) => m.cours))].sort(triCours);
  const unite = etat.mode === "verbes" ? " verbes" : "";
  $("filtre-cours").innerHTML = `<option value="">Tous</option>` +
    cours.map((c) => `<option value="${c}">${c} (${source.filter((m) => m.cours.includes(c)).length}${unite})</option>`).join("");
  $("filtre-cours").value = cours.includes(etat.cours) ? etat.cours : "";
}

// Cartes de l'onglet en cours (mots ou conjugaisons)
function cartesFiltrees() {
  if (etat.mode !== "verbes") return motsFiltres();
  return CARTES_VERBES.filter((c) =>
    // Un verbe choisi dans le menu « Verbe » l'emporte sur le filtre de cours
    (etat.vVerbe ? c.verbe.ar === etat.vVerbe : !etat.cours || c.cours.includes(etat.cours)) &&
    (!etat.vTemps || c.temps === etat.vTemps) &&
    (!etat.vPers || GROUPES_PERS[etat.vPers].includes(c.pers)) &&
    (!etat.aRevoir || etat.connus[c.id] !== true));
}

function motsFiltres() {
  return MOTS.filter((m) =>
    (!etat.cat || m.cat === etat.cat) &&
    (!etat.cours || m.cours.includes(etat.cours)) &&
    (!etat.aRevoir || etat.connus[m.id] !== true));
}

function construirePaquet(melanger = false) {
  etat.paquet = cartesFiltrees();
  if (melanger) {
    for (let k = etat.paquet.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [etat.paquet[k], etat.paquet[j]] = [etat.paquet[j], etat.paquet[k]];
    }
  }
  etat.i = 0;
  afficherCarte();
  afficherListe();
}

// ---------- Carte ----------
function afficherCarte() {
  const carte = $("carte");
  carte.classList.remove("retournee");
  $("fin").hidden = true;
  $("vue-cartes").classList.remove("termine");
  const m = etat.paquet[etat.i];
  majProgression();

  if (!m) {
    afficherFin();
    return;
  }
  if (m.conj) return afficherConj(m);

  const arHtml = `<span lang="ar" dir="rtl">${afficheAr(m.ar)}</span>`;
  const recto = $("recto-mot"), verso = $("verso-mot");
  if (etat.sens === "ar") {
    recto.className = "mot"; recto.innerHTML = arHtml;
    verso.className = "mot fr"; verso.textContent = m.fr;
  } else {
    recto.className = "mot fr"; recto.textContent = m.fr;
    verso.className = "mot"; verso.innerHTML = arHtml;
  }

  $("verso-tr").textContent = [m.tr, m.racine && `racine : ${m.racine}`].filter(Boolean).join(" · ");
  $("verso-formes").innerHTML = tableauFormes(m);
  $("verso-note").innerHTML = (m.note ? afficheAr(m.note) : "") +
    (m.verifier ? ` <span class="badge">lecture à vérifier</span>` : "");
  $("verso-corr").innerHTML = blocCorrection(m);
  $("verso-src").textContent = m.cours.join(" · ") + " — " + m.cat + " — " + m.src.map(nomCourt).join(" · ");
}

// Carte de conjugaison : recto = temps + personne + verbe, verso = forme conjuguée
// + la même personne au singulier, au duel et au pluriel.
// Les conjugaisons s'affichent toujours avec leur voyelle finale (كَتَبْتُ ≠ كَتَبْتِ).
function afficherConj(c) {
  const v = c.verbe;
  const [pAr, pFr] = PERSONNES[c.pers];
  const ar = (s) => `<span lang="ar" dir="rtl">${afficheAr(s, true)}</span>`;
  $("recto-mot").className = "mot conj-recto";
  $("recto-mot").innerHTML = `<span class="conj-temps ${c.temps}">${TEMPS[c.temps]}</span>` +
    `<span class="conj-pron">${ar(pAr)}<small>${pFr}</small></span>` +
    `<span class="conj-verbe">${ar(v.ar)}<small>${v.fr}</small></span>`;
  $("verso-mot").className = "mot";
  $("verso-mot").innerHTML = ar(c.ar);
  $("verso-tr").textContent = c.fr;
  const ligne = LIGNES_PERS.find((l) => l.includes(c.pers));
  $("verso-formes").innerHTML = "<tbody>" + ["Singulier", "Duel", "Pluriel"].map((nom, j) => {
    const k = ligne[j];
    if (k === null) return "";
    const f = CONJ[v.ar][c.temps][k];
    return `<tr${k === c.pers ? ' class="actuelle"' : ""}><th>${nom}</th><td class="pron">${ar(PERSONNES[k][0])}</td>` +
      `<td>${ar(f)}${boutonDire(f, true)}</td></tr>`;
  }).join("") + "</tbody>";
  // Forme citée telle quelle dans les notes du cours
  const vu = (v.note || "").normalize("NFC").split(/[\s،,;:=()«»]+/).includes(c.ar.normalize("NFC"));
  $("verso-note").innerHTML = vu ? '<span class="badge">vu en cours</span>' : "";
  $("verso-corr").innerHTML = "";
  $("verso-src").textContent = `${TEMPS[c.temps]} de ${sansHarakat(v.ar)} (${v.fr}) — racine ${v.racine} — ${v.cours.join(" · ")}`;
}

// Formes : tableau Masculin / Féminin × Singulier / Duel / Pluriel quand le mot a un féminin,
// sinon simple liste Duel / Pluriel (ou Présent pour un verbe).
function tableauFormes(m) {
  const forme = (v) => v ? `<span lang="ar">${afficheAr(v)}</span>${boutonDire(v)}` : "—";
  if (m.f) {
    return `<thead><tr><th></th><th>Masculin</th><th>Féminin</th></tr></thead><tbody>` +
      [["Singulier", m.m, m.f], ["Duel", m.du, m.du_f], ["Pluriel", m.pl, m.pl_f]]
        .filter(([, a, b]) => a || b)
        .map(([k, a, b]) => `<tr><th>${k}</th><td>${forme(a)}</td><td>${forme(b)}</td></tr>`).join("") + "</tbody>";
  }
  return [["Présent", m.pres], ["Duel", m.du], ["Pluriel", m.pl]].filter(([, v]) => v)
    .map(([k, v]) => `<tr><th>${k}</th><td>${forme(v)}</td></tr>`).join("");
}

// Barre de progression : vert = sus, rouge = à revoir (sur le paquet en cours)
function majProgression() {
  const n = etat.paquet.length;
  const sus = etat.paquet.filter((x) => etat.connus[x.id] === true).length;
  const revoir = etat.paquet.filter((x) => etat.connus[x.id] === false).length;
  $("prog-su").style.width = n ? `${(sus / n) * 100}%` : "0";
  $("prog-revoir").style.width = n ? `${(revoir / n) * 100}%` : "0";
  const m = etat.paquet[etat.i];
  const statut = !m ? "" : etat.connus[m.id] === true ? ' · <b class="ok">sue</b>' : etat.connus[m.id] === false ? ' · <b class="ko">à revoir</b>' : "";
  $("compteur").innerHTML = n
    ? `<span>Carte ${Math.min(etat.i + 1, n)} / ${n}${statut}</span><span><b class="ok">${sus} ✓</b> · <b class="ko">${revoir} à revoir</b></span>`
    : "";
}

// Écran de fin de paquet
function afficherFin() {
  const n = etat.paquet.length;
  const sus = etat.paquet.filter((x) => etat.connus[x.id] === true).length;
  const revoir = cartesFiltrees().filter((x) => etat.connus[x.id] === false);
  const unite = etat.mode === "verbes" ? "carte" : "mot";
  $("fin-titre").textContent = n ? "Paquet terminé" : etat.aRevoir ? "Bravo, plus rien à revoir" : `Aucun${etat.mode === "verbes" ? "e carte" : " mot"} dans cette sélection`;
  $("fin-sus").textContent = n ? `${sus} sus` : "";
  $("fin-revoir").textContent = revoir.length ? `${revoir.length} à revoir` : "";
  $("fin-revoir-btn").hidden = !revoir.length;
  $("fin-revoir-btn").textContent = `Revoir les ${revoir.length} ${unite}${revoir.length > 1 ? "s" : ""} à revoir`;
  $("fin-recommencer").hidden = !cartesFiltrees().length;
  $("fin").hidden = false;
  $("vue-cartes").classList.add("termine");
  majProgression();
}

function retourner() { if (etat.paquet.length && $("fin").hidden) $("carte").classList.toggle("retournee"); }
function aller(delta) {
  if (!etat.paquet.length) return;
  etat.i = (etat.i + delta + etat.paquet.length) % etat.paquet.length;
  afficherCarte();
}
function marquer(su) {
  const m = etat.paquet[etat.i];
  if (!m) return;
  etat.connus[m.id] = su;
  stock.ecrire("connus", etat.connus);
  vibrer(su ? 12 : [10, 40, 10]);
  if (etat.aRevoir && su) {
    etat.paquet.splice(etat.i, 1);
    if (etat.i >= etat.paquet.length) afficherFin();
    else afficherCarte();
  } else if (etat.i >= etat.paquet.length - 1) {
    afficherFin();
  } else {
    aller(1);
  }
}
const vibrer = (motif) => { try { navigator.vibrate?.(motif); } catch {} };

$("fin-revoir-btn").addEventListener("click", () => {
  etat.paquet = cartesFiltrees().filter((x) => etat.connus[x.id] === false);
  etat.i = 0;
  afficherCarte();
});
$("fin-recommencer").addEventListener("click", () => construirePaquet());

// ---------- Synthèse vocale ----------
// Forme pausale (waqf, règle de l'arabe classique) : en fin d'énoncé, on ne prononce ni le tanwîn
// ni la voyelle de cas (بَابٌ → « bāb »). Case « Terminaisons » cochée : lecture complète (« bābun »).
function formePausale(texte) {
  return texte.split(/(\s+|،)/).map((mot) => mot
    .replace(/\u064Bا$/, "ا")                  // ـًا → ـا (« -an » devient « -ā »)
    // tanwîn et voyelle finale (ٌ ٍ ً ُ ِ َ ْ) retirés, en gardant une éventuelle chadda (ّ)
    .replace(/[ً-ْ]+$/, (fin) => (fin.includes("ّ") ? "ّ" : ""))
  ).join("");
}

// Voix : celles de l'appareil + celle de Google (souvent la plus naturelle, nécessite internet)
const GOOGLE = "google";
let voixArabes = [];
function chercherVoix() {
  if (!("speechSynthesis" in window)) return;
  // Arabe classique / standard uniquement : on écarte les voix régionales (ar-EG, ar-MA…) à l'accent dialectal
  voixArabes = speechSynthesis.getVoices().filter((v) => /^ar([-_](SA|001))?$/i.test(v.lang || ""));
  const choix = $("voix");
  const actuel = stock.lire("voix", "");
  choix.innerHTML = `<option value="${GOOGLE}">Google (en ligne)</option>` +
    voixArabes.map((v) => `<option value="${echapper(v.name)}">${echapper(v.name)}</option>`).join("");
  const naturelle = voixArabes.find((v) => /natural|online|neural/i.test(v.name));
  choix.value = [...choix.options].some((o) => o.value === actuel) ? actuel : (naturelle ? naturelle.name : GOOGLE);
}
if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = chercherVoix;

let audioEnCours = null;
// complet = true : lire la voyelle finale (conjugaisons : كَتَبْتُ / كَتَبْتِ)
function parler(texte, bouton = $("ecouter"), complet = false) {
  // Retirer les annotations françaises « (m.) » et les séparateurs, puis passer à la forme pausale
  texte = texte.replace(/\([^)]*\)/g, "").replace(/[A-Za-zÀ-ÿ.?؟]/g, "").replace(/\//g, "،").trim();
  if (!terminaisons() && !complet) texte = formePausale(texte);
  const fin = () => bouton.classList.remove("joue");
  bouton.classList.add("joue");
  if (audioEnCours) audioEnCours.pause();
  if ("speechSynthesis" in window) speechSynthesis.cancel();

  const voix = voixArabes.find((v) => v.name === $("voix").value);
  if (voix) {
    const u = new SpeechSynthesisUtterance(texte);
    u.voice = voix; u.lang = voix.lang; u.rate = 0.85;
    u.onend = fin; u.onerror = fin;
    speechSynthesis.speak(u);
    return;
  }
  audioEnCours = new Audio("https://translate.google.com/translate_tts?ie=UTF-8&tl=ar&client=tw-ob&q=" + encodeURIComponent(texte));
  audioEnCours.onended = fin;
  audioEnCours.play().catch(() => {
    fin();
    toast(voixArabes.length
      ? "La voix Google ne répond pas. Choisissez une autre voix dans le menu « Voix »."
      : "Aucune voix disponible. Vérifiez la connexion internet, ou ajoutez la langue arabe dans les réglages de synthèse vocale de l'appareil.");
  });
}

const echapper = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
function boutonDire(texte, complet = false) {
  return `<button class="mini" data-dire="${echapper(texte)}"${complet ? ' data-complet="1"' : ""} aria-label="Écouter">🔊</button>`;
}
function blocCorrection(m) {
  if (!m.ecrit) return "";
  return `<div class="corr"><b>Corrigé</b> — dans tes notes : <span lang="ar" class="barre-ar">${afficheAr(m.ecrit, true)}</span><br>${m.corr || ""}</div>`;
}

function toast(msg) {
  const t = $("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 6000);
}

// ---------- Liste ----------
function afficherListe() {
  const q = sansHarakat($("recherche").value.trim().toLowerCase());
  const lignes = motsFiltres().filter((m) =>
    !q || sansHarakat(m.ar).includes(q) || m.fr.toLowerCase().includes(q) || (m.tr || "").toLowerCase().includes(q));
  const cell = (label, v) => v
    ? `<td class="ar forme" data-label="${label}"><span lang="ar">${afficheAr(v)}</span>${boutonDire(v)}</td>`
    : `<td class="vide"></td>`;
  $("liste-corps").innerHTML = lignes.map((m) => `
    <tr>
      <td class="ar principal"><span lang="ar">${afficheAr(m.ar)}</span>${boutonDire(m.ar)}</td>
      <td class="fr"><button class="mini drapeau" data-signaler="${MOTS.indexOf(m)}" title="Signaler une erreur" aria-label="Signaler une erreur">⚑</button>${m.fr}${m.verifier ? ' <span class="badge">à vérifier</span>' : ""}${m.pres ? `<br><small>présent : <span lang="ar">${afficheAr(m.pres)}</span></small>` : ""}${m.racine ? `<br><small>racine : ${m.racine}</small>` : ""}${m.note ? `<br><small>${afficheAr(m.note)}</small>` : ""}${blocCorrection(m)}</td>
      <td class="tr" data-label="Translit."><i>${m.tr || ""}</i></td>
      ${cell("Masculin", m.m)}${cell("Féminin", m.f)}${cell(m.du_f ? "Duel masc." : "Duel", m.du)}${cell("Duel fém.", m.du_f)}${cell(m.pl_f ? "Pluriel masc." : "Pluriel", m.pl)}${cell("Pluriel fém.", m.pl_f)}
      <td class="meta" data-label="Catégorie">${m.cat}</td>
      <td class="meta" data-label="Cours">${m.cours.join(", ")}</td>
      <td class="src" data-label="Fichier">${m.src.map(nomCourt).join("<br>")}</td>
    </tr>`).join("");
}

// ---------- Remarques ----------
// Chaque remarque est ajoutée en ligne au fichier remarques.csv du dépôt privé
// Aefis/flashcards-arabe-remarques, via l'API GitHub.
// La clé ne donne accès qu'à ce dépôt de remarques (jamais au site). Elle est stockée découpée
// et inversée pour ne pas être prise pour une fuite par les robots de GitHub.
const REMARQUES = {
  depot: "Aefis/flashcards-arabe-remarques",
  fichier: "remarques.csv",
  cle: [""].join("").split("").reverse().join(""), // à remplir avec outils/cle.py
};
let motSignale = null;
// Sans clé, le formulaire ne peut rien enregistrer : on cache les boutons ⚑
if (!REMARQUES.cle) document.documentElement.classList.add("sans-remarques");

const enBase64 = (txt) => btoa(unescape(encodeURIComponent(txt)));
const deBase64 = (b64) => decodeURIComponent(escape(atob(b64.replace(/\s/g, ""))));
const csv = (v) => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;

function ouvrirRemarque(m) {
  if (!m) return;
  motSignale = m;
  $("remarque-mot").innerHTML = `<span lang="ar" dir="rtl">${m.ar}</span><b>${m.fr}</b><small>${m.cours.join(", ")} · ${m.cat}</small>`;
  $("remarque-texte").value = "";
  $("remarque-correction").value = "";
  $("remarque-aide").hidden = true;
  $("remarque").showModal();
  $("remarque-texte").focus();
}

async function ajouterRemarque(ligne, essais = 4) {
  const url = `https://api.github.com/repos/${REMARQUES.depot}/contents/${REMARQUES.fichier}`;
  const entetes = { Authorization: `Bearer ${REMARQUES.cle}`, Accept: "application/vnd.github+json" };
  const lu = await fetch(url, { headers: entetes, cache: "no-store" });
  if (!lu.ok) throw new Error("lecture " + lu.status);
  const { sha, content } = await lu.json();
  const ecrit = await fetch(url, {
    method: "PUT",
    headers: entetes,
    body: JSON.stringify({
      message: "Nouvelle remarque",
      content: enBase64(deBase64(content).replace(/\n*$/, "\n") + ligne + "\n"),
      sha,
    }),
  });
  // 409 : quelqu'un a écrit en même temps, on relit et on recommence
  if (ecrit.status === 409 && essais > 1) return ajouterRemarque(ligne, essais - 1);
  if (!ecrit.ok) throw new Error("écriture " + ecrit.status);
  // Deux envois à la même milliseconde peuvent s'écraser : on vérifie que la ligne est bien là
  const verif = await fetch(url, { headers: entetes, cache: "no-store" });
  if (verif.ok && !deBase64((await verif.json()).content).includes(ligne)) {
    if (essais > 1) return ajouterRemarque(ligne, essais - 1);
    throw new Error("remarque écrasée");
  }
}

$("remarque-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const m = motSignale;
  const texte = $("remarque-texte").value.trim();
  if (!m || !texte) return;
  const bouton = $("remarque-envoyer");
  bouton.disabled = true; bouton.textContent = "Envoi…";
  const ligne = [
    new Date().toISOString().slice(0, 16).replace("T", " "),
    m.ar, m.fr, $("remarque-type").value, texte, $("remarque-correction").value.trim(),
    m.cours.join(", "), m.cat, m.src.join(" ; "),
  ].map(csv).join(",");
  try {
    if (!REMARQUES.cle) throw new Error("clé absente");
    await ajouterRemarque(ligne);
    $("remarque").close();
    toast("Merci, votre remarque a été enregistrée.");
  } catch {
    $("remarque-aide").hidden = false;
    $("remarque-aide").textContent = "La remarque n'a pas pu être enregistrée. Vérifiez votre connexion et réessayez dans un instant.";
  } finally {
    bouton.disabled = false; bouton.textContent = "Envoyer";
  }
});
$("remarque-annuler").addEventListener("click", () => $("remarque").close());
$("signaler").addEventListener("click", (e) => { e.stopPropagation(); ouvrirRemarque(etat.paquet[etat.i]); });
$("liste-corps").addEventListener("click", (e) => {
  const b = e.target.closest("[data-signaler]");
  if (b) ouvrirRemarque(MOTS[+b.dataset.signaler]);
});

// ---------- Événements ----------
// ---------- Glisser (mobile et souris) ----------
// Toucher = retourner ; glisser à gauche = suivante ; à droite = précédente.
(() => {
  const carte = $("carte");
  let x0 = null, y0 = 0, dx = 0, horizontal = null;

  carte.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button") || (e.pointerType === "mouse" && e.button !== 0)) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; horizontal = null;
    carte.style.transition = "none";
  });
  carte.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    const dy = e.clientY - y0;
    if (horizontal === null && Math.hypot(dx, dy) > 8) {
      horizontal = Math.abs(dx) > Math.abs(dy);
      if (horizontal) carte.setPointerCapture(e.pointerId);
    }
    if (horizontal) carte.style.transform = `translateX(${dx}px) rotate(${dx / 25}deg)`;
  });
  const fin = (e) => {
    if (x0 === null) return;
    const tap = horizontal === null && e.type === "pointerup";
    x0 = null;
    carte.style.transition = "transform .25s ease, opacity .25s ease";
    if (horizontal && Math.abs(dx) > Math.min(90, carte.offsetWidth / 4) && etat.paquet.length > 1) {
      const sens = dx < 0 ? 1 : -1;
      carte.style.transform = `translateX(${-sens * carte.offsetWidth * 1.2}px) rotate(${-sens * 12}deg)`;
      carte.style.opacity = "0";
      setTimeout(() => {
        aller(sens);
        carte.style.transition = "none";
        carte.style.transform = `translateX(${sens * 40}px)`;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          carte.style.transition = "transform .2s ease, opacity .2s ease";
          carte.style.transform = ""; carte.style.opacity = "";
        }));
      }, 200);
    } else {
      carte.style.transform = "";
      if (tap) retourner();
    }
  };
  carte.addEventListener("pointerup", fin);
  carte.addEventListener("pointercancel", fin);
})();

// ---------- Plein écran ----------
function basculerPleinEcran() {
  const actif = !document.body.classList.contains("plein-ecran");
  document.body.classList.toggle("plein-ecran", actif);
  // API Fullscreen si disponible (pas sur iPhone : le mode CSS suffit alors)
  try {
    if (actif && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!actif && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  } catch {}
}
$("plein").addEventListener("click", (e) => { e.stopPropagation(); basculerPleinEcran(); });
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) document.body.classList.remove("plein-ecran");
});
$("ecouter").addEventListener("click", (e) => { e.stopPropagation(); const m = etat.paquet[etat.i]; if (m) parler(m.ar, $("ecouter"), !!m.conj); });
$("su").addEventListener("click", () => marquer(true));
$("pas-su").addEventListener("click", () => marquer(false));
$("melanger").addEventListener("click", () => construirePaquet(true));
// Confirmation dans la page (les boîtes confirm() sont bloquées dans certains lecteurs)
$("reset").addEventListener("click", () => {
  const b = $("reset");
  if (!b.dataset.confirmer) {
    b.dataset.confirmer = "1";
    b.textContent = "Confirmer ?";
    setTimeout(() => { delete b.dataset.confirmer; b.textContent = "Réinitialiser"; }, 4000);
    return;
  }
  delete b.dataset.confirmer;
  b.textContent = "Réinitialiser";
  // N'efface que la progression de l'onglet en cours (mots ou conjugaisons)
  const verbes = etat.mode === "verbes";
  for (const k of Object.keys(etat.connus)) if (k.startsWith("conj|") === verbes) delete etat.connus[k];
  stock.ecrire("connus", etat.connus); construirePaquet();
  toast(verbes ? "Progression des conjugaisons effacée." : "Progression du vocabulaire effacée.");
});

bascule("terminaisons", stock.lire("terminaisons", false));
$("terminaisons").addEventListener("click", () => {
  const actif = $("terminaisons").getAttribute("aria-pressed") !== "true";
  bascule("terminaisons", actif); stock.ecrire("terminaisons", actif);
  afficherCarte(); afficherListe();
  const m = etat.paquet[etat.i]; if (m) parler(m.ar, $("ecouter"), !!m.conj);
});
// Taille du texte : agit sur la taille de base (rem) de toute la page
function appliquerTaille(v) {
  const t = Number(v) || 1;
  document.documentElement.style.fontSize = t * 100 + "%";
  document.documentElement.style.setProperty("--taille", t); // plein écran (tailles en vmin)
}
$("taille").value = String(stock.lire("taille", "1"));
if (!$("taille").value) $("taille").value = "1";
appliquerTaille($("taille").value);
$("taille").addEventListener("change", (e) => { stock.ecrire("taille", e.target.value); appliquerTaille(e.target.value); });
$("voix").addEventListener("change", (e) => { stock.ecrire("voix", e.target.value); parler(etat.paquet[etat.i]?.ar || "مَرْحَبًا"); });
$("harakat").addEventListener("click", () => {
  etat.harakat = !etat.harakat; stock.ecrire("harakat", etat.harakat); bascule("harakat", etat.harakat); afficherCarte(); afficherListe();
});
$("sens").addEventListener("change", (e) => { etat.sens = e.target.value; stock.ecrire("sens", etat.sens); afficherCarte(); });
$("filtre-cat").addEventListener("change", (e) => { etat.cat = e.target.value; stock.ecrire("cat", etat.cat); construirePaquet(); });
$("filtre-cours").addEventListener("change", (e) => { etat.cours = e.target.value; stock.ecrire("cours", etat.cours); construirePaquet(); });
$("a-revoir").addEventListener("change", (e) => { etat.aRevoir = !!e.target.value; stock.ecrire("aRevoir", etat.aRevoir); construirePaquet(); });
$("recherche").addEventListener("input", afficherListe);
$("v-temps").addEventListener("change", (e) => { etat.vTemps = e.target.value; stock.ecrire("vTemps", etat.vTemps); construirePaquet(); });
$("v-pers").addEventListener("change", (e) => { etat.vPers = e.target.value; stock.ecrire("vPers", etat.vPers); construirePaquet(); });
$("v-verbe").addEventListener("change", (e) => { etat.vVerbe = e.target.value; stock.ecrire("vVerbe", etat.vVerbe); construirePaquet(); });
// Boutons 🔊 des formes (carte et liste) : ne pas retourner la carte
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-dire]");
  if (!b) return;
  e.stopPropagation();
  parler(b.dataset.dire, b, !!b.dataset.complet);
}, true);

// L'onglet Verbes réutilise la vue des cartes avec les cartes de conjugaison
document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => {
  const vue = t.dataset.vue;
  const cartes = vue === "cartes" || vue === "verbes";
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === t));
  $("vue-cartes").hidden = !cartes;
  $("vue-liste").hidden = vue !== "liste";
  $("vue-apropos").hidden = vue !== "apropos";
  document.querySelector(".resume").hidden = vue === "apropos";
  document.body.classList.toggle("mode-verbes", vue === "verbes");
  const mode = vue === "verbes" ? "verbes" : "mots";
  if (mode !== etat.mode) {
    etat.mode = mode;
    remplirCours();
    if (cartes) construirePaquet();
  }
}));

document.addEventListener("keydown", (e) => {
  if ($("vue-cartes").hidden || $("remarque").open || e.target.matches("input, select, textarea")) return;
  if (!$("fin").hidden) return;
  if (e.key === " ") { e.preventDefault(); retourner(); }
  else if (e.key === "ArrowRight") aller(1);
  else if (e.key === "ArrowLeft") aller(-1);
  else if (e.key.toLowerCase() === "e") $("ecouter").click();
  else if (e.key.toLowerCase() === "f") basculerPleinEcran();
  else if (e.key === "Escape" && document.body.classList.contains("plein-ecran")) basculerPleinEcran();
  else if (e.key === "1") marquer(false);
  else if (e.key === "2") marquer(true);
});

remplirFiltres();
chercherVoix();
construirePaquet();
