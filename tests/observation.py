# Fiches d'observation : arbitre rempli sur l'iPad du prof, auto-analyse sur l'appareil d'un élève par QR, puis scan.
import subprocess,os,base64
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
srv=subprocess.Popen(['python3','-m','http.server','8135'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
SH=os.getenv('SHOTS','/tmp/tc')
N=['Léa','Hugo','Inès','Noah','Jade','Tom','Lina','Sami','Zoé','Nina','Adam','Emma']
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/google-chrome'),args=['--no-sandbox'])
  for vn,vp in (('ipad',{'width':1180,'height':860}),('phone',{'width':390,'height':844})):
   c=b.new_context(viewport=vp,locale='fr-FR',accept_downloads=True); p=c.new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e))); p.on('dialog',lambda d:d.accept())
   p.goto('http://127.0.0.1:8135/'); p.locator('[data-sport=collectif]').click(); p.fill('#manual','\n'.join(N)); p.click('#manualUse')
   for _ in range(2): p.locator('[data-name=teamSize] button[data-d="-1"]').click()   # 3 par équipe → 4 équipes
   p.locator('[data-name=courts] button[data-d="-1"]').click()                       # 1 terrain → 2 équipes au repos
   p.locator('[data-role=coach]').check(); p.wait_for_timeout(100)
   p.screenshot(path=f'{SH}/{vn}-obs-reglages.png',full_page=True)
   p.click('#toTeams'); p.locator('[data-name=plan] button[data-value=poules]').click(); p.click('#build'); p.wait_for_timeout(200)
   btn=p.locator('.courts [data-obsm]'); assert '0/4' in btn.inner_text(), btn.inner_text()
   btn.click(); d=p.locator('#dialog'); assert d.locator('.obs-row').count()==4
   p.screenshot(path=f'{SH}/{vn}-obs-liste.png')
   # Fiche arbitre remplie ici
   d.locator('[data-fill="0"]').click(); d.locator('[data-who="0"]').click(); d.locator('[data-who="1"]').click()
   for _ in range(3): d.locator('[data-cnt="0"][data-d="1"]').click()
   d.locator('[data-crit="0"][data-lv="2"]').click(); d.locator('[data-crit="1"][data-lv="1"]').click(); d.locator('[data-crit="2"][data-lv="1"]').click(); d.locator('[data-crit="3"][data-lv="2"]').click(); d.locator('#obsText').fill('Un contact pas vu')
   p.screenshot(path=f'{SH}/{vn}-obs-arbitre.png',full_page=True)
   d.locator('#obsDone').click(); p.wait_for_timeout(200)
   T=p.evaluate('TerrainConnect.state.tournament'); o=T['obs'][0]; assert o['kind']=='arbitre' and len(o['ids'])==2 and o['d']['c'][0]==3 and o['d']['r'][:2]==[2,1] and o['d']['t']=='Un contact pas vu', o
   assert d.locator('.obs-row.is-done').count()==1
   # Auto-analyse côté A sur l'appareil de l'élève
   d.locator('[data-oqr="2"]').click(); p.wait_for_timeout(150)
   with c.expect_page() as np: d.locator('#obsOpen').click()
   s=np.value; s.wait_for_load_state(); s.on('dialog',lambda x:x.accept()); s.wait_for_timeout(200)
   s.locator('[data-who="0"]').click(); s.locator('[data-star="4"]').click(); s.locator('[data-crit="0"][data-lv="2"]').click(); s.locator('[data-ch="1"]').click()
   for i,l in [(1,1),(2,2),(3,0)]: s.locator(f'[data-crit="{i}"][data-lv="{l}"]').click()
   s.locator('#obsNext').click(); s.locator('[data-who="1"]').click(); s.locator('[data-star="2"]').click()
   for i in range(4): s.locator(f'[data-crit="{i}"][data-lv="2"]').click()
   s.locator('[data-ch="0"]').click(); s.locator('#obsDone').click(); assert 'même réponse partout' in s.inner_text('.obs-msg')   # tout pareil : il faut un exemple
   s.fill('#obsText','Mieux défendre')
   s.screenshot(path=f'{SH}/{vn}-obs-auto-eleve.png',full_page=True)
   s.locator('#obsDone').click(); s.wait_for_timeout(200); s.locator('#result .qr').screenshot(path=f'{SH}/obsqr.png'); s.screenshot(path=f'{SH}/{vn}-obs-auto-qr.png',full_page=True)
   # carnet personnel de l'élève : copie + ouverture du carnet, ou fichier à importer
   s.click('#ceOpen'); s.wait_for_timeout(150); assert s.locator('#ceDialog[open] .choice').count()==3
   ctxt=s.text_content('#ceDialog pre'); assert 'TERRAINCONNECT' in ctxt and 'Auto-analyse' in ctxt and '•' in ctxt, ctxt
   with s.expect_download() as dl: s.click('[data-ce=file]')
   assert dl.value.suggested_filename.startswith('TerrainConnect_') and dl.value.suggested_filename.endswith('.json')
   import json as _j; dl.value.save_as('/tmp/ce.json'); _f=_j.load(open('/tmp/ce.json')); assert set(_f)=={'html','text'} and _f['text']==ctxt
   s.screenshot(path=f'{SH}/{vn}-carnet-obs.png')
   s.reload(); s.wait_for_timeout(200); assert s.locator('#result .qr').count()==1   # la fiche est gardée tant qu'on ne la vide pas
   nk=s.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('terrain-connect-obs-')&&!k.endsWith('-corbeille')).length")
   s.click('#ficheReset'); s.wait_for_timeout(150); assert '✓ Fiche transmise' in s.inner_text('body') and s.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('terrain-connect-obs-')&&!k.endsWith('-corbeille')).length")==nk-1, ('reset obs', nk, s.inner_text('body')[:200], s.evaluate('Object.keys(localStorage)'))
   s.screenshot(path=f'{SH}/{vn}-fiche-transmise-obs.png'); s.click('#ficheAgain'); s.wait_for_timeout(150); assert s.locator('#result .qr').count()==0 and s.locator('#obsDone').count()==1, 'nouvelle fiche obs'
   s.reload(); s.wait_for_timeout(200); assert s.locator('#result .qr').count()==0, 'fiche vide après rechargement'
   png='data:image/png;base64,'+base64.b64encode(open(f'{SH}/obsqr.png','rb').read()).decode()
   txt=p.evaluate("""src=>new Promise(r=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);r(jsQR(x.getImageData(0,0,i.width,i.height).data,i.width,i.height)?.data)};i.src=src})""",png)
   assert txt and txt.startswith('TC1O.'), txt
   res=p.evaluate('t=>{const r=TerrainConnect.importSheet(t);return typeof r==="string"?r:r.obs}',txt); assert 'Auto-analyse · 2 fiches' in res, res
   T=p.evaluate('TerrainConnect.state.tournament'); autos=[o for o in T['obs'] if o['kind']=='auto']; assert len(autos)==2 and autos[0]['d']['s']==4 and autos[1]['d']['t']=='Mieux défendre', autos
   # Rescanner remplace sans doubler
   p.evaluate('t=>TerrainConnect.importSheet(t)',txt); assert len([o for o in p.evaluate('TerrainConnect.state.tournament.obs') if o['kind']=='auto'])==2
   p.keyboard.press('Escape'); p.locator('[data-step=fiches]').click()
   assert 'FICHES D’OBSERVATION REÇUES · 3' in p.inner_text('.obs-recap').upper()
   p.screenshot(path=f'{SH}/{vn}-obs-recap.png',full_page=True)
   who=autos[0]['ids'][0]; p.locator(f'.person[data-id="{who}"]').click(); t=p.locator('#dialog').inner_text()
   assert 'Auto-analyse' in t and 'Ressenti 4/5' in t, t
   p.locator('#dialog .obs-entry summary').first.click(); p.screenshot(path=f'{SH}/{vn}-obs-fiche-eleve.png')
   p.locator('#dialog [data-close]').last.click()
   # Personnaliser une fiche
   p.locator('[data-step=reglages]').click(); p.click('#obsCustom'); p.fill('#tc','Volants dehors\nFautes de pied'); p.click('#keep')
   assert p.evaluate("TerrainConnect.state.settings.obsTpl.arbitre.counters")==['Volants dehors','Fautes de pied']
   assert not errs, errs
   print(vn,'OK')
finally: srv.terminate()
