'use strict';
// Fiche de groupe sur l'appareil des élèves : ouverte par le QR code du prof, elle rend un QR code de tous les scores du groupe.
// Rien ne part sur Internet : la fiche arrive dans l'adresse (après « # ») et repart par le QR code.
(() => {
  const b64 = text => { let bin = ''; new TextEncoder().encode(text).forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = text => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
  const form = document.getElementById('form'), out = document.getElementById('result');
  let p = null;
  try { p = GroupForm.expand(JSON.parse(unb64(location.hash.slice(1)))); } catch {}
  // Lien abîmé ou incomplet : un message clair plutôt qu'une page blanche.
  const okTeam = t => t && typeof t.n === 'string' && Array.isArray(t.j);
  const okMatch = m => m && m.id != null && Number.isInteger(m.a) && Number.isInteger(m.b) && p.teams[m.a] && p.teams[m.b];
  if (!p || p.gf !== 1 || !p.k || !p.g || !Array.isArray(p.teams) || !Array.isArray(p.matches) || !p.teams.every(okTeam) || !p.matches.every(okMatch)) {
    form.innerHTML = `<h1>Fiche de groupe</h1><p>${location.hash.length > 1 ? 'Ce lien est incomplet. Rescanne le QR code que te montre ton professeur.' : 'Scanne le QR code que te montre ton professeur pour ouvrir la fiche de ton groupe.'}</p>`; return;
  }
  p.title = String(p.title || 'Fiche de groupe');
  const KEY = 'terrain-connect-groupe-' + p.k + '-' + p.g, DRAFT = KEY + '-brouillon';
  // Saisie en cours gardée à chaque chiffre tapé : rien n'est perdu si l'iPad se met en veille ou si la page se ferme.
  const draftOn = q => ({...q, onDraft: d => Fiche.save(DRAFT, d)});
  const draft = () => { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } };
  function show(result) {
    const list = Fiche.codes('TC1G.', {k: p.k, g: p.g, d: Fiche.device()}, 'r', result.r.map(x => x.i && /^m\d+$/.test(x.i) ? {...x, i: +x.i.slice(1)} : x));
    out.hidden = false; form.hidden = true;
    out.innerHTML = `<h2>Montre ce code au prof</h2>${Fiche.qr(list)}
      <p class="center">${p.title} · ${result.r.length} match${result.r.length > 1 ? 's' : ''}</p>
      <div class="actions">${CarnetEleve.button()}${Fiche.button()}<button type="button" class="ghost" id="again">Corriger la fiche</button></div>`;
    Fiche.wireQr(out);
    CarnetEleve.wire(out, () => ({title: p.title, text: carnetText(result)}));
    Fiche.wire(out, KEY, () => { out.hidden = true; form.hidden = false; GroupForm.render(form, draftOn(p), done); });
    // Corriger : la fiche revient avec tous ses scores, matchs ajoutés compris.
    document.getElementById('again').onclick = () => { out.hidden = true; form.hidden = false; GroupForm.render(form, draftOn({...p, done: Object.fromEntries(result.r.filter(x => x.i).map(x => [x.i, x])), added0: result.r.filter(x => x.u)}), done); };
  }
  // Texte pour le carnet personnel de l'élève : tous les matchs du groupe avec leurs scores.
  function carnetText(result) {
    const name = i => { const t = p.teams[i]; return t ? t.n + (t.j.length > 1 && t.j.join(', ') !== t.n ? ' (' + t.j.join(', ') + ')' : '') : '?'; };
    const L = ['🏆 TERRAINCONNECT · ' + (p.sp === 'r' ? 'Raquette' : 'Sports collectifs'), p.title, CarnetEleve.today(), '', 'MATCHS'];
    result.r.forEach(x => { const m = x.i ? p.matches.find(y => y.id === x.i) : x; if (m) L.push('• ' + name(m.a) + '  ' + CarnetEleve.sets(x.s) + '  ' + name(m.b) + (x.u ? ' (match ajouté)' : '')); });
    return L.join('\n');
  }
  function done(result) { Fiche.save(KEY, result); try { localStorage.removeItem(DRAFT); } catch {} show(result); }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  try {
    if (Array.isArray(saved?.r) && saved.r.length) show(saved);
    else { GroupForm.render(form, draftOn({...p, draft: draft()}), done); Fiche.offer(form.parentElement, KEY); }
  } catch { try { localStorage.removeItem(DRAFT); } catch {} GroupForm.render(form, draftOn(p), done); }
})();
