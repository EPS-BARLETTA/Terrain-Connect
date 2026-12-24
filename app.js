'use strict';
// TerrainConnect : équipes selon les présents et les terrains, tournoi en poules, rôles, fiches de marque et fiches élèves.
// Ouverte depuis le carnet : la classe arrive avec l'appel et chaque élève reçoit son bilan dans sa fiche.
// Ouverte seule : la liste des joueurs se tape dans les réglages et tout reste sur l'appareil.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const KEY = 'terrain-connect-v1';
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
  const nth = n => (n === 1 ? '1ᵉʳ' : n + 'ᵉ');
  const dateFr = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', {weekday: 'short', day: 'numeric', month: 'short'});

  // Couleurs de chasubles.
  const COLORS = [['Rouge', '#d93a3a', '#fff'], ['Bleu', '#2563c9', '#fff'], ['Vert', '#1f9a55', '#fff'], ['Jaune', '#f4c51b', '#2b2300'], ['Orange', '#f07c1d', '#fff'], ['Violet', '#7b4bc4', '#fff'],
    ['Rose', '#e85aa0', '#fff'], ['Turquoise', '#139c9c', '#fff'], ['Noir', '#262a30', '#fff'], ['Blanc', '#f4f5f7', '#1c2430'], ['Gris', '#7d8792', '#fff'], ['Marron', '#8a5a33', '#fff']];
  const color = i => { const c = COLORS[i % COLORS.length], n = Math.floor(i / COLORS.length); return {name: c[0] + (n ? ' ' + (n + 1) : ''), bg: c[1], fg: c[2]}; };
  const DYNAMIC = ['montee', 'defi', 'suisse', 'atp'];
  // Les formats de tournoi, avec l'explication pour les collègues.
  const FORMATS = {
    max: ['⚡ Temps de jeu max', 'tous les terrains occupés à chaque rotation',
      'Tous les terrains sont occupés à chaque rotation. Ceux qui se reposent changent à chaque fois (jamais deux fois de suite si possible) et on évite de rejouer le même adversaire. C’est le format qui donne le plus de temps de pratique. Classement aux points.'],
    poules: ['🏆 Poules', 'chacun rencontre toute sa poule, puis montée-descente',
      'Les joueurs sont répartis en poules. Dans chaque poule, chacun rencontre tous les autres. Avec les poules de niveau, les meilleurs jouent ensemble. À la fin d’un tour, « Continuer le tournoi » fait monter les premiers et descendre les derniers dans de nouvelles poules.'],
    italienne: ['🔄 Toutes rondes', 'poule unique : tout le monde rencontre tout le monde',
      'Une seule poule : chacun rencontre tous les autres, une seule fois. C’est le classement le plus juste, mais le plus long : 8 joueurs = 28 matchs, 12 joueurs = 66 matchs. Pour un grand groupe, préfère les poules.'],
    montee: ['↕️ Montée-descente', 'le gagnant monte d’un terrain, le perdant descend',
      'Les terrains sont classés : le terrain 1 est le plus fort. À chaque rotation, le gagnant monte d’un terrain et le perdant descend d’un terrain. Au terrain 1, le gagnant reste ; au dernier terrain, le perdant reste. Très vite, chacun joue contre des adversaires de son niveau. Le classement, c’est le terrain où l’on termine. En cas d’égalité, celui qui était sur le terrain le plus fort garde sa place. Si le nombre est impair, un joueur ou une équipe attend et entre au dernier terrain à la rotation suivante.'],
    defi: ['🪜 Défi (échelle)', 'on défie son voisin de classement pour lui prendre sa place',
      'Les joueurs forment une échelle, c’est-à-dire une liste classée. À chaque rotation, chacun affronte son voisin : 1 contre 2, 3 contre 4… puis à la rotation suivante 2 contre 3, 4 contre 5… Si le moins bien classé gagne, les deux échangent leur place. L’échelle à la fin, c’est le classement.'],
    suisse: ['🇨🇭 Ronde suisse', 'on affronte ceux qui ont le même nombre de victoires',
      'À chaque ronde, on fait jouer ensemble ceux qui ont le même nombre de victoires, sans jamais rejouer le même adversaire. Personne n’est éliminé, et après quelques rondes chacun joue contre des adversaires de son niveau. Si le nombre est impair, un joueur est exempt et marque le point de la victoire. Départage : le total des victoires des adversaires rencontrés (Buchholz), puis la différence de points.'],
    atp: ['🎾 Tournoi ATP', 'tableau à élimination directe, avec consolante',
      'Un tableau à élimination directe, comme à Roland-Garros. Les têtes de série sont placées pour ne pas se rencontrer trop tôt, avec des exempts au premier tour si le nombre ne tombe pas juste. Les perdants de leur premier match jouent un tableau consolante : tout le monde continue à jouer. Classement : le tour atteint, tableau principal d’abord.'],
  };
  Object.assign(FORMATS, {
    classant: ['🥇 Poules classantes', 'des poules, puis des matchs pour chaque place',
      'D’abord des poules. Ensuite, les premiers de chaque poule se rencontrent pour les premières places, les deuxièmes pour les places suivantes, et ainsi de suite. Tout le monde joue jusqu’au bout et le classement va du premier au dernier.'],
    championnat: ['📅 Championnat', 'mêmes équipes, toutes les rencontres au fil des séances',
      'Les équipes restent les mêmes pendant tout le cycle et chacune rencontre toutes les autres, au fil des séances : tu choisis combien de journées se jouent aujourd’hui. Le classement s’additionne de séance en séance, comme un vrai championnat. Quand toutes les journées sont jouées, on peut lancer les matchs retour.'],
    coupe: ['🌍 Coupe du monde', 'phase de groupes, puis phase finale sans élimination',
      'Une phase de groupes (des poules), puis une phase finale où personne n’est éliminé : les gagnants jouent pour les meilleures places, les perdants pour les places suivantes, jusqu’au match pour chaque place. En cas d’égalité en phase finale, l’équipe la mieux classée en groupe passe. Classement complet du premier au dernier.'],
  });
  FORMATS.poules[1] = 'chacun rencontre toute sa poule';
  const formatsFor = () => racket() ? ['poules', 'italienne', 'montee', 'defi', 'suisse', 'atp', 'max'] : ['max', 'poules', 'classant', 'championnat', 'coupe', 'montee'];
  const POOLED = ['poules', 'classant', 'coupe'];
  // Ronde italienne (EPS, UNSS) : rencontre entre équipes de 2, score cumulé en relais.
  // J2 contre J2, puis J1 contre J1 en continuant le score, puis le double jusqu'au score final.
  const RELAYS = {
    unss: ['UNSS Duo · 10 / 20 / 31', [['s', 2, 10], ['s', 1, 20], ['d', 0, 31]]],
    p25: ['25 points · 10 / 20 / 25', [['s', 2, 10], ['s', 1, 20], ['d', 0, 25]]],
    simples: ['Deux simples · 15 / 30', [['s', 2, 15], ['s', 1, 30]]],
    p21: ['21 points · 7 / 14 / 21', [['s', 2, 7], ['s', 1, 14], ['d', 0, 21]]],
  };
  const ronde = () => racket() && state.settings.format === 'ronde';
  const relay = () => (state.settings.relay || RELAYS[state.settings.relayPreset || 'unss'][1]);
  // Joueurs d'une équipe pour un relais : J1 = premier de l'équipe (le plus fort). À trois, un joueur souffle à chaque rencontre.
  function relayPlayers(tid, m) {
    const ids = team(tid)?.ids || [];
    if (ids.length <= 2) return ids;
    const out = m.slot % ids.length;
    return ids.filter((_, i) => i !== out);
  }
  const relayLabel = (seg, m) => seg[0] === 'd' ? 'Double' : `Simple J${seg[1]} · ${esc(nameOf(relayPlayers(m.a, m)[seg[1] - 1]))} contre ${esc(nameOf(relayPlayers(m.b, m)[seg[1] - 1]))}`;
  const POOL = i => 'Poule ' + String.fromCharCode(65 + i);

  // Réglages propres à chaque mode : chacun garde les siens.
  const defaults = sport => sport === 'raquette'
    ? {sport, format: 'simple', courts: 4, teamSize: 2, mode: 'aleatoire', poolSize: 4, levelPools: true, plan: 'poules', rotations: 6, roles: {arbitre: true, marqueur: false, coach: false}, scoring: 'prof', setsToWin: 1, points: 11, minutes: 8, obs: {arbitre: true, coach: true, auto: true}}
    : {sport, format: 'simple', courts: 2, teamSize: 5, mode: 'aleatoire', poolSize: 4, levelPools: false, plan: 'max', rotations: 6, roles: {arbitre: true, marqueur: false, coach: false}, scoring: 'prof', setsToWin: 1, points: 11, minutes: 6, obs: {arbitre: true, coach: true, auto: true}};
  const fresh = () => ({
    v: 1, step: 'reglages', date: today(), activity: '', manual: '', roster: [], chosen: false, bySport: {},
    settings: {sport: 'collectif', format: 'simple', courts: 2, teamSize: 5, mode: 'aleatoire', poolSize: 4, levelPools: false, plan: 'max', rotations: 6,
      roles: {arbitre: true, marqueur: false, coach: false}, scoring: 'prof', setsToWin: 1, points: 11, minutes: 6, obs: {arbitre: true, coach: true, auto: true}},
    teams: [], tournament: null, fixed: null, history: [],
  });

  // Photos du trombinoscope reçues du carnet : gardées en mémoire seulement, jamais enregistrées ni envoyées.
  let photos = {};
  let state = fresh(), classe = null, timer = {left: 0, running: false, id: 0, slot: 0};
  const embedded = !!(window.Carnet && Carnet.embedded);

  // ---------- Enregistrement ----------
  // Historique compact à l'enregistrement : un match = [équipe A, équipe B, score, points perso, forfait] (indices dans h.teams).
  // En mémoire, il est déplié comme avant. Environ 2 fois moins de place : le carnet garde 500 ko par appli.
  function packHistory(list) {
    return (list || []).map(h => {
      if (!h.matches?.length || !h.teams?.length || !h.teams.every(x => x.id)) return h;
      const at = h.teams.map(x => x.name), z = [];
      for (const m of h.matches) { const i = at.indexOf(m.an), j = at.indexOf(m.bn); if (i < 0 || j < 0 || h.teams[i].id !== m.ta || h.teams[j].id !== m.tb) return h; z.push([i, j, m.s, m.p && Object.keys(m.p).length ? m.p : 0, ...(m.ff ? [m.ff] : [])]); }
      const {matches, ...rest} = h; return {...rest, mz: z};
    });
  }
  function unpackHistory(list) {
    return (list || []).map(h => {
      if (!Array.isArray(h.mz)) return h;
      const {mz, ...rest} = h, T = h.teams || [];
      return {...rest, matches: mz.filter(x => T[x[0]] && T[x[1]]).map(([i, j, s, pp, ff]) => ({a: T[i].ids, b: T[j].ids, an: T[i].name, bn: T[j].name, ta: T[i].id, tb: T[j].id, s, p: pp || {}, ...(ff ? {ff} : {})}))};
    });
  }
  const packed = (st = state) => ({...st, history: packHistory(st.history)});
  let saveTimer = 0;
  function save() {
    recordHistory();
    if (!embedded) {
      // Ouverte seule : tout est gardé sur l'appareil tout de suite.
      try { localStorage.setItem(KEY, JSON.stringify(packed())); } catch { toast('Enregistrement impossible sur cet appareil. Fais une sauvegarde dans « Suivi ».'); }
      return;
    }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushCarnet, 400);
  }
  function flushCarnet() {
    clearTimeout(saveTimer); saveTimer = 0;
    if (!classe) return;
    // Le carnet garde 500 ko par appli : si c'est trop lourd, la photo « Annuler » reste seulement en mémoire.
    let data = packed();
    if (JSON.stringify(data).length > 400000) data = {...data, undo: undefined};
    // Encore trop lourd : les phrases des fiches anciennes partent (les niveaux restent).
    if (JSON.stringify(data).length > 450000) data = {...data, history: data.history.map((h, i, all) => i < all.length - 5 && h.obs ? {...h, obs: h.obs.map(o => ({...o, d: {...o.d, t: ''}}))} : h)};
    Carnet.storage.set({tc: 1, data}).catch(() => toast(JSON.stringify(data).length > 480000 ? 'Suivi trop lourd pour le carnet : va dans « Suivi » → « Archiver les séances anciennes ».' : 'Travail non gardé dans le carnet. Réessaie.'));
    sendResults();
  }
  addEventListener('pagehide', () => { if (embedded && saveTimer) flushCarnet(); });
  if (embedded) Carnet.onClose?.(() => { clearTimeout(saveTimer); saveTimer = 0; if (!classe) return; sendResults(); return Carnet.storage.set({tc: 1, data: packed()}); });

  function restore(saved, sameDay) {
    if (!saved || saved.v !== 1) return;
    const keep = fresh();
    saved = {...saved, history: unpackHistory(saved.history)};
    state = {...keep, ...saved, settings: {...keep.settings, ...saved.settings, roles: {...keep.settings.roles, ...saved.settings?.roles}}};
    if (saved.chosen === undefined) state.chosen = !!(saved.teams?.length || saved.tournament || saved.history?.length);
    if (!sameDay) { Object.assign(state, {teams: [], tournament: null, step: 'reglages'}); delete state.undo; if (state.coop?.date !== state.date) state.coop = null; }
  }

  // ---------- Joueurs ----------
  const players = () => state.roster.filter(p => p.active !== false);
  const person = id => state.roster.find(p => p.id === id);
  const nameOf = id => person(id)?.name || 'Élève';
  const team = id => state.teams.find(t => t.id === id);
  const teamOf = id => state.teams.find(t => t.ids.includes(id));
  const racket = () => state.settings.sport === 'raquette';
  const solo = () => racket() && state.settings.format === 'simple';

  function useManual(text) {
    const names = [...new Set(text.split(/\n|,|;/).map(x => x.trim()).filter(Boolean))].slice(0, 80);
    state.manual = names.join('\n');
    state.roster = names.map(name => ({id: 'n:' + name.toLowerCase(), name, active: true, status: 'Présent'}));
  }

  // Niveau tiré des séances précédentes : victoires et écart de points.
  function rating(id) {
    let w = 0, l = 0, diff = 0;
    for (const h of state.history) {
      if (h.id === state.tournament?.id) continue;
      for (const m of h.matches) {
        const side = m.a.includes(id) ? 0 : m.b.includes(id) ? 1 : -1;
        if (side < 0) continue;
        const r = outcome(m.s, side, h.sport === 'raquette');
        if (r.res === 'V') w++; else if (r.res === 'D') l++;
        diff += r.pf - r.pc;
      }
    }
    return (w + 1) / (w + l + 2) + diff / 10000 + Math.random() / 1e6;
  }

  // ---------- Équipes ----------
  function teamPlan() {
    const n = players().length, s = state.settings;
    if (solo()) return {count: n, sizes: Array(n).fill(1)};
    const size = racket() ? 2 : s.teamSize;
    const count = racket() ? Math.max(1, Math.floor(n / 2)) : Math.max(2, Math.min(24, Math.round(n / size) || 1));
    const sizes = Array.from({length: count}, (_, i) => Math.floor(n / count) + (i < n % count ? 1 : 0));
    return {count, sizes};
  }
  function buildTeams() {
    const s = state.settings, list = players();
    if (solo()) {
      state.teams = list.map(p => ({id: 't' + p.id, name: p.name, bg: '#e8eef5', fg: '#14293e', ids: [p.id]}));
      return;
    }
    const {count} = teamPlan(), bins = Array.from({length: count}, () => []);
    if (s.mode === 'carnet' && classe?.groups?.length) {
      state.teams = classe.groups.map((g, i) => ({id: 'g' + g.id, ...color(i), name: g.name, ids: g.students.filter(id => list.some(p => p.id === id))})).filter(t => t.ids.length);
      const placed = new Set(state.teams.flatMap(t => t.ids));
      list.filter(p => !placed.has(p.id)).forEach(p => [...state.teams].sort((a, b) => a.ids.length - b.ids.length)[0]?.ids.push(p.id));
      return;
    }
    if (s.mode === 'competition' && state.fixed?.sport === s.sport && state.fixed.format === (racket() ? s.format : '')) {
      state.teams = state.fixed.teams.map(t => ({...t, ids: t.ids.filter(id => list.some(p => p.id === id))}));
      const placed = new Set(state.fixed.teams.flatMap(t => t.ids));
      // Nouvel élève : il rejoint l'équipe la moins nombreuse et y reste.
      list.filter(p => !placed.has(p.id)).forEach(p => {
        const small = [...state.teams].sort((a, b) => a.ids.length - b.ids.length)[0];
        small.ids.push(p.id); state.fixed.teams.find(t => t.id === small.id).ids.push(p.id);
      });
      return;
    }
    let order = s.mode === 'aleatoire' ? shuffle(list) : [...list].sort((a, b) => rating(b.id) - rating(a.id));
    // Équilibrées : distribution en serpent (1-2-3-3-2-1) des plus forts aux plus faibles.
    order.forEach((p, i) => {
      const lap = Math.floor(i / count), at = i % count;
      bins[s.mode === 'aleatoire' ? at : (lap % 2 ? count - 1 - at : at)].push(p.id);
    });
    state.teams = bins.map((ids, i) => ({id: 't' + uid(), ...color(i), ids}));
    // Ronde italienne : J1 = le plus fort de l'équipe (d'après les séances passées).
    if (racket() && s.format === 'ronde') state.teams.forEach(t => t.ids.sort((x, y) => rating(y) - rating(x)));
    if (s.mode === 'competition') state.fixed = {sport: s.sport, format: racket() ? s.format : '', teams: state.teams.map(t => ({...t, ids: [...t.ids]}))};
  }

  // ---------- Poules et planning ----------
  function poolPlan(n = state.teams.length) {
    const size = Math.max(2, Math.min(n, state.settings.poolSize));
    const count = Math.max(1, Math.ceil(n / size));
    const sizes = Array.from({length: count}, (_, i) => Math.floor(n / count) + (i < n % count ? 1 : 0));
    const matches = sizes.reduce((a, k) => a + k * (k - 1) / 2, 0);
    return {count, sizes, matches};
  }
  function roundRobin(ids) {
    const list = [...ids];
    if (list.length % 2) list.push(null);
    const rounds = [], n = list.length;
    for (let r = 0; r < n - 1; r++) {
      const round = [];
      for (let i = 0; i < n / 2; i++) {
        const a = list[i], b = list[n - 1 - i];
        if (a && b) round.push(r % 2 ? [b, a] : [a, b]);
      }
      rounds.push(round);
      list.splice(1, 0, list.pop());
    }
    return rounds;
  }
  function buildTournament() {
    delete state.undo;
    const s = state.settings;
    if (DYNAMIC.includes(s.plan)) return startDynamic();
    if (s.plan === 'championnat') return startChamp();
    const plan = POOLED.includes(s.plan) ? poolPlan() : {count: 1, sizes: [state.teams.length]};
    let order = s.levelPools ? [...state.teams].sort((a, b) => teamRating(b) - teamRating(a)) : shuffle(state.teams);
    const pools = plan.sizes.map((_, i) => ({id: POOL(i), teams: []}));
    if (s.levelPools) { let at = 0; plan.sizes.forEach((k, i) => { pools[i].teams = order.slice(at, at + k).map(t => t.id); at += k; }); }
    else order.forEach((t, i) => pools[i % pools.length].teams.push(t.id));
    // En simple, chaque joueur porte la couleur de sa poule.
    if (solo()) pools.forEach((p, i) => p.teams.forEach(id => Object.assign(team(id), {bg: color(i).bg, fg: color(i).fg})));
    const slots = s.plan === 'max' ? maxPlaySlots(pools[0].id) : poolSlots(pools);
    const matches = makeMatches(slots, pools, 0, 1, {}, 0);
    state.tournament = {id: uid(), date: state.date, pools, matches, slots: slots.length, phase: 1, phases: [], plan: s.plan};
    timer.slot = 1;
  }
  // Transforme un planning en matchs numérotés, avec les rôles tenus par ceux qui sont au repos.
  function makeMatches(slots, pools, startSlot, phase, seen, startId) {
    const s = state.settings, matches = [];
    let slot = startSlot;
    for (const inSlot of slots) {
      slot++;
      const used = new Set(inSlot.flatMap(m => [m.a, m.b]));
      // Rôles : tenus par les équipes au repos, à tour de rôle, de préférence dans la même poule.
      const resting = state.teams.filter(t => !used.has(t.id)).map(t => t.id), taken = new Set();
      const pickRole = (kind, pool) => {
        const options = resting.filter(id => !taken.has(id)).sort((a, b) => ((seen[a]?.[kind] || 0) - (seen[b]?.[kind] || 0)) || (poolOf(pools, b) === pool) - (poolOf(pools, a) === pool) || Math.random() - .5);
        const id = options[0];
        if (!id) return null;
        taken.add(id); (seen[id] = seen[id] || {})[kind] = (seen[id][kind] || 0) + 1;
        return id;
      };
      inSlot.forEach((m, i) => {
        const roles = {};
        if (s.roles.arbitre) roles.arbitre = pickRole('arbitre', m.pool);
        if (s.roles.marqueur) roles.marqueur = pickRole('marqueur', m.pool);
        if (s.roles.coach) { roles.coachA = pickRole('coach', m.pool); roles.coachB = pickRole('coach', m.pool); }
        matches.push({id: 'm' + (startId + matches.length + 1), pool: m.pool, phase, slot, court: i + 1, a: m.a, b: m.b, sets: [], roles});
      });
    }
    return matches;
  }
  // ---------- Formats à rotations calculées au fur et à mesure ----------
  // Montée-descente, défi, ronde suisse et tournoi ATP : la rotation suivante dépend des résultats,
  // elle se prépare toute seule dès que tous les scores de la rotation sont notés.
  function startDynamic() {
    const s = state.settings;
    const order = (s.levelPools ? [...state.teams].sort((a, b) => teamRating(b) - teamRating(a)) : shuffle(state.teams)).map(t => t.id);
    const pools = [{id: 'Tournoi', teams: [...order]}];
    if (solo()) state.teams.forEach(t => Object.assign(t, {bg: '#e8eef5', fg: '#14293e'}));
    state.tournament = {id: uid(), date: state.date, pools, matches: [], slots: 0, phase: 1, phases: [], plan: s.plan,
      round: 0, done: 0, rounds: s.plan === 'atp' ? 99 : Math.max(1, s.plan === 'suisse' ? Math.min(s.rotations, order.length - 1) : s.rotations), ladder: order, waiting: null, byes: {}, br: s.plan === 'atp' ? atpStart(order) : null};
    nextRound();
    timer.slot = 1;
  }
  function roleSeen() {
    const seen = {};
    state.tournament.matches.forEach(m => Object.entries(m.roles).forEach(([kind, id]) => { if (!id) return; const k = kind.startsWith('coach') ? 'coach' : kind; (seen[id] = seen[id] || {})[k] = (seen[id][k] || 0) + 1; }));
    return seen;
  }
  // Ajoute une rotation : les matchs remplissent les terrains, et débordent sur une rotation de plus s'il en manque.
  function addRound(pairs, pool = 'Tournoi') {
    const tour = state.tournament, courts = Math.max(1, state.settings.courts), slots = [];
    tour.round++;
    for (let i = 0; i < pairs.length; i += courts) slots.push(pairs.slice(i, i + courts).map(([a, b]) => ({pool, a, b})));
    const ms = makeMatches(slots, tour.pools, tour.slots, 1, roleSeen(), tour.matches.length);
    ms.forEach((m, i) => { m.round = tour.round; if (pairs[i][2]) m.draw = pairs[i][2]; if (pairs[i][3]) m.stage = pairs[i][3]; });
    tour.matches.push(...ms);
    timer.slot = tour.slots + 1;
    tour.slots += slots.length;
  }
  const canContinue = () => { const t = state.tournament; return t.cls ? t.cls.some(g => g.ids.length > 1) : t.plan === 'atp' ? t.br.main.alive.length > 1 || (t.br.cons?.alive.length || 0) > 1 : t.round < t.rounds; };
  function nextRound() {
    const t = state.tournament, ladder = t.ladder;
    if (t.cls) return clsRound();
    if (t.plan === 'montee') {
      const list = ladder.filter(id => id !== t.waiting), pairs = [];
      for (let i = 0; i + 1 < list.length; i += 2) pairs.push([list[i], list[i + 1]]);
      if (list.length % 2) t.waiting = list.at(-1);
      addRound(pairs);
    } else if (t.plan === 'defi') {
      // Défis entre voisins, décalés d'une place une rotation sur deux (à deux, on rejoue simplement).
      const pairs = [];
      for (let i = ladder.length > 2 ? t.round % 2 : 0; i + 1 < ladder.length; i += 2) pairs.push([ladder[i], ladder[i + 1]]);
      addRound(pairs);
    } else if (t.plan === 'suisse') {
      const table = dynamicRows(), order = t.round ? table.map(r => r.id) : [...ladder], met = new Set(t.matches.map(m => m.a + '|' + m.b).concat(t.matches.map(m => m.b + '|' + m.a)));
      let pool = [...order];
      if (pool.length % 2) {
        // Exempt : le moins bien classé qui ne l'a pas encore été ; il marque le point de la victoire.
        const bye = [...pool].reverse().find(id => !t.byes[id]) || pool.at(-1);
        t.byes[bye] = (t.byes[bye] || 0) + 1; pool = pool.filter(id => id !== bye); t.lastBye = bye;
      } else t.lastBye = null;
      // Appariement dans l'ordre du classement, en revenant en arrière pour ne jamais rejouer le même adversaire.
      let tries = 0;
      const pairUp = list => {
        if (!list.length) return [];
        if (++tries > 20000) return null;
        const [a, ...rest] = list;
        for (let j = 0; j < rest.length; j++) {
          if (met.has(a + '|' + rest[j])) continue;
          const sub = pairUp(rest.filter((_, k) => k !== j));
          if (sub) return [[a, rest[j]], ...sub];
        }
        return null;
      };
      let pairs = pairUp(pool);
      if (!pairs) { pairs = []; const left = [...pool]; while (left.length > 1) { const a = left.shift(), j = left.findIndex(b => !met.has(a + '|' + b)); pairs.push([a, left.splice(j < 0 ? 0 : j, 1)[0]]); } }
      addRound(pairs);
    } else if (t.plan === 'atp') {
      const pairs = [];
      for (const draw of ['main', 'cons']) {
        const b = t.br[draw];
        if (!b || b.alive.length < 2) continue;
        b.pairs = [];
        for (let i = 0; i < b.alive.length; i += 2) {
          const x = b.alive[i], y = b.alive[i + 1];
          b.pairs.push([x, y]);
          if (x && y) pairs.push([x, y, draw, stageName(b.alive.length, draw)]);
        }
      }
      if (pairs.length) addRound(pairs); else { atpAdvance([]); if (canContinue()) nextRound(); }
    }
  }
  // Fin d'une rotation : on applique les résultats, puis on prépare la suivante.
  function advance() {
    const t = state.tournament;
    if (!t || !(DYNAMIC.includes(t.plan) || t.cls)) return false;
    const cur = t.matches.filter(m => m.round === t.round);
    if (!cur.length || !cur.every(played) || t.done === t.round) return false;
    t.done = t.round;
    const win = m => outcome(m.sets, 0, racket()).res === 'D' ? m.b : m.a, lose = m => win(m) === m.a ? m.b : m.a;
    if (t.plan === 'montee') {
      // Le gagnant monte d'un terrain, le perdant descend ; au terrain 1 le gagnant reste, au dernier le perdant reste.
      const W = cur.map(win), L = cur.map(lose), K = cur.length;
      let next = K === 1 ? [W[0], L[0]] : [W[0], W[1]];
      for (let k = 1; k <= K - 2; k++) next.push(L[k - 1], W[k + 1]);
      if (K > 1) next.push(L[K - 2], L[K - 1]);
      if (t.waiting) { const out = next.pop(); next.push(t.waiting); t.waiting = out; next.push(out); }
      t.ladder = next;
    } else if (t.plan === 'defi') {
      // Le moins bien classé qui gagne prend la place de l'autre.
      cur.forEach(m => { const w = win(m), l = lose(m), iw = t.ladder.indexOf(w), il = t.ladder.indexOf(l); if (iw > il) { t.ladder[iw] = l; t.ladder[il] = w; } });
    } else if (t.plan === 'atp') atpAdvance(cur);
    else if (t.cls) clsAdvance(cur);
    if (canContinue()) { nextRound(); toast('Rotation ' + t.slots + ' prête'); return true; }
    toast(t.plan === 'atp' || t.plan === 'coupe' ? '🏆 Tournoi terminé' : 'Dernière rotation jouée');
    return true;
  }
  // Classement de toutes les équipes, groupes et poules confondus : rang dans sa poule, puis points, puis différence.
  function merged() {
    const t = state.tournament;
    return t.pools.flatMap(p => standings(p).map(r => ({...r, pool: p.id})))
      .sort((a, b) => a.rank - b.rank || b.pts - a.pts || (b.pf - b.pc) - (a.pf - a.pc) || b.pf - a.pf);
  }
  // Coupe du monde, phase finale : personne n'est éliminé. Chaque groupe de places se coupe en deux à chaque tour
  // (gagnants pour les meilleures places, perdants pour les suivantes), jusqu'à un match pour chaque place.
  function startFinal() {
    const t = state.tournament;
    t.phases = [...(t.phases || []), {n: 1, ranks: Object.fromEntries(t.pools.flatMap(p => standings(p).map(r => [r.id, {pool: p.id, rank: r.rank, size: p.teams.length, move: ''}])))}];
    t.cls = [{from: 1, ids: (DYNAMIC.includes(t.plan) || t.plan === 'championnat' ? overall() : merged()).map(r => r.id)}]; t.round = 0; t.done = 0; t.stage = 'finale';
    t.plan = 'coupe';
    clsRound();
  }
  const clsLabel = (from, n) => n === 2 ? (from === 1 ? 'Finale' : `Match pour la ${from}ᵉ place`) : `Places ${from} à ${from + n - 1}`;
  function clsRound() {
    const t = state.tournament, pairs = [];
    t.cls.forEach(g => {
      g.pairs = []; g.bye = null;
      if (g.ids.length < 2) return;
      const list = [...g.ids];
      if (list.length % 2) g.bye = list.shift();
      for (let i = 0; i < list.length / 2; i++) { const pr = [list[i], list[list.length - 1 - i]]; g.pairs.push(pr); pairs.push([...pr, 'cls', clsLabel(g.from, g.ids.length)]); }
    });
    if (pairs.length) addRound(pairs, 'Phase finale');
  }
  function clsAdvance(cur) {
    const t = state.tournament, next = [];
    t.cls.forEach(g => {
      if (g.ids.length < 2) return next.push(g);
      const W = g.bye ? [g.bye] : [], L = [];
      g.pairs.forEach(([a, b]) => { const m = cur.find(x => x.a === a && x.b === b), w = m && outcome(m.sets, 0, racket()).res === 'D' ? b : a; W.push(w); L.push(w === a ? b : a); });
      const bySeed = list => list.sort((x, y) => g.ids.indexOf(x) - g.ids.indexOf(y));
      next.push({from: g.from, ids: bySeed(W)}, {from: g.from + W.length, ids: bySeed(L)});
    });
    t.cls = next.filter(g => g.ids.length);
  }
  // Nouveaux groupes de niveau d'après le classement du moment : les meilleurs ensemble dans la poule A.
  function regroupLevel() {
    const t = state.tournament, phase = t.phase || 1, all = overall(), plan = poolPlan(all.length);
    t.phases = [...(t.phases || []), {n: phase, ranks: Object.fromEntries(all.map(r => [r.id, {pool: t.pools.find(p => p.teams.includes(r.id))?.id || 'Tournoi', rank: r.rank, size: all.length, move: ''}]))}];
    let at = 0;
    const pools = plan.sizes.map((k, i) => { const p = {id: POOL(i), teams: all.slice(at, at + k).map(r => r.id)}; at += k; return p; });
    if (solo()) pools.forEach((p, i) => p.teams.forEach(id => Object.assign(team(id), {bg: color(i).bg, fg: color(i).fg})));
    const slots = poolSlots(pools);
    t.matches.push(...makeMatches(slots, pools, t.slots, phase + 1, roleSeen(), t.matches.length));
    timer.slot = t.slots + 1; t.slots += slots.length; t.pools = pools; t.phase = phase + 1; t.cls = null; t.stage = 'niveau'; t.plan = 'poules';
  }
  // Relancer une ronde dans les mêmes groupes : on ajoute des matchs, le classement du jour continue.
  function relaunch() {
    const t = state.tournament;
    if (t.pools.length > 1) return nextPhase(0);
    const slots = t.plan === 'max' ? maxPlaySlots(t.pools[0].id) : roundRobin(t.pools[0].teams).flat().map(([a, b]) => ({pool: t.pools[0].id, a: b, b: a})).reduce((acc, m) => {
      const courts = Math.max(1, state.settings.courts), last = acc.at(-1);
      if (last && last.length < courts && !last.some(x => [x.a, x.b].includes(m.a) || [x.a, x.b].includes(m.b))) last.push(m); else acc.push([m]);
      return acc;
    }, []);
    t.matches.push(...makeMatches(slots, t.pools, t.slots, t.phase || 1, roleSeen(), t.matches.length));
    timer.slot = t.slots + 1; t.slots += slots.length;
  }

  // Poules classantes : les premiers de chaque poule ensemble, puis les deuxièmes, etc.
  function startPlacement() {
    const t = state.tournament, tables = t.pools.map(p => standings(p)), deepest = Math.max(...tables.map(x => x.length));
    t.phases = [...(t.phases || []), {n: 1, ranks: Object.fromEntries(tables.flatMap((rows, i) => rows.map(r => [r.id, {pool: t.pools[i].id, rank: r.rank, size: rows.length, move: ''}])))}];
    const pools = [];
    let from = 1;
    for (let r = 1; r <= deepest; r++) {
      const ids = tables.map(rows => rows.find(x => x.rank === r)?.id).filter(Boolean);
      pools.push({id: ids.length > 1 ? `Places ${from} à ${from + ids.length - 1}` : `Place ${from}`, teams: ids});
      from += ids.length;
    }
    const slots = poolSlots(pools.filter(p => p.teams.length > 1));
    t.matches.push(...makeMatches(slots, pools, t.slots, 2, roleSeen(), t.matches.length));
    timer.slot = t.slots + 1; t.slots += slots.length; t.pools = pools; t.phase = 2; t.stage = 'places';
  }
  // Championnat : un calendrier de journées pour tout le cycle, quelques journées à chaque séance.
  function startChamp() {
    const s = state.settings, ids = state.teams.map(t => t.id);
    if (s.mode !== 'competition' || !state.fixed) { s.mode = 'competition'; state.fixed = {sport: s.sport, format: '', teams: state.teams.map(t => ({...t, ids: [...t.ids]}))}; }
    let c = state.champ;
    const same = c && c.teams.length === ids.length && c.teams.every(id => ids.includes(id));
    if (!same) c = state.champ = {id: uid(), teams: ids, rounds: roundRobin(ids), next: 0, leg: 1};
    const old = state.tournament?.champ === c.id && state.tournament.date === state.date ? state.tournament.champFrom : null;
    if (old !== null && old !== undefined) c.next = old;
    if (c.next >= c.rounds.length) { c.rounds.push(...roundRobin(ids).map(r => r.map(([a, b]) => [b, a]))); c.leg++; }
    const from = c.next, days = c.rounds.slice(from, from + Math.max(1, s.rotations));
    c.next = from + days.length;
    const courts = Math.max(1, s.courts), slots = [], dayOf = [];
    days.forEach((day, d) => { for (let i = 0; i < day.length; i += courts) { slots.push(day.slice(i, i + courts).map(([a, b]) => ({pool: 'Championnat', a, b}))); dayOf.push(from + d + 1); } });
    const pools = [{id: 'Championnat', teams: ids}];
    const matches = makeMatches(slots, pools, 0, 1, {}, 0);
    matches.forEach(m => { m.stage = 'Journée ' + dayOf[m.slot - 1]; });
    state.tournament = {id: uid(), date: state.date, pools, matches, slots: slots.length, phase: 1, phases: [], plan: 'championnat', champ: c.id, champFrom: from};
    timer.slot = 1;
  }
  function champRows() {
    const t = state.tournament, c = state.champ, ids = c?.teams || t.pools[0].teams;
    const rows = ids.map(id => ({id, j: 0, v: 0, n: 0, d: 0, pf: 0, pc: 0, sg: 0, sp: 0, pts: 0}));
    const add = (a, b, sets) => [[a, 0], [b, 1]].forEach(([id, side]) => { const r = rows.find(x => x.id === id), o = outcome(sets, side, false); if (!r || !o.res) return; r.j++; r[o.res.toLowerCase()]++; r.pf += o.pf; r.pc += o.pc; r.pts += matchPoints(mm, side, o.res, 'collectif'); });
    let mm;
    state.history.filter(h => h.champ === c?.id && h.id !== t.id).forEach(h => h.matches.forEach(m => { mm = m; add(m.ta, m.tb, m.s); }));
    t.matches.filter(played).forEach(m => { mm = m; add(m.a, m.b, m.sets); });
    return rows.sort((a, b) => b.pts - a.pts || (b.pf - b.pc) - (a.pf - a.pc) || b.pf - a.pf).map((r, i) => ({...r, rank: i + 1}));
  }
  // Classement complet du jour, du premier au dernier, quel que soit le format.
  function overall() {
    const t = state.tournament;
    if (DYNAMIC.includes(t.plan)) return dynamicRows();
    if (t.plan === 'championnat') return champRows();
    if (t.cls) {
      const seeds = merged(), stat = id => seeds.find(r => r.id === id) || {};
      return [...t.cls].sort((a, b) => a.from - b.from).flatMap(g => g.ids.map((id, i) => ({...stat(id), id, rank: g.from + i, info: g.ids.length === 1 ? (g.from === 1 ? '🏆 Vainqueur' : nth(g.from) + ' place') : `Joue pour les places ${g.from} à ${g.from + g.ids.length - 1}`})));
    }
    if (t.pools.length === 1) return standings(t.pools[0]);
    const byPool = t.phase > 1 || state.settings.levelPools;
    const list = byPool ? t.pools.flatMap(p => standings(p).map(r => ({...r, pool: p.id}))) : merged();
    return list.map((r, i) => ({...r, rank: i + 1, info: r.pool ? `${r.pool} · ${nth(r.rank)}` : ''}));
  }
  // Toutes les rencontres du jour d'une équipe (tous les tours).
  function statsAll(tid) {
    const r = {j: 0, v: 0, n: 0, d: 0, pf: 0, pc: 0, sg: 0, sp: 0};
    state.tournament.matches.forEach(m => { const side = m.a === tid ? 0 : m.b === tid ? 1 : -1; if (side < 0 || !played(m)) return; const o = outcome(m.sets, side, racket()); r.j++; r[o.res.toLowerCase()]++; r.pf += o.pf; r.pc += o.pc; r.sg += o.sg; r.sp += o.sp; });
    return r;
  }

  // Tournoi ATP : tableau à élimination directe avec têtes de série et exempts, consolante pour les perdants du premier match.
  function seedOrder(size) { let a = [0]; while (a.length < size) { const n = a.length * 2; a = a.flatMap(x => [x, n - 1 - x]); } return a; }
  function bracket(ids) { const size = 2 ** Math.ceil(Math.log2(Math.max(2, ids.length))); return seedOrder(size).map(i => ids[i] || null); }
  function atpStart(order) { return {main: {alive: bracket(order), round: 1, size: bracket(order).length}, cons: null, out: {}, played: [], pending: []}; }
  function stageName(alive, draw) { const n = {2: 'Finale', 4: '1/2 finale', 8: '1/4 de finale', 16: '1/8 de finale', 32: '1/16 de finale'}[alive] || '1ᵉʳ tour'; return (draw === 'cons' ? 'Consolante · ' : '') + n; }
  function atpAdvance(cur) {
    const t = state.tournament, br = t.br;
    br.played = br.played || []; br.pending = br.pending || [];
    for (const draw of ['main', 'cons']) {
      const b = br[draw];
      if (!b || b.alive.length < 2 || !b.pairs) continue;
      const next = [];
      for (const [x, y] of b.pairs) {
        if (!x || !y) { next.push(x || y); continue; }
        const m = cur.find(mm => (mm.a === x && mm.b === y) || (mm.a === y && mm.b === x));
        const w = m && outcome(m.sets, 0, racket()).res === 'D' ? m.b : m ? m.a : x, l = w === x ? y : x;
        next.push(w);
        // Perdant de son tout premier match (exempts compris) : il ira en consolante.
        const stage = {draw, stage: stageName(b.alive.length, draw), alive: b.alive.length};
        if (draw === 'main' && !br.played.includes(l) && !br.cons) br.pending.push(l);
        br.out[l] = stage;
        if (draw === 'main') br.played.push(x, y);
      }
      b.alive = next; b.round++; b.pairs = null;
    }
    // La consolante démarre quand tous ceux qui restent dans le tableau principal ont joué au moins une fois.
    if (!br.cons && br.pending.length && br.main.alive.every(id => !id || br.played.includes(id))) {
      if (br.pending.length >= 2) br.cons = {alive: bracket(br.pending), round: 1};
      br.pending = [];
    }
  }
  // Classement des formats calculés : statistiques de tous les matchs, puis l'ordre propre au format.
  function dynamicRows() {
    const t = state.tournament, rows = t.pools[0].teams.map(id => ({id, j: 0, v: 0, n: 0, d: 0, pf: 0, pc: 0, sg: 0, sp: 0, pts: 0, opp: []}));
    const by = Object.fromEntries(rows.map(r => [r.id, r]));
    for (const m of t.matches) {
      if (!played(m)) continue;
      [[m.a, 0], [m.b, 1]].forEach(([id, side]) => {
        const r = by[id], o = outcome(m.sets, side, racket());
        if (!r) return;
        r.j++; r[o.res.toLowerCase()]++; r.pf += o.pf; r.pc += o.pc; r.sg += o.sg; r.sp += o.sp; r.opp.push(side ? m.a : m.b);
      });
    }
    rows.forEach(r => { r.pts = r.v + (t.byes?.[r.id] || 0); });
    const diff = r => (racket() ? (r.sg - r.sp) * 1000 : 0) + r.pf - r.pc;
    if (t.plan === 'montee' || t.plan === 'defi') {
      const order = [...t.ladder];
      rows.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      rows.forEach(r => { const i = order.indexOf(r.id); r.info = t.plan === 'montee' ? (r.id === t.waiting ? 'En attente' : 'Terrain ' + (Math.floor(i / 2) + 1)) : 'Place ' + (i + 1); });
    } else if (t.plan === 'suisse') {
      rows.forEach(r => { r.buch = r.opp.reduce((a, id) => a + (by[id]?.pts || 0), 0); r.info = `${r.pts} pt${r.pts > 1 ? 's' : ''} · Buchholz ${r.buch}${t.byes?.[r.id] ? ' · exempt' : ''}`; });
      rows.sort((a, b) => b.pts - a.pts || b.buch - a.buch || diff(b) - diff(a));
    } else if (t.plan === 'atp') {
      const br = t.br, score = id => {
        if (br.main.alive.length === 1 && br.main.alive[0] === id) return 10000;
        if (br.main.alive.includes(id)) return 5000 - br.main.alive.length;
        const o = br.out[id];
        if (br.cons?.alive.length === 1 && br.cons.alive[0] === id) return 3000;
        if (br.cons?.alive.includes(id)) return 2500 - br.cons.alive.length;
        if (o?.draw === 'cons') return 2000 - o.alive;
        if (o?.draw === 'main') return 4000 - o.alive;
        return 0;
      };
      rows.forEach(r => {
        r.score = score(r.id); const o = br.out[r.id];
        r.info = r.score === 10000 ? '🏆 Vainqueur' : r.score === 3000 ? '🥇 Vainqueur de la consolante' : br.cons?.alive.includes(r.id) ? 'En course · consolante' : o ? 'Battu en ' + o.stage.replace('Consolante · ', 'consolante, ').replace(/^F/, 'f') : br.main.alive.includes(r.id) ? 'En course · tableau principal' : br.cons?.alive.includes(r.id) ? 'En course · consolante' : '';
      });
      rows.sort((a, b) => b.score - a.score || diff(b) - diff(a));
    }
    return rows.map((r, i) => ({...r, rank: i + 1}));
  }

  // Tour suivant : dans chaque poule, les k premiers montent et les k derniers descendent (k = 0 : on rejoue les mêmes poules).
  function nextPhase(k) {
    const tour = state.tournament, phase = tour.phase || 1, tables = tour.pools.map(p => standings(p)), moves = {};
    const pools = tour.pools.map(p => ({id: p.id, teams: []}));
    tables.forEach((rows, i) => {
      const ids = rows.map(r => r.id), up = i > 0 ? ids.slice(0, k) : [], down = i < tables.length - 1 && k ? ids.slice(-k) : [];
      ids.forEach(id => {
        const target = up.includes(id) ? i - 1 : down.includes(id) ? i + 1 : i;
        if (target !== i) moves[id] = target < i ? 'up' : 'down';
        pools[target].teams.push(id);
      });
    });
    tour.phases = [...(tour.phases || []), {n: phase, ranks: Object.fromEntries(tables.flatMap((rows, i) => rows.map(r => [r.id, {pool: tour.pools[i].id, rank: r.rank, size: rows.length, move: moves[r.id] || ''}])))}];
    if (solo()) pools.forEach((p, i) => p.teams.forEach(id => Object.assign(team(id), {bg: color(i).bg, fg: color(i).fg})));
    // Les rôles déjà tenus comptent pour que chacun passe à tour de rôle.
    const seen = {};
    tour.matches.forEach(m => Object.entries(m.roles).forEach(([kind, id]) => { if (!id) return; const kk = kind.startsWith('coach') ? 'coach' : kind; (seen[id] = seen[id] || {})[kk] = (seen[id][kk] || 0) + 1; }));
    const slots = poolSlots(pools);
    tour.matches.push(...makeMatches(slots, pools, tour.slots, phase + 1, seen, tour.matches.length));
    timer.slot = tour.slots + 1;
    tour.slots += slots.length; tour.pools = pools; tour.phase = phase + 1;
  }
  // Poules : chacun rencontre toute sa poule ; les matchs remplissent les terrains libres.
  function poolSlots(pools) {
    const rounds = pools.map(p => roundRobin(p.teams)), pending = [], slots = [], courts = Math.max(1, state.settings.courts);
    for (let r = 0; r < Math.max(...rounds.map(x => x.length)); r++) rounds.forEach((pr, i) => (pr[r] || []).forEach(([a, b]) => pending.push({pool: pools[i].id, a, b})));
    while (pending.length) {
      const used = new Set(), inSlot = [];
      for (let i = 0; i < pending.length && inSlot.length < courts;) {
        const m = pending[i];
        if (!used.has(m.a) && !used.has(m.b)) { used.add(m.a); used.add(m.b); inSlot.push(m); pending.splice(i, 1); } else i++;
      }
      slots.push(inSlot);
    }
    return slots;
  }
  // Temps de jeu max : tous les terrains sont occupés à chaque rotation. Le repos tourne (jamais deux fois de suite
  // si possible) et on évite de rejouer le même adversaire.
  function maxPlaySlots(pool) {
    const ids = state.teams.map(t => t.id), courts = Math.max(1, Math.min(state.settings.courts, Math.floor(ids.length / 2)));
    const rests = {}, lastRest = {}, met = {}, slots = [];
    const seenPair = (a, b) => met[a + '|' + b] || 0;
    for (let k = 1; k <= Math.max(1, state.settings.rotations); k++) {
      const restCount = ids.length - courts * 2;
      const order = shuffle(ids).sort((a, b) => (rests[a] || 0) - (rests[b] || 0) || (lastRest[a] === k - 1) - (lastRest[b] === k - 1));
      const resting = new Set(order.slice(0, restCount));
      resting.forEach(id => { rests[id] = (rests[id] || 0) + 1; lastRest[id] = k; });
      const playing = ids.filter(id => !resting.has(id));
      let best = null;
      for (let attempt = 0; attempt < 60; attempt++) {
        const left = shuffle(playing), pairs = [];
        let cost = 0;
        while (left.length > 1) {
          const a = left.shift();
          left.sort((x, y) => seenPair(a, x) - seenPair(a, y) || Math.random() - .5);
          const b = left.shift();
          cost += seenPair(a, b) * 10; pairs.push([a, b]);
        }
        if (!best || cost < best.cost) best = {cost, pairs};
        if (!cost) break;
      }
      best.pairs.forEach(([a, b]) => { met[a + '|' + b] = seenPair(a, b) + 1; met[b + '|' + a] = met[a + '|' + b]; });
      slots.push(best.pairs.map(([a, b]) => ({pool, a, b})));
    }
    return slots;
  }
  const poolOf = (pools, id) => pools.find(p => p.teams.includes(id))?.id;
  const teamRating = t => t.ids.reduce((a, id) => a + rating(id), 0) / (t.ids.length || 1);

  // ---------- Scores et classements ----------
  // Résultat d'un match pour un côté (0 = A, 1 = B) : V, N, D, points pour et contre, sets.
  function outcome(sets, side, isRacket) {
    if (!sets?.length) return {res: '', pf: 0, pc: 0, sg: 0, sp: 0};
    let pf = 0, pc = 0, sg = 0, sp = 0;
    for (const s of sets) {
      const me = +s[side] || 0, them = +s[1 - side] || 0;
      pf += me; pc += them;
      if (me > them) sg++; else if (them > me) sp++;
    }
    const res = isRacket ? (sg > sp ? 'V' : sp > sg ? 'D' : pf > pc ? 'V' : pc > pf ? 'D' : 'N') : (pf > pc ? 'V' : pc > pf ? 'D' : 'N');
    return {res, pf, pc, sg, sp};
  }
  const played = m => m.sets?.length > 0;
  // Barème : collectif V 3, N 2, D 1 ; raquette V 2, D 1 (un match joué rapporte toujours).
  // Barème réglable dans les réglages ; par défaut collectif V 3, N 2, D 1 ; raquette V 2, D 1. Forfait : 0.
  const POINTS_DEFAULT = {collectif: {V: 3, N: 2, D: 1, F: 0}, raquette: {V: 2, N: 1, D: 1, F: 0}};
  const POINTS = new Proxy({}, {get: (_, sport) => ({...POINTS_DEFAULT[sport] || POINTS_DEFAULT.collectif, ...(state.settings.sport === sport ? state.settings.bareme : {})})});
  // Points d'un match pour un côté, forfait compris (l'équipe forfait marque 0).
  const matchPoints = (m, side, res, sport = state.settings.sport) => m.ff === (side ? 'b' : 'a') ? POINTS[sport].F : POINTS[sport][res];
  function standings(pool) {
    if (DYNAMIC.includes(state.tournament?.plan)) return dynamicRows();
    if (state.tournament?.plan === 'championnat') return champRows();
    const rows = pool.teams.map(id => ({id, j: 0, v: 0, n: 0, d: 0, pf: 0, pc: 0, sg: 0, sp: 0, pts: 0}));
    for (const m of state.tournament.matches) {
      if (m.pool !== pool.id || (m.phase || 1) !== (state.tournament.phase || 1) || !played(m)) continue;
      [[m.a, 0], [m.b, 1]].forEach(([id, side]) => {
        const row = rows.find(r => r.id === id), o = outcome(m.sets, side, racket());
        if (!row) return;
        row.j++; row[o.res.toLowerCase()]++; row.pf += o.pf; row.pc += o.pc; row.sg += o.sg; row.sp += o.sp;
        row.pts += matchPoints(m, side, o.res);
      });
    }
    return rows.sort((a, b) => b.pts - a.pts || (racket() ? (b.sg - b.sp) - (a.sg - a.sp) : 0) || (b.pf - b.pc) - (a.pf - a.pc) || b.pf - a.pf)
      .map((r, i) => ({...r, rank: i + 1}));
  }
  const scoreText = sets => sets?.length ? sets.map(s => `${s[0]}–${s[1]}`).join(' · ') : '';
  const sideScore = (sets, side) => sets.map(s => `${s[side]}–${s[1 - side]}`).join(' · ');

  // Bilan individuel d'un élève pour le tournoi du jour.
  function sheet(id) {
    const t = teamOf(id), tour = state.tournament;
    if (!t || !tour) return null;
    const pool = tour.pools.find(p => p.teams.includes(t.id)), all = overall(), place = all.findIndex(r => r.id === t.id) + 1;
    const table = all, row = place ? {...statsAll(t.id), rank: place, pts: all[place - 1].pts} : null;
    const games = [], roles = {arbitre: [], marqueur: [], coach: []};
    let scored = 0;
    for (const m of tour.matches) {
      const side = m.a === t.id ? 0 : m.b === t.id ? 1 : -1;
      if (side >= 0 && played(m)) {
        const o = outcome(m.sets, side, racket()), other = team(side ? m.a : m.b);
        const mine = m.players?.[id] || 0; scored += mine;
        games.push({m, o, other, mine, score: sideScore(m.sets, side), relay: ronde() ? relayShare(m, id) : null});
      }
      if (m.roles.arbitre === t.id) roles.arbitre.push(m.slot);
      if (m.roles.marqueur === t.id) roles.marqueur.push(m.slot);
      if (m.roles.coachA === t.id || m.roles.coachB === t.id) roles.coach.push(m.slot);
    }
    const phases = (tour.phases || []).map(ph => ({n: ph.n, ...ph.ranks[t.id]})).filter(x => x.pool);
    const obs = (tour.obs || []).filter(o => o.ids.includes(id)).map(o => ({...o, m: tour.matches.find(x => x.id === o.m)}));
    return {t, pool, row, size: table.length, games, roles, scored, phases, obs};
  }

  // ---------- Envoi au carnet ----------
  let sentAt = '';
  function sendResults() {
    if (!embedded || !classe) return;
    // Tournoi et défis à deux du même jour : les deux vont dans le même résultat de l'élève (rien n'est écrasé).
    const out = {};
    let n = 0;
    for (const p of state.tournament ? players() : []) {
      const f = sheet(p.id);
      if (!f || (!f.games.length && !Object.values(f.roles).some(x => x.length) && !f.obs.length)) continue;
      const r = f.row || {v: 0, n: 0, d: 0, pf: 0, pc: 0, sg: 0, sp: 0, rank: '–'};
      const vnd = `${r.v} V / ${r.n ? r.n + ' N / ' : ''}${r.d} D`;
      const where = state.tournament.plan === 'championnat' ? ' au championnat' : '';
      const summary = solo()
        ? `${nth(r.rank)} sur ${f.size}${where} · ${vnd} · sets ${r.sg}-${r.sp}`
        : `Équipe ${f.t.name} · ${nth(r.rank)} sur ${f.size}${where} · ${vnd}`;
      const diff = (racket() ? r.pf - r.pc : r.pf - r.pc);
      const badges = [vnd, `${racket() ? 'Points' : 'Diff.'} ${diff > 0 ? '+' : ''}${diff}`];
      // Badge clair par rôle : « Arbitre ×2 · 3/4 😃 » (critères réussis sur la dernière fiche du jour).
      const lvl = k => { const o = f.obs.filter(x => x.kind === k).at(-1); if (!o) return ''; const n = (obsTpl(k).criteria || []).length, ok = (o.d.r || []).filter(x => x === 2).length; return n ? ` · ${ok}/${n} 😃` : ''; };
      if (f.roles.arbitre.length) badges.push(`Arbitre ×${f.roles.arbitre.length}${lvl('arbitre')}`);
      if (f.roles.marqueur.length) badges.push(`Marqueur ×${f.roles.marqueur.length}`);
      if (f.roles.coach.length) badges.push(`Coach ×${f.roles.coach.length}${lvl('coach')}`);
      if (f.scored) badges.push(`${f.scored} pt${f.scored > 1 ? 's' : ''} marqué${f.scored > 1 ? 's' : ''}`);
      const details = f.games.map(g => ({group: `Rotation ${g.m.slot} · Terrain ${g.m.court}`, label: 'contre ' + g.other.name, value: `${g.score} · ${{V: 'Gagné', N: 'Nul', D: 'Perdu'}[g.o.res]}${g.relay?.length ? ' · ' + g.relay.map(x => `${x.label} ${x.pf}–${x.pc}`).join(', ') : ''}${g.mine ? ' · ' + g.mine + ' pt' + (g.mine > 1 ? 's' : '') + ' perso' : ''}`.slice(0, 120)}));
      for (const [k, label] of [['arbitre', 'Arbitre'], ['marqueur', 'Marqueur'], ['coach', 'Coach']]) if (f.roles[k].length) details.push({group: 'Rôles', label, value: 'Rotation ' + f.roles[k].join(', ')});
      const plan = state.tournament.plan || 'poules';
      f.phases.forEach(ph => details.push({group: plan === 'poules' ? 'Tours' : 'Phase de poules', label: plan === 'poules' ? 'Tour ' + ph.n : ph.pool, value: `${plan === 'poules' ? ph.pool + ' · ' : ''}${nth(ph.rank)} sur ${ph.size}${ph.move === 'up' ? ' · monte' : ph.move === 'down' ? ' · descend' : ''}`}));
      if (f.phases.length && plan === 'poules') badges.splice(1, 0, `Tour ${state.tournament.phase} · ${f.pool.id}`);
      f.obs.forEach(o => details.push({group: 'Fiches d’observation', label: `${obsTpl(o.kind).title} · rot. ${o.m?.slot || '?'}${rushed(o) ? ' · ⚡ très vite' : ''}`, value: ObsForm.summary(obsTpl(o.kind), o.d).slice(0, 120)}));
      if (f.obs.some(o => o.kind === 'auto')) badges.push(`Auto-analyse${lvl('auto') || ' ✓'}`);
      out[p.id] = {summary, badges, details};
    }
    for (const p of players()) {
      const c = coopPart(p.id);
      if (!c) continue;
      const lvl = coopLevel(p.id), lvlBadge = lvl ? `Niveau ${lvl.deg} · ${lvl.label}` : '';
      if (out[p.id]) { out[p.id].summary += ` · ${c.summary}`; out[p.id].badges.push(...[lvlBadge, ...c.badges].filter(Boolean)); out[p.id].details.push(...c.details); }
      else out[p.id] = {summary: `${c.summary} · ${c.rank}${lvl ? ` · niveau ${lvl.deg} (${lvl.label})` : ''}`, badges: [lvlBadge, ...c.badges].filter(Boolean), details: c.details};
    }
    for (const [id, r] of Object.entries(out)) { Carnet.result(id, r.summary.slice(0, 300), {badges: r.badges.slice(0, 6).map(b => b.slice(0, 40)), details: r.details.slice(0, 40)}); n++; }
    if (n) sentAt = new Date().toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'});
  }

  // ---------- Historique (suivi sur plusieurs séances) ----------
  function recordHistory() {
    coopHistory();
    const tour = state.tournament;
    if (!tour) return;
    const done = tour.matches.filter(played);
    const others = state.history.filter(h => h.id !== tour.id);
    if (!done.length && !(tour.obs || []).length) { state.history = others; return; }
    const ranks = {}, roles = {};
    const all = overall();
    all.forEach(r => team(r.id)?.ids.forEach(id => { ranks[id] = `${r.rank}/${all.length}`; }));
    tour.matches.forEach(m => Object.entries(m.roles).forEach(([k, tid]) => team(tid)?.ids.forEach(id => { const kind = k.startsWith('coach') ? 'coach' : k; (roles[id] = roles[id] || {})[kind] = (roles[id][kind] || 0) + 1; })));
    const entry = {id: tour.id, date: tour.date, activity: state.activity, sport: state.settings.sport, format: racket() ? state.settings.format : '',
      teams: state.teams.map(t => ({id: t.id, name: t.name, bg: t.bg, ids: t.ids})),
      matches: done.map(m => ({a: team(m.a)?.ids || [], b: team(m.b)?.ids || [], an: team(m.a)?.name, bn: team(m.b)?.name, ta: m.a, tb: m.b, s: m.sets, p: m.players || {}, ...(m.ff ? {ff: m.ff} : {})})), ranks, roles, ...(tour.champ ? {champ: tour.champ} : {})};
    // Les fiches d'observation restent dans le suivi du cycle, avec les intitulés du jour (si les fiches sont personnalisées plus tard).
    if ((tour.obs || []).length) {
      const kinds = [...new Set(tour.obs.map(o => o.kind))];
      entry.obs = tour.obs.map(o => ({k: o.kind, ids: o.ids, ...(o.about ? {ab: team(o.about)?.ids || []} : {}), rot: tour.matches.find(x => x.id === o.m)?.slot || 0, d: o.d}));
      entry.tpl = Object.fromEntries(kinds.map(k => { const x = obsTpl(k); return [k, {cr: x.criteria || [], co: x.counters || [], ch: x.choices || [], chl: x.choiceLabel || '', tx: x.text || ''}]; }));
    }
    state.history = [...others, entry].sort((a, b) => a.date.localeCompare(b.date));
    // Place limitée : au-delà des 20 dernières séances, on garde les niveaux mais plus les phrases.
    state.history.slice(0, -20).forEach(h => (h.obs || []).forEach(o => { if (o.d?.t) o.d = {...o.d, t: ''}; }));
  }

  // ---------- Affichage ----------
  const main = $('#main');
  function go(step) { state.step = step; render(); window.scrollTo({top: 0}); save(); }
  function render() {
    const co = coopOn(), on = co ? !!coopToday() : !!state.tournament;
    const has = {reglages: true, equipes: !co && state.chosen && players().length >= 2, matchs: on, classement: on, fiches: on, suivi: state.history.length > 0};
    // En défis à deux, les étapes s'appellent autrement.
    const label = {matchs: co ? 'Défis' : 'Matchs', classement: 'Classement'};
    document.querySelectorAll('#steps button[data-step=matchs]').forEach(b => { b.lastChild.textContent = ' ' + label.matchs; });
    if (!co && coopFull) coopFullscreen(false);
    if (!has[state.step]) state.step = 'reglages';
    document.body.classList.toggle('mode-raquette', state.chosen && racket());
    document.body.classList.toggle('mode-collectif', state.chosen && !racket());
    document.querySelectorAll('#steps button').forEach(b => { b.disabled = !has[b.dataset.step]; b.setAttribute('aria-current', b.dataset.step === state.step ? 'step' : 'false'); });
    $('#mode').textContent = state.chosen ? (racket() ? '🏸 Raquette' : '⚽ Sports co') : '';
    $('#mode').hidden = !state.chosen;
    $('#context').textContent = classe ? `${classe.class?.name || 'Classe'} · ${dateFr(state.date)}${state.activity ? ' · ' + state.activity : ''} · ${plural(players().length, 'présent')}` : 'Équipes, tournois et fiches de match';
    ({reglages: renderSettings, equipes: renderTeams, matchs: co ? renderCoop : renderMatches, classement: co ? renderCoopRank : renderStandings, fiches: renderSheets, suivi: renderFollow})[state.step]();
  }
  document.querySelectorAll('#steps button').forEach(b => b.onclick = () => go(b.dataset.step));

  const seg = (name, value, options) => `<div class="seg" role="radiogroup" data-name="${name}">${options.map(([v, label, hint]) => `<button type="button" role="radio" aria-checked="${String(v) === String(value)}" data-value="${v}">${label}${hint ? `<small>${hint}</small>` : ''}</button>`).join('')}</div>`;
  const stepper = (name, value, min, max) => `<div class="stepper" data-name="${name}" data-min="${min}" data-max="${max}"><button type="button" data-d="-1" aria-label="Moins">−</button><output>${value}</output><button type="button" data-d="1" aria-label="Plus">+</button></div>`;
  function wire(root, onChange) {
    root.querySelectorAll('.seg').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => onChange(g.dataset.name, b.dataset.value)));
    root.querySelectorAll('.stepper').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => {
      const out = g.querySelector('output'), v = Math.max(+g.dataset.min, Math.min(+g.dataset.max, +out.textContent + +b.dataset.d));
      onChange(g.dataset.name, v);
    }));
  }
  const setPath = (obj, path, value) => { const keys = path.split('.'); let o = obj; keys.slice(0, -1).forEach(k => { o = o[k]; }); o[keys.at(-1)] = value; };

  // ----- 1. Réglages -----
  function switchSport(sport) {
    const s = state.settings;
    if (sport === s.sport) { state.chosen = true; return true; }
    if (state.tournament?.matches.some(played) && !confirm('Changer de mode prépare un nouveau tournoi. Celui-ci reste dans le suivi. Continuer ?')) return false;
    state.bySport = {...state.bySport, [s.sport]: JSON.parse(JSON.stringify(s))};
    const saved = state.bySport[sport];
    state.settings = {...defaults(sport), ...saved, roles: {...defaults(sport).roles, ...saved?.roles}, sport};
    state.teams = []; state.tournament = null; state.chosen = true;
    return true;
  }
  function renderModeChoice() {
    main.innerHTML = `<section class="card mode-choice">
      <h2>Quel sport aujourd’hui ?</h2>
      <div class="modes">
        <button type="button" data-sport="collectif" class="mode is-collectif"><span>⚽🏀🤾</span><b>Sports collectifs</b><small>Équipes de couleur, matchs par terrain, temps de jeu maximum, rôles d’arbitre et de coach.</small></button>
        <button type="button" data-sport="raquette" class="mode is-raquette"><span>🏸🏓🎾</span><b>Sports de raquette</b><small>Simple ou double, sets, poules de niveau, montée-descente, fiche précise de chaque joueur.</small></button>
      </div>
    </section>
    ${embedded || state.history.length ? '' : `<p class="center restore-line"><button type="button" class="ghost" id="backupLoad">📂 Restaurer une sauvegarde</button><input type="file" id="backupFile" accept=".json,application/json" hidden></p>`}`;
    main.querySelectorAll('[data-sport]').forEach(b => b.onclick = () => { if (switchSport(b.dataset.sport)) { save(); render(); } });
    wireSafety(main);
  }
  function renderSettings() {
    if (!state.chosen) return renderModeChoice();
    const s = state.settings, n = players().length, plan = teamPlan(), playing = Math.min(s.courts * 2, plan.count);
    const groups = classe?.groups?.length;
    main.innerHTML = `
      ${safetyCard(true)}
      ${embedded ? '' : `<section class="card">
        <h2>Les joueurs</h2>
        <p class="hint">Un nom par ligne. Depuis le carnet, la classe arrive toute seule avec l'appel.</p>
        <textarea id="manual" rows="6" placeholder="Léa&#10;Hugo&#10;Inès…">${esc(state.manual)}</textarea>
        <button type="button" id="manualUse" class="ghost">Utiliser cette liste</button>
      </section>`}
      <section class="card">
        <h2>${racket() ? '🏸 Mode raquette' : '⚽ Mode sports collectifs'}</h2>
        <button type="button" class="ghost switch-mode" id="switchMode">Passer en ${racket() ? '⚽ sports collectifs' : '🏸 raquette'}</button>
        ${racket() ? `<h3>Type de séance</h3>${seg('session', s.session || 'tournoi', [['tournoi', '🏆 Tournoi', 'matchs, poules, classement'], ['coop', '🤝 Défis à deux', 'coopération, on change de partenaire']])}` : ''}
        ${coopOn() ? '' : racket() ? `
          <h3>Format</h3>${seg('format', s.format, [['simple', 'Simple', '1 contre 1'], ['double', 'Double', '2 contre 2'], ['ronde', 'Ronde italienne', 'équipes de 2, score cumulé en relais']])}
          ${s.format === 'ronde' ? `<p class="explain">Rencontre entre deux équipes de 2 (ou 3) : les J2 jouent un simple, les J1 continuent le score, puis le double termine. Le score est cumulé, l’équipe qui atteint le total gagne la rencontre. J1 = le plus fort de l’équipe ; à trois, un joueur souffle à chaque rencontre et arbitre.</p>
          <h3>Le relais</h3>${seg('relayPreset', s.relayPreset || 'unss', Object.entries(RELAYS).map(([k, [label, segs]]) => [k, label, segs.map(x => x[0] === 'd' ? 'double' : 'simple J' + x[1]).join(' → ')]))}`
          : `<h3>Un match se joue</h3>${seg('setsToWin', s.setsToWin, [[0, 'Au temps', 'le score à la fin du temps (3 à 5 min)'], [1, '1 set'], [-2, '2 sets joués', 'les deux sets se jouent (bac)'], [2, '2 sets gagnants']])}
          <h3>Points par set</h3>${seg('points', s.points, [[7, '7'], [11, '11'], [15, '15'], [21, '21']])}`}`
        : `<h3>Joueurs par équipe</h3>${stepper('teamSize', s.teamSize, 2, 12)}`}
        ${coopOn() ? `<p class="preview">${plural(n, 'présent')}</p>` : `<p class="preview">${n ? `${plural(n, 'présent')} → <b>${solo() ? plural(n, 'joueur') : plural(plan.count, 'équipe')}</b>${solo() ? '' : ' de ' + [...new Set(plan.sizes)].sort((a, b) => b - a).join(' ou ')}` : 'Aucun joueur pour l’instant.'}</p>`}
      </section>
      ${coopOn() ? coopSettingsHTML() : `<section class="card">
        <h2>Les terrains</h2>
        <p class="hint">${racket() ? 'Un demi-terrain de badminton ou une table compte comme un terrain.' : 'Un terrain réduit ou une moitié de terrain compte comme un terrain.'}</p>
        ${stepper('courts', s.courts, 1, 12)}
        <p class="preview">${n ? `${plural(Math.min(s.courts, Math.floor(plan.count / 2)), 'match')} en même temps · ${plan.count - playing > 0 ? plural(plan.count - playing, solo() ? 'joueur' : 'équipe') + ' au repos à chaque rotation' : 'personne au repos'}` : ''}</p>
        ${!solo() && n && plan.count - playing > 0 ? (() => { const fit = Math.ceil(n / (2 * s.courts)); return !racket() && fit >= 2 && fit <= 12 && fit !== s.teamSize ? `<button type="button" class="ghost tip" id="fitCourts">⚡ Pour que tout le monde joue : équipes de ${fit}</button>` : ''; })() : ''}
        <h3>Durée d'une rotation</h3>${stepper('minutes', s.minutes, 1, 30)}<p class="hint">Pour le minuteur du terrain, en minutes.</p>
      </section>
      ${solo() ? '' : `<section class="card">
        <h2>Former les équipes</h2>
        ${seg('mode', s.mode, [['aleatoire', '🎲 Aléatoire', 'tirage au sort'], ['equilibre', '⚖️ Équilibrées', 'd’après les séances passées'], ['competition', '🏆 Compétition', 'mêmes équipes tout le cycle'], ...(groups ? [['carnet', '👥 Groupes du carnet', plural(groups, 'groupe')]] : [])])}
        <p class="hint">${{aleatoire: 'Nouvelles équipes à chaque tirage.', equilibre: 'Les élèves sont répartis selon leurs résultats des séances précédentes. Au premier tournoi, c’est un tirage au sort.', competition: state.fixed?.sport === s.sport ? 'Les équipes du cycle sont reprises. Un absent manque simplement à son équipe ; un nouvel élève rejoint la moins nombreuse.' : 'Les équipes formées aujourd’hui seront gardées pour les prochaines séances, et le classement s’additionne.', carnet: 'Les groupes faits dans le carnet deviennent les équipes.'}[s.mode] || ''}</p>
      </section>`}
      <section class="card">
        <h2>Les rôles</h2>
        <p class="hint">Tenus par ${solo() ? 'les joueurs' : 'les équipes'} au repos, à tour de rôle.</p>
        ${n && Object.values(s.roles).some(Boolean) && plan.count - playing <= 0 ? `<p class="warn">⚠️ Avec ${plural(s.courts, 'terrain')}, ${solo() ? 'tous les joueurs jouent' : 'toutes les équipes jouent'} en même temps : personne ne peut tenir les rôles. Mets un terrain de moins${solo() ? '' : ' ou des équipes plus petites'}.</p>` : ''}
        <div class="toggles">
          ${[['arbitre', '🟨 Arbitre'], ['marqueur', '📋 Marqueur'], ['coach', '🗣️ Coach']].map(([k, label]) => `<label class="toggle"><input type="checkbox" data-role="${k}" ${s.roles[k] ? 'checked' : ''}><span>${label}</span></label>`).join('')}
        </div>
        <h3>Fiches d’observation des élèves</h3>
        <div class="toggles">${[['arbitre', '🟨 Fiche arbitre'], ['coach', '🗣️ Fiche coach'], ['auto', '🪞 Auto-analyse']].map(([k, label]) => `<label class="toggle"><input type="checkbox" data-obs="${k}" ${s.obs?.[k] ? 'checked' : ''}><span>${label}</span></label>`).join('')}</div>
        <p class="hint">Les élèves les remplissent après chaque match, sur ton iPad ou sur le leur avec un QR code. Tu les récupères en scannant, elles vont dans leur fiche et dans le carnet.${s.obs?.arbitre || s.obs?.coach ? ' Les fiches arbitre et coach demandent que ces rôles soient actifs.' : ''}</p>
        <button type="button" class="ghost" id="obsCustom">✎ Personnaliser les fiches</button>
        <h3>Qui note les scores ?</h3>
        ${seg('scoring', s.scoring, [['prof', '👤 Le prof'], ['eleves', '📱 Les élèves', 'fiche de marque avec QR code']])}
      </section>
      <section class="card">
        <h2>Le barème</h2>
        <p class="hint">Points gagnés au classement pour chaque match. Un match joué rapporte toujours plus qu’un forfait.</p>
        <div class="bareme">${[['V', 'Victoire'], ...(racket() && s.setsToWin > 0 ? [] : [['N', 'Nul']]), ['D', 'Défaite'], ['F', 'Forfait']].map(([k, label]) => `<div><h3>${label}</h3>${stepper('bareme.' + k, POINTS[s.sport][k], 0, 10)}</div>`).join('')}</div>
      </section>
      <div class="actions"><button type="button" class="primary big" id="toTeams" ${n < 2 ? 'disabled' : ''}>${state.teams.length ? 'Voir les équipes →' : (solo() ? 'Préparer les poules →' : 'Former les équipes →')}</button></div>`}`;
    wire(main, (name, value) => {
      const shape = () => JSON.stringify([s.sport, s.format, s.teamSize, s.mode]), before = shape(), old = s[name];
      if (name.startsWith('bareme.')) { s.bareme = {...POINTS[s.sport], ...s.bareme, [name.slice(7)]: +value}; save(); return render(); }
      if (name === 'session' && value === 'coop') coopCfg();
      if (name === 'coop.act') { const c = coopCfg(); c.act = value; c.day = [themesFor(value)[0]]; save(); return render(); }
      if (name.startsWith('coop.')) coopCfg();
      setPath(s, name, ['courts', 'teamSize', 'minutes', 'setsToWin', 'points', 'coop.nBest', 'coop.minutes', 'coop.validate'].includes(name) ? +value : value);
      if (shape() !== before && state.teams.length) {
        // Les équipes changent : un tournoi commencé reste dans le suivi et dans les fiches.
        if (state.tournament?.matches.some(played) && !confirm('Changer ce réglage prépare de nouvelles équipes. Le tournoi en cours reste dans le suivi. Continuer ?')) { s[name] = old; return render(); }
        state.teams = []; state.tournament = null;
      }
      save(); render();
    });
    main.querySelectorAll('[data-role]').forEach(c => c.onchange = () => { s.roles[c.dataset.role] = c.checked; save(); render(); });
    main.querySelectorAll('[data-obs]').forEach(c => c.onchange = () => { s.obs = {...s.obs, [c.dataset.obs]: c.checked}; save(); render(); });
    $('#obsCustom')?.addEventListener('click', obsCustomDialog);
    $('#switchMode').onclick = () => { if (switchSport(racket() ? 'collectif' : 'raquette')) { save(); render(); } };
    $('#fitCourts')?.addEventListener('click', () => { s.teamSize = Math.ceil(n / (2 * s.courts)); state.teams = []; state.tournament = null; save(); render(); });
    $('#manualUse')?.addEventListener('click', () => { useManual($('#manual').value); state.teams = []; state.tournament = null; save(); render(); toast(plural(players().length, 'joueur') + ' prêt' + (players().length > 1 ? 's' : '')); });
    $('#toTeams')?.addEventListener('click', () => { if (!state.teams.length || teamsStale()) buildTeams(); go('equipes'); });
    if (coopOn()) wireCoopSettings();
  }
  // Les équipes ne correspondent plus aux présents (appel modifié depuis).
  const teamsStale = () => { const ids = new Set(players().map(p => p.id)), inTeams = state.teams.flatMap(t => t.ids); return inTeams.length !== ids.size || inTeams.some(id => !ids.has(id)); };

  // ----- 2. Équipes -----
  let picked = null;
  function renderTeams() {
    const s = state.settings, plan = poolPlan(), started = state.tournament?.matches.some(played);
    main.innerHTML = `
      <section class="card">
        <div class="row-head"><h2>${solo() ? 'Les joueurs' : 'Les équipes'} · ${state.teams.length}</h2>
          ${solo() || s.mode === 'competition' && state.fixed ? '' : '<button type="button" class="ghost" id="redraw">🎲 Refaire le tirage</button>'}</div>
        ${solo() ? '' : `<p class="hint">${picked ? 'Touche l’équipe où mettre <b>' + esc(nameOf(picked)) + '</b>.' : 'Pour changer un élève d’équipe : touche-le, puis touche sa nouvelle équipe.'}</p>`}
        <div class="teams ${solo() ? 'is-solo' : ''}">${state.teams.map(t => `
          <article class="team" data-team="${t.id}" style="--bg:${t.bg};--fg:${t.fg}">
            <header><span>${esc(t.name)}</span><small>${t.ids.length}</small>${solo() ? '' : `<button type="button" class="paint" data-paint="${t.id}" aria-label="Changer la couleur de ${esc(t.name)}">🎨</button>`}</header>
            ${solo() ? '' : `<ul>${t.ids.map((id, i) => `<li><button type="button" class="member" data-id="${id}" aria-pressed="${picked === id}">${face(id)}<span>${esc(nameOf(id))}</span>${ronde() ? `<b class="jrank">J${i + 1}</b>` : ''}</button></li>`).join('')}</ul>${ronde() && t.ids.length > 1 ? `<button type="button" class="ghost swap" data-swap="${t.id}">⇅ Échanger J1 et J2</button>` : ''}`}
          </article>`).join('')}</div>
        ${(() => { const placed = new Set(state.teams.flatMap(t => t.ids)), late = players().filter(p => !placed.has(p.id)); return late.length ? `<div class="late"><h3>Sans équipe · ${late.length}</h3><p class="hint">Arrivé${late.length > 1 ? 's' : ''} après la formation des équipes : touche un élève, puis son équipe${solo() ? '' : ''}.</p>${late.map(p => `<button type="button" class="member" data-id="${p.id}" aria-pressed="${picked === p.id}">${face(p.id)}<span>${esc(p.name)}</span></button>`).join('')}${solo() ? '<button type="button" class="ghost" id="addLate">Ajouter comme joueurs</button>' : ''}</div>` : ''; })()}
        ${embedded && !solo() ? '<button type="button" class="ghost" id="keepGroups">👥 Garder ces équipes dans le carnet</button>' : ''}
      </section>
      <section class="card">
        <h2>Le format</h2>
        ${seg('plan', s.plan, formatsFor().map(k => [k, FORMATS[k][0], FORMATS[k][1]]))}
        <p class="explain">${FORMATS[s.plan][2]}</p>
        ${s.plan === 'max' ? `
          <h3>Nombre de rotations</h3>${stepper('rotations', s.rotations, 1, 30)}
          <p class="preview">${maxPreview()}</p>` : s.plan === 'championnat' ? champSetup() : DYNAMIC.includes(s.plan) ? dynamicSetup() : s.plan === 'italienne' ? `<p class="preview">${plural(state.teams.length * (state.teams.length - 1) / 2, 'match')} · environ ${plural(Math.ceil(state.teams.length * (state.teams.length - 1) / 2 / Math.max(1, Math.min(s.courts, Math.floor(state.teams.length / 2)))), 'rotation')} sur ${plural(s.courts, 'terrain')}</p>` : `
          <h3>${solo() ? 'Joueurs' : 'Équipes'} par poule</h3>${stepper('poolSize', s.poolSize, 2, Math.max(2, state.teams.length))}
          ${solo() || racket() ? `<label class="toggle wide"><input type="checkbox" id="levelPools" ${s.levelPools ? 'checked' : ''}><span>Poules de niveau <small>les meilleurs ensemble, d’après les séances passées</small></span></label>` : ''}
          <p class="preview">${plan.count > 1 ? `${plural(plan.count, 'poule')} de ${[...new Set(plan.sizes)].sort((a, b) => b - a).join(' ou ')}` : 'Une seule poule'} · ${plural(plan.matches, 'match')} · environ ${plural(Math.ceil(plan.matches / Math.max(1, Math.min(s.courts, Math.floor(state.teams.length / 2)))), 'rotation')} sur ${plural(s.courts, 'terrain')}</p>`}
        <details class="all-formats"><summary>Comment fonctionnent les formats ?</summary>${formatsFor().map(k => `<p><b>${FORMATS[k][0]}</b> — ${FORMATS[k][2]}</p>`).join('')}</details>
      </section>
      <div class="actions">
        ${state.tournament ? '<button type="button" class="ghost big" id="toMatches">Revenir aux matchs</button>' : ''}
        <button type="button" class="primary big" id="build">${state.tournament ? (started ? 'Nouveau tournoi' : 'Refaire le tournoi') : 'Lancer le tournoi →'}</button>
      </div>`;
    wire(main, (name, value) => { s[name] = name === 'plan' ? value : +value; save(); render(); });
    $('#levelPools')?.addEventListener('change', e => { s.levelPools = e.target.checked; save(); });
    $('#levelStart')?.addEventListener('change', e => { s.levelPools = e.target.checked; save(); });
    $('#newChamp')?.addEventListener('click', () => { if (!confirm('Recommencer un championnat ? L’ancien reste dans le suivi.')) return; state.champ = null; if (state.tournament?.champ) state.tournament.champFrom = null; save(); render(); });
    $('#redraw')?.addEventListener('click', () => {
      if (started && !confirm('Refaire les équipes ? Les matchs déjà joués restent dans le suivi.')) return;
      buildTeams(); state.tournament = null; picked = null; save(); render();
    });
    main.querySelectorAll('.member').forEach(b => b.onclick = e => {
      // Un élève choisi, puis un élève d'une autre équipe : le premier rejoint cette équipe.
      if (picked && teamOf(picked) !== teamOf(b.dataset.id)) return;
      e.stopPropagation(); picked = picked === b.dataset.id ? null : b.dataset.id; render();
    });
    main.querySelectorAll('[data-swap]').forEach(b => b.onclick = e => { e.stopPropagation(); const t = team(b.dataset.swap); [t.ids[0], t.ids[1]] = [t.ids[1], t.ids[0]]; save(); render(); });
    main.querySelectorAll('[data-paint]').forEach(b => b.onclick = e => { e.stopPropagation(); if (!picked) colorDialog(b.dataset.paint); });
    main.querySelectorAll('.team').forEach(card => card.onclick = () => {
      if (!picked) return;
      const from = teamOf(picked), to = team(card.dataset.team);
      if (to && from !== to) {
        if (from) from.ids = from.ids.filter(id => id !== picked);
        to.ids.push(picked);
        if (s.mode === 'competition' && state.fixed) state.fixed.teams = state.teams.map(t => ({...t, ids: [...t.ids]}));
      }
      picked = null; save(); render();
    });
    $('#addLate')?.addEventListener('click', () => { const placed = new Set(state.teams.flatMap(t => t.ids)); players().filter(p => !placed.has(p.id)).forEach(p => state.teams.push({id: 't' + p.id, name: p.name, bg: '#e8eef5', fg: '#14293e', ids: [p.id]})); save(); render(); });
    $('#keepGroups')?.addEventListener('click', () => Carnet.saveGroups(state.teams.map(t => ({name: t.name, students: t.ids}))).then(() => toast('Équipes gardées dans le carnet'), e => toast(e.message)));
    $('#toMatches')?.addEventListener('click', () => go('matchs'));
    $('#build').onclick = () => {
      if (started && !confirm('Lancer un nouveau tournoi ? Celui-ci reste dans le suivi et dans les fiches.')) return;
      state.teams = state.teams.filter(t => t.ids.length);
      if (state.teams.length < 2) return toast('Il faut au moins deux équipes.');
      buildTournament(); go('matchs');
    };
  }

  function champSetup() {
    const s = state.settings, n = state.teams.length, total = n % 2 ? n : n - 1, c = state.champ, ids = state.teams.map(t => t.id);
    const same = c && c.teams.length === ids.length && c.teams.every(id => ids.includes(id));
    const done = same ? Math.min(c.next, c.rounds.length) : 0, from = c && state.tournament?.champ === c.id && state.tournament?.date === state.date ? (state.tournament.champFrom ?? done) : done;
    const left = total - (from % total), leg = Math.floor(from / total);
    if (s.rotations > left) s.rotations = left;
    return `<h3>Journées à jouer aujourd’hui</h3>${stepper('rotations', Math.min(s.rotations, left), 1, left)}
      <p class="preview">${plural(n, 'équipe')} → ${plural(total, 'journée')} ${leg ? '(matchs retour)' : 'aller'} · ${plural(Math.floor(n / 2), 'match')} par journée${n % 2 ? ' · 1 équipe au repos à chaque journée' : ''} · ${from % total ? `déjà ${plural(from % total, 'journée')} jouée${from % total > 1 ? 's' : ''}, ` : ''}aujourd’hui journée${Math.min(s.rotations, left) > 1 ? 's' : ''} ${from % total + 1}${Math.min(s.rotations, left) > 1 ? ' à ' + (from % total + Math.min(s.rotations, left)) : ''}</p>
      <p class="hint">Les équipes du championnat restent les mêmes à chaque séance (mode compétition). Le classement s’additionne d’une séance à l’autre.</p>
      ${same ? '<button type="button" class="ghost" id="newChamp">Recommencer un nouveau championnat</button>' : ''}`;
  }
  function dynamicSetup() {
    const s = state.settings, n = state.teams.length, who = solo() ? 'joueur' : 'équipe', courts = Math.max(1, s.courts);
    if (s.plan === 'atp') {
      const size = 2 ** Math.ceil(Math.log2(Math.max(2, n))), byes = size - n, rounds = Math.log2(size);
      return `<label class="toggle wide"><input type="checkbox" id="levelStart" ${s.levelPools ? 'checked' : ''}><span>Têtes de série selon le niveau <small>d’après les séances passées ; sinon tirage au sort</small></span></label>
        <p class="preview">Tableau de ${size} · ${byes ? plural(byes, 'exempt') + ' au 1ᵉʳ tour · ' : ''}${plural(rounds, 'tour')} jusqu’à la finale · les perdants du 1ᵉʳ match jouent la consolante</p>`;
    }
    const pairs = Math.floor(n / 2), wait = n % 2, perRot = Math.ceil(pairs / courts), advice = Math.ceil(Math.log2(Math.max(2, n))) + 1;
    const max = s.plan === 'suisse' ? Math.max(1, n - 1) : 30;
    if (s.rotations > max) s.rotations = max;
    return `<h3>Nombre de ${s.plan === 'suisse' ? 'rondes' : 'rotations'}</h3>${stepper('rotations', s.rotations, 1, max)}
      ${s.plan === 'suisse' ? `<p class="hint">Conseillé : ${plural(Math.min(advice, max), 'ronde')} pour ${n} ${who}s. Au-delà, il devient difficile d’éviter de rejouer le même adversaire.</p>` : ''}
      <label class="toggle wide"><input type="checkbox" id="levelStart" ${s.levelPools ? 'checked' : ''}><span>${s.plan === 'suisse' ? 'Premier tour' : 'Ordre de départ'} selon le niveau <small>d’après les séances passées ; sinon tirage au sort</small></span></label>
      <p class="preview">${plural(pairs, 'match')} par ${s.plan === 'suisse' ? 'ronde' : 'rotation'}${wait ? ` · 1 ${who} ${s.plan === 'suisse' ? 'exempt' : 'en attente'} à chaque fois` : ''}${perRot > 1 ? ` · ${plural(courts, 'terrain')} : chaque ${s.plan === 'suisse' ? 'ronde' : 'rotation'} se joue en ${perRot} fois` : ''}</p>
      ${s.plan === 'montee' && pairs > courts ? `<p class="warn">Il faut ${pairs} terrains pour que tout le monde joue en même temps. Avec ${plural(courts, 'terrain')}, les niveaux se jouent les uns après les autres.</p>` : ''}`;
  }
  function maxPreview() {
    const s = state.settings, n = state.teams.length, courts = Math.max(1, Math.min(s.courts, Math.floor(n / 2))), rest = n - courts * 2;
    const each = s.rotations * courts * 2 / n, total = s.rotations * s.minutes;
    return `${plural(courts, 'match')} à chaque rotation · ${rest > 0 ? plural(rest, solo() ? 'joueur' : 'équipe') + ' au repos, à tour de rôle' : 'personne au repos'} · environ ${plural(Math.round(each * 10) / 10, 'match')} par ${solo() ? 'joueur' : 'équipe'} · ${total} min de jeu prévues`;
  }

  // Couleur d'une équipe : si une autre équipe l'a déjà, elles échangent leurs couleurs.
  const isColorName = name => COLORS.some(([c]) => new RegExp('^' + c + '( \\d+)?$').test(name));
  function colorDialog(id) {
    const t = team(id);
    openDialog(`<h2>Couleur de l’équipe ${esc(t.name)}</h2>
      <div class="palette">${COLORS.map(([name, bg, fg]) => { const other = state.teams.find(x => x.bg === bg && x !== t); return `<button type="button" data-bg="${bg}" style="--bg:${bg};--fg:${fg}" aria-pressed="${t.bg === bg}">${name}${other ? `<small>échange avec ${esc(other.name)}</small>` : ''}</button>`; }).join('')}</div>
      <div class="actions tight"><button type="button" class="ghost" data-close>Annuler</button></div>`, d => {
      d.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => {
        const [name, bg, fg] = COLORS.find(c => c[1] === b.dataset.bg), other = state.teams.find(x => x.bg === bg && x !== t);
        if (other) Object.assign(other, {bg: t.bg, fg: t.fg, ...(isColorName(other.name) && isColorName(t.name) ? {name: t.name} : {})});
        Object.assign(t, {bg, fg, ...(isColorName(t.name) ? {name} : {})});
        if (state.fixed) state.fixed.teams = state.fixed.teams.map(f => { const x = team(f.id); return x ? {...f, name: x.name, bg: x.bg, fg: x.fg} : f; });
        dialog.close(); save(); render();
      });
    });
  }

  // ----- 3. Matchs -----
  // Visage d'un élève : sa photo du trombinoscope, sinon ses initiales.
  const face = (id, cls = '') => photos[id] ? `<img class="face ${cls}" src="${photos[id]}" alt="">` : `<span class="face is-initials ${cls}" aria-hidden="true">${esc(nameOf(id).split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase())}</span>`;
  const pill = (id, extra = '') => { const t = team(id); return t ? `<span class="pill ${extra}" style="--bg:${t.bg};--fg:${t.fg}">${t.ids.length === 1 && photos[t.ids[0]] ? face(t.ids[0], 'in-pill') : ''}${esc(t.name)}</span>` : '<span class="pill is-empty">—</span>'; };
  function renderMatches() {
    const tour = state.tournament, s = state.settings, slot = Math.min(Math.max(1, timer.slot || firstOpenSlot()), tour.slots);
    timer.slot = slot;
    const inSlot = tour.matches.filter(m => m.slot === slot), resting = state.teams.filter(t => !inSlot.some(m => m.a === t.id || m.b === t.id));
    main.innerHTML = `
      <section class="card field">
        <div class="clock">
          <output id="clock">${fmt(timer.left || s.minutes * 60)}</output>
          <div class="clock-buttons"><button type="button" id="clockGo" class="primary">${timer.running ? '⏸ Pause' : '▶︎ Lancer'}</button><button type="button" id="clockReset" class="ghost">↺</button></div>
        </div>
        <nav class="slots" aria-label="Rotations">${Array.from({length: tour.slots}, (_, i) => i + 1).map(k => {
          const all = tour.matches.filter(m => m.slot === k), done = all.every(played);
          return `<button type="button" data-slot="${k}" aria-current="${k === slot}" class="${done ? 'is-done' : ''}">${done ? '✓ ' : ''}${k}</button>`;
        }).join('')}</nav>
        <h2>Rotation ${slot} <small>sur ${tour.slots}${(inSlot[0]?.phase || 1) > 1 ? ' · tour ' + inSlot[0].phase : ''}</small></h2>
        <div class="courts">${inSlot.map(m => matchCard(m, true)).join('')}</div>
        ${resting.length ? `<p class="resting"><b>Au repos :</b> ${resting.map(t => pill(t.id, 'small')).join(' ')}</p>` : ''}
        <div class="actions tight">
          ${slot > 1 ? `<button type="button" class="ghost" data-goto="${slot - 1}">← Rotation ${slot - 1}</button>` : ''}
          ${slot < tour.slots ? `<button type="button" class="primary" data-goto="${slot + 1}">Rotation ${slot + 1} →</button>` : `<button type="button" class="primary" id="toStandings">Voir le classement →</button>`}
        </div>
        ${(DYNAMIC.includes(tour.plan) || tour.cls) && slot === tour.slots ? (inSlot.every(played) && !canContinue() ? `<div class="end-box"><b>${['atp', 'coupe'].includes(tour.plan) ? '🏆 Tournoi terminé' : 'Dernière rotation jouée'}</b>${['atp', 'coupe'].includes(tour.plan) ? '' : '<button type="button" class="ghost" id="oneMore">+ Une rotation de plus</button>'}</div>` : `<p class="hint center">Note les scores : la rotation suivante se prépare toute seule d’après les résultats.</p>`) : ''}
        ${tour.plan === 'montee' && tour.waiting && slot === tour.slots ? `<p class="resting"><b>En attente :</b> ${pill(tour.waiting, 'small')} <small>entre au dernier terrain à la rotation suivante</small></p>` : ''}
        ${tour.plan === 'suisse' && tour.lastBye && slot === tour.slots ? `<p class="resting"><b>Exempt :</b> ${pill(tour.lastBye, 'small')} <small>marque le point de la victoire</small></p>` : ''}
      </section>
      ${undoBar()}
      ${groupsCard()}
      ${nextCard()}
      <details class="card all-matches">
        <summary><h2>Tous les matchs</h2><small>${tour.matches.filter(played).length} / ${tour.matches.length} joués</small></summary>
        <div class="table-wrap"><table class="standings compact"><tbody>${tour.matches.map(m => `<tr data-score="${m.id}" class="clickable ${played(m) ? 'is-played' : ''}"><td>R${m.slot}</td><td>T${m.court}</td>${tour.pools.length > 1 ? `<td>${m.pool.replace('Poule ', '')}</td>` : ''}<td>${pill(m.a, 'small')}</td><td class="score">${played(m) ? esc(scoreText(m.sets)) : '–'}</td><td>${pill(m.b, 'small')}</td>${s.scoring === 'eleves' ? `<td><button type="button" class="ghost mini" data-qr="${m.id}">QR</button></td>` : ''}</tr>`).join('')}</tbody></table></div>
        <p class="hint">Touche une ligne pour noter ou corriger un score.</p>
      </details>`;
    main.querySelectorAll('[data-slot],[data-goto]').forEach(b => b.onclick = () => { timer.slot = +(b.dataset.slot || b.dataset.goto); resetClock(); render(); });
    main.querySelectorAll('[data-score]').forEach(b => b.onclick = () => scoreDialog(b.dataset.score));
    main.querySelectorAll('[data-qr]').forEach(b => b.onclick = e => { e.stopPropagation(); qrDialog(b.dataset.qr); });
    main.querySelectorAll('[data-obsm]').forEach(b => b.onclick = e => { e.stopPropagation(); obsDialog(b.dataset.obsm); });
    $('#scan')?.addEventListener('click', scanDialog);
    $('#toStandings')?.addEventListener('click', () => go('classement'));
    $('#oneMore')?.addEventListener('click', () => { tour.rounds++; nextRound(); save(); render(); });
    const groups = currentGroups();
    main.querySelectorAll('[data-gqr]').forEach(b => b.onclick = () => groupQrDialog(groups[+b.dataset.gqr]));
    main.querySelectorAll('[data-gfill]').forEach(b => b.onclick = () => groupFillDialog(groups[+b.dataset.gfill]));
    $('#gScan')?.addEventListener('click', scanDialog);
    $('#gPrint')?.addEventListener('click', printGroups);
    wire(main, (name, value) => { if (name === 'upDown') { upDown = +value; render(); } if (name === 'groupBy') { state.settings.groupBy = value; save(); render(); } });
    wireNext(main);
    $('#clockGo').onclick = toggleClock;
    $('#clockReset').onclick = () => { resetClock(); render(); };
  }
  function groupsCard() {
    const gs = currentGroups(), tr = state.tournament, dyn = DYNAMIC.includes(tr.plan) || !!tr.cls, byCourt = state.settings.groupBy === 'terrain';
    if (!gs.length) return '';
    return `<section class="card groups-card"><div class="row-head"><h2>📋 Fiches de groupe</h2><div class="tight-buttons"><button type="button" class="ghost" id="gPrint">🖨️ Imprimer</button><button type="button" class="primary" id="gScan">📷 Scanner les codes</button></div></div>
      ${tr.pools.length > 1 && !dyn ? `${seg('groupBy', byCourt ? 'terrain' : 'poule', [['poule', 'Une fiche par poule', 'la poule garde sa fiche'], ['terrain', 'Un iPad par terrain', 'la fiche reste au bord du terrain']]).replace('class="seg"', 'class="seg gby"')}` : ''}
      <p class="hint">${byCourt || (gs[0].gid.startsWith('T') && !dyn) ? 'Laisse un iPad sur chaque terrain : les élèves qui y jouent notent leur match sur la même fiche, rotation après rotation. À la fin du tour, tu scannes le code de chaque iPad.' : dyn ? 'Chaque terrain note son match, puis te montre son code. À chaque rotation, montre le nouveau QR à l’iPad du terrain.' : 'Chaque poule note tous ses matchs sur une fiche (QR ou sur ton iPad), puis te montre son code.'} Les noms viennent de l’appel.</p>
      <div class="obs-list">${gs.map((g, i) => { const d = groupDone(g), n = g.matches.length; return `<div class="obs-row ${d === n && n ? 'is-done' : ''}"><span><b>${esc(g.title)}</b><small>${d === n && n ? '✓ ' : ''}${d} / ${n} match${n > 1 ? 's' : ''} noté${d > 1 ? 's' : ''}${g.add ? ' · ajout possible' : ''}</small></span><button type="button" class="ghost" data-gfill="${i}">Remplir ici</button><button type="button" class="primary" data-gqr="${i}">QR</button></div>`; }).join('')}</div>
    </section>`;
  }
  const firstOpenSlot = () => state.tournament.matches.find(m => !played(m))?.slot || 1;
  function matchCard(m, big) {
    const s = state.settings, r = m.roles, roleLine = [
      r.arbitre ? `<span>🟨 Arbitre : <b>${r.arbitre ? esc(team(r.arbitre)?.name) : '—'}</b></span>` : '',
      r.marqueur ? `<span>📋 Marqueur : <b>${r.marqueur ? esc(team(r.marqueur)?.name) : '—'}</b></span>` : '',
      r.coachA || r.coachB ? `<span>🗣️ Coachs : <b>${r.coachA ? esc(team(r.coachA)?.name) : '—'}</b> pour ${esc(team(m.a)?.name)}, <b>${r.coachB ? esc(team(r.coachB)?.name) : '—'}</b> pour ${esc(team(m.b)?.name)}</span>` : ''].filter(Boolean).join('');
    const o = played(m) ? outcome(m.sets, 0, racket()) : null;
    return `<article class="match ${big ? 'is-big' : ''} ${played(m) ? 'is-played' : ''}">
      <div class="match-head"><span class="court">Terrain ${m.court}</span>${state.tournament.pools.length > 1 ? `<span class="pool">${m.pool}</span>` : ''}${m.stage ? `<span class="pool ${m.draw === 'cons' ? 'is-cons' : ''}">${esc(m.stage)}</span>` : ''}</div>
      <div class="versus">${pill(m.a, o?.res === 'V' ? 'is-win' : '')}<b class="score">${played(m) ? esc(scoreText(m.sets)) + (m.ff ? '<small class="ff">forfait</small>' : '') : 'contre'}</b>${pill(m.b, o?.res === 'D' ? 'is-win' : '')}</div>
      ${roleLine ? `<p class="roles">${roleLine}</p>` : ''}
      <div class="match-actions"><button type="button" data-score="${m.id}" class="${played(m) ? 'ghost' : 'primary'}">${played(m) ? '✎ Corriger' : '✓ Score'}</button>${s.scoring === 'eleves' ? `<button type="button" class="ghost" data-qr="${m.id}">QR fiche</button>` : ''}${obsFor(m).length ? `<button type="button" class="ghost" data-obsm="${m.id}">📝 Fiches ${obsDone(m)}/${obsFor(m).length}</button>` : ''}</div>
    </article>`;
  }

  // Minuteur de rotation.
  const fmt = sec => `${Math.floor(sec / 60)}:${String(Math.max(0, sec) % 60).padStart(2, '0')}`;
  function resetClock() { clearInterval(timer.id); timer.running = false; timer.left = state.settings.minutes * 60; }
  function toggleClock() {
    if (!timer.left) timer.left = state.settings.minutes * 60;
    timer.running = !timer.running;
    clearInterval(timer.id);
    if (timer.running) timer.id = setInterval(() => {
      timer.left--;
      const out = $('#clock'); if (out) out.textContent = fmt(timer.left);
      if (timer.left <= 0) { clearInterval(timer.id); timer.running = false; beep(); toast('Fin de la rotation ' + timer.slot); render(); }
    }, 1000);
    render();
  }
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, .35, .7].forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(.4, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + t + .3); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .3); });
    } catch {}
  }

  // Saisie du score par le prof.
  const dialog = $('#dialog');
  function openDialog(html, setup) {
    dialog.innerHTML = html;
    dialog.querySelectorAll('[data-close]').forEach(b => b.onclick = () => dialog.close());
    setup?.(dialog);
    if (!dialog.open) dialog.showModal();
  }
  function scoreDialog(matchId) {
    const m = state.tournament.matches.find(x => x.id === matchId), s = state.settings;
    if (ronde()) return relayDialog(m);
    let sets = m.sets.length ? m.sets.map(x => [...x]) : racket() && s.setsToWin === -2 ? [[0, 0], [0, 0]] : [[0, 0]];
    const draw = () => openDialog(`
      <h2>Terrain ${m.court} · rotation ${m.slot}</h2>
      <div class="score-head">${pill(m.a)}<span></span>${pill(m.b)}</div>
      ${sets.map((x, i) => `<div class="score-row">${racket() ? `<small>${s.setsToWin === 0 ? 'Score à la fin du temps' : 'Set ' + (i + 1)}</small>` : ''}
        ${[0, 1].map(side => `<div class="score-side"><button type="button" data-set="${i}" data-side="${side}" data-d="-1" aria-label="Moins">−</button><input inputmode="numeric" pattern="[0-9]*" data-set="${i}" data-side="${side}" value="${x[side]}" aria-label="Score"><button type="button" data-set="${i}" data-side="${side}" data-d="1" aria-label="Plus">+</button></div>`).join('<span class="dash">–</span>')}
      </div>`).join('')}
      ${racket() && sets.length < s.setsToWin * 2 - 1 ? '<button type="button" class="ghost" id="addSet">+ Ajouter un set</button>' : ''}
      ${racket() && s.setsToWin === 2 && sets.length > 1 ? '<button type="button" class="ghost" id="dropSet">− Retirer le dernier set</button>' : ''}
      <div class="forfeit"><span>Forfait :</span><button type="button" class="ghost" data-ff="a">${esc(team(m.a)?.name)}</button><button type="button" class="ghost" data-ff="b">${esc(team(m.b)?.name)}</button></div>
      <div class="actions tight">${played(m) ? '<button type="button" class="ghost danger" id="clear">Pas encore joué</button>' : ''}<button type="button" class="ghost" data-close>Annuler</button><button type="button" class="primary" id="ok">Enregistrer</button></div>`, d => {
      const sync = () => d.querySelectorAll('input[data-set]').forEach(inp => { sets[+inp.dataset.set][+inp.dataset.side] = Math.max(0, Math.min(999, parseInt(inp.value, 10) || 0)); });
      d.querySelectorAll('button[data-d]').forEach(b => b.onclick = () => { sync(); const x = sets[+b.dataset.set]; x[+b.dataset.side] = Math.max(0, x[+b.dataset.side] + +b.dataset.d); draw(); });
      $('#addSet', d)?.addEventListener('click', () => { sync(); sets.push([0, 0]); draw(); });
      $('#dropSet', d)?.addEventListener('click', () => { sync(); sets.pop(); draw(); });
      $('#clear', d)?.addEventListener('click', () => { m.sets = []; m.players = {}; dialog.close(); save(); render(); });
      $('#ok', d).onclick = () => { sync(); m.sets = sets; delete m.ff; dialog.close(); if (!advance()) toast('Score enregistré'); save(); render(); };
      // Forfait : l'autre côté gagne sur le score le plus simple (raquette : chaque set gagné ; collectif : 3–0).
      d.querySelectorAll('[data-ff]').forEach(b => b.onclick = () => {
        const lose = b.dataset.ff === 'a' ? 0 : 1, win = racket() ? s.points : 3;
        m.sets = Array.from({length: racket() ? Math.max(1, Math.abs(s.setsToWin)) : 1}, () => lose ? [win, 0] : [0, win]); m.ff = b.dataset.ff;
        dialog.close(); if (!advance()) toast('Forfait noté'); save(); render();
      });
    });
    draw();
  }

  // ---------- Fiches de groupe : une poule ou un terrain remplit tous ses matchs et rend un seul QR ----------
  // Groupes de la ronde en cours : les poules du tour, sinon les terrains (de la rotation calculée, ou de toute la séance).
  function currentGroups() {
    const t = state.tournament;
    if (!t || t.closed) return [];
    const phase = t.phase || 1;
    const add = !DYNAMIC.includes(t.plan) && !t.cls && t.plan !== 'championnat';
    if (DYNAMIC.includes(t.plan) || t.cls) {
      const cur = t.matches.filter(m => m.round === t.round), courts = [...new Set(cur.map(m => m.court))].sort((a, b) => a - b);
      return courts.map(c => ({gid: `R${t.round}-T${c}`, title: `Terrain ${c} · rotation ${t.round}`, court: c, pool: cur[0]?.pool, matches: cur.filter(m => m.court === c), add: false}));
    }
    const mine = t.matches.filter(m => (m.phase || 1) === phase);
    // Un iPad par terrain : une fiche par terrain pour tout le tour, posée au bord du terrain.
    if (t.pools.length > 1 && state.settings.groupBy === 'terrain') {
      const courts = [...new Set(mine.map(m => m.court))].sort((a, b) => a - b);
      return courts.map(c => ({gid: `C${c}@${phase}`, title: `Terrain ${c}` + (phase > 1 ? ' · tour ' + phase : ''), court: c, matches: mine.filter(m => m.court === c), add: false}));
    }
    if (t.pools.length > 1) return t.pools.filter(p => p.teams.length > 1).map(p => ({gid: `${p.id}@${phase}`, title: p.id + (phase > 1 ? ' · tour ' + phase : ''), pool: p.id, matches: mine.filter(m => m.pool === p.id), add}));
    const courts = [...new Set(mine.map(m => m.court))].sort((a, b) => a - b);
    return courts.map(c => ({gid: `T${c}@${phase}`, title: `Terrain ${c}`, court: c, pool: t.pools[0].id, matches: mine.filter(m => m.court === c), add}));
  }
  function groupPayload(g) {
    const t = state.tournament, s = state.settings;
    const ids = [...new Set(g.matches.flatMap(m => [m.a, m.b]).concat(g.pool && t.pools.length > 1 ? t.pools.find(p => p.id === g.pool)?.teams || [] : []))];
    t.groupSnap = {...t.groupSnap, [g.gid]: ids};
    // Noms courts dans le QR (« Léa M. ») : plus léger à scanner. Nom complet si deux élèves du groupe se confondraient.
    const all = ids.flatMap(id => team(id).ids.map(nameOf)), shortOf = full => { const w = String(full).trim().split(/\s+/); return w.length > 1 ? w[0] + ' ' + w[w.length - 1][0] + '.' : full; };
    const nick = full => { const sh = shortOf(full); return all.filter(x => shortOf(x) === sh).length > 1 ? full : sh; };
    const refName = id => { const x = team(id); return x.ids.length === 1 && x.name === nameOf(x.ids[0]) ? shortOf(x.name) : x.name; };
    const side = id => { const x = team(id), solo = x.ids.length === 1 && x.name === nameOf(x.ids[0]); return {n: solo ? nick(x.name) : x.name, c: x.bg, f: x.fg, j: x.ids.map(id => nick(nameOf(id)))}; };
    return {gf: 1, k: t.id, g: g.gid, title: g.title, sp: racket() ? 'r' : 'c', w: racket() ? s.setsToWin : 1, pt: s.points,
      ...(ronde() ? {rl: relay().map(seg => ({to: seg[2], l: seg[0] === 'd' ? 'Double' : 'Simple J' + seg[1]}))} : {}),
      teams: ids.map(side), add: g.add,
      matches: g.matches.map(m => ({id: m.id, a: ids.indexOf(m.a), b: ids.indexOf(m.b), tr: m.court, ro: m.slot, ...(m.roles?.arbitre && team(m.roles.arbitre) ? {ar: refName(m.roles.arbitre)} : {}), ...(ronde() ? {rlx: relay().map(seg => relayLabel(seg, m).replace(/&#39;/g, '’') + ' · jusqu’à ' + seg[2])} : {})}))};
  }
  const groupUrl = p => new URL('group.html', location.href).href.split('#')[0] + '#' + b64(JSON.stringify(GroupForm.compact(p)));
  const groupDone = g => g.matches.filter(played).length;
  // Range les scores d'un groupe (scan ou saisie sur l'iPad). Un nouveau scan corrige l'ancien, sans doublon.
  function importGroup(r) {
    const t = state.tournament;
    if (!t || r.k !== t.id) return 'Cette fiche vient d’un autre tournoi.';
    const g = currentGroups().find(x => x.gid === r.g) || {gid: r.g, matches: t.matches.filter(m => (r.r || []).some(e => e.i === m.id)), add: false};
    const ids = t.groupSnap?.[r.g] || [];
    // Même fiche remplie sur deux iPad : on prévient avant d'écraser des scores différents.
    if (r.d) {
      const from = t.groupFrom?.[r.g];
      if (from && from !== r.d) {
        const differ = (r.r || []).some(e => { const id = typeof e.i === 'number' ? 'm' + e.i : e.i, m = id && t.matches.find(x => x.id === id); return m && played(m) && JSON.stringify(m.sets) !== JSON.stringify(e.s); });
        if (differ && !confirm(`La fiche « ${g.title || r.g.split('@')[0]} » a déjà été scannée depuis un autre iPad, avec des scores différents.\nRemplacer par les scores de ce nouvel iPad ?`)) return 'Code ignoré : les scores du premier iPad sont gardés.';
      }
      t.groupFrom = {...t.groupFrom, [r.g]: r.d};
    }
    let n = 0, extra = 0;
    for (const e of (r.r || []).slice(0, 60)) {
      const sets = (e.s || []).slice(0, 5).map(x => [Math.max(0, Math.min(999, +x[0] || 0)), Math.max(0, Math.min(999, +x[1] || 0))]);
      if (!sets.length) continue;
      const relayRows = Array.isArray(e.rl) ? e.rl.slice(0, 4).map(x => x && x[0] != null && x[1] != null ? [+x[0], +x[1]] : [null, null]) : null;
      if (typeof e.i === 'number') e.i = 'm' + e.i;   // QR allégé : numéro du match
      let m = e.i ? t.matches.find(x => x.id === e.i) : t.matches.find(x => x.uid && x.uid === e.u);
      if (!m && e.u && g.add) {
        const a = ids[+e.a], b = ids[+e.b];
        if (!a || !b || a === b) continue;
        // Match ajouté par les élèves : une rotation à lui, pour que personne ne joue deux fois en même temps.
        t.slots++;
        m = {id: 'm' + (t.matches.length + 1), uid: String(e.u).slice(0, 12), pool: g.pool || t.pools[0].id, phase: t.phase || 1, slot: t.slots, court: g.court || 1, a, b, sets: [], roles: {}, added: true};
        t.matches.push(m); extra++;
      }
      if (!m) continue;
      m.sets = sets; delete m.ff;
      if (relayRows) m.relay = relayRows; else delete m.relay;
      n++;
    }
    if (!n) return 'Aucun score lisible sur cette fiche.';
    advance(); save();
    return {group: true, msg: `${r.g.split('@')[0].replace(/^R\d+-T/, 'Terrain ').replace(/^[TC](\d+)$/, 'Terrain $1')} · ${n} score${n > 1 ? 's' : ''} reçu${n > 1 ? 's' : ''}${extra ? ` dont ${extra} match${extra > 1 ? 's' : ''} ajouté${extra > 1 ? 's' : ''}` : ''}${Array.isArray(r.pt) ? ` · code ${+r.pt[0]}/${+r.pt[1]}` : ''}`};
  }
  function groupQrDialog(g) {
    const url = groupUrl(groupPayload(g));
    save();
    openDialog(`<h2>Fiche de groupe · ${esc(g.title)}</h2><p class="hint">Un élève du groupe scanne ce code avec l’appareil photo de son iPad ou de son téléphone. Le groupe note tous ses matchs, puis te montre le code du résultat.</p>
      <div class="qr">${qrSvg(url)}</div>
      <div class="actions tight"><button type="button" class="ghost" id="gOpen">Ouvrir sur cet appareil</button><button type="button" class="primary" data-close>Fermer</button></div>`, d => {
      $('#gOpen', d).onclick = () => window.open(url, '_blank', 'noopener');
    });
  }
  function groupFillDialog(g) {
    const p = groupPayload(g);
    p.done = Object.fromEntries(g.matches.filter(played).map(m => [m.id, {s: m.sets, rl: m.relay}]));
    openDialog('<div id="gHere" class="obs-form"></div><div class="actions tight"><button type="button" class="ghost" data-close>Fermer</button></div>', d => {
      GroupForm.render($('#gHere', d), p, res => { const r = importGroup({k: p.k, g: p.g, r: res.r}); dialog.close(); toast(typeof r === 'string' ? r : '✓ ' + r.msg); render(); });
    });
  }
  // Version papier : une page par groupe, avec les matchs, les noms, les cases de score et le QR de la fiche numérique.
  function printGroups() {
    const box = document.getElementById('print') || document.body.appendChild(Object.assign(document.createElement('div'), {id: 'print'}));
    const n = racket() ? (ronde() ? relay().length : Math.max(1, Math.abs(state.settings.setsToWin)) + (state.settings.setsToWin === 2 ? 1 : 0)) : 1;
    box.innerHTML = currentGroups().map(g => { const p = groupPayload(g), url = groupUrl(p);
      return `<section class="print-page"><header><div><h1>${esc(g.title)}</h1><p>${esc(classe?.class?.name || '')} · ${dateFr(state.date)}${state.activity ? ' · ' + esc(state.activity) : ''}</p></div><div class="print-qr">${qrSvg(url)}<small>Fiche numérique</small></div></header>
        <table><thead><tr><th>Match</th><th>Contre</th>${Array.from({length: n}, (_, i) => `<th>${ronde() ? 'Relais ' + (i + 1) : racket() && state.settings.setsToWin ? 'Set ' + (i + 1) : 'Score'}</th>`).join('')}<th>Arbitre</th></tr></thead>
        <tbody>${g.matches.map(m => `<tr><td><b>${esc(team(m.a)?.name)}</b><small>${esc((team(m.a)?.ids || []).map(nameOf).join(', '))}</small></td><td><b>${esc(team(m.b)?.name)}</b><small>${esc((team(m.b)?.ids || []).map(nameOf).join(', '))}</small></td>${Array.from({length: n}, () => '<td class="box">&nbsp;–&nbsp;</td>').join('')}<td>${esc(m.roles.arbitre ? team(m.roles.arbitre)?.name : '')}</td></tr>`).join('')}
        ${g.add ? Array.from({length: 3}, () => `<tr class="extra"><td>…………</td><td>…………</td>${Array.from({length: n}, () => '<td class="box">&nbsp;–&nbsp;</td>').join('')}<td></td></tr>`).join('') : ''}</tbody></table>
        <p class="print-note">Notez chaque score. Les lignes vides servent aux matchs que vous organisez vous-mêmes.</p></section>`; }).join('');
    save();
    setTimeout(() => window.print(), 100);
  }

  // ---------- Fiche de marque : QR pour l'élève, puis scan du résultat ----------
  const b64 = text => { let bin = ''; new TextEncoder().encode(text).forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = text => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
  function qrSvg(text) {
    const q = qrcode(0, 'L'); q.addData(text); q.make();
    return q.createSvgTag({cellSize: 6, margin: 3, scalable: true});
  }
  // Ronde italienne : le score cumulé à la fin de chaque relais ; seul le score final est obligatoire.
  function relayDialog(m) {
    const segs = relay(), rows = segs.map((_, i) => m.relay?.[i] ? [...m.relay[i]] : [null, null]);
    if (m.sets.length && !m.relay) rows[rows.length - 1] = [...m.sets[0]];
    openDialog(`<h2>Terrain ${m.court} · rotation ${m.slot}</h2>
      <div class="score-head">${pill(m.a)}<span></span>${pill(m.b)}</div>
      <p class="hint">Score cumulé à la fin de chaque relais. Le dernier, c’est le score final de la rencontre.</p>
      ${segs.map((seg, i) => `<div class="score-row relay-row"><small>Relais ${i + 1} · ${relayLabel(seg, m)} · jusqu’à ${seg[2]}</small>
        ${[0, 1].map(side => `<div class="score-side"><button type="button" data-r="${i}" data-side="${side}" data-d="-1" aria-label="Moins">−</button><input inputmode="numeric" pattern="[0-9]*" data-r="${i}" data-side="${side}" value="${rows[i][side] ?? ''}" placeholder="${i === segs.length - 1 ? '0' : '–'}" aria-label="Score cumulé"><button type="button" data-r="${i}" data-side="${side}" data-d="1" aria-label="Plus">+</button></div>`).join('<span class="dash">–</span>')}
      </div>`).join('')}
      <div class="forfeit"><span>Forfait :</span><button type="button" class="ghost" data-ff="a">${esc(team(m.a)?.name)}</button><button type="button" class="ghost" data-ff="b">${esc(team(m.b)?.name)}</button></div>
      <p class="obs-msg" id="relayMsg" role="status"></p>
      <div class="actions tight">${played(m) ? '<button type="button" class="ghost danger" id="clear">Pas encore joué</button>' : ''}<button type="button" class="ghost" data-close>Annuler</button><button type="button" class="primary" id="ok">Enregistrer</button></div>`, d => {
      const read = () => d.querySelectorAll('input[data-r]').forEach(inp => { const v = inp.value.trim(); rows[+inp.dataset.r][+inp.dataset.side] = v === '' ? null : Math.max(0, Math.min(999, parseInt(v, 10) || 0)); });
      d.querySelectorAll('button[data-r]').forEach(b => b.onclick = () => {
        read(); const i = +b.dataset.r, side = +b.dataset.side, before = i ? (rows[i - 1][side] ?? 0) : 0;
        rows[i][side] = Math.max(before, (rows[i][side] ?? before) + +b.dataset.d);
        d.querySelector(`input[data-r="${i}"][data-side="${side}"]`).value = rows[i][side];
      });
      $('#clear', d)?.addEventListener('click', () => { m.sets = []; delete m.relay; delete m.ff; dialog.close(); save(); render(); });
      d.querySelectorAll('[data-ff]').forEach(b => b.onclick = () => {
        const last = segs.at(-1)[2]; m.ff = b.dataset.ff; m.sets = [b.dataset.ff === 'a' ? [0, last] : [last, 0]]; delete m.relay;
        dialog.close(); if (!advance()) toast('Forfait noté'); save(); render();
      });
      $('#ok', d).onclick = () => {
        read();
        const fin = rows.at(-1);
        if (fin[0] == null || fin[1] == null) { $('#relayMsg', d).textContent = 'Note au moins le score final (dernier relais).'; return; }
        for (let i = 1; i < rows.length; i++) for (const side of [0, 1]) if (rows[i][side] != null && rows[i - 1][side] != null && rows[i][side] < rows[i - 1][side]) { $('#relayMsg', d).textContent = 'Le score cumulé ne peut pas baisser d’un relais à l’autre.'; return; }
        if (fin[0] === fin[1]) { $('#relayMsg', d).textContent = 'Il faut un vainqueur : le score final ne peut pas être à égalité.'; return; }
        m.sets = [[fin[0], fin[1]]]; m.relay = rows.map(r => [...r]); delete m.ff;
        dialog.close(); if (!advance()) toast('Score enregistré'); save(); render();
      };
    });
  }
  // Points gagnés et perdus par un élève dans ses relais (simple J1/J2 et double).
  function relayShare(m, id) {
    if (!m.relay) return null;
    const side = m.a === teamOf(id)?.id ? 0 : m.b === teamOf(id)?.id ? 1 : -1;
    if (side < 0) return null;
    const segs = relay(), mine = relayPlayers(side ? m.b : m.a, m), out = [];
    let prev = [0, 0];
    segs.forEach((seg, i) => {
      const cur = m.relay[i];
      if (!cur || cur[0] == null || cur[1] == null) { prev = null; return; }
      if (prev && (seg[0] === 'd' ? mine.includes(id) : mine[seg[1] - 1] === id)) out.push({label: seg[0] === 'd' ? 'Double' : 'Simple J' + seg[1], pf: cur[side] - prev[side], pc: cur[1 - side] - prev[1 - side]});
      prev = cur;
    });
    return out;
  }
  function qrDialog(matchId) {
    const m = state.tournament.matches.find(x => x.id === matchId), s = state.settings, A = team(m.a), B = team(m.b);
    // L'ordre des joueurs est figé dans la fiche : les points perso reviennent au bon élève.
    m.qr = {a: [...A.ids], b: [...B.ids]};
    const side = t => ({n: t.name, c: t.bg, f: t.fg, j: t.ids.map(nameOf)});
    const data = {v: 1, k: state.tournament.id, m: m.id, t: racket() ? 'r' : 'c', w: s.setsToWin, p: s.points, a: side(A), b: side(B), ar: m.roles.arbitre ? team(m.roles.arbitre).name : '', tr: m.court, ro: m.slot,
      ...(ronde() ? {rl: relay().map(seg => ({to: seg[2], l: seg[0] === 'd' ? 'Double' : 'Simple J' + seg[1], pa: seg[0] === 'd' ? '' : nameOf(relayPlayers(m.a, m)[seg[1] - 1]), pb: seg[0] === 'd' ? '' : nameOf(relayPlayers(m.b, m)[seg[1] - 1])}))} : {})};
    // Les données sont après le « # » : elles ne partent jamais sur Internet, la page de marque les lit sur l'appareil.
    const url = new URL('marque.html', location.href).href.split('#')[0] + '#' + b64(JSON.stringify(data));
    save();
    openDialog(`<h2>Fiche de marque · Terrain ${m.court}</h2>
      <p class="hint">Le marqueur scanne ce code avec l’appareil photo de son iPad ou de son téléphone. La fiche s’ouvre, il note le match, puis te montre le code du résultat.</p>
      <div class="qr">${qrSvg(url)}</div>
      <p class="versus">${pill(m.a)} <b>contre</b> ${pill(m.b)}</p>
      <div class="actions tight"><button type="button" class="ghost" id="openHere">Ouvrir la fiche sur cet appareil</button><button type="button" class="primary" data-close>Fermer</button></div>`, d => {
      $('#openHere', d).onclick = () => window.open(url, '_blank', 'noopener');
    });
  }
  // Aucun code, même abîmé ou fabriqué, ne doit planter l'appli ni arrêter la caméra.
  function importSheet(text) {
    try {
      const r = importSheetRaw(String(text || ''));
      if (r && typeof r === 'object' && !r.group && !r.obs && !r.m) return 'Code illisible. Recommence le scan.';
      return r;
    } catch { return 'Code illisible. Recommence le scan.'; }
  }
  function importSheetRaw(text) {
    const obj = x => x && typeof x === 'object' && !Array.isArray(x);
    if (/^TC1G\./.test(text)) { let r; try { r = JSON.parse(unb64(text.slice(5))); } catch { return 'Code illisible. Recommence le scan.'; } if (!obj(r)) return 'Code illisible. Recommence le scan.'; r.g = String(r.g ?? ''); if (!Array.isArray(r.r)) r.r = []; r.r = r.r.filter(obj).map(e => ({...e, s: Array.isArray(e.s) ? e.s.filter(Array.isArray) : []})); return importGroup(r); }
    if (/^TC1O\./.test(text)) { let r; try { r = JSON.parse(unb64(text.slice(5))); } catch { return 'Code illisible. Recommence le scan.'; } if (!obj(r)) return 'Code illisible. Recommence le scan.'; if (!Array.isArray(r.e)) r.e = []; r.e = r.e.filter(obj).map(e => ({...e, w: Array.isArray(e.w) ? e.w : [], c: Array.isArray(e.c) ? e.c : [], r: Array.isArray(e.r) ? e.r : [], ch: Array.isArray(e.ch) ? e.ch : [], t: typeof e.t === 'string' ? e.t : ''})); return importObs(r); }
    if (!/^TC1\./.test(text)) return 'Ce code n’est pas une fiche TerrainConnect.';
    let r;
    try { r = JSON.parse(unb64(text.slice(4))); } catch { return 'Code illisible. Recommence le scan.'; }
    if (!r || typeof r !== 'object') return 'Code illisible. Recommence le scan.';
    if (!Array.isArray(r.s)) r.s = []; r.s = r.s.filter(Array.isArray);
    if (r.rl != null && !Array.isArray(r.rl)) delete r.rl;
    ['pa', 'pb'].forEach(k => { if (!r[k] || typeof r[k] !== 'object' || Array.isArray(r[k])) r[k] = {}; });
    if (r.k !== state.tournament?.id) return 'Cette fiche vient d’un autre tournoi.';
    const m = state.tournament.matches.find(x => x.id === r.m);
    if (!m) return 'Match introuvable.';
    m.sets = (r.s || []).map(x => [Math.max(0, +x[0] || 0), Math.max(0, +x[1] || 0)]).slice(0, 5);
    if (Array.isArray(r.rl)) m.relay = r.rl.slice(0, 4).map(x => x && x[0] != null && x[1] != null ? [Math.max(0, +x[0] || 0), Math.max(0, +x[1] || 0)] : [null, null]); else delete m.relay;
    delete m.ff;
    m.players = {};
    [['a', 'pa'], ['b', 'pb']].forEach(([side, key]) => Object.entries(r[key] || {}).forEach(([i, pts]) => { const id = (m.qr?.[side] || team(m[side])?.ids || [])[+i]; if (id && +pts > 0) m.players[id] = Math.min(999, +pts); }));
    advance(); save();
    return {m};
  }
  let stream = null;
  // Pendant le scan : où en est chaque groupe de la ronde (✓ reçu, ou ce qu'il reste).
  function scanList() {
    const gs = state.tournament ? currentGroups() : [];
    if (gs.length < 2) return '';
    const left = gs.filter(g => groupDone(g) < g.matches.length);
    return `<p class="scan-sum">${left.length ? `Reste ${plural(left.length, 'groupe')}` : '✓ Tous les groupes sont reçus'}</p><div class="scan-chips">${gs.map(g => { const d = groupDone(g), n = g.matches.length; return `<span class="${d === n && n ? 'is-done' : d ? 'is-part' : ''}">${d === n && n ? '✓ ' : ''}${esc(g.title)}${d && d < n ? ` · ${d}/${n}` : ''}</span>`; }).join('')}</div>`;
  }
  function stopCamera() { stream?.getTracks().forEach(t => t.stop()); stream = null; }
  dialog.addEventListener('close', stopCamera);
  function scanDialog() {
    openDialog(`<h2>Scanner les codes des élèves</h2>
      <p class="hint">Fiche de groupe, de marque ou d’observation : vise le code affiché sur l’appareil. La caméra reste ouverte pour le code suivant.</p>
      <div class="camera"><video id="video" playsinline muted></video><canvas id="canvas" hidden></canvas></div>
      <p id="scanMsg" class="scan-msg" role="status">Ouverture de la caméra…</p>
      <div id="scanList" class="scan-list">${scanList()}</div>
      <div class="actions tight"><button type="button" class="ghost" data-close>Fermer</button></div>`, async d => {
      const video = $('#video', d), canvas = $('#canvas', d), msg = $('#scanMsg', d), ctx = canvas.getContext('2d', {willReadFrequently: true});
      try {
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false});
      } catch {
        msg.textContent = 'Caméra indisponible. Autorise la caméra, ou note le score avec « ✓ Score ».';
        return;
      }
      video.srcObject = stream; await video.play().catch(() => {});
      msg.textContent = 'Vise le code…';
      let last = '';
      const tick = () => {
        if (!stream || !dialog.open) return;
        if (video.readyState >= 2 && video.videoWidth) {
          const w = Math.min(720, video.videoWidth), h = Math.round(video.videoHeight * w / video.videoWidth);
          canvas.width = w; canvas.height = h; ctx.drawImage(video, 0, 0, w, h);
          let code = null;
          try { code = window.jsQR?.(ctx.getImageData(0, 0, w, h).data, w, h, {inversionAttempts: 'dontInvert'}); } catch {}
          if (code?.data && code.data !== last) try {
            last = code.data;
            const res = importSheet(code.data);
            if (typeof res === 'string') msg.textContent = '⚠️ ' + res;
            else { msg.textContent = res.group ? `✓ ${res.msg}` : res.obs ? `✓ ${res.obs}` : `✓ Terrain ${res.m.court} : ${team(res.m.a).name} ${scoreText(res.m.sets)} ${team(res.m.b).name}`; beep(); render(); const box = $('#scanList', d); if (box) box.innerHTML = scanList(); }
          } catch { msg.textContent = '⚠️ Code illisible. Recommence le scan.'; }
        }
        setTimeout(() => requestAnimationFrame(tick), 180);
      };
      tick();
    });
  }

  // ----- 4. Classement -----
  let upDown = 1, poolEdit = false, poolPick = null, nextOpen = false;
  // « Et maintenant ? » : toutes les suites possibles quand une ronde, un tour ou une phase est jouée.
  function nextCard() {
    const t = state.tournament, phase = t.phase || 1, dyn = DYNAMIC.includes(t.plan) || !!t.cls;
    if (t.closed) return `<section class="card next-card is-closed"><h2>🏁 Tournoi terminé</h2><p class="hint">Le classement final est dans les fiches élèves${embedded ? ', dans le carnet' : ''} et dans le suivi.</p>
      <div class="actions"><button type="button" class="ghost" data-next="reopen">Reprendre ce tournoi</button><button type="button" class="primary" data-next="new">Nouveau tournoi →</button></div></section>`;
    if (dyn && canContinue()) return '';
    const stage = dyn ? t.matches.filter(m => m.round === t.round) : t.matches.filter(m => (m.phase || 1) === phase);
    const left = stage.filter(m => !played(m)).length, minSize = Math.min(...t.pools.map(p => p.teams.length));
    upDown = Math.min(upDown, Math.max(0, Math.floor(minSize / 2)));
    const opt = [];
    if (t.plan !== 'championnat') {
      if (!dyn) {
        if (t.pools.length > 1 && minSize >= 2) opt.push(['updown', '⬆⬇ Montée-descente', `${upDown === 1 ? 'le 1ᵉʳ monte, le dernier descend' : upDown ? `les ${upDown} premiers montent, les ${upDown} derniers descendent` : 'on rejoue les mêmes poules'}`, stepper('upDown', upDown, 0, Math.max(0, Math.floor(minSize / 2)))]);
        opt.push(['relaunch', '🔁 Relancer une ronde', t.pools.length > 1 ? 'les mêmes poules, un nouveau tour' : 'les mêmes groupes, de nouveaux matchs (le classement continue)']);
        if (t.pools.length > 1) opt.push(['placement', '🥇 Matchs de classement', 'les premiers ensemble, puis les deuxièmes…']);
      } else if (!t.cls && t.plan !== 'atp') opt.push(['more', '➕ Une rotation de plus', 'même format, d’après les derniers résultats']);
      opt.push(['level', '🎯 Nouveaux groupes de niveau', `d’après le classement du moment, ${plural(Math.min(state.settings.poolSize, t.pools.flatMap(p => p.teams).length), solo() ? 'joueur' : 'équipe')} par groupe`]);
      if (!t.cls) opt.push(['final', '🌍 Phase finale', 'un match pour chaque place, du premier au dernier']);
    }
    opt.push(['stop', '🏁 Arrêter et archiver', 'le classement du jour part dans les fiches et le suivi']);
    const list = `<div class="next-list">`;
    if (left) return `<details class="card next-card is-waiting" ${nextOpen ? 'open' : ''}><summary><h2>Et ensuite ?</h2><small>à la fin de la ${dyn ? 'rotation' : 'ronde'} · ${plural(left, 'match')} sans score</small></summary>
      <p class="warn">Il reste ${plural(left, 'match')} sans score dans cette ${dyn ? 'rotation' : 'ronde'}.</p>
      ${list}${opt.map(([k, title, hint, extra]) => `<div class="next-opt"><div><b>${title}</b><small>${hint}</small>${extra || ''}</div><button type="button" class="${k === 'stop' ? 'ghost' : 'primary'}" data-next="${k}">${k === 'stop' ? 'Arrêter' : 'Lancer'}</button></div>`).join('')}</div></details>`;
    return `<section class="card next-card"><h2>✓ Ronde terminée · et maintenant ?</h2>
      <div class="next-list">${opt.map(([k, title, hint, extra]) => `<div class="next-opt"><div><b>${title}</b><small>${hint}</small>${extra || ''}</div><button type="button" class="${k === 'stop' ? 'ghost' : 'primary'}" data-next="${k}">${k === 'stop' ? 'Arrêter' : 'Lancer'}</button></div>`).join('')}</div>
      ${state.settings.poolSize ? '' : ''}</section>`;
  }
  function undoBar() {
    const u = state.undo;
    return u ? `<div class="undo-bar"><span>Dernière suite : <b>${esc(u.label)}</b></span><button type="button" class="ghost" data-undo>↶ Annuler</button></div>` : '';
  }
  function undoLast() {
    const u = state.undo;
    if (!u) return;
    const after = JSON.parse(u.t), now = state.tournament, since = now ? now.matches.filter(m => played(m) && !after.matches.some(x => x.id === m.id && JSON.stringify(x.sets) === JSON.stringify(m.sets))).length : 0;
    if (!confirm(`Annuler « ${u.label} » et revenir au tournoi d’avant ?${since ? `\n${plural(since, 'score')} noté${since > 1 ? 's' : ''} depuis ${since > 1 ? 'seront retirés' : 'sera retiré'}.` : ''}`)) return;
    state.tournament = after; state.teams = JSON.parse(u.teams); delete state.undo;
    timer.slot = firstOpenSlot(); save(); render(); toast('Retour au tournoi d’avant');
  }
  function wireNext(root) {
    const t = state.tournament;
    root.querySelectorAll('[data-undo]').forEach(b => b.onclick = undoLast);
    root.querySelectorAll('details.next-card').forEach(d => d.ontoggle = () => { nextOpen = d.open; });
    root.querySelectorAll('[data-next]').forEach(b => b.onclick = () => {
      const k = b.dataset.next, dyn = DYNAMIC.includes(t.plan) || !!t.cls;
      if (k === 'new') return go('equipes');
      if (k === 'reopen') { t.closed = false; save(); return render(); }
      const stage = dyn ? t.matches.filter(m => m.round === t.round) : t.matches.filter(m => (m.phase || 1) === (t.phase || 1));
      const left = stage.filter(m => !played(m)).length;
      if (left && !confirm(`${plural(left, 'match')} sans score. Continuer quand même ? Ils resteront sans score.`)) return;
      const titles = {updown: 'Montée-descente', relaunch: 'Nouvelle ronde', placement: 'Matchs de classement', level: 'Groupes de niveau', final: 'Phase finale', more: 'Rotation de plus', stop: 'Arrêter et archiver'};
      // Photo du tournoi avant la suite : un appui sur « Annuler » revient exactement ici.
      state.undo = {label: titles[k], at: Date.now(), t: JSON.stringify(t), teams: JSON.stringify(state.teams)};
      if (k === 'stop') { t.closed = true; save(); render(); return toast('Tournoi archivé'); }
      ({updown: () => nextPhase(upDown), relaunch, placement: startPlacement, level: regroupLevel, final: startFinal, more: () => { t.rounds++; nextRound(); }})[k]();
      save(); go('matchs'); toast({updown: 'Nouveau tour lancé', relaunch: 'Nouvelle ronde lancée', placement: 'Matchs de classement prêts', level: 'Nouveaux groupes de niveau', final: 'Phase finale prête', more: 'Rotation suivante prête'}[k]);
    });
  }
  // Modifier les poules tant qu'aucun match du tour n'est joué : une équipe change de poule, le planning se refait.
  function regeneratePhase() {
    const t = state.tournament, phase = t.phase || 1, keep = t.matches.filter(m => (m.phase || 1) !== phase);
    const start = keep.reduce((a, m) => Math.max(a, m.slot), 0), seen = {};
    keep.forEach(m => Object.entries(m.roles).forEach(([kind, id]) => { if (!id) return; const k = kind.startsWith('coach') ? 'coach' : kind; (seen[id] = seen[id] || {})[k] = (seen[id][k] || 0) + 1; }));
    const slots = poolSlots(t.pools.filter(p => p.teams.length > 1));
    t.matches = [...keep, ...makeMatches(slots, t.pools, start, phase, seen, keep.length)];
    t.slots = start + slots.length; timer.slot = start + 1;
  }
  function renderStandings() {
    const tour = state.tournament, P = POINTS[state.settings.sport], phase = tour.phase || 1, last = tour.phases?.at(-1)?.ranks || {};
    const current = m => (m.phase || 1) === phase, allDone = tour.matches.filter(current).every(played), minSize = Math.min(...tour.pools.map(p => p.teams.length));
    upDown = Math.min(upDown, Math.floor(minSize / 2));
    const arrow = id => last[id]?.move === 'up' ? '<span class="move up" title="Monté">⬆</span>' : last[id]?.move === 'down' ? '<span class="move down" title="Descendu">⬇</span>' : '';
    const plan = tour.plan || 'poules', all = overall();
    const general = tour.pools.length > 1 || tour.cls ? `<section class="card general">
        <h2>${tour.cls ? '🌍 Phase finale · classement' : plan === 'classant' && phase > 1 ? '🥇 Classement final' : 'Classement général'}</h2>
        <div class="table-wrap"><table class="standings"><thead><tr><th>#</th><th>${solo() ? 'Joueur' : 'Équipe'}</th><th>Position</th><th>J</th><th>V</th>${racket() ? '' : '<th>N</th>'}<th>D</th><th>Diff.</th></tr></thead>
        <tbody>${all.map(r => { const x = statsAll(r.id); return `<tr><td><b>${r.rank}</b></td><td>${pill(r.id)}</td><td class="info">${esc(r.info || '')}</td><td>${x.j}</td><td>${x.v}</td>${racket() ? '' : `<td>${x.n}</td>`}<td>${x.d}</td><td>${x.pf - x.pc > 0 ? '+' : ''}${x.pf - x.pc}</td></tr>`; }).join('')}</tbody></table></div>
      </section>` : '';
    const champHead = plan === 'championnat' ? `<p class="phase-title">📅 Championnat · ${(() => { const days = [...new Set(tour.matches.map(m => m.stage))]; return days.length ? days[0] + (days.length > 1 ? ' à ' + days.at(-1).replace('Journée ', '') : '') : ''; })()} aujourd’hui · classement cumulé du cycle</p>` : '';
    const editable = POOLED.includes(plan) && tour.pools.length > 1 && !tour.cls && !tour.matches.some(m => (m.phase || 1) === phase && played(m));
    const editBar = editable ? `<div class="actions"><button type="button" class="${poolEdit ? 'primary' : 'ghost'}" id="poolEdit">${poolEdit ? '✓ Terminer la modification des poules' : '✎ Modifier les poules'}</button></div>${poolEdit ? '<p class="hint center">Touche une équipe, puis « Mettre ici » sur sa nouvelle poule. Les matchs se refont tout seuls.</p>' : ''}` : '';
    if (!editable) poolEdit = false;
    main.innerHTML = champHead + editBar + (tour.cls ? general : '') + undoBar() + nextCard() + (phase > 1 && plan === 'poules' ? `<p class="phase-title">Tour ${phase}</p>` : '') + tour.pools.map(pool => {
      const rows = standings(pool), done = tour.matches.filter(m => current(m) && m.pool === pool.id && played(m)).length, total = tour.matches.filter(m => current(m) && m.pool === pool.id).length;
      return `<section class="card ${poolEdit ? 'is-editing' : ''}" data-pool="${esc(pool.id)}">
        <div class="row-head"><h2>${tour.pools.length > 1 ? pool.id : 'Classement'}${phase > 1 ? ` <small>tour ${phase}</small>` : ''}</h2>${poolEdit ? (poolPick && !pool.teams.includes(poolPick) ? '<button type="button" class="primary" data-drop>Mettre ici</button>' : '') : `<small>${done} / ${total} matchs joués</small>`}</div>
        ${poolEdit ? `<div class="pool-edit">${pool.teams.map(id => `<button type="button" data-pick="${id}" aria-pressed="${poolPick === id}">${pill(id)}</button>`).join('')}</div>` : ''}
        ${DYNAMIC.includes(tour.plan) ? `<p class="explain small">${FORMATS[tour.plan][0]} · ${FORMATS[tour.plan][1]}</p>` : ''}
        <div class="table-wrap"><table class="standings"><thead><tr><th>#</th><th>${solo() ? 'Joueur' : 'Équipe'}</th>${DYNAMIC.includes(tour.plan) ? '<th>Position</th>' : ''}<th>J</th><th>V</th>${racket() ? '' : '<th>N</th>'}<th>D</th>${racket() ? '<th>Sets</th>' : ''}<th>Pour</th><th>Contre</th><th>Diff.</th><th>Pts</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td><b>${r.rank}</b></td><td>${pill(r.id)} ${arrow(r.id)}</td>${DYNAMIC.includes(tour.plan) ? `<td class="info">${esc(r.info || '')}</td>` : ''}<td>${r.j}</td><td>${r.v}</td>${racket() ? '' : `<td>${r.n}</td>`}<td>${r.d}</td>${racket() ? `<td>${r.sg}-${r.sp}</td>` : ''}<td>${r.pf}</td><td>${r.pc}</td><td>${r.pf - r.pc > 0 ? '+' : ''}${r.pf - r.pc}</td><td><b>${r.pts}</b></td></tr>`).join('')}</tbody></table></div>
      </section>`;
    }).join('') + (tour.cls ? '' : general) + `<p class="hint center">Barème : victoire ${P.V} pts${racket() ? '' : ` · nul ${P.N} pts`} · défaite ${P.D} pt. Départage : ${racket() ? 'sets, puis points' : 'différence de points, puis points marqués'}.</p>`
;
    wire(main, (name, value) => { upDown = +value; render(); });
    $('#poolEdit')?.addEventListener('click', () => { poolEdit = !poolEdit; poolPick = null; render(); });
    main.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { poolPick = poolPick === b.dataset.pick ? null : b.dataset.pick; render(); });
    main.querySelectorAll('[data-drop]').forEach(b => b.onclick = () => {
      const to = tour.pools.find(p => p.id === b.closest('[data-pool]').dataset.pool), from = tour.pools.find(p => p.teams.includes(poolPick));
      if (!to || !from || from.teams.length <= 2) { toast('Une poule doit garder au moins 2 équipes.'); return; }
      from.teams = from.teams.filter(id => id !== poolPick); to.teams.push(poolPick); poolPick = null;
      regeneratePhase(); save(); render(); toast('Poules modifiées · matchs refaits');
    });
    wireNext(main);
  }

  // ----- 5. Fiches élèves -----
  function renderSheets() {
    const list = players().slice().sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    main.innerHTML = `<section class="card">
      <div class="row-head"><h2>Fiches élèves</h2>${embedded ? `<small class="sent">${sentAt ? '✓ Envoyées au carnet à ' + sentAt : 'Envoi automatique au carnet'}</small>` : ''}</div>
      <p class="hint">${coopOn() ? 'Chaque défi réussi compte pour les deux partenaires : niveau, partenaires différents et score vont dans la fiche de chaque élève.' : `Le résultat de l’équipe devient le résultat de chaque élève, avec ses rôles${state.settings.scoring === 'eleves' ? ' et ses points marqués' : ''}.`}</p>
      ${obsKinds().length && state.tournament && !coopOn() ? obsRecap(list) : ''}
      <div class="people">${list.map(p => { const f = coopOn() ? null : sheet(p.id), r = f?.row, cs = coopOn() ? coopStats()[p.id] : null; if (cs) return `<button type="button" class="person" data-id="${p.id}" style="--bg:${LVL_COLORS[cs.best]}">${face(p.id, 'big')}<b>${esc(p.name)}</b><small>${cs.d ? `${plural(cs.d, 'défi')} · N${cs.best} · ${plural(cs.np, 'partenaire')}` : 'Pas encore de défi'}</small></button>`; return `<button type="button" class="person" data-id="${p.id}" style="--bg:${f?.t.bg || '#ccc'}">
        ${face(p.id, 'big')}<b>${esc(p.name)}</b><small>${r && r.j ? `${r.v} V · ${racket() ? '' : r.n + ' N · '}${r.d} D` : 'Pas encore joué'}</small></button>`; }).join('')}</div>
    </section>`;
    main.querySelectorAll('.person, .obs-recap tr[data-id]').forEach(b => b.onclick = () => personDialog(b.dataset.id));
    $('#scanObs')?.addEventListener('click', scanDialog);
  }
  // ---------- Fiches d'observation (arbitre, coach, auto-analyse) ----------
  const obsTpl = kind => ObsForm.template(state.settings.sport, kind, state.settings.obsTpl?.[kind]);
  const obsKinds = () => ['arbitre', 'coach', 'auto'].filter(k => state.settings.obs?.[k]);
  // Fiches possibles pour un match : arbitre et coach si ces rôles sont tenus, auto-analyse pour chaque côté.
  function obsFor(m) {
    const o = state.settings.obs || {}, list = [];
    if (o.arbitre && m.roles.arbitre) list.push({kind: 'arbitre', side: '', who: m.roles.arbitre});
    if (o.coach && m.roles.coachA) list.push({kind: 'coach', side: 'a', who: m.roles.coachA, about: m.a});
    if (o.coach && m.roles.coachB) list.push({kind: 'coach', side: 'b', who: m.roles.coachB, about: m.b});
    if (o.auto) list.push({kind: 'auto', side: 'a', who: m.a}, {kind: 'auto', side: 'b', who: m.b});
    return list;
  }
  const obsGot = (m, f) => (state.tournament.obs || []).filter(o => o.m === m.id && o.kind === f.kind && o.side === f.side);
  const obsDone = m => obsFor(m).filter(f => obsGot(m, f).length).length;
  function obsPayload(m, f) {
    const ids = team(f.who)?.ids || [], side = t => t ? {n: t.name, c: t.bg, f: t.fg} : null;
    m.obsWho = {...m.obsWho, [f.kind + f.side]: [...ids]};
    return {v: 1, o: 1, k: state.tournament.id, m: m.id, kind: f.kind, side: f.side, sp: racket() ? 'r' : 'c',
      ctx: {tr: m.court, ro: m.slot, a: side(team(m.a)), b: side(team(m.b))}, who: ids.map(nameOf), about: f.about ? side(team(f.about)) : null,
      ...(state.settings.obsTpl?.[f.kind] ? {tpl: state.settings.obsTpl[f.kind]} : {})};
  }
  function obsDialog(matchId) {
    const m = state.tournament.matches.find(x => x.id === matchId), forms = obsFor(m);
    const label = f => f.kind === 'arbitre' ? '🟨 Fiche arbitre · ' + esc(team(f.who)?.name) : f.kind === 'coach' ? '🗣️ Fiche coach · ' + esc(team(f.who)?.name) + ' observe ' + esc(team(f.about)?.name) : '🪞 Auto-analyse · ' + esc(team(f.who)?.name);
    openDialog(`<h2>Fiches d’observation · Terrain ${m.court}, rotation ${m.slot}</h2>
      <p class="hint">« Remplir ici » : l’élève remplit sur ton iPad. « QR » : il scanne avec son appareil, puis te montre le code du résultat que tu scannes avec « 📷 Scanner ».</p>
      <div class="obs-list">${forms.map((f, i) => { const got = obsGot(m, f); return `<div class="obs-row ${got.length ? 'is-done' : ''}"><span>${label(f)}${got.length ? `<small>✓ ${got.length} fiche${got.length > 1 ? 's' : ''} reçue${got.length > 1 ? 's' : ''}</small>` : ''}</span><button type="button" class="primary" data-fill="${i}">Remplir ici</button><button type="button" class="ghost" data-oqr="${i}">QR</button></div>`; }).join('')}</div>
      ${(state.settings.obs?.arbitre && !m.roles.arbitre) || (state.settings.obs?.coach && !m.roles.coachA) ? '<p class="hint">Pour les fiches arbitre et coach, active ces rôles dans les réglages et garde une équipe au repos.</p>' : ''}
      <div class="actions tight"><button type="button" class="ghost" id="obsScan">📷 Scanner une fiche</button><button type="button" class="primary" data-close>Fermer</button></div>`, d => {
      d.querySelectorAll('[data-fill]').forEach(b => b.onclick = () => {
        const f = forms[+b.dataset.fill], p = obsPayload(m, f);
        p.tpl = ObsForm.template(p.sp, p.kind, p.tpl);
        openDialog('<div id="obsHere" class="obs-form"></div><div class="actions tight"><button type="button" class="ghost" id="obsBack">← Retour</button></div>', dd => {
          ObsForm.render($('#obsHere', dd), p, res => { const r = importObs({k: p.k, m: p.m, kind: p.kind, side: p.side, e: res.e}); toast(typeof r === 'string' ? r : '✓ ' + r.obs); obsDialog(matchId); render(); });
          $('#obsBack', dd).onclick = () => obsDialog(matchId);
        });
      });
      d.querySelectorAll('[data-oqr]').forEach(b => b.onclick = () => {
        const f = forms[+b.dataset.oqr], url = new URL('observe.html', location.href).href.split('#')[0] + '#' + b64(JSON.stringify(obsPayload(m, f)));
        save();
        openDialog(`<h2>${label(f)}</h2><p class="hint">L’élève scanne ce code avec l’appareil photo de son iPad ou de son téléphone.</p><div class="qr">${qrSvg(url)}</div>
          <div class="actions tight"><button type="button" class="ghost" id="obsOpen">Ouvrir sur cet appareil</button><button type="button" class="ghost" id="obsBack2">← Retour</button></div>`, dd => {
          $('#obsOpen', dd).onclick = () => window.open(url, '_blank', 'noopener');
          $('#obsBack2', dd).onclick = () => obsDialog(matchId);
        });
      });
      $('#obsScan', d).onclick = scanDialog;
    });
  }
  // Range une fiche reçue (scan ou saisie sur l'iPad). Une nouvelle fiche remplace l'ancienne pour les mêmes élèves.
  function importObs(r) {
    const t = state.tournament;
    if (!t || r.k !== t.id) return 'Cette fiche vient d’un autre tournoi.';
    const m = t.matches.find(x => x.id === r.m), f = m && obsFor(m).find(x => x.kind === r.kind && x.side === (r.side || ''));
    if (!m || !f) return 'Fiche introuvable pour ce match.';
    const who = m.obsWho?.[r.kind + (r.side || '')] || team(f.who)?.ids || [];
    t.obs = t.obs || [];
    let n = 0;
    for (const e of (r.e || []).slice(0, 12)) {
      const ids = [...new Set((e.w || []).map(i => who[+i]).filter(Boolean))];
      if (!ids.length) continue;
      const clean = {c: (e.c || []).slice(0, 12).map(x => Math.max(0, Math.min(99, +x || 0))), r: (e.r || []).slice(0, 12).map(x => [-1, 0, 1, 2].includes(+x) ? +x : -1),
        s: Math.max(0, Math.min(5, +e.s || 0)), ch: (e.ch || []).slice(0, 2).map(x => +x).filter(x => x >= 0), t: String(e.t || '').slice(0, 120), dt: Math.max(0, Math.min(3600, Math.round(+e.dt || 0)))};
      t.obs = t.obs.filter(o => !(o.m === m.id && o.kind === r.kind && o.side === (r.side || '') && (r.kind !== 'auto' || o.ids.some(id => ids.includes(id)))));
      t.obs.push({m: m.id, kind: r.kind, side: r.side || '', ids, team: f.who, about: f.about || null, d: clean, at: new Date().toISOString().slice(0, 16)});
      n++;
    }
    if (!n) return 'Aucun élève choisi sur la fiche.';
    save();
    const fast = t.obs.filter(o => o.m === m.id && o.kind === r.kind && o.side === (r.side || '') && rushed(o)).length;
    const part = Array.isArray(r.pt) ? ` · code ${+r.pt[0]}/${+r.pt[1]}` : '';
    return {m, obs: `${obsTpl(r.kind).title} · ${n} fiche${n > 1 ? 's' : ''} reçue${n > 1 ? 's' : ''}${part}${fast ? ` · ⚡ ${fast > 1 ? fast + ' remplies' : 'remplie'} très vite, à revoir avec l’élève` : ''}`};
  }
  // Fiche bâclée ? Remplie en quelques secondes, ou tout à la même réponse sans rien compter.
  function rushed(o) {
    const d = o.d || {}, r = (d.r || []).filter(x => x >= 0), same = r.length >= 3 && r.every(x => x === r[0]);
    if (d.dt && d.dt < (o.kind === 'auto' ? 20 : 12)) return true;
    return o.kind !== 'auto' && same && !(d.c || []).some(Boolean) && !d.t;
  }
  function obsRecap(list) {
    const kinds = obsKinds(), got = (id, k) => (state.tournament.obs || []).filter(o => o.kind === k && o.ids.includes(id)).length;
    const fastOf = (id, k) => (state.tournament.obs || []).some(o => o.kind === k && o.ids.includes(id) && rushed(o));
    const total = (state.tournament.obs || []).length;
    return `<section class="obs-recap"><div class="row-head"><h3>Fiches d’observation reçues · ${total}</h3><button type="button" class="ghost" id="scanObs">📷 Scanner une fiche</button></div>
      <div class="table-wrap"><table class="standings compact"><thead><tr><th>Élève</th>${kinds.map(k => `<th>${obsTpl(k).title.replace('Fiche ', '')}</th>`).join('')}</tr></thead>
      <tbody>${list.map(p => `<tr data-id="${p.id}" class="clickable"><td>${esc(p.name)}</td>${kinds.map(k => `<td>${got(p.id, k) ? '✓' + (got(p.id, k) > 1 ? ' ×' + got(p.id, k) : '') + (fastOf(p.id, k) ? ' <span class="rush" title="Remplie très vite">⚡</span>' : '') : '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${(state.tournament.obs || []).some(rushed) ? '<p class="hint">⚡ fiche remplie en quelques secondes ou toujours la même réponse : à revoir avec l’élève.</p>' : ''}</section>`;
  }
  function obsCustomDialog() {
    const s = state.settings, kinds = [['arbitre', 'Fiche arbitre'], ['coach', 'Fiche coach'], ['auto', 'Auto-analyse']];
    let k = 'arbitre';
    const draw = () => { const t = obsTpl(k); openDialog(`<h2>Personnaliser les fiches · ${racket() ? 'raquette' : 'sports co'}</h2>
      ${seg('kind', k, kinds.map(([v, l]) => [v, l]))}
      <label class="field">Ce que l’élève compte <small>(une ligne par élément, 6 au plus)</small><textarea id="tc" rows="4">${esc((t.counters || []).join('\n'))}</textarea></label>
      <label class="field">Les critères à juger <small>(une ligne par critère, 6 au plus)</small><textarea id="tr" rows="4">${esc((t.criteria || []).join('\n'))}</textarea></label>
      <label class="field">Liste de choix <small>(une ligne par choix, facultatif)</small><textarea id="tch" rows="3">${esc((t.choices || []).join('\n'))}</textarea></label>
      <label class="field">Titre de la liste de choix<input id="tcl" value="${esc(t.choiceLabel || '')}"></label>
      <label class="field">Question libre <small>(vide pour l’enlever)</small><input id="tt" value="${esc(t.text || '')}"></label>
      <label class="field">Note sur 5 <small>(vide pour l’enlever)</small><input id="ts" value="${esc(t.rating || '')}"></label>
      <div class="actions tight"><button type="button" class="ghost" id="reset">Revenir au modèle</button><button type="button" class="ghost" data-close>Fermer</button><button type="button" class="primary" id="keep">Enregistrer</button></div>`, d => {
      d.querySelectorAll('.seg button').forEach(b => b.onclick = () => { k = b.dataset.value; draw(); });
      const lines = id => $(id, d).value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 6).map(x => x.slice(0, 60));
      $('#keep', d).onclick = () => { s.obsTpl = {...s.obsTpl, [k]: {counters: lines('#tc'), criteria: lines('#tr'), choices: lines('#tch'), choiceLabel: $('#tcl', d).value.trim().slice(0, 40), text: $('#tt', d).value.trim().slice(0, 60), rating: $('#ts', d).value.trim().slice(0, 40)}}; save(); toast('Fiche enregistrée'); draw(); };
      $('#reset', d).onclick = () => { const x = {...s.obsTpl}; delete x[k]; s.obsTpl = x; save(); draw(); };
    }); };
    draw();
  }
  function personDialog(id) {
    const f = coopOn() ? null : sheet(id), r = f?.row, past = state.history.filter(h => !h.coop && h.id !== state.tournament?.id && h.teams.some(t => t.ids.includes(id)));
    const totals = playerTotals(id);
    openDialog(`<h2 class="with-face">${face(id, 'huge')}${esc(nameOf(id))}</h2>
      ${f ? `<p class="versus">${pill(f.t.id)} ${f.pool ? `${r?.j ? `<span class="pool">${nth(r.rank)} sur ${f.size}</span>` : ''}` : ''}</p>
      <div class="figures">
        <div><b>${r?.v || 0}</b><small>victoires</small></div>${racket() ? '' : `<div><b>${r?.n || 0}</b><small>nuls</small></div>`}<div><b>${r?.d || 0}</b><small>défaites</small></div>
        ${racket() ? `<div><b>${r?.sg || 0}-${r?.sp || 0}</b><small>sets</small></div>` : ''}<div><b>${r?.pf || 0}-${r?.pc || 0}</b><small>points</small></div>
        ${racket() && r?.pf + r?.pc ? `<div><b>${Math.round(100 * r.pf / (r.pf + r.pc))} %</b><small>points gagnés</small></div>` : ''}${f.scored ? `<div><b>${f.scored}</b><small>pts perso</small></div>` : ''}
      </div>
      <h3>Matchs du jour</h3>
      ${f.games.length ? `<ul class="games">${f.games.map(g => `<li class="is-${g.o.res}"><span class="res">${{V: 'Gagné', N: 'Nul', D: 'Perdu'}[g.o.res]}</span><span>Rot. ${g.m.slot} · T${g.m.court} · contre <b>${esc(g.other.name)}</b></span><b>${esc(g.score)}</b>${g.relay?.length ? `<small>Mes relais : ${g.relay.map(x => `${x.label} ${x.pf}–${x.pc} (${x.pf - x.pc > 0 ? '+' : ''}${x.pf - x.pc})`).join(' · ')}</small>` : ''}${g.mine ? `<small>${g.mine} pt${g.mine > 1 ? 's' : ''} perso</small>` : ''}</li>`).join('')}</ul>` : coopOn() ? '' : '<p class="hint">Aucun match joué pour l’instant.</p>'}
      ${f.obs?.length ? `<h3>Fiches d’observation</h3>${f.obs.map(o => `<details class="obs-entry"><summary><b>${esc(obsTpl(o.kind).title)}</b> · rot. ${o.m?.slot || '?'}${o.about ? ' · observe ' + esc(team(o.about)?.name || '') : ''}<br><small>${esc(ObsForm.summary(obsTpl(o.kind), o.d))}</small></summary><table class="obs-table">${ObsForm.details(obsTpl(o.kind), o.d).map(([l, v]) => `<tr><td>${esc(l)}</td><td>${esc(v)}</td></tr>`).join('')}</table></details>`).join('')}` : ''}
      ${f.phases.length ? `<h3>Tours précédents</h3><ul class="games">${f.phases.map(ph => `<li><span>Tour ${ph.n} · ${ph.pool}</span><b>${nth(ph.rank)} sur ${ph.size}</b>${ph.move ? `<small>${ph.move === 'up' ? '⬆ monte' : '⬇ descend'}</small>` : ''}</li>`).join('')}</ul>` : ''}
      ${Object.values(f.roles).some(x => x.length) ? `<h3>Rôles</h3><p>${[['arbitre', '🟨 Arbitre'], ['marqueur', '📋 Marqueur'], ['coach', '🗣️ Coach']].filter(([k]) => f.roles[k].length).map(([k, l]) => `${l} : rotation ${f.roles[k].join(', ')}`).join('<br>')}</p>` : ''}` : coopOn() ? '' : '<p class="hint">Pas dans une équipe aujourd’hui.</p>'}
      ${past.length ? `<h3>Séances précédentes</h3><ul class="games">${past.slice(-8).reverse().map(h => { const t = playerInEntry(h, id); return `<li><span>${dateFr(h.date)}${h.activity ? ' · ' + esc(h.activity) : ''}</span><b>${t.v} V · ${t.n ? t.n + ' N · ' : ''}${t.d} D</b>${h.ranks[id] ? `<small>${nth(+h.ranks[id].split('/')[0])} sur ${h.ranks[id].split('/')[1]}</small>` : ''}</li>`; }).join('')}</ul>
        <p class="hint">Sur ${plural(totals.sessions, 'séance')} : ${totals.v} V · ${totals.n} N · ${totals.d} D${totals.j ? ` · ${Math.round(100 * totals.v / totals.j)} % de victoires` : ''}</p>` : ''}
      ${coopLines(id)}
      ${roleLines(id)}
      <div class="actions tight"><button type="button" class="primary" data-close>Fermer</button></div>`);
  }
  // Fiche de l'élève : ses rôles sur tout le cycle, fiche par fiche.
  function roleLines(id) {
    const {per} = roleBilan(), me = per[id];
    if (!me) return '';
    const kinds = ['arbitre', 'coach', 'auto'].filter(k => me[k]?.count || me[k]?.held);
    const ob = me.observed, obs = ob ? [...ratio(ob.labels, ob.sums), ...ob.labels.filter(l => !/tenté|réussi/i.test(l) && ob.sums[l]).map(l => `${l} ${ob.sums[l]}`)] : [];
    if (!kinds.length && !obs.length) return '';
    return `<h3>🎯 Rôles sur le cycle</h3>${kinds.map(k => { const x = me[k];
      return `<details class="obs-entry"><summary><b>${ROLE_NAMES[k]}</b>${x.held ? ` · tenu ×${x.held}` : ''} · ${plural(x.count, 'fiche')}${x.avg !== null ? ` · niveau ${x.avg} %` : ''}${x.progress ? ` · ${x.progress > 0 ? '↗ +' : '↘ '}${x.progress}` : ''}${x.fast ? ` · <span class="rush">⚡${x.fast}</span>` : ''}</summary>
        <ul class="games">${x.fiches.map(y => `<li><span>${dateFr(y.date)}</span><b>${y.pct === null ? '' : `${y.ok}/${y.n} 😃 · ${y.pct} %`}${y.fast ? ' ⚡' : ''}</b><small>${esc([y.co.map((l, i) => +y.c[i] ? `${l} ${y.c[i]}` : '').filter(Boolean).join(', '), y.ch.join(', '), y.t ? '« ' + y.t + ' »' : ''].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul></details>`; }).join('')}
      ${obs.length ? `<p class="hint"><b>Observé par ses coachs :</b> ${esc(obs.join(' · '))}</p>` : ''}`;
  }
  function playerInEntry(h, id) {
    const t = {j: 0, v: 0, n: 0, d: 0, pf: 0, pc: 0};
    h.matches.forEach(m => { const side = m.a.includes(id) ? 0 : m.b.includes(id) ? 1 : -1; if (side < 0) return; const o = outcome(m.s, side, h.sport === 'raquette'); t.j++; t[o.res.toLowerCase()]++; t.pf += o.pf; t.pc += o.pc; });
    return t;
  }
  function playerTotals(id) {
    const t = {sessions: 0, j: 0, v: 0, n: 0, d: 0, pf: 0, pc: 0, roles: 0};
    state.history.forEach(h => { const x = playerInEntry(h, id); if (!x.j && !h.roles[id]) return; t.sessions++; ['j', 'v', 'n', 'd', 'pf', 'pc'].forEach(k => { t[k] += x[k]; }); t.roles += Object.values(h.roles[id] || {}).reduce((a, b) => a + b, 0); });
    return t;
  }

  // ================= Défis à deux (raquette, coopératif) — routine d'échauffement =================
  // Deux élèves relèvent ensemble un défi de niveau 1, 2 ou 3 ; la réussite compte pour les deux.
  // Après une réussite (ou 3 échecs), chacun change de partenaire. Les défis viennent d'une banque par activité
  // (1 à 3 thèmes par séance) : la même routine à chaque début de séance, et le suivi montre ce que chaque élève a réussi.
  const L = (n, c, p) => ({n, c, p});
  const COOP_ACTS = {badminton: '🏸 Badminton', tennisdetable: '🏓 Tennis de table', pickleball: '🥒 Pickleball', autre: '✏️ Autre'};
  const COOP_BANK = {
    badminton: [
      ['bad.degage', 'Dégagé', [L('10 dégagés', '10 dégagés d’affilée, volant au-delà de la ligne de service', 1), L('Fond de court', '15 dégagés d’affilée qui tombent dans le dernier tiers du terrain', 2), L('Dégagé + replacement', '10 dégagés en revenant au centre après chaque frappe', 3)]],
      ['bad.amorti', 'Amorti et filet', [L('Jeu au filet', '10 échanges au filet sans faute, volant sous la bande', 1), L('Long et court', '10 échanges en alternant dégagé et amorti', 2), L('Amorti précis', '10 amortis qui tombent avant la ligne de service', 3)]],
      ['bad.service', 'Service', [L('Service court', '10 services courts réussis d’affilée dans la bonne zone', 1), L('Service long', '8 services longs sur 10 dans le dernier tiers', 2), L('Court ou long', '10 services sans faute en alternant court et long', 3)]],
      ['bad.attaque', 'Attaque-défense', [L('Attaque à mi-hauteur', '10 échanges : l’un attaque à mi-hauteur, l’autre défend', 1), L('Smash défendu', '10 smashs défendus d’affilée', 2), L('Smash, défense, relance', '10 enchaînements smash – défense – relance haute', 3)]],
      ['bad.deplacement', 'Déplacement', [L('Droite-gauche', '10 échanges en faisant bouger le partenaire de droite à gauche', 1), L('Avant-arrière', '10 échanges en alternant volant au filet et volant au fond', 2), L('Les 4 coins', '10 échanges aux 4 coins, retour au centre à chaque fois', 3)]],
    ],
    tennisdetable: [
      ['tt.cd', 'Coup droit', [L('10 coups droits', '10 échanges en coup droit, en diagonale', 1), L('20 coups droits', '20 échanges en coup droit, en diagonale', 2), L('Coup droit appuyé', '15 échanges en coup droit en accélérant la balle', 3)]],
      ['tt.revers', 'Revers', [L('10 revers', '10 échanges en revers, en diagonale', 1), L('20 revers', '20 échanges en revers, en diagonale', 2), L('Revers appuyé', '15 échanges en revers en accélérant la balle', 3)]],
      ['tt.alterne', 'Coup droit / revers', [L('Un joueur alterne', '10 échanges : l’un alterne coup droit et revers', 1), L('Les deux alternent', '10 échanges : les deux alternent coup droit et revers', 2), L('Diagonale et ligne', '15 échanges en alternant diagonale et ligne droite', 3)]],
      ['tt.service', 'Service-remise', [L('Service long', '10 services longs réussis, remis par le partenaire', 1), L('Service court', '8 services courts sur 10 (la balle rebondit 2 fois)', 2), L('Service avec effet', '10 services coupés ou liftés, remis par le partenaire', 3)]],
      ['tt.poussette', 'Poussette et top spin', [L('Poussette', '10 poussettes d’affilée', 1), L('Poussette – top', '10 échanges : poussette puis top spin', 2), L('Top sur bloc', '10 top spins en coup droit, le partenaire bloque', 3)]],
    ],
    pickleball: [
      ['pb.dink', 'Dinks', [L('10 dinks', '10 dinks d’affilée qui tombent dans la zone de non-volée', 1), L('Diagonale et ligne', '15 dinks en alternant diagonale et ligne droite', 2), L('Faire bouger', '10 dinks en faisant bouger le partenaire d’un bout à l’autre de la zone', 3)]],
      ['pb.fond', 'Fond de court', [L('Échanges de fond', '10 échanges de fond de court, balle au-delà de la zone de non-volée', 1), L('Coup droit / revers', '10 échanges en alternant coup droit et revers', 2), L('Balle profonde', '10 échanges, balle dans le dernier tiers du terrain', 3)]],
      ['pb.volee', 'Volée', [L('10 volées', '10 volées d’affilée, les pieds hors de la zone de non-volée', 1), L('Volée contre volée', '10 échanges volée contre volée', 2), L('Volées alternées', '10 volées en alternant coup droit et revers', 3)]],
      ['pb.drop', 'Troisième balle (drop)', [L('Drop', '10 drops depuis le fond qui tombent dans la zone de non-volée', 1), L('Drop précis', '8 drops sur 10 dans la zone de non-volée', 2), L('Drop et montée', '10 enchaînements drop puis montée à la ligne de non-volée', 3)]],
      ['pb.service', 'Service-retour', [L('Service', '10 services réussis en diagonale, frappe sous la taille', 1), L('Retour profond', '10 retours qui tombent dans le dernier tiers', 2), L('Service – retour – drop', '10 enchaînements service, retour, troisième balle', 3)]],
    ],
    autre: [['autre.defi', 'Défi', [L('Niveau 1', 'À définir', 1), L('Niveau 2', 'À définir', 2), L('Niveau 3', 'À définir', 3)]]],
  };
  const LVL_COLORS = ['#9aa5b1', '#2f8f5b', '#2563eb', '#c2410c'];
  const coopOn = () => state.chosen && racket() && state.settings.session === 'coop';
  const bankTheme = id => { for (const list of Object.values(COOP_BANK)) { const x = list.find(t => t[0] === id); if (x) return {id, name: x[1], levels: x[2].map(l => ({...l}))}; } return null; };
  function coopCfg() {
    const s = state.settings;
    if (!s.coop || !Array.isArray(s.coop.day)) s.coop = {act: 'badminton', day: ['bad.degage'], custom: {}, mine: [], score: 'somme', nBest: 5, rematch: 'non', minutes: 10, ...(s.coop && !Array.isArray(s.coop.levels) ? s.coop : {})};
    if (!COOP_ACTS[s.coop.act]) s.coop.act = 'badminton';
    s.coop.custom = s.coop.custom || {}; s.coop.mine = s.coop.mine || [];
    if (!s.coop.day.length) s.coop.day = [COOP_BANK[s.coop.act][0][0]];
    return s.coop;
  }
  // Un thème : la version proposée, ou ta version modifiée (« Mes défis »), gardée pour les cycles suivants.
  const themeOf = id => { const c = coopCfg(); return c.custom[id] ? {id, ...c.custom[id], levels: c.custom[id].levels.map(l => ({...l}))} : bankTheme(id); };
  const themesFor = act => [...COOP_BANK[act].map(t => t[0]), ...coopCfg().mine.filter(id => coopCfg().custom[id]?.act === act)];
  const coopToday = () => state.coop && state.coop.date === state.date ? state.coop : null;
  const pairKey = (a, b) => [a, b].sort().join('|');
  // Thèmes de la séance (copie gardée avec les défis, pour que le suivi reste juste si tu modifies la banque ensuite).
  const dayThemes = (c = coopToday()) => c?.th || {};
  const entryTheme = (e, c = coopToday()) => dayThemes(c)[e.th] || Object.values(dayThemes(c))[0] || {name: 'Défi', levels: []};
  function coopStats(c = coopToday()) {
    const st = {}, cfg = coopCfg(), blank = id => ({id, d: 0, partners: new Set(), lv: [0, 0, 0, 0], pts: [], best: 0, byTheme: {}});
    for (const p of players()) st[p.id] = blank(p.id);
    (c?.entries || []).forEach(e => [e.a, e.b].forEach((id, i) => {
      const x = st[id] || (st[id] = blank(id)), th = entryTheme(e, c);
      x.d++; x.partners.add(i ? e.a : e.b); x.lv[e.l]++; x.pts.push(e.l ? +th.levels[e.l - 1]?.p || 0 : 0); x.best = Math.max(x.best, e.l);
      x.byTheme[th.name] = Math.max(x.byTheme[th.name] || 0, e.l);
    }));
    Object.values(st).forEach(x => {
      const sorted = [...x.pts].sort((a, b) => b - a);
      x.score = cfg.score === 'meilleur' ? (sorted[0] || 0) : cfg.score === 'moyenne' ? (x.pts.length ? Math.round(10 * x.pts.reduce((a, b) => a + b, 0) / x.pts.length) / 10 : 0)
        : cfg.score === 'nmeilleurs' ? sorted.slice(0, cfg.nBest || 5).reduce((a, b) => a + b, 0) : x.pts.reduce((a, b) => a + b, 0);
      x.np = x.partners.size;
    });
    return st;
  }
  function coopRanking(st = coopStats()) {
    const list = Object.values(st).filter(x => person(x.id)).sort((a, b) => b.score - a.score || b.best - a.best || b.np - a.np || nameOf(a.id).localeCompare(nameOf(b.id), 'fr'));
    list.forEach((x, i) => { x.rank = i && list[i - 1].score === x.score && list[i - 1].best === x.best && list[i - 1].np === x.np ? list[i - 1].rank : i + 1; });
    return list;
  }
  // ---------- Réglages ----------
  function coopSettingsHTML() {
    const c = coopCfg(), list = themesFor(c.act);
    return `<section class="card coop-set">
        <h2>🤝 Défis à deux · routine d’échauffement</h2>
        <p class="explain">Deux élèves relèvent ensemble un défi. La réussite compte <b>pour les deux</b> : on gagne en aidant son partenaire. Après une réussite ou 3 échecs, on change de partenaire. Choisis 1 à 3 thèmes : c’est la routine du début de séance. Tu notes tout sur ton iPad (deux élèves, puis le niveau), et le suivi montre ce que chaque élève a réussi, thème par thème, sur le cycle.</p>
        <h3>Activité</h3>${seg('coop.act', c.act, Object.entries(COOP_ACTS))}
        <h3>Thèmes du jour <small>(1 à 3)</small></h3>
        <div class="chips coop-themes">${list.map(id => { const t = themeOf(id); return t ? `<button type="button" data-theme="${id}" aria-pressed="${c.day.includes(id)}">${esc(t.name)}${c.custom[id] && !id.startsWith('moi.') ? ' ✎' : ''}</button>` : ''; }).join('')}<button type="button" class="ghost" id="themeNew">＋ Créer un défi</button></div>
        ${c.day.map(id => themeOf(id)).filter(Boolean).map(t => `<details class="coop-theme" open><summary><b>${esc(t.name)}</b><small>${t.levels.map((l, i) => `N${i + 1} ${esc(l.n)}`).join(' · ')}</small></summary>
          ${t.id.startsWith('moi.') ? `<label class="field">Nom du défi<input data-tname="${t.id}" value="${esc(t.name)}" maxlength="30"></label>` : ''}
          <div class="coop-levels">${t.levels.map((lv, i) => `<div class="coop-level" style="--lv:${LVL_COLORS[i + 1]}">
            <b class="coop-badge">${i + 1}</b>
            <label>Nom<input data-th="${t.id}" data-lvl="${i}" data-f="n" value="${esc(lv.n)}" maxlength="30"></label>
            <label>Critère de réussite<input data-th="${t.id}" data-lvl="${i}" data-f="c" value="${esc(lv.c)}" maxlength="120"></label>
            <label>Points<input data-th="${t.id}" data-lvl="${i}" data-f="p" value="${+lv.p || 0}" inputmode="numeric" maxlength="2"></label></div>`).join('')}</div>
          <div class="actions tight">${c.custom[t.id] && !t.id.startsWith('moi.') ? `<button type="button" class="ghost" data-treset="${t.id}">↺ Reprendre la version proposée</button>` : ''}${t.id.startsWith('moi.') ? `<button type="button" class="ghost danger" data-tdel="${t.id}">Supprimer ce défi</button>` : ''}</div>
          <p class="hint">Tes modifications sont gardées dans « Mes défis » pour les prochaines séances.</p></details>`).join('')}
        <h3>Niveau de l’élève</h3>${stepper('coop.validate', c.validate || 2, 1, 5)}
        <p class="hint">Un niveau de défi est <b>acquis</b> quand l’élève l’a réussi ${c.validate || 2} fois sur le cycle (avec des partenaires différents ou non). Son niveau, de 1 à 4, vient de la moyenne des niveaux acquis sur les thèmes travaillés : 1 maîtrise insuffisante (aucun niveau acquis), 2 fragile (niveau 1), 3 satisfaisante (niveau 2), 4 très bonne (niveau 3).</p>
        <h3>Minuteur de l’échauffement</h3>${stepper('coop.minutes', c.minutes ?? 10, 0, 30)}<p class="hint">${c.minutes ? `${c.minutes} minutes, affichées en grand sur l’écran de saisie.` : 'Pas de minuteur.'}</p>
        <h3>Déjà ensemble</h3>${seg('coop.rematch', c.rematch, [['non', 'Jamais deux fois', 'le partenaire déjà rencontré est grisé'], ['niveau', 'Une fois de plus', 'pour viser un niveau plus haut'], ['libre', 'Libre']])}
        <h3>Score final</h3>${seg('coop.score', c.score, [['somme', 'Total', 'tous les défis'], ['meilleur', 'Meilleur défi'], ['moyenne', 'Moyenne'], ['nmeilleurs', 'Les meilleurs', `les ${c.nBest || 5} meilleurs défis`]])}
        ${c.score === 'nmeilleurs' ? `<div class="row-inline"><small>Nombre de défis comptés</small>${stepper('coop.nBest', c.nBest || 5, 1, 20)}</div>` : ''}
      </section>
      <div class="actions"><button type="button" class="primary big" id="coopGo" ${players().length < 2 ? 'disabled' : ''}>${coopToday()?.entries.length ? 'Reprendre les défis →' : 'Lancer les défis →'}</button></div>`;
  }
  function editTheme(id, fn) { const c = coopCfg(), t = themeOf(id); if (!t) return; fn(t); c.custom[id] = {name: t.name, act: c.custom[id]?.act || c.act, levels: t.levels}; save(); }
  function wireCoopSettings() {
    const c = coopCfg();
    main.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => {
      const id = b.dataset.theme;
      c.day = c.day.includes(id) ? c.day.filter(x => x !== id) : [...c.day, id].slice(-3);
      if (!c.day.length) c.day = [id];
      save(); render();
    });
    main.querySelectorAll('[data-th]').forEach(inp => inp.onchange = () => editTheme(inp.dataset.th, t => {
      const l = t.levels[+inp.dataset.lvl], f = inp.dataset.f;
      if (f === 'p') l.p = Math.max(0, Math.min(20, parseInt(inp.value, 10) || 0)); else l[f] = inp.value.trim().slice(0, f === 'n' ? 30 : 120) || (f === 'n' ? 'Niveau ' + (+inp.dataset.lvl + 1) : '');
    }));
    main.querySelectorAll('[data-tname]').forEach(inp => inp.onchange = () => { editTheme(inp.dataset.tname, t => { t.name = inp.value.trim().slice(0, 30) || 'Mon défi'; }); render(); });
    main.querySelectorAll('[data-treset]').forEach(b => b.onclick = () => { if (!confirm('Reprendre la version proposée de ce défi ? Ta version modifiée sera remplacée.')) return; delete c.custom[b.dataset.treset]; save(); render(); });
    main.querySelectorAll('[data-tdel]').forEach(b => b.onclick = () => { if (!confirm('Supprimer ce défi de « Mes défis » ? Les séances déjà faites le gardent dans le suivi.')) return; const id = b.dataset.tdel; delete c.custom[id]; c.mine = c.mine.filter(x => x !== id); c.day = c.day.filter(x => x !== id); save(); render(); });
    $('#themeNew')?.addEventListener('click', () => {
      const id = 'moi.' + uid();
      c.custom[id] = {name: 'Mon défi', act: c.act, levels: [L('Niveau 1', '', 1), L('Niveau 2', '', 2), L('Niveau 3', '', 3)]};
      c.mine.push(id); c.day = [...c.day, id].slice(-3); save(); render();
    });
    $('#coopGo')?.addEventListener('click', () => {
      // Les inputs en cours d'édition sont gardés avant de lancer.
      main.querySelectorAll('[data-th],[data-tname]').forEach(inp => inp.onchange?.());
      if (!coopToday()) state.coop = {id: uid(), date: state.date, entries: [], th: {}};
      const day = coopToday();
      day.th = day.th || {};
      // Copie des thèmes du jour (un thème déjà utilisé garde sa version pour les défis déjà notés).
      c.day.forEach(id => { const t = themeOf(id); if (t && !day.entries.some(e => e.th === id)) day.th[id] = {name: t.name, levels: t.levels}; else if (t && !day.th[id]) day.th[id] = {name: t.name, levels: t.levels}; });
      day.order = c.day.filter(id => day.th[id]);
      coopTimerReset(); coopPick = []; go('matchs');
    });
  }
  // ---------- Minuteur ----------
  const coopTimer = {left: 0, running: false, id: 0};
  function coopTimerReset() { clearInterval(coopTimer.id); Object.assign(coopTimer, {left: (coopCfg().minutes || 0) * 60, running: false, id: 0}); }
  function coopTimerToggle() {
    if (coopTimer.running) { clearInterval(coopTimer.id); coopTimer.running = false; return render(); }
    if (coopTimer.left <= 0) coopTimerReset();
    coopTimer.running = true;
    coopTimer.id = setInterval(() => {
      coopTimer.left--;
      const el = document.getElementById('coopClock'); if (el) el.textContent = mmssCoop(coopTimer.left);
      if (coopTimer.left <= 0) { clearInterval(coopTimer.id); coopTimer.running = false; beep(); navigator.vibrate?.([200, 100, 200]); toast('⏱ Fin de l’échauffement'); render(); }
    }, 1000);
    render();
  }
  const mmssCoop = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  // ---------- Écran de saisie ----------
  let coopPick = [], coopLast = null, coopFull = false;
  function coopFullscreen(on) {
    coopFull = on; document.body.classList.toggle('coop-full', on);
    try { if (on) (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)?.call(document.documentElement)?.catch?.(() => {}); else if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); } catch {}
  }
  // Prochains partenaires : pas encore rencontrés, et d'abord ceux qui viennent de donner leur résultat (ils cherchent
  // un partenaire en ce moment) ou qui n'ont pas encore joué ; puis ceux qui ont fait le moins de défis.
  function suggestFor(id, st, met) {
    const entries = coopToday()?.entries || [], last = {};
    entries.forEach((e, i) => { last[e.a] = i; last[e.b] = i; });
    const fresh = x => last[x] === undefined ? Infinity : last[x];
    return players().map(p => p.id).filter(x => x !== id && !met.has(pairKey(id, x))).sort((a, b) => fresh(b) - fresh(a) || (st[a]?.d || 0) - (st[b]?.d || 0) || nameOf(a).localeCompare(nameOf(b), 'fr')).slice(0, 3);
  }
  const first = id => esc(nameOf(id).split(' ')[0]);
  function renderCoop() {
    const c = coopToday(), cfg = coopCfg();
    if (!c) { state.step = 'reglages'; return renderSettings(); }
    if (coopShowing && c.th && Object.keys(c.th).length) return renderCoopDefis();
    if (!c.th || !Object.keys(c.th).length) { c.th = {}; cfg.day.forEach(id => { const t = themeOf(id); if (t) c.th[id] = {name: t.name, levels: t.levels}; }); c.order = cfg.day.filter(id => c.th[id]); }
    const order = (c.order || Object.keys(c.th)).filter(id => c.th[id]);
    if (!coopTimer.running && !coopTimer.id && coopTimer.left === 0 && cfg.minutes) coopTimerReset();
    const st = coopStats(c), met = new Map();
    c.entries.forEach(e => { const k = pairKey(e.a, e.b), m = met.get(k) || {n: 0, best: 0}; m.n++; m.best = Math.max(m.best, e.l); met.set(k, m); });
    const list = players().slice().sort((a, b) => a.name.localeCompare(b.name, 'fr')), [A, B] = coopPick;
    const blocked = id => { if (!A || id === A) return false; const m = met.get(pairKey(A, id)); if (!m) return false; return cfg.rematch === 'non' || (cfg.rematch === 'niveau' && m.n >= 2); };
    const sugg = A ? suggestFor(A, st, met) : [];
    main.innerHTML = `<section class="coop">
      <header class="coop-bar">
        <div><h2>🤝 ${order.map(id => esc(c.th[id].name)).join(' · ')}</h2><small>${plural(c.entries.length, 'défi')} · ${plural(list.length, 'élève')}</small></div>
        ${cfg.minutes ? `<button type="button" class="coop-clock ${coopTimer.running ? 'is-on' : ''} ${coopTimer.left <= 0 ? 'is-end' : ''}" id="coopClockBtn" aria-label="Minuteur"><span id="coopClock">${mmssCoop(coopTimer.left)}</span><small>${coopTimer.running ? '⏸ pause' : coopTimer.left <= 0 ? 'terminé · relancer' : '▶ lancer'}</small></button>` : ''}
        <div class="coop-tools"><button type="button" class="ghost" id="coopUndo" ${c.entries.length ? '' : 'disabled'}>↶ Annuler</button>
          <details class="coop-more"><summary class="ghost">☰ Plus</summary><div>
            <button type="button" class="ghost" id="coopShow">📋 Défis du jour (élèves)</button>
            <button type="button" class="ghost" id="coopRank">🏆 Classement</button>
            <button type="button" class="ghost" data-totour>🏸 Passer au tournoi</button></div></details>
          <button type="button" class="primary" id="coopFull" aria-label="${coopFull ? 'Quitter le plein écran' : 'Plein écran'}">${coopFull ? '✕ Plein écran' : '⛶ Plein écran'}</button></div>
      </header>
      <p class="coop-help">${!A ? '<b>1.</b> Touche le premier élève' : !B ? `<b>2.</b> Touche le partenaire de <b>${esc(nameOf(A))}</b>${sugg.length ? ` · conseillés : ${sugg.map(first).join(', ')}` : ''}` : '<b>3.</b> Touche le niveau réussi'}</p>
      ${coopLast && !A ? `<p class="coop-last">✓ ${first(coopLast.a)} + ${first(coopLast.b)} → ${coopLast.l ? `${esc(entryTheme(coopLast, c).name)} niveau ${coopLast.l}` : 'aucun niveau'}. Prochains partenaires : <b>${first(coopLast.a)}</b> avec ${suggestFor(coopLast.a, st, met).map(first).join(', ') || '—'} · <b>${first(coopLast.b)}</b> avec ${suggestFor(coopLast.b, st, met).map(first).join(', ') || '—'}</p>` : ''}
      <div class="coop-grid">${list.map(p => { const x = st[p.id], m = A && p.id !== A ? met.get(pairKey(A, p.id)) : null;
        return `<button type="button" class="coop-tile ${p.id === A || p.id === B ? 'is-pick' : ''} ${m ? 'is-met' : ''} ${blocked(p.id) ? 'is-blocked' : ''} ${sugg.includes(p.id) ? 'is-sugg' : ''}" data-coop="${p.id}">
          ${face(p.id)}<b>${esc(p.name)}</b><small>${plural(x?.np || 0, 'partenaire')}${x?.best ? ` · <span class="coop-best" style="--lv:${LVL_COLORS[x.best]}">N${x.best}</span>` : ''}</small>
          ${m ? `<em>déjà ensemble${m.best ? ' · N' + m.best : ''}</em>` : ''}
          <span class="coop-dots">${(x?.lv || []).slice(1).map((n, i) => `<i style="--lv:${LVL_COLORS[i + 1]}"></i>`.repeat(Math.min(n, 6))).join('')}</span></button>`; }).join('')}</div>
      ${A && B ? `<div class="coop-sheet" role="dialog" aria-label="Niveau réussi">
        <p class="coop-pair">${face(A)} <b>${esc(nameOf(A))}</b> <span>+</span> ${face(B)} <b>${esc(nameOf(B))}</b></p>
        ${order.map(id => { const t = c.th[id]; return `<div class="coop-trow">${order.length > 1 ? `<h3>${esc(t.name)}</h3>` : ''}<div class="coop-levels-pick">${t.levels.map((lv, i) => `<button type="button" data-th="${id}" data-lv="${i + 1}" style="--lv:${LVL_COLORS[i + 1]}"><b>Niveau ${i + 1} · ${esc(lv.n)}</b><small>${esc(lv.c)}</small><em>${plural(+lv.p || 0, 'point')}</em></button>`).join('')}
          <button type="button" data-th="${id}" data-lv="0" class="is-fail"><b>✗ Aucun niveau</b><small>3 échecs : on change quand même</small><em>0 point</em></button></div></div>`; }).join('')}
        <div class="actions tight"><button type="button" class="ghost" id="coopCancel">Annuler</button></div></div>` : ''}
    </section>`;
    main.querySelectorAll('[data-coop]').forEach(b => b.onclick = () => {
      const id = b.dataset.coop;
      if (!A || (A && B)) { coopPick = [id]; return render(); }
      if (id === A) { coopPick = []; return render(); }
      if (blocked(id)) { toast(`${nameOf(A).split(' ')[0]} et ${nameOf(id).split(' ')[0]} ont déjà joué ensemble : choisis un nouveau partenaire.`); return; }
      if (met.get(pairKey(A, id)) && !confirm(`${nameOf(A)} et ${nameOf(id)} ont déjà joué ensemble. Refaire un défi quand même ?`)) return;
      coopPick = [A, id]; render();
    });
    main.querySelectorAll('.coop-sheet [data-lv]').forEach(b => b.onclick = () => {
      const e = {a: A, b: B, l: +b.dataset.lv, th: b.dataset.th, at: new Date().toISOString().slice(11, 16)};
      c.entries.push(e); coopLast = e; coopPick = []; navigator.vibrate?.(20); save(); render();
    });
    $('#coopCancel')?.addEventListener('click', () => { coopPick = []; render(); });
    $('#coopUndo')?.addEventListener('click', () => { const e = c.entries.at(-1); if (!e || !confirm(`Annuler le dernier défi : ${nameOf(e.a)} + ${nameOf(e.b)} (${e.l ? entryTheme(e, c).name + ' niveau ' + e.l : 'aucun niveau'}) ?`)) return; c.entries.pop(); coopLast = null; save(); render(); });
    $('#coopRank').onclick = () => go('classement');
    $('#coopFull').onclick = () => { coopFullscreen(!coopFull); render(); };
    $('#coopClockBtn')?.addEventListener('click', coopTimerToggle);
    $('#coopShow')?.addEventListener('click', () => { coopShowing = true; coopFullscreen(true); render(); });
    wireToTour();
  }
  // ---------- Défis du jour, pour les élèves (à projeter ou à imprimer pour chaque terrain) ----------
  let coopShowing = false;
  function coopDefisHTML(c) {
    const order = (c.order || Object.keys(c.th || {})).filter(id => c.th?.[id]);
    return `<div class="defis-list">${order.map(id => { const t = c.th[id]; return `<section class="defi-theme"><h2>${esc(t.name)}</h2>
      ${t.levels.map((l, i) => `<div class="defi-row" style="--lv:${LVL_COLORS[i + 1]}"><b class="coop-badge">${i + 1}</b><div><b>${esc(l.n)}</b><p>${esc(l.c)}</p></div><em>${plural(+l.p || 0, 'pt')}</em></div>`).join('')}</section>`; }).join('')}</div>
      <p class="defi-rule">🤝 La réussite compte pour les deux. Après une réussite ou 3 échecs : venez donner votre résultat, puis changez de partenaire.</p>`;
  }
  function renderCoopDefis() {
    const c = coopToday();
    main.innerHTML = `<section class="card coop-defis"><div class="row-head"><h2>📋 Défis du jour${state.activity ? ' · ' + esc(state.activity) : ''}</h2>
      <div class="tight-buttons"><button type="button" class="ghost" id="defisPrint">🖨️ Imprimer (une fiche par terrain)</button><button type="button" class="primary" id="defisBack">← Saisie</button></div></div>
      ${coopDefisHTML(c)}</section>`;
    $('#defisBack').onclick = () => { coopShowing = false; render(); };
    $('#defisPrint').onclick = () => {
      const box = document.getElementById('print') || document.body.appendChild(Object.assign(document.createElement('div'), {id: 'print'}));
      const n = Math.max(1, state.settings.courts || 1);
      box.innerHTML = Array.from({length: n}, (_, i) => `<section class="print-page print-defis"><header><div><h1>Défis à deux${n > 1 ? ' · terrain ' + (i + 1) : ''}</h1><p>${esc(classe?.class?.name || '')} · ${dateFr(state.date)}</p></div></header>${coopDefisHTML(c)}</section>`).join('');
      setTimeout(() => window.print(), 100);
    };
  }
  // Après l'échauffement : on passe au tournoi sans revenir au carnet. Les défis du jour restent gardés.
  function wireToTour() {
    main.querySelectorAll('[data-totour]').forEach(b => b.onclick = () => {
      clearInterval(coopTimer.id); coopTimer.running = false; coopTimer.id = 0;
      coopFullscreen(false); coopBig = false; coopShowing = false;
      state.settings.session = 'tournoi'; save();
      go(state.tournament && !state.tournament.closed ? 'matchs' : 'reglages');
      toast('Mode tournoi · les défis du jour sont gardés');
    });
  }
  // ---------- Classement, écran de classe, tableur ----------
  let coopBig = false, coopFont = 1, coopNoRank = true;
  function renderCoopRank() {
    const c = coopToday(), cfg = coopCfg();
    if (!c) { state.step = 'reglages'; return renderSettings(); }
    const rank = coopRanking(coopStats(c)), dist = [0, 1, 2, 3].map(l => c.entries.filter(e => e.l === l).length), total = c.entries.length || 1;
    const n = players().length, met = new Set(c.entries.map(e => pairKey(e.a, e.b))), never = rank.filter(x => !x.d).map(x => x.id);
    const names = (c.order || Object.keys(c.th || {})).map(id => c.th?.[id]?.name).filter(Boolean);
    main.innerHTML = `<section class="card coop-rank ${coopBig ? 'is-big' : ''}" style="--fs:${coopFont}">
      <div class="row-head"><h2>🏆 Défis à deux · ${esc(names.join(' · ') || 'classement')}</h2><div class="tight-buttons">
        ${coopBig ? `<button type="button" class="ghost" id="fsMinus">A−</button><button type="button" class="ghost" id="fsPlus">A+</button><button type="button" class="ghost" id="rankToggle">${coopNoRank ? '🏆 Montrer le classement' : '🙈 Sans classement'}</button>` : ''}
        <button type="button" class="ghost" id="coopBig">${coopBig ? '✕ Fermer l’écran de classe' : '📺 Écran de classe'}</button>
        <button type="button" class="ghost" id="coopCsv">📊 Tableur</button>
        <button type="button" class="ghost" data-totour>🏸 Passer au tournoi</button>
        <button type="button" class="primary" id="coopBack">← Saisie</button></div></div>
      <p class="hint">Score : ${{somme: 'total des défis', meilleur: 'meilleur défi', moyenne: 'moyenne des défis', nmeilleurs: `les ${cfg.nBest || 5} meilleurs défis`}[cfg.score]}. ${plural(c.entries.length, 'défi')} · ${plural(met.size, 'binôme')} différent${met.size > 1 ? 's' : ''} sur ${n * (n - 1) / 2} possibles.</p>
      <div class="coop-dist">${['Aucun', 'Niveau 1', 'Niveau 2', 'Niveau 3'].map((l, i) => `<div style="--lv:${LVL_COLORS[i]}"><b>${dist[i]}</b><small>${l}</small><span><i style="width:${Math.round(100 * dist[i] / total)}%"></i></span></div>`).join('')}</div>
      ${coopBig && coopNoRank ? `<p class="hint">Par ordre alphabétique : partenaires rencontrés et meilleur niveau réussi par thème.</p><div class="table-wrap"><table class="standings"><thead><tr><th>Élève</th><th>Partenaires</th>${names.map(nm => `<th>${esc(nm)}</th>`).join('')}</tr></thead>
      <tbody>${[...rank].sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id), 'fr')).map(x => `<tr><td>${face(x.id)} <b>${esc(nameOf(x.id))}</b></td><td>${x.np}</td>${names.map(nm => `<td class="coop-dots">${x.byTheme[nm] !== undefined ? (x.byTheme[nm] ? `<span style="--lv:${LVL_COLORS[x.byTheme[nm]]}">N${x.byTheme[nm]}</span>` : '<span class="is-fail">✗</span>') : '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `
      <div class="table-wrap"><table class="standings"><thead><tr><th>#</th><th>Élève</th><th>Défis</th><th>Partenaires</th>${names.map(nm => `<th>${esc(nm)}</th>`).join('')}<th>Score</th><th>Niveau</th></tr></thead>
      <tbody>${rank.map(x => `<tr data-id="${x.id}" class="clickable"><td><b>${x.rank}</b></td><td>${face(x.id)} <b>${esc(nameOf(x.id))}</b></td><td>${x.d}</td><td>${x.np} / ${n - 1}</td>${names.map(nm => `<td class="coop-dots">${x.byTheme[nm] !== undefined ? (x.byTheme[nm] ? `<span style="--lv:${LVL_COLORS[x.byTheme[nm]]}">N${x.byTheme[nm]}</span>` : '<span class="is-fail">✗</span>') : '–'}</td>`).join('')}<td><b>${x.score}</b></td><td>${(lv => lv ? `<span class="deg deg-${lv.deg}" title="${lv.label}">${lv.deg}</span>` : '–')(coopLevel(x.id))}</td></tr>`).join('')}</tbody></table></div>
      <p class="hint">Niveau (1 à 4) : d’après les niveaux de défi acquis sur tout le cycle (réussis ${cfg.validate || 2} fois), séance du jour comprise.</p>`}
      ${never.length ? `<p class="warn">Pas encore de défi : ${never.map(id => esc(nameOf(id))).join(', ')}</p>` : ''}
    </section>`;
    main.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = () => personDialog(tr.dataset.id));
    $('#coopBack').onclick = () => go('matchs');
    wireToTour();
    $('#coopBig').onclick = () => { coopBig = !coopBig; coopFullscreen(coopBig); render(); };
    $('#fsPlus')?.addEventListener('click', () => { coopFont = Math.min(2, coopFont + .15); render(); });
    $('#rankToggle')?.addEventListener('click', () => { coopNoRank = !coopNoRank; render(); });
    $('#fsMinus')?.addEventListener('click', () => { coopFont = Math.max(.8, coopFont - .15); render(); });
    $('#coopCsv').onclick = () => {
      const head = ['Rang', 'Élève', 'Défis', 'Partenaires différents', ...names.map(nm => nm + ' (niveau)'), 'Niveau 1', 'Niveau 2', 'Niveau 3', 'Aucun niveau', 'Score'];
      const rows = rank.map(x => [x.rank, nameOf(x.id), x.d, x.np, ...names.map(nm => x.byTheme[nm] ?? ''), x.lv[1], x.lv[2], x.lv[3], x.lv[0], x.score]);
      const cell = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob(['\ufeff' + [head, ...rows].map(r => r.map(cell).join(';')).join('\r\n')], {type: 'text/csv;charset=utf-8'})), download: `TerrainConnect defis a deux ${today()}.csv`});
      document.body.appendChild(a); a.click(); a.remove(); toast('Classement téléchargé (tableur)');
    };
  }
  // ---------- Suivi : ce que chaque élève a réussi, thème par thème ----------
  // Une séance d'historique : {th: {id: {name, lv}}, e: [[a, b, niveau, thème]]}. Les anciennes séances (un seul jeu de niveaux) restent lisibles.
  const histThemes = h => h.coop.th || {defi: {name: 'Défi', lv: h.coop.lv || []}};
  const histTheme = (h, e) => histThemes(h)[e[3]] || Object.values(histThemes(h))[0];
  function coopLines(id) {
    const c = coopToday(), today = c ? coopStats(c)[id] : null, mine = (c?.entries || []).filter(e => e.a === id || e.b === id);
    const past = state.history.filter(h => h.coop && h.id !== c?.id).map(h => { const e = h.coop.e.filter(x => x[0] === id || x[1] === id); if (!e.length) return null; const by = {}; e.forEach(x => { const nm = histTheme(h, x).name; by[nm] = Math.max(by[nm] || 0, x[2]); }); return {h, n: e.length, by}; }).filter(Boolean);
    if (!mine.length && !past.length) return '';
    const lv = coopLevel(id);
    return `<h3>🤝 Défis à deux</h3>
      ${lv ? `<p><span class="deg deg-${lv.deg}">${lv.deg}</span> <b>${lv.label}</b> · acquis : ${Object.entries(lv.acquired).map(([nm, l]) => `${esc(nm)} ${l ? 'N' + l : '–'}`).join(' · ')}</p>` : ''}
      ${mine.length ? `<p>Aujourd’hui : <b>${plural(mine.length, 'défi')}</b> · ${plural(today.np, 'partenaire')} · ${Object.entries(today.byTheme).map(([nm, l]) => `${esc(nm)} ${l ? 'N' + l : '✗'}`).join(' · ')} · score ${today.score}</p>
      <ul class="games">${mine.map(e => { const t = entryTheme(e, c); return `<li><span>avec <b>${esc(nameOf(e.a === id ? e.b : e.a))}</b></span><b>${esc(t.name)} · ${e.l ? `niveau ${e.l} (${esc(t.levels[e.l - 1]?.n || '')})` : 'aucun niveau'}</b></li>`; }).join('')}</ul>` : ''}
      ${past.length ? `<p class="hint">Séances précédentes : ${past.slice(-6).map(x => `${dateFr(x.h.date)} · ${Object.entries(x.by).map(([nm, l]) => `${esc(nm)} ${l ? 'N' + l : '✗'}`).join(', ')}`).join(' — ')}</p>` : ''}`;
  }
  function coopCycleCard() {
    const ses = state.history.filter(h => h.coop);
    if (!ses.length) return '';
    const per = {}, themes = [];
    ses.forEach(h => {
      const best = {};
      h.coop.e.forEach(e => { const nm = histTheme(h, e).name; if (!themes.includes(nm)) themes.push(nm); [e[0], e[1]].forEach((id, i) => {
        const x = per[id] || (per[id] = {d: 0, partners: new Set(), th: {}}); x.d++; x.partners.add(i ? e[0] : e[1]);
        best[id] = best[id] || {}; best[id][nm] = Math.max(best[id][nm] || 0, e[2]); }); });
      Object.entries(best).forEach(([id, by]) => Object.entries(by).forEach(([nm, l]) => { const t = per[id].th[nm] || (per[id].th[nm] = {first: l, last: l, best: 0, n: 0}); t.last = l; t.best = Math.max(t.best, l); t.n++; }));
    });
    const ids = Object.keys(per).filter(id => person(id)).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'fr'));
    const cols = themes.slice(0, 8);
    // Pour la classe : par thème, combien d'élèves ont atteint chaque niveau (meilleur niveau du cycle).
    const reach = cols.map(nm => [nm, [1, 2, 3].map(l => ids.filter(id => (per[id].th[nm]?.best || 0) >= l).length), ids.filter(id => per[id].th[nm]).length]);
    return `<section class="card coop-cycle"><h2>🤝 Défis à deux sur le cycle</h2>
      <div class="row-head"><p class="hint">${plural(ses.length, 'séance')}. Niveau de l’élève : d’après les niveaux de défi acquis (réussis ${coopCfg().validate || 2} fois). Pour chaque thème : meilleur niveau de la première séance → de la dernière.</p><button type="button" class="ghost" id="coopCycleCsv">📊 Tableur</button></div>
      <div class="coop-reach">${reach.map(([nm, r, k]) => `<div><b>${esc(nm)}</b><small>${plural(k, 'élève')} · N1 ${r[0]} · N2 ${r[1]} · N3 ${r[2]}</small><span>${[1, 2, 3].map((l, i) => `<i style="--lv:${LVL_COLORS[l]};width:${k ? Math.round(100 * (r[i] - (r[i + 1] || 0)) / k) : 0}%"></i>`).join('')}</span></div>`).join('')}</div>
      <div class="table-wrap"><table class="standings"><thead><tr><th>Élève</th><th>Niveau</th><th>Défis</th><th>Partenaires</th>${cols.map(nm => `<th>${esc(nm)}</th>`).join('')}</tr></thead>
      <tbody>${ids.map(id => { const x = per[id]; const lv = coopLevel(id); return `<tr data-id="${id}" class="clickable"><td><b>${esc(nameOf(id))}</b></td><td>${lv ? `<span class="deg deg-${lv.deg}" title="${lv.label}">${lv.deg}</span> <small>${lv.label}</small>` : '–'}</td><td>${x.d}</td><td>${x.partners.size}</td>${cols.map(nm => { const t = x.th[nm]; return `<td>${t ? `${t.n > 1 ? `${t.first ? 'N' + t.first : '✗'} → ` : ''}<b>${t.last ? 'N' + t.last : '✗'}</b>${t.n > 1 ? ` <small>(${t.n})</small>` : ''}${t.n > 1 && t.last > t.first ? ' <span class="up">↗</span>' : ''}` : '–'}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div></section>`;
  }
  // ---------- Niveau de l'élève, d'après ce qu'il réussit ----------
  // Un niveau de défi est acquis quand l'élève l'a réussi (ou mieux) au moins K fois sur le cycle (K réglable, 2 par défaut).
  // Le niveau de l'élève (1 à 4) vient de la moyenne des niveaux acquis sur les thèmes travaillés.
  const DEGREES = ['', 'Maîtrise insuffisante', 'Maîtrise fragile', 'Maîtrise satisfaisante', 'Très bonne maîtrise'];
  function coopLevel(id) {
    const k = coopCfg().validate || 2, byTheme = {};
    state.history.filter(h => h.coop).forEach(h => h.coop.e.forEach(e => { if (e[0] !== id && e[1] !== id) return; const nm = histTheme(h, e).name; (byTheme[nm] = byTheme[nm] || []).push(e[2]); }));
    const names = Object.keys(byTheme);
    if (!names.length) return null;
    const acquired = Object.fromEntries(names.map(nm => [nm, [3, 2, 1].find(l => byTheme[nm].filter(x => x >= l).length >= k) || 0]));
    const mean = names.reduce((a, nm) => a + acquired[nm], 0) / names.length;
    const deg = mean >= 2.5 ? 4 : mean >= 1.5 ? 3 : mean >= 0.5 ? 2 : 1;
    return {deg, label: DEGREES[deg], acquired, mean: Math.round(10 * mean) / 10, k};
  }
  function exportCoopCycle() {
    const ses = state.history.filter(h => h.coop), themes = [];
    ses.forEach(h => h.coop.e.forEach(e => { const nm = histTheme(h, e).name; if (!themes.includes(nm)) themes.push(nm); }));
    const ids = [...new Set(ses.flatMap(h => h.coop.e.flatMap(e => [e[0], e[1]])))].filter(id => person(id)).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'fr'));
    const head = ['Élève', 'Niveau (1 à 4)', 'Maîtrise', 'Défis', 'Partenaires différents', ...themes.map(nm => nm + ' : niveau acquis')];
    const rows = ids.map(id => { const lv = coopLevel(id), e = ses.flatMap(h => h.coop.e.filter(x => x[0] === id || x[1] === id)); return [nameOf(id), lv?.deg ?? '', lv?.label ?? '', e.length, new Set(e.map(x => x[0] === id ? x[1] : x[0])).size, ...themes.map(nm => lv?.acquired[nm] ?? '')]; });
    const cell = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob(['\ufeff' + [head, ...rows].map(r => r.map(cell).join(';')).join('\r\n')], {type: 'text/csv;charset=utf-8'})), download: `TerrainConnect defis a deux cycle ${today()}.csv`});
    document.body.appendChild(a); a.click(); a.remove(); toast('Niveaux du cycle téléchargés (tableur)');
  }
  // ---------- Historique et carnet ----------
  function coopHistory() {
    const c = coopToday();
    if (!c) return;
    const others = state.history.filter(h => h.id !== c.id);
    if (!c.entries.length) { state.history = others; return; }
    const rank = coopRanking(coopStats(c)), ranks = Object.fromEntries(rank.filter(x => x.d).map(x => [x.id, `${x.rank}/${rank.length}`]));
    const ids = [...new Set(c.entries.flatMap(e => [e.a, e.b]))], firstTh = (c.order || Object.keys(c.th || {}))[0];
    const entry = {id: c.id, date: c.date, activity: state.activity, sport: 'raquette', format: 'coop', teams: ids.map(id => ({name: nameOf(id), bg: '#e8eef4', ids: [id]})), matches: [], ranks, roles: {},
      coop: {th: Object.fromEntries(Object.entries(c.th || {}).map(([id, t]) => [id, {name: t.name, lv: t.levels.map(l => ({n: l.n, c: l.c, p: +l.p || 0}))}])), e: c.entries.map(e => [e.a, e.b, e.l, e.th || firstTh])}};
    state.history = [...others, entry].sort((a, b) => a.date.localeCompare(b.date));
  }
  // Partie « défis » du résultat d'un élève dans le carnet (seule, ou ajoutée au tournoi du même jour).
  function coopPart(id) {
    const c = coopToday();
    if (!c || !c.entries.length) return null;
    const st = coopStats(c), x = st[id];
    if (!x?.d) return null;
    const rank = coopRanking(st), me = rank.find(r => r.id === id), mine = c.entries.filter(e => e.a === id || e.b === id);
    const themes = Object.entries(x.byTheme).map(([nm, l]) => `${nm} ${l ? 'N' + l : '✗'}`).join(' · ');
    return {
      summary: `Défis à deux · ${themes} · ${plural(x.np, 'partenaire')}`, rank: `${nth(me.rank)} sur ${rank.length}`,
      badges: [...Object.entries(x.byTheme).map(([nm, l]) => `${nm} ${l ? 'N' + l : '✗'}`), plural(x.np, 'partenaire')],
      details: mine.map((e, i) => { const t = entryTheme(e, c); return {group: 'Défis à deux', label: `${t.name} · avec ${nameOf(e.a === id ? e.b : e.a)}`, value: e.l ? `Niveau ${e.l} · ${t.levels[e.l - 1]?.n || ''} (${t.levels[e.l - 1]?.c || ''})`.slice(0, 120) : 'Aucun niveau réussi'}; }),
    };
  }

  // ----- Bilan des rôles (fiches d'observation sur tout le cycle) -----
  // Niveau d'une fiche = moyenne des critères (😕 0, 🙂 ½, 😃 1). C'est le niveau déclaré par l'élève sur sa fiche.
  const ROLE_NAMES = {arbitre: 'Arbitre', coach: 'Coach', auto: 'Auto-analyse'};
  function ratio(labels, sums) {
    // « Tirs tentés » + « Tirs réussis » → « Tirs 3/8 (38 %) ».
    return labels.map(l => { const m = l.match(/^(.*?)\s*tenté/i); if (!m) return null; const ok = labels.find(x => x !== l && x.toLowerCase().startsWith(m[1].toLowerCase()) && /réussi/i.test(x)); if (!ok || !sums[l]) return null; return `${m[1]} ${sums[ok] || 0}/${sums[l]} (${Math.round(100 * (sums[ok] || 0) / sums[l])} %)`; }).filter(Boolean);
  }
  function roleBilan() {
    const per = {}, crit = {}, used = {};
    const slot = (id, k) => ((per[id] = per[id] || {})[k] = per[id][k] || {fiches: [], held: 0});
    state.history.forEach(h => {
      (h.obs || []).forEach(o => {
        const tpl = h.tpl?.[o.k] || {}, r = (o.d?.r || []).map(x => +x), n = (tpl.cr || []).length || r.length, given = r.filter(x => x >= 0);
        const pct = n ? Math.round(100 * given.reduce((a, b) => a + b, 0) / (2 * n)) : null;
        const fiche = {date: h.date, pct, ok: given.filter(x => x === 2).length, n, ch: (o.d?.ch || []).map(i => tpl.ch?.[i]).filter(Boolean), t: o.d?.t || '', fast: rushed({kind: o.k, d: o.d || {}}), c: o.d?.c || [], co: tpl.co || []};
        o.ids.forEach(id => slot(id, o.k).fiches.push(fiche));
        used[o.k] = true;
        (tpl.cr || []).forEach((label, i) => { if (r[i] >= 0) { const x = ((crit[o.k] = crit[o.k] || {})[label] = crit[o.k][label] || {sum: 0, n: 0}); x.sum += r[i]; x.n++; } });
        // Fiche coach : les chiffres comptés vont aux joueurs observés.
        if (o.k === 'coach' && o.ab) o.ab.forEach(id => { const x = ((per[id] = per[id] || {}).observed = per[id].observed || {labels: [], sums: {}}); (tpl.co || []).forEach((l, i) => { if (!x.labels.includes(l)) x.labels.push(l); x.sums[l] = (x.sums[l] || 0) + (+o.d?.c?.[i] || 0); }); });
      });
      // Rôle tenu : compté pour un joueur seul (raquette). En équipe, c'est la fiche qui dit qui l'a vraiment tenu.
      const solo = id => (h.teams.find(x => x.ids.includes(id))?.ids.length || 1) === 1;
      Object.entries(h.roles || {}).forEach(([id, rs]) => Object.entries(rs).forEach(([k, nb]) => { if ((k === 'arbitre' || k === 'coach') && solo(id)) { slot(id, k).held += nb; used[k] = used[k] || false; } }));
    });
    // Résumé par élève et par rôle.
    Object.values(per).forEach(kinds => Object.entries(kinds).forEach(([k, x]) => {
      if (k === 'observed') return;
      const f = x.fiches, scored = f.filter(y => y.pct !== null);
      x.count = f.length; x.fast = f.filter(y => y.fast).length;
      x.avg = scored.length ? Math.round(scored.reduce((a, y) => a + y.pct, 0) / scored.length) : null;
      x.first = scored[0]?.pct ?? null; x.last = scored.at(-1) || null;
      x.progress = scored.length > 1 ? scored.at(-1).pct - scored[0].pct : null;
      x.note = [...f].reverse().find(y => y.t)?.t || '';
      x.work = [...f].reverse().find(y => y.ch.length)?.ch || [];
      const sums = {}; f.forEach(y => y.co.forEach((l, i) => { sums[l] = (sums[l] || 0) + (+y.c[i] || 0); })); x.sums = sums; x.colabels = f.find(y => y.co.length)?.co || [];
    }));
    return {per, crit, used};
  }
  let bilanKind = '';
  function bilanCard() {
    const {per, crit, used} = roleBilan(), kinds = ['arbitre', 'coach', 'auto'].filter(k => k in used && Object.values(per).some(p => p[k]?.count));
    if (!kinds.length) return '';
    if (!kinds.includes(bilanKind)) bilanKind = kinds[0];
    const k = bilanKind, ids = [...new Set(state.history.flatMap(h => h.teams.flatMap(t => t.ids)))].filter(id => person(id)).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'fr'));
    const bar = v => v === null ? '–' : `<span class="lvl"><i style="width:${v}%"></i></span> ${v} %`;
    const trend = v => v === null ? '' : v > 0 ? `<span class="up">↗ +${v}</span>` : v < 0 ? `<span class="down">↘ ${v}</span>` : '<span>→ 0</span>';
    const weak = Object.entries(crit[k] || {}).map(([l, x]) => [l, Math.round(100 * x.sum / (2 * x.n)), x.n]).sort((a, b) => a[1] - b[1]);
    const heldAny = ids.some(id => per[id]?.[k]?.held);
    const never = k === 'auto' ? [] : ids.filter(id => !per[id]?.[k]?.held && !per[id]?.[k]?.count);
    const noSheet = k === 'auto' ? ids.filter(id => !per[id]?.auto?.count) : ids.filter(id => per[id]?.[k]?.held && !per[id][k].count);
    const fast = ids.filter(id => per[id]?.[k]?.fast);
    return `<section class="card bilan"><div class="row-head"><h2>🎯 Bilan des rôles</h2><button type="button" class="ghost" id="bilanCsv">📊 Exporter (tableur)</button></div>
      ${seg('bilanKind', k, kinds.map(x => [x, ROLE_NAMES[x]]))}
      <p class="hint">Niveau = moyenne des critères de la fiche (😕 0, 🙂 ½, 😃 1), <b>déclaré par l’élève</b>. La progression compare sa première et sa dernière fiche du cycle.</p>
      <div class="bilan-class">
        ${weak.length ? `<div><h3>Critères les moins réussis</h3><ul class="crit-bars">${weak.slice(0, 4).map(([l, v, n]) => `<li><span>${esc(l)}</span>${bar(v)}<small>${plural(n, 'fiche')}</small></li>`).join('')}</ul></div>` : ''}
        <div><h3>À surveiller</h3>
          ${never.length ? `<p><b>${heldAny ? 'Jamais ' + ROLE_NAMES[k].toLowerCase() : 'Aucune fiche ' + ROLE_NAMES[k].toLowerCase()} :</b> ${never.map(id => esc(nameOf(id))).join(', ')}</p>` : ''}
          ${noSheet.length ? `<p><b>${k === 'auto' ? 'Aucune auto-analyse' : 'Rôle tenu, aucune fiche'} :</b> ${noSheet.map(id => esc(nameOf(id))).join(', ')}</p>` : ''}
          ${fast.length ? `<p><b>⚡ Fiches bâclées :</b> ${fast.map(id => `${esc(nameOf(id))} (${per[id][k].fast})`).join(', ')}</p>` : ''}
          ${!never.length && !noSheet.length && !fast.length ? '<p>Rien à signaler.</p>' : ''}</div>
      </div>
      <div class="table-wrap"><table class="standings bilan-table"><thead><tr><th>Élève</th>${k === 'auto' || !heldAny ? '' : '<th>Rôle tenu</th>'}<th>Fiches</th><th>Niveau moyen</th><th>Dernière</th><th>Progression</th><th>${k === 'auto' ? 'Dernier objectif · à travailler' : k === 'coach' ? 'Conseil · observation' : 'Compté · situation difficile'}</th></tr></thead>
      <tbody>${ids.map(id => { const x = per[id]?.[k]; if (!x?.count && !x?.held) return ''; const extra = k === 'arbitre' ? Object.entries(x.sums || {}).filter(([, v]) => v).map(([l, v]) => `${l} ${v}`).join(', ') : x.work.join(', ');
        return `<tr data-id="${id}" class="clickable"><td><b>${esc(nameOf(id))}</b></td>${k === 'auto' || !heldAny ? '' : `<td>${x.held ? '×' + x.held : '–'}</td>`}<td>${x.count || 0}${x.fast ? ' <span class="rush">⚡' + (x.fast > 1 ? x.fast : '') + '</span>' : ''}</td><td>${bar(x.avg)}</td><td>${x.last ? `${x.last.ok}/${x.last.n} 😃` : '–'}</td><td>${trend(x.progress)}</td><td class="info">${esc([extra, x.note ? '« ' + x.note + ' »' : ''].filter(Boolean).join(' · '))}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="hint">Touche un élève pour voir toutes ses fiches du cycle.</p></section>`;
  }
  // Tableur (CSV) : un élève par ligne, à reporter dans Pronote. Le fichier reste sur l'appareil.
  function exportBilan() {
    const {per} = roleBilan(), ids = [...new Set(state.history.flatMap(h => h.teams.flatMap(t => t.ids)))].filter(id => person(id)).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'fr'));
    const head = ['Élève', 'Séances', 'Victoires', 'Nuls', 'Défaites'];
    ['arbitre', 'coach', 'auto'].forEach(k => head.push(...(k === 'auto' ? [] : [`${ROLE_NAMES[k]} : rôle tenu`]), `${ROLE_NAMES[k]} : fiches`, `${ROLE_NAMES[k]} : niveau moyen %`, `${ROLE_NAMES[k]} : progression`, `${ROLE_NAMES[k]} : fiches bâclées`, `${ROLE_NAMES[k]} : remarque`));
    head.push('Stats observées par le coach');
    const rows = ids.map(id => { const tt = playerTotals(id), row = [nameOf(id), tt.sessions, tt.v, tt.n, tt.d];
      ['arbitre', 'coach', 'auto'].forEach(k => { const x = per[id]?.[k] || {}; row.push(...(k === 'auto' ? [] : [x.held || 0]), x.count || 0, x.avg ?? '', x.progress ?? '', x.fast || 0, [x.work?.join(', '), x.note].filter(Boolean).join(' · ')); });
      const ob = per[id]?.observed; row.push(ob ? [...ratio(ob.labels, ob.sums), ...ob.labels.filter(l => !/tenté|réussi/i.test(l)).map(l => `${l} ${ob.sums[l]}`)].join(' · ') : '');
      return row; });
    const cell = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const csv = '\ufeff' + [head, ...rows].map(r => r.map(cell).join(';')).join('\r\n');
    const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})), download: `TerrainConnect bilan ${(classe?.class?.name || 'classe').replace(/[^\p{L}\p{N} _-]/gu, '')} ${today()}.csv`});
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Bilan téléchargé (tableur)');
  }

  // ----- Suivi sur plusieurs séances -----
  function renderFollow() {
    const ids = [...new Set(state.history.flatMap(h => h.teams.flatMap(t => t.ids)))].filter(id => person(id));
    const rows = ids.map(id => ({id, ...playerTotals(id)})).sort((a, b) => b.v / (b.j || 1) - a.v / (a.j || 1) || b.j - a.j);
    const fixed = state.fixed?.teams || [];
    const teamRows = state.settings.mode === 'competition' && fixed.length ? fixed.map(t => {
      const r = {t, j: 0, v: 0, n: 0, d: 0, pts: 0, diff: 0};
      state.history.forEach(h => h.matches.forEach(m => { const side = m.an === t.name ? 0 : m.bn === t.name ? 1 : -1; if (side < 0) return; const o = outcome(m.s, side, h.sport === 'raquette'); r.j++; r[o.res.toLowerCase()]++; r.pts += matchPoints(m, side, o.res, h.sport); r.diff += o.pf - o.pc; }));
      return r;
    }).sort((a, b) => b.pts - a.pts || b.diff - a.diff) : [];
    main.innerHTML = `
      ${safetyCard()}
      ${archiveCard()}
      ${bilanCard()}
      ${coopCycleCard()}
      ${teamRows.length ? `<section class="card"><h2>🏆 Classement du cycle</h2><div class="table-wrap"><table class="standings"><thead><tr><th>#</th><th>Équipe</th><th>J</th><th>V</th><th>N</th><th>D</th><th>Diff.</th><th>Pts</th></tr></thead>
        <tbody>${teamRows.map((r, i) => `<tr><td><b>${i + 1}</b></td><td><span class="pill" style="--bg:${r.t.bg};--fg:${r.t.fg}">${esc(r.t.name)}</span></td><td>${r.j}</td><td>${r.v}</td><td>${r.n}</td><td>${r.d}</td><td>${r.diff > 0 ? '+' : ''}${r.diff}</td><td><b>${r.pts}</b></td></tr>`).join('')}</tbody></table></div></section>` : ''}
      <section class="card"><h2>Les séances</h2><ul class="games">${state.history.slice().reverse().map(h => `<li><span>${dateFr(h.date)}${h.activity ? ' · ' + esc(h.activity) : ''}</span><b>${h.coop ? plural(h.coop.e.length, 'défi') : plural(h.matches.length, 'match')}</b><small>${h.sport === 'raquette' ? (h.format === 'double' ? 'Raquette · double' : 'Raquette · simple') : plural(h.teams.length, 'équipe')}</small></li>`).join('')}</ul></section>
      <section class="card"><h2>Les élèves sur toutes les séances</h2><div class="table-wrap"><table class="standings"><thead><tr><th>Élève</th><th>Séances</th><th>J</th><th>V</th><th>N</th><th>D</th><th>% V</th><th>Rôles</th></tr></thead>
        <tbody>${rows.map(r => `<tr data-id="${r.id}" class="clickable"><td><b>${esc(nameOf(r.id))}</b></td><td>${r.sessions}</td><td>${r.j}</td><td>${r.v}</td><td>${r.n}</td><td>${r.d}</td><td>${r.j ? Math.round(100 * r.v / r.j) + ' %' : '–'}</td><td>${r.roles}</td></tr>`).join('')}</tbody></table></div>
        <p class="hint">Touche un élève pour voir sa fiche.</p></section>`;
    main.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = () => personDialog(tr.dataset.id));
    $('#bilanCsv')?.addEventListener('click', exportBilan);
    $('#coopCycleCsv')?.addEventListener('click', exportCoopCycle);
    wireArchive(main);
    wire(main, (name, value) => { if (name === 'bilanKind') { bilanKind = value; render(); } });
    wireSafety(main);
  }

  // ---------- Sauvegarde hors carnet ----------
  // Ouverte seule dans Safari, l'appli peut perdre ses données après 7 jours sans visite.
  // Depuis le carnet, tout est gardé dans le carnet. Sinon : écran d'accueil + fichier de sauvegarde.
  const standalone = () => matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  if (!embedded) navigator.storage?.persist?.().catch(() => {});
  // Suivi lourd : on propose d'archiver les séances anciennes dans un fichier (rien n'est perdu, c'est toi qui décides).
  const KEEP_SESSIONS = 12;
  function archiveCard() {
    const size = JSON.stringify(packed()).length, dates = [...new Set(state.history.map(h => h.date))].sort();
    if (size < 300000 || dates.length <= KEEP_SESSIONS) return '';
    return `<section class="card archive"><h2>📦 Le suivi devient lourd</h2>
      <p class="hint">${Math.round(size / 1024)} ko sur les 500 ko que le carnet garde pour TerrainConnect. Archive les séances anciennes : elles partent dans un fichier de sauvegarde sur ton iPad (que tu peux restaurer à tout moment), et l’appli garde les ${KEEP_SESSIONS} dernières séances. Les résultats déjà envoyés restent dans les fiches du carnet.</p>
      <div class="actions tight"><button type="button" class="primary" id="archiveOld">📦 Archiver les séances anciennes</button></div></section>`;
  }
  function wireArchive(root) {
    root.querySelector('#archiveOld')?.addEventListener('click', () => {
      const dates = [...new Set(state.history.map(h => h.date))].sort(), from = dates[dates.length - KEEP_SESSIONS], old = state.history.filter(h => h.date < from);
      if (!old.length || !confirm(`Archiver ${plural(old.length, 'séance')} (avant le ${dateFr(from)}) ?\nUn fichier de sauvegarde avec TOUT le suivi est d’abord téléchargé sur ton iPad.`)) return;
      const blob = new Blob([JSON.stringify({app: 'TerrainConnect', v: 1, saved: new Date().toISOString(), state: packed()})], {type: 'application/json'});
      const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(blob), download: `TerrainConnect archive ${(classe?.class?.name || 'classe').replace(/[^\p{L}\p{N} _-]/gu, '')} ${today()}.json`});
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      state.history = state.history.filter(h => h.date >= from); save(); render();
      toast(`${plural(old.length, 'séance')} archivée${old.length > 1 ? 's' : ''} dans le fichier téléchargé`);
    });
  }
  function safetyCard(short) {
    if (embedded) return '';
    if (short) return standalone() || !(state.history.length || state.tournament) ? '' : '<p class="warn safety-line">⚠️ Ouverte hors du carnet : pense à sauvegarder dans « Suivi » (Safari peut effacer après 7 jours sans visite).</p>';
    return `<section class="card safety"><h2>💾 Garder ton travail</h2>
      <p class="hint">${standalone() ? 'TerrainConnect est sur ton écran d’accueil : ton travail est gardé sur cet appareil.' : 'Ouverte dans Safari hors du carnet, l’appli peut perdre ses données après 7 jours sans visite. Le plus sûr : l’ouvrir depuis le carnet, ou l’ajouter à l’écran d’accueil (Partager → « Sur l’écran d’accueil »).'} Un fichier de sauvegarde permet aussi de tout retrouver, même sur un autre appareil.</p>
      <div class="actions tight"><button type="button" class="ghost" id="backupLoad">📂 Restaurer</button><button type="button" class="primary" id="backupSave">💾 Sauvegarder</button></div>
      <input type="file" id="backupFile" accept=".json,application/json" hidden></section>`;
  }
  function wireSafety(root) {
    root.querySelector('#backupSave')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({app: 'TerrainConnect', v: 1, saved: new Date().toISOString(), state: packed()})], {type: 'application/json'});
      const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(blob), download: `TerrainConnect sauvegarde ${today()}.json`});
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast('Sauvegarde téléchargée');
    });
    const file = root.querySelector('#backupFile');
    root.querySelector('#backupLoad')?.addEventListener('click', () => file.click());
    file?.addEventListener('change', async () => {
      let data = null;
      try { data = JSON.parse(await file.files[0].text()); } catch {}
      file.value = '';
      if (data?.app !== 'TerrainConnect' || data.state?.v !== 1) return toast('Ce fichier n’est pas une sauvegarde TerrainConnect.');
      restoreBackup({...data.state, history: unpackHistory(data.state.history)});
    });
  }
  // Rien n'est effacé : les séances des deux côtés sont gardées ; le tournoi en cours n'est remplacé qu'avec ton accord.
  function restoreBackup(b) {
    const known = new Set(state.history.map(h => h.id)), add = (b.history || []).filter(h => !known.has(h.id));
    state.history = [...state.history, ...add].sort((x, y) => String(x.date).localeCompare(String(y.date)));
    let took = false;
    if (b.tournament && (!state.tournament || confirm('La sauvegarde contient aussi un tournoi. Remplacer le tournoi en cours par celui de la sauvegarde ?'))) {
      Object.assign(state, {tournament: b.tournament, teams: b.teams || [], settings: {...state.settings, ...b.settings}, bySport: b.bySport || state.bySport, fixed: b.fixed ?? state.fixed, champ: b.champ ?? state.champ, date: b.date || state.date, chosen: true});
      if (!state.roster.length || confirm('Reprendre aussi la liste des élèves de la sauvegarde ?')) state.roster = b.roster || state.roster;
      delete state.undo; took = true;
    }
    save(); render(); toast(`Sauvegarde restaurée · ${plural(add.length, 'séance')} ajoutée${add.length > 1 ? 's' : ''}${took ? ' · tournoi repris' : ''}`);
  }

  // ---------- Petits messages ----------
  let toastTimer = 0;
  function toast(text) { const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600); }

  // ---------- Démarrage ----------
  function start() {
    if (embedded) {
      $('#carnetStatus').hidden = false;
      $('#carnetStatus').textContent = 'Réception de la classe…';
      Carnet.onStatus?.(s => { $('#carnetStatus').textContent = s.error ? '⚠️ ' + s.text : '📒 ' + s.text; });
      Carnet.start(c => {
        classe = c;
        const saved = c.state?.tc === 1 ? c.state.data : null;
        restore(saved, saved?.date === c.date);
        state.date = c.date || today();
        state.activity = c.activity && !/^TerrainConnect\b/.test(c.activity) ? c.activity : state.activity;
        state.roster = (c.students || []).map(p => ({id: p.id, name: p.name, active: p.active !== false, status: p.status}));
        photos = Object.fromEntries((c.students || []).filter(p => /^data:image\/(jpeg|png|webp);base64,/.test(p.photo || '')).map(p => [p.id, p.photo]));
        // Un élève devenu absent ou dispensé sort de son équipe ; ses matchs déjà joués restent.
        const here = new Set(players().map(p => p.id));
        state.teams.forEach(t => { t.ids = t.ids.filter(id => here.has(id)); });
        if (c.test) toast('Classe d’essai du carnet');
        $('#carnetStatus').textContent = '📒 Classe reçue du carnet';
        render();
        if (state.tournament) sendResults();
      }).catch(() => { $('#carnetStatus').textContent = '⚠️ Le carnet ne répond pas'; render(); });
      return;
    }
    try { restore(JSON.parse(localStorage.getItem(KEY) || 'null'), true); } catch {}
    if (state.date !== today()) Object.assign(state, {date: today(), teams: [], tournament: null, step: 'reglages'});
    render();
  }
  start();
  // Pour les tests.
  window.TerrainConnect = {get state() { return state; }, importSheet, b64, unb64,
    score(id, sets) { const m = state.tournament.matches.find(x => x.id === id); m.sets = sets; advance(); save(); render(); },
    // Banc d'essai : configurer, construire, jouer et vérifier sans passer par l'écran.
    test: {
      players(n) { useManual(Array.from({length: n}, (_, i) => 'Joueur ' + (i + 1)).join('\n')); state.chosen = true; state.teams = []; state.tournament = null; },
      set(o) { Object.assign(state.settings, o, {roles: {...state.settings.roles, ...(o.roles || {})}}); },
      teams() { buildTeams(); }, build() { state.teams = state.teams.filter(t => t.ids.length); buildTournament(); },
      placement: () => startPlacement(), final: () => startFinal(), next: k => nextPhase(k), advance,
      level: () => regroupLevel(), relaunch: () => relaunch(), more() { state.tournament.rounds++; nextRound(); }, groups: () => currentGroups(), payload: g => groupPayload(g), url: g => groupUrl(groupPayload(g)), importGroup: r => importGroup(r),
      overall: () => overall(), sheet: id => sheet(id), go(step) { state.step = step; render(); },
      play(id, sets) { const m = state.tournament.matches.find(x => x.id === id); m.sets = sets; return advance(); },
      canContinue: () => canContinue(),
      coopLevel: id => coopLevel(id),
    }};
})();
