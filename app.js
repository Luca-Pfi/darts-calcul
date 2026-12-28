(function () {
  'use strict';
  const D = Darts, app = document.getElementById('app');
  const ROUND = 10;

  const C = Scenarios;
  const GAMES = {
    placement: { name: 'Placement', hint: '261 → laisser un finish', kinds: ['aim', 'duel', 'aim', 'leave', 'visit', 'odd'] },
    volee: { name: 'En pleine volée', hint: 'T20 visé, 20 touché → ?', kinds: ['aimMid', 'duelMid', 'aimMid', 'leaveMid', 'left', 'still', 'deviation'] },
    finish: { name: 'Finish', hint: '96 → T20 D18', kinds: ['path', 'choice', 'complete', 'two', 'deviation'] },
    leg: { name: 'Leg', hint: 'de la 2e volée au double' },
    melange: { name: 'Mélange', hint: 'tout' },
  };
  GAMES.melange.kinds = [...new Set(['placement', 'volee', 'finish'].flatMap(g => GAMES[g].kinds))];

  /* Mémoire locale (le site marche aussi sans) */
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('501:' + k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('501:' + k, JSON.stringify(v)); } catch { /* indisponible */ } },
  };
  let level = [1, 2, 3].includes(store.get('level')) ? store.get('level') : 1;
  let average = [80, 90, 100].includes(store.get('average')) ? store.get('average') : 80;
  function setAverage(a) { average = a; Strategie.use(a); C.use(a); }
  setAverage(average);
  const bestKey = (id, l) => `best:${id}:${l}` + (average === 80 ? '' : ':' + average);

  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const k in props) {
      if (k.startsWith('on')) e.addEventListener(k.slice(2), props[k]);
      else if (k in e) e[k] = props[k];
      else e.setAttribute(k, props[k]);
    }
    e.append(...kids);
    return e;
  }
  const clock = ms => {
    const s = Math.round(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  const words = ds => ds.map(D.label).join('  ');

  let stop = () => {};   // arrête l'écran en cours
  let onKey = null;

  /* ---------- Accueil ---------- */
  function home() {
    const list = h('nav', { className: 'games' });
    const settings = h('div', { className: 'settings' });
    const group = (name, values, current, set) => h('div', { className: 'levels', role: 'group', 'aria-label': name },
      h('span', {}, name), ...values.map(v => h('button', {
        type: 'button', 'aria-pressed': String(v === current),
        onclick() { set(v); fill(); settings.querySelector(`[aria-label=${name}] [aria-pressed=true]`).focus(); },
      }, String(v))));
    function fill() {
      settings.replaceChildren(
        group('Niveau', [1, 2, 3], level, v => { level = v; store.set('level', v); }),
        group('Moyenne', [80, 90, 100], average, v => { setAverage(v); store.set('average', v); }));
      list.replaceChildren(...Object.entries(GAMES).map(([id, g]) => {
        const best = store.get(bestKey(id, level));
        return h('a', { href: '#' + id },
          h('b', {}, g.name), h('span', { className: 'hint' }, g.hint),
          h('span', { className: 'best' }, best ? `${best.ok}/${best.total} · ${clock(best.ms)}` : ''));
      }), h('a', { href: '#reperes', className: 'ref' }, h('b', {}, 'Repères'), h('span', { className: 'hint' }, 'règles et routes')));
    }
    fill();
    const board = Board.create();
    board.svg.setAttribute('aria-hidden', 'true');
    board.show([D.dart(20, 3), D.dart(20, 3), D.dart(25, 2)]);
    app.className = 'home';
    app.replaceChildren(
      h('div', { className: 'menu' }, h('h1', {}, '501 ', h('small', {}, 'double out')), settings, list),
      h('div', { className: 'art' }, board.svg));
  }

  /* ---------- Exercice ---------- */
  function play(id) {
    const lv = level;
    const isLeg = id === 'leg';
    let done = 0, good = 0, spent = 0, since = 0;
    let live = false, next = null, timer = 0, last = null;
    const missed = [];

    const bar = h('i', {}), time = h('time', {}, '0:00');
    const ask = h('div', { className: 'ask' });
    const reply = h('div', { className: 'reply' });
    const note = h('div', { className: 'note', role: 'status' });
    const controls = h('div', { className: 'controls' });
    const panel = h('section', { className: 'panel' }, ask, reply, note, controls);
    let pickDart = () => {};
    const board = Board.create(d => pickDart(d));

    app.className = 'play';
    app.replaceChildren(
      h('header', {}, h('a', { href: '#', className: 'back', 'aria-label': 'Retour' }, '←'),
        h('h1', {}, GAMES[id].name), h('div', { className: 'bar' }, bar), time),
      h('div', { className: 'stage' }, board.svg), panel);

    const elapsed = () => spent + (live ? performance.now() - since : 0);
    const tick = setInterval(() => { time.textContent = clock(elapsed()); }, 250);
    stop = () => { clearInterval(tick); clearTimeout(timer); };

    // Énoncé : score, consigne, et fléchettes déjà jouées dans la volée
    function open(score, prompt = '', visit = 0) {
      panel.dataset.state = '';
      note.replaceChildren();
      board.clear();
      reply.replaceChildren();
      ask.replaceChildren(visit ? h('div', { className: 'with' }, `Volée ${visit}`) : '',
        score ? h('div', { className: 'big' }, String(score)) : '',
        prompt ? h('div', { className: 'with' }, prompt) : '');
      live = true; since = performance.now();
    }

    // Fin d'une question : enchaîne seul si c'est juste, attend sinon
    function settle(ok, q) {
      spent = elapsed(); live = false;
      onKey = null;   // Entrée agit ensuite sur « Suivant », qui a le focus
      pickDart = () => {};
      board.svg.classList.remove('active');
      done++;
      if (ok) good++; else missed.push([q.asked, q.solution]);
      if (!isLeg) bar.style.width = done / ROUND * 100 + '%';
      panel.dataset.state = ok ? 'ok' : 'ko';
      next = () => { next = null; clearTimeout(timer); step(); };
      if (ok) {
        controls.querySelectorAll('button').forEach(b => { b.disabled = true; });
        // Chemin valable mais différent : on laisse le temps de lire le classique
        if (q.usual) note.textContent = 'Classique : ' + q.usual;
        if (q.detail) note.replaceChildren(q.detail);
        timer = setTimeout(next, q.detail ? 1900 : q.usual ? 2200 : 800);
      } else {
        note.replaceChildren(q.detail || q.solution);
        const go = h('button', { type: 'button', className: 'main', onclick: () => next && next() }, 'Suivant');
        controls.className = 'controls';
        controls.replaceChildren(go);
        go.focus({ preventScroll: true });
        if (q.best) timer = setTimeout(() => board.show(q.best), 700);
      }
    }

    /* Chemin à tracer sur la cible.
       slots : fléchettes imposées, null = à trouver */
    function build({ score, target = 0, slots = [null, null, null], aims = [], visit, prompt, best, solution }) {
      open(score, target ? `laisser ${target}` : prompt, visit);
      const darts = slots.slice(), holes = [];
      slots.forEach((d, i) => { if (d) board.add(d); else holes.push(i); });
      let at = 0, typed = '';
      board.svg.classList.add('active');
      reply.className = 'reply';
      const undo = h('button', { type: 'button', onclick: () => back() }, 'Annuler');
      controls.className = 'controls';
      controls.replaceChildren(...(holes.length > 1 ? [undo] : []));
      const draw = () => {
        reply.replaceChildren(h('div', { className: 'darts slots' }, ...darts.map((d, i) =>
          h('span', { className: slots[i] ? 'given' : i === holes[at] ? 'free now' : d ? '' : 'free' },
            d ? D.label(d) : i === holes[at] ? typed || '?' : '', aims[i] ? h('small', {}, 'visé ' + D.label(aims[i])) : ''))));
        undo.disabled = !at;
      };
      const back = () => { if (at) { darts[holes[--at]] = null; board.undo(); draw(); } };
      pickDart = d => {
        typed = '';
        darts[holes[at++]] = d;
        board.add(d);
        draw();
        const thrown = darts.filter(Boolean);
        let state = D.judge(score, thrown, target);
        if (state === 'open' && at === holes.length) state = 'short';
        if (state === 'open') return;
        const key = ds => ds.slice(0, -1).map(D.label).sort() + '|' + D.label(ds[ds.length - 1]);
        settle(state === 'win', {
          best, solution, asked: `${score}  →  ${words(thrown)}`,
          usual: !target && key(thrown) !== key(best) ? words(best) : '',
        });
      };
      onKey = e => {
        if (e.key === 'Backspace') { if (typed) { typed = typed.slice(0, -1); draw(); } else back(); }
        else if (e.key === 'Enter') { const d = D.parse(typed); if (d) pickDart(d); else return; }
        else if (/^[dtDT\d]$/.test(e.key) && typed.length < 3) { typed += e.key.toUpperCase(); draw(); }
        else return;
        e.preventDefault();
      };
      draw();
    }

    // Boutons de réponse ; `good` est l'une des options
    function options({ list, good, render, className, result }) {
      const say = i => {
        controls.querySelectorAll('button').forEach((b, k) => { if (k !== i) b.classList.add('off'); });
        controls.querySelectorAll('button')[i].classList.add('picked');
        settle(list[i] === good, result(list[i]));
      };
      controls.className = 'controls ' + className;
      controls.replaceChildren(...list.map((o, i) => h('button', { type: 'button', onclick: () => say(i) }, ...[].concat(render(o)))));
      onKey = e => {
        const i = className === 'two yes' ? 'on'.indexOf(e.key.toLowerCase()) : e.key - 1;
        if (!(i >= 0 && i < list.length) || !e.key.trim()) return;
        say(i);
        e.preventDefault();
      };
    }
    const spans = ds => ds.map(d => h('span', {}, D.label(d)));

    function choose() {
      const q = fresh(() => D.choices(lv));
      open(q.score);
      options({
        list: q.options, good: q.good, className: 'paths', render: spans,
        result: ds => ({ best: q.good, solution: `${q.score} = ${words(q.good)}`, asked: `${q.score}  →  ${words(ds)}` }),
      });
    }

    /* Situations de match */
    function table(s, extra = '') {
      open(s.start, extra, s.visit);
      if (lv === 1 && s.thrown.length && !s.hide) ask.append(h('div', { className: 'with' }, `reste ${s.cur}`));
      s.thrown.forEach(t => board.add(t.hit));
      const draw = d => reply.replaceChildren(h('div', { className: 'darts slots' }, ...[0, 1, 2].map(i => {
        const t = s.thrown[i], now = i === s.thrown.length;
        return t ? h('span', { className: 'given' }, D.label(t.hit), h('small', {}, 'visé ' + D.label(t.aim)))
          : h('span', { className: now ? 'free now' : 'free' }, now ? d || '?' : '');
      })));
      draw();
      return draw;
    }

    // Ce que laissent le triple et le simple de chaque cible
    function compare(s, a, mine) {
      const left = v => {
        const r = s.cur - v, dead = r < 2 || (s.k === 1 && s.cur <= 230 && !D.canFinish(r));
        return h('td', { className: dead ? 'dead' : '' }, r === 0 ? '0' : r < 2 ? 'bust' : String(r));
      };
      const row = d => h('tr', {}, h('th', {}, D.label(d)),
        d.m === 1 ? h('td', {}, '') : d.m === 2 ? h('td', {}, s.cur === D.value(d) ? 'fini' : String(s.cur - D.value(d))) : left(D.value(d)),
        left(d.n));
      const rows = [a.aim];
      if (mine && D.label(mine) !== D.label(a.aim)) rows.push(mine);
      const right = a.path ? words(a.path) : D.label(a.aim);
      return h('div', {}, h('div', {}, `reste ${s.cur}  →  ${right}`),
        a.path ? '' : h('table', {}, h('tr', { className: 'head' }, h('td', {}), h('td', {}, 'si triple'), h('td', {}, 'si simple')), ...rows.map(row)));
    }
    const story = s => [s.start, ...s.thrown.map(t => D.label(t.hit))].join('  ');
    function verdict(s, a, d) {
      return {
        detail: compare(s, a, d), best: [...C.hits(s), a.aim],
        asked: `${story(s)}  →  ${D.label(d)}`, solution: `reste ${s.cur}  →  ${a.path ? words(a.path) : D.label(a.aim)}`,
      };
    }

    // Viser la prochaine fléchette sur la cible
    function aim(s, after) {
      const draw = table(s, 'où viser ?'), a = C.advice(s.start, s.cur, s.k);
      let typed = '';
      board.svg.classList.add('active');
      controls.className = 'controls';
      controls.replaceChildren();
      pickDart = d => {
        draw(D.label(d));
        const ok = C.accepts(a, d, lv), v = verdict(s, a, d);
        if (after) after(d, v); else board.add(d);
        settle(ok, v);
      };
      onKey = e => {
        if (e.key === 'Backspace') typed = typed.slice(0, -1);
        else if (e.key === 'Enter') { const d = D.parse(typed); if (!d) return; e.preventDefault(); pickDart(d); return; }
        else if (/^[dtDT\d]$/.test(e.key) && typed.length < 3) typed += e.key.toUpperCase();
        else return;
        draw(typed);
        e.preventDefault();
      };
    }

    function duel(thrown, min) {
      const s = fresh(() => C.duel(lv, { thrown, min })), a = C.advice(s.start, s.cur, s.k);
      table(s, 'où viser ?');
      options({ list: s.options, good: s.good, className: 'two', render: D.label, result: d => verdict(s, a, d) });
    }

    function leave(thrown) {
      const s = fresh(() => C.leave(lv, thrown)), given = C.hits(s), points = s.cur - s.target, r = D.reach(points, s.k);
      build({
        score: s.start, target: s.target, visit: s.visit,
        slots: [...given, ...Array(s.k).fill(null)], aims: s.thrown.map(t => t.aim),
        best: [...given, ...r], solution: `marquer ${points} = ${words(r)}`,
      });
    }

    const KINDS = {
      aim: () => aim(fresh(() => C.situation({ thrown: [0, 1, 2, 2], min: 171, level: lv }))),
      aimMid: () => aim(fresh(() => C.situation({ thrown: [1, 2], level: lv, max: 300 }))),
      duel: () => duel([0, 1, 2, 2], 171),
      duelMid: () => duel([1, 2], 41),
      leave: () => leave([0]),
      leaveMid: () => leave([1, 2]),
      visit() {
        const s = fresh(C.goodVisit);
        open(s.start, 'quelle volée laisse un finish ?', s.visit);
        options({
          list: s.options, good: s.good, className: 'paths', render: spans,
          result: ds => ({ best: s.good, asked: `${s.start}  →  ${words(ds)}  →  ${s.start - D.sum(ds)}`, solution: `${words(s.good)}  →  ${s.start - D.sum(s.good)}` }),
        });
      },
      odd() {
        const q = C.oddOne();
        open(0, 'lequel n’a pas de finish ?');
        options({
          list: q.options, good: q.good, className: 'two tall', render: String,
          result: n => ({ asked: `${n} = ${words(D.route(n) || [])}`, solution: `${q.good} : pas de finish` }),
        });
      },
      left() {
        const s = fresh(() => ({ ...C.remaining(lv), hide: true }));
        table(s, 'combien reste-t-il ?');
        options({ list: s.options, good: s.good, className: 'two', render: String, result: n => ({ asked: `${story(s)}  →  ${n}`, solution: `reste ${s.cur}` }) });
      },
      still() {
        const s = fresh(() => C.still(lv)), r = D.route(s.cur, s.k);
        table(s, 'encore finissable ?');
        options({
          list: [true, false], good: s.answer, className: 'two yes', render: y => y ? 'Oui' : 'Non',
          result: () => ({ best: r && [...C.hits(s), ...r], asked: `${story(s)}  →  ?`, solution: r ? `reste ${s.cur} = ${words(r)}` : `reste ${s.cur} : impossible en ${s.k}` }),
        });
      },
      deviation() {
        const { score, aim, hit } = fresh(() => D.deviation(lv)), left = score - D.value(hit), rest = D.route(left, 2);
        build({ score, prompt: 'finir', slots: [hit, null, null], aims: [aim], best: [hit, ...rest], solution: `reste ${left} = ${words(rest)}` });
      },
      choice: choose,
      path: () => route(false),
      complete: () => route(true),
      two() {
        const { score } = fresh(() => {
          for (;;) { const score = D.rand([41, 61, 81][lv - 1], [70, 100, 110][lv - 1]); if (D.canFinish(score, 2)) return { score }; }
        });
        const best = D.route(score, 2);
        build({ score, prompt: 'en 2 fléchettes', slots: [null, null], best, solution: `${score} = ${words(best)}` });
      },
    };

    function route(hole) {
      const { score } = fresh(() => ({ score: D.finishScore(lv) })), best = D.route(score);
      const slots = hole ? best.slice() : [null, null, null];
      if (hole) slots[D.rand(0, slots.length - 1)] = null;
      build({ score, prompt: hole ? 'compléter' : 'finir', slots, best, solution: `${score} = ${words(best)}` });
    }

    /* Leg : chaque visée est jugée, puis la fléchette part avec sa dispersion */
    const leg = { visit: 2, start: 501, cur: 0, thrown: [] };
    function legStep() {
      if (leg.cur === 0 || done >= 60) return end();
      if (leg.thrown.length === 3) Object.assign(leg, { visit: leg.visit + 1, start: leg.cur, thrown: [] });
      const s = { visit: leg.visit, start: leg.start, cur: leg.cur, thrown: leg.thrown.slice(), k: 3 - leg.thrown.length };
      aim(s, (d, v) => {
        const hit = Strategie.throwAt(d), left = s.cur - D.value(hit);
        let end = left;
        leg.thrown.push({ aim: d, hit });
        if (left === 0 && hit.m === 2) leg.cur = 0;
        else if (left < 2) { Object.assign(leg, { visit: leg.visit + 1, cur: leg.start, thrown: [] }); end = 'bust'; }
        else leg.cur = left;
        board.add(hit);
        v.best = null;
        v.detail.append(h('div', { className: 'hitline' }, `touché ${D.label(hit)}  →  ${end === 0 && hit.m !== 2 ? 'bust' : end}`));
        bar.style.width = (501 - leg.cur) / 501 * 100 + '%';
      });
    }
    if (isLeg) { leg.start = leg.cur = 501 - C.visitScore(); }

    // Toutes les formes passent avant qu'une revienne
    let bag = [];
    function draw() {
      if (!bag.length) {
        const all = GAMES[id].kinds, before = play.kind;
        do bag = D.shuffle(all.slice()); while (bag[bag.length - 1] === before || bag.some((k, i) => k === bag[i + 1]));
      }
      return (play.kind = bag.pop());
    }

    // Évite de reposer deux fois de suite le même score
    function fresh(make) {
      let q;
      do q = make(); while ((q.score || q.start + '-' + q.cur) === last);
      last = q.score || q.start + '-' + q.cur;
      return q;
    }

    function step() {
      if (isLeg) return legStep();
      if (done === ROUND) return end();
      KINDS[draw()]();
    }

    function end() {
      stop();
      onKey = null;
      const key = bestKey(id, lv), old = store.get(key);
      const now = { ok: good, total: done, ms: Math.round(spent) }, rate = r => r.ok / r.total;
      const record = good > 0 && (!old || rate(now) > rate(old) || (rate(now) === rate(old) && now.ms < old.ms));
      if (record) store.set(key, now);
      const again = h('button', { type: 'button', className: 'main', onclick: () => play(id) }, 'Rejouer');
      app.className = 'end';
      app.replaceChildren(
        h('h1', {}, GAMES[id].name),
        h('div', { className: 'result' }, String(good), h('small', {}, '/' + done)),
        h('p', {}, clock(spent) + (record ? ' · record' : '')),
        missed.length ? h('ul', {}, ...missed.map(([q, a]) => h('li', {}, h('span', {}, q), h('b', {}, a)))) : '',
        h('div', { className: 'controls two' }, h('a', { href: '#' }, 'Menu'), again));
      again.focus({ preventScroll: true });
    }

    step();
  }

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && location.hash.length > 1) { location.hash = ''; return; }
    // Un bouton ou lien atteint au clavier garde sa touche Entrée
    if (e.key === 'Enter' && document.activeElement.matches(':focus-visible')) return;
    if (onKey) onKey(e);
  });

  function router() {
    stop(); stop = () => {}; onKey = null;
    const id = location.hash.slice(1);
    if (Object.hasOwn(GAMES, id)) play(id); else if (id === 'reperes') Reperes.show(app, average); else home();
    scrollTo(0, 0);
  }
  addEventListener('hashchange', router);
  router();
})();
