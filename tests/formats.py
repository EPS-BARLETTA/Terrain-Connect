# Formats raquette : montée-descente, défi, ronde suisse, tournoi ATP (9 joueurs : impair), ronde italienne.
import subprocess,os
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
srv=subprocess.Popen(['python3','-m','http.server','8132'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
SH=os.getenv('SHOTS','/tmp/tc'); os.makedirs(SH,exist_ok=True)
N=['Léa','Hugo','Inès','Noah','Jade','Tom','Lina','Sami','Zoé']
def play_round(p, winner='a'):
    T=p.evaluate('TerrainConnect.state.tournament'); r=T['round']
    for m in [m for m in T['matches'] if m.get('round')==r and not m['sets']]:
        p.evaluate('([i,s])=>TerrainConnect.score(i,s)',[m['id'],[[11,5]] if winner=='a' else [[5,11]]])
    return T
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/google-chrome'),args=['--no-sandbox'])
  p=b.new_context(viewport={'width':1180,'height':860},locale='fr-FR').new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e))); p.on('dialog',lambda d:d.accept())
  p.goto('http://127.0.0.1:8132/'); p.locator('[data-sport=raquette]').click(); p.fill('#manual','\n'.join(N)); p.click('#manualUse')
  p.locator('[data-name=courts] button[data-d="1"]').click()  # 5 terrains
  p.click('#toTeams')
  S=lambda: p.evaluate('TerrainConnect.state.tournament')
  def start(plan, rot=None):
    p.locator('[data-step=equipes]').click(); p.locator(f'[data-name=plan] button[data-value={plan}]').click()
    assert p.locator('.explain').count()==1
    if rot:
      while int(p.locator('[data-name=rotations] output').inner_text())>rot: p.locator('[data-name=rotations] button[data-d="-1"]').click()
      while int(p.locator('[data-name=rotations] output').inner_text())<rot: p.locator('[data-name=rotations] button[data-d="1"]').click()
    p.click('#build'); p.wait_for_timeout(150)
  # Montée-descente : 4 matchs + 1 en attente ; le gagnant du terrain 2 monte au terrain 1.
  start('montee',4); T=S(); assert T['round']==1 and len(T['matches'])==4 and T['waiting'], T
  lad=T['ladder']; w=T['waiting']; play_round(p,'a'); T=S()
  assert T['round']==2 and T['ladder'][:2]==[lad[0],lad[2]] and T['ladder'][2]==lad[1], (lad,T['ladder'])
  assert T['waiting']==lad[7] and w in T['ladder'][6:8], (T['waiting'],w,lad,T['ladder'])
  for _ in range(3): play_round(p,'b')
  T=S(); assert T['round']==4 and all(m['sets'] for m in T['matches']); assert 'Dernière rotation' in p.inner_text('main')
  p.click('#oneMore'); assert S()['round']==5
  p.locator('[data-step=classement]').click(); assert 'Terrain 1' in p.inner_text('table.standings') and 'En attente' in p.inner_text('table.standings')
  p.screenshot(path=f'{SH}/f-montee.png',full_page=True)
  # Défi : le moins bien classé gagne → échange de place.
  start('defi',3); T=S(); lad=T['ladder']; assert [m['a'] for m in T['matches']]==lad[0:8:2]
  play_round(p,'b'); T=S(); assert T['ladder'][:2]==[lad[1],lad[0]], (lad,T['ladder'])
  assert [ (m['a'],m['b']) for m in T['matches'] if m['round']==2][0]==(T['ladder'][1],T['ladder'][2])
  # Ronde suisse : 4 rondes, jamais deux fois le même adversaire, exempts différents.
  start('suisse',4)
  for _ in range(4): play_round(p,'a')
  T=S(); pairs=[frozenset((m['a'],m['b'])) for m in T['matches']]; assert len(pairs)==len(set(pairs))==16, len(pairs)
  assert len(T['byes'])==4 and all(v==1 for v in T['byes'].values()), T['byes']
  p.locator('[data-step=classement]').click(); assert 'Buchholz' in p.inner_text('table.standings')
  p.screenshot(path=f'{SH}/f-suisse.png',full_page=True)
  # ATP : 9 joueurs → tableau de 16 ; consolante ; vainqueurs.
  start('atp')
  T=S(); assert len(T['matches'])==1, len(T['matches'])   # 7 exempts, un seul match au 1er tour
  guard=0
  while guard<12:
    T=S(); cur=[m for m in T['matches'] if m.get('round')==T['round'] and not m['sets']]
    if not cur: break
    play_round(p,'a'); guard+=1
  T=S(); assert T['br']['main']['alive'].__len__()==1, T['br']
  assert T['br']['cons'] and len([x for x in T['br']['cons']['alive'] if x])==1, T['br']['cons']   # les 8 perdants de leur 1er match ont joué la consolante
  cons=[m for m in T['matches'] if m.get('draw')=='cons']; assert len(cons)==3, len(cons)
  p.locator('[data-step=classement]').click(); txt=p.inner_text('table.standings'); assert '🏆 Vainqueur' in txt, txt
  p.locator('[data-step=matchs]').click(); assert 'Tournoi terminé' in p.inner_text('main')
  p.locator('[data-step=classement]').click(); p.screenshot(path=f'{SH}/f-atp.png',full_page=True)
  # ATP avec 8 : consolante pour les 4 perdants du 1er tour
  p.locator('[data-step=reglages]').click(); p.fill('#manual','\n'.join(N[:8])); p.click('#manualUse'); p.click('#toTeams'); start('atp')
  play_round(p,'a'); T=S(); assert T['br']['cons'] and len(T['br']['cons']['alive'])==4 and len([m for m in T['matches'] if m['round']==2])==4, T['br']
  stages=[m['stage'] for m in T['matches'] if m['round']==2]; assert stages.count('1/2 finale')==2 and stages.count('Consolante · 1/2 finale')==2, stages
  p.locator('[data-step=matchs]').click(); p.screenshot(path=f'{SH}/f-atp-matchs.png')
  # Ronde italienne : 8 joueurs = 28 matchs
  start('italienne'); assert len(S()['matches'])==28
  # fiche élève et carnet : rang lisible
  p.locator('[data-step=fiches]').click(); p.locator('.person').first.click(); assert 'sur 8' in p.locator('#dialog').inner_text()
  p.locator('#dialog [data-close]').click()
  p.locator('[data-step=equipes]').click(); p.locator('.all-formats summary').click(); p.screenshot(path=f'{SH}/f-formats.png',full_page=True)
  assert not errs, errs
  print('formats OK')
finally: srv.terminate()
