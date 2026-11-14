// Landing page: stylised molecules drifting and reacting (thin-line canvas art).
// Diatomics A–B collide and exchange partners (AB + CD -> AC + BD); the new
// bond flashes gold. Spectators (benzene, water, CO2) just drift and bounce.
// Pauses when off-screen or in a background tab; static under reduced motion.
(function () {
  'use strict';

  var canvas = document.getElementById('molecule-canvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var BLUE = '#003d73', GOLD = '#c8a951';
  var LINE = 1.25;
  var BOND = 24;                       // diatomic bond length (px)
  var RAD = { A: 7.5, B: 4.5, O: 7, C: 0, H: 4, c: 6 };

  var W = 0, H = 0, dpr = 1, S = 1;
  var mols = [];
  var running = false, visible = false, last = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }

  // ---------------------------------------------------------------- builders
  function base(x, y) {
    var ang = rand(0, Math.PI * 2), sp = rand(14, 28);
    return {
      x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      a: rand(0, Math.PI * 2), va: rand(-0.35, 0.35),
      atoms: [], bonds: [], ring: 0, R: 16, diatomic: false,
      len: BOND, flash: 0, cool: rand(0.5, 2)
    };
  }
  function diatomic(x, y, k1, k2) {
    var m = base(x, y);
    m.diatomic = true;
    m.atoms = [{ k: k1, lx: -BOND / 2, ly: 0 }, { k: k2, lx: BOND / 2, ly: 0 }];
    m.bonds = [[0, 1, 1]];
    m.R = BOND / 2 + 8;
    return m;
  }
  function water(x, y) {
    var m = base(x, y), t = 52 * Math.PI / 180, L = 19;
    m.atoms = [{ k: 'O', lx: 0, ly: -4 },
               { k: 'H', lx: -Math.sin(t) * L, ly: Math.cos(t) * L - 4 },
               { k: 'H', lx: Math.sin(t) * L, ly: Math.cos(t) * L - 4 }];
    m.bonds = [[0, 1, 1], [0, 2, 1]];
    m.R = 20;
    return m;
  }
  function co2(x, y) {
    var m = base(x, y);
    m.atoms = [{ k: 'O', lx: -25, ly: 0 }, { k: 'c', lx: 0, ly: 0 }, { k: 'O', lx: 25, ly: 0 }];
    m.bonds = [[0, 1, 2], [1, 2, 2]];
    m.R = 32;
    return m;
  }
  function benzene(x, y) {
    var m = base(x, y), r = 20;
    for (var i = 0; i < 6; i++) {
      var t = i * Math.PI / 3 + Math.PI / 6;
      m.atoms.push({ k: 'C', lx: Math.cos(t) * r, ly: Math.sin(t) * r });
      m.bonds.push([i, (i + 1) % 6, 1]);
    }
    m.ring = 11.5;                     // aromatic circle
    m.R = 24;
    m.va *= 0.6;
    return m;
  }

  // ---------------------------------------------------------------- setup
  function populate() {
    mols = [];
    var area = W * H;
    var nDi = Math.max(6, Math.min(11, Math.round(area / 20000)));
    var makers = [benzene, water, co2];
    if (area > 160000) makers.push(water);
    var kinds = [['A', 'A'], ['B', 'B'], ['A', 'B']];
    for (var i = 0; i < nDi + makers.length; i++) {
      var m, tries = 0, x, y, ok;
      do {
        x = rand(40, W - 40); y = rand(40, H - 40); ok = true;
        for (var j = 0; j < mols.length; j++) {
          var dx = mols[j].x - x, dy = mols[j].y - y;
          if (dx * dx + dy * dy < 60 * 60) { ok = false; break; }
        }
      } while (!ok && ++tries < 40);
      if (i < makers.length) m = makers[i](x, y);
      else { var k = kinds[i % 3]; m = diatomic(x, y, k[0], k[1]); }
      mols.push(m);
    }
  }

  function resize() {
    var r = canvas.getBoundingClientRect();
    S = r.width > 420 ? 1.25 : 1;      // draw a bit larger on wide stages
    var nW = Math.max(1, r.width / S), nH = Math.max(1, r.height / S);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(nW * dpr);
    canvas.height = Math.round(nH * dpr);
    if (!mols.length || !W) { W = nW; H = nH; populate(); }
    else {
      mols.forEach(function (m) { m.x *= nW / W; m.y *= nH / H; });
      W = nW; H = nH;
    }
    draw();
  }

  // ---------------------------------------------------------------- physics
  function world(m) {
    var c = Math.cos(m.a), s = Math.sin(m.a);
    return m.atoms.map(function (at) {
      return { k: at.k, x: m.x + at.lx * c - at.ly * s, y: m.y + at.lx * s + at.ly * c };
    });
  }

  function react(i, j) {
    var m1 = mols[i], m2 = mols[j];
    var p = world(m1), q = world(m2);
    var d = function (u, v) { return Math.hypot(u.x - v.x, u.y - v.y); };
    var pairs = d(p[0], q[0]) + d(p[1], q[1]) < d(p[0], q[1]) + d(p[1], q[0])
      ? [[p[0], q[0]], [p[1], q[1]]] : [[p[0], q[1]], [p[1], q[0]]];
    var vx = (m1.vx + m2.vx) / 2, vy = (m1.vy + m2.vy) / 2;
    var prods = pairs.map(function (pr) {
      var n = diatomic((pr[0].x + pr[1].x) / 2, (pr[0].y + pr[1].y) / 2, pr[0].k, pr[1].k);
      n.a = Math.atan2(pr[1].y - pr[0].y, pr[1].x - pr[0].x);
      n.len = Math.max(8, d(pr[0], pr[1]));
      n.flash = 1;
      n.cool = 2.5;
      return n;
    });
    // push the two products apart
    var dx = prods[1].x - prods[0].x, dy = prods[1].y - prods[0].y;
    var L = Math.hypot(dx, dy) || 1, kick = rand(16, 26);
    prods[0].vx = vx - dx / L * kick; prods[0].vy = vy - dy / L * kick;
    prods[1].vx = vx + dx / L * kick; prods[1].vy = vy + dy / L * kick;
    mols[i] = prods[0];
    mols[j] = prods[1];
  }

  function step(dt) {
    var i, j, m;
    for (i = 0; i < mols.length; i++) {
      m = mols[i];
      m.x += m.vx * dt; m.y += m.vy * dt; m.a += m.va * dt;
      if (m.cool > 0) m.cool -= dt;
      if (m.flash > 0) m.flash = Math.max(0, m.flash - dt / 1.6);
      if (m.diatomic) {
        m.len += (BOND - m.len) * Math.min(1, dt * 3);
        m.atoms[0].lx = -m.len / 2; m.atoms[1].lx = m.len / 2;
      }
      var pad = 6;
      if (m.x < m.R + pad && m.vx < 0) m.vx = -m.vx;
      if (m.x > W - m.R - pad && m.vx > 0) m.vx = -m.vx;
      if (m.y < m.R + pad && m.vy < 0) m.vy = -m.vy;
      if (m.y > H - m.R - pad && m.vy > 0) m.vy = -m.vy;
      // keep speeds in a calm band
      var sp = Math.hypot(m.vx, m.vy);
      if (sp > 40) { m.vx *= 40 / sp; m.vy *= 40 / sp; }
      else if (sp < 10 && sp > 0) { m.vx *= 10 / sp; m.vy *= 10 / sp; }
    }
    for (i = 0; i < mols.length; i++) {
      for (j = i + 1; j < mols.length; j++) {
        var a = mols[i], b = mols[j];
        var dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy), min = a.R + b.R;
        if (dist >= min || dist === 0) continue;
        var nx = dx / dist, ny = dy / dist;
        var rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;                    // already separating
        if (a.diatomic && b.diatomic && a.cool <= 0 && b.cool <= 0 && Math.random() < 0.75) {
          react(i, j);
          continue;
        }
        a.vx -= rel * nx; a.vy -= rel * ny;        // equal-mass elastic bounce
        b.vx += rel * nx; b.vy += rel * ny;
        a.va += rand(-0.2, 0.2); b.va += rand(-0.2, 0.2);
        a.va = Math.max(-0.6, Math.min(0.6, a.va));
        b.va = Math.max(-0.6, Math.min(0.6, b.va));
      }
    }
  }

  // ---------------------------------------------------------------- drawing
  function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

  function drawMol(m) {
    var w = world(m), f = m.flash;
    ctx.lineWidth = LINE;
    // bonds
    m.bonds.forEach(function (b) {
      var p = w[b[0]], q = w[b[1]];
      var dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1;
      var ux = dx / L, uy = dy / L, r1 = RAD[p.k] + 2, r2 = RAD[q.k] + 2;
      if (L <= r1 + r2) return;
      var x1 = p.x + ux * r1, y1 = p.y + uy * r1, x2 = q.x - ux * r2, y2 = q.y - uy * r2;
      ctx.strokeStyle = BLUE; ctx.globalAlpha = 0.55;
      if (b[2] === 2) {
        var ox = -uy * 2.2, oy = ux * 2.2;
        line(x1 + ox, y1 + oy, x2 + ox, y2 + oy);
        line(x1 - ox, y1 - oy, x2 - ox, y2 - oy);
      } else line(x1, y1, x2, y2);
      if (f > 0) {                                  // freshly formed bond glows gold
        ctx.strokeStyle = GOLD; ctx.globalAlpha = f; ctx.lineWidth = LINE + 1.4 * f;
        line(x1, y1, x2, y2);
        ctx.lineWidth = LINE;
      }
    });
    if (m.ring) {
      ctx.strokeStyle = BLUE; ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.ring, 0, Math.PI * 2); ctx.stroke();
    }
    // atoms
    w.forEach(function (p) {
      var r = RAD[p.k];
      if (!r) return;
      ctx.strokeStyle = f > 0.05 ? GOLD : BLUE;
      ctx.globalAlpha = f > 0.05 ? 0.5 + 0.4 * f : 0.7;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      if (p.k === 'A' || p.k === 'c') {           // tiny nucleus dot to tell elements apart
        ctx.fillStyle = BLUE; ctx.globalAlpha = 0.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2); ctx.fill();
      }
    });
    // expanding ring where the reaction happened
    if (f > 0) {
      ctx.strokeStyle = GOLD; ctx.globalAlpha = f * 0.5;
      ctx.beginPath(); ctx.arc(m.x, m.y, 14 + (1 - f) * 34, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.setTransform(dpr * S, 0, 0, dpr * S, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    for (var i = 0; i < mols.length; i++) drawMol(mols[i]);
  }

  // ---------------------------------------------------------------- loop
  function frame(t) {
    if (!running) return;
    var dt = Math.min((t - last) / 1000, 0.05);
    last = t;
    step(dt);
    draw();
    requestAnimationFrame(frame);
  }
  function setRunning() {
    var want = !reduce && visible && !document.hidden;
    if (want && !running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    } else if (!want) running = false;
  }

  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting; setRunning();
    }).observe(canvas);
  } else { visible = true; setRunning(); }
  document.addEventListener('visibilitychange', setRunning);
}());
