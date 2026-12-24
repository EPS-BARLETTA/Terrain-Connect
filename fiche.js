'use strict';
// Remise à zéro des fiches élèves (marque, observation, groupe) sur l'appareil des élèves.
// Après le scan du prof, un bouton vide la fiche pour le groupe suivant.
// Les fiches oubliées sont aussi vidées toutes seules au bout de 3 jours.
window.Fiche = (() => {
  const PREFIX = /^terrain-connect-(marque|obs|groupe)-/, OLD = 3 * 24 * 3600 * 1000, TRASH = 10 * 60 * 1000, BIN = '-corbeille';
  function clean() {
    try {
      const now = Date.now();
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (!PREFIX.test(key)) continue;
        let v = null;
        try { v = JSON.parse(localStorage.getItem(key)); } catch {}
        if (!v || typeof v !== 'object') { localStorage.removeItem(key); continue; }
        if (key.endsWith(BIN)) { if (!v.gone || now - v.gone > TRASH) localStorage.removeItem(key); continue; }
        if (!v.t) { v.t = now; localStorage.setItem(key, JSON.stringify(v)); }
        else if (now - v.t > OLD) localStorage.removeItem(key);
      }
    } catch {}
  }
  const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify({...value, t: Date.now()})); } catch {} };
  const button = () => '<button type="button" class="primary" id="ficheReset">✓ Le prof a scanné · vider la fiche</button>';
  // Branche le bouton : demande confirmation, efface, puis montre l'écran « fiche transmise ».
  function wire(root, key, again) {
    const b = root.querySelector('#ficheReset');
    if (!b) return;
    b.onclick = () => {
      if (!confirm('Le prof a bien scanné ton code ?\nLa fiche sera vidée sur cet appareil.')) return;
      // La fiche vidée reste récupérable 10 minutes (si on a appuyé avant le scan du prof).
      try { const v = localStorage.getItem(key); if (v) localStorage.setItem(key + BIN, JSON.stringify({gone: Date.now(), v})); localStorage.removeItem(key); } catch {}
      root.hidden = false;
      root.innerHTML = `<section class="${root.classList.contains('card') ? '' : 'card '}center fiche-sent">
        <h2>✓ Fiche transmise</h2>
        <p>Le prof a tes résultats. La fiche est vide, l’appareil peut passer au groupe suivant.</p>
        <div class="actions"><button type="button" class="ghost" id="ficheBack">↶ Récupérer la fiche</button><button type="button" class="primary" id="ficheAgain">Remplir une nouvelle fiche</button></div>
        <p class="hint">Tu t’es trompé ? « Récupérer la fiche » marche pendant 10 minutes.</p>
      </section>`;
      root.querySelector('#ficheAgain').onclick = again;
      root.querySelector('#ficheBack').onclick = () => recover(key);
      window.scrollTo({top: 0});
    };
  }
  // Remet la fiche vidée (moins de 10 minutes) et rouvre la page avec son code.
  function recover(key) {
    try {
      const b = JSON.parse(localStorage.getItem(key + BIN));
      if (!b || Date.now() - b.gone > TRASH) { alert('Trop tard : la fiche a été vidée il y a plus de 10 minutes.'); return; }
      localStorage.setItem(key, b.v); localStorage.removeItem(key + BIN);
    } catch { return; }
    location.reload();
  }
  // Fiche vide à l'ouverture alors qu'une fiche vient d'être vidée ici : on propose de la récupérer.
  function offer(root, key) {
    let b = null;
    try { b = JSON.parse(localStorage.getItem(key + BIN)); } catch {}
    if (!b || Date.now() - b.gone > TRASH || root.querySelector('.fiche-back')) return;
    const bar = Object.assign(document.createElement('div'), {className: 'fiche-back'});
    bar.innerHTML = '<span>Une fiche vient d’être vidée sur cet iPad.</span><button type="button" class="ghost">↶ La récupérer</button>';
    bar.querySelector('button').onclick = () => recover(key);
    root.prepend(bar);
  }
  // Numéro de cet iPad (au hasard, sans rien sur l'élève) : le prof voit si deux iPad ont rempli la même fiche.
  function device() {
    try { let d = localStorage.getItem('terrain-connect-appareil'); if (!d) { d = Math.random().toString(36).slice(2, 8); localStorage.setItem('terrain-connect-appareil', d); } return d; } catch { return ''; }
  }
  // Code trop chargé (beaucoup de fiches ou de matchs) : on le coupe en plusieurs QR plus faciles à scanner.
  const b64 = text => { let bin = ''; new TextEncoder().encode(text).forEach(c => { bin += String.fromCharCode(c); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  function codes(prefix, base, key, items, max = 1100) {
    const enc = o => prefix + b64(JSON.stringify(o)), all = enc({...base, [key]: items});
    if (all.length <= max || items.length < 2) return [all];
    const parts = []; let chunk = [];
    for (const it of items) { const next = [...chunk, it]; if (chunk.length && enc({...base, [key]: next, pt: [9, 9]}).length > max) { parts.push(chunk); chunk = [it]; } else chunk = next; }
    if (chunk.length) parts.push(chunk);
    return parts.map((c, i) => enc({...base, [key]: c, pt: [i + 1, parts.length]}));
  }
  function svg(code) {
    try { const q = qrcode(0, 'L'); q.addData(code); q.make(); return q.createSvgTag({cellSize: 6, margin: 3, scalable: true}); }
    catch { return '<p class="warn">Code trop long. Appelle le prof : il peut noter les scores sur son iPad.</p>'; }
  }
  // Un ou plusieurs QR, avec « Code suivant » quand il y en a plusieurs.
  function qr(list) {
    if (list.length === 1) return `<div class="qr">${svg(list[0])}</div>`;
    return `<p class="qr-parts">Montre les <b>${list.length} codes</b> au prof, l’un après l’autre.</p>${list.map((c, i) => `<div class="qr-part" data-part="${i}" ${i ? 'hidden' : ''}><p class="center"><b>Code ${i + 1} / ${list.length}</b></p><div class="qr">${svg(c)}</div>
      <div class="actions tight">${i ? `<button type="button" class="ghost" data-go="${i - 1}">← Code ${i}</button>` : ''}${i < list.length - 1 ? `<button type="button" class="primary" data-go="${i + 1}">Code ${i + 2} →</button>` : ''}</div></div>`).join('')}`;
  }
  function wireQr(root) { root.querySelectorAll('[data-go]').forEach(b => b.onclick = () => root.querySelectorAll('.qr-part').forEach(x => { x.hidden = x.dataset.part !== b.dataset.go; })); }
  clean();
  return {clean, save, button, wire, offer, recover, device, codes, qr, wireQr};
})();
