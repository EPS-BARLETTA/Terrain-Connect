'use strict';
// « Enregistrer dans mon carnet » : comme dans les autres applis EPS, l'élève garde ses résultats
// dans son carnet d'entraînement personnel (copie + ouverture du carnet, ou fichier {html, text} à importer).
// Rien ne part sur Internet : le texte va dans le presse-papiers ou dans un fichier sur l'appareil.
window.CarnetEleve = (() => {
  const CARNET_URL = 'https://carnetentrainementv2.vercel.app/';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const safe = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
  let toastTimer = 0;
  function toast(text) {
    let t = document.getElementById('ceToast');
    if (!t) { t = Object.assign(document.createElement('div'), {id: 'ceToast', className: 'toast'}); t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }
  // Copie synchrone : sur iPad, il faut copier AVANT d'ouvrir le carnet, sinon Safari refuse.
  function copySync(text) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;';
    document.body.appendChild(ta);
    let ok = false;
    try { ta.focus(); ta.select(); ta.setSelectionRange(0, text.length); ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove(); window.getSelection?.()?.removeAllRanges();
    return ok;
  }
  function file(text, title) {
    const html = text.split(/\r?\n/).map(l => '<div>' + (esc(l) || '<br>') + '</div>').join('');
    const name = 'TerrainConnect_' + (safe(title) || 'seance') + '_' + new Date().toISOString().slice(0, 10) + '.json';
    const content = JSON.stringify({html, text}, null, 2);
    try { return new File([content], name, {type: 'application/json'}); } catch { const b = new Blob([content], {type: 'application/json'}); b.name = name; return b; }
  }
  function download(f) {
    const url = URL.createObjectURL(f), a = Object.assign(document.createElement('a'), {href: url, download: f.name});
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  const button = () => '<button type="button" class="btn-carnet" id="ceOpen">📒 Enregistrer dans mon carnet</button>';
  // build() rend {title, text} au moment du clic, pour avoir les derniers scores.
  function wire(root, build) {
    const b = root.querySelector('#ceOpen');
    if (!b) return;
    b.onclick = () => {
      const {title, text} = build();
      let d = document.getElementById('ceDialog');
      if (!d) { d = document.createElement('dialog'); d.id = 'ceDialog'; d.className = 'ce-dialog'; document.body.appendChild(d); }
      d.innerHTML = `<h2>📒 Mon carnet de suivi</h2><p class="hint">Choisis selon la tablette utilisée.</p>
        <button type="button" class="choice" data-ce="open"><b>📱 J’ai ma tablette</b><span>Mes résultats sont copiés, puis mon carnet s’ouvre : je les colle dans ma séance.</span></button>
        <button type="button" class="choice" data-ce="file"><b>💾 Je n’ai pas ma tablette</b><span>J’enregistre un fichier à importer plus tard dans mon carnet (bouton « Importer »).</span></button>
        <button type="button" class="choice" data-ce="share"><b>📤 Envoyer le fichier</b><span>AirDrop, Messages, mail… vers ma propre tablette.</span></button>
        <details class="preview"><summary>Voir ce qui sera enregistré</summary><pre>${esc(text)}</pre></details>
        <div class="actions"><button type="button" class="ghost" data-ce="close">Fermer</button></div>`;
      d.querySelector('[data-ce=close]').onclick = () => d.close();
      d.querySelector('[data-ce=open]').onclick = () => {
        const ok = copySync(text);
        const api = !!navigator.clipboard?.writeText;
        if (api) navigator.clipboard.writeText(text).catch(() => {});
        if (!ok && !api) return toast('Copie impossible : utilise « Je n’ai pas ma tablette ».');
        d.close(); toast('📋 Résultats copiés : colle-les dans ta séance du carnet.');
        const w = window.open(CARNET_URL, '_blank');
        if (!w) location.href = CARNET_URL;
      };
      d.querySelector('[data-ce=file]').onclick = () => { download(file(text, title)); d.close(); toast('💾 Fichier enregistré dans Téléchargements : importe-le dans ton carnet.'); };
      d.querySelector('[data-ce=share]').onclick = () => {
        const f = file(text, title);
        d.close();
        if (navigator.share && navigator.canShare?.({files: [f]})) navigator.share({files: [f], title: 'Mes résultats TerrainConnect'}).catch(err => { if (err?.name !== 'AbortError') toast('Partage impossible : utilise « Je n’ai pas ma tablette ».'); });
        else { download(f); toast('Partage indisponible : fichier enregistré dans Téléchargements.'); }
      };
      d.showModal();
    };
  }
  const today = () => 'Séance du ' + new Date().toLocaleDateString('fr-FR');
  const sets = s => (s || []).map(x => x[0] + '–' + x[1]).join(' · ');
  return {button, wire, today, sets, CARNET_URL};
})();
