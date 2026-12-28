(function () {
  'use strict';
  const D = Darts, app = document.getElementById('app');
  const ROUND = 10;

  const GAMES = {
    chemin: { name: 'Chemin', hint: '96 → ?' },
    choix: { name: 'Choix', hint: '96 → 1 chemin sur 4' },
    complete: { name: 'Compléter', hint: '121 → T20 ? D14' },
    deviation: { name: 'Déviation', hint: '96 → 20 → ?' },
    preparer: { name: 'Préparer', hint: '201 → laisser 40' },
  };

  /* Mémoire locale (le site marche aussi sans) */
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('501:' + k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('501:' + k, JSON.stringify(v)); } catch { /* indisponible */ } },
  };
  let level = [1, 2, 3].includes(store.get('level')) ? store.get('level') : 1;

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
    const levels = h('div', { className: 'levels', role: 'group', 'aria-label': 'Niveau' });
    function fill() {
      levels.replaceChildren(h('span', {}, 'Niveau'), ...[1, 2, 3].map(l => h('button', {
        type: 'button', 'aria-pressed': String(l === level),
        onclick() { level = l; store.set('level', l); fill(); levels.querySelectorAll('button')[l - 1].focus(); },
      }, String(l))));
      list.replaceChildren(...Object.entries(GAMES).map(([id, g]) => {
        const best = store.get(`best:${id}:${level}`);
        return h('a', { href: '#' + id },
          h('b', {}, g.name), h('span', { className: 'hint' }, g.hint),
          h('span', { className: 'best' }, best ? `${best.ok}/${best.total} · ${clock(best.ms)}` : ''));
      }));
    }
    fill();
    const board = Board.create();
    board.svg.setAttribute('aria-hidden', 'true');
    board.show([D.dart(20, 3), D.dart(20, 3), D.dart(25, 2)]);
    app.className = 'home';
    app.replaceChildren(
      h('div', { className: 'menu' }, h('h1', {}, '501 ', h('small', {}, 'double out')), levels, list),
      h('div', { className: 'art' }, board.svg));
  }

  /* ---------- Exercice ---------- */
  function play(id) {
    const lv = level;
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

    function open(score, target) {
      panel.dataset.state = '';
      note.textContent = '';
      board.clear();
      ask.replaceChildren(h('div', { className: 'big' }, String(score)),
        target ? h('div', { className: 'with' }, `laisser ${target}`) : '');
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
      bar.style.width = done / ROUND * 100 + '%';
      panel.dataset.state = ok ? 'ok' : 'ko';
      next = () => { next = null; clearTimeout(timer); step(); };
      if (ok) {
        controls.querySelectorAll('button').forEach(b => { b.disabled = true; });
        // Chemin valable mais différent : on laisse le temps de lire le classique
        if (q.usual) note.textContent = 'Classique : ' + q.usual;
        timer = setTimeout(next, q.usual ? 2200 : 800);
      } else {
        note.textContent = q.solution;
        const go = h('button', { type: 'button', className: 'main', onclick: () => next && next() }, 'Suivant');
        controls.className = 'controls';
        controls.replaceChildren(go);
        go.focus({ preventScroll: true });
        timer = setTimeout(() => board.show(q.best), 700);
      }
    }

    /* Chemin à tracer sur la cible.
       slots : fléchettes imposées, null = à trouver */
    function build({ score, target = 0, slots = [null, null, null], best, solution }) {
      open(score, target);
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
            d ? D.label(d) : i === holes[at] ? typed || '?' : ''))));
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

    function choose() {
      const q = fresh(() => D.choices(lv));
      open(q.score);
      reply.className = 'reply';
      reply.replaceChildren();
      const say = i => {
        const ds = q.options[i], ok = ds === q.good;
        controls.querySelectorAll('button').forEach((b, k) => { if (k !== i) b.classList.add('off'); });
        if (ok) board.show(ds);
        else reply.replaceChildren(h('div', { className: 'darts slots' }, ...ds.map(d => h('span', {}, D.label(d)))));
        settle(ok, { best: q.good, solution: `${q.score} = ${words(q.good)}`, asked: `${q.score}  →  ${words(ds)}` });
      };
      controls.className = 'controls paths';
      controls.replaceChildren(...q.options.map((ds, i) =>
        h('button', { type: 'button', 'aria-label': words(ds), onclick: () => say(i) }, ...ds.map(d => h('span', {}, D.label(d))))));
      onKey = e => {
        if (!/^[1-4]$/.test(e.key)) return;
        say(e.key - 1);
        e.preventDefault();
      };
    }

    // Évite de reposer deux fois de suite le même score
    function fresh(make) {
      let q;
      do q = make(); while (q.score === last);
      last = q.score;
      return q;
    }

    function step() {
      if (done === ROUND) return end();
      if (id === 'choix') return choose();
      if (id === 'deviation') {
        const { score, hit } = fresh(() => D.deviation(lv)), left = score - D.value(hit), rest = D.route(left, 2);
        return build({ score, slots: [hit, null, null], best: [hit, ...rest], solution: `reste ${left} = ${words(rest)}` });
      }
      if (id === 'preparer') {
        const { score, target } = fresh(() => D.setup(lv)), best = D.reach(score - target);
        return build({ score, target, best, solution: `marquer ${score - target} = ${words(best)}` });
      }
      const { score } = fresh(() => ({ score: D.finishScore(lv) })), best = D.route(score);
      const slots = id === 'complete' ? best.slice() : [null, null, null];
      if (id === 'complete') slots[D.rand(0, slots.length - 1)] = null;
      build({ score, slots, best, solution: `${score} = ${words(best)}` });
    }

    function end() {
      stop();
      onKey = null;
      const key = `best:${id}:${lv}`, old = store.get(key);
      const now = { ok: good, total: done, ms: Math.round(spent) };
      const record = good > 0 && (!old || good > old.ok || (good === old.ok && now.ms < old.ms));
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
    if (Object.hasOwn(GAMES, id)) play(id); else home();
    scrollTo(0, 0);
  }
  addEventListener('hashchange', router);
  router();
})();
