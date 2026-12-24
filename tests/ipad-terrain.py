# Un iPad par terrain, fiche vidée récupérable 10 minutes, même fiche remplie sur deux iPad.
import os, subprocess, time, json, base64
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
srv = subprocess.Popen(['python3', '-m', 'http.server', '8143'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(.8)
N = ['Léa Martin', 'Noah Bernard', 'Inès Petit', 'Tom Durand', 'Lina Leroy', 'Sami Moreau', 'Zoé Simon', 'Hugo Laurent', 'Jade Michel']
SH = os.getenv('SHOTS', '/tmp/tc'); os.makedirs(SH, exist_ok=True)
def fill(s, k, x, y):
  s.locator(f'.gm[data-k="{k}"] input[data-row="0"][data-x="0"]').fill(str(x)); s.locator(f'.gm[data-k="{k}"] input[data-row="0"][data-x="1"]').fill(str(y))
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    vp = {'width': 1024, 'height': 1366}
    c = b.new_context(viewport=vp, locale='fr-FR'); p = c.new_page(); errs = []
    p.on('pageerror', lambda e: errs.append(str(e))); answers = []
    p.on('dialog', lambda d: d.accept() if not answers else (d.dismiss() if answers.pop(0) == 'non' else d.accept()))
    p.goto('http://127.0.0.1:8143/'); p.locator('[data-sport=raquette]').click(); p.fill('#manual', '\n'.join(N)); p.click('#manualUse')
    p.locator('[data-name=courts] button[data-d="-1"]').click()   # 3 terrains
    p.click('#toTeams'); p.locator('[data-name=poolSize] button[data-d="-1"]').click(); p.click('#build'); p.wait_for_timeout(200)
    # --- un iPad par terrain
    assert p.locator('.gby button').count() == 2
    p.click('.gby [data-value=terrain]'); p.wait_for_timeout(150)
    G = p.evaluate('TerrainConnect.test.groups().map(g=>[g.gid,g.matches.length,g.add])')
    courts = sorted(set(p.evaluate('TerrainConnect.state.tournament.matches.map(m=>m.court)')))
    assert [g[0] for g in G] == [f'C{c}@1' for c in courts] and sum(g[1] for g in G) == 9 and not any(g[2] for g in G), G
    assert 'Laisse un iPad sur chaque terrain' in p.inner_text('.groups-card')
    p.locator('.groups-card').screenshot(path=f'{SH}/ipad-par-terrain.png')
    url = p.evaluate('TerrainConnect.test.url(TerrainConnect.test.groups()[0])')
    ipad = c.new_page(); ipad.on('pageerror', lambda e: errs.append(str(e))); ipad.on('dialog', lambda d: d.accept())
    ipad.goto(url); ipad.wait_for_timeout(200); n0 = G[0][1]
    assert ipad.locator('.gm').count() == n0 and ipad.locator('#gmAdd').count() == 0
    rots = ipad.locator('.gm header span:first-child').all_inner_texts(); assert all(r.startswith(f'Terrain {courts[0]}') for r in rots), rots
    for k in range(n0): fill(ipad, k, 11, k + 2)
    ipad.click('#gmDone'); ipad.wait_for_timeout(200)
    code1 = ipad.evaluate("()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('terrain-connect-groupe-'));return k}")
    # --- fiche vidée trop tôt : récupérable
    ipad.click('#ficheReset'); ipad.wait_for_timeout(150); assert ipad.locator('#ficheBack').count() == 1
    ipad.click('#ficheBack'); ipad.wait_for_timeout(400); assert ipad.locator('#result .qr').count() == 1, 'récupérée'
    ipad.click('#ficheReset'); ipad.wait_for_timeout(150); ipad.click('#ficheAgain'); ipad.wait_for_timeout(150)
    ipad.reload(); ipad.wait_for_timeout(300); assert ipad.locator('.fiche-back').count() == 1
    ipad.locator('.fiche-back button').click(); ipad.wait_for_timeout(400); assert ipad.locator('#result .qr').count() == 1
    # au-delà de 10 minutes : plus proposé
    ipad.click('#ficheReset'); ipad.wait_for_timeout(150)
    ipad.evaluate("()=>{const k=Object.keys(localStorage).find(k=>k.endsWith('-corbeille'));const v=JSON.parse(localStorage.getItem(k));v.gone-=11*60*1000;localStorage.setItem(k,JSON.stringify(v))}")
    ipad.reload(); ipad.wait_for_timeout(300); assert ipad.locator('.fiche-back').count() == 0
    ipad.close()
    # --- le prof reçoit la fiche du terrain, puis la même fiche depuis un autre iPad
    g0 = p.evaluate('TerrainConnect.test.groups()[0]')
    ids = [m['id'] for m in g0['matches']]
    def code(dev, base):
      return 'TC1G.' + base64.urlsafe_b64encode(json.dumps({'k': p.evaluate('TerrainConnect.state.tournament.id'), 'g': g0['gid'], 'd': dev, 'r': [{'i': int(i[1:]), 's': [[11, base + n]]} for n, i in enumerate(ids)]}).encode()).decode().rstrip('=')
    imp = lambda t: p.evaluate('t=>{const r=TerrainConnect.importSheet(t);return typeof r==="string"?r:r.msg}', t)
    assert 'reçu' in imp(code('aaa111', 1))
    assert 'reçu' in imp(code('aaa111', 2))                 # même iPad qui corrige : pas de question
    answers.append('non'); r = imp(code('bbb222', 5)); assert 'premier iPad' in r, r
    assert p.evaluate(f"TerrainConnect.state.tournament.matches.find(m=>m.id==='{ids[0]}').sets") == [[11, 2]]
    answers.append('oui'); r = imp(code('bbb222', 5)); assert 'reçu' in r, r
    assert p.evaluate(f"TerrainConnect.state.tournament.matches.find(m=>m.id==='{ids[0]}').sets") == [[11, 5]]
    # retour à une fiche par poule
    p.click('.gby [data-value=poule]'); p.wait_for_timeout(150)
    assert all(g['gid'].startswith('Poule') for g in p.evaluate('TerrainConnect.test.groups()'))
    assert not errs, errs
    print('ipad-terrain OK')
    b.close()
finally:
  srv.terminate()
