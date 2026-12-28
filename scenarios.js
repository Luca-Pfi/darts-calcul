/* Tirage des situations de jeu, sans dépendance au navigateur. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const D = node ? require('./darts.js') : root.Darts;
  const S = node ? require('./strategie.js') : root.Strategie;
  const { rand, pick, dart, value, label, sum, canFinish } = D;

  const TOLERANCE = [0, .06, .04, .03];
  const TRAPS = [0, .5, .7, .85];
  const VISITS = [41, 45, 60, 60, 81, 85, 85, 95, 100, 100, 100, 121, 125, 134, 140, 140, 180];
  const T20 = dart(20, 3);
  const same = (a, b) => label(a) === label(b);

  // Conseil pour la prochaine fléchette
  function advice(start, cur, k) {
    const ranked = S.rank(start, cur, k);
    const loss = d => ranked.find(r => same(r.aim, d)).loss;
    const usual = (D.route(cur, k) || [])[0];
    const aim = usual && loss(usual) <= .04 ? usual : S.advise(ranked);
    const left = cur - value(aim);
    const path = left === 0 ? [aim] : k > 1 && canFinish(left, k - 1) ? [aim, ...D.route(left, k - 1)] : null;
    return { aim, loss, usual, path };
  }
  const accepts = (a, d, level) => same(d, a.aim) || (!!a.usual && same(d, a.usual)) || a.loss(d) <= TOLERANCE[level];

  // Volées marquées : un meilleur joueur en rate moins
  let visits = VISITS;
  const use = average => { visits = VISITS.slice({ 80: 0, 90: 3, 100: 6 }[average]); };
  const visitScore = () => pick(visits);

  // Situation de match : on arrive à la volée `visit` avec `start`, `thrown` déjà jouées
  function situation({ thrown: wanted, min = 41, max = 461, level, trap = Math.random() < TRAPS[level] }) {
    for (let tries = 0; ; tries++) {
      const visit = rand(2, 5);
      let start = 501;
      for (let i = 1; i < visit; i++) start -= visitScore();
      const n = pick(wanted), thrown = [];
      if (start < 41) continue;
      let cur = start;
      for (let i = 0; i < n; i++) {
        const aim = cur > 180 && Math.random() < .8 ? T20 : advice(start, cur, 3 - i).aim;
        const hit = S.throwAt(aim);
        thrown.push({ aim, hit });
        cur -= value(hit);
        if (cur < 41 || !hit.n) break;
      }
      const k = 3 - n;
      if (thrown.length < n || cur < min || cur > max || thrown.some(t => !t.hit.n)) continue;
      // Piège : le T20 machinal est une erreur
      if (trap && tries < 400 && advice(start, cur, k).loss(T20) <= .05) continue;
      return { visit, start, thrown, cur, k };
    }
  }
  const hits = s => s.thrown.map(t => t.hit);

  // Quatre cibles, une seule bonne
  function duel(level, opts) {
    for (;;) {
      const s = situation({ level, ...opts }), a = advice(s.start, s.cur, s.k);
      const others = [T20, dart(19, 3), dart(18, 3), dart(17, 3), dart(16, 3), dart(25, 2), dart(20), dart(19), dart(a.aim.n)]
        .filter((d, i, l) => l.findIndex(x => same(x, d)) === i && value(d) <= s.cur - 2 && !accepts(a, d, 1));
      if (others.length < 3) continue;
      return { ...s, options: D.shuffle([a.aim, ...others.slice(0, 3)]), good: a.aim };
    }
  }

  // Laisser un score précis avec les fléchettes en main
  const LEAVES = [340, 320, 301, 280, 260, 240, 170, 167, 164, 161, 160, 150, 140, 130, 121, 120, 110, 100, 90, 80, 70, 60, 50, 40, 36, 32];
  function leave(level, thrown) {
    for (;;) {
      const s = situation({ thrown, level, trap: false, min: 61 });
      if (canFinish(s.cur, s.k)) continue;
      const list = LEAVES.filter(t => {
        const p = s.cur - t;
        return p >= [0, 7, 26, 60][s.k] && p <= 60 * s.k && D.reach(p, s.k);
      });
      if (list.length) return { ...s, target: pick(list.slice(0, 1 + level * 3)) };
    }
  }

  // Quatre volées, une seule laisse un finish
  function goodVisit() {
    for (;;) {
      const s = situation({ thrown: [0], min: 185, max: 340, level: 1, trap: false });
      const throwOne = () => pick([T20, dart(20), dart(5), dart(1), dart(19, 3), dart(19), dart(7), dart(3), dart(18, 3), dart(18), dart(17, 3), dart(17), dart(25)]);
      const good = [], bad = [];
      for (let i = 0; i < 400 && (good.length < 1 || bad.length < 3); i++) {
        const ds = [throwOne(), throwOne(), throwOne()].sort((a, b) => value(b) - value(a)), left = s.start - sum(ds);
        const known = [...good, ...bad].some(x => sum(x) === sum(ds));
        if (known || left > 195 || left < 100) continue;
        if (canFinish(left)) { if (!good.length) good.push(ds); } else if (bad.length < 3) bad.push(ds);
      }
      if (good.length && bad.length === 3) return { ...s, good: good[0], options: D.shuffle([good[0], ...bad]) };
    }
  }

  // Un seul reste sans finish parmi quatre
  function oddOne() {
    const bad = pick([159, 162, 163, 165, 166, 168, 169]), ok = [];
    while (ok.length < 3) {
      const s = rand(151, 170);
      if (canFinish(s) && !ok.includes(s)) ok.push(s);
    }
    return { good: bad, options: D.shuffle([bad, ...ok]) };
  }

  // Reste en pleine volée : les erreurs classiques comme fausses réponses
  function remaining(level) {
    const s = situation({ thrown: [1, 2], level, trap: false });
    const wrong = new Set();
    for (const d of [10, -10, 1, -1, 20, -20, 2, -2, 40]) if (s.cur + d > 1) wrong.add(s.cur + d);
    return { ...s, good: s.cur, options: D.shuffle([s.cur, ...D.shuffle([...wrong]).slice(0, 3)]) };
  }

  // Encore finissable dans la volée ? Autant de oui que de non
  function still(level) {
    const answer = Math.random() < .5;
    for (;;) {
      const s = situation({ thrown: [1, 1, 2], level, trap: false, max: s2(level) });
      if (s.k === 1 && s.cur > 60) continue;
      if (canFinish(s.cur, s.k) === answer) return { ...s, answer };
    }
  }
  const s2 = level => [0, 125, 120, 116][level];

  const api = { use, visitScore, advice, accepts, situation, hits, duel, leave, goodVisit, oddOne, remaining, still };
  if (node) module.exports = api; else root.Scenarios = api;
})(this);
