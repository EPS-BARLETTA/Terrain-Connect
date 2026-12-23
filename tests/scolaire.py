# Options scolaires : match au temps, deux sets joués (bac), montée-descente en sports co.
import subprocess,os
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
srv=subprocess.Popen(['python3','-m','http.server','8138'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
N=['Léa','Hugo','Inès','Noah','Jade','Tom','Lina','Sami']
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/google-chrome'),args=['--no-sandbox'])
  c=b.new_context(viewport={'width':1180,'height':860},locale='fr-FR'); p=c.new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e))); p.on('dialog',lambda d:d.accept())
  p.goto('http://127.0.0.1:8138/'); p.locator('[data-sport=raquette]').click(); p.fill('#manual','\n'.join(N)); p.click('#manualUse')
  # Au temps : un seul score, nul possible, barème avec le nul
  p.locator('[data-name=setsToWin] button[data-value="0"]').click(); assert p.locator('[data-name="bareme.N"]').count()==1
  p.click('#toTeams'); p.locator('[data-name=plan] button[data-value=montee]').click(); p.click('#build')
  p.locator('.courts [data-score]').first.click(); d=p.locator('#dialog'); assert 'Score à la fin du temps' in d.inner_text() and d.locator('.score-row').count()==1 and d.locator('#addSet').count()==0
  d.locator('input[data-set="0"][data-side="0"]').fill('7'); d.locator('input[data-set="0"][data-side="1"]').fill('7'); d.locator('#ok').click()
  m=p.evaluate('TerrainConnect.state.tournament.matches[0]'); assert m['sets']==[[7,7]]
  # Fiche de marque au temps : pas de fin de set automatique
  p.locator('[data-step=reglages]').click(); p.locator('[data-name=scoring] button[data-value=eleves]').click(); p.locator('[data-step=matchs]').click()
  p.locator('.courts [data-qr]').nth(1).click()
  with c.expect_page() as np: p.locator('#dialog #openHere').click()
  s=np.value; s.wait_for_load_state()
  for _ in range(14): s.locator('.tap[data-side="0"]').click()
  assert s.locator('#nextSet').count()==0 and s.locator('.won').count()==0 and 'Terminer le match' in s.inner_text('#finish')
  s.close(); p.keyboard.press('Escape')
  # Deux sets joués : deux lignes, pas de bouton d'ajout ; 1 set partout → départage aux points
  p.locator('[data-step=reglages]').click(); p.locator('[data-name=setsToWin] button[data-value="-2"]').click()
  p.locator('[data-step=equipes]').click(); p.locator('[data-name=plan] button[data-value=poules]').click(); p.click('#build')
  p.locator('.courts [data-score]').first.click(); d=p.locator('#dialog'); assert d.locator('.score-row').count()==2 and d.locator('#addSet').count()==0 and d.locator('#dropSet').count()==0
  for (r,side,v) in [(0,0,'11'),(0,1,'8'),(1,0,'9'),(1,1,'11')]: d.locator(f'input[data-set="{r}"][data-side="{side}"]').fill(v)
  d.locator('#ok').click(); m=p.evaluate('TerrainConnect.state.tournament.matches[0]'); assert m['sets']==[[11,8],[9,11]]
  p.locator('[data-step=classement]').click(); assert '1-1' in p.inner_text('table.standings')
  # Sports co : la montée-descente est proposée
  p.locator('[data-step=reglages]').click(); p.click('#switchMode'); p.click('#toTeams')
  assert p.locator('[data-name=plan] button[data-value=montee]').count()==1
  assert not errs, errs
  print('scolaire OK')
finally: srv.terminate()
