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
  if (!match || match.v !== 1) {
    root.innerHTML = '<section class="card center"><h1>Fiche de marque</h1><p>Scanne le QR code que te montre ton professeur pour ouvrir le match.</p></section>';
    return;
  }
  const racket = match.t === 'r', KEY = 'terrain-connect-marque-' + match.k + '-' + match.m;
  const blank = () => ({sets: [[0, 0]], pa: {}, pb: {}, undo: [], done: false});
  let s;
  try { s = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch { s = blank(); }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
  const cur = () => s.sets[s.sets.length - 1];
  const won = side => s.sets.filter((x, i) => (i < s.sets.length - 1 || setOver(x)) && x[side] > x[1 - side]).length;
  const setOver = x => Math.max(x[0], x[1]) >= match.p && Math.abs(x[0] - x[1]) >= 2;

  function add(side, player, d = 1) {
    if (s.done) return;
    const x = cur();
    if (d < 0 && x[side] === 0) return;
    s.undo.push(JSON.stringify({sets: s.sets, pa: s.pa, pb: s.pb}));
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
    const over = racket && setOver(x), finished = racket && (won(0) >= match.w || won(1) >= match.w);
    root.innerHTML = `
      <header class="marque-head"><b>Terrain ${esc(match.tr)}</b><span>Rotation ${esc(match.ro)}</span>${match.ar ? `<span>Arbitre : ${esc(match.ar)}</span>` : ''}</header>
      ${racket ? `<p class="sets-line">${s.sets.map((y, i) => `<span class="${i === s.sets.length - 1 ? 'is-current' : ''}">Set ${i + 1} : ${y[0]}–${y[1]}</span>`).join('')}</p>` : ''}
      <div class="board">${sides.map((t, side) => `
        <section class="half" style="--bg:${esc(t.c)};--fg:${esc(t.f)}">
          <h2>${esc(t.n)}</h2>
          <button type="button" class="tap" data-side="${side}" aria-label="Un point pour ${esc(t.n)}" ${s.done ? 'disabled' : ''}><output>${x[side]}</output><small>${s.done ? '' : 'touche pour +1'}</small></button>
          ${racket ? `<p class="won">${won(side)} set${won(side) > 1 ? 's' : ''} gagné${won(side) > 1 ? 's' : ''}</p>` : `
          <div class="scorers">${t.j.map((name, i) => `<button type="button" data-side="${side}" data-player="${i}" ${s.done ? 'disabled' : ''}>${esc(name)}<b>${(side ? s.pb : s.pa)[i] || ''}</b></button>`).join('')}</div>`}
          <button type="button" class="minus" data-side="${side}" data-d="-1" ${s.done ? 'disabled' : ''}>−1</button>
        </section>`).join('')}</div>
      ${racket ? '' : '<p class="hint center">Touche le prénom de l’élève qui marque : le point compte pour lui et pour son équipe.</p>'}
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
    $('#finish')?.addEventListener('click', () => {
      if (!confirm('Le match est terminé ? Tu vas montrer le résultat au prof.')) return;
      // Un set commencé à 0–0 n'est pas compté.
      if (s.sets.length > 1 && cur()[0] + cur()[1] === 0) s.sets.pop();
      s.done = true; keep(); draw(); window.scrollTo({top: document.body.scrollHeight, behavior: 'smooth'});
    });
    $('#reopen')?.addEventListener('click', () => { s.done = false; keep(); draw(); });
  }
  function result() {
    const payload = 'TC1.' + b64(JSON.stringify({k: match.k, m: match.m, s: s.sets, pa: s.pa, pb: s.pb}));
    const q = qrcode(0, 'M'); q.addData(payload); q.make();
    return `<section class="card result">
      <h2>Montre ce code au prof</h2>
      <div class="qr">${q.createSvgTag({cellSize: 8, margin: 3, scalable: true})}</div>
      <p class="center"><b>${esc(match.a.n)}</b> ${s.sets.map(y => `${y[0]}–${y[1]}`).join(' · ')} <b>${esc(match.b.n)}</b></p>
    </section>`;
  }
  draw();
})();
