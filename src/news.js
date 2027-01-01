/* ── news.js : « Quoi de neuf », une fenêtre montrée une seule fois par appareil après une mise à jour qui change les habitudes ──────────────────
   Version 1 (janvier 2027) : nouvelles règles des brackets Commander (Wizards, 14 décembre 2026) et ce que l'appli en fait ; ses decks d'avant à réévaluer (deckrev.js).
   Paraît sur l'accueil au calme (tour.js › tourQuiet : ni feuille, ni scan, ni visite, ni mode streamer), jamais sur un lancement par un lien ou un raccourci.
   Notée vue dès qu'elle s'affiche : fermée, balayée ou appli quittée, elle ne revient pas. Nouvel utilisateur : rien n'a changé pour lui, notée vue sans être montrée.
   Relisible : Compte et réglages › Aide et avis › « Quoi de neuf ». Navigateurs pilotés par les tests : seulement avec ?news.
   Prochaine annonce : NEWS_VER + 1 et le contenu de newsHtml. */
const NEWS_KEY = 'deckdeal:news', NEWS_VER = 1;
const NEWS_FORCE = typeof location !== 'undefined' && /[?&]news\b/.test(location.search);
/** Lancement par un lien, un raccourci, un partage : lu au chargement (app.js › handleLaunch nettoie ensuite l'adresse). */
const NEWS_EXT = (() => { try { return [...new URLSearchParams(location.search).keys()].some(k => !['news', 'tour', 'onboarding', 'lang'].includes(k)); } catch (e) { return false; } })();
const newsSeen = () => { try { return Number(localStorage.getItem(NEWS_KEY)) >= NEWS_VER; } catch (e) { return true; } };      // stockage refusé : jamais montrée, plutôt qu'à chaque lancement
const newsMark = () => lsSet(NEWS_KEY, String(NEWS_VER));
/** Decks Commander d'avant, à réévaluer. */
const newsDecks = () => (typeof dwRevOld === 'function' && dwOn() && !dwRevSeen() ? allDecks().filter(dwRevOld).length : 0);
function newsHtml(n) {
  const br = (b, t) => `<li><span class="nw-n">${b}</span><span><b>${BRACKET_NAMES[b]}</b><small>${t}</small></span></li>`;
  return `<p class="nw-lead">${T('Wizards a refait les brackets, l\'échelle de 1 à 5 qui dit la puissance d\'un deck Commander. Mana Orbit suit les nouvelles règles.')}</p>
    <div class="sec-title">${T('Les cinq brackets')}</div><ol class="nw-br">
      ${br(1, T('Deck à thème, pour le plaisir. Aucun Game Changer.'))}${br(2, T('Niveau d\'un deck préconstruit. Aucun Game Changer.'))}
      ${br(3, T('3 Game Changers au plus. Nouveau : ni mana rapide permanent (Mana Vault, Ancient Tomb…), ni combo à 2 cartes.'))}
      ${br(4, T('Nouveau palier : 6 Game Changers au plus, dont 3 de mana rapide permanent. Combos permis.'))}
      ${br(5, T('Aucune limite, compétition (cEDH) comprise. Il réunit les anciens brackets 4 et 5.'))}</ol>
    <p class="hint">${T('Game Changers : les cartes les plus marquantes du format, 59 aujourd\'hui. Griselbrand et Sylvan Primordial ne sont plus bannis et rejoignent la liste.')}</p>
    <div class="sec-title">${T('Dans Mana Orbit')}</div><ul class="rv-rules">
      <li>${T('<b>Coach et éditeur</b> : conseils, suggestions et alertes suivent ces règles')}</li>
      <li>${T('<b>Bracket estimé</b> : plus juste, et il va maintenant jusqu\'à 5')}</li>
      <li>${n ? T('<b>Tes decks</b> : rien n\'a été modifié. Le coach peut les réévaluer, et c\'est toi qui décides') : T('<b>Tes decks</b> : rien n\'a été modifié')}</li></ul>`;
}
function openNews() {
  const n = newsDecks();
  openSheet(T('Quoi de neuf'), T('Les brackets Commander ont changé'), api => {
    api.wrap.classList.add('nw-sheet'); api.body.innerHTML = newsHtml(n);
    api.setFoot(n ? `<button class="btn ghost" type="button" data-close>${T('Plus tard')}</button><button class="btn" type="button" id="nwGo">${esc(TN(n, 'Réévaluer mon deck', 'Réévaluer mes {n} decks'))}</button>` : `<button class="btn" type="button" data-close>${T('Compris')}</button>`);
    const go = $('#nwGo', api.foot); if (go) go.onclick = () => { haptic('tap'); api.close(); setTimeout(openBracketReview, 220); };
  });
}
/** Au démarrage : attend 1,2 s d'accueil au calme (et les decks du compte, s'il y en a un), montre la fenêtre, une seule fois. */
function newsBoot() {
  if (newsSeen() || !(NEWS_FORCE || !navigator.webdriver)) return;
  if ((typeof OB !== 'undefined' && OB.el) || typeof obSeen !== 'function' || !obSeen()) { newsMark(); return; }
  if (NEWS_EXT) return;      // au prochain lancement normal
  let calm = 0;
  const iv = setInterval(() => {
    if (newsSeen()) { clearInterval(iv); return; }      // déjà montrée dans un autre onglet
    if (!tourQuiet() || (D.hint && !D.authReady)) { calm = 0; return; }
    if (!calm) calm = Date.now(); if (Date.now() - calm < 1200) return;
    clearInterval(iv); newsMark(); openNews();
  }, 400);
}
const newsHelpBtn = () => `<button class="btn ghost small" type="button" data-help="news">${T('Quoi de neuf')}</button>`;
if (typeof document !== 'undefined') setTimeout(newsBoot, 2500);
