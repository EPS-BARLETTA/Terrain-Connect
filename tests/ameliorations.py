# Améliorations de l'audit : hors ligne, sauvegarde, annuler une suite, scanner unique, « Et ensuite ? » replié, QR allégé.
import os, subprocess, time, json, base64
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
srv = subprocess.Popen(['python3', '-m', 'http.server', '8142'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(.8)
N = ['Léa Martin', 'Noah Bernard', 'Inès Petit', 'Tom Durand', 'Lina Leroy', 'Sami Moreau', 'Zoé Simon', 'Hugo Laurent', 'Jade Michel']
SH = os.getenv('SHOTS', '/tmp/tc'); os.makedirs(SH, exist_ok=True)
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    for vn, vp in [('ipad', {'width': 1024, 'height': 1366}), ('phone', {'width': 390, 'height': 844})]:
      c = b.new_context(viewport=vp, locale='fr-FR', accept_downloads=True); p = c.new_page(); errs = []
      p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: d.accept())
      p.goto('http://127.0.0.1:8142/'); p.locator('[data-sport=raquette]').click(); p.fill('#manual', '\n'.join(N)); p.click('#manualUse')
      p.locator('[data-name=courts] button[data-d="-1"]').click()
      p.click('#toTeams'); p.locator('[data-name=poolSize] button[data-d="-1"]').click(); p.click('#build'); p.wait_for_timeout(200)
      # un seul bouton pour scanner dans l'écran Matchs
      assert p.locator('main button', has_text='Scanner').count() == 1
      # « Et ensuite ? » replié tant que la ronde n'est pas finie
      nc = p.locator('details.next-card'); assert nc.count() == 1 and not nc.evaluate('d=>d.open')
      assert not p.locator('[data-next=stop]').is_visible()
      nc.locator('summary').click(); assert p.locator('[data-next=stop]').is_visible()
      # le scanner montre où en est chaque groupe
      p.click('#gScan'); p.wait_for_timeout(300)
      assert 'Reste 3 groupes' in p.inner_text('#scanList') and p.locator('#scanList .scan-chips span').count() == 3, p.inner_text('#scanList')
      p.evaluate("document.querySelector('dialog').close()")
      # QR allégé : la fiche s'ouvre avec les noms courts et les bons matchs
      url = p.evaluate('TerrainConnect.test.url(TerrainConnect.test.groups()[0])')
      assert '"gf":2' in base64.urlsafe_b64decode(url.split('#')[1] + '==').decode()
      s = c.new_page(); s.goto(url); s.wait_for_timeout(200)
      assert s.locator('.gm').count() == 3 and all(x.endswith('.') for x in s.locator('.gm .pill').all_inner_texts()), s.locator('.gm .pill').all_inner_texts()
      s.close()
      # toute la ronde jouée → carte ouverte « Ronde terminée »
      ids = p.evaluate("TerrainConnect.state.tournament.matches.map(m=>m.id)")
      for i, m in enumerate(ids): p.evaluate("([m,i])=>TerrainConnect.test.play(m,[[11,i%9]])", [m, i])
      p.evaluate("TerrainConnect.test.go('matchs')")
      assert p.locator('section.next-card').count() == 1 and 'Ronde terminée' in p.inner_text('section.next-card')
      before = p.evaluate('JSON.stringify(TerrainConnect.state.tournament)')
      # annuler une suite lancée par erreur
      p.locator('[data-next=final]').click(); p.wait_for_timeout(200)
      assert p.evaluate('!!TerrainConnect.state.tournament.cls') and p.locator('.undo-bar').count() == 1 and 'Phase finale' in p.inner_text('.undo-bar')
      p.locator('.undo-bar').scroll_into_view_if_needed(); p.screenshot(path=f'{SH}/{vn}-annuler-suite.png')
      p.locator('[data-undo]').click(); p.wait_for_timeout(200)
      assert p.evaluate('JSON.stringify(TerrainConnect.state.tournament)') == before and p.locator('.undo-bar').count() == 0
      # arrêter puis annuler
      p.locator('[data-next=stop]').click(); p.wait_for_timeout(100); assert p.evaluate('TerrainConnect.state.tournament.closed')
      p.locator('[data-undo]').click(); p.wait_for_timeout(100); assert not p.evaluate('TerrainConnect.state.tournament.closed')
      # sauvegarde hors carnet : avertissement, fichier, restauration sans rien effacer
      p.locator('[data-next=stop]').click(); p.wait_for_timeout(100)
      p.evaluate("document.querySelector('[data-step=reglages]').click()"); assert p.locator('.safety-line').count() == 1
      p.evaluate("document.querySelector('[data-step=suivi]').click()"); p.wait_for_timeout(100)
      assert p.locator('.safety').count() == 1; p.locator('.safety').screenshot(path=f'{SH}/{vn}-sauvegarde.png')
      with p.expect_download() as dl: p.click('#backupSave')
      path = f'/tmp/tc-backup-{vn}.json'; dl.value.save_as(path); assert dl.value.suggested_filename.startswith('TerrainConnect sauvegarde ')
      saved = json.load(open(path)); assert saved['app'] == 'TerrainConnect' and saved['state']['history']
      hist = p.evaluate('TerrainConnect.state.history.length')
      p.evaluate("localStorage.clear()"); p.reload(); p.wait_for_timeout(200)
      assert p.locator('#backupLoad').is_visible()   # appareil vide : on peut restaurer dès l'accueil
      p.set_input_files('#backupFile', path); p.wait_for_timeout(300)
      st = p.evaluate('TerrainConnect.state'); assert len(st['history']) == hist and st['tournament'] and len(st['roster']) == 9, (len(st['history']), hist)
      p.evaluate("document.querySelector('[data-step=suivi]').click()"); p.wait_for_timeout(100)
      p.set_input_files('#backupFile', path); p.wait_for_timeout(300)   # deuxième restauration : pas de doublon
      assert p.evaluate('TerrainConnect.state.history.length') == hist
      # hors ligne : l'appli et les fiches s'ouvrent sans internet
      p.evaluate("navigator.serviceWorker.ready"); p.reload(); p.wait_for_timeout(500)
      assert p.evaluate("!!navigator.serviceWorker.controller")
      c.set_offline(True)
      p.reload(); p.wait_for_timeout(400); assert p.locator('.steps').count() == 1 and p.evaluate('!!window.TerrainConnect')
      for page in [url.split('/')[-1], 'marque.html', 'observe.html']:
        s = c.new_page(); s.goto('http://127.0.0.1:8142/' + page); s.wait_for_timeout(300)
        assert s.evaluate("document.body.innerText.length>20 && !!(window.GroupForm||window.Fiche)"), page
        s.close()
      c.set_offline(False)
      assert not errs, errs
      print(vn, 'OK'); c.close()
    b.close()
finally:
  srv.terminate()
