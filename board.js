/* Cible SVG. Les anneaux double et triple sont élargis pour rester faciles à toucher. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const R = { bull: 15, outer: 32, t0: 88, t1: 111, d0: 146, d1: 170, num: 185, edge: 199 };

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.append(e);
    return e;
  }
  const at = (r, deg) => {
    const a = (deg - 90) * Math.PI / 180;
    return [r * Math.cos(a), r * Math.sin(a)];
  };
  const pt = (r, deg) => at(r, deg).map(v => v.toFixed(2)).join(' ');
  const wedge = (a, b, c) =>
    `M${pt(b, c - 9)}A${b} ${b} 0 0 1 ${pt(b, c + 9)}L${pt(a, c + 9)}A${a} ${a} 0 0 0 ${pt(a, c - 9)}Z`;

  function create(onPick) {
    const svg = el('svg', { viewBox: '-200 -200 400 400', preserveAspectRatio: 'xMidYMin meet', class: 'board', role: 'img', 'aria-label': 'Cible' });
    el('circle', { r: R.edge, class: 'edge' }, svg);
    const seg = (d, shape, attrs) => {
      const e = el(shape, attrs, svg);
      e.classList.add('seg');
      if (onPick) e.addEventListener('click', () => onPick(d));
    };
    Darts.ORDER.forEach((n, i) => {
      const c = i * 18, odd = i % 2;
      const single = odd ? 'light' : 'dark', ring = odd ? 'green' : 'red';
      seg(Darts.dart(n), 'path', { d: wedge(R.outer, R.t0, c), class: single });
      seg(Darts.dart(n, 3), 'path', { d: wedge(R.t0, R.t1, c), class: ring });
      seg(Darts.dart(n), 'path', { d: wedge(R.t1, R.d0, c), class: single });
      seg(Darts.dart(n, 2), 'path', { d: wedge(R.d0, R.d1, c), class: ring });
      const [x, y] = at(R.num, c);
      el('text', { x, y, class: 'num' }, svg).textContent = n;
    });
    seg(Darts.dart(25), 'circle', { r: R.outer, class: 'green' });
    seg(Darts.dart(25, 2), 'circle', { r: R.bull, class: 'red' });

    const layer = el('g', { class: 'hits' }, svg);
    let placed = [];

    function spot(d) {
      const between = (a, b) => a + Math.random() * (b - a);
      if (d.n === 25) return d.m === 2 ? at(between(0, 7), between(0, 360)) : at(23.5, between(0, 360));
      const [a, b] = d.m === 3 ? [R.t0 + 9, R.t1 - 9] : d.m === 2 ? [R.d0 + 9, R.d1 - 9]
        : Math.random() < .6 ? [R.t1 + 10, R.d0 - 10] : [58, R.t0 - 10];
      return at(between(a, b), Darts.ORDER.indexOf(d.n) * 18 + between(-5, 5));
    }
    function add(d, delay = 0) {
      if (!d.n) return;   // hors cible
      // Évite que deux fléchettes se recouvrent
      let best, far = -1;
      for (let i = 0; i < 30; i++) {
        const p = spot(d);
        const gap = Math.min(99, ...placed.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])));
        if (gap > far) { best = p; far = gap; }
        if (far > 16) break;
      }
      placed.push(best);
      const g = el('g', { transform: `translate(${best[0]} ${best[1]})` }, layer);
      el('circle', { r: 7, class: 'hit', style: `animation-delay:${delay}ms` }, g);
    }
    return {
      svg,
      show(ds) { this.clear(); ds.forEach((d, i) => add(d, i * 110)); },
      add,
      undo() { placed.pop(); if (layer.lastChild) layer.lastChild.remove(); },
      clear() { placed = []; layer.replaceChildren(); },
    };
  }
  root.Board = { create };
})(this);
