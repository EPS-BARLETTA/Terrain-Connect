# Comportements élèves : clic rapide sur les fiches, fiche corrigée sans rien perdre, code coupé en plusieurs QR,
# « Maintenant / Ensuite » sur la fiche du terrain, codes abîmés qui ne plantent rien.
import os, subprocess, time, json, base64
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
srv = subprocess.Popen(['python3', '-m', 'http.server', '8145'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(.8)
N = ['Léa Martin', 'Noah Bernard', 'Inès Petit', 'Tom Durand', 'Lina Leroy', 'Sami Moreau', 'Zoé Simon', 'Hugo Laurent', 'Jade Michel', 'Adam Roux', 'Emma Faure', 'Liam Morel']
SH = os.getenv('SHOTS', '/tmp/tc'); os.makedirs(SH, exist_ok=True)
B = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 1024, 'height': 1366}, locale='fr-FR'); p = c.new_page(); errs = []
    p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: d.accept())
    p.goto('http://127.0.0.1:8145/'); p.locator('[data-sport=collectif]').click(); p.fill('#manual', '\n'.join(N)); p.click('#manualUse')
    p.evaluate("TerrainConnect.test.set({teamSize:6,courts:1,plan:'poules',roles:{arbitre:true},obs:{arbitre:true,coach:false,auto:true}})")
    p.click('#toTeams'); p.click('#build'); p.wait_for_timeout(200)
    k = p.evaluate('TerrainConnect.state.tournament.id'); m = p.evaluate('TerrainConnect.state.tournament.matches[0]')
    imp = lambda t: p.evaluate('t=>{const r=TerrainConnect.importSheet(t);return typeof r==="string"?r:(r.msg||r.obs||"ok")}', t)
    # 1. auto-analyse d'une équipe de 6 : clic rapide repéré, code coupé si trop lourd, correction sans perte
    p.locator('[data-obsm]').first.click(); p.wait_for_timeout(200)
    auto = p.locator('#dialog [data-oqr]').last; auto.click(); p.wait_for_timeout(150)
    with c.expect_page() as np: p.locator('#dialog #obsOpen').click()
    s = np.value; s.on('dialog', lambda d: d.accept()); s.wait_for_load_state(); s.wait_for_timeout(200)
    assert 'ton prof voit' in s.inner_text('.obs-care')
    n = s.locator('[data-who]').count(); assert n == 6, n
    s.locator('[data-who="0"]').click(); s.locator('#obsDone').click(); assert 'chaque ligne' in s.inner_text('.obs-msg')
    for i in range(n):
      if i: s.locator(f'[data-who="{i}"]').click()
      for cidx in range(4): s.locator(f'[data-crit="{cidx}"][data-lv="{(i + cidx) % 3}"]').click()
      s.locator(f'[data-ch="{i % 5}"]').click(); s.locator('[data-star="3"]').click()
      s.fill('#obsText', f'Objectif {i} : mieux me démarquer et parler à mon équipe pendant le match')
      if i < n - 1: s.locator('#obsNext').click()
    s.locator('#obsDone').click(); s.wait_for_timeout(250)
    parts = s.locator('.qr-part').count(); assert parts >= 2, parts   # 6 fiches avec phrases : plusieurs QR plus faciles à lire
    s.screenshot(path=f'{SH}/ipad-codes-multiples.png', full_page=True)
    # le prof lit chaque code (on reprend les codes de la page)
    codes = s.evaluate("()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('terrain-connect-obs-')&&!k.includes('-brouillon')&&!k.endsWith('-corbeille'));return JSON.parse(localStorage.getItem(k)).e}")
    assert len(codes) == 6 and all(e['dt'] >= 1 for e in codes)
    msgs = []
    for part in range(parts):
      chunk = codes[part * 6 // parts:(part + 1) * 6 // parts]
    # reconstruit les codes comme la page (Fiche.codes)
    real = s.evaluate("e=>Fiche.codes('TC1O.',{k:%s,m:%s,kind:'auto',side:'a'},'e',e)" % (json.dumps(k), json.dumps(m['id'])), codes)
    for code in real: msgs.append(imp(code))
    assert all('reçue' in x for x in msgs) and 'code 1/' in msgs[0], msgs
    assert '⚡' in msgs[0], msgs[0]                                       # remplie en quelques secondes : signalée au prof
    got = p.evaluate("TerrainConnect.state.tournament.obs.filter(o=>o.kind==='auto').length"); assert got == 6, got
    p.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())"); p.evaluate("TerrainConnect.test.go('fiches')"); p.wait_for_timeout(150)
    assert '⚡' in p.inner_text('main')
    # corriger : les 6 fiches reviennent, une fiche ✓ se rouvre
    s.click('#again'); s.wait_for_timeout(200)
    assert s.locator('[data-who].is-done').count() == 6 - 1 or s.locator('.obs-count').inner_text().startswith('6'), s.locator('.obs-count').all_inner_texts()
    s.locator('[data-who="2"]').click(); s.wait_for_timeout(100)
    assert s.locator('[data-who="2"][aria-pressed=true]').count() == 1 and s.locator('#obsText').input_value().startswith('Objectif 2')
    s.locator('#obsDone').click(); s.wait_for_timeout(200)
    again = s.evaluate("()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('terrain-connect-obs-')&&!k.includes('-brouillon')&&!k.endsWith('-corbeille'));return JSON.parse(localStorage.getItem(k)).e.length}")
    assert again == 6, again
    s.close()
    # 2. fiche arbitre bâclée : tout pareil, rien compté → message côté élève, ⚡ côté prof si on force
    bad = {'k': k, 'm': m['id'], 'kind': 'auto', 'side': 'b', 'e': [{'w': [0], 'c': [0, 0, 0, 0], 'r': [2, 2, 2, 2], 's': 0, 'ch': [], 't': '', 'dt': 4}]}
    r = imp('TC1O.' + B(bad)); assert '⚡' in r, r
    # 3. fiche du terrain : qui joue maintenant, qui arbitre
    url = p.evaluate('TerrainConnect.test.url(TerrainConnect.test.groups()[0])')
    g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.goto(url); g.wait_for_timeout(200)
    if g.locator('.gm').count() > 1:
      assert 'Maintenant' in g.inner_text('#gmNow') and g.locator('.gm.is-now').count() == 1
      assert 'Arbitre' in g.inner_text('.gm') or 'arbitre' in g.inner_text('#gmNow')
      g.locator('.gm.is-now input[data-x="0"]').first.fill('5'); g.locator('.gm.is-now input[data-x="1"]').first.fill('3'); g.wait_for_timeout(100)
      first = g.inner_text('#gmNow'); g.screenshot(path=f'{SH}/ipad-maintenant.png')
    g.close()
    # 4. codes abîmés : jamais de plantage
    for code in ['TC1G.' + B(None), 'TC1O.' + B([1, 2]), 'TC1.' + B({'k': k, 'm': m['id'], 's': 'x'}), 'TC1G.' + B({'k': k, 'g': 5, 'r': [{'i': 1, 's': 7}]})]:
      assert isinstance(imp(code), str)
    assert not errs, errs
    print('comportements OK')
    b.close()
finally:
  srv.terminate()
