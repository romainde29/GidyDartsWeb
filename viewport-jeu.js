"use strict";
(() => {
    function actualiserHauteur() {
        const viewport = window.visualViewport;
        if (viewport && Math.abs(viewport.scale - 1) > 0.01) return;
        const hauteur = Math.floor(Math.min(window.innerHeight,
            document.documentElement.clientHeight || window.innerHeight,
            viewport ? viewport.height : window.innerHeight));
        if (hauteur > 0) document.documentElement.style.setProperty("--hauteur-visible", hauteur + "px");
    }
    window.addEventListener("resize", actualiserHauteur);
    window.addEventListener("pageshow", actualiserHauteur);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", actualiserHauteur);
    actualiserHauteur();
})();
