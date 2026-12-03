'use strict';

const $ = id => document.getElementById(id);
const STORAGE = 'gidydarts.blackjack.state';
const INPUT = 'gidydarts.blackjack.input';
const clone = value => JSON.parse(JSON.stringify(value));
const indices = () => state.players.map((_, i) => i);
const worst = (a, b) => Number(b > 21) - Number(a > 21) || (a > 21 ? 0 : a) - (b > 21 ? 0 : b);
let state;
let history = [];

function read(key) {
    try { return JSON.parse(sessionStorage.getItem(key)); }
    catch (_) { return null; }
}
function persist() {
    sessionStorage.setItem(STORAGE, JSON.stringify({ state, history }));
}
function initialize() {
    const saved = read(STORAGE);
    if (saved && saved.state && saved.state.players.length >= 2) {
        state = saved.state;
        history = saved.history || [];
        return;
    }
    const input = read(INPUT);
    const names = input && Array.isArray(input.players) ? input.players : ['Joueur 1', 'Joueur 2'];
    const players = names.map((name, originalOrder) => ({ name: String(name), originalOrder, score: 0, darts: 0, played: false, skipNext: false, protectedRound: false }));
    if (players.length < 2) { location.replace('selection.html?jeu=blackjack'); return; }
    state = { players, current: -1, round: 1, multiplier: 1,
        eliminations: Math.min(players.length - 1, Math.max(1, Math.trunc(Number(input?.eliminations) || 1))),
        phase: 0, candidates: [], needed: 0, tieScores: {}, tieRound: 1,
        resolved: [], pendingDialog: '', pendingEliminated: [], roundEliminationScores: {} };
}
function save() { history.push(clone(state)); }
function undo() {
    if (!history.length || state.pendingDialog) return;
    state = history.pop();
    state.multiplier = 1;
    refresh();
}
function selectPlayer(i) {
    if (state.pendingDialog || !state.players[i] || state.players[i].played || (state.phase === 1 && !state.candidates.includes(i))) return;
    state.current = i;
    state.multiplier = 1;
    refresh();
}
function throwDart(value) {
    const p = state.players[state.current];
    if (state.pendingDialog || !p || p.played || p.darts >= (state.phase === 0 ? 3 : 1) || (state.phase === 0 && p.score >= 21) || (value === 25 && state.multiplier === 3)) return;
    save();
    if (state.phase === 0 && p.score === 0 && value === 7 && state.multiplier === 3) p.skipNext = true;
    p.score += value * state.multiplier;
    p.darts++;
    state.multiplier = 1;
    if (state.phase === 0 && (p.score >= 21 || p.darts === 3)) {
        p.played = true;
        advanceNormal();
    } else if (state.phase === 1) {
        state.tieScores[state.current] = p.score;
        p.played = true;
        advanceTie();
    }
    refresh();
}
function validateTurn() {
    const p = state.players[state.current];
    if (!p || p.played || state.pendingDialog) return;
    save();
    p.played = true;
    if (state.phase === 0) advanceNormal();
    else { state.tieScores[state.current] = p.score; advanceTie(); }
    refresh();
}
function advanceNormal() {
    state.current = -1;
    if (state.players.every(p => p.played)) evaluateEliminations();
}
function evaluateEliminations() {
    state.roundEliminationScores = Object.fromEntries(indices().map(i => [i, state.players[i].score]));
    state.resolved = [];
    const eligible = indices().filter(i => !state.players[i].protectedRound);
    const count = Math.min(state.eliminations, state.players.length - 1, eligible.length);
    if (!count) { finishRound([]); return; }
    const busted = eligible.filter(i => state.players[i].score > 21);
    if (busted.length > count) { startTie(busted, count); return; }
    const remaining = count - busted.length;
    const safe = eligible.filter(i => state.players[i].score <= 21).sort((a,b) => state.players[a].score - state.players[b].score);
    if (!remaining) { finishRound(busted); return; }
    const cutoff = state.players[safe[remaining - 1]].score;
    const definitely = safe.filter(i => state.players[i].score < cutoff);
    const equal = safe.filter(i => state.players[i].score === cutoff);
    if (equal.length > remaining - definitely.length) {
        state.resolved = [...busted, ...definitely];
        startTie(equal, remaining - definitely.length);
    } else finishRound([...busted, ...safe.slice(0, remaining)]);
}
function startTie(candidates, needed) {
    state.phase = 1;
    state.needed = needed;
    state.candidates = [...candidates].sort((a,b) => a-b);
    state.tieScores = {};
    state.tieRound = 1;
    state.players.forEach(p => { p.score = 0; p.darts = 0; p.played = false; });
    state.current = -1;
    state.pendingDialog = 'tieStart';
}
function advanceTie() {
    state.current = -1;
    if (state.candidates.some(i => !state.players[i].played)) return;
    const score = i => state.tieScores[i] ?? 0;
    const sorted = [...state.candidates].sort((a,b) => worst(score(a), score(b)));
    const boundary = score(sorted[state.needed - 1]);
    state.candidates.forEach(i => { state.roundEliminationScores[i] = score(i); });
    const definitely = sorted.filter(i => boundary <= 21 && (score(i) > 21 || score(i) < boundary));
    const tied = sorted.filter(i => boundary > 21 ? score(i) > 21 : score(i) === boundary);
    const remaining = state.needed - definitely.length;
    if (tied.length > remaining) {
        state.resolved = [...new Set([...state.resolved, ...definitely])];
        state.candidates = tied.sort((a,b) => a-b);
        state.needed = remaining;
        state.tieScores = {};
        state.tieRound++;
        state.candidates.forEach(i => Object.assign(state.players[i], {score:0, darts:0, played:false}));
        state.pendingDialog = 'tieAgain';
    } else {
        const eliminated = [...new Set([...state.resolved, ...definitely, ...tied.slice(0, remaining)])];
        state.resolved = [];
        finishRound(eliminated);
    }
}
function finishRound(eliminated) {
    state.pendingEliminated = [...new Set(eliminated)];
    state.pendingDialog = state.players.length - state.pendingEliminated.length === 1 ? 'finalResult' : 'roundEnd';
}
function nextRound() {
    $('dialogFinTour').close();
    state.players = state.players.filter((_, i) => !state.pendingEliminated.includes(i));
    history = [];
    state.resolved = [];
    state.pendingEliminated = [];
    state.roundEliminationScores = {};
    state.pendingDialog = '';
    state.round++;
    state.phase = 0;
    state.current = -1;
    state.multiplier = 1;
    const last = state.players.length <= state.eliminations + 1;
    state.players.forEach(p => {
        p.protectedRound = p.skipNext && !last;
        p.skipNext = false;
        p.score = 0; p.darts = 0; p.played = p.protectedRound;
    });
    if (state.players.every(p => p.played)) evaluateEliminations();
    refresh();
}
function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
}
function refresh() {
    const p = state.players[state.current];
    const max = state.phase === 0 ? 3 : 1;
    const locked = Boolean(state.pendingDialog);
    const visible = state.phase === 0 ? indices() : state.candidates;
    const eligible = visible.filter(i => state.players[i].played && (state.phase !== 0 || !state.players[i].protectedRound));
    const places = state.phase === 0 ? Math.min(state.eliminations, state.players.length - 1) : state.needed;
    const scores = eligible.map(i => state.players[i].score).sort(worst);
    const limit = scores[Math.min(places - 1, scores.length - 1)];
    const risks = places > 0 ? [...new Set(scores.filter((s,i) => i < places || (limit > 21 ? s > 21 : s === limit)).map(s => s > 21 ? 'OUT' : String(s)))] : [];
    $('layoutScoresElimines').replaceChildren(...(risks.length ? risks.map(s => element('span', 'scoreRisque' + (s === 'OUT' ? ' out' : ''), s)) : [element('span','attenteScores','En attente des premiers passages')]));
    $('txtTour').textContent = state.phase === 0 ? `Tour ${state.round}` : 'Départage';
    $('txtJoueurActuel').textContent = p ? `AU TOUR DE ${p.name.toUpperCase()}` : 'SÉLECTIONNEZ UN JOUEUR';
    $('txtScoreActuel').textContent = p ? `${p.score} / 21` : '— / 21';
    $('txtFlechettes').textContent = p ? (p.protectedRound ? 'PROTÉGÉ — passage sauté' : `${max - p.darts} fléchette(s) restante(s)`) : (state.phase === 0 ? "Touchez le nom d'un joueur" : 'Choisissez un joueur à départager');
    ['btnSimple','btnDouble','btnTriple'].forEach((id,i) => {
        $(id).classList.toggle('actif', state.multiplier === i+1);
        $(id).disabled = !p || locked;
    });
    $('btnAnnuler').disabled = !history.length || locked;
    $('btnValider').disabled = !p || p.played || locked;
    const list = $('layoutScoresJoueurs');
    list.replaceChildren(...visible.map(i => {
        const player = state.players[i];
        const active = i === state.current;
        const row = element('button', 'ligneJoueur' + (active ? ' actif' : player.played ? ' joue' : '') + (player.protectedRound ? ' protege' : ''), '');
        row.disabled = player.played || locked;
        row.append(element('span','nomJoueur',(active ? '➤  ' : '') + player.name + (player.protectedRound ? '  🛡' : '')), element('span','scoreJoueur',player.protectedRound ? 'PROTÉGÉ' : `${player.score} pts${player.played ? '  ✓' : ''}`));
        row.addEventListener('click', () => selectPlayer(i));
        return row;
    }));
    for (const b of $('gridScores').children) {
        b.disabled = !p || p.played || p.darts >= max || (state.phase === 0 && p.score >= 21) || (Number(b.dataset.value) === 25 && state.multiplier === 3) || locked;
    }
    persist();
    showPendingDialog();
}
function showPendingDialog() {
    const type = state.pendingDialog;
    if (type === 'tieStart' || type === 'tieAgain') {
        const first = type === 'tieStart';
        $('titreDepartage').textContent = first ? 'DÉPARTAGE' : 'ÉGALITÉ';
        $('messageDepartage').textContent = first ? `${state.candidates.length} joueurs pour ${state.needed} place(s) d'élimination. Une fléchette chacun, au plus près de 21 sans dépasser.` : `Nouveau départage entre ${state.candidates.length} joueurs. Une fléchette chacun.`;
        $('btnCommencerDepartage').textContent = first ? 'COMMENCER' : 'CONTINUER';
        if (!$('dialogDepartage').open) $('dialogDepartage').showModal();
    } else if (type === 'roundEnd') {
        $('titreFinTour').textContent = `FIN DU TOUR ${state.round}`;
        $('sousTitreElimination').textContent = state.pendingEliminated.length > 1 ? 'JOUEURS ÉLIMINÉS' : 'JOUEUR ÉLIMINÉ';
        $('listeJoueursElimines').replaceChildren(...state.pendingEliminated.map(i => element('div','',state.players[i].name)));
        if (!$('dialogFinTour').open) $('dialogFinTour').showModal();
    } else if (type === 'finalResult') {
        const winner = state.players.find((_,i) => !state.pendingEliminated.includes(i));
        $('txtTourFinal').textContent = `FIN DU TOUR ${state.round}`;
        $('txtNomVainqueur').textContent = winner.name;
        if (!$('dialogVainqueur').open) $('dialogVainqueur').showModal();
    }
}
function leave(url) {
    sessionStorage.removeItem(STORAGE);
    sessionStorage.removeItem(INPUT);
    location.replace(url);
}
initialize();
if (state) {
    for (const value of [...Array.from({length:20},(_,i)=>i+1),25,0]) {
        const button = element('button','',String(value));
        button.dataset.value = String(value);
        button.addEventListener('click', () => throwDart(value));
        $('gridScores').append(button);
    }
    ['btnSimple','btnDouble','btnTriple'].forEach((id,i) => $(id).addEventListener('click', () => { state.multiplier = i+1; refresh(); }));
    $('btnAnnuler').addEventListener('click', undo);
    $('btnValider').addEventListener('click', validateTurn);
    $('btnRetourJeu').addEventListener('click', () => $('dialogQuitter').showModal());
    $('btnRester').addEventListener('click', () => $('dialogQuitter').close());
    $('btnQuitter').addEventListener('click', () => leave('selection.html?jeu=blackjack'));
    $('btnCommencerDepartage').addEventListener('click', () => { $('dialogDepartage').close(); state.pendingDialog = ''; refresh(); });
    $('btnTourSuivant').addEventListener('click', nextRound);
    $('btnRejouer').addEventListener('click', () => leave('selection.html?jeu=blackjack'));
    $('btnAccueil').addEventListener('click', () => leave('index.html'));
    ['dialogDepartage','dialogFinTour','dialogVainqueur'].forEach(id => $(id).addEventListener('cancel', e => e.preventDefault()));
    refresh();
}
