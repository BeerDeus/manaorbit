/* ── brackets.js : LA table des règles des brackets Commander (Wizards, mise à jour du 14 décembre 2026 ; docs/deckbuilder/recherche.md § 4.2) ──────────
   Une seule table, lue partout : bracket estimé (core.js › edhBracket, deckana.js › dwBracketOf), générateur et suggestions du coach (deckwiz.js),
   audit du coach (dwBracketHtml), prochaines étapes et cartes à retirer (deckux.js), note (deckopt.js), vérification du deck dans l'éditeur (core.js › dkCheck),
   réévaluation des decks d'avant (deckrev.js), cibles par bracket du corpus (gen-deckdb.mjs › bracketTier).
   Chargé avant core.js (build.mjs › JS_A) ; dans Node : require('./brackets.js') ; dans les vm du banc d'essai : chargé avant deckwiz.js. */
/** Version des règles, notée dans les réglages d'un deck (rv) quand son bracket est choisi : un deck réglé avant (rv absent) est proposé à la réévaluation. */
const BRACKET_REV = 1;
/** Noms officiels (les mêmes dans toutes les langues : ceux qu'on annonce à table). */
const BRACKET_NAMES = { 1: 'Exhibition', 2: 'Battlecruiser', 3: 'Clash', 4: 'High-Power', 5: 'Unlimited' };
/** Par bracket : gc = Game Changers permis · fm = dont mana rapide permanent (FAST_MANA) · mld = destruction massive de terrains permise
 *  · xt = cartes de tour supplémentaire (Wizards, brackets 1-3 : « pas l'intention de prendre plusieurs tours supplémentaires », en pratique une carte par deck)
 *  · c2 = combos à 2 cartes : 'no' interdits, 'ok' · c3 = combos à 3 cartes : 'avoid' à éviter (pas interdits par les règles officielles, mais hors du niveau
 *  des brackets 1-2 : jamais proposés, signalés), 'ok'. Tuteurs : pas de limite (sauf ceux de la liste des Game Changers). */
const BRACKET_RULES = {
  1: { gc: 0, fm: 0, mld: false, xt: 1, c2: 'no', c3: 'avoid' },
  2: { gc: 0, fm: 0, mld: false, xt: 1, c2: 'no', c3: 'avoid' },
  3: { gc: 3, fm: 0, mld: false, xt: 1, c2: 'no', c3: 'ok' },
  4: { gc: 6, fm: 3, mld: false, xt: Infinity, c2: 'ok', c3: 'ok' },
  5: { gc: Infinity, fm: Infinity, mld: true, xt: Infinity, c2: 'ok', c3: 'ok' },
};
/** Game Changers de la catégorie « Permanent Fast Mana » (liste de Wizards ; Scryfall n'a pas de champ pour elle). Sol Ring n'en est pas, et n'est pas un Game Changer. */
const FAST_MANA = new Set(['ancient tomb', 'chrome mox', 'gaea\'s cradle', 'gemstone caverns', 'grim monolith', 'lion\'s eye diamond', 'mana vault', 'mishra\'s workshop', 'mox amber', 'mox diamond', 'mox opal', 'serra\'s sanctum']);
/** La carte (nom anglais) est-elle du mana rapide permanent ? */
const isFastMana = name => FAST_MANA.has(String(name || '').split(' // ')[0].trim().toLowerCase().replace(/’/g, '\''));
/** Règles d'un bracket (inconnu : celles du bracket 3). */
const brRule = b => BRACKET_RULES[b] || BRACKET_RULES[3];
const brN = v => (Array.isArray(v) ? v.length : Number(v) || 0);
const brList = (v, n = 99) => (Array.isArray(v) ? v.slice(0, n).join(', ') : '');
const brT = (s, o) => (typeof T === 'function' ? T(s, o) : String(s).replace(/\{(\w+)\}/g, (m, k) => (o && o[k] != null ? o[k] : m)));
/** Mana rapide permanent des faits f : donné (fm), sinon lu dans la liste des Game Changers. */
const brFm = f => (f.fm != null ? f.fm : Array.isArray(f.gc) ? f.gc.filter(isFastMana) : 0);
/** Le deck respecte-t-il les règles du bracket b ? f = { gc, fm, mld, xt, c2, c3 } : listes (noms) ou nombres de Game Changers, dont mana rapide permanent (facultatif :
 *  lu dans gc), cartes de destruction massive de terrains, de tours supplémentaires, combos à 2 et à 3 cartes. Rapide (sans texte) : bracketEstimate l'appelle pour chaque deck EDHREC. */
