'use strict';
// Fiche d'observation sur l'appareil de l'élève : ouverte par le QR code du prof, elle rend un QR code que le prof scanne.
// Rien ne part sur Internet : la fiche arrive dans l'adresse (après « # ») et repart par le QR code.
(() => {
  const b64 = text => { let bin = ''; new TextEncoder().encode(text).forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = text => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
  const form = document.getElementById('form'), out = document.getElementById('result');
  let p = null;
  try { p = JSON.parse(unb64(location.hash.slice(1))); } catch {}
  if (!p || p.o !== 1) { form.innerHTML = '<h1>Fiche d’observation</h1><p>Scanne le QR code que te montre ton professeur pour ouvrir ta fiche.</p>'; return; }
  const KEY = 'terrain-connect-obs-' + p.k + '-' + p.m + '-' + p.kind + '-' + (p.side || '');
  p.tpl = ObsForm.template(p.sp, p.kind, p.tpl);
  function show(result) {
    const code = 'TC1O.' + b64(JSON.stringify({k: p.k, m: p.m, kind: p.kind, side: p.side || '', e: result.e}));
    const q = qrcode(0, 'L'); q.addData(code); q.make();
    out.hidden = false; form.hidden = true;
    out.innerHTML = `<h2>Montre ce code au prof</h2><div class="qr">${q.createSvgTag({cellSize: 6, margin: 3, scalable: true})}</div>
      <p class="center">${result.e.length} fiche${result.e.length > 1 ? 's' : ''} · ${p.tpl.title}</p>
      <div class="actions">${CarnetEleve.button()}${Fiche.button()}<button type="button" class="ghost" id="again">Corriger la fiche</button></div>`;
    CarnetEleve.wire(out, () => ({title: p.tpl.title, text: carnetText(result)}));
    Fiche.wire(out, KEY, () => { out.hidden = true; form.hidden = false; ObsForm.render(form, p, done); });
    document.getElementById('again').onclick = () => { out.hidden = true; form.hidden = false; ObsForm.render(form, p, done); };
  }
  // Texte pour le carnet personnel de l'élève : la fiche remplie, critère par critère.
  function carnetText(result) {
    const ctx = p.ctx || {}, L = ['📝 TERRAINCONNECT · ' + p.tpl.title, CarnetEleve.today()];
    if (ctx.tr || ctx.ro) L.push([ctx.tr ? 'Terrain ' + ctx.tr : '', ctx.ro ? 'rotation ' + ctx.ro : ''].filter(Boolean).join(' · '));
    if (ctx.a && ctx.b) L.push(ctx.a.n + ' contre ' + ctx.b.n);
    result.e.forEach(e => { L.push('', '👤 ' + ((e.w || []).map(i => p.who[i]).filter(Boolean).join(', ') || 'Fiche')); ObsForm.details(p.tpl, e).forEach(([l, v]) => L.push('• ' + l + ' : ' + v)); });
    return L.join('\n');
  }
  function done(result) { Fiche.save(KEY, result); show(result); }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (saved?.e?.length) show(saved); else { ObsForm.render(form, p, done); Fiche.offer(form.parentElement, KEY); }
})();
