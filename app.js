(function () {
  'use strict';
  const D = Darts, app = document.getElementById('app');
  const ROUND = 10;

  const GAMES = {
    volee: { name: 'Volée', hint: 'T20 + 5 + 20' },
    reste: { name: 'Reste', hint: '341 − 85' },
    finish: { name: 'Finish', hint: '96 = T20 D18' },
    possible: { name: 'Possible ?', hint: '159 en 3' },
    leg: { name: 'Leg complet', hint: '501 → 0' },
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
    const isLeg = id === 'leg';
    let done = 0, good = 0, spent = 0, since = 0, score = 501;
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

    function open() {
      panel.dataset.state = '';
      board.svg.classList.remove('active');
      note.textContent = '';
      pickDart = () => {};
      live = true; since = performance.now();
    }

    // Fin d'une question : enchaîne seul si c'est juste, attend sinon
    function settle(ok, solution, question, then) {
      spent = elapsed(); live = false;
      pickDart = () => {};
      board.svg.classList.remove('active');
      done++;
      if (ok) good++; else missed.push([question, solution]);
      bar.style.width = (isLeg ? (501 - score) / 501 : done / ROUND) * 100 + '%';
      panel.dataset.state = ok ? 'ok' : 'ko';
      next = () => { next = null; clearTimeout(timer); then(); };
      if (ok) {
        onKey = null;
        controls.querySelectorAll('button').forEach(b => { b.disabled = true; });
        timer = setTimeout(next, 750);
      } else {
        note.textContent = solution;
        const go = h('button', { type: 'button', className: 'main', onclick: () => next && next() }, 'Suivant');
        controls.className = 'controls';
        controls.replaceChildren(go);
        go.focus({ preventScroll: true });
        onKey = null;   // Entrée agit sur le bouton, qui a le focus
      }
    }

    /* Réponse chiffrée */
    function number(answer, solution, question, then) {
      let typed = '';
      const draw = () => {
        reply.textContent = typed || '?';
        reply.classList.toggle('empty', !typed);
        ok.disabled = !typed;
      };
      const press = k => {
        if (k === 'ok') { if (typed) settle(+typed === answer, solution, question, then); return; }
        if (k === 'del') typed = typed.slice(0, -1);
        else if (typed.length < 3) typed = String(+(typed + k));
        draw();
      };
      const key = (k, text, aria) => h('button', { type: 'button', 'aria-label': aria || text, onclick: () => press(k) }, text);
      const ok = key('ok', 'OK');
      ok.classList.add('main');
      controls.className = 'controls pad';
      controls.replaceChildren(...'123456789'.split('').map(k => key(k, k)), key('del', '⌫', 'Effacer'), key('0', '0'), ok);
      onKey = e => {
        if (/^\d$/.test(e.key)) press(e.key);
        else if (e.key === 'Backspace') press('del');
        else if (e.key === 'Enter') press('ok');
        else return;
        e.preventDefault();
      };
      draw();
    }

    const dartsLine = ds => h('div', { className: 'darts' }, ...ds.map(d => h('span', {}, D.label(d))));
    const big = n => h('div', { className: 'big' }, String(n));

    function volee() {
      open();
      const ds = D.visit(lv), total = D.sum(ds);
      board.show(ds);
      ask.replaceChildren(lv < 3 ? dartsLine(ds) : '');
      number(total, `${ds.map(D.value).join(' + ')} = ${total}`, words(ds), step);
    }

    function reste(from, then) {
      open();
      const ds = D.safeVisit(from, lv), hit = D.sum(ds), left = from - hit;
      board.show(ds);
      ask.replaceChildren(big(from), lv < 3 ? dartsLine(ds) : '');
      if (isLeg) score = left;
      number(left, `${from} − ${hit} = ${left}`, `${from}  −  ${words(ds)}`, then);
    }

    function finish(from, then) {
      open();
      board.clear();
      board.svg.classList.add('active');
      const ds = [];
      let typed = '';
      ask.replaceChildren(big(from));
      reply.classList.remove('empty');
      const undo = h('button', { type: 'button', onclick: () => back() }, 'Annuler');
      controls.className = 'controls';
      controls.replaceChildren(undo);
      const draw = () => {
        reply.replaceChildren(h('div', { className: 'darts slots' }, ...[0, 1, 2].map(i =>
          h('span', { className: ds[i] ? '' : 'free' }, ds[i] ? D.label(ds[i]) : i === ds.length ? typed : ''))));
        undo.disabled = !ds.length;
      };
      const back = () => { if (ds.length) { ds.pop(); board.undo(); draw(); } };
      pickDart = d => {
        typed = '';
        ds.push(d); board.add(d); draw();
        const state = D.judge(from, ds);
        if (state === 'open') return;
        const ok = state === 'win', best = D.route(from);
        if (isLeg) score = 0;
        settle(ok, `${from} = ${words(best)}`, `${from}  →  ${words(ds)}`, then);
        if (!ok) timer = setTimeout(() => board.show(best), 700);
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

    function possible() {
      open();
      board.clear();
      const q = D.possible(lv), best = D.route(q.score, q.darts);
      ask.replaceChildren(big(q.score), h('div', { className: 'with' }, `en ${q.darts} fléchette${q.darts > 1 ? 's' : ''}`));
      reply.classList.remove('empty');
      reply.textContent = '';
      const say = yes => {
        reply.textContent = yes ? 'Oui' : 'Non';
        settle(yes === q.answer, best ? `${q.score} = ${words(best)}` : `${q.score} : impossible en ${q.darts}`, `${q.score} en ${q.darts}`, step);
        if (best) { board.show(best); note.textContent = `${q.score} = ${words(best)}`; }
      };
      controls.className = 'controls two';
      controls.replaceChildren(
        h('button', { type: 'button', onclick: () => say(false) }, 'Non'),
        h('button', { type: 'button', onclick: () => say(true) }, 'Oui'));
      onKey = e => {
        const k = e.key.toLowerCase();
        if (k === 'o' || k === 'arrowright') say(true);
        else if (k === 'n' || k === 'arrowleft') say(false);
        else return;
        e.preventDefault();
      };
    }

    // Évite de reposer deux fois de suite le même score
    function fresh(make) {
      let s;
      do s = make(); while (s === last);
      return (last = s);
    }

    function step() {
      if (isLeg) {
        if (score === 0) return end();
        return D.canFinish(score) ? finish(score, step) : reste(score, step);
      }
      if (done === ROUND) return end();
      if (id === 'volee') volee();
      else if (id === 'reste') reste(fresh(() => D.rand(lv === 1 ? 101 : 182, 501)), step);
      else if (id === 'finish') finish(fresh(() => D.finishScore(lv)), step);
      else possible();
    }

    function end() {
      stop();
      onKey = null;
      const key = `best:${id}:${lv}`, old = store.get(key);
      const rate = r => r.ok / r.total;
      const now = { ok: good, total: done, ms: Math.round(spent) };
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
    if (Object.hasOwn(GAMES, id)) play(id); else home();
    scrollTo(0, 0);
  }
  addEventListener('hashchange', router);
  router();
})();
