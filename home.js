/* Tripglass — Draft A “Golden hour”
   1. A single curved route line through every stop, drawn as you scroll.
   2. Reveals for cards and devices as they enter the view.
   3. A soft parallax on the hero painting.
   All motion is off when the visitor prefers reduced motion. */
(() => {
  'use strict';

  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const narrowMQ = matchMedia('(max-width: 959px)');
  let reduce = reduceMQ.matches;

  const journey = document.querySelector('.journey');
  const svg = journey && journey.querySelector('.route');
  const ghost = svg && svg.querySelector('.route-ghost');
  const line = svg && svg.querySelector('.route-line');
  const head = svg && svg.querySelector('.route-head');
  const grad = svg && svg.querySelector('#routeGrad');
  const nodes = journey ? [...journey.querySelectorAll('.node')] : [];
  const heroImg = document.querySelector('.hero-img');
  const hero = document.querySelector('.hero');
  const nav = document.querySelector('.nav');

  /* ---------- Route line ---------- */
  let total = 0;
  let table = [];          // [length, x, y] samples along the path, y increasing
  let nodeY = [];

  function buildRoute() {
    if (!svg || nodes.length < 2) return;
    const box = journey.getBoundingClientRect();
    const w = journey.clientWidth;
    const h = journey.offsetHeight;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const pts = nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
    });
    nodeY = pts.map((p) => p.y);

    // Snake between the stops: both control points of a segment sit on the same side,
    // alternating each segment, so the curve stays smooth through every node and its
    // widest swing is 0.75 × amp — inside the empty lane.
    const amp = narrowMQ.matches ? 10 : 70;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const dy = b.y - a.y;
      const s = (i % 2 ? 1 : -1) * amp;
      d += ` C ${(a.x + s).toFixed(1)} ${(a.y + dy * 0.32).toFixed(1)}, ${(b.x + s).toFixed(1)} ${(b.y - dy * 0.32).toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    }
    ghost.setAttribute('d', d);
    line.setAttribute('d', d);

    if (grad) {
      grad.setAttribute('gradientUnits', 'userSpaceOnUse');
      grad.setAttribute('x1', '0'); grad.setAttribute('y1', String(pts[0].y));
      grad.setAttribute('x2', '0'); grad.setAttribute('y2', String(pts[pts.length - 1].y));
    }

    total = line.getTotalLength();
    line.style.strokeDasharray = `${total} ${total}`;

    const steps = Math.max(240, Math.round(total / 6));
    table = new Array(steps + 1);
    for (let i = 0; i <= steps; i++) {
      const l = (total * i) / steps;
      const p = line.getPointAtLength(l);
      table[i] = [l, p.x, p.y];
    }
    head.setAttribute('r', narrowMQ.matches ? '5' : '7');
    update();
  }

  // Length along the path at which it reaches a given y (binary search on the samples).
  function sampleAtY(y) {
    if (!table.length) return [0, 0, 0];
    if (y <= table[0][2]) return table[0];
    const last = table[table.length - 1];
    if (y >= last[2]) return last;
    let lo = 0;
    let hi = table.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (table[mid][2] < y) lo = mid; else hi = mid;
    }
    const a = table[lo];
    const b = table[hi];
    const t = (y - a[2]) / (b[2] - a[2] || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, y];
  }

  function update() {
    if (!svg || !total) return;
    if (reduce) {
      line.style.strokeDashoffset = '0';
      nodes.forEach((n) => n.classList.add('is-reached'));
      return;
    }
    const top = journey.getBoundingClientRect().top;
    const target = window.innerHeight * 0.62 - top;      // the traveller sits a little below mid-screen
    const [len, x, y] = sampleAtY(target);
    line.style.strokeDashoffset = String(total - len);
    const started = target > nodeY[0];
    head.style.opacity = started && len < total - 0.5 ? '1' : '0';
    head.setAttribute('cx', x.toFixed(1));
    head.setAttribute('cy', y.toFixed(1));
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].classList.toggle('is-reached', target >= nodeY[i] - 1);
    }
  }

  /* ---------- Hero parallax + nav ---------- */
  function onScrollVisuals() {
    const y = window.scrollY;
    if (nav) nav.classList.toggle('scrolled', y > 40);
    if (!heroImg || !hero) return;
    if (reduce) { heroImg.style.transform = ''; return; }
    const hh = hero.offsetHeight;
    if (y > hh * 1.2) return;
    heroImg.style.transform = `translate3d(0, ${(y * 0.08).toFixed(1)}px, 0)`;
  }

  /* ---------- Scheduling ---------- */
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      update();
      onScrollVisuals();
    });
  }

  let resizeTimer = 0;
  function scheduleBuild() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => requestAnimationFrame(buildRoute), 80);
  }

  /* ---------- Reveals ---------- */
  function setupReveals() {
    const items = document.querySelectorAll('.reveal');
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach((el) => io.observe(el));
  }

  /* ---------- Start ---------- */
  setupReveals();
  buildRoute();
  onScrollVisuals();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', scheduleBuild);
  window.addEventListener('load', buildRoute);
  if ('ResizeObserver' in window && journey) new ResizeObserver(scheduleBuild).observe(journey);
  narrowMQ.addEventListener('change', scheduleBuild);
  reduceMQ.addEventListener('change', (e) => {
    reduce = e.matches;
    if (reduce) document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
    update();
    onScrollVisuals();
  });
})();
