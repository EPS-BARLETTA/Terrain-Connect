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
    const entries = [];
    let cur = blank();
    function blank() { return {w: [], c: (tpl.counters || []).map(() => 0), r: (tpl.criteria || []).map(() => null), s: 0, ch: [], t: ''}; }
    const doneNames = () => new Set(entries.flatMap(e => e.w));
    function draw() {
      const ctx = p.ctx || {}, pill = t => t ? `<span class="pill" style="--bg:${esc(t.c)};--fg:${esc(t.f)}">${esc(t.n)}</span>` : '';
      root.innerHTML = `
        <header class="obs-head"><h2>${esc(tpl.title)}</h2>
          <p>${ctx.tr ? 'Terrain ' + esc(ctx.tr) + ' · ' : ''}${ctx.ro ? 'Rotation ' + esc(ctx.ro) : ''}</p>
          ${ctx.a ? `<p class="versus">${pill(ctx.a)} <b>contre</b> ${pill(ctx.b)}</p>` : ''}
          ${p.about ? `<p class="obs-about">Tu observes : ${pill(p.about)}</p>` : ''}</header>
        <section class="obs-block"><h3>${auto ? 'Qui remplit ?' : 'Qui a tenu ce rôle ?'}</h3>
          <div class="chips">${p.who.map((name, i) => `<button type="button" data-who="${i}" aria-pressed="${cur.w.includes(i)}" ${auto && doneNames().has(i) ? 'disabled' : ''}>${esc(name)}${auto && doneNames().has(i) ? ' ✓' : ''}</button>`).join('')}</div></section>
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
      root.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { keepText(); const i = +b.dataset.who; if (auto) cur.w = [i]; else cur.w = cur.w.includes(i) ? cur.w.filter(x => x !== i) : [...cur.w, i]; draw(); });
      root.querySelectorAll('[data-cnt]').forEach(b => b.onclick = () => { keepText(); const i = +b.dataset.cnt; cur.c[i] = Math.max(0, Math.min(99, cur.c[i] + +b.dataset.d)); draw(); });
      root.querySelectorAll('[data-star]').forEach(b => b.onclick = () => { keepText(); cur.s = +b.dataset.star; draw(); });
      root.querySelectorAll('[data-crit]').forEach(b => b.onclick = () => { keepText(); cur.r[+b.dataset.crit] = +b.dataset.lv; draw(); });
      root.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { keepText(); const i = +b.dataset.ch; cur.ch = cur.ch.includes(i) ? cur.ch.filter(x => x !== i) : [...cur.ch, i].slice(-2); draw(); });
      const valid = () => { keepText(); if (!cur.w.length) { msg.textContent = auto ? 'Choisis ton prénom en haut.' : 'Touche le ou les prénoms de ceux qui ont tenu le rôle.'; return false; } return true; };
      root.querySelector('#obsNext')?.addEventListener('click', () => { if (!valid()) return; entries.push(cur); cur = blank(); draw(); root.scrollIntoView?.({block: 'start'}); });
      root.querySelector('#obsDone').onclick = () => {
        const touched = cur.w.length || cur.c.some(Boolean) || cur.r.some(x => x !== null) || cur.s || cur.ch.length || cur.t;
        if (touched) { if (!valid()) return; entries.push(cur); }
        if (!entries.length) { msg.textContent = 'Remplis la fiche avant de terminer.'; return; }
        onDone({e: entries.map(e => ({...e, r: e.r.map(x => x === null ? -1 : x)}))});
      };
    }
    function keepText() { const t = root.querySelector('#obsText'); if (t) cur.t = t.value.trim().slice(0, 120); }
    draw();
  }
  window.ObsForm = {render, template, summary, details, DEFAULTS, LEVELS};
})();
