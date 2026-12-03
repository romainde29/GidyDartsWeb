"use strict";

const $ = id => document.getElementById(id);
const INPUT = "gidydarts.papa.input";
const STATE = "gidydarts.papa.state";
const selection = "selection.html?jeu=papa";
const clone = value => JSON.parse(JSON.stringify(value));
function lire(key) {
    try { return JSON.parse(sessionStorage.getItem(key)); }
    catch (_) { return null; }
}
const partie = lire(INPUT) || lire("GidyDarts.partie");
const sauvegarde = lire(STATE);
let state = sauvegarde?.courant || {
    joueurs: (partie?.players || []).filter(n => typeof n === "string" && n.trim()).map(nom => ({nom, elimine:false, dernierScore:null})),
    index:-1, reference:null, manche:1, flechettes:[], multiplicateur:1, terminee:false, jouesPremierTour:[], ordrePassage:[]
};
let historique = sauvegarde?.historique || [];
if (state.jouesPremierTour.length !== state.joueurs.length) {
    state.jouesPremierTour = state.joueurs.map(() => false);
}
// Les anciennes sauvegardes ne contiennent pas l'ordre réel du premier tour.
if (!Array.isArray(state.ordrePassage)) {
    sessionStorage.removeItem(STATE);
    state = {
        joueurs: state.joueurs.map(j => ({nom:j.nom, elimine:false, dernierScore:null})),
        index:-1, reference:null, manche:1, flechettes:[], multiplicateur:1,
        terminee:false, jouesPremierTour:state.joueurs.map(() => false), ordrePassage:[]
    };
    historique = [];
}
const score = () => state.flechettes.reduce((a,b) => a+b, 0);
const selectionne = () => state.index >= 0 && state.index < state.joueurs.length;
function sauvegarder() {
    try { sessionStorage.setItem(STATE, JSON.stringify({courant:state, historique})); }
    catch (e) { console.warn("Sauvegarde impossible", e); }
}
function memoriser() { historique.push(clone(state)); }
function annulerAction() {
    if (!historique.length) return;
    state = historique.pop();
    rafraichir();
}
function ajouterFlechette(valeur) {
    if (state.terminee || !selectionne() || state.flechettes.length >= 3 || (valeur === 25 && state.multiplicateur === 3)) return;
    memoriser();
    state.flechettes.push(valeur * state.multiplicateur);
    state.multiplicateur = 1;
    if (state.flechettes.length === 3) validerPassage(false);
    else rafraichir();
}
function validerPassage(memoriserValidation = true) {
    if (state.terminee || !selectionne()) return;
    if (memoriserValidation) memoriser();
    const total = score();
    const joueur = state.joueurs[state.index];
    joueur.dernierScore = total;
    joueur.elimine = state.reference !== null && total < state.reference;
    state.reference = total;
    state.flechettes = [];
    state.multiplicateur = 1;
    if (state.manche === 1) {
        state.jouesPremierTour[state.index] = true;
        state.ordrePassage.push(state.index);
        if (state.jouesPremierTour.every(Boolean)) {
            if (state.joueurs.filter(j => !j.elimine).length === 1) {
                terminer(); return;
            }
            state.manche = 2;
            state.index = state.ordrePassage.find(i => !state.joueurs[i].elimine);
        } else state.index = -1;
    } else {
        if (state.joueurs.filter(j => !j.elimine).length === 1) {
            terminer(); return;
        }
        let position = state.ordrePassage.indexOf(state.index);
        do {
            position++;
            if (position === state.ordrePassage.length) {
                position = 0;
                state.manche++;
            }
            state.index = state.ordrePassage[position];
        } while (state.joueurs[state.index].elimine);
    }
    rafraichir();
}
function terminer() {
    state.terminee = true;
    rafraichir();
    afficherVainqueur();
}
function peutChoisir(i) {
    return state.manche === 1 && !state.terminee && !state.jouesPremierTour[i] && !state.joueurs[i].elimine && state.flechettes.length === 0;
}
function choisir(i) {
    if (!peutChoisir(i)) return;
    state.index = i;
    state.multiplicateur = 1;
    rafraichir();
}
function creerGrille() {
    const grille = $("gridScores");
    grille.replaceChildren();
    [...Array.from({length:20}, (_,i) => i+1),25,0].forEach(valeur => {
        const bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = "boutonScore";
        bouton.dataset.value = valeur;
        bouton.textContent = valeur;
        bouton.style.background = "#353535";
        bouton.style.color = "#FFFFFF";
        bouton.style.border = "none";
        bouton.style.borderRadius = "10px";
        bouton.style.padding = "0";
        bouton.style.minHeight = "0";
        bouton.addEventListener("click", () => ajouterFlechette(valeur));
        grille.append(bouton);
    });
    ajusterGrille();
}
function ajusterGrille() {
    const paysage = matchMedia("(orientation: landscape)").matches;
    const grille = $("gridScores");
    grille.style.display = "grid";
    grille.style.gridTemplateColumns = "repeat(5, minmax(0, 1fr))";
    grille.style.gridTemplateRows = paysage ? "repeat(5, minmax(0, 1fr))" : "repeat(5, 48px)";
    grille.style.gap = paysage ? "2px" : "4px";
    grille.style.padding = paysage ? "1px" : "2px";
    for (const bouton of grille.children) {
        bouton.style.fontSize = paysage ? "11px" : "16px";
        bouton.style.height = paysage ? "100%" : "48px";
    }
}
function rafraichir() {
    $("txtTour").textContent = `Tour ${state.manche}`;
    $("txtReference").textContent = state.reference === null ? "PREMIÈRE RÉFÉRENCE À FIXER" : `À ATTEINDRE : ${state.reference} POINTS`;
    $("txtJoueurActuel").textContent = state.terminee ? "PARTIE TERMINÉE" : !selectionne() ? "SÉLECTIONNEZ UN JOUEUR" : `AU TOUR DE ${state.joueurs[state.index].nom.toUpperCase()}`;
    $("txtScoreActuel").textContent = `${score()} pts`;
    $("txtFlechettes").textContent = state.index === -1 ? "Touchez le nom d’un joueur" : `${3-state.flechettes.length} fléchette(s) restante(s)`;
    const actif = !state.terminee && selectionne();
    ["btnSimple","btnDouble","btnTriple"].forEach((id,i) => {
        const bouton = $(id);
        bouton.classList.toggle("actif", state.multiplicateur === i+1);
        bouton.style.backgroundColor = state.multiplicateur === i+1 ? "#B51F16" : "#353535";
        bouton.disabled = !actif;
    });
    $("btnAnnuler").disabled = !historique.length;
    $("btnValider").disabled = !actif;
    for (const bouton of $("gridScores").children) {
        bouton.disabled = !actif || state.flechettes.length >= 3 || (Number(bouton.dataset.value) === 25 && state.multiplicateur === 3);
    }
    const liste = $("layoutScoresJoueurs");
    liste.replaceChildren();
    state.joueurs.forEach((joueur,i) => {
        const ligne = document.createElement("button");
        ligne.type = "button";
        ligne.className = "lignePapa";
        if (joueur.elimine) ligne.classList.add("elimine");
        else if (i === state.index && !state.terminee) ligne.classList.add("actuel");
        ligne.disabled = !peutChoisir(i);
        ligne.addEventListener("click", () => choisir(i));
        const nom = document.createElement("span");
        nom.className = "nomPapa";
        nom.textContent = (i === state.index && !state.terminee ? "➤  " : "") + joueur.nom;
        const resultat = document.createElement("span");
        resultat.className = "scorePapa";
        resultat.textContent = joueur.elimine ? "ÉLIMINÉ" : state.manche === 1 && !state.jouesPremierTour[i] ? "À JOUER" : joueur.dernierScore === null ? "—" : `${joueur.dernierScore} pts`;
        ligne.append(nom,resultat);
        liste.append(ligne);
    });
    sauvegarder();
}
function afficherVainqueur() {
    const gagnant = state.joueurs.find(j => !j.elimine)?.nom || "Aucun vainqueur";
    $("messageVainqueur").textContent = `${gagnant} remporte Fait mieux que papa !`;
    if (!$("dialogVainqueur").open) $("dialogVainqueur").showModal();
}
function quitter(destination) {
    try { sessionStorage.removeItem(STATE); sessionStorage.removeItem(INPUT); }
    catch (_) {}
    location.href = destination;
}
function initialiser() {
    if (state.joueurs.length < 2) { location.replace(selection); return; }
    ["btnSimple","btnDouble","btnTriple"].forEach((id,i) => {
        $(id).addEventListener("click", () => {
            state.multiplicateur = i+1;
            rafraichir();
        });
    });
    $("btnAnnuler").addEventListener("click", annulerAction);
    $("btnValider").addEventListener("click", () => validerPassage());
    $("btnRetourJeu").addEventListener("click", () => $("dialogQuitter").showModal());
    $("btnRester").addEventListener("click", () => $("dialogQuitter").close());
    $("btnQuitter").addEventListener("click", () => quitter(selection));
    $("btnRejouer").addEventListener("click", () => quitter(selection));
    $("btnAccueil").addEventListener("click", () => quitter("index.html"));
    $("dialogVainqueur").addEventListener("cancel", e => e.preventDefault());
    window.addEventListener("resize", ajusterGrille);
    creerGrille();
    rafraichir();
    if (state.terminee) afficherVainqueur();
}
initialiser();
