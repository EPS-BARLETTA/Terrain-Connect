# Bilan des rôles : les fiches d'observation restent sur le cycle et deviennent exploitables (niveau, progression, alertes, tableur).
import os, subprocess, time, json, base64, csv, io
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
srv = subprocess.Popen(['python3', '-m', 'http.server', '8147'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(.8)
N = ['Léa Martin', 'Noah Bernard', 'Inès Petit', 'Tom Durand', 'Lina Leroy', 'Sami Moreau', 'Zoé Simon', 'Hugo Laurent', 'Jade Michel', 'Adam Roux', 'Emma Faure', 'Liam Morel', 'Nina Blanc', 'Paul Garnier', 'Rose Dupont', 'Yanis Petit', 'Clara Roy', 'Enzo Lemoine', 'Maya Colin', 'Théo Brun']
SH = os.getenv('SHOTS', '/tmp/tc'); os.makedirs(SH, exist_ok=True)
B = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    c = b.new_context(viewport={'width': 1024, 'height': 1366}, locale='fr-FR', accept_downloads=True); p = c.new_page(); errs = []
    p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: d.accept())
    p.goto('http://127.0.0.1:8147/'); p.locator('[data-sport=collectif]').click(); p.fill('#manual', '\n'.join(N)); p.click('#manualUse')
    p.evaluate("TerrainConnect.test.set({teamSize:5,courts:1,plan:'poules',roles:{arbitre:true,coach:true},obs:{arbitre:true,coach:true,auto:true}})")
    p.click('#toTeams')
    def session(date, level, text):
      p.evaluate(f"TerrainConnect.state.date='{date}'"); p.evaluate('TerrainConnect.test.build()'); p.wait_for_timeout(100)
      T = p.evaluate('TerrainConnect.state.tournament'); k = T['id']
      for m in T['matches']:
        p.evaluate("([id])=>TerrainConnect.test.play(id,[[5,3]])", [m['id']])
        r = m['roles']
        codes = []
        if r.get('arbitre'): codes.append({'k': k, 'm': m['id'], 'kind': 'arbitre', 'side': '', 'e': [{'w': [0], 'c': [3, 1, 2, 0], 'r': [level, level, 1, 2], 's': 0, 'ch': [], 't': text, 'dt': 90}]})
        if r.get('coachA'): codes.append({'k': k, 'm': m['id'], 'kind': 'coach', 'side': 'a', 'e': [{'w': [0], 'c': [8, 3, 2, 4], 'r': [2, level, 1], 's': 0, 'ch': [1], 't': 'Ils tirent de loin', 'dt': 80}]})
        codes.append({'k': k, 'm': m['id'], 'kind': 'auto', 'side': 'a', 'e': [{'w': [i], 'c': [], 'r': [level, 2, 1, level], 's': 4, 'ch': [0], 't': 'Me démarquer plus', 'dt': 60 if i else 5} for i in range(5)]})
        for code in codes:
          res = p.evaluate('t=>{const r=TerrainConnect.importSheet(t);return typeof r==="string"?r:"ok"}', 'TC1O.' + B(code)); assert res == 'ok', (res, code['kind'])
      p.evaluate('TerrainConnect.test.go("matchs")')
    session('2026-11-02', 0, 'Un contact pas vu')
    session('2026-11-09', 1, 'Je n’ai pas osé siffler')
    session('2026-11-16', 2, 'Tout vu cette fois')
    H = p.evaluate('TerrainConnect.state.history'); assert len(H) == 3 and all(h.get('obs') and h.get('tpl') for h in H), [len(h.get('obs', [])) for h in H]
    p.evaluate("TerrainConnect.test.go('suivi')"); p.wait_for_timeout(200)
    card = p.locator('.bilan'); assert card.count() == 1
    txt = card.inner_text(); assert 'critères les moins réussis' in txt.lower() and '↗' in txt, txt[:600]
    card.screenshot(path=f'{SH}/ipad-bilan-roles.png')
    assert 'Rôle tenu, aucune fiche' not in txt and 'Aucune fiche arbitre' in txt   # en équipe : pas de faux « rôle tenu »
    for k in [x for x in ['coach', 'auto'] if p.locator(f'.bilan .seg [data-value={x}]').count()]:
      p.click(f'.bilan .seg [data-value={k}]'); p.wait_for_timeout(120); assert p.locator('.bilan-table tbody tr').count() >= 1
    assert 'Aucune auto-analyse' in p.inner_text('.bilan') or '⚡' in p.inner_text('.bilan')
    p.locator('.bilan-table tbody tr').first.click(); p.wait_for_timeout(150)
    d = p.inner_text('#dialog'); assert 'rôles sur le cycle' in d.lower() and 'auto-analyse' in d.lower(), d[-500:]
    p.screenshot(path=f'{SH}/ipad-bilan-eleve.png'); p.evaluate("document.querySelector('dialog').close()")
    with p.expect_download() as dl: p.click('#bilanCsv')
    raw = open(dl.value.path(), encoding='utf-8-sig').read(); rows = list(csv.reader(io.StringIO(raw), delimiter=';'))
    assert rows[0][0] == 'Élève' and len(rows) == 1 + len(N) and any('Tirs' in x for r in rows[1:] for x in r), rows[:3]
    lvl = rows[0].index('Arbitre : niveau moyen %'); assert any(r[lvl] for r in rows[1:])
    assert not errs, errs
    print('bilan OK')
    b.close()
finally:
  srv.terminate()
