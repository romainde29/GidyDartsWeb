"use strict";

const $ = id => document.getElementById(id);
const modes = {
    BLACKJACK: "BLACKJACK",
    TONTONS: "TROIS_TONTONS",
    TROIS_TONTONS: "TROIS_TONTONS",
    DARONNES: "TROIS_DARONNES",
    TROIS_DARONNES: "TROIS_DARONNES",
    PAPA: "FAIT_MIEUX_QUE_PAPA",
    FAIT_MIEUX_QUE_PAPA: "FAIT_MIEUX_QUE_PAPA"
};
const titres = {
    BLACKJACK: "BLACKJACK",
    TROIS_TONTONS: "LES 3 TONTONS",
    TROIS_DARONNES: "LES 3 DARONNES",
    FAIT_MIEUX_QUE_PAPA: "FAIT MIEUX QUE PAPA"
};
const parametres = new URLSearchParams(location.search);
const modeJeu = modes[(parametres.get("jeu") || parametres.get("GAME_MODE") || "BLACKJACK").toUpperCase()] || "BLACKJACK";
const prefixe = "GidyDarts.";
const cleNom = nom => nom.trim().toLowerCase();
let nomsJoueurs = [];
let profils = [];
let champsNoms = [];
let nombreEliminations = 1;
let suggestion = null;
let champActif = null;
let profilASupprimer = null;
let minuterieToast;

