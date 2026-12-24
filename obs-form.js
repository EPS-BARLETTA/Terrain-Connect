'use strict';
// Fiches d'observation des élèves : arbitre, coach, auto-analyse.
// Le même formulaire sert sur l'iPad du prof (dans TerrainConnect) et sur l'appareil d'un élève (observe.html, ouvert par QR code).
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const LEVELS = [['😕', 'Pas encore'], ['🙂', 'En partie'], ['😃', 'Oui']];
  // Modèles adaptés à l'EPS ; le professeur peut les modifier dans TerrainConnect.
  const DEFAULTS = {
    raquette: {
      arbitre: {title: 'Fiche arbitre', counters: ['Fautes de service', 'Volant ou balle dehors', 'Fautes au filet', 'Lets annoncés'],
        criteria: ['J’annonce le score à voix haute à chaque point', 'Je me place pour bien voir le terrain', 'Je décide vite, sans hésiter', 'Je reste neutre et calme'],
        choices: [], choiceLabel: '', text: 'Une situation difficile à arbitrer', rating: ''},
      coach: {title: 'Fiche coach', counters: ['Points gagnés', 'Fautes directes', 'Points gagnés dans l’espace libre', 'Services ratés'],
        criteria: ['J’observe sans gêner le jeu', 'Je donne un conseil précis à la pause', 'J’encourage le joueur'],
        choices: ['Varier la longueur', 'Jouer sur le revers', 'Se replacer au centre', 'Servir long', 'Monter au filet'], choiceLabel: 'Le conseil donné', text: 'Ce que j’ai observé', rating: ''},
      auto: {title: 'Auto-analyse', counters: [],
        criteria: ['Je me suis engagé à fond', 'J’ai respecté les règles et l’adversaire', 'J’ai appliqué les conseils de mon coach', 'J’ai joué loin de l’adversaire'],
        choices: ['Le service', 'Le replacement', 'Varier les coups', 'Les déplacements', 'Le jeu au filet'], choiceLabel: 'Ce que je dois travailler', text: 'Mon objectif pour la prochaine fois', rating: 'Mon ressenti sur ce match'},
    },
    collectif: {
      arbitre: {title: 'Fiche arbitre', counters: ['Fautes de contact', 'Marchers / reprises de dribble', 'Sorties', 'Autres fautes'],
        criteria: ['Je siffle fort et je montre le geste', 'Je me déplace pour suivre le jeu', 'J’annonce les points et le score', 'Je reste neutre et calme'],
        choices: [], choiceLabel: '', text: 'Une situation difficile à arbitrer', rating: ''},
      coach: {title: 'Fiche coach', counters: ['Tirs tentés', 'Tirs réussis', 'Ballons perdus', 'Ballons récupérés'],
        criteria: ['J’observe sans entrer sur le terrain', 'Je donne une consigne précise au temps mort', 'J’encourage mon équipe'],
        choices: ['Se démarquer', 'Faire circuler la balle', 'Tirer plus près', 'Revenir vite en défense', 'Occuper la largeur'], choiceLabel: 'La consigne donnée', text: 'Ce que j’ai observé', rating: ''},
      auto: {title: 'Auto-analyse', counters: [],
        criteria: ['Je me suis engagé à fond', 'J’ai respecté les règles et les autres', 'J’ai joué pour mon équipe', 'J’ai appliqué les consignes du coach'],
        choices: ['Me démarquer', 'Passer au bon moment', 'Tirer au bon moment', 'Défendre / revenir', 'Parler avec mon équipe'], choiceLabel: 'Ce que je dois travailler', text: 'Mon objectif pour la prochaine fois', rating: 'Mon ressenti sur ce match'},
    },
  };
  const template = (sport, kind, custom) => ({...DEFAULTS[sport === 'r' || sport === 'raquette' ? 'raquette' : 'collectif'][kind], ...(custom || {})});

  // Résumé lisible d'une fiche reçue (fiche élève et carnet).
  function summary(tpl, d) {
    const parts = [];
    const counts = (tpl.counters || []).map((label, i) => [label, d.c?.[i] || 0]).filter(([, n]) => n);
    if (counts.length) parts.push(counts.map(([l, n]) => `${l} ${n}`).join(', '));
    if (d.s) parts.push(`${tpl.rating ? 'Ressenti' : 'Note'} ${d.s}/5`);
    const r = (tpl.criteria || []).map((_, i) => d.r?.[i]).filter(x => x != null && x >= 0);
    if (r.length) parts.push(`${r.filter(x => x === 2).length}/${tpl.criteria.length} critères réussis`);
    const ch = (d.ch || []).map(i => tpl.choices?.[i]).filter(Boolean);
    if (ch.length) parts.push(`${tpl.choiceLabel || 'Choix'} : ${ch.join(', ')}`);
    if (d.t) parts.push(`« ${d.t} »`);
    return parts.join(' · ') || 'Fiche remplie';
  }
  function details(tpl, d) {
    return [
      ...(tpl.counters || []).map((l, i) => [l, String(d.c?.[i] || 0)]),
      ...(tpl.criteria || []).map((l, i) => [l, d.r?.[i] != null && d.r[i] >= 0 ? LEVELS[d.r[i]][0] + ' ' + LEVELS[d.r[i]][1] : '—']),
      ...(tpl.rating ? [[tpl.rating, d.s ? d.s + '/5' : '—']] : []),
      ...(tpl.choiceLabel ? [[tpl.choiceLabel, (d.ch || []).map(i => tpl.choices[i]).join(', ') || '—']] : []),
      ...(tpl.text ? [[tpl.text, d.t || '—']] : []),
    ];
  }

  // Formulaire : p = {kind, ctx, who: [noms], about, tpl}. onDone({e: [{w, c, r, s, ch, t}]}).
  function render(root, p, onDone) {
    const tpl = p.tpl, auto = p.kind === 'auto';
    function blank() { return {w: [], c: (tpl.counters || []).map(() => 0), r: (tpl.criteria || []).map(() => null), s: 0, ch: [], t: ''}; }
    // Remet une fiche (reçue, ou d'un brouillon) dans la forme du formulaire, en ignorant ce qui serait abîmé.
    const fix = e => { const b = blank(); if (!e || typeof e !== 'object') return b;
      return {w: (Array.isArray(e.w) ? e.w : []).map(Number).filter(i => i >= 0 && i < p.who.length), c: b.c.map((_, i) => Math.max(0, Math.min(99, +(e.c || [])[i] || 0))),
        r: b.r.map((_, i) => [0, 1, 2].includes(+(e.r || [])[i]) && (e.r || [])[i] !== null ? +(e.r || [])[i] : null), s: Math.max(0, Math.min(5, +e.s || 0)),
        ch: (Array.isArray(e.ch) ? e.ch : []).map(Number).filter(i => i >= 0 && i < (tpl.choices || []).length).slice(0, 2), t: String(e.t || '').slice(0, 120),
        ...(+e.t0 > 0 ? {t0: +e.t0} : {}), ...(+e.dt > 0 ? {dt: +e.dt} : {})}; };
    const start = p.draft && typeof p.draft === 'object' ? p.draft : p.done0 ? {entries: auto ? p.done0 : p.done0.slice(1), cur: auto ? null : p.done0[0]} : null;
    const entries = (Array.isArray(start?.entries) ? start.entries : []).map(fix).filter(e => e.w.length);
    let cur = start?.cur ? fix(start.cur) : blank();
    const keepDraft = () => { if (!cur.t0 && (cur.w.length || cur.c.some(Boolean) || cur.r.some(x => x !== null) || cur.s || cur.ch.length || cur.t)) cur.t0 = Date.now(); p.onDraft?.({entries, cur}); };
    // Temps passé sur la fiche (en secondes) : le prof voit une fiche remplie en quelques secondes.
    const seal = e => { const dt = e.t0 ? Math.round((Date.now() - e.t0) / 1000) : 0; const {t0, ...rest} = e; return {...rest, dt: Math.max(1, Math.min(3600, (e.dt || 0) + dt))}; };
    const doneNames = () => new Set(entries.flatMap(e => e.w));
    function draw() {
      const ctx = p.ctx || {}, pill = t => t ? `<span class="pill" style="--bg:${esc(t.c)};--fg:${esc(t.f)}">${esc(t.n)}</span>` : '';
      root.innerHTML = `
        <header class="obs-head"><h2>${esc(tpl.title)}</h2>
          <p>${ctx.tr ? 'Terrain ' + esc(ctx.tr) + ' · ' : ''}${ctx.ro ? 'Rotation ' + esc(ctx.ro) : ''}</p>
          ${ctx.a ? `<p class="versus">${pill(ctx.a)} <b>contre</b> ${pill(ctx.b)}</p>` : ''}
          ${p.about ? `<p class="obs-about">Tu observes : ${pill(p.about)}</p>` : ''}
          <p class="obs-care">Prends le temps : ton prof voit si une fiche est remplie trop vite.</p></header>
        <section class="obs-block"><h3>${auto ? 'Qui remplit ?' : 'Qui a tenu ce rôle ?'}</h3>
          <div class="chips">${p.who.map((name, i) => `<button type="button" data-who="${i}" aria-pressed="${cur.w.includes(i)}" class="${auto && doneNames().has(i) ? 'is-done' : ''}">${esc(name)}${auto && doneNames().has(i) ? ' ✓' : ''}</button>`).join('')}</div></section>
        ${(tpl.counters || []).length ? `<section class="obs-block"><h3>Je compte</h3>${tpl.counters.map((l, i) => `
          <div class="counter"><span>${esc(l)}</span><button type="button" data-cnt="${i}" data-d="-1" aria-label="Moins">−</button><output>${cur.c[i]}</output><button type="button" data-cnt="${i}" data-d="1" aria-label="Plus">+</button></div>`).join('')}</section>` : ''}
        ${tpl.rating ? `<section class="obs-block"><h3>${esc(tpl.rating)}</h3><div class="stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" aria-pressed="${cur.s >= n}" aria-label="${n} sur 5">★</button>`).join('')}</div></section>` : ''}
        ${(tpl.criteria || []).length ? `<section class="obs-block"><h3>${auto ? 'Je me juge' : 'Mon rôle'}</h3>${tpl.criteria.map((l, i) => `
          <div class="crit"><span>${esc(l)}</span><div>${LEVELS.map(([e, t], k) => `<button type="button" data-crit="${i}" data-lv="${k}" aria-pressed="${cur.r[i] === k}" title="${t}">${e}<small>${t}</small></button>`).join('')}</div></div>`).join('')}</section>` : ''}
        ${(tpl.choices || []).length ? `<section class="obs-block"><h3>${esc(tpl.choiceLabel)} <small>(2 au plus)</small></h3><div class="chips">${tpl.choices.map((l, i) => `<button type="button" data-ch="${i}" aria-pressed="${cur.ch.includes(i)}">${esc(l)}</button>`).join('')}</div></section>` : ''}
        ${tpl.text ? `<section class="obs-block"><h3>${esc(tpl.text)}</h3><textarea id="obsText" maxlength="120" rows="2">${esc(cur.t)}</textarea></section>` : ''}
        <p class="obs-msg" role="status"></p>
        <div class="actions tight">
          ${auto && entries.length ? `<span class="obs-count">${entries.length} fiche${entries.length > 1 ? 's' : ''} prête${entries.length > 1 ? 's' : ''}</span>` : ''}
          ${auto ? '<button type="button" class="ghost" id="obsNext">Valider et passer au suivant</button>' : ''}
          <button type="button" class="primary" id="obsDone">${auto ? 'Terminer' : 'Valider la fiche'}</button>
        </div>`;
      const msg = root.querySelector('.obs-msg');
      keepDraft();
      root.querySelectorAll('[data-who]').forEach(b => b.onclick = () => {
        keepText(); const i = +b.dataset.who;
        // Auto-analyse : toucher un prénom déjà ✓ rouvre sa fiche pour la corriger (rien n'est perdu).
        if (auto && doneNames().has(i)) { const k = entries.findIndex(e => e.w.includes(i)); if (cur.w.length) entries.push(seal(cur)); cur = entries.splice(entries.findIndex(e => e.w.includes(i)), 1)[0] || blank(); cur.t0 = Date.now(); return draw(); }
        if (auto) cur.w = [i]; else cur.w = cur.w.includes(i) ? cur.w.filter(x => x !== i) : [...cur.w, i]; draw(); });
      root.querySelector('#obsText')?.addEventListener('input', () => { keepText(); keepDraft(); });
      root.querySelectorAll('[data-cnt]').forEach(b => b.onclick = () => { keepText(); const i = +b.dataset.cnt; cur.c[i] = Math.max(0, Math.min(99, cur.c[i] + +b.dataset.d)); draw(); });
      root.querySelectorAll('[data-star]').forEach(b => b.onclick = () => { keepText(); cur.s = +b.dataset.star; draw(); });
      root.querySelectorAll('[data-crit]').forEach(b => b.onclick = () => { keepText(); cur.r[+b.dataset.crit] = +b.dataset.lv; draw(); });
      root.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { keepText(); const i = +b.dataset.ch; cur.ch = cur.ch.includes(i) ? cur.ch.filter(x => x !== i) : [...cur.ch, i].slice(-2); draw(); });
      const valid = () => {
        keepText();
        if (!cur.w.length) { msg.textContent = auto ? 'Choisis ton prénom en haut.' : 'Touche le ou les prénoms de ceux qui ont tenu le rôle.'; return false; }
        const crit = tpl.criteria || [];
        if (crit.length && cur.r.some(x => x === null)) { msg.textContent = `Réponds à chaque ligne de « ${auto ? 'Je me juge' : 'Mon rôle'} ».`; return false; }
        // Toujours la même réponse : on demande une preuve, pour éviter de cliquer vite sans réfléchir.
        if (crit.length >= 3 && cur.r.every(x => x === cur.r[0])) {
          if (tpl.text && cur.t.length < 10) { msg.textContent = `Tu as mis la même réponse partout. Explique avec un exemple précis dans « ${tpl.text} ».`; root.querySelector('#obsText')?.focus(); return false; }
          if (!tpl.text && (tpl.choices || []).length && !cur.ch.length) { msg.textContent = `Tu as mis la même réponse partout. Choisis « ${tpl.choiceLabel} ».`; return false; }
        }
        if ((auto || p.kind === 'coach') && (tpl.choices || []).length && !cur.ch.length) { msg.textContent = `Choisis « ${tpl.choiceLabel} ».`; return false; }
        return true;
      };
      root.querySelector('#obsNext')?.addEventListener('click', () => { if (!valid()) return; entries.push(seal(cur)); cur = blank(); draw(); root.scrollIntoView?.({block: 'start'}); });
      root.querySelector('#obsDone').onclick = () => {
        const touched = cur.w.length || cur.c.some(Boolean) || cur.r.some(x => x !== null) || cur.s || cur.ch.length || cur.t;
        if (touched) { if (!valid()) return; entries.push(seal(cur)); }
        if (!entries.length) { msg.textContent = 'Remplis la fiche avant de terminer.'; return; }
        onDone({e: entries.map(e => { const {t0, ...x} = e; return {...x, r: x.r.map(v => v === null ? -1 : v)}; })});
      };
    }
    function keepText() { const t = root.querySelector('#obsText'); if (t) cur.t = t.value.trim().slice(0, 120); }
    draw();
  }
  window.ObsForm = {render, template, summary, details, DEFAULTS, LEVELS};
})();
