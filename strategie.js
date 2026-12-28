/* Où viser ? Compare les cibles selon le nombre moyen de volées pour finir le leg. */
(function (root) {
  'use strict';
  const D = typeof module !== 'undefined' ? require('./darts.js') : root.Darts;
  const MISS = { n: 0, m: 0 };
  // Commencer une volée sans finish possible laisse une volée libre à l'adversaire
  const NO_FINISH = .3;

  // Joueur amateur correct : ce que touche une fléchette selon la cible visée
  function outcomes(aim) {
    if (aim.n === 25) {
      const [b, o] = aim.m === 2 ? [.2, .35] : [.12, .45];
      return [[b, D.dart(25, 2)], [o, D.dart(25)], ...D.ORDER.map(n => [(1 - b - o) / 20, D.dart(n)])];
    }
    const i = D.ORDER.indexOf(aim.n), a = D.ORDER[(i + 1) % 20], b = D.ORDER[(i + 19) % 20], n = aim.n;
    const near = (p, m) => [[p, D.dart(a, m)], [p, D.dart(b, m)]];
    if (aim.m === 3) return [[.3, D.dart(n, 3)], [.5, D.dart(n)], ...near(.07, 1), ...near(.03, 3)];
    if (aim.m === 2) return [[.3, D.dart(n, 2)], [.25, D.dart(n)], [.37, MISS], ...near(.03, 2), ...near(.01, 1)];
    return [[.9, D.dart(n)], [.02, D.dart(n, 3)], [.02, D.dart(n, 2)], ...near(.03, 1)];
  }
  const TABLE = D.ALL.map(aim => ({ aim, out: outcomes(aim).map(([p, d]) => [p, D.value(d), d.m === 2, d]) }));

  // V[s] : volées restantes en moyenne en début de volée. Renvoie le coût d'une visée.
  function visitCost(V, start) {
    const memo = [null, new Map(), new Map(), new Map()];
    const after = (cur, k) => k === 0 ? V[cur] : best(cur, k);
    function cost(t, cur, k) {
      let c = 0;
      for (const [p, v, dbl] of t.out) {
        const left = cur - v;
        c += p * (left === 0 && dbl ? 0 : left < 2 ? V[start] : after(left, k - 1));
      }
      return c;
    }
    function best(cur, k) {
      let m = memo[k].get(cur);
      if (m === undefined) {
        m = Infinity;
        for (const t of TABLE) { const c = cost(t, cur, k); if (c < m) m = c; }
        memo[k].set(cur, m);
      }
      return m;
    }
    return { cost, best };
  }

  function solve() {
    const V = [0, 0];
    for (let s = 2; s <= 501; s++) {
      V[s] = V[s - 1] || 5;
      for (let i = 0; i < 60; i++) {
        const next = 1 + (D.canFinish(s) ? 0 : NO_FINISH) + visitCost(V, s).best(s, 3), d = Math.abs(next - V[s]);
        V[s] = next;
        if (d < 1e-5) break;
      }
    }
    return V;
  }

  let values = typeof module !== 'undefined' ? null : root.VOLEES;
  const load = v => { values = v; };

  // Cibles classées ; `loss` = volées perdues par rapport à la meilleure
  function rank(start, cur, k) {
    const q = visitCost(values, start);
    const list = TABLE.map(t => ({ aim: t.aim, c: q.cost(t, cur, k) })).sort((a, b) => a.c - b.c);
    return list.map(x => ({ aim: x.aim, loss: x.c - list[0].c }));
  }

  // La cible à conseiller : la meilleure, T20 en cas de quasi-égalité, sans cible exotique
  const odd = d => d.n === 20 && d.m === 3 ? -.03 : d.n === 25 ? .01 : d.m === 3 && d.n < 14 ? .04 : 0;
  const advise = ranked => ranked.reduce((a, b) => b.loss + odd(b.aim) < a.loss + odd(a.aim) ? b : a).aim;

  function throwAt(aim) {
    let r = Math.random();
    const out = TABLE.find(t => D.label(t.aim) === D.label(aim)).out;
    for (const o of out) if ((r -= o[0]) <= 0) return o[3];
    return out[0][3];
  }

  const api = { MISS, solve, load, rank, advise, throwAt };
  if (typeof module !== 'undefined') module.exports = api; else root.Strategie = api;
})(this);
