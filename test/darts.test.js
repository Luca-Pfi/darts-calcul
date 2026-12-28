const test = require('node:test');
const assert = require('node:assert');
const D = require('../darts.js');
const S = require('../strategie.js');
const V = require('../volees.js');
S.use(80, V);
const C = require('../scenarios.js');

test('scores finissables', () => {
  const no = [];
  for (let s = 2; s <= 170; s++) if (!D.canFinish(s)) no.push(s);
  assert.deepEqual(no, [159, 162, 163, 165, 166, 168, 169]);
  assert.ok(!D.canFinish(1) && !D.canFinish(171));
  assert.ok(D.canFinish(110, 2) && !D.canFinish(109, 2) && D.canFinish(50, 1) && !D.canFinish(42, 1));
});

test('chaque finish proposé est valide', () => {
  for (let k = 1; k <= 3; k++) for (let s = 2; s <= 170; s++) {
    const r = D.route(s, k);
    assert.equal(!!r, D.canFinish(s, k));
    if (!r) continue;
    assert.ok(r.length <= k, `${s} en ${k}`);
    assert.equal(D.judge(s, r), 'win', `${s} : ${r.map(D.label)}`);
  }
});

test('double out', () => {
  const j = (s, ...ds) => D.judge(s, ds.map(D.parse));
  assert.equal(j(40, '20', '20'), 'bust');
  assert.equal(j(40, 'D20'), 'win');
  assert.equal(j(50, 'Bull'), 'win');
  assert.equal(j(25, '25'), 'bust');
  assert.equal(j(21, '20'), 'bust');
  assert.equal(j(100, '20', '20', '20'), 'short');
  assert.equal(j(100, 'T20'), 'open');
});

test('déviation : toujours fermable avec les deux fléchettes restantes', () => {
  for (let l = 1; l <= 3; l++) for (let i = 0; i < 2000; i++) {
    const q = D.deviation(l), left = q.score - D.value(q.hit);
    assert.equal(D.judge(q.score, [q.hit, ...D.route(left, 2)]), 'win');
  }
});

test('choix : un seul chemin juste sur quatre', () => {
  for (let l = 1; l <= 3; l++) for (let i = 0; i < 2000; i++) {
    const q = D.choices(l);
    assert.equal(q.options.length, 4);
    assert.deepEqual(q.options.filter(o => D.judge(q.score, o) === 'win'), [q.good]);
  }
});

test('règles de placement retrouvées avec une fléchette en main', () => {
  for (const average of [80, 90, 100]) {
    S.use(average, V);
    const aim = s => D.label(C.advice(s, s, 1).aim);
    for (const s of [179, 183, 186, 189]) assert.equal(aim(s), 'T19');
    for (const s of [182, 185, 188]) assert.equal(aim(s), 'T18');
    for (let s = 171; s <= 230; s++) if (![179, 183, 186, 189, 182, 185, 188].includes(s)) assert.equal(aim(s), 'T20', String(s));
  }
});

test('situations cohérentes', () => {
  for (const average of [80, 90, 100]) for (let l = 1; l <= 3; l++) for (let i = 0; i < 25; i++) {
    if (!i) { S.use(average, V); C.use(average); }
    const s = C.situation({ thrown: [0, 1, 2], level: l });
    assert.equal(s.start - D.sum(C.hits(s)), s.cur);
    assert.equal(s.k, 3 - s.thrown.length);
    const d = C.duel(l, { thrown: [1, 2] }), a = C.advice(d.start, d.cur, d.k);
    assert.equal(d.options.length, 4);
    assert.equal(d.options.filter(o => C.accepts(a, o, l)).length, 1);
    const v = C.leave(l, [0, 1, 2]);
    assert.ok(D.reach(v.cur - v.target, v.k).length <= v.k);
    const g = C.goodVisit();
    assert.deepEqual(g.options.filter(o => D.canFinish(g.start - D.sum(o))), [g.good]);
    const o = C.oddOne();
    assert.deepEqual(o.options.filter(x => !D.canFinish(x)), [o.good]);
    const r = C.remaining(l);
    assert.equal(new Set(r.options).size, 4);
    const y = C.still(l);
    assert.equal(D.canFinish(y.cur, y.k), y.answer);
  }
});
