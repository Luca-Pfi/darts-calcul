// Régénère volees.js : node outils/calculer.js
const fs = require('node:fs'), path = require('node:path');
const V = require('../strategie.js').solve().map(v => +v.toFixed(4));
fs.writeFileSync(path.join(__dirname, '../volees.js'),
  `/* Généré par outils/calculer.js : volées moyennes pour finir depuis chaque score. */
var VOLEES = [${V.join(',')}];
if (typeof module !== 'undefined') module.exports = VOLEES;
`);
