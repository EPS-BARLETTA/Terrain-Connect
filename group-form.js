'use strict';
// Fiche de groupe : les élèves d'une poule ou d'un terrain notent tous leurs matchs, puis rendent un seul QR code.
// Les noms viennent de l'appel (menus déroulants) : le QR transporte des numéros, jamais des noms tapés.
// Le même formulaire sert sur l'appareil des élèves (group.html) et sur l'iPad du prof (« Remplir ici »).
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const uid = () => Math.random().toString(36).slice(2, 8);
  // p = {title, sp ('r'|'c'), w (sets : 1, 2, -2 deux sets joués, 0 au temps), pt (points par set), rl (relais) ,
  //      teams: [{n, c, f, j: [noms]}], matches: [{id, a, b, tr, ro, rl}], add (ajout permis), done: {id: {s, rl}}}
  function rows(p) { return p.rl ? p.rl.length : p.sp === 'c' || p.w === 0 || p.w === 1 ? 1 : p.w === -2 ? 2 : 3; }
  function label(p, i) {
    if (p.rl) return p.rl[i].l + ' · jusqu’à ' + p.rl[i].to;
    if (p.sp === 'c') return 'Score';
    if (p.w === 0) return 'Score à la fin du temps';
    return 'Set ' + (i + 1) + (p.w === 2 && i === 2 ? ' (si 1 set partout)' : '');
  }
  // Un match est complet si sa dernière ligne utile a deux nombres ; en sets gagnants, il faut un vainqueur.
  function check(p, m) {
    const s = m.s.filter(x => x[0] !== '' && x[1] !== '' && x[0] != null && x[1] != null);
    if (!s.length) return 'vide';
    if (p.rl) { const last = m.s[m.s.length - 1]; if (last[0] === '' || last[1] === '' || last[0] == null || last[1] == null) return 'Note le score final (dernier relais).'; if (+last[0] === +last[1]) return 'Le score final ne peut pas être à égalité.'; return ''; }
    if (p.sp === 'r' && p.w > 0) {
      let a = 0, b = 0; s.forEach(x => { if (+x[0] > +x[1]) a++; else if (+x[1] > +x[0]) b++; });
      if (Math.max(a, b) < p.w) return p.w === 2 ? 'Il faut 2 sets gagnés par un joueur.' : 'Il faut un vainqueur.';
    }
    if (p.sp === 'r' && p.w === -2 && s.length < 2) return 'Les deux sets se jouent.';
    return '';
  }
  function render(root, p, onDone) {
    const list = p.matches.map(m => ({...m, s: (p.done?.[m.id]?.s || []).map(x => [...x]), rl: p.done?.[m.id]?.rl}));
    list.forEach(m => { while (m.s.length < rows(p)) m.s.push(['', '']); if (m.rl && p.rl) m.s = m.rl.map(x => [x[0] ?? '', x[1] ?? '']); });
    // Matchs ajoutés repris (« Corriger la fiche ») et brouillon gardé si la page se recharge (iPad en veille…).
    const pad = (s, rl) => { const rowsOut = (p.rl && rl ? rl : s || []).map(x => [x?.[0] ?? '', x?.[1] ?? ''].map(v => v === null ? '' : String(v))); while (rowsOut.length < rows(p)) rowsOut.push(['', '']); return rowsOut.slice(0, Math.max(rows(p), rowsOut.length)); };
    const added = (p.added0 || []).filter(x => x && x.u).map(x => ({u: String(x.u), a: x.a ?? '', b: x.b ?? '', s: pad(x.s, x.rl)}));
    if (p.draft && typeof p.draft === 'object') {
      (Array.isArray(p.draft.s) ? p.draft.s : []).forEach(d => { const m = Array.isArray(d) && list.find(x => x.id === d[0]); if (m && Array.isArray(d[1])) m.s = pad(d[1]); });
      if (Array.isArray(p.draft.added)) added.splice(0, added.length, ...p.draft.added.filter(x => x && x.u).map(x => ({u: String(x.u), a: x.a ?? '', b: x.b ?? '', s: pad(x.s)})));
    }
    const pill = i => { const t = p.teams[i]; return t ? `<span class="pill" style="--bg:${esc(t.c)};--fg:${esc(t.f)}">${esc(t.n)}</span>` : ''; };
    const who = i => p.teams[i]?.j.length > 1 ? `<small class="gm-who">${p.teams[i].j.map(esc).join(', ')}</small>` : '';
    function card(m, k, isNew) {
      return `<article class="gm ${check(p, m) === '' ? 'is-ok' : ''}" data-k="${k}" data-new="${isNew ? 1 : 0}">
        <header>${m.tr ? `<span>Terrain ${esc(m.tr)}${m.ro ? ' · rotation ' + esc(m.ro) : ''}</span>` : '<span>Match ajouté</span>'}${m.ar ? `<span class="gm-ar">🟨 Arbitre : ${esc(m.ar)}</span>` : ''}${isNew ? '<button type="button" class="ghost mini" data-del>Retirer</button>' : ''}</header>
        ${isNew ? `<div class="gm-pick">${['a', 'b'].map(side => `<select data-side="${side}" aria-label="${side === 'a' ? 'Premier' : 'Deuxième'} ${p.sp === 'r' && p.teams.every(t => t.j.length === 1) ? 'joueur' : 'équipe'}"><option value="">Choisir…</option>${p.teams.map((t, i) => `<option value="${i}" ${String(m[side]) === String(i) ? 'selected' : ''}>${esc(t.j.length === 1 ? t.j[0] : t.n + ' · ' + t.j.join(', '))}</option>`).join('')}</select>`).join('<b>contre</b>')}</div>`
          : `<div class="gm-vs"><div>${pill(m.a)}${who(m.a)}</div><b>contre</b><div>${pill(m.b)}${who(m.b)}</div></div>`}
        ${m.s.map((x, i) => `<div class="gm-row"><small>${esc(p.rl && m.rlx ? m.rlx[i] : label(p, i))}</small><input inputmode="numeric" pattern="[0-9]*" data-row="${i}" data-x="0" value="${esc(x[0])}" aria-label="Score"><span>–</span><input inputmode="numeric" pattern="[0-9]*" data-row="${i}" data-x="1" value="${esc(x[1])}" aria-label="Score"></div>`).join('')}
        <p class="gm-msg"></p>
      </article>`;
    }
    function draw() {
      root.innerHTML = `<header class="obs-head"><h2>${esc(p.title)}</h2><p>${p.matches.length} match${p.matches.length > 1 ? 's' : ''} prévu${p.matches.length > 1 ? 's' : ''}. Note chaque score, puis montre le code au prof.</p></header>
        <div class="gm-now" id="gmNow" role="status" hidden></div>
        <div class="gm-list">${list.map((m, k) => card(m, k, false)).join('')}${added.map((m, k) => card(m, k, true)).join('')}</div>
        ${p.add ? '<button type="button" class="ghost" id="gmAdd">+ Ajouter un match</button>' : ''}
        <p class="obs-msg" id="gmMsg" role="status"></p>
        <div class="actions tight"><span class="obs-count" id="gmCount"></span><button type="button" class="primary" id="gmDone">Terminer et afficher le code</button></div>`;
      const sync = () => {
        root.querySelectorAll('.gm').forEach(el => {
          const m = el.dataset.new === '1' ? added[+el.dataset.k] : list[+el.dataset.k];
          el.querySelectorAll('input[data-row]').forEach(inp => { m.s[+inp.dataset.row][+inp.dataset.x] = inp.value.replace(/\D/g, '').slice(0, 3); });
          el.querySelectorAll('select[data-side]').forEach(sel => { m[sel.dataset.side] = sel.value === '' ? '' : +sel.value; });
          el.classList.toggle('is-ok', check(p, m) === '' && (el.dataset.new !== '1' || (m.a !== '' && m.b !== '' && m.a !== m.b)));
        });
        const n = list.filter(m => check(p, m) === '').length + added.filter(m => check(p, m) === '').length;
        root.querySelector('#gmCount').textContent = `${n} match${n > 1 ? 's' : ''} noté${n > 1 ? 's' : ''}`;
        // « Maintenant / Ensuite » : les élèves savent qui joue et qui arbitre sans venir demander au prof.
        const todo = list.map((m, k) => [m, k]).filter(([m]) => check(p, m) === 'vide'), box = root.querySelector('#gmNow'), nm = i => p.teams[i]?.n || '?';
        root.querySelectorAll('.gm.is-now, .gm.is-next').forEach(el => el.classList.remove('is-now', 'is-next'));
        if (box) {
          box.hidden = list.length < 2 || !todo.length;
          if (todo.length) {
            const [now, next] = todo;
            box.innerHTML = `<p><b>▶ Maintenant :</b> ${esc(nm(now[0].a))} contre ${esc(nm(now[0].b))}${now[0].ar ? ` · arbitre ${esc(now[0].ar)}` : ''}</p>${next ? `<p><b>Ensuite :</b> ${esc(nm(next[0].a))} contre ${esc(nm(next[0].b))}${next[0].ar ? ` · arbitre ${esc(next[0].ar)}` : ''}</p>` : ''}`;
            root.querySelector(`.gm[data-k="${now[1]}"][data-new="0"]`)?.classList.add('is-now');
            if (next) root.querySelector(`.gm[data-k="${next[1]}"][data-new="0"]`)?.classList.add('is-next');
          }
        }
        p.onDraft?.({s: list.map(m => [m.id, m.s]), added});
      };
      root.querySelectorAll('input, select').forEach(x => x.addEventListener('input', sync));
      root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { sync(); added.splice(+b.closest('.gm').dataset.k, 1); draw(); });
      root.querySelector('#gmAdd')?.addEventListener('click', () => { sync(); added.push({u: uid(), a: '', b: '', s: Array.from({length: rows(p)}, () => ['', ''])}); draw(); root.querySelector('.gm:last-of-type select')?.focus(); });
      root.querySelector('#gmDone').onclick = () => {
        sync();
        const msg = root.querySelector('#gmMsg');
        root.querySelectorAll('.gm-msg').forEach(x => { x.textContent = ''; });
        let bad = false;
        [...list.map((m, k) => [m, k, false]), ...added.map((m, k) => [m, k, true])].forEach(([m, k, isNew]) => {
          const el = root.querySelector(`.gm[data-k="${k}"][data-new="${isNew ? 1 : 0}"]`), c = check(p, m);
          if (isNew && (m.a === '' || m.b === '' || m.a === m.b)) { el.querySelector('.gm-msg').textContent = 'Choisis deux adversaires différents.'; bad = true; return; }
          if (c && c !== 'vide') { el.querySelector('.gm-msg').textContent = c; bad = true; }
          if (c === 'vide' && isNew) { el.querySelector('.gm-msg').textContent = 'Note le score ou retire ce match.'; bad = true; }
        });
        if (bad) { msg.textContent = 'Corrige les matchs signalés en rouge.'; return; }
        const missing = list.filter(m => check(p, m) === 'vide').length;
        if (missing && !confirm(`${missing} match${missing > 1 ? 's' : ''} sans score. Afficher quand même le code ?`)) return;
        const num = x => x === '' || x == null ? null : +x;
        const out = list.filter(m => check(p, m) === '').map(m => ({i: m.id, s: p.rl ? [[num(m.s.at(-1)[0]), num(m.s.at(-1)[1])]] : m.s.filter(x => x[0] !== '' && x[1] !== '').map(x => [+x[0], +x[1]]), ...(p.rl ? {rl: m.s.map(x => [num(x[0]), num(x[1])])} : {})}))
          .concat(added.map(m => ({u: m.u, a: m.a, b: m.b, s: p.rl ? [[num(m.s.at(-1)[0]), num(m.s.at(-1)[1])]] : m.s.filter(x => x[0] !== '' && x[1] !== '').map(x => [+x[0], +x[1]]), ...(p.rl ? {rl: m.s.map(x => [num(x[0]), num(x[1])])} : {})})));
        if (!out.length) { msg.textContent = 'Aucun score à envoyer.'; return; }
        onDone({r: out});
      };
      sync();
    }
    // Les libellés des relais avec les noms (matchs prévus).
    list.forEach(m => { if (p.rl && m.rl === undefined && m.rlx === undefined && p.matches.find(x => x.id === m.id)?.rlx) m.rlx = p.matches.find(x => x.id === m.id).rlx; });
    draw();
  }
  // QR allégé (gf: 2) : équipes et matchs en tableaux, couleur du texte recalculée, noms courts.
  // Les anciens QR (gf: 1) restent lisibles.
  const ink = hex => { const v = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16), r = v >> 16 & 255, g = v >> 8 & 255, b = v & 255; return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#13202c' : '#ffffff'; };
  function expand(p) {
    if (!p || p.gf !== 2) return p;
    return {gf: 1, k: p.k, g: p.g, title: p.ti, sp: p.sp, w: p.w, pt: p.pt, ...(p.rl ? {rl: p.rl.map(x => ({to: x[0], l: x[1]}))} : {}), add: !!p.ad,
      teams: p.T.map(x => ({n: x[0], c: '#' + x[1], f: ink(x[1]), j: x[2] || [x[0]]})),
      matches: p.M.map(x => ({id: typeof x[0] === 'number' ? 'm' + x[0] : x[0], a: x[1], b: x[2], tr: x[3], ro: x[4], ...(Array.isArray(x[5]) ? {rlx: x[5]} : {}), ...(typeof x[6] === 'string' ? {ar: x[6]} : {})}))};
  }
  function compact(p) {
    return {gf: 2, k: p.k, g: p.g, ti: p.title, sp: p.sp, w: p.w, pt: p.pt, ...(p.rl ? {rl: p.rl.map(x => [x.to, x.l])} : {}), ad: p.add ? 1 : 0,
      T: p.teams.map(x => { const solo = x.j.length === 1 && x.j[0] === x.n; return solo ? [x.n, x.c.replace('#', '')] : [x.n, x.c.replace('#', ''), x.j]; }),
      M: p.matches.map(m => { const id = /^m\d+$/.test(m.id) ? +m.id.slice(1) : m.id, row = [id, m.a, m.b, m.tr, m.ro]; if (m.rlx || m.ar) row.push(m.rlx || 0); if (m.ar) row.push(m.ar); return row; })};
  }
  window.GroupForm = {render, expand, compact};
})();
