// Landing page: phenol in water with a Grotthuss-type proton relay.
// Thin-line canvas drawing. The phenol O–H proton hops onto a hydrogen-bonded
// wire of water molecules; each water passes on a *different* proton to the
// next one (hydronium "+" travels along the wire), then the relay runs back
// and phenol is reprotonated. Bulk water jiggles around it.
// Pauses when off-screen or in a background tab; static under reduced motion.
(function () {
  'use strict';

  var canvas = document.getElementById('molecule-canvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var BLUE = '#003d73', GOLD = '#c8a951';
  var REF = 440;               // composition is laid out in a REF x REF box
  var OH = 15;                 // O–H bond length (centre to centre)
  var R_O = 6.5, R_H = 3.8;
  var DEG = Math.PI / 180;

  // Hydrogen-bonded wire: index 0 = phenol O, 1..n = water O (reference coords)
  var WIRE = [[128, 250], [182, 220], [236, 240], [290, 206], [344, 226]];
  var N = WIRE.length - 1;     // number of hops

  // Timeline (seconds)
  var T_CALM = 2.2, T_HOP = 0.75, T_GAP = 0.35, T_HOLD = 1.8;
  var seq = [], cycle = 0;
  (function buildTimeline() {
    var t = T_CALM, k;
    for (k = 0; k < N; k++) { seq.push({ k: k, to: 1, t0: t }); t += T_HOP + T_GAP; }
    t += T_HOLD;
    for (k = N - 1; k >= 0; k--) { seq.push({ k: k, to: 0, t0: t }); t += T_HOP + T_GAP; }
    cycle = t + T_HOLD;
  }());

  var W = 0, H = 0, dpr = 1, S = 1, RW = REF, RH = REF, DX = 0, DY = 0;
  var bulk = [], phase = [];
  var running = false, visible = false, t0 = 0, tNow = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function rot(v, a) { var c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; }
  function unit(a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L]; }
  function add(p, v, k) { return [p[0] + v[0] * k, p[1] + v[1] * k]; }
  function ease(x) { return x * x * (3 - 2 * x); }

  // ---------------------------------------------------------------- setup
  function setup() {
    phase = WIRE.map(function () { return [rand(0, 6.3), rand(0, 6.3), rand(1.3, 2.1), rand(1.1, 1.9)]; });
    bulk = [];
    var avoid = WIRE.map(function (p) { return [p[0] + DX, p[1] + DY]; });
    var ph = phenolGeom(avoid[0], unit(avoid[0], avoid[1]));
    avoid = avoid.concat(ph.ring, [ph.c]);
    var target = Math.round(RW * RH / (REF * REF) * 21);
    var tries = 0;
    while (bulk.length < target && tries++ < 3000) {
      var p = [rand(10, RW - 10), rand(10, RH - 10)], ok = true, i;
      for (i = 0; i < avoid.length && ok; i++) if (Math.hypot(p[0] - avoid[i][0], p[1] - avoid[i][1]) < 40) ok = false;
      for (i = 0; i < bulk.length && ok; i++) if (Math.hypot(p[0] - bulk[i].x, p[1] - bulk[i].y) < 41) ok = false;
      if (ok) bulk.push({ x: p[0], y: p[1], a: rand(0, 6.3), va: rand(-0.25, 0.25),
                          ph: [rand(0, 6.3), rand(0, 6.3)], w: [rand(0.25, 0.5), rand(0.25, 0.5)] });
    }
  }

  function resize() {
    var r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    S = Math.min(W, H) / REF * (W < 500 ? 1.3 : 1.42);
    RW = W / S; RH = H / S;
    DX = (RW - REF) / 2; DY = (RH - REF) / 2;
    setup();
    draw();
  }

  // ---------------------------------------------------------------- state
  // s[k] in [0,1]: bridge proton k sits on O_k (0) or has hopped to O_{k+1} (1)
  function hopState(t) {
    var s = [], k;
    for (k = 0; k < N; k++) s.push(0);
    var tc = t % cycle;
    for (var i = 0; i < seq.length; i++) {
      var e = seq[i];
      if (tc < e.t0) break;
      var from = 1 - e.to;
      s[e.k] = tc >= e.t0 + T_HOP ? e.to : from + (e.to - from) * ease((tc - e.t0) / T_HOP);
    }
    return s;
  }

  function wirePos(t) {
    return WIRE.map(function (p, i) {
      var q = phase[i], A = 2.2;
      return [p[0] + DX + A * Math.sin(t * q[2] + q[0]), p[1] + DY + A * Math.cos(t * q[3] + q[1])];
    });
  }

  function phenolGeom(o, u0) {
    var dC = rot(u0, 122 * DEG);              // C–O–H angle ~ 110–120°
    var c = add(o, dC, 23);                   // ipso carbon
    var R = 21, centre = add(c, dC, R);
    var th0 = Math.atan2(-dC[1], -dC[0]);
    var ring = [];
    for (var k = 0; k < 6; k++) ring.push([centre[0] + R * Math.cos(th0 + k * 60 * DEG), centre[1] + R * Math.sin(th0 + k * 60 * DEG)]);
    return { c: c, centre: centre, ring: ring };
  }

  // ---------------------------------------------------------------- drawing
  function seg(a, b, ra, rb, dashed) {
    var u = unit(a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L <= ra + rb + 1) return;
    ctx.setLineDash(dashed ? [2 / S, 3 / S] : []);
    ctx.beginPath();
    ctx.moveTo(a[0] + u[0] * ra, a[1] + u[1] * ra);
    ctx.lineTo(b[0] - u[0] * rb, b[1] - u[1] * rb);
    ctx.stroke();
  }
  function circle(p, r) { ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.stroke(); }
  function sign(p, plus, alpha) {
    if (alpha < 0.02) return;
    var L = 3.2;
    ctx.globalAlpha = alpha; ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6 / S; ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(p[0] - L, p[1]); ctx.lineTo(p[0] + L, p[1]);
    if (plus) { ctx.moveTo(p[0], p[1] - L); ctx.lineTo(p[0], p[1] + L); }
    ctx.stroke();
    ctx.lineWidth = 1.2 / S;
  }

  function drawWater(o, hs, alpha) {
    ctx.strokeStyle = BLUE; ctx.globalAlpha = alpha;
    circle(o, R_O);
    hs.forEach(function (h) { circle(h, R_H); seg(o, h, R_O, R_H, false); });
  }

  function draw() {
    var t = tNow;
    ctx.setTransform(dpr * S, 0, 0, dpr * S, 0, 0);
    ctx.clearRect(0, 0, RW, RH);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.2 / S;

    var O = wirePos(t), s = hopState(t), k, i;

    // ---- bulk water
    var bulkO = [], bulkH = [];
    bulk.forEach(function (b) {
      var o = [b.x + 8 * Math.sin(t * b.w[0] + b.ph[0]), b.y + 8 * Math.cos(t * b.w[1] + b.ph[1])];
      var a = b.a + b.va * t, d = [Math.cos(a), Math.sin(a)];
      var h1 = add(o, rot(d, 52 * DEG), OH), h2 = add(o, rot(d, -52 * DEG), OH);
      bulkO.push(o); bulkH.push([h1, h2]);
      drawWater(o, [h1, h2], 0.32);
    });
    // hydrogen bonds in the bulk (H···O closer than ~2 Å scaled)
    var allO = bulkO.concat(O);
    ctx.strokeStyle = BLUE; ctx.globalAlpha = 0.22;
    bulkH.forEach(function (pair, bi) {
      pair.forEach(function (h) {
        for (var j = 0; j < allO.length; j++) {
          if (j === bi) continue;
          if (Math.hypot(h[0] - allO[j][0], h[1] - allO[j][1]) < 30) { seg(h, allO[j], R_H, R_O, true); break; }
        }
      });
    });

    // ---- wire geometry
    var u = [];                                 // unit vectors O_k -> O_{k+1}
    for (k = 0; k < N; k++) u.push(unit(O[k], O[k + 1]));

    // ---- phenol (skeletal ring + O)
    var ph = phenolGeom(O[0], u[0]);
    ctx.strokeStyle = BLUE; ctx.globalAlpha = 0.85; ctx.setLineDash([]);
    ctx.beginPath();
    ph.ring.forEach(function (p, j) { if (j) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    ctx.closePath(); ctx.stroke();
    [[1, 2], [3, 4], [5, 0]].forEach(function (e) {   // Kekulé double bonds, drawn inside
      var a = ph.ring[e[0]], b = ph.ring[e[1]];
      var ia = add(a, unit(a, ph.centre), 4.2), ib = add(b, unit(b, ph.centre), 4.2);
      var m = unit(ia, ib), L = Math.hypot(ib[0] - ia[0], ib[1] - ia[1]);
      ctx.beginPath(); ctx.moveTo(ia[0] + m[0] * L * 0.12, ia[1] + m[1] * L * 0.12);
      ctx.lineTo(ib[0] - m[0] * L * 0.12, ib[1] - m[1] * L * 0.12); ctx.stroke();
    });
    seg(ph.c, O[0], 0, R_O, false);
    circle(O[0], R_O);

    // ---- wire waters: O atoms + the H atoms that never hop
    // Inner waters: the free H points to the convex side of the bend, away from
    // both wire bonds. The last water keeps two H pointing out into the bulk.
    var plusAt = [];
    for (i = 1; i <= N; i++) {
      var back = [-u[i - 1][0], -u[i - 1][1]], own = [];
      if (i < N) {
        var bis = [back[0] + u[i][0], back[1] + u[i][1]], bl = Math.hypot(bis[0], bis[1]);
        bis = bl > 0.05 ? [bis[0] / bl, bis[1] / bl] : rot(u[i], 90 * DEG);
        own.push(add(O[i], bis, -OH));                       // free H, convex side
        plusAt.push(add(O[i], bis, 15));                      // "+" on the concave side
      } else {
        own.push(add(O[i], rot(back, 125 * DEG), OH), add(O[i], rot(back, -125 * DEG), OH));
        plusAt.push(add(O[i], rot(back, 180 * DEG), 19));
      }
      ctx.strokeStyle = BLUE; ctx.globalAlpha = 0.85;
      circle(O[i], R_O);
      own.forEach(function (h) { circle(h, R_H); seg(O[i], h, R_O, R_H, false); });
    }

    // ---- bridge protons (the ones that hop)
    for (k = 0; k < N; k++) {
      var sk = s[k];
      var onDonor = add(O[k], u[k], OH), onAcc = add(O[k + 1], u[k], -OH);
      var hp = [onDonor[0] + (onAcc[0] - onDonor[0]) * sk, onDonor[1] + (onAcc[1] - onDonor[1]) * sk];
      var act = Math.min(1, sk * (1 - sk) * 4 * 1.4);         // 1 mid-hop, 0 at rest
      // covalent (solid) to the owner, H-bond (dotted) to the other O, cross-fading
      ctx.strokeStyle = BLUE;
      ctx.globalAlpha = 0.85 * (1 - sk); seg(O[k], hp, R_O, R_H, false);
      ctx.globalAlpha = 0.6 * sk;        seg(hp, O[k], R_H, R_O, true);
      ctx.globalAlpha = 0.85 * sk;       seg(O[k + 1], hp, R_O, R_H, false);
      ctx.globalAlpha = 0.6 * (1 - sk);  seg(hp, O[k + 1], R_H, R_O, true);
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.85; ctx.strokeStyle = act > 0.05 ? GOLD : BLUE;
      ctx.lineWidth = (1.2 + 1.2 * act) / S;
      circle(hp, R_H);
      ctx.lineWidth = 1.2 / S;
      if (act > 0.05) {                                       // soft halo on the moving proton
        ctx.globalAlpha = 0.35 * act; circle(hp, R_H + 4);
      }
    }

    // ---- charges: phenoxide "−", hydronium "+"
    sign(add(O[0], rot(u[0], -100 * DEG), 14), false, s[0]);
    for (i = 1; i <= N; i++) {
      var excess = s[i - 1] - (i < N ? s[i] : 0);
      sign(plusAt[i - 1], true, Math.max(0, excess));
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }

  // ---------------------------------------------------------------- loop
  function frame(now) {
    if (!running) return;
    tNow = (now - t0) / 1000;
    draw();
    requestAnimationFrame(frame);
  }
  function setRunning() {
    var want = !reduce && visible && !document.hidden;
    if (want && !running) {
      running = true;
      t0 = performance.now() - tNow * 1000;     // resume where it paused
      requestAnimationFrame(frame);
    } else if (!want) running = false;
  }

  if (reduce) tNow = T_CALM + 1.5 * (T_HOP + T_GAP) + T_HOP;   // static frame: proton mid-relay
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
