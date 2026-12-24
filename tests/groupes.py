# Fiches de groupe : QR par poule, matchs prévus + match ajouté par les élèves, scan, puis « Et maintenant ? » (montée-descente,
# groupes de niveau, phase finale, arrêter), et version papier.
import subprocess,os,base64
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
srv=subprocess.Popen(['python3','-m','http.server','8139'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
SH=os.getenv('SHOTS','/tmp/tc')
N=['Léa','Hugo','Inès','Noah','Jade','Tom','Lina','Sami','Zoé']
DECODE="""src=>new Promise(r=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);r(jsQR(x.getImageData(0,0,i.width,i.height).data,i.width,i.height)?.data)};i.src=src})"""
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/google-chrome'),args=['--no-sandbox'])
  for vn,vp in (('ipad',{'width':1180,'height':860}),('phone',{'width':390,'height':844})):
   c=b.new_context(viewport=vp,locale='fr-FR',accept_downloads=True); p=c.new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e))); p.on('dialog',lambda d:d.accept())
   p.add_init_script("window.print=()=>{window.__printed=(window.__printed||0)+1}")
   p.goto('http://127.0.0.1:8139/'); p.locator('[data-sport=raquette]').click(); p.fill('#manual','\n'.join(N)); p.click('#manualUse')
   p.locator('[data-name=courts] button[data-d="-1"]').click()   # 3 terrains
   p.click('#toTeams'); p.locator('[data-name=poolSize] button[data-d="-1"]').click()   # poules de 3
   p.click('#build'); p.wait_for_timeout(200)
   G=p.evaluate('TerrainConnect.test.groups().map(g=>[g.gid,g.matches.length,g.add])'); assert len(G)==3 and all(n==3 and a for _,n,a in G), G
   p.locator('.groups-card').scroll_into_view_if_needed(); p.screenshot(path=f'{SH}/{vn}-groupes-tableau.png')
   # Poule A sur l'appareil d'un élève : 3 matchs prévus + 1 match ajouté
   p.locator('[data-gqr="0"]').click()
   with c.expect_page() as np: p.locator('#dialog #gOpen').click()
   s=np.value; s.on('pageerror',lambda e:errs.append(str(e))); s.wait_for_load_state(); s.on('dialog',lambda x:x.accept())
   assert s.locator('.gm').count()==3
   assert 'Maintenant' in s.inner_text('#gmNow') and 'Ensuite' in s.inner_text('#gmNow') and s.locator('.gm.is-now').count()==1 and 'Arbitre' in s.inner_text('.gm.is-now')
   for k,(x,y) in enumerate([(11,4),(6,11),(11,9)]):
     s.locator(f'.gm[data-k="{k}"] input[data-row="0"][data-x="0"]').fill(str(x)); s.locator(f'.gm[data-k="{k}"] input[data-row="0"][data-x="1"]').fill(str(y))
   s.click('#gmAdd'); new=s.locator('.gm[data-new="1"]')
   opts=new.locator('select[data-side=a] option').all_inner_texts(); assert len(opts)==4 and set(opts[1:])<=set(N), opts
   new.locator('select[data-side=a]').select_option('0'); new.locator('select[data-side=b]').select_option('1')
   new.locator('input[data-row="0"][data-x="0"]').fill('11'); new.locator('input[data-row="0"][data-x="1"]').fill('7')
   s.screenshot(path=f'{SH}/{vn}-groupe-eleve.png',full_page=True)
   s.click('#gmDone'); s.wait_for_timeout(200); s.locator('#result .qr').screenshot(path=f'{SH}/gqr.png'); s.screenshot(path=f'{SH}/{vn}-groupe-qr.png',full_page=True)
   png='data:image/png;base64,'+base64.b64encode(open(f'{SH}/gqr.png','rb').read()).decode()
   txt=p.evaluate(DECODE,png); assert txt and txt.startswith('TC1G.'), txt
   # carnet personnel de l'élève : copie + ouverture du carnet, ou fichier à importer
   s.click('#ceOpen'); s.wait_for_timeout(150); assert s.locator('#ceDialog[open] .choice').count()==3
   ctxt=s.text_content('#ceDialog pre'); assert 'TERRAINCONNECT' in ctxt and '11–4' in ctxt and '(match ajouté)' in ctxt, ctxt
   with s.expect_download() as dl: s.click('[data-ce=file]')
   assert dl.value.suggested_filename.startswith('TerrainConnect_') and dl.value.suggested_filename.endswith('.json')
   import json as _j; dl.value.save_as('/tmp/ce.json'); _f=_j.load(open('/tmp/ce.json')); assert set(_f)=={'html','text'} and _f['text']==ctxt
   s.screenshot(path=f'{SH}/{vn}-carnet-groupe.png')
   s.reload(); s.wait_for_timeout(200); assert s.locator('#result .qr').count()==1   # la fiche est gardée tant qu'on ne la vide pas
   s.click('#ficheReset'); s.wait_for_timeout(150); assert '✓ Fiche transmise' in s.inner_text('body') and not s.evaluate("Object.keys(localStorage).some(k=>k.startsWith('terrain-connect-groupe-')&&!k.endsWith('-corbeille'))"), 'reset groupe'
   s.screenshot(path=f'{SH}/{vn}-fiche-transmise-groupe.png'); s.click('#ficheAgain'); s.wait_for_timeout(150); assert s.locator('#result .qr').count()==0 and s.locator('.gm').count()==3 and s.locator('.gm[data-new="1"]').count()==0 and s.locator('.gm input').first.input_value()=='', 'nouvelle fiche groupe'
   s.reload(); s.wait_for_timeout(200); assert s.locator('#result .qr').count()==0, 'fiche vide après rechargement'
   p.keyboard.press('Escape')
   res=p.evaluate('t=>{const r=TerrainConnect.importSheet(t);return typeof r==="string"?r:r.msg}',txt); assert '4 scores reçus dont 1 match ajouté' in res, res
   assert p.evaluate('TerrainConnect.importSheet') and '4 scores' in p.evaluate('t=>{const r=TerrainConnect.importSheet(t);return r.msg}',txt)   # rescan : pas de doublon
   T=p.evaluate('TerrainConnect.state.tournament'); assert len([m for m in T['matches'] if m.get('added')])==1 and sum(1 for m in T['matches'] if m['sets'])==4
   # Poule B remplie sur l'iPad du prof
   p.locator('[data-gfill="1"]').click(); d=p.locator('#dialog')
   for k in range(3): d.locator(f'.gm[data-k="{k}"] input[data-row="0"][data-x="0"]').fill('11'); d.locator(f'.gm[data-k="{k}"] input[data-row="0"][data-x="1"]').fill(str(k+3))
   d.locator('#gmDone').click(); p.wait_for_timeout(200)
   # Poule C : on ne note qu'un match → avertissement dans « Et maintenant ? »
   g2=p.evaluate("TerrainConnect.test.groups()[2].matches.map(m=>m.id)")
   p.evaluate("ids=>{const g=TerrainConnect.test.groups()[2];TerrainConnect.test.payload(g);return TerrainConnect.test.importGroup({k:TerrainConnect.state.tournament.id,g:g.gid,r:ids.map(i=>({i,s:[[11,2]]}))})}",g2)
   p.locator('[data-step=matchs]').click()
   assert p.locator('.next-card').count()==1 and 'Ronde terminée' in p.inner_text('.next-card'), p.inner_text('.next-card') if p.locator('.next-card').count() else 'pas de carte'
   p.locator('.next-card').scroll_into_view_if_needed(); p.screenshot(path=f'{SH}/{vn}-et-maintenant.png')
   # Montée-descente → tour 2, puis groupes de niveau, puis phase finale jouée, puis arrêter
   p.locator('.next-card [data-next=updown]').click(); T=p.evaluate('TerrainConnect.state.tournament'); assert T['phase']==2
   for gi in range(3):
     ids=p.evaluate(f"TerrainConnect.test.groups()[{gi}].matches.map(m=>m.id)")
     p.evaluate("([gi,ids])=>{const g=TerrainConnect.test.groups()[gi];TerrainConnect.test.payload(g);return TerrainConnect.test.importGroup({k:TerrainConnect.state.tournament.id,g:g.gid,r:ids.map((i,n)=>({i,s:[[11,n]]}))})}",[gi,ids])
   p.locator('[data-step=classement]').click(); p.locator('[data-step=matchs]').click(); p.locator('.next-card [data-next=level]').click(); T=p.evaluate('TerrainConnect.state.tournament'); assert T['phase']==3 and T['plan']=='poules'
   p.evaluate("TerrainConnect.state.tournament.matches.filter(m=>!m.sets.length).forEach(m=>TerrainConnect.test.play(m.id,[[11,5]]))")
   p.locator('[data-step=classement]').click(); p.locator('[data-step=matchs]').click(); p.locator('.next-card [data-next=final]').click(); T=p.evaluate('TerrainConnect.state.tournament'); assert T['cls'] and T['plan']=='coupe'
   assert p.evaluate("TerrainConnect.test.groups().length")>=1 and not any(g[2] for g in p.evaluate('TerrainConnect.test.groups().map(g=>[g.gid,0,g.add])'))
   for _ in range(8):
     ids=p.evaluate("TerrainConnect.state.tournament.matches.filter(m=>!m.sets.length).map(m=>m.id)")
     if not ids: break
     for i in ids: p.evaluate("i=>TerrainConnect.test.play(i,[[11,4]])",i)
   assert not p.evaluate('TerrainConnect.test.canContinue()')
   p.locator('[data-step=classement]').click(); p.locator('[data-step=matchs]').click(); p.locator('.next-card [data-next=stop]').click(); assert p.evaluate('TerrainConnect.state.tournament.closed')
   assert 'Tournoi terminé' in p.inner_text('.next-card') and p.locator('.groups-card').count()==0
   ranks=[r['rank'] for r in p.evaluate('TerrainConnect.test.overall()')]; assert ranks==list(range(1,10)), ranks
   p.locator('[data-step=fiches]').click(); p.locator('.person').first.click(); assert 'tours précédents' in p.locator('#dialog').inner_text().lower(); p.keyboard.press('Escape')
   # Version papier : une page par groupe
   p.locator('[data-next=reopen]').first.click() if p.locator('[data-next=reopen]').count() else None
   p.locator('[data-step=reglages]').click(); p.locator('[data-step=equipes]').click(); p.click('#build'); p.locator('[data-step=matchs]').click()
   p.click('#gPrint'); p.wait_for_timeout(300); assert p.evaluate('window.__printed')==1 and p.locator('#print .print-page').count()==3
   p.emulate_media(media='print'); p.screenshot(path=f'{SH}/{vn}-groupe-papier.png',full_page=True); p.emulate_media(media='screen')
   assert not errs, errs
   print(vn,'OK')
finally: srv.terminate()
