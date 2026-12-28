// Vérifie la moyenne réelle de chaque joueur sur des legs simulés : node outils/simuler.js
const D = require('../darts.js'), S = require('../strategie.js'), V = require('../volees.js');
const LEGS = 8000;
for (const average of Object.keys(S.PLAYERS)) {
  S.use(average, V);
  const memo = {};
  let darts = 0;
  for (let i = 0; i < LEGS; i++) {
    let start = 501, cur = 501, k = 3;
    for (;;) {
      const aim = memo[[start, cur, k]] ??= S.advise(S.rank(start, cur, k)), hit = S.throwAt(aim);
      const left = cur - D.value(hit);
      darts++; k--;
      if (left === 0 && hit.m === 2) break;
      if (left < 2) { darts += k; cur = start; k = 3; continue; }
      cur = left;
      if (!k) { start = cur; k = 3; }
    }
  }
  console.log(average, '→', (501 * 3 * LEGS / darts).toFixed(1));
}
