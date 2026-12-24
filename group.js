'use strict';
// Fiche de groupe sur l'appareil des élèves : ouverte par le QR code du prof, elle rend un QR code de tous les scores du groupe.
// Rien ne part sur Internet : la fiche arrive dans l'adresse (après « # ») et repart par le QR code.
(() => {
  const b64 = text => { let bin = ''; new TextEncoder().encode(text).forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = text => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
  const form = document.getElementById('form'), out = document.getElementById('result');
  let p = null;
  try { p = GroupForm.expand(JSON.parse(unb64(location.hash.slice(1)))); } catch {}
  if (!p || p.gf !== 1) { form.innerHTML = '<h1>Fiche de groupe</h1><p>Scanne le QR code que te montre ton professeur pour ouvrir la fiche de ton groupe.</p>'; return; }
  const KEY = 'terrain-connect-groupe-' + p.k + '-' + p.g;
  function show(result) {
    const code = 'TC1G.' + b64(JSON.stringify({k: p.k, g: p.g, d: Fiche.device(), r: result.r.map(x => x.i && /^m\d+$/.test(x.i) ? {...x, i: +x.i.slice(1)} : x)}));
    const q = qrcode(0, 'L'); q.addData(code); q.make();
    out.hidden = false; form.hidden = true;
    out.innerHTML = `<h2>Montre ce code au prof</h2><div class="qr">${q.createSvgTag({cellSize: 6, margin: 3, scalable: true})}</div>
      <p class="center">${p.title} · ${result.r.length} match${result.r.length > 1 ? 's' : ''}</p>
      <div class="actions">${CarnetEleve.button()}${Fiche.button()}<button type="button" class="ghost" id="again">Corriger la fiche</button></div>`;
    CarnetEleve.wire(out, () => ({title: p.title, text: carnetText(result)}));
    Fiche.wire(out, KEY, () => { out.hidden = true; form.hidden = false; GroupForm.render(form, p, done); });
    document.getElementById('again').onclick = () => { out.hidden = true; form.hidden = false; GroupForm.render(form, {...p, done: Object.fromEntries(result.r.filter(x => x.i).map(x => [x.i, x]))}, done); };
  }
  // Texte pour le carnet personnel de l'élève : tous les matchs du groupe avec leurs scores.
  function carnetText(result) {
    const name = i => { const t = p.teams[i]; return t ? t.n + (t.j.length > 1 && t.j.join(', ') !== t.n ? ' (' + t.j.join(', ') + ')' : '') : '?'; };
    const L = ['🏆 TERRAINCONNECT · ' + (p.sp === 'r' ? 'Raquette' : 'Sports collectifs'), p.title, CarnetEleve.today(), '', 'MATCHS'];
    result.r.forEach(x => { const m = x.i ? p.matches.find(y => y.id === x.i) : x; if (m) L.push('• ' + name(m.a) + '  ' + CarnetEleve.sets(x.s) + '  ' + name(m.b) + (x.u ? ' (match ajouté)' : '')); });
    return L.join('\n');
  }
  function done(result) { Fiche.save(KEY, result); show(result); }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (saved?.r?.length) show(saved); else { GroupForm.render(form, p, done); Fiche.offer(form.parentElement, KEY); }
})();
