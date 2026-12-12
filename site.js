// Shared script for every page. Source of truth: `node tools/inline.mjs` minifies it
// into each page's <script id="js"> block.
(() => {
  const root = document.documentElement;

  // Theme: dark by default, remembered between visits
  const btn = document.getElementById('theme'), meta = document.querySelector('meta[name=theme-color]');
  const paint = () => {
    const light = root.dataset.theme === 'light';
    if (btn) btn.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
    if (meta) meta.content = light ? '#f4f6fa' : '#0a0c10';
  };
  paint();
  if (btn) btn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
    paint();
  });

  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll('.reveal, .sig').forEach(el => el.classList.add('in'));
    return;
  }

  // Animations run only while their block is on screen
  const live = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('live', e.isIntersecting)));
  document.querySelectorAll('.anim, .foot').forEach(el => live.observe(el));

  // Reveal on scroll; the footer signature writes itself in once
  const items = document.querySelectorAll('.reveal, .sig');
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -6% 0px' });
  items.forEach(el => io.observe(el));
  let tick = 0;
  addEventListener('scroll', () => {
    if (tick) return;
    tick = requestAnimationFrame(() => {
      tick = 0;
      items.forEach(el => {
        if (!el.classList.contains('in') && el.getBoundingClientRect().top < innerHeight) { el.classList.add('in'); io.unobserve(el); }
      });
    });
  }, { passive: true });

  // Signal board: a packet runs the traces and lights one path through the network
  const board = document.querySelector('.board');
  if (!board) return;
  const NS = 'http://www.w3.org/2000/svg', layers = [3, 5, 5, 2];
  const pts = layers.map((n, i) => Array.from({ length: n }, (_, j) => [340 + i * 60, 70 + 160 / (n + 1) * (j + 1)]));
  const gE = board.querySelector('#nn .edges'), gN = board.querySelector('#nn .nodes'), nodes = [], edges = [];
  const mk = (t, a) => { const el = document.createElementNS(NS, t); for (const k in a) el.setAttribute(k, a[k]); return el; };
  pts.forEach((col, i) => {
    nodes[i] = []; edges[i] = [];
    if (i) pts[i - 1].forEach((a, ai) => col.forEach((b, bi) => {
      const l = mk('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'edge' });
      l.dataset.a = ai; l.dataset.b = bi; gE.appendChild(l); edges[i].push(l);
    }));
  });
  pts.forEach((col, i) => col.forEach(p => { const c = mk('rect', { x: p[0] - 6, y: p[1] - 6, width: 12, height: 12, class: 'node' }); gN.appendChild(c); nodes[i].push(c); }));
  // Packets move along the right-angled traces with transforms only
  const runs = [[[244, 135], [290, 135], [290, 160], [330, 160]], [[520, 190], [520, 270], [280, 270], [280, 332]]];
  const frames = path => {
    const seg = path.slice(1).map((p, i) => Math.abs(p[0] - path[i][0]) + Math.abs(p[1] - path[i][1]));
    const total = seg.reduce((a, b) => a + b, 0); let run = 0;
    return path.map((p, i) => { if (i) run += seg[i - 1]; return { transform: `translate(${p[0]}px,${p[1]}px)`, offset: run / total, opacity: i === 0 || i === path.length - 1 ? 0 : 1 }; });
  };
  const pkts = [...board.querySelectorAll('.pkt')];
  let busy = false;
  const pass = () => {
    if (busy) return; busy = true;
    const pick = layers.map(n => Math.floor(Math.random() * n));
    board.querySelectorAll('#nn .on, #nn .hot').forEach(e => e.classList.remove('on', 'hot'));
    pkts.forEach((p, i) => p.animate(frames(runs[i]), { duration: 900, delay: i ? 1100 : 0, easing: 'linear', fill: 'both' }));
    layers.forEach((n, i) => setTimeout(() => {
      nodes[i][pick[i]].classList.add('on');
      if (i) edges[i].forEach(l => { if (+l.dataset.a === pick[i - 1] && +l.dataset.b === pick[i]) l.classList.add('hot'); });
      if (i === layers.length - 1) setTimeout(() => { busy = false; }, 500);
    }, 250 + 260 * i));
  };
  let timer;
  board.addEventListener('pointerdown', pass);
  new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting) { pass(); timer = setInterval(pass, 2600); } }).observe(board);
})();
