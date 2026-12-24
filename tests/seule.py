# TerrainConnect ouverte seule : liste tapée, équipes, tournoi, scores, classement, fiches, fiche de marque par QR.
import subprocess,os,base64,json
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
srv=subprocess.Popen(['python3','-m','http.server','8131'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
SH=os.getenv('SHOTS','/tmp/tc'); os.makedirs(SH,exist_ok=True)
NAMES=['Léa','Hugo','Inès','Noah','Jade','Tom','Lina','Sami','Zoé','Nina','Adam','Emma','Lou','Yanis','Rose','Malo','Iris','Liam','Ana','Ethan','Mia','Paul']
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/google-chrome'),args=['--no-sandbox'])
  for vn,vp in (('ipad',{'width':1180,'height':820}),('phone',{'width':390,'height':844})):
   c=b.new_context(viewport=vp,locale='fr-FR',accept_downloads=True); p=c.new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e))); p.on('dialog',lambda d:d.accept())
   p.goto('http://127.0.0.1:8131/'); p.wait_for_timeout(300)
   p.screenshot(path=f'{SH}/{vn}-0-mode.png')
   p.locator('[data-sport=collectif]').click(); p.wait_for_timeout(100)
   p.fill('#manual','\n'.join(NAMES)); p.click('#manualUse'); p.wait_for_timeout(200)
   for _ in range(1): p.locator('[data-name=teamSize] button[data-d="1"]').click()   # 6 par équipe
   assert '4 équipes' in p.locator('.preview').first.inner_text(), p.locator('.preview').first.inner_text()
   p.locator('[data-name=mode] button[data-value=equilibre]').click()
   p.locator('[data-role=marqueur]').check(); p.wait_for_timeout(100)
   assert p.locator('.warn').count()==1
   p.locator('[data-name=courts] button[data-d="-1"]').click(); assert p.locator('.warn').count()==0   # 1 terrain
   p.locator('[data-name=scoring] button[data-value=eleves]').click()
   p.screenshot(path=f'{SH}/{vn}-1-reglages.png',full_page=True)
   p.click('#toTeams'); p.wait_for_timeout(200)
   assert p.locator('.team').count()==4
   sizes=sorted(len(t['ids']) for t in p.evaluate('TerrainConnect.state.teams')); assert sizes==[5,5,6,6],sizes
   # déplacer un élève
   first=p.locator('.team').nth(0); name=first.locator('.member').first.inner_text(); first.locator('.member').first.click(); p.locator('.team').nth(1).click(); p.wait_for_timeout(100)
   assert name in p.locator('.team').nth(1).inner_text()
   # couleur : Violet, puis la couleur d'une autre équipe (échange)
   p.locator('[data-paint]').first.click(); p.locator('#dialog [data-bg="#7b4bc4"]').click(); p.wait_for_timeout(100)
   assert p.evaluate('TerrainConnect.state.teams[0].name')=='Violet'
   other=p.evaluate('TerrainConnect.state.teams[1]')
   p.locator('[data-paint]').first.click(); p.locator(f'#dialog [data-bg="{other["bg"]}"]').click(); p.wait_for_timeout(100)
   tt=p.evaluate('TerrainConnect.state.teams'); assert tt[0]['name']==other['name'] and tt[1]['name']=='Violet', [x['name'] for x in tt]
   # temps de jeu max : 4 équipes, 1 terrain, 6 rotations → 2 au repos à chaque fois, 3 repos chacune
   p.locator('[data-name=plan] button[data-value=max]').click()
   p.screenshot(path=f'{SH}/{vn}-2-equipes.png',full_page=True)
   p.click('#build'); p.wait_for_timeout(200)
   st=p.evaluate('TerrainConnect.state.tournament'); assert st['slots']==6 and len(st['matches'])==6
   from collections import Counter
   played=Counter(x for m in st['matches'] for x in (m['a'],m['b'])); assert sorted(played.values())==[3,3,3,3], played
   p.locator('[data-step=equipes]').click(); p.locator('[data-name=plan] button[data-value=poules]').click()
   p.click('#build'); p.wait_for_timeout(200)
   st=p.evaluate('TerrainConnect.state.tournament'); assert len(st['matches'])==6 and st['slots']==6, (len(st['matches']),st['slots'])
   for m in st['matches']: assert m['roles'].get('arbitre') and m['roles'].get('marqueur') and m['roles']['arbitre'] not in (m['a'],m['b']) and m['roles']['arbitre']!=m['roles']['marqueur']
   p.screenshot(path=f'{SH}/{vn}-3-matchs.png',full_page=True)
   # score par le prof
   p.locator('.courts [data-score]').first.click(); d=p.locator('#dialog')
   for _ in range(5): d.locator('button[data-side="0"][data-d="1"]').click()
   for _ in range(3): d.locator('button[data-side="1"][data-d="1"]').click()
   d.locator('#ok').click(); p.wait_for_timeout(150)
   assert p.evaluate('TerrainConnect.state.tournament.matches[0].sets')==[[5,3]]
   # fiche de marque : QR montré par le prof, ouvert sur l'appareil de l'élève
   p.locator('.all-matches summary').click(); p.locator('.all-matches [data-qr]').nth(1).click(); p.wait_for_timeout(200)
   with c.expect_page() as np: d.locator('#openHere').click()
   s=np.value; s.wait_for_load_state(); s.on('dialog',lambda x:x.accept())
   s.locator('[data-player="0"][data-side="0"]').click(); s.locator('[data-player="0"][data-side="0"]').click(); s.locator('.tap[data-side="1"]').click()
   s.screenshot(path=f'{SH}/{vn}-4-marque.png')
   s.click('#finish'); s.wait_for_timeout(200)
   s.locator('.result .qr').screenshot(path=f'{SH}/qr.png'); s.screenshot(path=f'{SH}/{vn}-5-marque-resultat.png',full_page=True)
   # carnet personnel de l'élève : copie + ouverture du carnet, ou fichier à importer
   s.click('#ceOpen'); s.wait_for_timeout(150); assert s.locator('#ceDialog[open] .choice').count()==3
   ctxt=s.text_content('#ceDialog pre'); assert 'TERRAINCONNECT' in ctxt and 'Fiche de marque' in ctxt, ctxt
   with s.expect_download() as dl: s.click('[data-ce=file]')
   assert dl.value.suggested_filename.startswith('TerrainConnect_') and dl.value.suggested_filename.endswith('.json')
   import json as _j; dl.value.save_as('/tmp/ce.json'); _f=_j.load(open('/tmp/ce.json')); assert set(_f)=={'html','text'} and _f['text']==ctxt
   s.screenshot(path=f'{SH}/{vn}-carnet-marque.png')
   s.reload(); s.wait_for_timeout(200); assert s.locator('.result .qr').count()==1   # la fiche est gardée tant qu'on ne la vide pas
   s.click('#ficheReset'); s.wait_for_timeout(150); assert '✓ Fiche transmise' in s.inner_text('body') and not s.evaluate("Object.keys(localStorage).some(k=>k.startsWith('terrain-connect-marque-')&&!k.endsWith('-corbeille'))"), 'reset marque'
   s.screenshot(path=f'{SH}/{vn}-fiche-transmise-marque.png'); s.click('#ficheAgain'); s.wait_for_timeout(150); assert s.locator('.result .qr').count()==0 and s.locator('.tap[data-side="0"] output').inner_text()=='0', 'nouvelle fiche marque'
   s.reload(); s.wait_for_timeout(200); assert s.locator('.result .qr').count()==0, 'fiche vide après rechargement'
   d.locator('[data-close]').last.click()
   # le prof scanne : décodage réel du QR rendu
   png='data:image/png;base64,'+base64.b64encode(open(f'{SH}/qr.png','rb').read()).decode()
   txt=p.evaluate("""src=>new Promise(r=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);r(jsQR(x.getImageData(0,0,i.width,i.height).data,i.width,i.height)?.data)};i.src=src})""",png)
   assert txt and txt.startswith('TC1.'), txt
   res=p.evaluate('t=>{const r=TerrainConnect.importSheet(t);return typeof r==="string"?r:r.m.id}',txt); assert res=='m2',res
   m2=p.evaluate('TerrainConnect.state.tournament.matches[1]'); assert m2['sets']==[[2,1]] and list(m2['players'].values())==[2], m2
   p.evaluate("document.querySelector('[data-step=matchs]').click()")
   p.locator('[data-step=classement]').click(); p.screenshot(path=f'{SH}/{vn}-6-classement.png',full_page=True)
   assert p.locator('table.standings tbody tr').count()==4
   p.locator('[data-step=fiches]').click(); scorer=[k for k in m2['players']][0]
   p.locator(f'.person[data-id="{scorer}"]').click(); t=p.locator('#dialog').inner_text()
   assert 'Gagné' in t and '2 pts perso' in t, t
   p.screenshot(path=f'{SH}/{vn}-7-fiche.png')
   p.locator('#dialog [data-close]').click()
   # suivi
   p.locator('[data-step=suivi]').click(); assert 'Les élèves sur toutes les séances' in p.inner_text('main')
   # rechargement : rien n'est perdu
   p.reload(); p.wait_for_timeout(300); assert len(p.evaluate('TerrainConnect.state.tournament.matches'))==6 and p.evaluate('TerrainConnect.state.tournament.matches[1].sets')==[[2,1]]
   w=p.evaluate('document.documentElement.scrollWidth-innerWidth'); assert w<=2,w
   # raquette simple, poules de niveau
   p.locator('[data-step=reglages]').click(); p.click('#switchMode'); p.wait_for_timeout(100)
   assert 'Mode raquette' in p.inner_text('main') and p.evaluate("document.body.classList.contains('mode-raquette')")
   p.click('#toTeams'); p.locator('[data-name=poolSize] button[data-d="1"]').click(); p.locator('[data-name=poolSize] button[data-d="1"]').click()   # 6 par poule
   p.click('#build'); p.wait_for_timeout(200)
   st=p.evaluate('TerrainConnect.state.tournament'); assert len(st['pools'])==4 and len(st['matches'])==sum(n*(n-1)//2 for n in (6,6,5,5)), (len(st['pools']),len(st['matches']))
   p.locator('.courts [data-score]').first.click()
   for _ in range(11): d.locator('button[data-set="0"][data-side="0"][data-d="1"]').click()
   d.locator('#ok').click()
   p.screenshot(path=f'{SH}/{vn}-8-raquette.png')
   # montée-descente : tous les matchs du tour 1 joués, puis tour 2
   p.evaluate("TerrainConnect.state.tournament.matches.forEach((m,i)=>{if(!m.sets.length)m.sets=[[11,(i*7)%10]]})")
   before=p.evaluate("(()=>{const T=TerrainConnect.state.tournament;return T.pools.map(p=>p.teams)})()")
   p.locator('[data-step=classement]').click(); p.locator('[data-next=updown]').scroll_into_view_if_needed()
   p.screenshot(path=f'{SH}/{vn}-9-montee.png',full_page=True)
   ranks=p.evaluate("[...document.querySelectorAll('table.standings')].map(t=>[...t.querySelectorAll('tbody tr')].map(r=>r.querySelector('.pill').textContent))")
   p.click('[data-next=updown]'); p.wait_for_timeout(200)
   T=p.evaluate('TerrainConnect.state.tournament'); assert T['phase']==2 and any(m['phase']==2 for m in T['matches'])
   name=lambda i:p.evaluate(f"TerrainConnect.state.teams.find(t=>t.id==='{i}').name")
   newA=[name(i) for i in T['pools'][0]['teams']]; newB=[name(i) for i in T['pools'][1]['teams']]
   assert ranks[1][0] in newA and ranks[0][-1] in newB and ranks[0][0] in newA, (ranks[:2],newA,newB)
   assert p.locator('.courts .match').count()>0 and 'tour 2' in p.inner_text('.field h2')
   p.locator('[data-step=classement]').click(); assert p.locator('.move.up').count()==3 and p.locator('.move.down').count()==3
   p.locator('[data-step=fiches]').click(); p.locator('.person').first.click(); assert 'tours précédents' in p.locator('#dialog').inner_text().lower()
   p.locator('#dialog [data-close]').click()
   assert not errs, errs
   print(vn,'OK')
finally: srv.terminate()
