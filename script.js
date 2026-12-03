// Ouverture de la sélection des joueurs selon le jeu choisi.
const jeux = {
    "btn-blackjack": "blackjack",
    "btn-tontons": "tontons",
    "btn-daronnes": "daronnes",
    "btn-papa": "papa"
};

for (const [id, jeu] of Object.entries(jeux)) {
    document.getElementById(id).addEventListener("click", function () {
        ouvrirJeu(jeu);
    });
}

function ouvrirJeu(jeu) {
    window.location.href = "selection.html?jeu=" + encodeURIComponent(jeu);
}