function lire(cle, defaut) {
    try { return JSON.parse(localStorage.getItem(prefixe + cle)) ?? defaut; }
    catch (_) { return defaut; }
}
function ecrire(cle, valeur) {
    try { localStorage.setItem(prefixe + cle, JSON.stringify(valeur)); }
    catch (_) { toast("Impossible de sauvegarder les données sur cet appareil"); }
}
function charger() {
    const nombre = lire("nombreJoueurs", 2);
    const total = Number.isSafeInteger(nombre) ? Math.max(2, nombre) : 2;
    const eliminations = lire("nombreEliminations", 1);
    nombreEliminations = Math.max(1, Math.min(total - 1, Number.isSafeInteger(eliminations) ? eliminations : 1));
    nomsJoueurs = Array.from({length: total}, (_, i) => {
        const nom = lire("joueur_" + i, "");
        return typeof nom === "string" && nom !== `Joueur ${i + 1}` ? nom : "";
    });
    const donnees = lire("profilsEnregistres", []);
    if (Array.isArray(donnees)) {
        for (const valeur of donnees) {
            if (typeof valeur !== "string") continue;
            const nom = valeur.trim();
            if (nom && !profils.some(p => cleNom(p) === cleNom(nom))) profils.push(nom);
        }
    }
}
function sauvegarderJoueurs() {
    ecrire("nombreJoueurs", nomsJoueurs.length);
    ecrire("nombreEliminations", nombreEliminations);
    nomsJoueurs.forEach((nom, i) => ecrire("joueur_" + i, nom));
}
function sauvegarderProfils() {
    ecrire("profilsEnregistres", profils);
}
function toast(message) {
    clearTimeout(minuterieToast);
    const dialogue = $("dialogSuppression").open ? $("dialogSuppression") : $("dialogProfils").open ? $("dialogProfils") : document.body;
    dialogue.append($("messageToast"));
    $("messageToast").textContent = message;
    $("messageToast").hidden = false;
    minuterieToast = setTimeout(() => { $("messageToast").hidden = true; }, 3500);
}
function actualiserCompteurs() {
    $("txtNombreJoueurs").textContent = nomsJoueurs.length;
    $("txtNombreEliminations").textContent = nombreEliminations;
}
function actualiserDoublons() {
    const comptes = new Map();
    nomsJoueurs.forEach(nom => {
        const cle = cleNom(nom);
        if (cle) comptes.set(cle, (comptes.get(cle) || 0) + 1);
    });
    champsNoms.forEach((champ, i) => {
        champ.classList.toggle("doublon", (comptes.get(cleNom(nomsJoueurs[i])) || 0) > 1);
    });
}
function fermerSuggestions() {
    if (suggestion) suggestion.remove();
    suggestion = null;
    champActif = null;
}
function positionnerSuggestions() {
    if (!suggestion || !champActif) return;
    const rect = champActif.getBoundingClientRect();
    const zone = $("zoneListeJoueurs").getBoundingClientRect();
    if (rect.bottom <= zone.top || rect.top >= zone.bottom) {
        fermerSuggestions();
        return;
    }
    const bas = window.visualViewport ? window.visualViewport.offsetTop + window.visualViewport.height : innerHeight;
    const haut = window.visualViewport ? window.visualViewport.offsetTop : 0;
    const dessous = Math.max(0, bas - rect.bottom);
    const dessus = Math.max(0, rect.top - haut);
    const ouvrirHaut = dessous < 96 && dessus > dessous;
    const hauteur = Math.min(192, ouvrirHaut ? dessus : dessous);
    suggestion.style.left = rect.left + "px";
    suggestion.style.width = rect.width + "px";
    suggestion.style.maxHeight = hauteur + "px";
    suggestion.style.top = (ouvrirHaut ? rect.top - Math.min(hauteur, suggestion.scrollHeight) : rect.bottom) + "px";
}
function afficherSuggestions(champ, index, filtrer) {
    fermerSuggestions();
    const recherche = cleNom(champ.value);
    const choix = profils.filter(nom => !filtrer || !recherche || cleNom(nom).split(/\s+/).some(mot => mot.startsWith(recherche)) || cleNom(nom).startsWith(recherche));
    if (!choix.length) return;
    champActif = champ;
    suggestion = document.createElement("div");
    suggestion.className = "suggestionsProfils";
    choix.forEach(nom => {
        const bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = "suggestionProfil";
        bouton.textContent = nom;
        bouton.addEventListener("pointerdown", e => e.preventDefault());
        bouton.addEventListener("click", () => {
            champ.value = nom;
            nomsJoueurs[index] = nom;
            sauvegarderJoueurs();
            actualiserDoublons();
            champ.setSelectionRange(nom.length, nom.length);
            fermerSuggestions();
        });
        suggestion.append(bouton);
    });
    document.body.append(suggestion);
    positionnerSuggestions();
}
function afficherChampsJoueurs() {
    fermerSuggestions();
    $("layoutListeJoueurs").replaceChildren();
    champsNoms = [];
    nomsJoueurs.forEach((nom, index) => {
        const ligne = document.createElement("div");
        ligne.className = "ligneJoueur";
        const numero = document.createElement("span");
        numero.className = "numeroJoueur";
        numero.textContent = `${index + 1}.`;
        const conteneur = document.createElement("div");
        conteneur.className = "champJoueur";
        const champ = document.createElement("input");
        champ.type = "text";
        champ.className = "nomJoueur";
        champ.placeholder = `Joueur ${index + 1}`;
        champ.setAttribute("aria-label", champ.placeholder);
        champ.autocomplete = "off";
        champ.autocapitalize = "sentences";
        champ.value = nom;
        champ.addEventListener("focus", () => afficherSuggestions(champ, index, false));
        champ.addEventListener("click", () => afficherSuggestions(champ, index, false));
        champ.addEventListener("blur", fermerSuggestions);
        champ.addEventListener("input", () => {
            nomsJoueurs[index] = champ.value;
            sauvegarderJoueurs();
            actualiserDoublons();
            afficherSuggestions(champ, index, true);
        });
        champ.addEventListener("keydown", e => {
            if (e.key === "Escape" || e.key === "Enter") fermerSuggestions();
        });
        champsNoms.push(champ);
        conteneur.append(champ);
        ligne.append(numero, conteneur);
        $("layoutListeJoueurs").append(ligne);
    });
    actualiserDoublons();
}
function actualiserAffichage() {
    actualiserCompteurs();
    afficherChampsJoueurs();
}
function rafraichirProfils() {
    const liste = $("listeProfils");
    liste.replaceChildren();
    if (!profils.length) {
        const vide = document.createElement("div");
        vide.className = "aucunProfil";
        vide.textContent = "Aucun profil enregistré";
        liste.append(vide);
        return;
    }
    [...profils].sort((a, b) => cleNom(a).localeCompare(cleNom(b))).forEach(nom => {
        const ligne = document.createElement("div");
        ligne.className = "ligneProfil";
        const texte = document.createElement("span");
        texte.className = "nomProfil";
        texte.textContent = nom;
        const bouton = document.createElement("button");
        bouton.className = "btnSupprimerProfil";
        bouton.textContent = "SUPPRIMER";
        bouton.addEventListener("click", () => {
            profilASupprimer = nom;
            $("messageSuppression").textContent = `Supprimer le profil ${nom} ?`;
            $("dialogSuppression").showModal();
        });
        ligne.append(texte, bouton);
        liste.append(ligne);
    });
}
function ajouterProfil() {
    const nom = $("nouveauProfil").value.trim();
    if (!nom) { toast("Saisis un nom"); return; }
    if (profils.some(p => cleNom(p) === cleNom(nom))) {
        toast("Ce profil existe déjà");
        return;
    }
    profils.push(nom);
    sauvegarderProfils();
    $("nouveauProfil").value = "";
    rafraichirProfils();
    afficherChampsJoueurs();
}
function commencerPartie() {
    const players = nomsJoueurs.map(nom => nom.trim());
    if (players.some(nom => !nom)) {
        toast("Veuillez renseigner le nom de tous les joueurs");
        return;
    }
    if (new Set(players.map(cleNom)).size !== players.length) {
        actualiserDoublons();
        toast("Les noms des joueurs doivent être différents");
        return;
    }
    sauvegarderJoueurs();
    const partie = { modeJeu, players };
    if (modeJeu !== "FAIT_MIEUX_QUE_PAPA") partie.eliminations = nombreEliminations;
    try {
        sessionStorage.setItem("GidyDarts.partie", JSON.stringify(partie));
        if (modeJeu === "BLACKJACK") {
            sessionStorage.setItem("gidydarts.blackjack.input", JSON.stringify(partie));
            sessionStorage.removeItem("gidydarts.blackjack.state");
        } else if (modeJeu === "TROIS_TONTONS") {
            sessionStorage.setItem("gidydarts.tontons.input", JSON.stringify(partie));
            sessionStorage.removeItem("gidydarts.tontons.state");
        } else if (modeJeu === "TROIS_DARONNES") {
            sessionStorage.setItem("gidydarts.daronnes.input", JSON.stringify(partie));
            sessionStorage.removeItem("gidydarts.daronnes.state");
        } else if (modeJeu === "FAIT_MIEUX_QUE_PAPA") {
            sessionStorage.setItem("gidydarts.papa.input", JSON.stringify(partie));
            sessionStorage.removeItem("gidydarts.papa.state");
        }
    } catch (_) {
        toast("Impossible de préparer la partie");
        return;
    }
    if (modeJeu === "BLACKJACK") {
        location.href = "blackjack.html";
        return;
    }
    if (modeJeu === "TROIS_TONTONS") {
        location.href = "tontons.html";
        return;
    }
    if (modeJeu === "TROIS_DARONNES") {
        location.href = "daronnes.html";
        return;
    }
    if (modeJeu === "FAIT_MIEUX_QUE_PAPA") {
        location.href = "papa.html";
        return;
    }
    // Les autres écrans de jeu seront reliés lors de leur portage.
    toast("La page de ce jeu n'est pas encore programmée");
}
$("btnRetour").addEventListener("click", () => {
    sauvegarderJoueurs();
    location.href = "index.html";
});
$("btnMoinsJoueur").addEventListener("click", () => {
    if (nomsJoueurs.length <= 2) return;
    nomsJoueurs.pop();
    nombreEliminations = Math.min(nombreEliminations, nomsJoueurs.length - 1);
    actualiserAffichage();
    sauvegarderJoueurs();
});
$("btnPlusJoueur").addEventListener("click", () => {
    nomsJoueurs.push("");
    actualiserAffichage();
    sauvegarderJoueurs();
});
$("btnMoinsElimination").addEventListener("click", () => {
    if (nombreEliminations <= 1) return;
    nombreEliminations--;
    actualiserCompteurs();
    sauvegarderJoueurs();
});
$("btnPlusElimination").addEventListener("click", () => {
    if (nombreEliminations >= nomsJoueurs.length - 1) return;
    nombreEliminations++;
    actualiserCompteurs();
    sauvegarderJoueurs();
});
$("btnCommencer").addEventListener("click", commencerPartie);
$("btnProfils").addEventListener("click", () => {
    fermerSuggestions();
    $("nouveauProfil").value = "";
    rafraichirProfils();
    $("dialogProfils").showModal();
});
$("btnEnregistrerProfil").addEventListener("click", ajouterProfil);
$("btnFermerProfils").addEventListener("click", () => $("dialogProfils").close());
$("btnAnnulerSuppression").addEventListener("click", () => $("dialogSuppression").close());
$("btnConfirmerSuppression").addEventListener("click", () => {
    profils = profils.filter(nom => nom !== profilASupprimer);
    sauvegarderProfils();
    $("dialogSuppression").close();
    rafraichirProfils();
    afficherChampsJoueurs();
});
$("dialogSuppression").addEventListener("close", () => { profilASupprimer = null; });
document.addEventListener("pointerdown", e => {
    if (suggestion && !suggestion.contains(e.target) && e.target !== champActif) fermerSuggestions();
});
window.addEventListener("resize", positionnerSuggestions);
window.addEventListener("scroll", positionnerSuggestions, true);
if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", positionnerSuggestions);
    window.visualViewport.addEventListener("scroll", positionnerSuggestions);
}
window.addEventListener("pagehide", sauvegarderJoueurs);
$("txtTitreJeu").textContent = titres[modeJeu];
$("layoutEliminations").hidden = modeJeu === "FAIT_MIEUX_QUE_PAPA";
charger();
actualiserAffichage();

// Adapter la page à la hauteur réellement visible.
function actualiserHauteurVisible() {
    const viewport = window.visualViewport;
    if (viewport && Math.abs(viewport.scale - 1) > 0.01) return;
    const hauteur = Math.floor(Math.min(
        window.innerHeight,
        document.documentElement.clientHeight || window.innerHeight,
        viewport ? viewport.height : window.innerHeight
    ));
    if (hauteur > 0) {
        document.documentElement.style.setProperty("--hauteur-visible", hauteur + "px");
    }
    positionnerSuggestions();
}
window.addEventListener("resize", actualiserHauteurVisible);
window.addEventListener("pageshow", actualiserHauteurVisible);
if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", actualiserHauteurVisible);
}
actualiserHauteurVisible();
