# Banc d'essai : des centaines de configurations (sport, format, nombre d'élèves, terrains, poules, rôles, sets),
# chaque tournoi joué jusqu'au bout avec des scores au hasard, et des vérifications à chaque étape.
import subprocess,os,random,json,sys
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
srv=subprocess.Popen(['python3','-m','http.server','8134'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
R=random.Random(int(os.getenv('SEED','7'))); N=int(os.getenv('N','400'))
CHECK=r"""(cfg)=>{
  const T=TerrainConnect.test, S=()=>TerrainConnect.state, out=[], rnd=(()=>{let x=cfg.seed;return()=>((x=(x*1103515245+12345)%2147483648)/2147483648)})();
  const fail=m=>out.push(m);
  T.players(cfg.n); T.set(cfg.settings); T.teams();
  const teams=S().teams; if(!teams.length) return ['aucune équipe'];
  const ids=new Set(teams.flatMap(t=>t.ids)); if(ids.size!==cfg.n) fail('élèves perdus ou en double dans les équipes '+ids.size+'/'+cfg.n);
  if(teams.some(t=>!t.ids.length)) fail('équipe vide');
  T.build(); let t=S().tournament; if(!t) return out.concat('pas de tournoi');
  const racket=cfg.settings.sport==='raquette', sets=()=>{ if(cfg.settings.format==='ronde'){const x=Math.floor(rnd()*30);return rnd()<.5?[[31,x]]:[[x,31]]} if(racket&&cfg.settings.setsToWin<=0){const n=cfg.settings.setsToWin===0?1:2;return Array.from({length:n},()=>[Math.floor(rnd()*12),Math.floor(rnd()*12)])} if(racket){const w=cfg.settings.setsToWin,a=[];let wa=0,wb=0;while(wa<w&&wb<w){const A=rnd()<.5;a.push(A?[11,Math.floor(rnd()*10)]:[Math.floor(rnd()*10),11]);A?wa++:wb++}return a} return [[Math.floor(rnd()*6),Math.floor(rnd()*6)]] };
  const checkSlots=()=>{ const by={}; for(const m of S().tournament.matches){ if(m.a===m.b) fail('match contre soi-même '+m.id); if(!teams.find(x=>x.id===m.a)||!teams.find(x=>x.id===m.b)) fail('équipe inconnue '+m.id); (by[m.slot]=by[m.slot]||[]).push(m) }
    for(const [k,ms] of Object.entries(by)){ const used=new Set(); if(ms.length>cfg.settings.courts) fail('trop de matchs dans la rotation '+k);
      const courts=new Set(ms.map(m=>m.court)); if(courts.size!==ms.length) fail('deux matchs sur le même terrain, rotation '+k);
      for(const m of ms){ for(const x of [m.a,m.b]){ if(used.has(x)) fail('équipe deux fois dans la rotation '+k); used.add(x) } }
      const roles=new Set(); for(const m of ms) for(const r of Object.values(m.roles)){ if(!r) continue; if(used.has(r)) fail('rôle tenu par une équipe qui joue, rotation '+k); if(roles.has(r)) fail('deux rôles pour la même équipe, rotation '+k); roles.add(r) } } };
  let guard=0, phaseDone=false;
  const playAll=()=>{ let again=true; while(again && guard++<400){ again=false; for(const m of S().tournament.matches.filter(m=>!m.sets.length)){ if(rnd()<.08){ m.ff=rnd()<.5?'a':'b'; const w=racket?cfg.settings.points||11:3; T.play(m.id,Array.from({length:racket?Math.max(1,Math.abs(cfg.settings.setsToWin)):1},()=>m.ff==='a'?[0,w]:[w,0])); } else T.play(m.id,sets()); again=true } } };
  playAll();
  const plan=cfg.settings.plan;
  if(plan==='classant' && S().tournament.pools.length>1){ T.placement(); playAll(); }
  if(plan==='coupe'){ T.final(); playAll(); }
  if(plan==='poules' && S().tournament.pools.length>1 && cfg.updown!==undefined){ T.next(Math.min(cfg.updown, Math.floor(Math.min(...S().tournament.pools.map(p=>p.teams.length))/2))); playAll(); }
  if(guard>=400) fail('le tournoi ne se termine pas');
  t=S().tournament; checkSlots();
  if(['montee','defi','suisse','atp'].includes(plan)||(plan==='coupe')) { if(T.canContinue()) fail('format dynamique non terminé'); }
  // Classement complet du premier au dernier
  const all=T.overall(); const ranks=all.map(r=>r.rank);
  if(all.length!==teams.length) fail('classement incomplet '+all.length+'/'+teams.length);
  if(new Set(all.map(r=>r.id)).size!==all.length) fail('équipe en double au classement');
  if(JSON.stringify(ranks)!==JSON.stringify(ranks.map((_,i)=>i+1))) fail('rangs non continus '+ranks.join(','));
  // Formats : règles
  if(plan==='poules'||plan==='italienne'||plan==='classant'||plan==='coupe'){
    const first=t.matches.filter(m=>(m.phase||1)===1&&!m.round); const pools=(t.phases?.[0]?Object.values(t.phases[0].ranks).reduce((a,r)=>{(a[r.pool]=a[r.pool]||0);a[r.pool]++;return a},{}):null);
    const pairs=new Set(first.map(m=>[m.a,m.b].sort().join('|'))); if(pairs.size!==first.length) fail('même rencontre deux fois dans les poules');
  }
  if(plan==='max'){ const rest={}; teams.forEach(x=>rest[x.id]=0); const slots=[...new Set(t.matches.map(m=>m.slot))]; slots.forEach(k=>{const p=new Set(t.matches.filter(m=>m.slot===k).flatMap(m=>[m.a,m.b])); teams.forEach(x=>{if(!p.has(x.id))rest[x.id]++})}); const v=Object.values(rest); if(Math.max(...v)-Math.min(...v)>1) fail('repos mal réparti '+v.join(','));
    const want=Math.min(cfg.settings.courts,Math.floor(teams.length/2)); if(slots.some(k=>t.matches.filter(m=>m.slot===k).length!==want)) fail('terrains non remplis en temps de jeu max'); }
  if(plan==='montee'||plan==='defi'){ const l=t.ladder; if(new Set(l).size!==teams.length||l.length!==teams.length) fail('échelle abîmée '+l.length); }
  if(plan==='suisse'&&cfg.settings.rotations<=Math.ceil(Math.log2(teams.length))+1){ const pr=t.matches.map(m=>[m.a,m.b].sort().join('|')); if(new Set(pr).size!==pr.length) fail('revanche en ronde suisse'); }
  if(plan==='championnat'){ const pr=t.matches.map(m=>[m.a,m.b].sort().join('|')); if(new Set(pr).size!==pr.length&&t.champFrom+cfg.settings.rotations<=(teams.length%2?teams.length:teams.length-1)) fail('même rencontre deux fois au championnat'); }
  // Suites au hasard : montée-descente, relancer, classement, groupes de niveau, phase finale, rotation de plus.
  const followups=[];
  for(let step=0; step<(cfg.follow||0); step++){
    const tt=S().tournament, dyn=['montee','defi','suisse','atp'].includes(tt.plan)||!!tt.cls;
    if(dyn && T.canContinue()) break;
    const opts=[]; if(tt.plan!=='championnat'){ if(!dyn){ if(tt.pools.length>1) opts.push('updown','placement'); opts.push('relaunch') } else if(!tt.cls&&tt.plan!=='atp') opts.push('more'); opts.push('level'); if(!tt.cls) opts.push('final') }
    if(!opts.length) break;
    const k=opts[Math.floor(rnd()*opts.length)]; followups.push(k);
    try{ ({updown:()=>T.next(Math.min(1,Math.floor(Math.min(...tt.pools.map(p=>p.teams.length))/2))),placement:T.placement,relaunch:T.relaunch,level:T.level,final:T.final,more:T.more})[k](); }catch(e){ fail('suite '+k+' : '+e.message); break }
    playAll(); checkSlots(); if((['montee','defi','suisse','atp'].includes(S().tournament.plan)||S().tournament.cls)&&T.canContinue()) fail('suite non terminée après '+followups.join(' > '));
    const all=T.overall(); if(all.length!==teams.length||JSON.stringify(all.map(r=>r.rank))!==JSON.stringify(all.map((_,i)=>i+1))) fail('classement cassé après '+followups.join(' > '));
  }
  // Fiches élèves et écrans
  for(const id of ids){ const f=T.sheet(id); if(!f||!f.row) { fail('fiche vide '+id); break } if(!(f.row.rank>=1&&f.row.rank<=f.size)) { fail('rang incohérent sur une fiche'); break } }
  for(const st of ['reglages','equipes','matchs','classement','fiches','suivi']){ try{ T.go(st); const h=document.getElementById('main').innerHTML; if(/undefined|NaN|\[object/.test(h)) fail('texte cassé à l’écran '+st+' : '+(h.match(/.{0,40}(undefined|NaN|\[object).{0,40}/)||[''])[0]); }catch(e){ fail('erreur écran '+st+' : '+e.message) } }
  return out;
}"""
def cfg(i):
    sport=R.choice(['collectif','raquette'])
    if sport=='collectif':
        plan=R.choice(['max','poules','classant','championnat','coupe','montee'])
        n=R.randint(6,32); st=dict(sport=sport,teamSize=R.randint(2,7),courts=R.randint(1,6),plan=plan,poolSize=R.randint(2,6),rotations=R.randint(1,8),mode=R.choice(['aleatoire','equilibre']),levelPools=R.random()<.3)
    else:
        plan=R.choice(['poules','italienne','montee','defi','suisse','atp','max'])
        n=R.randint(3,26) if plan!='italienne' else R.randint(3,14)
        st=dict(sport=sport,format=R.choice(['simple','simple','double','ronde']),courts=R.randint(1,8),plan=plan,poolSize=R.randint(2,7),rotations=R.randint(1,9),setsToWin=R.choice([1,2,0,-2]),levelPools=R.random()<.5,mode='aleatoire')
    if st.get('format') in ('double','ronde') and n<4: n=4
    st['roles']=dict(arbitre=R.random()<.6,marqueur=R.random()<.3,coach=R.random()<.3)
    st['scoring']='prof'
    return dict(n=n,settings=st,seed=R.randint(1,10**6),updown=R.choice([None,0,1,2]),follow=R.choice([0,1,2,3]))
fails=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN','/usr/bin/google-chrome'),args=['--no-sandbox'])
  p=b.new_context(viewport={'width':1180,'height':860}).new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e)))
  p.on('dialog',lambda d:d.accept())
  p.goto('http://127.0.0.1:8134/'); p.wait_for_timeout(300)
  for i in range(N):
    c=cfg(i)
    try: r=p.evaluate(CHECK,c)
    except Exception as e: r=['exception : '+str(e)[:200]]
    if errs: r=r+['erreur page : '+errs[0][:200]]; errs.clear()
    if r: fails.append((c,r))
  print(f'{N} configurations · {len(fails)} en échec')
  seen={}
  for c,r in fails:
    for m in r:
      k=m.split(' ')[0:4]; k=' '.join(k)
      seen.setdefault(k,[]).append((c,m))
  for k,v in sorted(seen.items(),key=lambda x:-len(x[1])):
    c,m=v[0]; print(f'× {len(v)} · {m}\n    ex : n={c["n"]} {json.dumps(c["settings"],ensure_ascii=False)} updown={c["updown"]}')
finally: srv.terminate()
sys.exit(1 if fails else 0)
