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

test('tirages', () => {
  for (let l = 1; l <= 3; l++) for (let i = 0; i < 3000; i++) {
    const q = D.possible(l);
    assert.equal(D.canFinish(q.score, q.darts), q.answer);
    assert.ok(D.canFinish(D.finishScore(l)));
    const s = D.rand(8, 501);
    assert.ok(s - D.sum(D.safeVisit(s, l)) >= 2);
    for (const d of D.visit(l)) assert.deepEqual(D.parse(D.label(d)), d);
  }
});
