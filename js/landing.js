// Landing page: reveal-on-scroll, hero parallax, section dots.
// Plain JS, no dependencies. Respects prefers-reduced-motion.
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  // ---- Reveal on scroll ----------------------------------------------------
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));

  // Stagger siblings inside the same panel.
  document.querySelectorAll('.panel').forEach(function (panel) {
    panel.querySelectorAll('[data-reveal]').forEach(function (el, i) {
      el.style.setProperty('--reveal-delay', Math.min(i * 0.09, 0.5) + 's');
    });
  });

  if (reduce || !hasIO) {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          revealIO.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealEls.forEach(function (el) { revealIO.observe(el); });
  }

  // ---- Section dots: highlight the panel in view ---------------------------
  var dots = {};
  document.querySelectorAll('.panel-dots a').forEach(function (a) {
    dots[a.getAttribute('href').slice(1)] = a;
  });
  if (hasIO) {
    var dotIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        Object.keys(dots).forEach(function (id) {
          var on = id === e.target.id;
          dots[id].classList.toggle('is-active', on);
          if (on) dots[id].setAttribute('aria-current', 'true');
          else dots[id].removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    document.querySelectorAll('.panel[id]').forEach(function (p) { dotIO.observe(p); });
  }

  if (reduce) return;

  // ---- Parallax: hero fade/drift + decorative numerals ---------------------
  var hero = document.querySelector('.panel--hero');
  var nums = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
  var ticking = false;

  function update() {
    ticking = false;
    var vh = window.innerHeight;
    if (hero) {
      var p = Math.min(Math.max(window.scrollY / (hero.offsetHeight || vh), 0), 1);
      hero.style.setProperty('--hero-p', p.toFixed(4));
    }
    nums.forEach(function (el) {
      var r = el.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var speed = parseFloat(el.getAttribute('data-parallax')) || 0.15;
      var offset = (r.top + r.height / 2 - vh / 2) * speed;
      el.style.transform = 'translate3d(0,' + offset.toFixed(1) + 'px,0)';
    });
  }
  function onScroll() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
}());
