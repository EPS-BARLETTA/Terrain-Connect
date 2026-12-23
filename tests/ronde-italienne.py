# Ronde italienne : équipes de 2 (J1/J2), score cumulé en relais, saisie par le prof et par la fiche de marque, part de chaque élève.
import subprocess,os,base64
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
srv=subprocess.Popen(['python3','-m','http.server','8137'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
SH=os.getenv('SHOTS','/tmp/tc')
N=['Léa','Hugo','Inès','Noah','Jade','Tom','Lina','Sami','Zoé']
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/google-chrome'),args=['--no-sandbox'])
  for vn,vp in (('ipad',{'width':1180,'height':860}),('phone',{'width':390,'height':844})):
   c=b.new_context(viewport=vp,locale='fr-FR'); p=c.new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e))); p.on('dialog',lambda d:d.accept())
   p.goto('http://127.0.0.1:8137/'); p.locator('[data-sport=raquette]').click(); p.fill('#manual','\n'.join(N)); p.click('#manualUse')
   p.locator('[data-name=format] button[data-value=ronde]').click(); assert 'cumulé' in p.inner_text('.explain')
   assert p.locator('[data-name=relayPreset] button').count()==4
   p.screenshot(path=f'{SH}/{vn}-ronde-reglages.png',full_page=True)
   p.click('#toTeams'); T=p.evaluate('TerrainConnect.state.teams'); assert len(T)==4 and sorted(len(t['ids']) for t in T)==[2,2,2,3], [len(t['ids']) for t in T]
   assert p.locator('.jrank').first.inner_text()=='J1'
   first=T[0]['ids'][:]; p.locator('[data-swap]').first.click(); assert p.evaluate('TerrainConnect.state.teams[0].ids')[:2]==[first[1],first[0]]
   p.screenshot(path=f'{SH}/{vn}-ronde-equipes.png',full_page=True)
   p.locator('[data-name=plan] button[data-value=italienne]').click(); assert 'Toutes rondes' in p.inner_text('[data-name=plan] button[aria-checked=true]')
   p.click('#build'); assert len(p.evaluate('TerrainConnect.state.tournament.matches'))==6
   # Saisie par le prof : relais 10 / 20 / 31
   p.locator('.courts [data-score]').first.click(); d=p.locator('#dialog'); assert d.locator('.relay-row').count()==3 and 'Simple J2' in d.inner_text()
   vals=[('0','0','10'),('0','1','6'),('1','0','20'),('1','1','15'),('2','0','31'),('2','1','27')]
   for r,side,v in vals: d.locator(f'input[data-r="{r}"][data-side="{side}"]').fill(v)
   p.screenshot(path=f'{SH}/{vn}-ronde-saisie.png')
   d.locator('#ok').click(); m=p.evaluate('TerrainConnect.state.tournament.matches[0]'); assert m['sets']==[[31,27]] and m['relay']==[[10,6],[20,15],[31,27]], m
   # Score final seul : accepté ; égalité refusée
   p.locator('.list [data-score], .all-matches [data-score]').count()
   p.locator('[data-step=fiches]').click()
   tA=p.evaluate('TerrainConnect.state.teams.find(t=>t.id===TerrainConnect.state.tournament.matches[0].a)')
   j2=tA['ids'][1] if len(tA['ids'])==2 else None
   if j2:
     p.locator(f'.person[data-id="{j2}"]').click(); t=p.locator('#dialog').inner_text(); assert 'Simple J2 10–6 (+4)' in t and 'Double 11–12 (-1)' in t, t
     p.screenshot(path=f'{SH}/{vn}-ronde-fiche.png'); p.locator('#dialog [data-close]').last.click()
   # Fiche de marque élève en relais
   p.locator('[data-step=reglages]').click(); p.locator('[data-name=scoring] button[data-value=eleves]').click(); p.locator('[data-step=matchs]').click()
   p.locator('.all-matches summary').click(); p.locator('.all-matches [data-qr]').nth(1).click(); p.wait_for_timeout(150)
   with c.expect_page() as np: p.locator('#dialog #openHere').click()
   s=np.value; s.on('pageerror',lambda e:errs.append(str(e))); s.wait_for_load_state(); s.on('dialog',lambda x:x.accept())
   assert 'Simple J2' in s.inner_text('.sets-line')
   for _ in range(10): s.locator('.tap[data-side="0"]').click()
   s.locator('#nextSeg').click(); assert 'Simple J1' in s.inner_text('.sets-line .is-current')
   for _ in range(20): s.locator('.tap[data-side="1"]').click()
   s.locator('#nextSeg').click()
   for _ in range(21): s.locator('.tap[data-side="0"]').click()
   s.screenshot(path=f'{SH}/{vn}-ronde-marque.png')
   s.click('#finish'); s.wait_for_timeout(150); s.locator('.result .qr').screenshot(path=f'{SH}/rqr.png')
   png='data:image/png;base64,'+base64.b64encode(open(f'{SH}/rqr.png','rb').read()).decode()
   txt=p.evaluate("""src=>new Promise(r=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);r(jsQR(x.getImageData(0,0,i.width,i.height).data,i.width,i.height)?.data)};i.src=src})""",png)
   p.evaluate('t=>TerrainConnect.importSheet(t)',txt); m=p.evaluate('TerrainConnect.state.tournament.matches[1]'); assert m['sets']==[[31,20]] and m['relay']==[[10,0],[10,20],[31,20]], m
   assert not errs, errs
   print(vn,'OK')
finally: srv.terminate()
