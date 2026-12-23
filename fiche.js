'use strict';
// Remise à zéro des fiches élèves (marque, observation, groupe) sur l'appareil des élèves.
// Après le scan du prof, un bouton vide la fiche pour le groupe suivant.
// Les fiches oubliées sont aussi vidées toutes seules au bout de 3 jours.
window.Fiche = (() => {
  const PREFIX = /^terrain-connect-(marque|obs|groupe)-/, OLD = 3 * 24 * 3600 * 1000;
  function clean() {
    try {
      const now = Date.now();
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (!PREFIX.test(key)) continue;
        let v = null;
        try { v = JSON.parse(localStorage.getItem(key)); } catch {}
        if (!v || typeof v !== 'object') { localStorage.removeItem(key); continue; }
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
      try { localStorage.removeItem(key); } catch {}
      root.hidden = false;
      root.innerHTML = `<section class="${root.classList.contains('card') ? '' : 'card '}center fiche-sent">
        <h2>✓ Fiche transmise</h2>
        <p>Le prof a tes résultats. La fiche est vide, l’appareil peut passer au groupe suivant.</p>
        <div class="actions"><button type="button" class="ghost" id="ficheAgain">Remplir une nouvelle fiche</button></div>
      </section>`;
      root.querySelector('#ficheAgain').onclick = again;
      window.scrollTo({top: 0});
    };
  }
  clean();
  return {clean, save, button, wire};
})();