function bracketOk(b, f) {
  const r = brRule(b);
  return brN(f.gc) <= r.gc && brN(brFm(f)) <= r.fm && (r.mld || !brN(f.mld)) && brN(f.xt) <= r.xt && (r.c2 !== 'no' || !brN(f.c2)) && (r.c3 !== 'avoid' || !brN(f.c3));
}
/** Bracket estimé d'après la liste : le plus bas de 2 à 5 dont les règles sont tenues (le 1, deck à thème, est une intention : il ne se devine pas sur une liste). */
function bracketEstimate(f) { for (const b of [2, 3, 4]) if (bracketOk(b, f)) return b; return 5; }
/** Bracket d'un deck étiqueté b (par son joueur, avec les règles d'avant ou celles-ci) : le sien tant que sa liste le permet, sinon le premier plus haut qui la permet. */
function bracketNow(b, f) { for (let x = Math.max(1, Math.min(5, b)); x < 5; x++) if (bracketOk(x, f)) return x; return 5; }
/** Deck de compétition (cEDH) ? Le bracket 5 réunit depuis décembre 2026 le cEDH et les decks puissants sans limite, que tout sépare (corpus : 30 terrains et 8 tuteurs contre
 *  36 et 2). mv : coût moyen des sorts ; gc : Game Changers. 79 % des decks étiquetés cEDH avant la mise à jour sont reconnus. */
const isCedh = (mv, gc) => mv > 0 && mv <= 2.8 && brN(gc) >= 5;
/** Niveau de jeu (cibles du coach : DW_BR_ADJ, statistiques par bracket du corpus) : le bracket, mais 4 pour un bracket 5 qui n'est pas du cEDH. */
const bracketTier = (b, mv, gc) => (b === 5 && !isCedh(mv, gc) ? 4 : b);
/** Écarts aux règles du bracket b : [{ lv: 'bad' (règle enfreinte) | 'info', k: 'gc' | 'fm' | 'mld' | 'xt' | 'c2' | 'c3', t }].
 *  Listes de f affichées telles quelles (combos : déjà mis en texte). */
function bracketBreaks(b, f) {
  const r = brRule(b), fm = brFm(f), out = [], n = k => brN(f[k]), l = k => brList(f[k], k === 'c2' || k === 'c3' ? 4 : 99);
  if (n('gc') > r.gc) out.push({ lv: 'bad', k: 'gc', t: r.gc ? brT('{n} Game Changers pour {max} permis en bracket {b} : {list}', { n: n('gc'), max: r.gc, b, list: l('gc') }) : brT('Game Changers interdits en bracket {b} : {list}', { b, list: l('gc') }) });
  if (r.gc && brN(fm) > r.fm) out.push({ lv: 'bad', k: 'fm', t: r.fm ? brT('{n} cartes de mana rapide permanent pour {max} permises en bracket {b} : {list}', { n: brN(fm), max: r.fm, b, list: brList(fm) }) : brT('Mana rapide permanent interdit en bracket {b} : {list}', { b, list: brList(fm) }) });      // brackets 1-2 : déjà dit par les Game Changers
  if (n('mld') && !r.mld) out.push({ lv: 'bad', k: 'mld', t: brT('Destruction massive de terrains interdite en bracket {b} : {list}', { b, list: l('mld') }) });
  if (n('xt') > r.xt) out.push({ lv: 'bad', k: 'xt', t: brT('{n} cartes de tour supplémentaire, une seule en bracket {b} : {list}', { n: n('xt'), b, list: l('xt') }) });
  else if (n('xt') && r.xt < Infinity) out.push({ lv: 'info', k: 'xt', t: brT('Tour supplémentaire permis en bracket {b}, sans chercher à en prendre plusieurs : {list}', { b, list: l('xt') }) });
  if (n('c2') && r.c2 === 'no') out.push({ lv: 'bad', k: 'c2', t: brT('Combo à 2 cartes interdit en bracket {b} : {list}', { b, list: l('c2') }) });
  if (n('c3') && r.c3 === 'avoid') out.push({ lv: 'bad', k: 'c3', t: brT('Combo à 3 cartes à éviter en bracket {b} : {list}', { b, list: l('c3') }) });
  else if (n('c3') && b <= 3) out.push({ lv: 'info', k: 'c3', t: brT('Combo à 3 cartes, permis en bracket {b} : {list}', { b, list: l('c3') }) });
  return out;
}
if (typeof module !== 'undefined' && module.exports) Object.assign(module.exports, { BRACKET_REV, BRACKET_NAMES, BRACKET_RULES, FAST_MANA, isFastMana, brRule, bracketOk, bracketEstimate, bracketNow, isCedh, bracketTier, bracketBreaks });
