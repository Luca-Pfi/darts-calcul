// Régénère volees.js : node outils/calculer.js
const fs = require('node:fs'), path = require('node:path');
const S = require('../strategie.js');
const lines = Object.keys(S.PLAYERS).map(a => {
  S.use(a);
  return `  ${a}: [${S.solve().map(v => +v.toFixed(4)).join(',')}],`;
});
fs.writeFileSync(path.join(__dirname, '../volees.js'),
  `/* Généré par outils/calculer.js : volées pour finir depuis chaque score, selon la moyenne. */
var VOLEES = {
${lines.join('\n')}
};
if (typeof module !== 'undefined') module.exports = VOLEES;
`);
