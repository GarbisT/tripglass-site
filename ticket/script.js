/* Tripglass — Draft C "Boarding pass"
   Split-flap boards, ticket reveals and a gentle zoom on the art break.
   Vanilla JS, no dependencies. Motion is skipped for prefers-reduced-motion. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CHARS = 'ABCDEFGHIJKLMNOPRSTUVWXYZ0123456789';

  /* ---------- Split-flap boards ---------- */
  function buildBoard(board) {
    var text = board.getAttribute('data-flap') || '';
    var wrap = document.createElement('span');
    wrap.className = 'flap';
    wrap.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      var tile = document.createElement('span');
      if (ch === ' ') {
        tile.className = 'tile tile--gap';
      } else {
        tile.className = 'tile';
        tile.setAttribute('data-c', ch);
        tile.textContent = reduce ? ch : '';
      }
      wrap.appendChild(tile);
    }
    board.appendChild(wrap);
  }

  function flipBoard(board) {
    if (board.__flipped) return;
    board.__flipped = true;
    var tiles = board.querySelectorAll('.tile[data-c]');
    if (reduce || !tiles.length || !tiles[0].animate) {
      tiles.forEach(function (t) { t.textContent = t.getAttribute('data-c'); });
      return;
    }
    tiles.forEach(function (t, i) {
      var finalChar = t.getAttribute('data-c');
      var seq = [CHARS.charAt(Math.random() * CHARS.length | 0), CHARS.charAt(Math.random() * CHARS.length | 0), finalChar];
      seq.forEach(function (c, k) {
        setTimeout(function () {
          t.textContent = c;
          t.animate(
            [{ transform: 'rotateX(-88deg)', opacity: 0.35 }, { transform: 'rotateX(0deg)', opacity: 1 }],
            { duration: 110, easing: 'cubic-bezier(.3,.7,.4,1)' }
          );
        }, i * 42 + k * 100);
      });
    });
  }

  var boards = document.querySelectorAll('.board[data-flap]');
  boards.forEach(buildBoard);

  /* ---------- Reveals ---------- */
  var revealables = document.querySelectorAll('.reveal, .reveal-soft');

  function land(el) {
    if (el.classList.contains('in')) return;
    el.classList.add('in');
    var b = el.querySelectorAll('.board[data-flap]');
    setTimeout(function () { b.forEach(flipBoard); }, reduce ? 0 : 260);
    setTimeout(function () { el.classList.add('settled'); }, reduce ? 0 : 1200);
  }

  if (reduce || !('IntersectionObserver' in window)) {
    revealables.forEach(land);
    boards.forEach(flipBoard);
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          land(e.target);
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    revealables.forEach(function (el) { io.observe(el); });

    // Boards that are not inside a revealing element still flip once in view.
    var bio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && !e.target.closest('.reveal, .reveal-soft')) {
          flipBoard(e.target);
          bio.unobserve(e.target);
        }
      });
    }, { threshold: 0.5 });
    boards.forEach(function (b) { bio.observe(b); });
  }

  /* ---------- Art break: a slow zoom anchored at the top edge,
     so the painted words always stay in frame ---------- */
  var art = document.querySelector('[data-parallax]');
  if (art && !reduce && 'IntersectionObserver' in window) {
    var img = art.querySelector('img');
    var ticking = false;
    var active = false;

    function update() {
      ticking = false;
      var r = art.getBoundingClientRect();
      var vh = window.innerHeight || 1;
      var p = (vh - r.top) / (vh + r.height);      // 0 entering, 1 leaving
      p = Math.max(0, Math.min(1, p));
      img.style.setProperty('--s', (1 + p * 0.07).toFixed(4));
    }
    function onScroll() {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }
    new IntersectionObserver(function (entries) {
      var on = entries[0].isIntersecting;
      if (on && !active) { window.addEventListener('scroll', onScroll, { passive: true }); update(); }
      if (!on && active) { window.removeEventListener('scroll', onScroll); }
      active = on;
    }).observe(art);
  }
})();
