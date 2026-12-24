# Défis à deux (raquette, coopératif) : tout sur l'iPad du prof, plein écran, deux élèves puis le niveau.
import os, subprocess, time, csv, io
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
srv = subprocess.Popen(['python3', '-m', 'http.server', '8148'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(.8)
N = ['Léa Martin', 'Noah Bernard', 'Inès Petit', 'Tom Durand', 'Lina Leroy', 'Sami Moreau', 'Zoé Simon', 'Hugo Laurent']
SH = os.getenv('SHOTS', '/tmp/tc'); os.makedirs(SH, exist_ok=True)
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    for vn, vp in [('ipad', {'width': 1024, 'height': 1366}), ('ipad-paysage', {'width': 1366, 'height': 1024})]:
      c = b.new_context(viewport=vp, locale='fr-FR', accept_downloads=True); p = c.new_page(); errs = []
      p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: d.accept())
      p.goto('http://127.0.0.1:8148/'); p.locator('[data-sport=raquette]').click(); p.fill('#manual', '\n'.join(N)); p.click('#manualUse')
      p.click('[data-name=session] [data-value=coop]'); p.wait_for_timeout(150)
      assert p.locator('#toTeams').count() == 0 and p.locator('.coop-set').count() == 1
      assert not p.locator('#steps [data-step=equipes]').is_enabled()
      # tennis de table : les niveaux proposés changent ; on renomme un niveau et on change ses points
      p.click('[data-name="coop.act"] [data-value=tennisdetable]'); p.wait_for_timeout(100)
      assert 'Coup droit' in p.inner_text('.coop-themes') and p.locator('[data-lvl="0"][data-f=n]').input_value() == '10 coups droits'
      assert p.locator('[data-theme]').count() == 5 and p.locator('.coop-theme').count() == 1
      p.locator('[data-lvl="2"][data-f=n]').fill('Top spin'); p.locator('[data-lvl="2"][data-f=n]').dispatch_event('change')
      p.locator('[data-lvl="2"][data-f=p]').fill('4'); p.locator('[data-lvl="2"][data-f=p]').dispatch_event('change'); p.wait_for_timeout(80)   # niveau 3 = 4 points
      assert p.evaluate("TerrainConnect.state.settings.coop.custom['tt.cd'].levels[2].p") == 4   # gardé dans « Mes défis »
      p.click('[data-name="coop.act"] [data-value=pickleball]'); p.wait_for_timeout(80); assert 'Dinks' in p.inner_text('.coop-themes')
      p.click('[data-name="coop.act"] [data-value=tennisdetable]'); p.wait_for_timeout(80)
      assert p.locator('[data-lvl="2"][data-f=n]').input_value() == 'Top spin'   # ta version revient
      p.locator('.coop-set').screenshot(path=f'{SH}/{vn}-defis-reglages.png')
      p.click('#coopGo'); p.wait_for_timeout(200)
      assert p.locator('.coop-tile').count() == 8 and 'Défis' in p.inner_text('#steps [data-step=matchs]')
      ids = p.evaluate("TerrainConnect.state.roster.map(r=>r.id)")
      name = lambda i: N[i]
      tile = lambda nm: p.locator('.coop-tile', has_text=nm)
      # plein écran : en-tête et étapes cachés
      p.click('#coopFull'); p.wait_for_timeout(100); assert not p.locator('#steps').is_visible()
      # défi 1 : Léa + Noah → niveau 2
      tile('Léa Martin').click(); assert p.locator('.coop-tile.is-sugg').count() == 3
      tile('Noah Bernard').click(); assert p.locator('.coop-sheet').count() == 1
      p.screenshot(path=f'{SH}/{vn}-defis-saisie.png')
      p.click('.coop-sheet [data-lv="2"]'); p.wait_for_timeout(120)
      assert 'Prochains partenaires' in p.inner_text('.coop-last')
      # Léa ne peut pas reprendre Noah (jamais deux fois) : la tuile est grisée
      tile('Léa Martin').click(); assert 'is-blocked' in tile('Noah Bernard').get_attribute('class')
      tile('Noah Bernard').click(); assert p.locator('.coop-sheet').count() == 0
      tile('Inès Petit').click(); p.click('.coop-sheet [data-lv="3"]'); p.wait_for_timeout(100)    # Léa + Inès → N3 (4 pts)
      tile('Tom Durand').click(); tile('Lina Leroy').click(); p.click('.coop-sheet [data-lv="0"]'); p.wait_for_timeout(100)   # aucun niveau
      tile('Sami Moreau').click(); tile('Zoé Simon').click(); p.click('.coop-sheet [data-lv="1"]'); p.wait_for_timeout(100)
      # conseillés : d'abord ceux qui viennent de donner leur résultat (Sami et Zoé), puis ceux qui n'ont pas joué
      tile('Hugo Laurent').click(); sg = [x.split('\n')[1] if '\n' in x else x for x in p.locator('.coop-tile.is-sugg').all_inner_texts()]
      assert any('Hugo' not in x and ('Sami' in x or 'Zoé' in x) for x in sg), sg
      tile('Hugo Laurent').click()
      # écran « Défis du jour » pour les élèves : les critères en grand
      p.click('.coop-more summary'); p.click('#coopShow'); p.wait_for_timeout(120)
      assert 'Top spin' in p.inner_text('.coop-defis') and 'change' in p.inner_text('.defi-rule')
      p.screenshot(path=f'{SH}/{vn}-defis-du-jour.png')
      p.add_init_script("window.print=()=>{}"); p.evaluate("window.print=()=>{window.__pr=1}"); p.click('#defisPrint'); p.wait_for_timeout(250)
      assert p.evaluate('window.__pr') == 1 and p.locator('#print .print-defis').count() >= 1
      p.click('#defisBack'); p.wait_for_timeout(100); assert p.locator('.coop-tile').count() == 8
      # erreur de saisie : annuler le dernier
      tile('Hugo Laurent').click(); tile('Tom Durand').click(); p.click('.coop-sheet [data-lv="3"]'); p.wait_for_timeout(100)
      p.click('#coopUndo'); p.wait_for_timeout(100)
      E = p.evaluate('TerrainConnect.state.coop.entries'); assert len(E) == 4 and [e['l'] for e in E] == [2, 3, 0, 1], E
      p.screenshot(path=f'{SH}/{vn}-defis-apres.png')
      p.click('#coopFull'); p.wait_for_timeout(80); assert p.locator('#steps').is_visible()
      # classement : Léa 2+4 = 6 pts, 2 partenaires
      p.click('.coop-more summary'); p.click('#coopRank'); p.wait_for_timeout(150)
      first = p.locator('.coop-rank tbody tr').first.inner_text(); assert 'Léa Martin' in first and '6' in first, first
      assert p.locator('.coop-dist b').all_inner_texts() == ['1', '1', '1', '1']
      p.locator('.coop-rank').screenshot(path=f'{SH}/{vn}-defis-classement.png')
      p.click('#coopBig'); p.wait_for_timeout(80); assert p.locator('.coop-rank.is-big').count() == 1
      big = p.inner_text('.coop-rank'); assert 'ordre alphabétique' in big and 'score' not in p.inner_text('.coop-rank thead').lower()   # écran de classe sans rang par défaut
      p.locator('.coop-rank').screenshot(path=f'{SH}/{vn}-ecran-classe-sans-rang.png')
      p.click('#rankToggle'); p.wait_for_timeout(80); assert 'score' in p.inner_text('.coop-rank thead').lower()
      p.click('#rankToggle'); p.click('#fsPlus'); p.click('#coopBig'); p.wait_for_timeout(80)
      with p.expect_download() as dl: p.click('#coopCsv')
      rows = list(csv.reader(io.StringIO(open(dl.value.path(), encoding='utf-8-sig').read()), delimiter=';')); assert rows[1][1] == 'Léa Martin' and rows[1][-1] == '6', rows[:2]
      # score « meilleur défi »
      p.evaluate("document.querySelector('[data-step=reglages]').click()"); p.click('[data-name="coop.score"] [data-value=meilleur]'); p.evaluate("document.querySelector('[data-step=classement]').click()"); p.wait_for_timeout(100)
      assert 'Léa Martin' in p.locator('.coop-rank tbody tr').first.inner_text() and p.locator('.coop-rank tbody tr').first.locator('td').nth(-2).inner_text() == '4'
      # fiche élève, fiches élèves, suivi
      p.locator('.coop-rank tbody tr').first.click(); p.wait_for_timeout(100); d = p.inner_text('#dialog').lower(); assert 'défis à deux' in d and 'top spin' in d, d[:600]
      p.evaluate("document.querySelector('dialog').close()")
      p.evaluate("document.querySelector('[data-step=fiches]').click()"); p.wait_for_timeout(100); assert '2 défis' in p.inner_text('.people')
      H = p.evaluate('TerrainConnect.state.history'); assert len(H) == 1 and H[0]['coop'] and len(H[0]['coop']['e']) == 4
      p.evaluate("document.querySelector('[data-step=suivi]').click()"); p.wait_for_timeout(100); assert 'Défis à deux sur le cycle' in p.inner_text('main') and '4 défis' in p.inner_text('main')
      # rechargement : tout est gardé
      p.reload(); p.wait_for_timeout(300); p.evaluate("document.querySelector('[data-step=matchs]').click()"); p.wait_for_timeout(100)
      assert p.locator('.coop-tile').count() == 8 and p.evaluate('TerrainConnect.state.coop.entries.length') == 4
      # niveau de l'élève : Léa a réussi N2 et N3 une fois chacun → avec « acquis à 1 réussite », niveau 3 acquis
      p.evaluate("document.querySelector('[data-step=reglages]').click()"); p.locator('[data-name="coop.validate"] button[data-d="-1"]').click(); p.wait_for_timeout(80)
      lid = p.evaluate("TerrainConnect.state.roster.find(r=>r.name==='Léa Martin').id")
      lv = p.evaluate("id=>TerrainConnect.test.coopLevel(id)", lid); assert lv['deg'] == 4 and lv['acquired']['Coup droit'] == 3, lv
      p.locator('[data-name="coop.validate"] button[data-d="1"]').click(); p.wait_for_timeout(80)
      lv = p.evaluate("id=>TerrainConnect.test.coopLevel(id)", lid); assert lv['deg'] == 3 and lv['acquired']['Coup droit'] == 2, lv   # 2 réussites ≥ N2
      # deux thèmes le même jour : une ligne de niveaux par thème
      p.click('[data-theme="tt.revers"]'); p.wait_for_timeout(80); assert p.locator('.coop-theme').count() == 2
      p.click('#coopGo'); p.wait_for_timeout(150)
      assert 'Revers' in p.inner_text('.coop-bar') and p.locator('#coopClockBtn').count() == 1
      p.click('#coopClockBtn'); p.wait_for_timeout(1300); assert p.locator('.coop-clock.is-on').count() == 1 and p.inner_text('#coopClock') != '10:00'
      p.click('#coopClockBtn'); p.wait_for_timeout(100)
      tile('Hugo Laurent').click(); tile('Sami Moreau').click(); assert p.locator('.coop-trow').count() == 2
      p.locator('.coop-trow').nth(1).locator('[data-lv="1"]').click(); p.wait_for_timeout(100)
      e = p.evaluate('TerrainConnect.state.coop.entries.at(-1)'); assert e['th'] == 'tt.revers' and e['l'] == 1, e
      p.evaluate("document.querySelector('[data-step=suivi]').click()"); p.wait_for_timeout(120)
      cyc = p.inner_text('.coop-cycle'); assert 'Revers' in cyc and 'Coup droit' in cyc and 'Maîtrise' in cyc, cyc[:500]
      p.locator('.coop-cycle').screenshot(path=f'{SH}/{vn}-defis-cycle.png')
      with p.expect_download() as dl: p.click('#coopCycleCsv')
      rows = list(csv.reader(io.StringIO(open(dl.value.path(), encoding='utf-8-sig').read()), delimiter=';')); assert rows[0][1] == 'Niveau (1 à 4)' and any(r[0] == 'Léa Martin' and r[1] == '3' for r in rows), rows[:3]
      # depuis l'écran de saisie en plein écran : passer au tournoi sans revenir au carnet
      p.evaluate("document.querySelector('[data-step=matchs]').click()"); p.wait_for_timeout(100); p.click('#coopFull'); p.wait_for_timeout(80)
      assert not p.locator('#steps').is_visible(); p.click('.coop-more summary'); p.click('[data-totour]'); p.wait_for_timeout(150)
      assert p.locator('#steps').is_visible() and p.locator('#toTeams').count() == 1 and p.evaluate('TerrainConnect.state.settings.session') == 'tournoi'
      assert p.evaluate('TerrainConnect.state.coop.entries.length') == 5   # les défis du jour restent
      p.click('[data-name=session] [data-value=coop]'); p.wait_for_timeout(100)
      # retour au tournoi : les étapes habituelles reviennent
      p.evaluate("document.querySelector('[data-step=reglages]').click()"); p.click('[data-name=session] [data-value=tournoi]'); p.wait_for_timeout(100)
      assert p.locator('#toTeams').count() == 1 and 'Matchs' in p.inner_text('#steps [data-step=matchs]')
      assert not errs, errs
      print(vn, 'OK'); c.close()
    b.close()
finally:
  srv.terminate()
