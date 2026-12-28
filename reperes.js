/* Page de repères : règles de placement et tableaux de routes. */
(function (root) {
  'use strict';
  const D = Darts, C = Scenarios;
  const words = ds => ds.map(D.label).join('  ');
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  const RULES = [
    ['Au-dessus de 350, marque.', '350 = 180 + 170 : le plus haut score finissable en deux volées.'],
    ['Termine ta volée sur un finish.', '170 au maximum. Jamais 169, 168, 166, 165, 163, 162 ni 159.'],
    ['Avant la dernière fléchette, regarde ce que laissent le triple et le simple.', '189  :  T20 → 129, mais 20 → 169, sans finish\n189  :  T19 → 132, et 19 → 170'],
    ['T20 par défaut, avec deux exceptions sur la dernière fléchette.', 'T19 à 179, 183, 186, 189\nT18 à 182, 185, 188'],
    ['À 230 avec une fléchette, le T20 laisse 170.', 'Au-dessus, plus de finish à la volée suivante.'],
    ['Avec deux fléchettes, 110 au maximum.', 'Impossible : 109, 108, 106, 105, 103, 102, 99.'],
    ['Simple au lieu du triple : recalcule avant de relancer.', '96, 20 touché  →  76 = T20 D8\n121, 20 touché  →  101 = T17 Bull'],
    ['Laisse 40 ou 32.', '40 → 20 → 10\n32 → 16 → 8 → 4 → 2 : un simple touché laisse encore un double.'],
    ['Score impair : un simple impair d’abord.', '57 = 17 D20\n45 = 13 D16'],
    ['De 61 à 65, le 25 ouvre un double.', '61 → 25 → D18\n65 → 25 → D20'],
    ['Bust : tu reviens au score du début de la volée.', 'Il faut finir sur un double. Laisser 1 est un bust.'],
  ];

  // Chaque tuile : score, ligne de texte, fléchettes à montrer
  const TABS = {
    'Règles': null,
    '2 fléchettes': {
      lead: 'De 41 à 110.',
      tiles: () => range(41, 110).reverse().map(s => { const r = D.route(s, 2); return [s, r ? words(r) : '—', r]; }),
    },
    '3 fléchettes': {
      lead: 'De 99 à 170, quand deux ne suffisent pas.',
      tiles: () => range(99, 170).reverse().filter(s => !D.canFinish(s, 2)).map(s => { const r = D.route(s); return [s, r ? words(r) : '—', r]; }),
    },
    'Dernière fléchette': {
      lead: 'Moyenne {m}. Il reste une fléchette : où viser, puis ce que laissent le triple et le simple.',
      tiles: () => range(171, 230).map(s => {
        const a = C.advice(s, s, 1).aim, show = n => D.canFinish(n) ? n : '—';
        return [s, `${D.label(a)}\n${show(s - D.value(a))} / ${show(s - a.n)}`, [a]];
      }),
    },
    'Simple touché': {
      lead: 'Trois fléchettes, le premier triple devient un simple : la suite.',
      tiles: () => range(61, 130).filter(s => D.route(s)[0].m === 3).map(s => {
        const n = D.route(s)[0].n, left = s - n, r = D.route(left, 2);
        const a = r ? r : [C.advice(s, left, 2).aim];
        return [s, `${n} → ${left}\n${words(a)}${r ? '' : '  …'}`, [D.dart(n), ...a]];
      }),
    },
  };

  function el(tag, props, ...kids) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  }

  function show(app, average) {
    const board = Board.create(), side = el('div', { className: 'side' }, board.svg);
    const content = el('section', { className: 'content' }), tabs = el('nav', { className: 'tabs' });
    function open(name) {
      [...tabs.children].forEach(b => b.setAttribute('aria-pressed', String(b.textContent === name)));
      board.clear();
      side.classList.toggle('idle', !TABS[name]);
      if (!TABS[name]) {
        content.replaceChildren(el('ul', { className: 'rules' }, ...RULES.map(([a, b]) => el('li', {}, el('b', {}, a), el('span', {}, b)))));
        return;
      }
      const tiles = el('div', { className: 'tiles' }, ...TABS[name].tiles().map(([s, text, ds]) => {
        const b = el('button', { type: 'button', className: ds ? '' : 'none' }, String(s), el('span', {}, text));
        b.setAttribute('aria-pressed', 'false');
        b.onclick = () => {
          tiles.querySelectorAll('[aria-pressed=true]').forEach(x => x.setAttribute('aria-pressed', 'false'));
          b.setAttribute('aria-pressed', 'true');
          board.show(ds || []);
        };
        return b;
      }));
      content.replaceChildren(el('p', { className: 'lead' }, TABS[name].lead.replace('{m}', average)), tiles);
    }
    tabs.append(...Object.keys(TABS).map(n => el('button', { type: 'button', onclick: () => open(n) }, n)));
    const back = el('a', { href: '#', className: 'back' }, '←');
    back.setAttribute('aria-label', 'Retour');
    app.className = 'ref-page';
    app.replaceChildren(el('header', {}, back, el('h1', {}, 'Repères')), tabs, content, side);
    open('Règles');
  }
  root.Reperes = { show };
})(this);
