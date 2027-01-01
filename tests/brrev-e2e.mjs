// E2E « les brackets ont changé » (14 décembre 2026 ; src/brackets.js, src/deckrev.js) : decks Commander d'avant réévalués par le coach, jamais sans accord. Vérifie :
//   1. « Mes decks » : la ligne compte les decks d'avant (ni le deck Standard, ni le deck récent) ; la feuille : ancien → nouveau bracket, raison, case cochée, bracket estimé à part ;
//   2. mettre à jour : bracket et version des règles enregistrés, deck décoché gardé, autres réglages intacts, « Annuler » ; la ligne ne revient pas ;
//   3. coach d'un deck d'avant (bilan, onglet Coach) : proposition tant qu'on n'a pas répondu ; passer / garder ; deck neuf : rien ;
//   4. mana rapide permanent : audit, éditeur, suggestions et cartes à retirer suivent la même règle (interdit en 3, trois au plus en 4).
//   5. « Quoi de neuf » (src/news.js) : une seule fois, sur l'accueil au calme ; mène à la réévaluation ; nouvel utilisateur, lien : pas montrée ; relisible dans Aide et avis.
// Captures (BRREV_SHOTS=<dossier>) : 393 × 852, échelle 2, thème clair.
import './setup-env.mjs';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium, startWorld, newPage, txt, ok, signInFake, slug } from './e2e-world.mjs';

const SHOTS = process.env.BRREV_SHOTS || ''; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = async (p, name) => { if (SHOTS) { await p.waitForTimeout(400); await p.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const world = await startWorld({ port: 19877 });
const R = { land: 1, ramp: 2, draw: 4, removal: 8, wipe: 16, counter: 32, tutor: 64, protect: 128, recursion: 256 };
// [nom, identité, coût, types, rôles, prix, drapeaux (1 GC · 2 tour sup. · 4 destruction de terrains), couleurs produites, rang]
const FM = ['Mana Vault', 'Grim Monolith', 'Chrome Mox', 'Mox Diamond'];
const CARDS = [['Talrand, Sky Summoner', 'U', 4, 2 | 256, 0, 300, 0, '', 400], ...FM.map((n, i) => [n, '', i < 2 ? i + 1 : 0, 4, R.ramp, 4000, 1, 'C', 40 + i]), ['Rhystic Study', 'U', 3, 8, R.draw, 3000, 1, '', 5], ['Mana Drain', 'U', 2, 16, R.counter, 4000, 1, '', 50],
  ['Dramatic Reversal', 'U', 2, 16, 0, 200, 0, '', 60], ['Isochron Scepter', '', 2, 4, 0, 900, 0, '', 61], ['Ponder', 'U', 1, 32, R.draw, 30, 0, '', 30], ['Island', 'U', 0, 1, R.land, 0, 0, 'U', 0]];
CARDS.forEach(([n, ci, cmc], i) => { world.prints[n] = [{ id: 'b-' + slug(n), set: 'cmm', set_name: 'Commander Masters', collector_number: String(800 + i), name: n, cmc, type_line: n === 'Island' ? 'Basic Land — Island' : n.startsWith('Talrand') ? 'Legendary Creature — Merfolk Wizard' : 'Artifact', mana_cost: '', colors: [...ci], color_identity: [...ci], prices: { eur: '2.00' }, legalities: { commander: 'legal' }, image_uris: { small: `https://cards.scryfall.io/small/front/a/b/${slug(n)}.jpg` } }]; });
const st = (...a) => a, TG = { n: 500, land: st(35, 36, 37), ramp: st(9, 10, 12), draw: st(8, 10, 12), removal: st(7, 9, 11), wipe: st(2, 3, 4), counter: st(0, 1, 3), tutor: st(0, 1, 3), protect: st(2, 3, 5), recursion: st(1, 2, 4), wincon: st(1, 2, 3), mv: st(2.8, 3.1, 3.4), cheap: st(6, 8, 10), gc: st(0, 1, 2) };
const CORE = { v: 1, at: '2027-01-01T00:00:00Z', roles: Object.keys(R).concat('wincon'), cards: CARDS, tg: { all: TG, recent: TG, br: {}, th: {}, nc: {} }, combos: [['Dramatic Reversal', 'Isochron Scepter', 'Infinite mana', 'S']], cmds: ['talrand-sky-summoner'], themes: [], src: { decks: 1234 } };
const PACK = { slug: 'talrand-sky-summoner', n: 5000, land: 36, thl: [], cards: CARDS.slice(1, -1).map(c => [c[0], 50, 10]) };
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="146" height="204"><rect width="146" height="204" rx="8" fill="#36a"/></svg>';

const browser = await chromium.launch({ executablePath: (process.env.CHROMIUM || '/opt/pw-browsers/chromium'), args: ['--no-sandbox'] });
const { p, errs } = await newPage(browser, world, { ctx: { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, colorScheme: 'light' } });
await p.route('https://cards.scryfall.io/**', r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'image/svg+xml', body: SVG }));
await p.route('**/api/dkw*', r => { const c = new URL(r.request().url()).searchParams.get('c'); return r.fulfill({ status: c && c !== 'talrand-sky-summoner' ? 404 : 200, contentType: 'application/json', body: JSON.stringify(c ? PACK : CORE) }); });
await signInFake(p);

