
"use strict";

const CACHE_NAME = "gidydarts-v5";

const FICHIERS = [
    "./",
    "./index.html",
    "./style.css",
    "./script.js",
    "./selection.html",
    "./selection.css",
    "./selection.js",
    "./blackjack.html",
    "./blackjack.css",
    "./blackjack.js",
    "./tontons.html",
    "./tontons.js",
    "./daronnes.html",
    "./daronnes.js",
    "./papa.html",
    "./papa.js",
    "./viewport-jeu.js",
    "./manifest.json",
    "./images/exit_game.png",
    "./images/icon-192.png",
    "./images/icon-512.png",
    "./images/apple-touch-icon.png"
];

// Installation et mise en cache des fichiers

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(FICHIERS.map(
                fichier => new Request(fichier, {
                    cache: "reload"
                })
            )))
            .then(() => self.skipWaiting())
    );
});

// Suppression des anciennes versions du cache

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(cles => Promise.all(
                cles
                    .filter(cle =>
                        cle.startsWith("gidydarts-") &&
                        cle !== CACHE_NAME
                    )
                    .map(cle => caches.delete(cle))
            ))
            .then(() => self.clients.claim())
    );
});

// Chargement des fichiers avec ou sans Internet

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") {
        return;
    }

    if (new URL(event.request.url).origin !== self.location.origin) {
        return;
    }

    event.respondWith(
        caches.open(CACHE_NAME).then(async cache => {
            const fichier = await cache.match(
                event.request,
                {
                    ignoreSearch: event.request.mode === "navigate"
                }
            );

            if (fichier) {
                return fichier;
            }

            return fetch(event.request);
        })
    );
});
