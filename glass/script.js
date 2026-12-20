/* Tripglass draft B: Liquid Glass showcase.
   Plain progressive enhancement: the page reads fine without this file. */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var wide = window.matchMedia('(min-width: 760px)');
  var hasIO = 'IntersectionObserver' in window;

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  /* ---------- Scroll reveals ----------
     Only elements that start below the fold are hidden, so nothing flashes. */
  function setupReveals() {
    if (reduce.matches || !hasIO) return;

    doc.querySelectorAll('[data-stagger]').forEach(function (group) {
      var items = group.querySelectorAll('.reveal');
      items.forEach(function (el, i) { el.dataset.delay = String((i % 4) * 80); });
    });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var delay = +(el.dataset.delay || 0);
        if (delay) {
          el.style.transitionDelay = delay + 'ms';
          window.setTimeout(function () { el.style.transitionDelay = ''; }, delay + 1000);
        }
        el.classList.remove('pending');
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });

    var vh = window.innerHeight;
    doc.querySelectorAll('.reveal').forEach(function (el) {
      if (el.getBoundingClientRect().top > vh * 0.9) {
        el.classList.add('pending');
        io.observe(el);
      }
    });

    // Closing route line draws itself when it comes into view.
    var closing = doc.querySelector('.closing-route');
    if (closing && closing.getBoundingClientRect().top > vh) {
      closing.classList.add('await-draw');
      var io2 = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          closing.classList.remove('await-draw');
          io2.disconnect();
        }
      }, { threshold: 0.5 });
      io2.observe(closing);
    }
  }

  /* ---------- Scroll story: pinned phone follows the panels ---------- */
  function setupStory() {
    var stage = doc.querySelector('.story-stage');
    var panels = doc.querySelectorAll('.panel');
    if (!stage || !panels.length || !hasIO) return;
    var shots = stage.querySelectorAll('.shot');
    var dots = stage.querySelectorAll('.story-dots li');
    var current = -1;

    function setStep(i) {
      if (i === current) return;
      current = i;
      shots.forEach(function (s, n) { s.classList.toggle('is-active', n === i); });
      dots.forEach(function (d, n) {
        d.classList.toggle('is-active', n === i);
        d.classList.toggle('is-past', n < i);
      });
      panels.forEach(function (p, n) { p.classList.toggle('is-active', n === i); });
    }

    root.classList.add('js-story');
    setStep(0);

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setStep(+entry.target.dataset.step);
      });
    }, { rootMargin: '-46% 0px -53% 0px', threshold: 0 });
    panels.forEach(function (p) { io.observe(p); });
  }

  /* ---------- Hero parallax: pointer (desktop) + gentle scroll rise ---------- */
  function setupParallax() {
    var hero = doc.querySelector('.hero');
    var stage = doc.querySelector('.hero-stage');
    if (!hero || !stage || reduce.matches) return;

    var target = { x: 0, y: 0 };
    var now = { x: 0, y: 0 };
    var scrollRise = 0;
    var heroVisible = true;
    var raf = 0;

    function frame() {
      raf = 0;
      now.x += (target.x - now.x) * 0.08;
      now.y += (target.y - now.y) * 0.08;
      stage.style.setProperty('--mx', now.x.toFixed(3));
      stage.style.setProperty('--my', now.y.toFixed(3));
      stage.style.setProperty('--sy', scrollRise.toFixed(3));
      if (Math.abs(target.x - now.x) > 0.002 || Math.abs(target.y - now.y) > 0.002) kick();
    }
    function kick() { if (!raf) raf = window.requestAnimationFrame(frame); }

    if (finePointer.matches) {
      hero.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        target.x = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1);
        target.y = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1);
        kick();
      }, { passive: true });
      hero.addEventListener('pointerleave', function () { target.x = 0; target.y = 0; kick(); });
    }

    if (hasIO) {
      new IntersectionObserver(function (entries) { heroVisible = entries[0].isIntersecting; }).observe(hero);
    }
    function onScroll() {
      if (!heroVisible || !wide.matches) return;
      scrollRise = clamp(window.scrollY / window.innerHeight, 0, 1.2);
      kick();
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    wide.addEventListener && wide.addEventListener('change', function () { scrollRise = 0; onScroll(); kick(); });
    onScroll();
  }

  /* ---------- Privacy statement: words light up as you read down ---------- */
  function setupStatement() {
    var el = doc.querySelector('[data-words]');
    if (!el || reduce.matches) return;
    var text = el.textContent.trim();
    var words = text.split(/\s+/);
    el.textContent = '';
    // Screen readers get the sentence once; the word spans are visual only.
    var spoken = doc.createElement('span');
    spoken.className = 'visually-hidden';
    spoken.textContent = text;
    var visual = doc.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    el.appendChild(spoken);
    el.appendChild(visual);
    var spans = words.map(function (w, i) {
      var s = doc.createElement('span');
      s.className = 'w';
      s.textContent = w;
      visual.appendChild(s);
      if (i < words.length - 1) visual.appendChild(doc.createTextNode(' '));
      return s;
    });
    root.classList.add('js-words');

    var lit = -1;
    var ticking = false;
    function update() {
      ticking = false;
      var r = el.getBoundingClientRect();
      var vh = window.innerHeight;
      // 0 when the statement's top reaches 85% of the viewport, 1 when its bottom reaches 45%.
      var start = vh * 0.85;
      var end = vh * 0.45;
      var p = clamp((start - r.top) / (start - end + r.height), 0, 1);
      var n = Math.round(p * spans.length);
      if (n === lit) return;
      lit = n;
      spans.forEach(function (s, i) { s.classList.toggle('is-lit', i < n); });
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  setupReveals();
  setupStory();
  setupParallax();
  setupStatement();
})();