const seed = () => p.evaluate(() => {
  const OLD = Date.UTC(2026, 10, 1), list = (cards, n) => `// Deck Deal : commander\nCommander\n1 Talrand, Sky Summoner\n\nDeck\n${cards.map(c => '1 ' + c).join('\n')}\n${n - cards.length} Island`;
  const put = (id, name, text, at) => putDeck(id, { ...deckDoc({ name, text, opts: { ...S.opts }, createdAt: at }), createdAt: at });
  for (const d of [...allDecks()]) removeDeck(d.id);
  put('rv-fast', 'Talrand rapide', list(['Mana Vault', 'Rhystic Study'], 99), OLD); put('rv-combo', 'Talrand combo', list(['Dramatic Reversal', 'Isochron Scepter'], 99), OLD);
  put('rv-same', 'Talrand sage', list(['Rhystic Study'], 99), OLD); put('rv-auto', 'Talrand estimé', list(['Mana Drain'], 99), OLD);
  put('rv-new', 'Talrand neuf', list(['Mana Vault'], 99), Date.UTC(2027, 1, 1)); put('rv-std', 'Standard', '// Deck Deal : standard\nDeck\n4 Ponder\n56 Island', OLD);
  localStorage.removeItem('deckdeal:brrev');
  for (const [id, o] of [['rv-fast', { br: 3, th: [], bud: 12300, own: true }], ['rv-combo', { br: 3, th: [], bud: 0, own: true }], ['rv-same', { br: 3, th: [], bud: 0, own: true }]]) localStorage.setItem(DW_SET + id, JSON.stringify(o));
  for (const id of ['rv-auto', 'rv-new']) localStorage.removeItem(DW_SET + id);
});
const saved = id => p.evaluate(i => JSON.parse(localStorage.getItem(DW_SET + i) || 'null'), id);

/* ── 1) Mes decks : la ligne, puis la feuille ── */
await seed(); await p.evaluate(() => openDecks()); await p.waitForSelector('.dks .rv-row');
assert.match(await txt(p, '.rv-row'), /Les brackets ont changé Le coach peut réévaluer 4 decks Commander/, 'ni le deck Standard ni le deck récent'); await shot(p, 'mes-decks');
await p.click('[data-act="brrev"]'); await p.waitForSelector('.rv-d');
const rows = () => p.$$eval('.rv-d', l => Object.fromEntries(l.map(e => [e.dataset.id, [e.querySelector('.rv-b').textContent.replace(/\s+/g, ' ').trim(), e.querySelector('input') ? e.querySelector('input').checked : null, [...e.querySelectorAll('.rv-l>span>small')].map(x => x.textContent)]])));
let r = await rows(); await shot(p, 'feuille');
assert.deepEqual(r['rv-fast'], ['3 · Clash → 4 · High-Power', true, ['Mana rapide permanent interdit en bracket 3 : Mana Vault']]);
assert.equal(r['rv-combo'][0], '3 · Clash → 4 · High-Power'); assert.match(r['rv-combo'][2][0], /Combo à 2 cartes interdit en bracket 3 : Dramatic Reversal \+ Isochron Scepter/); assert.match(r['rv-combo'][2][1], /Combo mis là par hasard/);
assert.deepEqual(r['rv-same'], ['3 · Clash', null, []]); assert.deepEqual(r['rv-auto'].slice(0, 2), ['2 · Battlecruiser → 3 · Clash estimé', null], 'jamais réglé : Mana Drain est devenu un Game Changer');
assert.equal(r['rv-new'], undefined); assert.equal(await txt(p, '#rvGo'), 'Mettre à jour 2 decks');
ok('Mes decks : 4 decks d\'avant ; feuille : ancien → nouveau bracket, raisons, bracket estimé à part');

