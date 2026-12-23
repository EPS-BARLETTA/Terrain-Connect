# Formats sports co : poules classantes, coupe du monde (phase finale sans élimination), championnat sur deux séances.
import subprocess,os
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
srv=subprocess.Popen(['python3','-m','http.server','8133'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
SH=os.getenv('SHOTS','/tmp/tc'); os.makedirs(SH,exist_ok=True)
N=[f'Élève {i}' for i in range(1,25)]
def play_all(p, pred='true'):
    for m in p.evaluate(f"TerrainConnect.state.tournament.matches.filter(m=>!m.sets.length && ({pred})).map(m=>m.id)"):
        p.evaluate("([i,s])=>TerrainConnect.score(i,s)",[m,[[3+(int(m[1:])%3),2]]])
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/google-chrome'),args=['--no-sandbox'])
  p=b.new_context(viewport={'width':1180,'height':860},locale='fr-FR').new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e))); p.on('dialog',lambda d:d.accept())
  p.goto('http://127.0.0.1:8133/'); p.locator('[data-sport=collectif]').click(); p.fill('#manual','\n'.join(N)); p.click('#manualUse')
  for _ in range(2): p.locator('[data-name=teamSize] button[data-d="-1"]').click()   # équipes de 3 → 8 équipes
  for _ in range(2): p.locator('[data-name=courts] button[data-d="1"]').click()      # 4 terrains
  p.click('#toTeams'); assert len(p.evaluate('TerrainConnect.state.teams'))==8
  opts=p.locator('[data-name=plan] button').evaluate_all('b=>b.map(x=>x.dataset.value)'); assert opts==['max','poules','classant','championnat','coupe','montee'], opts
  S=lambda: p.evaluate('TerrainConnect.state.tournament')
  def start(plan):
    p.locator('[data-step=equipes]').click(); p.locator(f'[data-name=plan] button[data-value={plan}]').click(); p.click('#build'); p.wait_for_timeout(100)
  # Poules classantes
  start('classant'); assert len(S()['pools'])==2
  play_all(p); p.locator('[data-step=classement]').click(); p.click('[data-next=placement]'); p.wait_for_timeout(100)
  T=S(); assert [x['id'] for x in T['pools']]==['Places 1 à 2','Places 3 à 4','Places 5 à 6','Places 7 à 8'], T['pools']
  play_all(p); p.locator('[data-step=classement]').click(); txt=p.inner_text('.general'); assert 'Classement final' in txt.replace('🥇 ','') or 'CLASSEMENT FINAL' in txt.upper()
  ranks=p.locator('.general tbody tr td:first-child').all_inner_texts(); assert ranks==[str(i) for i in range(1,9)], ranks
  p.screenshot(path=f'{SH}/co-classant.png',full_page=True)
  # Coupe du monde
  start('coupe'); play_all(p); p.locator('[data-step=classement]').click(); p.click('[data-next=final]'); p.wait_for_timeout(100)
  T=S(); r1=[m for m in T['matches'] if m.get('round')==1]; assert len(r1)==4 and all(m['stage']=='Places 1 à 8' for m in r1)
  play_all(p); T=S(); r2=[m['stage'] for m in T['matches'] if m.get('round')==2]; assert sorted(r2)==['Places 1 à 4']*2+['Places 5 à 8']*2, r2
  play_all(p); T=S(); r3=sorted(m['stage'] for m in T['matches'] if m.get('round')==3); assert r3==sorted(['Finale','Match pour la 3ᵉ place','Match pour la 5ᵉ place','Match pour la 7ᵉ place']), r3
  play_all(p); p.locator('[data-step=matchs]').click(); assert 'Tournoi terminé' in p.inner_text('main')
  p.locator('[data-step=classement]').click(); info=p.locator('.general tbody tr td.info').all_inner_texts(); assert info[0]=='🏆 Vainqueur' and info[7]=='8ᵉ place', info
  p.screenshot(path=f'{SH}/co-coupe.png',full_page=True)
  p.locator('[data-step=fiches]').click(); p.locator('.person').first.click(); assert 'sur 8' in p.locator('#dialog').inner_text(); p.locator('#dialog [data-close]').click()
  # Championnat : 3 journées aujourd'hui, 3 la séance suivante, classement cumulé
  p.locator('[data-step=equipes]').click(); p.locator('[data-name=plan] button[data-value=championnat]').click()
  while int(p.locator('[data-name=rotations] output').inner_text())>3: p.locator('[data-name=rotations] button[data-d="-1"]').click()
  while int(p.locator('[data-name=rotations] output').inner_text())<3: p.locator('[data-name=rotations] button[data-d="1"]').click()
  p.click('#build'); T=S(); assert len(T['matches'])==12 and T['matches'][0]['stage']=='Journée 1' and T['matches'][-1]['stage']=='Journée 3'
  assert p.evaluate('TerrainConnect.state.settings.mode')=='competition'
  play_all(p); p.locator('[data-step=classement]').click(); assert 'Championnat' in p.inner_text('main')
  p.evaluate("TerrainConnect.state.date='2099-01-08'"); p.locator('[data-step=equipes]').click(); p.click('#build'); T=S()
  assert T['matches'][0]['stage']=='Journée 4', T['matches'][0]['stage']
  play_all(p); p.locator('[data-step=classement]').click()
  js=p.locator('table.standings tbody tr td:nth-child(3)').all_inner_texts(); assert all(x=='6' for x in js), js
  p.screenshot(path=f'{SH}/co-championnat.png',full_page=True)
  assert not errs, errs
  print('formats sports co OK')
finally: srv.terminate()
