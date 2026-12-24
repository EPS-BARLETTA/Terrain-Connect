'use strict';
// Fiche d'observation sur l'appareil de l'élève : ouverte par le QR code du prof, elle rend un QR code que le prof scanne.
// Rien ne part sur Internet : la fiche arrive dans l'adresse (après « # ») et repart par le QR code.
(() => {
  const b64 = text => { let bin = ''; new TextEncoder().encode(text).forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = text => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
  const form = document.getElementById('form'), out = document.getElementById('result');
  let p = null;
  try { p = JSON.parse(unb64(location.hash.slice(1))); } catch {}
  if (!p || p.o !== 1 || !p.k || p.m == null || !['arbitre', 'coach', 'auto'].includes(p.kind) || !Array.isArray(p.who) || !p.who.length) {
    form.innerHTML = `<h1>Fiche d’observation</h1><p>${location.hash.length > 1 ? 'Ce lien est incomplet. Rescanne le QR code que te montre ton professeur.' : 'Scanne le QR code que te montre ton professeur pour ouvrir ta fiche.'}</p>`; return;
  }
  p.who = p.who.map(x => String(x ?? ''));
  const KEY = 'terrain-connect-obs-' + p.k + '-' + p.m + '-' + p.kind + '-' + (p.side || ''), DRAFT = KEY + '-brouillon';
  p.tpl = ObsForm.template(p.sp, p.kind, p.tpl && typeof p.tpl === 'object' ? p.tpl : null);
  // Saisie en cours gardée à chaque appui : rien n'est perdu si l'iPad se met en veille ou si la page se ferme.
  const draftOn = q => ({...q, onDraft: d => Fiche.save(DRAFT, d)});
  const draft = () => { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } };
  function show(result) {
    const list = Fiche.codes('TC1O.', {k: p.k, m: p.m, kind: p.kind, side: p.side || ''}, 'e', result.e);
    out.hidden = false; form.hidden = true;
    out.innerHTML = `<h2>Montre ce code au prof</h2>${Fiche.qr(list)}
      <p class="center">${result.e.length} fiche${result.e.length > 1 ? 's' : ''} · ${p.tpl.title}</p>
      <div class="actions">${CarnetEleve.button()}${Fiche.button()}<button type="button" class="ghost" id="again">Corriger la fiche</button></div>`;
    Fiche.wireQr(out);
    CarnetEleve.wire(out, () => ({title: p.tpl.title, text: carnetText(result)}));
    Fiche.wire(out, KEY, () => { out.hidden = true; form.hidden = false; ObsForm.render(form, draftOn(p), done); });
    // Corriger : les fiches déjà remplies reviennent (avant, le formulaire repartait vide).
    document.getElementById('again').onclick = () => { out.hidden = true; form.hidden = false; ObsForm.render(form, draftOn({...p, done0: result.e}), done); };
  }
  // Texte pour le carnet personnel de l'élève : la fiche remplie, critère par critère.
  function carnetText(result) {
    const ctx = p.ctx || {}, L = ['📝 TERRAINCONNECT · ' + p.tpl.title, CarnetEleve.today()];
    if (ctx.tr || ctx.ro) L.push([ctx.tr ? 'Terrain ' + ctx.tr : '', ctx.ro ? 'rotation ' + ctx.ro : ''].filter(Boolean).join(' · '));
    if (ctx.a && ctx.b) L.push(ctx.a.n + ' contre ' + ctx.b.n);
    result.e.forEach(e => { L.push('', '👤 ' + ((e.w || []).map(i => p.who[i]).filter(Boolean).join(', ') || 'Fiche')); ObsForm.details(p.tpl, e).forEach(([l, v]) => L.push('• ' + l + ' : ' + v)); });
    return L.join('\n');
  }
  function done(result) { Fiche.save(KEY, result); try { localStorage.removeItem(DRAFT); } catch {} show(result); }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  try {
    if (Array.isArray(saved?.e) && saved.e.length) show(saved);
    else { ObsForm.render(form, draftOn({...p, draft: draft()}), done); Fiche.offer(form.parentElement, KEY); }
  } catch { try { localStorage.removeItem(DRAFT); } catch {} ObsForm.render(form, draftOn(p), done); }
})();