/* ── 2) Mettre à jour (un deck décoché), Annuler ── */
await p.click('input[data-rv="rv-combo"]'); assert.equal(await txt(p, '#rvGo'), 'Mettre à jour 1 deck');
await p.click('#rvGo'); await p.waitForFunction(() => !document.querySelector('.rv-row'));
let s = await saved('rv-fast'); assert.deepEqual([s.br, s.rv, s.bud], [4, 1, 12300], 'bracket changé, budget gardé'); s = await saved('rv-combo'); assert.deepEqual([s.br, s.rv], [3, 1], 'décoché : gardé, répondu');
s = await saved('rv-same'); assert.deepEqual([s.br, s.rv], [3, 1]); assert.equal(await saved('rv-auto'), null, 'deck jamais réglé : toujours estimé');
await p.click('.toast-act'); await p.waitForSelector('.rv-row'); assert.deepEqual([(await saved('rv-fast')).br, (await saved('rv-fast')).rv], [3, undefined], 'annulé : comme avant');
await p.click('[data-act="brrev-x"]'); await p.waitForFunction(() => !document.querySelector('.rv-row'));
await p.evaluate(() => { closeDecks(); openDecks(); }); await p.waitForSelector('.dks .deck'); assert.equal(await p.$('.rv-row'), null, 'fermée : ne revient pas'); assert.equal((await saved('rv-fast')).rv, undefined, 'fermer ne répond pas pour les decks');
ok('mise à jour choisie deck par deck, annulable ; ligne fermée pour de bon');

/* ── 3) Coach d'un deck d'avant ── */
await p.evaluate(() => { closeDecks(); const d = findDeck('rv-fast'); openDeckAnalysis({ id: d.id, text: d.text, name: d.name }); });
await p.waitForSelector('.da-sheet .rv-note'); assert.match(await txt(p, '.rv-note'), /Ce deck visait le bracket 3 ; avec les nouvelles règles, sa liste correspond au bracket 4 · High-Power\. ?Mana rapide permanent interdit en bracket 3 : Mana Vault/); await shot(p, 'bilan');
await p.click('.rv-note [data-v="4"]'); await p.waitForFunction(() => !document.querySelector('.rv-note')); assert.deepEqual([(await saved('rv-fast')).br, (await saved('rv-fast')).rv], [4, 1]); assert.match(await txt(p, '.cb-head'), /Bracket 4 · High-Power/);
await p.evaluate(() => DA.api.close()); await p.waitForTimeout(350);
await p.evaluate(() => openBuilder({ id: 'rv-combo', tab: 'coach' })); await p.waitForSelector('.bd .rv-note'); await shot(p, 'onglet-coach');
await p.click('.bd .rv-note [data-v="3"]'); await p.waitForFunction(() => !document.querySelector('.bd .rv-note')); assert.deepEqual([(await saved('rv-combo')).br, (await saved('rv-combo')).rv], [3, 1], 'garder le 3');
assert.match(await txt(p, '.bd .dw-br'), /Combo à 2 cartes interdit en bracket 3/, 'le coach dit quoi retirer');
await p.evaluate(() => bdClose(true)); await p.waitForFunction(() => !document.querySelector('.bd'));
await p.evaluate(() => openBuilder({ id: 'rv-same', tab: 'coach' })); await p.waitForSelector('.bd .rv-note'); assert.match(await txt(p, '.bd .rv-note'), /ce deck reste en bracket 3 · Clash\. ?Compris/);
await p.click('.bd [data-act="dw-set"]'); await p.click('.bd [data-act="dw-br"][data-v="2"]'); await p.waitForFunction(() => !document.querySelector('.bd .rv-note')); assert.equal((await saved('rv-same')).rv, 1, 'bracket choisi dans les réglages : répondu aussi');
await p.evaluate(() => bdClose(true)); await p.waitForFunction(() => !document.querySelector('.bd'));
await p.evaluate(() => openBuilder({ id: 'rv-new', tab: 'coach' })); await p.waitForSelector('.bd .dw-br'); assert.equal(await p.$('.bd .rv-note'), null, 'deck neuf : rien');
ok('coach : proposition dans le bilan et l\'onglet Coach jusqu\'à la réponse (passer, garder, compris, réglages)');

