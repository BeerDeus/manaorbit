/* ── deckrev.js : decks d'avant la mise à jour des brackets, réévalués par le coach ─────────────────────────────────────────────
   Wizards a refait les brackets le 14 décembre 2026 (brackets.js). Un bracket choisi avant ne veut plus forcément dire la même chose : rien n'est changé sans accord.
   - « Mes decks » : une ligne propose de réévaluer les decks Commander d'avant (fermée d'un ✕, elle ne revient pas) ;
   - la feuille « Nouvelles règles des brackets » : chaque deck d'avant, son ancien et son nouveau bracket, la raison, et le bouton Coach (bilan complet) ; les decks cochés changent ;
   - dans le coach d'un deck (bilan et onglet Coach) : la même proposition tant qu'on n'a pas répondu pour ce deck.
   Réglages d'un deck (deckwiz.js) : rv = BRACKET_REV dès que son bracket est choisi ou confirmé avec les règles actuelles. Bracket automatique (ba) : suit la liste, rien à répondre. */
const REV_KEY = 'deckdeal:brrev', REV_SINCE = Date.UTC(2027, 0, 1);      // sans réglages enregistrés : deck d'avant s'il a été créé avant l'arrivée des nouvelles règles dans l'appli
/** Game Changers de la mise à jour : ajoutés et retirés, pour retrouver l'estimation d'avant. */
const REV_GC = { add: ['Griselbrand', 'Sylvan Primordial', 'Entomb', 'Demonic Consultation', 'Tainted Pact', 'Displacer Kitten', 'Mana Drain', 'Mox Opal', 'Mox Amber', 'Gemstone Caverns'].map(ownKey),
  out: ['Biorhythm', 'Coalition Victory', 'Consecrated Sphinx', 'Panoptic Mirror'].map(ownKey) };
