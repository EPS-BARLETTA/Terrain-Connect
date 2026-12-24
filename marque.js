'use strict';
// Fiche de marque de l'élève : ouverte par le QR code du prof, elle note un match puis rend un QR code du résultat.
// Rien ne part sur Internet : le match arrive dans l'adresse (après « # ») et le résultat repart par le QR code.
(() => {
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const b64 = text => { let bin = ''; new TextEncoder().encode(text).forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = text => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
  const root = $('#sheet');

  let match = null;
  try { match = JSON.parse(unb64(location.hash.slice(1))); } catch {}
  // Lien abîmé ou incomplet : un message clair plutôt qu'une page blanche.
  const side = t => t && typeof t === 'object' ? {n: String(t.n || 'Équipe'), c: String(t.c || '#5b6b7a'), f: String(t.f || '#ffffff'), j: Array.isArray(t.j) ? t.j.map(x => String(x ?? '')) : []} : null;
  if (match && match.v === 1) { match.a = side(match.a); match.b = side(match.b); match.p = +match.p > 0 ? +match.p : 11; if (![0, 1, 2, 3, -2].includes(match.w)) match.w = 1; }
  if (!match || match.v !== 1 || !match.k || match.m == null || !match.a || !match.b) {
    root.innerHTML = `<section class="card center"><h1>Fiche de marque</h1><p>${location.hash.length > 1 ? 'Ce lien est incomplet. Rescanne le QR code que te montre ton professeur.' : 'Scanne le QR code que te montre ton professeur pour ouvrir le match.'}</p></section>`;
    return;
  }
  const racket = match.t === 'r', KEY = 'terrain-connect-marque-' + match.k + '-' + match.m;
  const blank = () => ({sets: [[0, 0]], pa: {}, pb: {}, undo: [], done: false, seg: 0, rl: []});
  // Ronde italienne : un seul score cumulé, en relais (simple J2, simple J1, double).
  const relay = Array.isArray(match.rl) && match.rl.length ? match.rl : null;
  let s;
  try { s = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch { s = blank(); }
  if (!s || !Array.isArray(s.sets) || !s.sets.length || !Array.isArray(s.undo)) s = {...blank(), ...(s && typeof s === 'object' ? s : {}), sets: Array.isArray(s?.sets) && s.sets.length ? s.sets : [[0, 0]], undo: Array.isArray(s?.undo) ? s.undo : []};
  const keep = () => Fiche.save(KEY, s);
  const cur = () => s.sets[s.sets.length - 1];
  const won = side => s.sets.filter((x, i) => (i < s.sets.length - 1 || setOver(x)) && x[side] > x[1 - side]).length;
  const setOver = x => Math.max(x[0], x[1]) >= match.p && Math.abs(x[0] - x[1]) >= 2;

  function add(side, player, d = 1) {
    if (s.done) return;
    const x = cur();
    if (d < 0 && x[side] === 0) return;
    s.undo.push(JSON.stringify({sets: s.sets, pa: s.pa, pb: s.pb, seg: s.seg, rl: s.rl}));
    s.undo = s.undo.slice(-60);
    x[side] += d;
    if (player !== undefined) { const map = side ? s.pb : s.pa; map[player] = Math.max(0, (map[player] || 0) + d); }
    navigator.vibrate?.(15);
    keep(); draw();
  }
  function undo() {
    const last = s.undo.pop();
    if (!last) return;
    Object.assign(s, JSON.parse(last)); keep(); draw();
  }

  function draw() {
    const x = cur(), sides = [match.a, match.b];
    const seg = relay?.[s.seg || 0], segOver = relay && Math.max(x[0], x[1]) >= seg.to, lastSeg = relay && (s.seg || 0) === relay.length - 1;
    // Match au temps (w = 0) : un seul score, fin à la main. Deux sets joués (w = -2) : les deux sets se jouent.
    const timed = match.w === 0, twoPlayed = match.w === -2;
    const over = !relay && racket && !timed && setOver(x) && !(twoPlayed && s.sets.length >= 2);
    const finished = relay ? segOver && lastSeg : timed ? false : twoPlayed ? s.sets.length === 2 && setOver(x) : racket && (won(0) >= match.w || won(1) >= match.w);
    root.innerHTML = `
      <header class="marque-head"><b>Terrain ${esc(match.tr)}</b><span>Rotation ${esc(match.ro)}</span>${match.ar ? `<span>Arbitre : ${esc(match.ar)}</span>` : ''}</header>
      ${relay ? `<p class="sets-line">${relay.map((r, i) => `<span class="${i === (s.seg || 0) ? 'is-current' : ''}">${i + 1}. ${r.l}${r.pa ? ` · ${r.pa} – ${r.pb}` : ''} · jusqu’à ${r.to}${s.rl?.[i] ? ` ✓ ${s.rl[i][0]}–${s.rl[i][1]}` : ''}</span>`).join('')}</p>` : racket ? `<p class="sets-line">${s.sets.map((y, i) => `<span class="${i === s.sets.length - 1 ? 'is-current' : ''}">Set ${i + 1} : ${y[0]}–${y[1]}</span>`).join('')}</p>` : ''}
      <div class="board">${sides.map((t, side) => `
        <section class="half" style="--bg:${esc(t.c)};--fg:${esc(t.f)}">
          <h2>${esc(t.n)}</h2>
          <button type="button" class="tap" data-side="${side}" aria-label="Un point pour ${esc(t.n)}" ${s.done ? 'disabled' : ''}><output>${x[side]}</output><small>${s.done ? '' : 'touche pour +1'}</small></button>
          ${relay || timed ? '' : racket ? `<p class="won">${won(side)} set${won(side) > 1 ? 's' : ''} gagné${won(side) > 1 ? 's' : ''}</p>` : `
          <div class="scorers">${t.j.map((name, i) => `<button type="button" data-side="${side}" data-player="${i}" ${s.done ? 'disabled' : ''}>${esc(name)}<b>${(side ? s.pb : s.pa)[i] || ''}</b></button>`).join('')}</div>`}
          <button type="button" class="minus" data-side="${side}" data-d="-1" ${s.done ? 'disabled' : ''}>−1</button>
        </section>`).join('')}</div>
      ${racket ? '' : '<p class="hint center">Touche le prénom de l’élève qui marque : le point compte pour lui et pour son équipe.</p>'}
      ${relay && segOver && !lastSeg && !s.done ? `<div class="banner">Fin du relais ${(s.seg || 0) + 1} · ${x[0]}–${x[1]} <button type="button" class="primary" id="nextSeg">Relais suivant : ${relay[(s.seg || 0) + 1].l}</button></div>` : ''}
      ${over && !finished && !s.done ? `<div class="banner">Set gagné par <b>${esc(sides[x[0] > x[1] ? 0 : 1].n)}</b> <button type="button" class="primary" id="nextSet">Set suivant</button></div>` : ''}
      <div class="actions tight">
        <button type="button" class="ghost" id="undo" ${s.undo.length && !s.done ? '' : 'disabled'}>↶ Annuler</button>
        ${s.done ? '<button type="button" class="ghost" id="reopen">Reprendre la marque</button>' : `<button type="button" class="primary" id="finish">${finished ? '✓ Match terminé' : 'Terminer le match'}</button>`}
      </div>
      ${s.done ? result() : ''}`;
    root.querySelectorAll('.tap').forEach(b => b.onclick = () => add(+b.dataset.side));
    root.querySelectorAll('[data-player]').forEach(b => b.onclick = () => add(+b.dataset.side, +b.dataset.player));
    root.querySelectorAll('.minus').forEach(b => b.onclick = () => add(+b.dataset.side, undefined, -1));
    $('#undo')?.addEventListener('click', undo);
    $('#nextSet')?.addEventListener('click', () => { s.sets.push([0, 0]); keep(); draw(); });
    $('#nextSeg')?.addEventListener('click', () => { s.undo.push(JSON.stringify({sets: s.sets, pa: s.pa, pb: s.pb, seg: s.seg, rl: s.rl})); s.rl = [...(s.rl || [])]; s.rl[s.seg || 0] = [...cur()]; s.seg = (s.seg || 0) + 1; keep(); draw(); });
    $('#finish')?.addEventListener('click', () => {
      if (!confirm('Le match est terminé ? Tu vas montrer le résultat au prof.')) return;
      // Un set commencé à 0–0 n'est pas compté.
      if (!relay && s.sets.length > 1 && cur()[0] + cur()[1] === 0) s.sets.pop();
      if (relay) { s.rl = [...(s.rl || [])]; s.rl[s.seg || 0] = [...cur()]; }
      s.done = true; keep(); draw(); window.scrollTo({top: document.body.scrollHeight, behavior: 'smooth'});
    });
    $('#reopen')?.addEventListener('click', () => { s.done = false; keep(); draw(); });
    Fiche.wire(root, KEY, () => { s = blank(); draw(); });
    CarnetEleve.wire(root, () => ({title: 'Terrain ' + match.tr, text: carnetText()}));
  }
  // Texte pour le carnet personnel de l'élève : le score, et qui a marqué en sport collectif.
  function carnetText() {
    const L = ['🏆 TERRAINCONNECT · Fiche de marque', CarnetEleve.today(), `Terrain ${match.tr} · rotation ${match.ro}`, '', `${match.a.n}  ${CarnetEleve.sets(s.sets)}  ${match.b.n}`];
    if (relay) relay.forEach((r, i) => s.rl?.[i] && L.push(`• ${r.l} : ${s.rl[i][0]}–${s.rl[i][1]}`));
    [[match.a, s.pa], [match.b, s.pb]].forEach(([t, pts]) => { const who = Object.entries(pts || {}).filter(([, n]) => n > 0).map(([i, n]) => `${t.j?.[i] || '?'} ${n}`); if (who.length) L.push(`Points ${t.n} : ${who.join(', ')}`); });
    return L.join('\n');
  }
  function result() {
    const payload = 'TC1.' + b64(JSON.stringify({k: match.k, m: match.m, s: s.sets, pa: s.pa, pb: s.pb, ...(relay ? {rl: relay.map((_, i) => s.rl?.[i] || null).map(x => x || [null, null])} : {})}));
    const q = qrcode(0, 'M'); q.addData(payload); q.make();
    return `<section class="card result">
      <h2>Montre ce code au prof</h2>
      <div class="qr">${q.createSvgTag({cellSize: 8, margin: 3, scalable: true})}</div>
      <p class="center"><b>${esc(match.a.n)}</b> ${s.sets.map(y => `${y[0]}–${y[1]}`).join(' · ')} <b>${esc(match.b.n)}</b></p>
      <div class="actions">${CarnetEleve.button()}${Fiche.button()}</div>
    </section>`;
  }
  draw();
  if (!s.done && !s.undo.length) Fiche.offer(root.parentElement, KEY);
})();
