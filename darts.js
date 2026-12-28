/* Règles et tirages : aucune dépendance au navigateur. */
(function (root) {
  'use strict';

  const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

  // Une fléchette : { n: secteur (25 = bull), m: multiplicateur }
  const dart = (n, m = 1) => ({ n, m });
  const value = d => d.n * d.m;
  const sum = ds => ds.reduce((t, d) => t + value(d), 0);
  const label = d => d.n === 25 ? (d.m === 2 ? 'Bull' : '25') : ['', 'D', 'T'][d.m - 1] + d.n;

  function parse(text) {
    const t = text.trim().toUpperCase();
    if (t === 'BULL' || t === 'B' || t === '50' || t === 'D25') return dart(25, 2);
    const x = /^([SDT]?)(\d{1,2})$/.exec(t);
    if (!x) return null;
    const n = +x[2], m = { '': 1, S: 1, D: 2, T: 3 }[x[1]];
    if (n === 25) return m === 1 ? dart(25) : null;
    return n >= 1 && n <= 20 ? dart(n, m) : null;
  }

  const ALL = [dart(25), dart(25, 2)];
  for (let n = 1; n <= 20; n++) ALL.push(dart(n), dart(n, 2), dart(n, 3));
  const DOUBLES = ALL.filter(d => d.m === 2);

  // Scores finissables en 1, 2 et 3 fléchettes au plus
  const CAN = [null, new Set(DOUBLES.map(value))];
  for (let k = 2; k <= 3; k++) {
    CAN[k] = new Set(CAN[k - 1]);
    for (const s of CAN[k - 1]) for (const d of ALL) CAN[k].add(s + value(d));
  }
  const canFinish = (score, darts = 3) => CAN[darts].has(score);

  // Finishs conseillés (les scores pairs jusqu'à 40 se ferment en un double)
  const ROUTES = {};
  `170 T20 T20 Bull|167 T20 T19 Bull|164 T20 T18 Bull|161 T20 T17 Bull|160 T20 T20 D20|158 T20 T20 D19
157 T20 T19 D20|156 T20 T20 D18|155 T20 T19 D19|154 T20 T18 D20|153 T20 T19 D18|152 T20 T20 D16|151 T20 T17 D20
150 T20 T18 D18|149 T20 T19 D16|148 T20 T20 D14|147 T20 T17 D18|146 T20 T18 D16|145 T20 T15 D20|144 T20 T20 D12
143 T20 T17 D16|142 T20 T14 D20|141 T20 T19 D12|140 T20 T20 D10|139 T20 T13 D20|138 T20 T18 D12|137 T20 T19 D10
136 T20 T20 D8|135 T20 T17 D12|134 T20 T14 D16|133 T20 T19 D8|132 T20 T16 D12|131 T20 T13 D16|130 T20 T18 D8
129 T19 T16 D12|128 T18 T14 D16|127 T20 T17 D8|126 T19 T19 D6|125 T18 T13 D16|124 T20 T16 D8|123 T19 T16 D9
122 T18 T18 D7|121 T20 T11 D14|120 T20 20 D20|119 T19 T12 D13|118 T20 18 D20|117 T20 17 D20|116 T20 16 D20
115 T20 15 D20|114 T20 14 D20|113 T20 13 D20|112 T20 20 D16|111 T20 19 D16|110 T20 18 D16|109 T20 17 D16
108 T20 16 D16|107 T19 18 D16|106 T20 14 D16|105 T20 13 D16|104 T18 18 D16|103 T19 14 D16|102 T20 10 D16
101 T17 18 D16|100 T20 D20|99 T19 10 D16|98 T20 D19|97 T19 D20|96 T20 D18|95 T19 D19|94 T18 D20|93 T19 D18
92 T20 D16|91 T17 D20|90 T20 D15|89 T19 D16|88 T20 D14|87 T17 D18|86 T18 D16|85 T15 D20|84 T20 D12|83 T17 D16
82 T14 D20|81 T19 D12|80 T20 D10|79 T19 D11|78 T18 D12|77 T19 D10|76 T20 D8|75 T17 D12|74 T14 D16|73 T19 D8
72 T16 D12|71 T13 D16|70 T18 D8|69 T19 D6|68 T20 D4|67 T17 D8|66 T10 D18|65 T19 D4|64 T16 D8|63 T13 D12
62 T10 D16|61 T15 D8|60 20 D20|59 19 D20|58 18 D20|57 17 D20|56 16 D20|55 15 D20|54 14 D20|53 13 D20|52 12 D20
51 11 D20|50 10 D20|49 17 D16|48 16 D16|47 15 D16|46 6 D20|45 13 D16|44 12 D16|43 3 D20|42 10 D16|41 9 D16
39 7 D16|37 5 D16|35 3 D16|33 1 D16|31 15 D8|29 13 D8|27 11 D8|25 9 D8|23 7 D8|21 5 D8|19 3 D8|17 1 D8|15 7 D4
13 5 D4|11 3 D4|9 1 D4|7 3 D2|5 1 D2|3 1 D1`.split(/[|\n]/).forEach(r => {
    const [s, ...ds] = r.trim().split(' ');
    ROUTES[s] = ds.map(parse);
  });
  for (let n = 1; n <= 20; n++) ROUTES[n * 2] = [dart(n, 2)];

  // Finish en `darts` fléchettes au plus, ou null
  function route(score, darts = 3) {
    if (!canFinish(score, darts)) return null;
    if (ROUTES[score].length <= darts) return ROUTES[score];
    if (darts === 1) return [DOUBLES.find(d => value(d) === score)];
    for (const first of [...ALL].sort((a, b) => value(b) - value(a))) {
      const last = DOUBLES.find(d => value(d) === score - value(first));
      if (last) return [first, last];
    }
  }

  // État d'un chemin en cours : 'open' | 'win' | 'bust' | 'short'
  // target > 0 : il faut laisser exactement ce score au lieu de fermer
  function judge(score, ds, target = 0) {
    const left = score - sum(ds);
    if (target) return left === target ? 'win' : left < target ? 'bust' : ds.length === 3 ? 'short' : 'open';
    if (left === 0 && ds.length && ds[ds.length - 1].m === 2) return 'win';
    if (left < 2) return 'bust';
    return ds.length === 3 ? 'short' : 'open';
  }

  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = list => list[rand(0, list.length - 1)];

  function range(a, b, keep) {
    const out = [];
    for (let i = a; i <= b; i++) if (keep(i)) out.push(i);
    return out;
  }
  const shuffle = list => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = rand(0, i);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };

  const finishScore = level =>
    pick(range(...[[41, 80], [81, 120], [121, 170]][level - 1], s => canFinish(s)));

  // La première fléchette rate sa cible : simple au lieu du triple, ou secteur voisin
  function deviation(level) {
    for (;;) {
      const score = finishScore(level), plan = route(score)[0];
      if (plan.n === 25) continue;
      const i = ORDER.indexOf(plan.n), near = [ORDER[(i + 1) % 20], ORDER[(i + 19) % 20]];
      const hits = [dart(near[0]), dart(near[1])];
      if (plan.m === 3) hits.push(dart(plan.n), dart(plan.n), dart(near[0], 3), dart(near[1], 3));
      else hits.push(dart(plan.n, 3), dart(plan.n, 2));
      const ok = hits.filter(d => canFinish(score - value(d), 2));
      if (ok.length) return { score, hit: pick(ok) };
    }
  }

  // Un seul chemin juste ; les autres tombent à côté ou ne ferment pas sur un double
  function choices(level) {
    const score = finishScore(level), good = route(score);
    const text = ds => ds.map(label).join(' '), seen = new Set([text(good)]), wrong = [];
    const keep = ds => {
      if (judge(score, ds) === 'win' || seen.has(text(ds))) return;
      seen.add(text(ds)); wrong.push(ds);
    };
    if (good[0].m !== 2) keep([good[good.length - 1], ...good.slice(1, -1), good[0]]);
    while (wrong.length < 3) {
      const ds = good.slice(), k = rand(0, ds.length - 1), d = ds[k];
      const n = (d.n === 25 ? 20 : d.n) + pick([-3, -2, -1, 1, 2, 3]);
      if (n < 1 || n > 20) continue;
      ds[k] = dart(n, d.m);
      keep(ds);
    }
    return { score, good, options: shuffle([good, ...wrong]) };
  }

  // Trois fléchettes au plus pour marquer exactement `points`, sans viser de double si possible
  const SAFE = ALL.filter(d => d.m !== 2).sort((a, b) => value(b) - value(a));
  const ANY = [...SAFE, ...DOUBLES];
  function reach(points, darts = 3) {
    const go = (left, n, list) => {
      for (const d of list) {
        if (n === 1 ? value(d) === left : value(d) < left) {
          const rest = n === 1 ? [] : go(left - value(d), n - 1, list);
          if (rest) return [d, ...rest];
        }
      }
      return null;
    };
    for (const list of [SAFE, ANY]) for (let n = 1; n <= darts; n++) {
      const r = go(points, n, list);
      if (r) return r;
    }
    return null;
  }

  // Score trop haut pour fermer : quel chemin pour laisser `target` ?
  function setup(level) {
    const target = pick([[100, 120], [60, 80], [40, 32, 36, 24]][level - 1]);
    const max = [220, 230, target + 180][level - 1];
    return { target, score: pick(range(171, max, s => reach(s - target))) };
  }

  const api = { ORDER, ALL, dart, value, sum, label, parse, canFinish, route, judge, rand, pick, finishScore, deviation, choices, reach, setup };
  if (typeof module !== 'undefined') module.exports = api; else root.Darts = api;
})(this);