/** Estimation avec les règles du 9 février 2026 (4 au plus), d'après les faits d'aujourd'hui (dwBrFacts) et les cartes du deck. */
function dwRevWas(X, f) {
  const gc = f.gc.filter(n => !REV_GC.add.includes(ownKey(n)) && !REV_GC.out.includes(ownKey(n))).length + REV_GC.out.filter(k => X.main.has(k)).length;
  return gc > 3 || f.mld.length ? 4 : gc || f.xt.length > 1 || f.c2.length || f.c3.length ? 3 : 2;
}
/** Bracket choisi par le joueur avec les règles d'avant, pas encore confirmé. */
const dwRevPending = set => !!set && !set.ba && !(set.rv >= BRACKET_REV);
const dwRevName = b => `${b} · ${BRACKET_NAMES[b]}`;
/** Deck d'avant à passer en revue ? */
function dwRevOld(d) {
  if (deckFmt(d) !== 'commander') return false;
  return daSaved(d.id) ? !(dwSettingsFor(d.id).rv >= BRACKET_REV) : !!d.createdAt && d.createdAt < REV_SINCE;
}
const dwRevSeen = () => { try { return Number(localStorage.getItem(REV_KEY)) >= BRACKET_REV; } catch (e) { return true; } };
function dwRevDone() { lsSet(REV_KEY, String(BRACKET_REV)); }
/** Ligne de « Mes decks ». */
function dwRevBanner(all) {
  if (!dwOn() || dwRevSeen()) return '';
  const n = all.filter(dwRevOld).length; if (!n) return '';
  return `<div class="import-row rv-row"><span><b>${T('Les brackets ont changé')}</b><small>${esc(TN(n, 'Le coach peut réévaluer {n} deck Commander avec les nouvelles règles', 'Le coach peut réévaluer {n} decks Commander avec les nouvelles règles'))}</small></span><button class="btn" type="button" data-act="brrev">${T('Réévaluer')}</button><button class="icon-btn" type="button" data-act="brrev-x" aria-label="${T('Masquer')}"><svg class="i" aria-hidden="true"><use href="#i-close"/></svg></button></div>`;
}
/** Réponse pour un deck : bracket v adopté ou gardé (set modifié en place). Vrai si le bracket change. */
function dwRevTake(set, v) { const b = Number(v) || set.br, ch = b !== set.br; set.br = b; set.rv = BRACKET_REV; return ch; }
/** Ce qui fait monter le deck au-dessus du bracket b : textes de la table des règles. */
const dwRevWhy = (b, f) => bracketBreaks(b, f).filter(x => x.lv === 'bad').map(x => x.t);
/** Combo à 2 cartes seul en cause : Wizards n'interdit pas celui qu'on a mis là par hasard. */
const dwRevOnlyCombo = (b, f) => { const l = bracketBreaks(b, f).filter(x => x.lv === 'bad'); return l.length > 0 && l.every(x => x.k === 'c2'); };
/** Proposition dans le coach d'un deck (bilan, onglet Coach) ; '' si rien à répondre. Boutons : data-act="dw-rev" (deckwiz.js › dwClick, deckana.js › daClick). */
function dwRevHtml(prof, set) {
  if (!DW.core || !dwRevPending(set)) return '';
  const f = dwBrFacts(prof), b = set.br, to = bracketNow(b, f);
  const btn = (v, t, main) => `<button class="btn small${main ? '' : ' ghost'}" type="button" data-act="dw-rev" data-v="${v}">${esc(t)}</button>`;
  return `<div class="dx-regen rv-note"><p><b>${T('Les brackets ont changé')}</b><span>${esc(to === b ? T('Avec les nouvelles règles, ce deck reste en bracket {b}.', { b: dwRevName(b) }) : T('Ce deck visait le bracket {a} ; avec les nouvelles règles, sa liste correspond au bracket {b}.', { a: b, b: dwRevName(to) }))}</span>${to === b ? '' : dwRevWhy(b, f).map(t => `<span>${esc(t)}</span>`).join('') + (dwRevOnlyCombo(b, f) ? `<span>${T('Combo mis là par hasard, sans chercher à gagner avec ? Tu peux garder ton bracket.')}</span>` : '')}</p>
    <div class="dx-acts">${to === b ? btn(b, T('Compris'), true) : btn(b, T('Garder le bracket {b}', { b })) + btn(to, T('Passer en bracket {b}', { b: to }), true)}</div></div>`;
}
/** Decks d'avant, réévalués : [{ d, auto, from, to, why, combo, n }], les changements d'abord. */
function dwRevList() {
  return allDecks().filter(dwRevOld).map(d => {
    const X = daDeckOf(d.text); X.id = d.id; const set = X.wiz = dwSettingsFor(d.id), auto = !daSaved(d.id) || !!set.ba, f = dwBrFacts(dwProfile(X));
    const from = auto ? dwRevWas(X, f) : set.br, to = auto ? bracketEstimate(f) : bracketNow(from, f);
    return { d, auto, from, to, why: to > from ? dwRevWhy(from, f) : [], combo: to > from && dwRevOnlyCombo(from, f) };
  }).sort((a, b) => (b.to !== b.from) - (a.to !== a.from) || a.auto - b.auto || NAME_CMP(a.d.name, b.d.name));
}
/** Feuille « Nouvelles règles des brackets ». */
function openBracketReview() {
  openSheet(T('Nouvelles règles des brackets'), T('Annoncées par Wizards le 14 décembre 2026'), api => {
    const off = new Set(); let list = null;
    const rowHtml = r => {
      const ch = r.to !== r.from, pick = ch && !r.auto;
      return `<div class="rv-d" data-id="${esc(r.d.id)}"><label class="rv-l">${pick ? `<input type="checkbox" data-rv="${esc(r.d.id)}" ${off.has(r.d.id) ? '' : 'checked'}>` : ''}<span><b>${esc(r.d.name)}</b><span class="rv-b">${ch ? `${esc(dwRevName(r.from))} → <b>${esc(dwRevName(r.to))}</b>` : esc(dwRevName(r.to))}${r.auto ? ` <small>${T('estimé')}</small>` : ''}</span>
        ${r.why.map(t => `<small>${esc(t)}</small>`).join('')}${r.combo ? `<small>${T('Combo mis là par hasard, sans chercher à gagner avec ? Tu peux garder ton bracket.')}</small>` : ''}</span></label><button class="btn small ghost" type="button" data-rv-go="${esc(r.d.id)}" aria-label="${esc(T('Coach : {name}', { name: r.d.name }))}">${T('Coach')}</button></div>`;
    };
    const paint = () => {
      const rules = `<ul class="rv-rules"><li>${T('<b>Bracket 3</b> : plus de mana rapide permanent (Mana Vault, Ancient Tomb…) ni de combo à 2 cartes')}</li><li>${T('<b>Bracket 4</b> : 6 Game Changers au plus, dont 3 de mana rapide ; plus de destruction massive de terrains')}</li><li>${T('<b>Bracket 5</b> : aucune limite ; il réunit les anciens brackets 4 et 5')}</li><li>${T('Griselbrand et Sylvan Primordial ne sont plus bannis ; 59 Game Changers au lieu de 53')}</li></ul>`;
      const wait = t => { api.body.innerHTML = rules + `<div class="status" data-ok="0"><span class="dot"></span><span>${esc(t)}</span></div>`; api.setFoot(`<button class="btn ghost" type="button" data-close>${T('Fermer')}</button>`); };
      if (!DW.core) return wait(DW.err || T('Chargement de la base du coach…'));
      list = list || dwRevList();
      const ask = list.filter(r => !r.auto && r.to !== r.from), auto = list.filter(r => r.auto && r.to !== r.from), same = list.filter(r => r.to === r.from), sec = (t, hint, l) => l.length ? `<div class="sec-title">${t}</div>${hint ? `<p class="hint">${hint}</p>` : ''}<div class="rv-ds">${l.map(rowHtml).join('')}</div>` : '';
      api.body.innerHTML = rules + sec(T('Ton bracket ne correspond plus'), T('Décoche un deck pour garder son bracket : le coach te dira alors quoi retirer.'), ask) + sec(T('Bracket estimé : il a changé'), T('Calculé d\'après la liste, rien à faire.'), auto) + sec(T('Rien à changer'), '', same);
      const n = ask.filter(r => !off.has(r.d.id)).length;
      api.setFoot(`<button class="btn ghost" type="button" data-close>${T('Plus tard')}</button><button class="btn" type="button" id="rvGo">${n ? esc(TN(n, 'Mettre à jour {n} deck', 'Mettre à jour {n} decks')) : T('Compris')}</button>`);
      $('#rvGo', api.foot).onclick = () => {
        const before = [];
        for (const r of list) {      // seuls les réglages enregistrés changent (bracket et version des règles) ; un deck jamais réglé reste estimé d'après sa liste
          if (!daSaved(r.d.id)) continue;
          const set = dwSettingsFor(r.d.id); before.push([r.d.id, localStorage.getItem(DW_SET + r.d.id)]);
          dwRevTake(set, r.auto ? r.to : off.has(r.d.id) ? r.from : r.to); dwSettingsSave(r.d.id, set);
        }
        dwRevDone(); api.close(); haptic('ok'); if (typeof dksPaint === 'function') dksPaint();
        toast(n ? TN(n, '{n} deck mis à jour', '{n} decks mis à jour') : T('C\'est noté'), { label: tUndo(), fn: () => { for (const [id, v] of before) lsSet(DW_SET + id, v); try { localStorage.removeItem(REV_KEY); } catch (e) { /* stockage refusé */ } dksPaint(); haptic('tap'); } });
      };
    };
    api.body.addEventListener('change', e => { const id = e.target.dataset && e.target.dataset.rv; if (!id) return; if (e.target.checked) off.delete(id); else off.add(id); haptic('tap'); const y = api.body.scrollTop; paint(); api.body.scrollTop = y; });
    api.body.addEventListener('click', e => { const b = e.target.closest('[data-rv-go]'); if (!b) return; const d = findDeck(b.dataset.rvGo); if (!d) return; haptic('tap'); api.close(); setTimeout(() => openDeckAnalysis({ text: d.text, name: d.name, id: d.id }), 200); });      // bilan complet : la proposition y est aussi
    paint(); if (!DW.core) { DW.err = ''; const again = () => { if (sheets.includes(api)) paint(); }; dwLoad().then(again, again); }
  });
}