/* ── 4) Mana rapide permanent : une règle, partout ── */
const fm = (br, cards) => p.evaluate(([b, l]) => {
  const X = { main: new Map(l.map(n => [ownKey(n), { key: ownKey(n), name: n, qty: 1 }])), cmdr: [{ key: 'talrand sky summoner', name: 'Talrand, Sky Summoner' }], wiz: { ...dwDefaults(), br: b } }, cmd = dwCmdOf(X), pack = DW.cmd.get(cmd.slug), prof = dwProfile(X), tgt = dwTargets(prof, cmd, pack, X.wiz);
  const f = dwBrFacts(prof), chk = dkCheck('commander', { main: [...X.main.values()], cmdr: X.cmdr }, () => null, { br: b, facts: f }).issues.map(i => i.t).filter(t => /mana rapide/i.test(t));
  return { est: dwBracketOf(prof), chk, audit: /mana rapide permanent (interdit|pour)/i.test(dwBracketHtml(prof, X.wiz)), sug: dwSuggest('ramp', cmd, pack, prof, tgt, 20, X).map(x => x.name).sort(), cut: dwCuts(X, cmd, pack, prof, tgt, 9).filter(c => /Mana rapide/.test(c.why)).length };
}, [br, cards]);
let v = await fm(3, []); assert.deepEqual(v.sug, [], 'bracket 3 : jamais proposé'); v = await fm(4, []); assert.deepEqual(v.sug, [...FM].sort(), 'bracket 4 : proposé');
v = await fm(3, ['Mana Vault']); assert.deepEqual([v.est, v.chk.length, v.audit, v.cut], [4, 1, true, 1]);
v = await fm(4, FM.slice(0, 3)); assert.deepEqual([v.est, v.chk, v.audit, v.sug, v.cut], [4, [], false, [], 0], 'bracket 4 : trois, pas un de plus');
v = await fm(4, FM); assert.deepEqual([v.est, v.audit, v.cut], [5, true, 4]); assert.match(v.chk[0], /^4 cartes de mana rapide permanent pour 3 permises en bracket 4/);
v = await fm(5, FM); assert.deepEqual([v.chk, v.audit, v.cut], [[], false, 0], 'bracket 5 : sans limite');
ok('mana rapide permanent : estimation, éditeur, audit, suggestions et cartes à retirer d\'accord');

/* ── 5) « Quoi de neuf » ── */
await seed(); const news = () => p.evaluate(() => localStorage.getItem('deckdeal:news'));
assert.equal(await news(), null, 'navigateur piloté, sans ?news : rien'); await p.evaluate(() => openNews()); await p.waitForSelector('.nw-sheet'); await shot(p, 'quoi-de-neuf');
assert.equal((await p.$$('.nw-br li')).length, 5); assert.equal(await txt(p, '#nwGo'), 'Réévaluer mes 4 decks'); await p.click('#nwGo'); await p.waitForSelector('.rv-d'); assert.equal((await p.$$('.rv-d')).length, 4);
await p.evaluate(() => { for (const s of [...sheets]) s.close(); });
const SEEN = `try { localStorage.setItem('deckdeal:onboard', '1'); } catch (e) { /* ignore */ }`, seenV = o => o.p.evaluate(() => localStorage.getItem('deckdeal:news'));
const launch = async (path, init) => { const o = await newPage(browser, world, { goto: false, init }); await o.p.goto(world.url + path); return o; };
{ const o = await launch('?news', SEEN);
  await o.p.waitForSelector('.nw-sheet', { timeout: 12000 }); assert.equal(await seenV(o), '1', 'vue dès l\'affichage'); assert.equal(await o.p.$('#nwGo'), null, 'pas de deck d\'avant : « Compris » seul');
  assert.equal(await txt(o.p, '.nw-sheet .sheet-foot'), 'Compris'); await o.p.click('.nw-sheet .sheet-foot [data-close]');
  await o.p.goto(world.url + '?news'); await o.p.waitForTimeout(6000); assert.equal(await o.p.$('.nw-sheet'), null, 'une seule fois');
  await o.p.evaluate(() => { const el = document.createElement('div'); el.id = 'tHelp'; document.body.appendChild(el); helpSettings(el); el.querySelector('[data-help="news"]').click(); }); await o.p.waitForSelector('.nw-sheet'); assert.deepEqual(o.errs, []); await o.p.context().close(); }
await Promise.all([['?news&open=decks', SEEN, null, 'lien : au prochain lancement'], ['?news', '', '1', 'nouvel utilisateur : notée, jamais montrée']].map(async ([path, init, val, msg]) => {
  const o = await launch(path, init); await o.p.waitForTimeout(6000); assert.equal(await o.p.$('.nw-sheet'), null, msg); assert.equal(await seenV(o), val, msg); await o.p.context().close(); }));
ok('« Quoi de neuf » : une seule fois, mène à la réévaluation, relisible ; ni nouvel utilisateur ni lancement par un lien');

assert.deepEqual(errs, [], 'aucune erreur JS');
await browser.close(); world.stop(); process.exit(0);
