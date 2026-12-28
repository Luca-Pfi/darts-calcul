const test = require('node:test');
const assert = require('node:assert');
const D = require('../darts.js');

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

test('préparation : la cible est atteignable', () => {
  for (let l = 1; l <= 3; l++) for (let i = 0; i < 1000; i++) {
    const q = D.setup(l), r = D.reach(q.score - q.target);
    assert.ok(q.score > 170 && r.length <= 3);
    assert.equal(D.judge(q.score, r, q.target), 'win');
  }
});
