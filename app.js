(function () {
  'use strict';
  var C = window.PFCore;
  var MAX_OBJECTS = 20000, BIG_OBJECTS = 4000;
  var SUB = '₀₁₂₃₄₅₆₇₈₉';
  function sub(nm) { return String(nm).replace(/\d/g, function (dg) { return SUB[+dg]; }); }
  function lab(id, m) { var l = m.label[id] || id; return l[0] + sub(l.slice(1)); }
  function letterText(l) { return l[0] === 'x' ? 'x' + sub(l.slice(1)) : l; }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (attrs[k] == null) return;
      if (k === 'class') e.className = attrs[k]; else if (k === 'text') e.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  var NS = 'http://www.w3.org/2000/svg';
  function sv(tag, attrs, kids) {
    var e = document.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (attrs[k] == null) return;
      if (k === 'text') e.textContent = attrs[k]; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }

  var state = { stage: 'setup', gtype: 'oruga', custom: null, gconfirmed: false, n: 3, a: [1, 0, 0], setup: null, result: null, shuffled: true, cur: 0, curCls: 0, history: [], trace: null, showFull: false, twist: 'planar', xpos: 'first' };
  state.setup = C.makeSetup(state.n, state.a, 'oruga');

  // ------------------------------------------------------------ graph drawing
  // Draws oru_n with filled vertices. The framing is shown by the angle at which each
  // edge leaves or enters a vertex, ordered bottom to top as in the paper's figures.
  // A straight edge (lane 0) at a vertex is drawn level; the others fan out above and below it in framing order.
  function slotAngle(i, L, ref) {
    if (L <= 1) return 0;
    if (ref == null || ref < 0) { var tm = Math.min(66, 40 + 9 * (L - 2)); return -tm + 2 * tm * i / (L - 1); }
    var step = Math.min(34, 66 / Math.max(ref, L - 1 - ref, 1)); return (i - ref) * step;
  }
  function refOf(s, list) { var lanes = {}; (s.E || []).forEach(function (e) { lanes[e.id] = e.lane; }); for (var i = 0; i < list.length; i++) if (lanes[list[i]] === 0) return i; return -1; }
  function dirOut(i, L, ref) { var p = slotAngle(i, L, ref) * Math.PI / 180; return [Math.cos(p), -Math.sin(p)]; }
  function dirIn(i, L, ref) { var p = slotAngle(i, L, ref) * Math.PI / 180; return [-Math.cos(p), -Math.sin(p)]; }
  function bez(P, t) { var u = 1 - t; return [u*u*u*P[0][0] + 3*u*u*t*P[1][0] + 3*u*t*t*P[2][0] + t*t*t*P[3][0], u*u*u*P[0][1] + 3*u*u*t*P[1][1] + 3*u*t*t*P[2][1] + t*t*t*P[3][1]]; }

  // a compact column of up/down triangles; only moves that exist are drawn
  function arrowPair(layer, x, y, kind, up, down) {
    if (!up && !down) return;
    layer.appendChild(sv('text', { x: x, y: y + 5, 'text-anchor': 'middle', 'class': 'arrowsym ' + kind, text: kind === 'flow' ? 'φ' : 'σ' }));
    [[up, -1], [down, 1]].forEach(function (pair) {
      var mv = pair[0], dir = pair[1]; if (!mv) return;
      var ty = y + dir * 15, d = dir < 0 ? 'M' + (x - 6) + ' ' + (ty + 4) + ' L' + x + ' ' + (ty - 5) + ' L' + (x + 6) + ' ' + (ty + 4) + ' Z'
        : 'M' + (x - 6) + ' ' + (ty - 4) + ' L' + x + ' ' + (ty + 5) + ' L' + (x + 6) + ' ' + (ty - 4) + ' Z';
      var g = sv('g', { 'class': 'arrow ' + kind, tabindex: '0', role: 'button', 'aria-label': mv.label });
      g.appendChild(sv('title', { text: mv.label }));
      g.appendChild(sv('rect', { x: x - 9, y: ty - 7, width: 18, height: 14, 'class': 'arrowhit' }));
      g.appendChild(sv('path', { d: d }));
      var go = function () { goTo(mv.target); };
      g.addEventListener('click', go);
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
      if (mv.letters || mv.moving) {
        var mark = function (on) {
          (mv.letters || []).forEach(function (l) {
            var r2 = document.querySelector('#explore rect.sigbox[data-letter="' + l + '"]'); if (r2) r2.classList.toggle('partner', on);
            document.querySelectorAll('#explore [data-col="' + l + '"]').forEach(function (t3) { t3.classList.toggle('hl', on); });
          });
          if (mv.moving) document.querySelectorAll('#explore svg.graph text.letter[data-letter="' + mv.moving.letter + '"]').forEach(function (t2) {
            if (+t2.getAttribute('data-tail') >= mv.moving.from) t2.classList.toggle('moving', on); });
          if (mv.moving) document.querySelectorAll('#explore .fsum text.letter[data-col="' + mv.moving.letter + '"]').forEach(function (t4) { t4.classList.toggle('moving', on); });
        };
        g.addEventListener('mouseenter', function () { mark(true); }); g.addEventListener('mouseleave', function () { mark(false); });
        g.addEventListener('focus', function () { mark(true); }); g.addEventListener('blur', function () { mark(false); });
      }
      layer.appendChild(g);
    });
  }
  // letters are laid out by their real width (x with a subscript is two glyphs) with an even gap
  var GLYPH = 9.1;
  function gname(s, plain) { var t = s.type || 'oruga'; return t === 'custom' ? 'G' : (t === 'caracol' ? 'car' : t === 'ps' ? 'PS' : 'oru') + (plain ? '(' + s.n + ')' : sub(s.n)); }
  // inflow half-edges get evenly spaced hues, left to right and bottom to top, skipping the orange of the splits
  function xColor(s, xid) {
    var seq = []; for (var v = 0; v < s.n; v++) s.inOrd[v].forEach(function (it) { if (it[0] === 'x') seq.push(it); });
    var i = seq.indexOf(xid), k = seq.length; if (i < 0) return null;
    var h = (215 + 40 * i) % 360; // a fixed step, so a color does not depend on how many inflows there are
    var dark = document.documentElement.getAttribute('data-theme') === 'dark' || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.getAttribute('data-theme') !== 'light');
    return 'hsl(' + h.toFixed(0) + ', ' + (dark ? '75%, 66%' : (h > 50 && h < 170 ? '75%, 34%' : '68%, 44%')) + ')';
  }
  function totalA(s) { return s.a.reduce(function (p, q) { return p + q; }, 0); }
  function wordLayout(letters, gap) {
    gap = gap == null ? 5 : gap;
    var xs = [], x = 0;
    letters.forEach(function (l, i) { var w = letterText(l).length * GLYPH; xs.push(x + w / 2); x += w + (i < letters.length - 1 ? gap : 0); });
    return { xs: xs, total: x };
  }
  function drawGraph(s, obj, opts) {
    opts = opts || {};
    var m = C.meta(s), n = s.n;
    var maxLen = 1;
    if (obj && !opts.intflow) Object.keys(obj.words).forEach(function (k) { maxLen = Math.max(maxLen, obj.words[k].length); });
    var gap = Math.max(170, 60 + maxLen * 34), mx = 96, cy = 165, H = 330, R = 9;
    var W = mx * 2 + gap * n + 40;
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'graph' + (opts.editable ? ' editable' : ''), role: 'img', 'aria-label': 'Framed graph ' + gname(s) });
    function vx(v) { return mx + gap * v; }
    var minY = cy - 70, maxY = cy + R + 30;
    var traceSet = {}; (state.trace && opts.interactive ? state.trace.items : []).forEach(function (it) { traceSet[it] = true; });
    var layerE = sv('g'), layerT = sv('g'), layerV = sv('g');
    var dragItem = state.drag ? state.drag.item : null;
    function wordAt(x, y, item, anchor, gapIn) {
      if (!obj) return [];
      var ents = obj.entries[item], L = wordLayout(ents.map(function (en) { return en.letter; }), gapIn);
      var x0 = anchor === 'start' ? x : x - L.total / 2;
      ents.forEach(function (en, i) {
        var isSplit = en.letter[0] !== 'x', first = i === 0 && m.letter[item] === en.letter && m.isSplit[item];
        var t = sv('text', { x: x0 + L.xs[i], y: y + 5, 'data-letter': en.letter, 'data-col': item === 'y' ? en.letter : null, 'data-tail': String(item === 'y' ? n : (m.tail[item] == null ? -1 : m.tail[item])), 'text-anchor': 'middle', 'class': 'letter' + (isSplit ? ' num' : ' xl') + (first ? ' lead' : '') +
          (state.trace && state.trace.key === en.key && opts.interactive ? ' sel' : ''), text: letterText(en.letter) });
        if (opts.xpalette && opts.xpalette[en.letter]) t.style.fill = opts.xpalette[en.letter];
        if (opts.interactive) { t.setAttribute('tabindex', '0'); t.addEventListener('click', function () { state.trace = (state.trace && state.trace.key === en.key) ? null : { key: en.key, items: en.items, letter: en.letter, carrier: item }; renderExplore(); }); }
        layerT.appendChild(t);
      });
      return L.xs.map(function (c) { return x0 + c; });
    }
    function grab(el2, item, ends) { // ends: [{v, side:'out'|'in', x, y}]
      if (!opts.editable) return;
      el2.addEventListener('pointerdown', function (ev) {
        var pt = toSvg(ev, svg), best = ends[0];
        ends.forEach(function (e2) { if (Math.abs(e2.x - pt[0]) < Math.abs(best.x - pt[0])) best = e2; });
        var list = best.side === 'out' ? s.outOrd[best.v] : s.inOrd[best.v];
        if (list.length < 2) return;
        ev.preventDefault();
        if (opts.onGrab) { opts.onGrab(item, best.v, best.side, ev); return; }
        startDrag(item, best.v, best.side);
      });
    }
    s.E.forEach(function (E1) {
      var e = E1.id, tv = E1.t, hv = E1.h, len = hv - tv, Lo = s.outOrd[tv], Li = s.inOrd[hv], oi = Lo.indexOf(e), ii = Li.indexOf(e);
      var P0 = [vx(tv), cy], P3 = [vx(hv), cy], dO = dirOut(oi, Lo.length, refOf(s, Lo)), dI = dirIn(ii, Li.length, refOf(s, Li)), kk = Math.min(gap * 0.6, 120) * Math.pow(len, 0.8), ky = kk; // same scale on both axes, so every edge leaves at its slot angle
      var P = [P0, [P0[0] + dO[0] * kk, P0[1] + dO[1] * ky], [P3[0] + dI[0] * kk, P3[1] + dI[1] * ky], P3];
      if (len >= 2) { // keep clear of the vertices that the edge passes over
        var sgnY = dO[1] + dI[1] < -1e-9 ? -1 : dO[1] + dI[1] > 1e-9 ? 1 : (E1.lane < 0 ? 1 : -1);
        for (var it2 = 0; it2 < 60; it2++) {
          var bad = false;
          for (var wv = tv + 1; wv < hv && !bad; wv++) {
            var lo2 = 0, hi2 = 1;
            for (var q2 = 0; q2 < 30; q2++) { var mid = (lo2 + hi2) / 2; if (bez(P, mid)[0] < vx(wv)) lo2 = mid; else hi2 = mid; }
            if ((bez(P, lo2)[1] - cy) * sgnY < 30) bad = true;
          }
          if (!bad) break;
          P[1][1] += sgnY * 10; P[2][1] += sgnY * 10;
        }
      }
      var d = 'M' + P[0].join(' ') + ' C' + P[1].join(' ') + ',' + P[2].join(' ') + ',' + P[3].join(' ');
      var isSplit = !!m.isSplit[e], dragging = dragItem === e;
      layerE.appendChild(sv('path', { d: d, 'data-edge': e, 'class': 'edge' + (isSplit ? ' split' : ' slack') + (traceSet[e] ? ' traced' : '') + (dragging ? ' dragging' : '') }));
      if (opts.editable) {
        var hit = sv('path', { d: d, 'class': 'hit' });
        hit.appendChild(sv('title', { text: 'Drag near either end to reorder ' + m.label[e] + ' at that vertex' }));
        grab(hit, e, [{ v: tv, side: 'out', x: P0[0] }, { v: hv, side: 'in', x: P3[0] }]);
        layerE.appendChild(hit);
      }
      var crossing = (dO[1] > 1e-9) !== (dI[1] > 1e-9);
      var tt = crossing ? 0.24 : 0.5, pp = bez(P, tt), up = !!m.isSplit[e] && (dO[1] < 0 || (dO[1] === 0 && dI[1] <= 0)); // slack labels always go below
      var nameY = obj ? pp[1] + (up ? -26 : 34) : pp[1] + (up ? -14 : 26);
      minY = Math.min(minY, nameY - 24, pp[1] - 14); maxY = Math.max(maxY, nameY + 12, pp[1] + 14);
      layerT.appendChild(sv('text', { x: pp[0], y: nameY, 'text-anchor': 'middle', 'class': 'ename' + (isSplit ? ' split' : ''), text: lab(e, m) }));
      if (obj && isSplit && opts.shuffled && obj.sigma[m.letter[e]] != null) {
        layerT.appendChild(sv('rect', { x: pp[0] + 18, y: nameY - 15, width: 20, height: 19, rx: 2, 'class': 'sigbox', 'data-letter': m.letter[e] }));
        layerT.appendChild(sv('text', { x: pp[0] + 28, y: nameY, 'text-anchor': 'middle', 'class': 'sigval', text: String(obj.sigma[m.letter[e]]) }));
      }
      if (obj && isSplit && opts.ops && opts.ops[m.letter[e]]) {
        var o2 = opts.ops[m.letter[e]], letter = m.letter[e];
        arrowPair(layerT, pp[0] - 32, nameY - 5, 'flow',
          o2.up != null ? { target: o2.up, label: 'Raise: apply R(t' + letter + '); letter ' + o2.upL + ' moves', moving: { letter: o2.upL, from: o2.v } } : null,
          o2.down != null ? { target: o2.down, label: 'Lower: apply L(t' + letter + '); letter ' + o2.downL + ' moves', moving: { letter: o2.downL, from: o2.v } } : null, null);
      }
      if (obj && isSplit && opts.sflips && opts.sflips[m.letter[e]]) {
        var sf = opts.sflips[m.letter[e]];
        arrowPair(layerT, pp[0] + 52, nameY - 5, 'shuffle', sf.up || null, sf.down || null, sf);
      }
      if (obj && opts.intflow) {
        if (!obj.words[e]) { /* not decided yet */ } else {
        var psv = String(obj.words[e].length - 1);
        layerT.appendChild(sv('rect', { x: pp[0] - 13, y: pp[1] - 11, width: 26, height: 22, rx: 11, 'class': 'wordbg psi' }));
        layerT.appendChild(sv('text', { x: pp[0], y: pp[1] + 5, 'text-anchor': 'middle', 'class': 'psival', text: psv }));
        }
      } else {
        if (obj) { var bw = wordLayout(obj.entries[e].map(function (en) { return en.letter; })).total + 12; layerT.appendChild(sv('rect', { x: pp[0] - bw / 2, y: pp[1] - 10, width: bw, height: 20, rx: 4, 'class': 'wordbg' })); }
        wordAt(pp[0], pp[1], e);
      }
    });
    for (var v = 0; v <= n; v++) {
      var Lin = s.inOrd[v];
      Lin.forEach(function (x, idx) {
        if (x[0] !== 'x') return;
        var dI2 = dirIn(idx, Lin.length, refOf(s, Lin)), len = v === 0 ? 62 : 58;
        var ex = vx(v) + dI2[0] * len, ey = cy + dI2[1] * len;
        var dd = 'M' + ex + ' ' + ey + ' L' + vx(v) + ' ' + cy;
        var xc = opts.xpalette && opts.xpalette[x] ? opts.xpalette[x] : opts.xcolors ? xColor(s, x) : null;
        layerE.appendChild(sv('path', { d: dd, 'data-edge': x, style: xc ? 'stroke:' + xc + ';stroke-width:2.6' : null, 'class': 'edge half' + (traceSet[x] ? ' traced' : '') + (dragItem === x ? ' dragging' : '') }));
        if (opts.editable) { var h2 = sv('path', { d: dd, 'class': 'hit' }); h2.appendChild(sv('title', { text: 'Drag to reorder ' + x + ' at vertex ' + v })); grab(h2, x, [{ v: v, side: 'in', x: vx(v) }]); layerE.appendChild(h2); }
        layerT.appendChild(sv('text', { x: ex - 6, y: ey + 6, 'text-anchor': 'end', 'class': 'xname', style: xc ? 'fill:' + xc : null, text: letterText(x) }));
        maxY = Math.max(maxY, ey + 16); minY = Math.min(minY, ey - 16);
      });
    }
    for (v = 0; v <= n; v++) {
      layerV.appendChild(sv('circle', { cx: vx(v), cy: cy, r: R, 'class': 'vertex' + ((state.drag && state.drag.v === v) || opts.activeVertex === v ? ' active' : '') }));
      layerV.appendChild(sv('text', { x: vx(v), y: cy + R + 22, 'text-anchor': 'middle', 'class': 'vname', text: String(v) }));
    }
    if (opts.steppers) {
      var sy = maxY + 26;
      for (v = 0; v < n; v++) (function (v) {
        var x0 = vx(v), g = sv('g', { 'class': 'stepper' });
        g.appendChild(sv('text', { x: x0, y: sy + 34, 'text-anchor': 'middle', 'class': 'sval', text: String(s.a[v]) }));
        [[1, -1, 'Add an inflow half-edge at vertex ' + v, s.a[v] >= 4, 'step-plus-', -13], [-1, 1, 'Remove the top inflow half-edge at vertex ' + v, s.a[v] <= 0 || totalA(s) === 1 && s.a[v] === 1, 'step-minus-', 13]].forEach(function (cfg) {
          var dir = cfg[1], cx = x0 + cfg[5], ty = sy;
          var tri = dir < 0 ? 'M' + (cx - 7) + ' ' + (ty + 5) + ' L' + cx + ' ' + (ty - 6) + ' L' + (cx + 7) + ' ' + (ty + 5) + ' Z'
            : 'M' + (cx - 7) + ' ' + (ty - 5) + ' L' + cx + ' ' + (ty + 6) + ' L' + (cx + 7) + ' ' + (ty - 5) + ' Z';
          var b = sv('g', { 'class': 'arrow netflow' + (cfg[3] ? ' off' : ''), role: 'button', tabindex: cfg[3] ? '-1' : '0', id: cfg[4] + v, 'aria-label': cfg[2] });
          b.appendChild(sv('title', { text: cfg[2] }));
          b.appendChild(sv('rect', { x: cx - 11, y: ty - 10, width: 22, height: 20, 'class': 'arrowhit' }));
          b.appendChild(sv('path', { d: tri }));
          var f = function () { if (!cfg[3]) opts.steppers(v, cfg[0], cfg[4] + v); };
          b.addEventListener('click', f);
          b.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); f(); } });
          g.appendChild(b);
        });
        layerV.appendChild(g);
      })(v);
      layerV.appendChild(sv('text', { x: vx(n), y: sy + 34, 'text-anchor': 'middle', 'class': 'sval ro', text: String(-totalA(s)) }));
      layerV.appendChild(sv('text', { x: vx(0) - 70, y: sy + 34, 'text-anchor': 'middle', 'class': 'sval ro', text: 'a' }));
      maxY = sy + 44;
    }
    var yx = vx(n);
    if (!opts.noY) layerE.appendChild(sv('path', { d: 'M' + yx + ' ' + cy + ' L' + (yx + 40) + ' ' + cy, 'data-edge': 'y', 'class': 'edge half' + (traceSet.y ? ' traced' : '') }));
    if (obj && opts.intflow) {
      layerT.appendChild(sv('text', { x: yx + 48, y: cy + 6, 'class': 'xname', text: 'y' }));
      var dh = C.dHat(s); for (var v3 = 0; v3 <= n; v3++) layerT.appendChild(sv('text', { x: vx(v3), y: cy + R + 40, 'text-anchor': 'middle', 'class': 'dhat', text: 'd̂ ' + (v3 < n ? dh[v3] : -dh.reduce(function (p1, q1) { return p1 + q1; }, 0)) }));
      maxY = Math.max(maxY, cy + R + 50);
    } else if (obj) {
      var two = opts.shuffled && obj.tau, ygap = two ? 9 : 5, xa = yx + (two ? 64 : 52);
      var centers = wordAt(xa, cy, 'y', 'start', ygap), yTotal = wordLayout(obj.entries.y.map(function (en) { return en.letter; }), ygap).total;
      if (two) {
        var xb = xa + yTotal;
        obj.tau.forEach(function (tv, i) { layerT.appendChild(sv('text', { x: centers[i], y: cy - 16, 'text-anchor': 'middle', 'data-col': obj.zeta[i], 'class': 'tauv' + (tv === 0 ? ' zero' : ''), text: String(tv) })); });
        layerT.appendChild(sv('path', { d: 'M' + (xa - 6) + ' ' + (cy - 33) + ' Q' + (xa - 14) + ' ' + (cy - 10) + ' ' + (xa - 6) + ' ' + (cy + 13), 'class': 'paren' }));
        layerT.appendChild(sv('path', { d: 'M' + (xb + 6) + ' ' + (cy - 33) + ' Q' + (xb + 14) + ' ' + (cy - 10) + ' ' + (xb + 6) + ' ' + (cy + 13), 'class': 'paren' }));
      }
    } else if (!opts.noY) layerT.appendChild(sv('text', { x: yx + 48, y: cy + 6, 'class': 'xname', text: 'y' }));
    svg.appendChild(layerE); svg.appendChild(layerV); svg.appendChild(layerT);
    if (obj && !opts.intflow) { var need = yx + 64 + wordLayout((obj.entries.y || []).map(function (en) { return en.letter; }), 9).total + 30; if (need > W) W = need; }
    minY -= 10; maxY += 10;
    svg.setAttribute('viewBox', '0 ' + minY + ' ' + W + ' ' + (maxY - minY)); svg.setAttribute('width', W); svg.setAttribute('height', maxY - minY);
    return svg;
  }

  // ------------------------------------------------------------ dragging the framing
  function toSvg(ev, svgEl) {
    var g = svgEl || document.querySelector('#setup svg.graph');
    if (!g) return [0, 0];
    var p = g.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
    var q = p.matrixTransform(g.getScreenCTM().inverse()); return [q.x, q.y];
  }
  function startDrag(item, v, side) {
    state.drag = { item: item, v: v, side: side };
    document.body.classList.add('dragging-edge');
    renderSetup();
    function list() { return side === 'out' ? state.setup.outOrd[v] : state.setup.inOrd[v]; }
    function onMove(ev) {
      var L = list(), pt = toSvg(ev), cy = 165;
      // angle of the pointer seen from the vertex; out-edges point right, in-edges point left
      var g = document.querySelector('#setup svg.graph'), vxv = +g.querySelectorAll('circle.vertex')[v].getAttribute('cx');
      var dx = side === 'out' ? pt[0] - vxv : vxv - pt[0], dy = cy - pt[1];
      var ang = Math.atan2(dy, Math.max(dx, 12)) * 180 / Math.PI, best = 0, bd = 1e9;
      for (var i = 0; i < L.length; i++) { var dd = Math.abs(slotAngle(i, L.length, refOf(state.setup, L)) - ang); if (dd < bd) { bd = dd; best = i; } }
      var cur = L.indexOf(item);
      if (best !== cur) { L.splice(cur, 1); L.splice(best, 0, item); framingChanged(item); }
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      state.drag = null; document.body.classList.remove('dragging-edge'); renderSetup();
    }
    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
  }
  // a manual change moves the framing options to Custom; inflows stay first or last only while that is still true
  function framingChanged(item) {
    var s = state.setup;
    if (item && item[0] === 'x') state.xpos = 'custom';
    else { state.twist = 'custom'; if (state.xpos !== 'custom' && C.xPosState(s) !== state.xpos) state.xpos = 'custom'; }
    if (!state.xOrderCustom) s.xOrder = C.defaultXOrder(s);
    renderSetup();
  }
  function applyNetflow(a, focusId) {
    a = a.slice(0, state.n).map(function (z) { return Math.max(0, Math.min(4, Math.floor(+z || 0))); });
    while (a.length < state.n) a.push(0);
    if (!a.some(function (z) { return z > 0; })) return false;
    state.a = a; C.changeInflows(state.setup, a, state.xpos);
    if (!state.xOrderCustom) state.setup.xOrder = C.defaultXOrder(state.setup);
    renderSetup(focusId); return true;
  }

  // ------------------------------------------------------------ setup stage
  function mk() { return C.makeSetup(state.n, state.a, state.gtype, state.custom); }
  function setN(n, focusId) {
    var lo = state.gtype === 'caracol' ? 2 : 1;
    n = Math.max(lo, Math.min(6, n));
    var a = []; for (var v = 0; v < n; v++) a.push(state.a[v] || 0);
    if (a.reduce(function (p, q) { return p + q; }, 0) === 0) a[0] = 1;
    if (state.gtype === 'custom' && state.custom) {
      if (n < state.n) pushCustomHist();
      state.custom = state.custom.filter(function (e) { return e[1] <= n; });
    }
    state.n = n; state.a = a; rebuildSetup(focusId);
  }
  function rebuildSetup(focusId) {
    if (state.twist !== 'twisted' && !(state.twist === 'length' && state.gtype === 'ps')) state.twist = 'planar'; if (state.xpos !== 'last') state.xpos = 'first'; state.xOrderCustom = false;
    state.setup = mk(); C.applyPreset(state.setup, state.twist, state.xpos); renderSetup(focusId);
  }
  function move(list, i, dir) { var j = i + dir; if (j < 0 || j >= list.length) return; var t = list[i]; list[i] = list[j]; list[j] = t; }
  function pushCustomHist() { state.customHist = state.customHist || []; state.customHist.push({ n: state.n, edges: JSON.stringify(state.custom || []) }); if (state.customHist.length > 50) state.customHist.shift(); }
  function setGraphType(t) {
    var wasImport = state.importTab; state.importTab = false; state.io = null;
    if (t === state.gtype) { if (wasImport) renderSetup(); return; }
    if (t === 'custom' && !state.custom) { state.custom = []; for (var i = 1; i <= state.n; i++) state.custom.push([i - 1, i, 0]); } // the line graph
    state.gtype = t; if (t === 'caracol' && state.n < 2) state.n = 2;
    state.twist = 'planar'; setN(state.n);
  }
  function graphProblems(s) { var p = []; for (var v = 0; v < s.n; v++) if (!s.E.some(function (e) { return e.t === v; })) p.push(v); return p; }

  // ---- import and export of framed graphs (JSON)
  function exportObj(s) {
    return { format: 'permutation-flow-explorer/framed-graph', version: 1, graph: s.type, n: s.n,
      edges: s.E.map(function (e) { return { id: e.id, tail: e.t, head: e.h, lane: e.lane }; }),
      netflow: s.a.concat([-totalA(s)]), inflows: s.X.map(function (x) { return { id: x.id, vertex: x.v }; }),
      framing: { in: s.inOrd.map(function (L) { return L.slice(); }), out: s.outOrd.map(function (L) { return L.slice(); }) },
      inflowOrder: s.xOrder.slice() };
  }
  function twistState(s) {
    var ne = function (t) { return t.inOrd.map(function (L) { return L.filter(function (it) { return it[0] !== 'x'; }).join(); }).join('|') + '#' + t.outOrd.join('|'); };
    var cur = ne(s);
    for (var mode of (s.type === 'ps' ? ['planar', 'length', 'twisted'] : ['planar', 'twisted'])) { var t = JSON.parse(JSON.stringify(s)); C.setEdgeOrder(t, mode); if (ne(t) === cur) return mode; }
    return 'custom';
  }
  function importText(txt, from) {
    var o; try { o = JSON.parse(txt); } catch (e) { return 'This is not valid JSON.'; }
    var n = +o.n; if (!(n >= 1 && n <= 6)) return 'n must be between 1 and 6.';
    if (!Array.isArray(o.edges) || !o.edges.length) return 'The file has no edges.';
    if (o.edges.length > 16) return 'At most 16 edges are supported.';
    var bad = o.edges.filter(function (e) { return !(e.tail >= 0 && e.head <= n && e.tail < e.head); });
    if (bad.length) return 'Every edge needs 0 ≤ tail < head ≤ n.';
    var a = (o.netflow || []).slice(0, n).map(function (z) { return Math.max(0, Math.min(4, Math.floor(+z || 0))); });
    while (a.length < n) a.push(0);
    if (!a.some(function (z) { return z > 0; })) a[0] = 1;
    var type = o.graph === 'oruga' || o.graph === 'caracol' || o.graph === 'ps' ? o.graph : 'custom', idMap = {};
    if (type !== 'custom') {
      var std = C.graphEdges(type, n).map(function (e) { return e.id; }).sort().join(',');
      if (o.edges.map(function (e) { return e.id; }).sort().join(',') !== std) type = 'custom';
    }
    state.gtype = type; state.n = n; state.a = a;
    if (type === 'custom') { state.custom = o.edges.map(function (e) { return [e.tail, e.head, e.lane == null ? null : +e.lane]; }); o.edges.forEach(function (e, k) { idMap[e.id] = 'g' + (k + 1); }); }
    else o.edges.forEach(function (e) { idMap[e.id] = e.id; });
    var s = mk(); C.applyPreset(s, 'planar', 'first'); state.twist = 'planar'; state.xpos = 'first';
    var note = '', complete = false;
    if (o.framing && o.framing.in && o.framing.out) {
      var xs = {}; s.X.forEach(function (x) { xs[x.id] = x.v; });
      function mapL(L) { return (L || []).map(function (it) { return it === 'y' ? 'y' : it in xs ? it : idMap[it]; }); }
      var ok = true, inO = [], outO = [];
      for (var v = 0; v <= n; v++) {
        var I = mapL(o.framing.in[v]), O = mapL(o.framing.out[v]);
        if (I.slice().sort().join() !== s.inOrd[v].slice().sort().join() || O.slice().sort().join() !== s.outOrd[v].slice().sort().join()) ok = false;
        inO.push(I); outO.push(O);
      }
      if (ok) { s.inOrd = inO; s.outOrd = outO; state.twist = twistState(s); state.xpos = C.xPosState(s); state.xOrderCustom = true; complete = Array.isArray(o.netflow) && o.netflow.length >= n; if (Array.isArray(o.inflowOrder) && o.inflowOrder.slice().sort().join() === s.xOrder.slice().sort().join()) s.xOrder = o.inflowOrder.slice(); else s.xOrder = C.defaultXOrder(s); }
      else note = ' The framing did not match the edges, so the planar framing is used.';
    }
    state.setup = s; state.gconfirmed = true; state.io = null; state.importTab = false;
    state.flash = 'Imported ' + gname(s) + ' with ' + s.E.length + ' edges' + (complete ? ', its netflow and its framing.' : '.') + note;
    if (from === 'graph' && complete && !C.validate(s).length && C.lidskiiVolume(s) <= MAX_OBJECTS) { renderSetup(); doCompute(); return null; }
    setStage('setup'); return null;
  }
  function ioPanel(s) {
    var io = state.io; if (!io) return null;
    var kids = [];
    if (io.mode === 'export') {
      var txt = JSON.stringify(exportObj(s), null, 1);
      var ta = el('textarea', { 'class': 'iotext', readonly: '', rows: '8', 'aria-label': 'Framed graph as JSON' }); ta.value = txt;
      kids.push(el('p', { 'class': 'hint', text: 'The framed graph, netflow and framing as JSON. Save it as a file or copy it.' }), ta,
        el('div', { 'class': 'row wrap' }, [
          el('button', { type: 'button', 'class': 'ghost', onclick: function () {
            var url = URL.createObjectURL(new Blob([txt], { type: 'application/json' })), a2 = el('a', { href: url, download: 'framed-graph-' + gname(s, true).replace(/[()]/g, '') + '.json' });
            document.body.appendChild(a2); a2.click(); setTimeout(function () { URL.revokeObjectURL(url); a2.remove(); }, 500); } }, ['Download .json']),
          el('button', { type: 'button', 'class': 'ghost', onclick: function (ev) { var b = ev.currentTarget; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { b.textContent = 'Copied'; }, function () { ta.select(); b.textContent = 'Press Ctrl+C to copy'; }); } }, ['Copy']),
          el('button', { type: 'button', 'class': 'ghost', onclick: function () { state.io = null; renderSetup(); } }, ['Close'])]));
    } else {
      var ta2 = el('textarea', { 'class': 'iotext', rows: '8', placeholder: 'Paste an exported framed graph here, or choose a file.', 'aria-label': 'Framed graph JSON to import' });
      var msg = el('p', { 'class': 'warn', text: io.err || '' });
      var file = el('input', { type: 'file', accept: '.json,application/json', onchange: function (ev) { var f = ev.target.files[0]; if (!f) return; f.text().then(function (t) { ta2.value = t; }); } });
      kids.push(el('p', { 'class': 'hint', text: state.gconfirmed ? 'Import a netflow and framing exported from this page. If the file has a different graph, its graph is used too.' : 'Import a framed graph exported from this page. A file with a netflow and a framing goes straight to choosing an object.' }), ta2,
        el('div', { 'class': 'row wrap' }, [file,
          el('button', { type: 'button', 'class': 'primary', onclick: function () { var e2 = importText(ta2.value, state.gconfirmed ? 'framing' : 'graph'); if (e2) { msg.textContent = e2; } } }, ['Import']),
          el('button', { type: 'button', 'class': 'ghost', onclick: function () { state.io = null; state.importTab = false; renderSetup(); } }, ['Cancel'])]), msg);
    }
    return el('div', { 'class': 'iopanel' }, kids);
  }

  // ---- drawing a custom graph with the mouse
  function edgeArc(x1, x2, cy, lane, len) {
    if (!lane) return 'M' + x1 + ' ' + cy + ' L' + x2 + ' ' + cy;
    var h = -Math.sign(lane) * (26 * Math.pow(len, 0.85) + 16 * (Math.abs(lane) - 1));
    return 'M' + x1 + ' ' + cy + ' C' + (x1 + (x2 - x1) * 0.15) + ' ' + (cy + h * 1.3) + ',' + (x2 - (x2 - x1) * 0.15) + ' ' + (cy + h * 1.3) + ',' + x2 + ' ' + cy;
  }
  // the custom graph, drawn like the oruga and caracol, with mouse tools on top:
  // drag from vertex to vertex to add an edge, click an edge to remove it
  function drawCustom() {
    var n = state.n, u = C.makeSetup(n, [], 'custom', state.custom || []);
    var svg = drawGraph(u, null, { noY: true }); svg.classList.add('custom');
    svg.setAttribute('aria-label', 'Custom graph editor: drag from one vertex to another to add an edge; click an edge to remove it');
    var circles = svg.querySelectorAll('circle.vertex'), cy = +circles[0].getAttribute('cy'), xs = [];
    circles.forEach(function (c) { xs.push(+c.getAttribute('cx')); });
    var tools = sv('g', { 'class': 'edtools' });
    svg.querySelectorAll('path.edge[data-edge^="g"]').forEach(function (pth) {
      var id = pth.getAttribute('data-edge'), k = +id.slice(1) - 1, e = state.custom[k];
      var h = sv('path', { d: pth.getAttribute('d'), 'class': 'ehit2', role: 'button', tabindex: '0', 'aria-label': 'Edge from ' + e[0] + ' to ' + e[1] + '. Press to remove it.' });
      h.appendChild(sv('title', { text: 'Edge (' + e[0] + ', ' + e[1] + '). Click to remove.' }));
      var rm = function () { pushCustomHist(); state.custom.splice(k, 1); rebuildSetup(); };
      h.addEventListener('click', rm);
      h.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); rm(); } });
      tools.appendChild(h);
    });
    var rubber = sv('path', { 'class': 'rubber', d: '' }); tools.appendChild(rubber);
    xs.forEach(function (x0, v) {
      var hc = sv('circle', { cx: x0, cy: cy, r: 22, 'class': 'vhit2' });
      hc.appendChild(sv('title', { text: 'Drag from vertex ' + v + ' to another vertex to add an edge' }));
      hc.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        var start = v; state.edSide = 0;
        function pt(e2) { var q = svg.createSVGPoint(); q.x = e2.clientX; q.y = e2.clientY; return q.matrixTransform(svg.getScreenCTM().inverse()); }
        function onMove(e2) { var q = pt(e2); if (Math.abs(q.y - cy) > 18) state.edSide = q.y < cy ? 1 : -1; rubber.setAttribute('d', 'M' + xs[start] + ' ' + cy + ' Q' + ((xs[start] + q.x) / 2) + ' ' + (2 * q.y - cy) + ' ' + q.x + ' ' + q.y); }
        function onUp(e2) {
          window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp);
          rubber.setAttribute('d', '');
          var q = pt(e2), w = -1, bd = 40;
          xs.forEach(function (x1, i) { if (Math.abs(q.x - x1) < bd && Math.abs(q.y - cy) < 150) { bd = Math.abs(q.x - x1); w = i; } });
          if (w < 0 || w === start) return;
          if ((state.custom || []).length >= 16) { state.flash = 'At most 16 edges are supported.'; renderSetup(); return; }
          var t = Math.min(start, w), hh = Math.max(start, w), side = state.edSide || 0; state.edSide = 0;
          var same = (state.custom || []).filter(function (e) { return e[0] === t && e[1] === hh; }), lane;
          if (!side && !same.some(function (e) { return !e[2]; })) lane = 0;
          else { side = side || 1; lane = side * (1 + same.filter(function (e) { return Math.sign(e[2] || 0) === side; }).length); }
          pushCustomHist(); state.custom = (state.custom || []).concat([[t, hh, lane]]); rebuildSetup();
        }
        window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
      });
      tools.appendChild(hc);
    });
    svg.appendChild(tools);
    return svg;
  }
  function drawEditor() {
    var n = state.n, E = state.custom || [], gap = 130, mx = 60, cy = 150, W = mx * 2 + gap * n, H = 300;
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'editor', role: 'application', 'aria-label': 'Custom graph editor' });
    function vx(v) { return mx + gap * v; }
    svg.appendChild(sv('defs', {}, [sv('marker', { id: 'ah', viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '4.5', markerHeight: '4.5', orient: 'auto-start-reverse' }, [sv('path', { d: 'M0 0 L10 5 L0 10 z', 'class': 'ahead' })])]));
    var gE = sv('g'), gV = sv('g');
    E.forEach(function (e, k) {
      var d = edgeArc(vx(e[0]) + 11, vx(e[1]) - 11, cy, e[2] || 0, e[1] - e[0]);
      var g = sv('g', { 'class': 'eedge', role: 'button', tabindex: '0', 'aria-label': 'Edge from ' + e[0] + ' to ' + e[1] + '. Press to remove it.' });
      g.appendChild(sv('title', { text: 'Edge (' + e[0] + ', ' + e[1] + '). Click to remove.' }));
      g.appendChild(sv('path', { d: d, 'class': 'ehit' }));
      g.appendChild(sv('path', { d: d, 'class': 'eline', 'marker-end': 'url(#ah)' }));
      var rm = function () { pushCustomHist(); state.custom.splice(k, 1); rebuildSetup(); };
      g.addEventListener('click', rm);
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); rm(); } });
      gE.appendChild(g);
    });
    var rubber = sv('path', { 'class': 'rubber', d: '' });
    for (var v = 0; v <= n; v++) (function (v) {
      var g = sv('g', { 'class': 'evert' });
      g.appendChild(sv('circle', { cx: vx(v), cy: cy, r: 22, 'class': 'vhit' }));
      g.appendChild(sv('circle', { cx: vx(v), cy: cy, r: 10, 'class': 'vertex' }));
      g.appendChild(sv('text', { x: vx(v), y: cy + 38, 'text-anchor': 'middle', 'class': 'vname', text: String(v) }));
      g.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        var start = v;
        function pt(e2) { var p = svg.createSVGPoint(); p.x = e2.clientX; p.y = e2.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
        function onMove(e2) { var q = pt(e2); if (Math.abs(q.y - cy) > 18) state.edSide = q.y < cy ? 1 : -1; var mxp = (vx(start) + q.x) / 2; rubber.setAttribute('d', 'M' + vx(start) + ' ' + cy + ' Q' + mxp + ' ' + (2 * q.y - cy) + ' ' + q.x + ' ' + q.y); svg.classList.add('drawing'); }
        function onUp(e2) {
          window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp);
          svg.classList.remove('drawing'); rubber.setAttribute('d', '');
          var q = pt(e2), w = Math.round((q.x - mx) / gap);
          if (w < 0 || w > n || w === start || Math.abs(q.x - vx(w)) > 40 || Math.abs(q.y - cy) > 150) return;
          if ((state.custom || []).length >= 16) { state.flash = 'At most 16 edges are supported.'; renderSetup(); return; }
          var t = Math.min(start, w), h = Math.max(start, w);
          // which side: where the pointer travelled, relative to the spine
          var side = state.edSide || 0; state.edSide = 0;
          var same = (state.custom || []).filter(function (e) { return e[0] === t && e[1] === h; });
          var lane;
          if (!side && !same.some(function (e) { return !e[2]; }) && h - t === 1) lane = 0;
          else { side = side || 1; lane = side * (1 + same.filter(function (e) { return Math.sign(e[2] || 0) === side; }).length); }
          pushCustomHist(); state.custom = (state.custom || []).concat([[t, h, lane]]); rebuildSetup();
        }
        state.edSide = 0;
        window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
      });
      gV.appendChild(g);
    })(v);
    svg.appendChild(gE); svg.appendChild(rubber); svg.appendChild(gV);
    svg.style.maxWidth = Math.round(W * 1.5) + 'px';
    return svg;
  }

  // ---- step 1: the graph
  // the summary bar of the Graph step, like the one on the Framing step
  function graphBar(s) {
    var probs = graphProblems(s), d = s.E.length - s.n, ok = !probs.length && s.E.length;
    var tname = s.type === 'custom' ? 'custom graph' : s.type === 'caracol' ? 'caracol graph' : s.type === 'ps' ? 'Pitman–Stanley graph' : 'oruga graph';
    function count(val, label, note) { return el('div', { 'class': 'count', title: note }, [el('span', { 'class': 'cnum', text: String(val) }), el('span', { 'class': 'clab', text: label })]); }
    return el('div', { 'class': 'sumbar' + (ok ? '' : ' too'), role: 'region', 'aria-label': 'Graph summary' }, [
      el('div', { 'class': 'sumspec' }, [el('div', { 'class': 'mono' }, [gname(s)]), el('div', { 'class': 'hint', text: tname + ' on vertices 0 to ' + s.n })]),
      el('div', { 'class': 'counts' }, [
        count(s.n + 1, 'vertices', 'Vertices 0 to n'),
        count(s.E.length, s.E.length === 1 ? 'edge' : 'edges', 'Edges of the graph'),
        count(Math.max(0, d), 'dimension', 'd = #edges − n, the dimension of the flow polytope for any netflow with a₀ > 0')]),
      el('div', { 'class': 'sumgo' }, [
        ok ? null : el('span', { 'class': 'sizenote', text: s.E.length ? 'Every vertex before n needs an outgoing edge.' : 'Draw at least one edge.' }),
        el('button', { type: 'button', 'class': 'primary', id: 'btn-confirm-graph', disabled: ok ? null : '', onclick: function () { state.gconfirmed = true; state.io = null; setStage('setup'); window.scrollTo(0, 0); } }, ['Use this graph →'])])
    ]);
  }
  function renderGraphCard(s) {
    var probs = graphProblems(s), d = s.E.length - s.n;
    if (state.gconfirmed) {
      return el('section', { 'class': 'card gline' }, [
        el('div', { 'class': 'row wrap' }, [
          el('span', { 'class': 'gbadge', text: '1' }),
          el('span', {}, [el('strong', { 'class': 'mono', text: gname(s) }), '  ' + (s.type === 'custom' ? 'custom graph' : s.type === 'caracol' ? 'caracol graph' : s.type === 'ps' ? 'Pitman–Stanley graph' : 'oruga graph') + ' on vertices 0 to ' + s.n + ' · ' + s.E.length + ' edges · d = ' + d]),
          el('span', { 'class': 'grow' }),
          el('button', { type: 'button', 'class': 'dark', id: 'btn-change-graph', onclick: function () { go('graph'); } }, ['Change graph'])])]);
    }
    var lo = s.type === 'caracol' ? 2 : 1;
    var nCtl = el('div', { 'class': 'nstep', role: 'group', 'aria-label': 'n, the last vertex' }, [
      el('span', { 'class': 'nval', 'aria-live': 'polite' }, ['n = ' + s.n]),
      el('span', { 'class': 'nar' }, [
        el('button', { type: 'button', id: 'n-plus', 'aria-label': 'Increase n', title: 'Increase n', disabled: s.n >= 6 ? '' : null, onclick: function () { setN(state.n + 1, 'n-plus'); } }, ['▲']),
        el('button', { type: 'button', id: 'n-minus', 'aria-label': 'Decrease n', title: 'Decrease n', disabled: s.n <= lo ? '' : null, onclick: function () { setN(state.n - 1, 'n-minus'); } }, ['▼'])])
    ]);
    var types = el('div', { 'class': 'seg big', role: 'group', 'aria-label': 'Graph' }, [
      btn('Oruga', function () { setGraphType('oruga'); }, s.type === 'oruga' && !state.importTab),
      btn('Caracol', function () { setGraphType('caracol'); }, s.type === 'caracol' && !state.importTab),
      btn('Pitman–Stanley', function () { setGraphType('ps'); }, s.type === 'ps' && !state.importTab),
      btn('Custom', function () { setGraphType('custom'); }, s.type === 'custom' && !state.importTab),
      btn('Import', function () { state.importTab = true; state.io = { mode: 'import' }; renderSetup(); }, !!state.importTab)]);
    var desc = s.type === 'oruga' ? 'Two parallel edges from v − 1 to v for each v.'
      : s.type === 'caracol' ? 'The edges (v − 1, v), (0, v) and (v, n) for 0 < v < n, as in the caracol (snail) graph.'
      : s.type === 'ps' ? 'The edges (v − 1, v) and (v − 1, n) for 1 ≤ v ≤ n, as in the Pitman–Stanley graph.'
      : 'Drag from one vertex to another to draw an edge. Drag above or below the line to choose the side it is drawn on. Click an edge to remove it.';
    var pic;
    if (s.type === 'custom') { var gc = drawCustom(); var wc = +gc.getAttribute('width'); gc.removeAttribute('width'); gc.removeAttribute('height'); gc.style.maxWidth = Math.round(wc * 1.1) + 'px'; pic = el('div', { 'class': 'graphwrap' }, [gc]); }
    else { var u = C.makeSetup(s.n, [], s.type); var g = drawGraph(u, null, { noY: true }); var w0 = +g.getAttribute('width'); g.removeAttribute('width'); g.removeAttribute('height'); g.style.maxWidth = Math.round(w0 * 1.1) + 'px'; pic = el('div', { 'class': 'graphwrap' }, [g]); }
    var tools = s.type !== 'custom' ? null : el('div', { 'class': 'row wrap' }, [
      el('button', { type: 'button', 'class': 'ghost', disabled: (state.customHist || []).length ? null : '', onclick: function () { var h = state.customHist.pop(); state.custom = JSON.parse(h.edges); state.n = h.n; setN(h.n); } }, ['Undo']),
      el('button', { type: 'button', 'class': 'ghost', onclick: function () { pushCustomHist(); state.custom = []; rebuildSetup(); } }, ['Clear edges']),
      el('button', { type: 'button', 'class': 'ghost', onclick: function () { pushCustomHist(); state.custom = C.graphEdges('oruga', state.n).map(function (e) { return [e.t, e.h, e.lane]; }); rebuildSetup(); } }, ['Start from the oruga']),
      el('button', { type: 'button', 'class': 'ghost', onclick: function () { pushCustomHist(); state.custom = C.graphEdges('ps', state.n).map(function (e) { return [e.t, e.h, e.lane]; }); rebuildSetup(); } }, ['Start from Pitman–Stanley']),
      el('button', { type: 'button', 'class': 'ghost', disabled: state.n < 2 ? '' : null, onclick: function () { pushCustomHist(); state.custom = C.graphEdges('caracol', state.n).map(function (e) { return [e.t, e.h, e.lane]; }); rebuildSetup(); } }, ['Start from the caracol']),
      el('span', { 'class': 'sep' }),
      el('button', { type: 'button', 'class': 'ghost' + (state.io && state.io.mode === 'export' ? ' on' : ''), onclick: function () { state.io = { mode: 'export' }; renderSetup(); } }, ['Export framed graph'])]);
    var status = probs.length ? el('p', { 'class': 'warn', text: 'Every vertex before n needs an outgoing edge. Missing at ' + (probs.length > 1 ? 'vertices ' : 'vertex ') + probs.join(', ') + '.' })
      : el('p', { 'class': 'hint', text: s.E.length + ' edges, so the flow polytope has dimension d = ' + s.E.length + ' − ' + s.n + ' = ' + d + '.' });
    return el('section', { 'class': 'card hero' }, [
      el('h2', { text: '1. Choose the graph' }),
      el('div', { 'class': 'row wrap gtypes' }, [types, state.importTab ? null : nCtl]),
      el('p', { 'class': 'intro', text: state.importTab ? 'Paste or choose a framed graph exported from this page. It brings its graph, netflow and framing with it.' : desc }),
      state.importTab ? ioPanel(s) : pic, state.importTab ? null : tools, !state.importTab && s.type === 'custom' ? ioPanel(s) : null,
      state.importTab || !probs.length ? null : status
    ]);
  }

  function renderSetup(focusId) {
    updateNav();
    var s = state.setup, m = C.meta(s), root = document.getElementById('setup');
    if (typeof focusId !== 'string') focusId = document.activeElement && document.activeElement.id && root.contains(document.activeElement) ? document.activeElement.id : null;
    var total = totalA(s);
    stopPulse();
    root.textContent = '';
    if (state.flash) { root.appendChild(el('p', { 'class': 'flash', role: 'status', text: state.flash })); state.flash = null; }
    root.appendChild(renderGraphCard(s));
    if (!state.gconfirmed && !state.importTab) root.appendChild(graphBar(s));
    if (!state.gconfirmed) { if (focusId) { var f0 = document.getElementById(focusId); if (f0 && (lastKbd || f0.tagName === 'INPUT')) f0.focus(); } return; }
    function setTwist(mode) { C.setEdgeOrder(s, mode); state.twist = mode; if (!state.xOrderCustom) s.xOrder = C.defaultXOrder(s); renderSetup(); }
    function setXp(pos) { C.setXPos(s, pos); state.xpos = pos; if (!state.xOrderCustom) s.xOrder = C.defaultXOrder(s); renderSetup(); }
    function cust(on, what) { return el('button', { type: 'button', 'class': 'ghost' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', disabled: on ? null : '', title: on ? 'You changed the ' + what + ' by hand.' : 'Becomes active when you change the ' + what + ' by hand.' }, ['Custom']); }
    var presets = el('div', { 'class': 'row wrap presets' }, [
      el('span', { 'class': 'optlab', text: 'Options' }),
      el('div', { 'class': 'seg', role: 'group', 'aria-label': 'Order of graph edges' }, [
        btn('Planar', function () { setTwist('planar'); }, state.twist === 'planar'),
        s.type === 'ps' ? btn('Length', function () { setTwist('length'); }, state.twist === 'length') : null,
        btn('Twisted', function () { setTwist('twisted'); }, state.twist === 'twisted'),
        cust(state.twist === 'custom', 'order of the edges')]),
      el('div', { 'class': 'seg', role: 'group', 'aria-label': 'Position of inflow half-edges' }, [
        btn('Inflows first', function () { setXp('first'); }, state.xpos === 'first'),
        btn('Inflows last', function () { setXp('last'); }, state.xpos === 'last'),
        cust(state.xpos === 'custom', 'position of the inflow half-edges')]),
    ]);
    var nfIn = el('input', { id: 'in-netflow', type: 'text', 'class': 'nfin', spellcheck: 'false', value: s.a.concat([-total]).join(', '), style: 'width:' + (s.a.concat([-total]).join(', ').length + 3) + 'ch', 'aria-label': 'Netflow vector',
      onkeydown: function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); apply(ev.target); } }, onchange: function (ev) { apply(ev.target); } });
    function apply(inp) {
      var vals = inp.value.split(/[\s,;()]+/).filter(Boolean).map(Number);
      if (vals.some(isNaN) || (vals.length !== s.n && vals.length !== s.n + 1)) { state.flash = 'Type ' + s.n + ' or ' + (s.n + 1) + ' integers for a₀ … a' + sub(s.n) + '; the last value is set to minus the sum.'; renderSetup(); return; }
      if (!applyNetflow(vals, 'in-netflow')) { state.flash = 'At least one inflow half-edge is needed.'; renderSetup(); }
    }
    function preset(a, label) { return el('button', { type: 'button', 'class': 'ghost mono', onclick: function () { applyNetflow(a); } }, [label]); }
    var e0 = [1]; for (var q = 1; q < s.n; q++) e0.push(0);
    var e1 = []; for (q = 0; q < s.n; q++) e1.push(1);
    var netRow = el('div', { 'class': 'row wrap netrow' }, [
      el('label', { 'class': 'optlab', 'for': 'in-netflow', text: 'Netflow a =' }), nfIn,
      el('span', { 'class': 'hint', text: 'Type your netflow vector here, or change it with the arrows below.' }),
      el('span', { 'class': 'grow' }),
      preset(e0, '(1, 0, …, 0, −1)'), preset(e1, '(1, 1, …, 1, −' + s.n + ')')]);
    var g = drawGraph(s, null, { editable: true, xcolors: true, steppers: function (v, dir, id) {
      var a = state.a.slice(); a[v] = Math.max(0, Math.min(4, a[v] + dir)); if (a[v] === state.a[v]) return;
      applyNetflow(a, id);
    } });
    var vbW = +g.getAttribute('width'); g.removeAttribute('width'); g.removeAttribute('height'); g.style.maxWidth = Math.round(vbW * 1.3) + 'px';
    root.appendChild(el('section', { 'class': 'card hero' }, [
      el('div', { 'class': 'herohead' }, [
        el('div', {}, [el('h2', { text: '2. Netflow vector' }),
          el('p', { 'class': 'intro', text: 'Type the netflow vector, or use ▲ and ▼ under each vertex in the picture to add or remove inflow half-edges.' })])]),
      netRow,
      el('div', { 'class': 'subhead' }, [el('h2', { text: '3. Framing' }),
        el('p', { 'class': 'intro', text: 'Choose a preset, or drag any edge near one of its ends to reorder it at that vertex.' })]),
      presets,
      el('div', { 'class': 'graphwrap' }, [g]),
      el('p', { 'class': 'hint pulsenote', text: 'The highlighted path is a random route from an inflow half-edge to y. Routes are the building blocks of permutation flows.' }),
      el('div', { 'class': 'row wrap' }, [
        el('button', { type: 'button', 'class': 'ghost' + (state.io && state.io.mode === 'export' ? ' on' : ''), id: 'btn-export', onclick: function () { state.io = state.io && state.io.mode === 'export' ? null : { mode: 'export' }; renderSetup(); } }, ['Export framed graph and netflow vector'])]),
      state.io && state.io.mode === 'export' ? ioPanel(s) : null
    ]));

    // ---- sticky summary bar
    var vprobs = C.validate(s);
    var vol = vprobs.length ? 0 : C.lidskiiVolume(s), uns = vprobs.length ? 0 : C.countUnshuffled(s), tooBig = vol > MAX_OBJECTS, big = !tooBig && vol > BIG_OBJECTS;
    var aStr = '(' + s.a.concat([-total]).join(', ') + ')';
    function count(id, val, label, note) {
      return el('div', { 'class': 'count', title: note }, [el('span', { 'class': 'cnum', id: id, text: String(state.lastCounts && state.lastCounts[id] != null ? state.lastCounts[id] : val) }), el('span', { 'class': 'clab', text: label })]);
    }
    var blocked = tooBig || vprobs.length > 0;
    var bar = el('div', { 'class': 'sumbar' + (blocked ? ' too' : big ? ' big' : ''), role: 'region', 'aria-label': 'Summary' }, [
      el('div', { 'class': 'sumspec' }, [
        el('div', { 'class': 'mono' }, [gname(s) + ' · a = ' + aStr]),
        el('div', { 'class': 'hint', text: (state.twist === 'twisted' ? 'twisted' : state.twist === 'planar' ? 'planar' : state.twist === 'length' ? 'length' : 'custom') + ' framing, inflows ' + (state.xpos === 'custom' ? 'custom' : state.xpos) + ' · d = ' + (s.E.length - s.n) })]),
      el('div', { 'class': 'counts', 'aria-live': 'polite' }, [
        count('cnt-uns', uns, uns === 1 ? 'permutation flow' : 'permutation flows', 'Saturated permutation flows, counted by the Kostant partition function'),
        total > 1 ? count('cnt-vol', vol, vol === 1 ? 'flow shuffle' : 'flow shuffles', 'Saturated permutation flow shuffles, the normalized volume of the flow polytope') : null]),
      el('div', { 'class': 'sumgo' }, [
        vprobs.length ? el('span', { 'class': 'sizenote', text: vprobs[0].charAt(0).toUpperCase() + vprobs[0].slice(1) + '.' })
          : tooBig ? el('span', { 'class': 'sizenote', text: 'Above the limit of ' + MAX_OBJECTS.toLocaleString() + '. Reduce n or the netflow.' })
          : big ? el('span', { 'class': 'sizenote', text: 'Large setup: computing may take a few seconds.' }) : null,
        el('button', { type: 'button', 'class': 'primary', id: 'btn-compute', disabled: blocked ? '' : null, onclick: doCompute }, ['Use this framing →'])])
    ]);
    root.appendChild(bar);
    tickCounts({ 'cnt-uns': uns, 'cnt-vol': vol });
    if (focusId) { var f = document.getElementById(focusId); if (f && (lastKbd || f.tagName === 'INPUT')) { f.focus(); if (f.select && f.type === 'number') try { f.select(); } catch (e) { } } }
    if (!state.drag) startPulse();
  }
  // numbers in the summary bar count to their new values
  function tickCounts(to) {
    var from = state.lastCounts || to; state.lastCounts = to;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    Object.keys(to).forEach(function (id) {
      var e = document.getElementById(id); if (!e) return;
      var a = from[id] == null ? to[id] : from[id], b = to[id];
      if (a === b || reduce) { e.textContent = b.toLocaleString(); return; }
      e.classList.add('changing');
      var t0 = performance.now(), dur = 520;
      (function step(t) {
        var u = Math.min(1, (t - t0) / dur), k = 1 - Math.pow(1 - u, 3);
        e.textContent = Math.round(a + (b - a) * k).toLocaleString();
        if (u < 1) requestAnimationFrame(step); else e.classList.remove('changing');
      })(t0);
    });
  }

  // a random route lights up from an inflow half-edge to y, again and again
  var pulseTimer = null, lastKbd = false;
  window.addEventListener('keydown', function () { lastKbd = true; }, true);
  window.addEventListener('pointerdown', function () { lastKbd = false; }, true);
  function stopPulse() { if (pulseTimer) clearTimeout(pulseTimer); pulseTimer = null; }
  function startPulse() {
    stopPulse();
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    pulseTimer = setTimeout(pulse, 350);
  }
  function pulse() {
    var svg = document.querySelector('#setup svg.graph'), s = state.setup;
    if (!svg || state.stage !== 'setup' || state.drag) return;
    state.pulseIdx = ((state.pulseIdx == null ? -1 : state.pulseIdx) + 1) % s.X.length;
    var X = s.X[state.pulseIdx], v = X.v, w;
    var seq = [X.id];
    var mm = C.meta(s); w = v;
    while (w < s.n) { var O = s.outOrd[w]; if (!O.length) return; var e0 = O[Math.floor(Math.random() * O.length)]; seq.push(e0); w = mm.head[e0]; }
    seq.push('y');
    var old = svg.querySelector('g.pulse'); if (old) old.remove();
    var gp = sv('g', { 'class': 'pulse', style: 'stroke:' + xColor(s, X.id) }), step = 0.42;
    seq.forEach(function (e, i) {
      var src = svg.querySelector('path.edge[data-edge="' + e + '"]'); if (!src) return;
      var p = sv('path', { d: src.getAttribute('d'), pathLength: '1', 'class': 'pseg' });
      p.style.animationDelay = (i * step) + 's'; p.style.animationDuration = step + 's';
      gp.appendChild(p);
    });
    var layers = svg.querySelectorAll(':scope > g'); svg.insertBefore(gp, layers[1] || null);
    var dur = seq.length * step * 1000;
    pulseTimer = setTimeout(function () { gp.classList.add('fade'); pulseTimer = setTimeout(pulse, 700); }, dur + 500);
  }
  function btn(text, fn, active) { return el('button', { type: 'button', 'class': 'ghost' + (active ? ' on' : ''), 'aria-pressed': active ? 'true' : 'false', onclick: fn }, [text]); }
  function tile(k, v, note) { return el('div', { 'class': 'tile' }, [el('div', { 'class': 'tk', text: k }), el('div', { 'class': 'tv', text: v }), el('div', { 'class': 'tn', text: note })]); }
  function heroSection(title, right, intro, kids, id) {
    return el('section', { 'class': 'card hero', id: id || null }, [el('div', { 'class': 'titlerow' }, [el('h2', { text: title }), right]), intro ? el('p', { 'class': 'intro', text: intro }) : null].concat(kids));
  }
  function section(title, intro, kids, id) { return el('section', { 'class': 'card', id: id || null }, [el('h2', { text: title }), intro ? el('p', { 'class': 'intro', text: intro }) : null].concat(kids)); }

  function doCompute() {
    var s = JSON.parse(JSON.stringify(state.setup));
    var r = C.compute(s, { maxObjects: MAX_OBJECTS });
    if (r.error) { document.getElementById('btn-compute').insertAdjacentElement('afterend', el('span', { 'class': 'warn', text: r.error })); return; }
    state.result = r; state.resultKey = setupKey(state.setup); state.history = []; state.trace = null; state.showFull = false; state.builder = newBuilder(s); state.mode = 'define';
    r.classByKey = {}; r.classes.forEach(function (c) { r.classByKey[c.piKey] = c.id; });
    r.classCuts = r.classes.map(function (c) { var o = r.objs[c.rep], cc = []; for (var v = 0; v < s.n; v++) cc.push(C.cutsOf(s, o.words, v, r.meta) || []); return cc; });
    state.objType = state.objType || 'pfs'; if (['pfs', 'pf', 'if'].indexOf(state.objType) < 0) state.objType = 'pfs'; state.shuffled = state.objType === 'pfs' && s.X.length > 1;
    var bottoms = r.objs.filter(function (o) { return o.down.length === 0; });
    state.cur = bottoms.length ? bottoms[0].id : 0; state.curCls = r.objs[state.cur].cls;
    setStage('explore');
  }
  function setupKey(s) { return JSON.stringify([s.E, s.inOrd, s.outOrd, s.xOrder, s.a]); }
  function resultFresh() { return !!state.result && state.resultKey === setupKey(state.setup); }
  function curStep() { return state.stage === 'overview' ? (state.ovPage === 'ps' ? 'example' : 'overview') : state.stage === 'setup' ? (state.gconfirmed ? 'framing' : 'graph') : (state.mode === 'define' ? 'object' : 'explore'); }
  function updateNav() {
    var cur = curStep(), okG = !graphProblems(state.setup).length && state.setup.E.length, fresh = resultFresh();
    [['overview', true], ['example', true], ['graph', true], ['framing', okG], ['object', fresh], ['explore', fresh]].forEach(function (p2) {
      var b = document.getElementById('tab-' + p2[0]); if (!b) return;
      b.setAttribute('aria-current', cur === p2[0] ? 'step' : 'false'); b.disabled = !p2[1];
      b.title = p2[1] ? '' : p2[0] === 'framing' ? 'Fix the graph first.' : 'Press "Use this framing" on the framing step first.';
    });
  }
  function go(step) {
    if (step === 'overview' || step === 'example') { state.ovPage = step === 'example' ? 'ps' : 'oru'; setStage('overview'); }
    else if (step === 'graph') { state.gconfirmed = false; setStage('setup'); }
    else if (step === 'framing') { state.gconfirmed = true; setStage('setup'); }
    else if (resultFresh()) {
      if (step === 'object') { if (state.mode !== 'define' || !state.builder) { state.mode = 'define'; state.builder = newBuilder(state.result.setup); } }
      else if (state.mode !== 'interact') { state.mode = 'interact'; state.builder = null; }
      setStage('explore');
    }
    window.scrollTo(0, 0);
  }
  function setStage(st) {
    state.stage = st;
    document.getElementById('setup').hidden = st !== 'setup';
    document.getElementById('explore').hidden = st !== 'explore';
    document.getElementById('overview').hidden = st !== 'overview';
    var sn = document.getElementById('storynav'); if (sn) { sn.textContent = ''; sn.hidden = true; } document.getElementById('overview').classList.remove('story');
    document.body.classList.add('cfpage'); ['overview', 'setup', 'explore'].forEach(function (id) { document.getElementById(id).classList.add('cf'); }); // colour-field style on every page
    if (st === 'setup') renderSetup(); else if (st === 'overview') renderOverview(); else renderExplore();
    updateNav(); setHdr();
  }


  // ------------------------------------------------------------ building a flow vertex by vertex
  function renderBuilder() {
    var r = state.result, s = r.setup, m = r.meta, B = state.builder, n = s.n;
    var words = C.wordsFromCuts(s, B.cuts), v = B.cuts.length, done = v === n;
    var preview = null;
    if (!done && (B.part.length || B.hover != null)) preview = C.wordsFromCuts(s, B.cuts.concat([B.part.concat(B.hover != null ? [B.hover] : [])]));
    var shown = preview || words, entries = {};
    r.allItems.forEach(function (it) { entries[it] = (shown[it] || []).map(function (l) { return { letter: l, items: [], key: null }; }); });
    var pseudo = { words: shown, entries: entries, sigma: {} };
    var kids = [el('div', { 'class': 'scroll' }, [drawGraph(s, pseudo, { activeVertex: done ? -1 : v, intflow: isInt() })])];
    if (!done) {
      var ip = C.inPerm(s, words, v), L = s.outOrd[v], bi = B.part.length, eNow = L[bi];
      var nextVals = {};
      r.classCuts.forEach(function (cc) {
        for (var u = 0; u < v; u++) if (cc[u].join() !== B.cuts[u].join()) return;
        for (var q = 0; q < bi; q++) if (cc[v][q] !== B.part[q]) return;
        nextVals[cc[v][bi]] = true;
      });
      var lastCut = bi ? B.part[bi - 1] : 0, fixed = {}; B.part.forEach(function (c) { fixed[c] = true; });
      var row = el('div', { 'class': 'cutrow', role: 'group', 'aria-label': 'Where the letters on ' + lab(eNow, m) + ' end' });
      function cutBtn(k) {
        var ok = !!nextVals[k];
        return el('button', { type: 'button', 'class': 'cut' + (B.hover === k ? ' on' : '') + (fixed[k] ? ' fixed' : ''), disabled: ok ? null : '', 'aria-label': 'Cut after ' + k + ' letters: ' + lab(eNow, m) + ' gets ' + (k - lastCut) + ' of them',
          onmouseenter: function () { if (ok && B.hover !== k) { B.hover = k; renderExplore(); } },
          onfocus: function () { if (ok && B.hover !== k) { B.hover = k; renderExplore(); var f = document.querySelector('.cutrow .cut[data-k="' + k + '"]'); if (f) f.focus(); } },
          onclick: function () { if (!ok) return; B.preset = 'custom'; B.part.push(k); B.hover = null; if (B.part.length === L.length - 1) { B.cuts.push(B.part); B.part = []; autoAdvance(B, s); } renderExplore(); var f = document.querySelector('.cutrow .cut:not([disabled])'); if (f) f.focus(); },
          'data-k': String(k) }, ['']);
      }
      row.appendChild(cutBtn(0));
      ip.forEach(function (l, i) {
        row.appendChild(el('span', { 'class': 'letter ' + (l[0] === 'x' ? 'xl' : 'num') + (i < lastCut ? ' done' : '') + (B.hover != null && i >= B.hover ? ' later' : ''), text: isInt() ? '•' : letterText(l) }));
        row.appendChild(cutBtn(i + 1));
      });
      var k = B.hover, isSl = !m.isSplit[eNow];
      var what = isSl ? 'the letters before the cut continue on ' + lab(eNow, m) : 'the next letters follow the new letter ' + m.letter[eNow] + ' on ' + lab(eNow, m);
      var assign = [];
      if (k != null || bi) L.forEach(function (e, i) {
        var c = B.part.concat(k != null ? [k] : []); if (i > c.length) return;
        var a0 = i ? c[i - 1] : 0, a1 = i < c.length ? c[i] : ip.length;
        if (i === c.length && i < L.length - 1) return;
        assign.push(isInt() ? 'ψ(' + lab(e, m) + ') = ' + (a1 - a0 + (m.isSplit[e] ? 1 : 0) - 1) : lab(e, m) + ' gets ' + (m.isSplit[e] ? [m.letter[e]] : []).concat(ip.slice(a0, a1)).map(letterText).join(' '));
      });
      kids.push(el('div', { 'class': 'step' }, [
        el('p', { 'class': 'stepq' }, [el('strong', { text: 'Vertex ' + v + '. ' }), 'The letters arriving here, read bottom to top, are shown below. ' + (L.length > 2 ? 'They are cut into ' + L.length + ' blocks, one for each outgoing edge from bottom to top. Now choose where the block for ' + lab(eNow, m) + ' ends: ' : 'Choose where to cut them: ') + what + (L.length > 2 ? '.' : ', and the rest follow the new letter ' + m.letter[L[1]] + ' on ' + lab(L[1], m) + '.')]),
        row,
        el('p', { 'class': 'hint mono' }, assign.length ? [assign.join('   ·   ')] : ['Point at a cut to preview it on the graph.'])
      ]));
    } else {
      var cid = r.classByKey[C.piKeyOf(s, words)], cl = cid != null ? r.classes[cid] : null;
      var fin = [isInt() ? el('p', { 'class': 'stepq' }, [el('strong', { text: 'Integer flow complete. ' }), 'Its values, by tail vertex and from the top edge down, are ψ = ', el('span', { 'class': 'mono', text: '(' + psiOf({ words: words }).join(', ') + ')' }), '.']) : el('p', { 'class': 'stepq' }, [el('strong', { text: 'Flow complete. ' }), 'The word on y is ', el('span', { 'class': 'mono', text: words.y.map(letterText).join(' ') }), '.'])];
      if (!cl) fin.push(el('p', { 'class': 'warn', text: 'This flow was not found among the computed flows. Please report it.' }));
      else if (s.X.length > 1 && state.shuffled) {
        var members = cl.members.map(function (id) { return r.objs[id]; });
        var consistent = members.filter(function (o) { return B.sig.every(function (l, i) { return o.sigma[l] === i + 1; }); });
        var splitLetters = m.splitLetters;
        var nextOk = {}; consistent.forEach(function (o) { splitLetters.forEach(function (l) { if (o.sigma[l] === B.sig.length + 1) nextOk[l] = true; }); });
        var assigned = {}; B.sig.forEach(function (l, i) { assigned[l] = i + 1; });
        pseudo.sigma = assigned;
        var full = B.sig.length === m.d;
        fin.push(el('p', { 'class': 'stepq' }, full ? [el('strong', { text: 'Shuffle complete. ' }), 'Every split has its shuffle value. Its final summary is:'] :
          [el('strong', { text: 'Now the shuffle. ' }), 'Click the split edges in the order of their shuffle values: the first one you click gets σ = 1, the next σ = 2, and so on. Only splits that can still be completed to a valid shuffle are offered (' + members.length + ' shuffles fit this flow).']));
        var srow = el('div', { 'class': 'row wrap' });
        splitLetters.forEach(function (l) {
          var a2 = assigned[l], ok = !full && !a2 && nextOk[l];
          srow.appendChild(el('button', { type: 'button', 'class': 'ghost sigpick' + (a2 ? ' set' : ''), disabled: ok ? null : '', 'aria-label': a2 ? 't' + l + ' has σ = ' + a2 : 'Give t' + l + ' the value ' + (B.sig.length + 1),
            onclick: function () { B.preset = 'custom'; B.sig.push(l); renderExplore(); } }, [el('span', { 'class': 'mono', text: 't' + sub(l) }), el('span', { 'class': 'sigslot', text: a2 ? String(a2) : (ok ? '+' + (B.sig.length + 1) : '·') })]));
        });
        fin.push(srow);
        if (full) fin.push(summaryView(consistent[0], true));
        var acts = el('div', { 'class': 'row wrap' });
        if (B.sig.length) acts.appendChild(el('button', { type: 'button', 'class': 'ghost', onclick: function () { B.preset = 'custom'; B.sig.pop(); renderExplore(); } }, ['Undo last value']));
        if (full) acts.appendChild(el('button', { type: 'button', 'class': 'primary', onclick: function () { var target = consistent[0]; state.shuffled = true; finishDefine(target.id); } }, ['Explore this permutation flow shuffle']));
        else acts.appendChild(el('button', { type: 'button', 'class': 'ghost', onclick: function () { state.objType = 'pf'; state.shuffled = false; finishDefine(cl.id); } }, ['Skip the shuffle and explore the unshuffled flow']));
        fin.push(acts);
      } else fin.push(el('div', { 'class': 'row' }, [el('button', { type: 'button', 'class': 'primary', onclick: function () { finishDefine(state.shuffled ? cl.rep : cl.id); } }, [isInt() ? 'Explore this integer flow' : 'Explore this permutation flow'])]));
      kids.splice(0, 1, el('div', { 'class': 'scroll' }, [drawGraph(s, pseudo, { activeVertex: -1, shuffled: s.X.length > 1 && state.shuffled, intflow: isInt() })]));
      kids.push(el('div', { 'class': 'step' }, fin));
    }
    var trail = B.cuts.map(function (c, i) { return c.length ? 'v' + i + ': ' + c.join('/') : null; }).filter(Boolean).join('  ·  ');
    var anyChoice = B.part.length || B.cuts.some(function (c) { return c.length; });
    kids.push(el('div', { 'class': 'row wrap' }, [
      el('button', { type: 'button', 'class': 'ghost', disabled: anyChoice ? null : '', onclick: function () { B.preset = 'custom'; undoCut(B); B.sig = []; B.hover = null; renderExplore(); } }, ['Undo last cut']),
      el('button', { type: 'button', 'class': 'ghost', disabled: anyChoice ? null : '', onclick: function () { state.builder = newBuilder(s); renderExplore(); } }, ['Start over']),
      trail ? el('span', { 'class': 'hint', text: 'Cuts so far: ' + trail }) : null
    ]));
    var sh = s.X.length > 1 && state.shuffled, kind = objName();
    var skip = el('button', { type: 'button', 'class': 'dark', id: 'btn-skip', title: 'Go to the Hasse diagram, starting from the minimal ' + kind + ' in the weak order.', onclick: function () { var list = nodes(), b = list.filter(function (o) { return o.down.length === 0; })[0]; finishDefine(b.id); } }, ['Skip this step']);
    var types = objTypeSeg(function () { if (B.preset !== 'custom') loadPreset(B.preset); renderExplore(); });
    var top = el('div', { 'class': 'row wrap presets' }, [
      el('span', { 'class': 'optlab', text: 'Start from' }),
      el('div', { 'class': 'seg', role: 'group', 'aria-label': 'Start from' }, [
        btn('Minimal', function () { loadPreset('min'); renderExplore(); }, B.preset === 'min'),
        btn('Maximal', function () { loadPreset('max'); renderExplore(); }, B.preset === 'max'),
        btn('Random', function () { loadPreset('random'); renderExplore(); }, B.preset === 'random'),
        btn('Custom', function () { state.builder = newBuilder(s); renderExplore(); }, B.preset === 'custom')])]);
    kids.unshift(el('div', { 'class': 'row wrap presets' }, [el('span', { 'class': 'optlab', text: 'Type of object' }), types]), top);
    var sec = heroSection('4. Specify an object of interest', skip, B.preset === 'custom' ? 'Build a ' + kind + ' by going from vertex 0 to vertex ' + n + ' and choosing where to cut ' + (isInt() ? 'the units of flow' : 'the letters') + ' at each vertex' + (sh ? ', then give the splits their shuffle values' : '') + '. Every choice offered leads to a valid saturated object. Or start from one of the choices above.' : 'Here is the ' + (B.preset === 'min' ? 'minimal' : B.preset === 'max' ? 'maximal' : 'randomly chosen') + ' ' + kind + ' in the weak order. Undo cuts to change it, or explore it.', kids, 'sec-builder');
    sec.addEventListener('mouseleave', function () { if (B.hover != null) { B.hover = null; renderExplore(); } });
    return sec;
  }

  function newBuilder(s) { var B = { cuts: [], part: [], hover: null, sig: [], preset: 'custom' }; autoAdvance(B, s); return B; }
  // fill the builder with the minimal, maximal or a random object of the current kind
  function loadPreset(kind) {
    var r = state.result, list = state.shuffled ? r.objs : r.classes, node;
    if (kind === 'min') node = list.filter(function (o) { return o.down.length === 0; })[0];
    else if (kind === 'max') node = list.filter(function (o) { return o.up.length === 0; })[0];
    else node = list[Math.floor(Math.random() * list.length)];
    var cls = state.shuffled ? node.cls : node.id, o = state.shuffled ? node : r.objs[node.rep];
    var B = { cuts: r.classCuts[cls].map(function (c) { return c.slice(); }), part: [], hover: null, sig: [], preset: kind };
    if (state.shuffled) B.sig = Object.keys(o.sigma).sort(function (a2, b2) { return o.sigma[a2] - o.sigma[b2]; });
    state.builder = B;
  }
  function autoAdvance(B, s) { while (B.cuts.length < s.n && s.outOrd[B.cuts.length].length === 1) B.cuts.push([]); }
  function undoCut(B) {
    if (B.part.length) { B.part.pop(); return; }
    while (B.cuts.length && !B.cuts[B.cuts.length - 1].length) B.cuts.pop();
    if (B.cuts.length) { var c = B.cuts.pop(); B.part = c.slice(0, -1); }
  }
  // the final summary as in the paper: (ζ, τ) written as a two-line array, τ above ζ
  function summaryView(o, shuffled) {
    var k = o.zeta.length, cw = 24, W = k * cw + 28, H = shuffled ? 60 : 34, svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'fsum', role: 'img',
      'aria-label': 'Final summary ' + (shuffled ? 'tau ' + o.tau.join(' ') + ' over zeta ' : 'zeta ') + o.zeta.join(' ') });
    if (shuffled) {
      svg.appendChild(sv('path', { d: 'M10 3 Q1 ' + H / 2 + ' 10 ' + (H - 3), 'class': 'paren' }));
      svg.appendChild(sv('path', { d: 'M' + (W - 10) + ' 3 Q' + (W - 1) + ' ' + H / 2 + ' ' + (W - 10) + ' ' + (H - 3), 'class': 'paren' }));
    }
    o.zeta.forEach(function (l, i) {
      var x = 14 + i * cw + cw / 2;
      if (shuffled) svg.appendChild(sv('text', { x: x, y: 23, 'text-anchor': 'middle', 'data-col': l, 'class': 'tauv' + (o.tau[i] === 0 ? ' zero' : ''), text: String(o.tau[i]) }));
      svg.appendChild(sv('text', { x: x, y: H - 11, 'text-anchor': 'middle', 'data-col': l, 'class': 'letter ' + (l[0] === 'x' ? 'xl' : 'num'), text: letterText(l) }));
    });
    return el('span', { 'class': 'row' }, [el('span', { 'class': 'mono', text: shuffled ? '(ζ, τ) =' : 'ζ =' }), svg]);
  }
  function finishDefine(id) {
    state.mode = 'interact'; state.builder = null; state.history = [];
    if (state.shuffled) { state.cur = id; state.curCls = state.result.objs[id].cls; } else { state.curCls = id; state.cur = state.result.classes[id].rep; }
    state.trace = null; renderExplore(); window.scrollTo(0, 0);
  }
  // ------------------------------------------------------------ explore stage
  function nodes() { return state.shuffled ? state.result.objs : state.result.classes; }
  function curNode() { return state.shuffled ? state.result.objs[state.cur] : state.result.classes[state.curCls]; }
  function repObj(node) { return state.shuffled ? node : state.result.objs[node.rep]; }
  function goTo(id) {
    state.history.push({ cur: state.cur, cls: state.curCls, shuffled: state.shuffled });
    if (state.shuffled) { state.cur = id; state.curCls = state.result.objs[id].cls; } else { state.curCls = id; state.cur = state.result.classes[id].rep; }
    state.trace = null; renderExplore();
  }
  function coverLabel(c) {
    if (c.type === 'shuffle') return 'σ: ' + c.info.i + ' ↔ ' + (c.info.i + 1);
    return 'R' + '(t' + sub(c.ruleLetter || c.info.letter) + ')';
  }
  function coverLabelDown(c) { return c.type === 'shuffle' ? coverLabel(c) : 'L(t' + sub(c.ruleLetter || c.info.letter) + ')'; }

  // the integer flow psi(e) = |pi(e)| - 1, listed by tail vertex and, at a vertex, from the top edge down (as in the paper)
  function psiOf(o) {
    if (o.psi) return o.psi;
    var s = state.result.setup, out = [];
    for (var v = 0; v < s.n; v++) s.outOrd[v].slice().reverse().forEach(function (e) { out.push(o.words[e].length - 1); });
    return (o.psi = out);
  }
  function isInt() { return state.objType === 'if'; }
  function objName(plural) { var t = state.objType; return (t === 'if' ? 'integer flow' : t === 'pf' || !state.shuffled ? 'permutation flow' : 'permutation flow shuffle') + (plural ? 's' : ''); }
  // switch the kind of object; keeps the current object when moving between kinds
  function setObjType(t) {
    var r = state.result, was = state.shuffled;
    state.objType = t; state.shuffled = t === 'pfs' && r.setup.X.length > 1;
    if (was && !state.shuffled) state.curCls = r.objs[state.cur].cls;
    if (!was && state.shuffled) state.cur = r.classes[state.curCls].rep;
    state.trace = null;
  }
  var OBJ_TYPES = [['pfs', 'Permutation flow shuffles'], ['pf', 'Permutation flows'], ['if', 'Integer flows'],
    ['cl', 'Cliques of route matchings', 1], ['vy', 'Vineyards', 1], ['gr', 'Groves', 1]];
  function objTypeSeg(after) {
    return el('div', { 'class': 'seg wrapseg', role: 'group', 'aria-label': 'Type of object' }, OBJ_TYPES.map(function (t) {
      var b = btn(t[1], function () { if (t[2] || state.objType === t[0]) return; setObjType(t[0]); after(); }, state.objType === t[0]);
      if (t[2]) { b.disabled = true; b.title = 'Not built yet: to be discussed first.'; }
      return b;
    }));
  }
  function cardSize(o) { var len = isInt() ? psiOf(o).length : o.zeta.length; return { w: Math.max(64, len * 15 + 22), h: state.shuffled ? 50 : 32 }; }
  function drawCard(g, o, x, y, isCur, onclick) {
    var sz = cardSize(o);
    var grp = sv('g', { 'class': 'hcard' + (isCur ? ' cur' : ''), transform: 'translate(' + (x - sz.w / 2) + ',' + (y - sz.h / 2) + ')' });
    grp.appendChild(sv('rect', { width: sz.w, height: sz.h, rx: 7 }));
    if (isInt()) psiOf(o).forEach(function (z, i) { grp.appendChild(sv('text', { x: 18 + i * 15, y: sz.h - 11, 'text-anchor': 'middle', 'class': 'psicard' + (z ? '' : ' zero'), text: String(z) })); });
    else o.zeta.forEach(function (l, i) {
      var cx = 11 + i * 15 + 7;
      if (state.shuffled) grp.appendChild(sv('text', { x: cx, y: 19, 'text-anchor': 'middle', 'class': 'tauv' + (o.tau[i] === 0 ? ' zero' : ''), text: String(o.tau[i]) }));
      grp.appendChild(sv('text', { x: cx, y: sz.h - 11, 'text-anchor': 'middle', 'class': 'letter ' + (l[0] === 'x' ? 'xl' : 'num'), text: letterText(l) }));
    });
    if (onclick) { grp.setAttribute('tabindex', '0'); grp.setAttribute('role', 'button'); grp.addEventListener('click', onclick); grp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onclick(); } }); }
    g.appendChild(grp);
  }
  function drawLocal() {
    var node = curNode(), all = nodes();
    var ups = node.up.map(function (c) { return { c: c, n: all[c.hi] }; }), downs = node.down.map(function (c) { return { c: c, n: all[c.lo] }; });
    var szc = cardSize(repObj(node)), gapX = 22, rowGap = 112;
    function rowW(list) { return list.reduce(function (p, q) { return p + cardSize(repObj(q.n)).w + gapX; }, -gapX); }
    var W = Math.max(rowW(ups), rowW(downs), szc.w, 300) + 40, H = rowGap * 2 + szc.h + 40, cx = W / 2, cyy = H / 2;
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'hasse', role: 'img', 'aria-label': 'Neighbors of the current object in the weak order' });
    var lines = sv('g'), cards = sv('g'), labels = sv('g');
    function place(list, y, up) {
      var x = cx - rowW(list) / 2;
      list.forEach(function (it) {
        var o = repObj(it.n), w = cardSize(o).w, px = x + w / 2; x += w + gapX;
        var y1 = cyy + (up ? -szc.h / 2 : szc.h / 2), y2 = y + (up ? szc.h / 2 : -szc.h / 2);
        lines.appendChild(sv('line', { x1: cx, y1: y1, x2: px, y2: y2, 'class': 'cov ' + it.c.type }));
        var lx = cx + (px - cx) * 0.62, ly = y1 + (y2 - y1) * 0.62, txt = up ? coverLabel(it.c) : coverLabelDown(it.c);
        labels.appendChild(sv('rect', { x: lx - txt.length * 3.6 - 5, y: ly - 10, width: txt.length * 7.2 + 10, height: 19, rx: 9, 'class': 'covbg ' + it.c.type }));
        labels.appendChild(sv('text', { x: lx, y: ly + 4, 'text-anchor': 'middle', 'class': 'covlab ' + it.c.type, text: txt }));
        drawCard(cards, o, px, y, false, function () { goTo(it.n.id); });
      });
    }
    place(ups, cyy - rowGap, true); place(downs, cyy + rowGap, false);
    drawCard(cards, repObj(node), cx, cyy, true, null);
    if (!ups.length) labels.appendChild(sv('text', { x: cx, y: cyy - rowGap + 4, 'text-anchor': 'middle', 'class': 'endnote', text: 'maximal: nothing above' }));
    if (!downs.length) labels.appendChild(sv('text', { x: cx, y: cyy + rowGap + 4, 'text-anchor': 'middle', 'class': 'endnote', text: 'minimal: nothing below' }));
    svg.appendChild(lines); svg.appendChild(cards); svg.appendChild(labels);
    return svg;
  }
  function drawFull() {
    var all = nodes(), layers = [];
    all.forEach(function (o) { (layers[o.rank] = layers[o.rank] || []).push(o); });
    var showLab = all.length <= 130, maxW = 0;
    var cw = showLab ? cardSize(repObj(all[0])).w * 0.62 + 14 : 16;
    layers.forEach(function (L) { maxW = Math.max(maxW, L.length); });
    var W = Math.max(320, maxW * cw + 40), lh = showLab ? 64 : 34, H = layers.length * lh + 30, pos = {};
    layers.forEach(function (L, r) { L.forEach(function (o, i) { pos[o.id] = { x: W / 2 + (i - (L.length - 1) / 2) * cw, y: H - 22 - r * lh }; }); });
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'full', role: 'img', 'aria-label': 'Full Hasse diagram' });
    var curId = curNode().id;
    all.forEach(function (o) { o.up.forEach(function (c) { svg.appendChild(sv('line', { x1: pos[c.lo].x, y1: pos[c.lo].y, x2: pos[c.hi].x, y2: pos[c.hi].y, 'class': 'cov thin ' + c.type })); }); });
    all.forEach(function (o) {
      var p = pos[o.id], g = sv('g', { 'class': 'fnode' + (o.id === curId ? ' cur' : ''), tabindex: '0', role: 'button', onclick: function () { goTo(o.id); } });
      var ro = repObj(o), name = isInt() ? 'ψ = (' + psiOf(ro).join(', ') + ')' : ro.zeta.map(letterText).join('') + (state.shuffled ? '  σ ' + ro.tau.join('') : '');
      g.appendChild(sv('title', { text: name }));
      if (showLab) {
        var t = isInt() ? psiOf(ro).join('') : ro.zeta.map(letterText).join(''), w = t.length * 7.4 + 10;
        g.appendChild(sv('rect', { x: p.x - w / 2, y: p.y - 10, width: w, height: 20, rx: 5 }));
        g.appendChild(sv('text', { x: p.x, y: p.y + 4, 'text-anchor': 'middle', text: t }));
      } else g.appendChild(sv('circle', { cx: p.x, cy: p.y, r: o.id === curId ? 6 : 4 }));
      svg.appendChild(g);
    });
    return svg;
  }

  function renderExplore() {
    updateNav();
    var r = state.result; if (!r) return;
    var s = r.setup, m = r.meta, root = document.getElementById('explore'), node = curNode(), obj = repObj(node), cls = r.classes[obj.cls];
    root.textContent = '';
    var hasShuffles = s.X.length > 1;
    var aStr = '(' + s.a.concat([-s.X.length]).join(', ') + ')';
    var bar = el('div', { 'class': 'row wrap bar' }, [
      el('div', { 'class': 'summary' }, [el('strong', { text: gname(s) }), ' with a = ' + aStr + ' · ' + r.classes.length + ' permutation flows' + (hasShuffles ? ' · ' + r.objs.length + ' shuffles' : '')]),
      el('span', { 'class': 'grow' }),
      state.mode === 'interact' ? objTypeSeg(function () { renderExplore(); }) : null,
      el('button', { type: 'button', 'class': 'ghost', onclick: function () { go('graph'); } }, ['Change graph']),
      el('button', { type: 'button', 'class': 'ghost', onclick: function () { go('framing'); } }, ['Change framing']),
      state.mode !== 'interact' ? null : el('button', { type: 'button', 'class': 'ghost', onclick: function () { var h = state.history.pop(); if (h) { state.cur = h.cur; state.curCls = h.cls; state.shuffled = h.shuffled; state.trace = null; renderExplore(); } }, disabled: state.history.length ? null : '' }, ['Back']),
      state.mode !== 'interact' ? null : el('button', { type: 'button', 'class': 'ghost', onclick: function () { var b = nodes().filter(function (o) { return o.down.length === 0; })[0]; if (b && b.id !== curNode().id) goTo(b.id); } }, ['Go to a minimal element']),
    ]);
    bar.querySelectorAll('button[disabled="null"]').forEach(function (b) { b.removeAttribute('disabled'); });
    root.appendChild(bar);
    if (state.mode === 'define') { root.appendChild(renderBuilder()); return; }

    // operators available at this object, by split letter
    var opsMap = {};
    cls.ops.forEach(function (op) {
      var upC = state.shuffled ? obj.up.filter(function (c) { return c.type === 'flow' && r.objs[c.hi].cls === op.target; })[0] : (op.isCover ? cls.up.filter(function (c) { return c.hi === op.target; })[0] : null);
      var dnC = (state.shuffled ? obj.down : cls.down).filter(function (c) { return c.type === 'flow' && (c.ruleLetter || c.info.letter) === op.letter; })[0];
      var downL = null;
      if (dnC) { var lowCls = state.shuffled ? r.objs[dnC.lo].cls : dnC.lo; var lop = r.classes[lowCls].ops.filter(function (o3) { return o3.letter === op.letter; })[0]; downL = lop ? lop.l : null; }
      opsMap[op.letter] = { up: upC ? upC.hi : null, down: dnC ? dnC.lo : null, upL: op.l, downL: downL, v: op.v };
    });
    var sflips = null;
    if (state.shuffled && hasShuffles) {
      sflips = {};
      obj.up.concat(obj.down).filter(function (c) { return c.type === 'shuffle'; }).forEach(function (c) {
        var weakUp = c.lo === obj.id, i = c.info.i, target = weakUp ? c.hi : c.lo;
        var lowL = c.info.letters.filter(function (l) { return obj.sigma[l] === i; })[0], highL = c.info.letters.filter(function (l) { return obj.sigma[l] === i + 1; })[0];
        if (lowL == null || highL == null) return;
        var dirText = weakUp ? 'goes up' : 'goes down';
        (sflips[lowL] = sflips[lowL] || {}).up = { target: target, letters: c.info.letters,
          label: 'Shuffle flip: σ(t' + lowL + ') becomes ' + (i + 1) + ' and σ(t' + highL + ') becomes ' + i + '; this ' + dirText + ' in the weak order' };
        (sflips[highL] = sflips[highL] || {}).down = { target: target, letters: c.info.letters,
          label: 'Shuffle flip: σ(t' + highL + ') becomes ' + i + ' and σ(t' + lowL + ') becomes ' + (i + 1) + '; this ' + dirText + ' in the weak order' };
      });
    }

    // flow view
    var fs = summaryView(obj, state.shuffled);
    var traceNote;
    if (state.trace) {
      var isRoute = state.trace.items[state.trace.items.length - 1] === 'y';
      traceNote = el('p', { 'class': 'tracenote' }, [el('strong', { text: (isRoute ? 'Route' : 'Prefix') + ' of letter ' + letterText(state.trace.letter) + ' on ' + lab(state.trace.carrier, m) + ': ' }),
        el('span', { 'class': 'mono', text: state.trace.items.map(function (it) { return lab(it, m); }).join(' ') })]);
    } else traceNote = el('p', { 'class': 'hint', text: 'Click any letter on an edge to trace the prefix it stands for. Letters on y give whole routes.' });
    if (isInt()) root.appendChild(section('Integer flow',
      'Each edge carries ψ(e) = |π(e)| − 1, an integer flow on G with netflow d̂ = d + a − (e₀ − eₙ), shown under each vertex. Integer flows are in bijection with permutation flows, so the raising (▲) and lowering (▼) arrows beside a split name move to the neighboring integer flows.',
      [el('div', { 'class': 'scroll' }, [drawGraph(s, obj, { interactive: true, shuffled: false, ops: opsMap, intflow: true })]),
        el('div', { 'class': 'row wrap' }, [el('span', { 'class': 'hint', text: 'Flow vector' }), el('span', { 'class': 'mono', text: 'ψ = (' + psiOf(obj).join(', ') + ')' })])]));
    else root.appendChild(section(state.shuffled ? 'Permutation flow shuffle' : 'Permutation flow',
      'Each edge carries its word π(e). A split edge t starts with its own letter' + (state.shuffled ? ', and the boxed number beside its name is the shuffle value σ(t).' : '.') + ' The orange φ arrows beside a split name apply its raising (▲) or lowering (▼) operator; pointing at one highlights the letter that moves.' + (state.shuffled && hasShuffles ? ' The purple σ arrows beside a shuffle value raise it (▲) or lower it (▼) by one, swapping it with the neighboring value on a split from another inflow half-edge; each shuffle flip therefore has two arrows, one on each value. Pointing at one fills the two values and its tooltip says whether the move goes up or down in the weak order.' : '') + ' Arrows appear only where a move exists.',
      [el('div', { 'class': 'scroll' }, [drawGraph(s, obj, { interactive: true, shuffled: state.shuffled, ops: opsMap, sflips: sflips })]), traceNote,
        el('div', { 'class': 'row wrap' }, [el('span', { 'class': 'hint', text: 'Final summary' }), fs])]));

    // neighborhood
    var legend = el('div', { 'class': 'row wrap legend' }, [el('span', { 'class': 'lg flow', text: 'flow flip (raising or lowering operator)' })]);
    if (state.shuffled && hasShuffles) legend.appendChild(el('span', { 'class': 'lg shuffle', text: 'shuffle flip (swap of consecutive shuffle values)' }));
    var nb = [legend, el('div', { 'class': 'scroll center' }, [drawLocal()])];
    var count = nodes().length;
    if (count <= 600) {
      nb.push(el('div', { 'class': 'row' }, [el('button', { type: 'button', 'class': 'ghost', 'aria-expanded': state.showFull ? 'true' : 'false', onclick: function () { state.showFull = !state.showFull; renderExplore(); } }, [state.showFull ? 'Hide the full diagram' : 'Show the full diagram (' + count + ' elements)'])]));
      if (state.showFull) nb.push(el('div', { 'class': 'scroll center' }, [drawFull()]));
    } else nb.push(el('p', { 'class': 'hint', text: 'The full diagram has ' + count + ' elements, so only the neighborhood is drawn.' }));
    root.appendChild(section('Neighborhood in the weak order', 'The current object is in the middle, its upper covers above and lower covers below. Click a neighbor to move there.', nb));

    // operators
    var tb = el('tbody');
    cls.ops.forEach(function (op) {
      var name = 't' + sub(op.letter), upC, status, action = null;
      if (state.shuffled) upC = obj.up.filter(function (c) { return c.type === 'flow' && r.objs[c.hi].cls === op.target; })[0];
      else upC = op.isCover ? cls.up.filter(function (c) { return c.hi === op.target; })[0] : null;
      if (!op.ok) status = el('span', { 'class': 'pill no', text: 'does not apply: ' + op.why.replace(/([st])(\d+)/g, function (_, c, dg) { return c + sub(dg); }) });
      else if (upC) { status = el('span', { 'class': 'pill yes', text: 'applies: letter ' + letterText(op.l) + ' moves behind ' + op.letter }); action = el('button', { type: 'button', 'class': 'ghost', onclick: function () { goTo(upC.hi); } }, ['Apply R(' + name + ')']); }
      else if (op.target >= 0 && state.shuffled) status = el('span', { 'class': 'pill mid', text: 'applies to π, but this shuffle has no neighbor across that facet' });
      else status = el('span', { 'class': 'pill bad', text: 'rule applies but the result is not a cover (please report)' });
      var dn = (state.shuffled ? obj.down : cls.down).filter(function (c) { return c.type === 'flow' && (c.ruleLetter || c.info.letter) === op.letter; })[0];
      tb.appendChild(el('tr', null, [el('th', { scope: 'row', 'class': 'mono', text: name }), el('td', null, [status]), el('td', null, [action]),
        el('td', null, [dn ? el('button', { type: 'button', 'class': 'ghost', onclick: function () { goTo(dn.lo); } }, ['Apply L(' + name + ')']) : el('span', { 'class': 'hint', text: 'L(' + name + ') does not apply' })])]));
    });
    var opsKids = [el('div', { 'class': 'scroll' }, [el('table', { 'class': 'ops' }, [el('thead', null, [el('tr', null, [el('th', { text: 'Split' }), el('th', { text: 'Raising operator R(t), by the paper’s word rule' }), el('th', { text: '' }), el('th', { text: 'Lowering operator L(t)' })])]), tb])])];
    if (state.shuffled && hasShuffles) {
      var sf = el('div', { 'class': 'row wrap' }, [el('span', { 'class': 'hint', text: 'Shuffle flips:' })]);
      obj.up.concat(obj.down).filter(function (c) { return c.type === 'shuffle'; }).forEach(function (c) {
        var up = c.lo === obj.id;
        sf.appendChild(el('button', { type: 'button', 'class': 'ghost', onclick: function () { goTo(up ? c.hi : c.lo); } }, [(up ? '↑ ' : '↓ ') + 'swap ' + c.info.i + ' and ' + (c.info.i + 1) + ' (on ' + c.info.letters.map(function (l) { return 't' + sub(l); }).join(', ') + ')']));
      });
      if (sf.children.length === 1) sf.appendChild(el('span', { 'class': 'hint', text: 'none from this object' }));
      opsKids.push(sf);
    }
    root.appendChild(section('Operators at this object', 'R(t) takes the letter l that t splits off, deletes l from every word at or after the tail of t, then writes l directly after t.', opsKids));

    // checks
    var ck = r.checks, li = [];
    function check(ok, text) { li.push(el('li', { 'class': ok ? 'ok' : 'fail' }, [el('span', { 'class': 'mark', text: ok ? '✓' : '✗' }), text])); }
    check(ck.saturated === ck.predictedVolume, ck.saturated + ' saturated cliques found from route coherence; the Lidskii formula predicts ' + ck.predictedVolume + '.');
    check(Object.keys(ck.maxCliqueSizes).length === 1 && ck.maxCliqueSizes[ck.d + 1] > 0, 'Every maximal clique has d + 1 = ' + (ck.d + 1) + ' route matchings.');
    check(ck.distinctKeys === ck.saturated && ck.sigmaBijective, 'Cliques map to distinct permutation flow shuffles, each with a bijective shuffle onto 1..d.');
    check(ck.unshuffled === ck.predictedUnshuffled, ck.unshuffled + ' distinct permutation flows; K(d̂) predicts ' + ck.predictedUnshuffled + '.');
    check(ck.acyclic && ck.acyclicClasses, 'The ' + ck.covers + ' facet adjacencies, directed as in Definition 4.1, have no cycle.');
    check(ck.rule.unexplained === 0 && ck.rule.notCover === 0 && ck.rule.notObject === 0, 'The word rule for R(t) applies ' + ck.rule.applicable + ' times and reproduces exactly the flow-flip covers between permutation flows' +
      (ck.rule.unexplained + ck.rule.notCover + ck.rule.notObject ? ' (mismatches: ' + ck.rule.unexplained + ' covers unexplained, ' + ck.rule.notCover + ' results that are not covers, ' + ck.rule.notObject + ' results that are not flows).' : '.'));
    if (ck.problems.length) check(false, ck.problems.length + ' unexpected adjacency problems: ' + ck.problems.slice(0, 3).join('; '));
    root.appendChild(section('Checks on this setup', 'Everything on this page is computed from the definitions of route coherence and cliques, then compared with the paper’s formulas.', [el('ul', { 'class': 'checks' }, li)]));
  }

  // ------------------------------------------------------------ overview: oru3 and its flow polytope, the 3-cube
  var OV_COLORS = ['#4e79a7', '#f28e2b', '#59a14f', '#e15759', '#b07aa1', '#c9a227'];
  function ovData() {
    if (state.ovData) return state.ovData;
    var out = {};
    ['planar', 'twisted'].forEach(function (mode) {
      var s = C.makeSetup(3, [1, 0, 0], 'oruga'); C.applyPreset(s, mode, 'first');
      var r = C.compute(s), bits = r.routes.map(function (rt) { return [1, 2, 3].map(function (v) { return rt.items.indexOf('e' + v + 'b') >= 0 ? 1 : 0; }); });
      var order = r.objs.slice().sort(function (p, q) { return p.rank - q.rank || p.id - q.id; }).map(function (o) { return o.id; });
      var color = {}; order.forEach(function (id, i) { color[id] = OV_COLORS[i % OV_COLORS.length]; });
      out[mode] = { mode: mode, s: s, r: r, bits: bits, color: color, order: order };
    });
    return (state.ovData = out);
  }
  // a darker shade of a #rrggbb color (f = share of the original kept)
  function darken(hex, f) { return '#' + [0, 1, 2].map(function (q) { return ('0' + Math.round(parseInt(hex.substr(1 + 2 * q, 2), 16) * f).toString(16)).slice(-2); }).join(''); }
  function bitStr(b) { return b.join(''); }
  function tripStr(b) { return '(' + b.join(', ') + ')'; }
  function ovState() { if (!state.ov) state.ov = { yaw: -0.62, pitch: 0.42, f: [0.7, 0.35, 0.55], hover: null, explode: 0, explodeAdj: 0.35, sel: { planar: null, twisted: null } }; return state.ov; }

  // An edge of a convex polytope is hidden exactly when every facet containing it faces away from the viewer.
  // facets: [[normal, offset]] for normal . p <= offset; viewer direction from yaw and pitch.
  var CUBE_FACETS = [[[-1, 0, 0], 0], [[0, -1, 0], 0], [[0, 0, -1], 0], [[1, 0, 0], 1], [[0, 1, 0], 1], [[0, 0, 1], 1]];
  var PS_FACETS = [[[-1, 0, 0], 0], [[0, -1, 0], 0], [[0, 0, -1], 0], [[1, 0, 0], 1], [[1, 1, 0], 2], [[1, 1, 1], 3]];
  function edgeHidden(a, b, facets, yaw, pitch) {
    var v = [-Math.sin(yaw) * Math.cos(pitch), -Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)];
    function dot(x, y) { return x[0] * y[0] + x[1] * y[1] + x[2] * y[2]; }
    var front = false, any = false;
    facets.forEach(function (F) {
      if (Math.abs(dot(F[0], a) - F[1]) > 1e-9 || Math.abs(dot(F[0], b) - F[1]) > 1e-9) return;
      any = true; if (dot(F[0], v) > 1e-9) front = true;
    });
    return any && !front;
  }
  // dual graph of a triangulation (or of a subdivision into cells): a node at the centroid of each pulled-apart piece,
  // an edge for each pair of pieces that share a facet; flow flips solid, shuffle flips dashed
  function drawDual(g, nodes, edges, colorOf, onEdge, selEdge) {
    edges.forEach(function (E) {
      var a = nodes[E[0]], b = nodes[E[1]]; if (!a || !b) return;
      var on = selEdge && ((selEdge[0] === E[0] && selEdge[1] === E[1]) || (selEdge[0] === E[1] && selEdge[1] === E[0]));
      g.appendChild(sv('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, 'class': 'dualedge' + (E[2] === 'shuffle' ? ' shuf' : '') + (on ? ' on' : '') }));
      if (onEdge) {
        var hit = sv('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, 'class': 'dualhit', tabindex: '0', role: 'button', 'aria-label': 'compare two adjacent simplices' });
        hit.appendChild(sv('title', { text: 'Click to compare these two simplices' }));
        hit.addEventListener('click', function (ev) { ev.stopPropagation(); if (!state.ovMoved) onEdge(E[0], E[1]); });
        hit.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
        hit.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onEdge(E[0], E[1]); } });
        g.appendChild(hit);
      }
    });
    Object.keys(nodes).forEach(function (id) { var P = nodes[id]; g.appendChild(sv('circle', { cx: P.x, cy: P.y, r: 4.5, 'class': 'dualnode', fill: colorOf(id) })); });
  }
  // a cube [0,1]^3 in orthographic projection; t1 to the right, t2 into the page, t3 up
  var sphereSeq = 0;
  function drawCube(o) {
    var ov = ovState(), S = o.size || 300, sc = S * (o.scale || (o.tets ? 0.40 : 0.42)), cx = S / 2, cy = S / 2 + 6;
    var cyw = Math.cos(ov.yaw), syw = Math.sin(ov.yaw), cp = Math.cos(ov.pitch), sp = Math.sin(ov.pitch);
    function proj(p) {
      var X = p[0] - 0.5, Y = p[1] - 0.5, Z = p[2] - 0.5;
      var x1 = X * cyw - Y * syw, dep = X * syw + Y * cyw;
      return { x: cx + sc * x1, y: cy - sc * (Z * cp + dep * sp), far: dep * cp - Z * sp };
    }
    var PAD = o.pad || 0, svg = sv('svg', { viewBox: (-PAD) + ' ' + (-PAD) + ' ' + (S + 2 * PAD) + ' ' + (S + 2 * PAD), width: S + 2 * PAD, height: S + 2 * PAD, 'class': 'cube', role: 'img', 'aria-label': o.label || 'The flow polytope, a cube' });
    // layers, back to front: hidden edges, faces, the moving point (inside the cube), visible edges, vertices and labels
    var gB = sv('g'), gF = sv('g'), gMid = sv('g'), gFront = sv('g'), gV = sv('g');
    var corners = []; for (var i = 0; i < 8; i++) corners.push([(i >> 2) & 1, (i >> 1) & 1, i & 1]);
    corners.forEach(function (a, i) { corners.forEach(function (b, j) {
      if (j <= i || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) !== 1) return;
      var P = proj(a), Q = proj(b);
      var hid = edgeHidden(a, b, CUBE_FACETS, ov.yaw, ov.pitch);
      (hid ? gB : gFront).appendChild(sv('line', { x1: P.x, y1: P.y, x2: Q.x, y2: Q.y, 'class': 'cedge' + (hid ? ' back' : '') }));
    }); });
    // axes from 000
    ['t₁', 't₂', 't₃'].forEach(function (t, k) {
      var e = [0, 0, 0]; e[k] = 1.28; var P = proj([0, 0, 0]), Q = proj(e), e2 = [0, 0, 0]; e2[k] = 1.42; var L = proj(e2);
      gB.insertBefore(sv('line', { x1: P.x, y1: P.y, x2: Q.x, y2: Q.y, 'class': 'caxis' }), gB.firstChild);
      gB.appendChild(sv('text', { x: L.x, y: L.y + 4, 'text-anchor': 'middle', 'class': 'caxlab', text: t }));
    });
    // tetrahedra, faces sorted back to front
    var EX = o.noExplode ? 0 : o.explode != null ? o.explode : (ov.explode || 0);
    var faces = [], faceCount = {}, dualPos = {}, tetColor = {}; (o.tets || []).forEach(function (T) { tetColor[T.id] = T.color; });
    (o.tets || []).forEach(function (T) {
      var cen = [0, 1, 2].map(function (k) { return T.verts.reduce(function (p, q) { return p + q[k]; }, 0) / 4; });
      var off = cen.map(function (c) { return (c - 0.5) * EX * 1.6; });
      var V = T.verts.map(function (p) { return proj([p[0] + off[0], p[1] + off[1], p[2] + off[2]]); });
      dualPos[T.id] = proj([cen[0] + off[0], cen[1] + off[1], cen[2] + off[2]]);
      [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]].forEach(function (f) {
        var fk = f.map(function (k) { return T.verts[k].join(''); }).sort().join('|'); faceCount[fk] = (faceCount[fk] || 0) + 1;
        faces.push({ T: T, key: fk, pts: f.map(function (k) { return V[k]; }), far: (V[f[0]].far + V[f[1]].far + V[f[2]].far) / 3 });
      });
    });
    faces.sort(function (p, q) { return q.far - p.far; });
    faces.forEach(function (F) {
      var cls = 'tface' + (o.sel != null ? (F.T.id === o.sel ? ' on' : ' dim') : '');
      var poly = sv('polygon', { points: F.pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' '), 'class': cls, fill: F.T.color, stroke: F.T.color });
      if (o.onSelect) { poly.addEventListener('click', function (ev) { if (!state.ovMoved) o.onSelect(F.T.id); }); poly.style.cursor = 'pointer'; }
      // with the simplices closed up, a face shared by two of them is inside the cube: let clicks reach the outer faces
      if (EX < 0.01 && faceCount[F.key] > 1) poly.style.pointerEvents = 'none';
      gF.appendChild(poly);
    });
    // vertices
    var selOff = [0, 0, 0];
    (o.tets || []).forEach(function (T) { if (T.id !== o.sel) return; selOff = [0, 1, 2].map(function (k) { return (T.verts.reduce(function (p, q) { return p + q[k]; }, 0) / 4 - 0.5) * EX * 1.6; }); });
    corners.forEach(function (c) {
      var P = proj([c[0] + selOff[0], c[1] + selOff[1], c[2] + selOff[2]]), b = bitStr(c), hot = o.hot && o.hot.indexOf(b) >= 0;
      if (o.tets && o.tets.length && !hot) return;
      var hc = hot && o.hotColor && o.hotColor[b];
      gV.appendChild(sv('circle', { cx: P.x, cy: P.y, r: hot ? 6 : 4, 'class': 'cvert' + (hot ? ' hot' + (o.tealHot && !hc ? ' teal' : '') : ''), style: hc ? 'fill:' + hc : null }));
      var lx = P.x + (P.x >= cx ? 9 : -9);
      if (o.routeLabels) routeGlyph(gV, lx, P.y - 9, c, P.x < cx, hot);
      else gV.appendChild(sv('text', { x: lx, y: P.y - 7, 'text-anchor': P.x >= cx ? 'start' : 'end', 'class': 'cvlab' + (hot ? ' hot' + (o.tealHot && !hc ? ' teal' : '') : ''), style: hc ? 'fill:' + hc : null, text: tripStr(c) }));
    });
    // extra segments and marked points (the coherence walkthrough): segs [{a, b, cls}], marks [{p, cls}]
    (o.faces || []).forEach(function (Fc) { gF.appendChild(sv('polygon', { points: Fc.verts.map(function (q) { var P = proj(q); return P.x.toFixed(1) + ',' + P.y.toFixed(1); }).join(' '), 'class': 'cface', fill: Fc.color, stroke: Fc.color })); });
    (o.segs || []).forEach(function (S2) { var P = proj(S2.a), Q = proj(S2.b); gFront.appendChild(sv('line', { x1: P.x, y1: P.y, x2: Q.x, y2: Q.y, 'class': 'cseg ' + (S2.cls || ''), style: S2.color ? 'stroke:' + S2.color : null })); });
    (o.marks || []).forEach(function (M) { var P = proj(M.p); gV.appendChild(sv('circle', { cx: P.x, cy: P.y, r: 4.5, 'class': 'cmark ' + (M.cls || '') })); });
    if (o.point) {
      var po = o.pointOff || [0, 0, 0], q3 = [o.point[0] + po[0], o.point[1] + po[1], o.point[2] + po[2]], Pp = proj(q3);
      if (o.shadow) { // the point's projection to the t1-t2 plane (the floor), joined to it by a hairline, so the motion reads as 3D
        var Sh = proj([q3[0], q3[1], po[2]]);
        gMid.appendChild(sv('ellipse', { cx: Sh.x, cy: Sh.y, rx: 5.5, ry: Math.max(1.6, 5.5 * Math.abs(sp)), 'class': 'cshadow' }));
        gMid.appendChild(sv('line', { x1: Sh.x, y1: Sh.y, x2: Pp.x, y2: Pp.y, 'class': 'chair' }));
      }
      if (o.sphere) { // light 3D shading: a radial gradient with the highlight up and to the left
        var gid = 'sph' + (++sphereSeq), defs = sv('defs'), rg = sv('radialGradient', { id: gid, cx: '0.36', cy: '0.32', r: '0.7' });
        [['0', '#d9f5f3'], ['0.45', '#2fb3ae'], ['1', '#0a5553']].forEach(function (S2) { rg.appendChild(sv('stop', { offset: S2[0], 'stop-color': S2[1] })); });
        defs.appendChild(rg); svg.insertBefore(defs, svg.firstChild);
        gMid.appendChild(sv('circle', { cx: Pp.x, cy: Pp.y, r: 7.5, 'class': 'cpoint sphere', style: 'fill:url(#' + gid + ')' }));
      } else gMid.appendChild(sv('circle', { cx: Pp.x, cy: Pp.y, r: 6.5, 'class': 'cpoint teal' }));
    }
    if (o.dual) { var gD = sv('g', { 'class': 'dual' }); drawDual(gD, dualPos, o.dual, function (id) { return tetColor[id]; }, o.onDualEdge, o.dualSel); gV.insertBefore(gD, gV.firstChild); }
    svg.appendChild(gB); svg.appendChild(gF); svg.appendChild(gMid); svg.appendChild(gFront); svg.appendChild(gV);
    // drag to rotate
    svg.addEventListener('pointerdown', function (ev) {
      var x0 = ev.clientX, y0 = ev.clientY, yaw0 = ov.yaw, p0 = ov.pitch; state.ovMoved = false;
      function mvF(e2) {
        var dx = e2.clientX - x0, dy = e2.clientY - y0; if (Math.abs(dx) + Math.abs(dy) > 4) state.ovMoved = true;
        if (!state.ovMoved) return; // below the drag threshold: keep the drawing, so the click lands on the simplex
        ov.yaw = yaw0 + dx * 0.012; ov.pitch = Math.max(-1.3, Math.min(1.3, p0 + dy * 0.012)); ovRedraw();
      }
      function upF() { window.removeEventListener('pointermove', mvF); window.removeEventListener('pointerup', upF); setTimeout(function () { state.ovMoved = false; }, 0); }
      window.addEventListener('pointermove', mvF); window.addEventListener('pointerup', upF);
    });
    return svg;
  }
  // On the oru3 page the flow point drifts slowly through the inside of the cube (a slow Lissajous path, staying
  // strictly inside), until the user moves a slider or picks a route. Off for prefers-reduced-motion.
  // a tiny drawing of the route of oru3 that a cube vertex stands for: the upper edge t where the coordinate is 1,
  // the lower edge s where it is 0
  // twist: draw each pair of edges as in the twisted framing, where they swap sides just before the head
  function routeGlyph(g, x, y, bits, alignEnd, hot, step, amp, twist) {
    step = step || 13; amp = amp || 9;
    var w = 3 * step, x0 = alignEnd ? x - w : x, gg = sv('g', { 'class': 'rglyph' + (hot ? ' hot' : '') });
    gg.appendChild(sv('title', { text: 'the route x₁ ' + bits.map(function (b2, k) { return b2 ? 't' + sub(k + 1) : 's' + sub(k); }).join(' ') + ' y' }));
    for (var k = 0; k < 3; k++) {
      var a = x0 + k * step, b = a + step, m = (a + b) / 2;
      var tw = Array.isArray(twist) ? !!twist[k + 1] : !!twist;
      var arc = function (sgn) { return tw
        ? 'M' + a + ' ' + y + ' C' + (a + step * 0.4) + ' ' + (y + sgn * amp * 1.4) + ' ' + (b - step * 0.4) + ' ' + (y - sgn * amp * 1.4) + ' ' + b + ' ' + y
        : 'M' + a + ' ' + y + ' Q' + m + ' ' + (y + sgn * amp) + ' ' + b + ' ' + y; };
      [-1, 1].forEach(function (sgn) { gg.appendChild(sv('path', { d: arc(sgn), 'class': 'rg-bg' })); });
      gg.appendChild(sv('path', { d: arc(bits[k] ? -1 : 1), 'class': 'rg-on' }));
    }
    for (k = 0; k <= 3; k++) gg.appendChild(sv('circle', { cx: x0 + k * step, cy: y, r: 1.6, 'class': 'rg-v' }));
    g.appendChild(gg);
  }

  // Slow drifts of the flow point through the inside of a polytope, with a play / pause button. Moving a slider or
  // clicking a point pauses it; the button resumes it. Paused from the start under prefers-reduced-motion.
  var anims = {};
  function animControl(key, st, posFn, redraw, active) {
    if (st.paused == null) st.paused = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var btnEl = el('button', { type: 'button', 'class': 'playbtn', id: key + '-play' });
    function label() { btnEl.textContent = st.paused ? '▶' : '❚❚'; btnEl.setAttribute('aria-label', st.paused ? 'Play the animation' : 'Pause the animation'); btnEl.title = st.paused ? 'Play' : 'Pause'; }
    function stop() { if (anims[key]) cancelAnimationFrame(anims[key]); anims[key] = null; }
    function run() {
      stop(); if (st.paused) return;
      var t0 = performance.now() - (st.animT || 0), last = 0;
      (function frame(now) {
        if (!active() || st.paused || !document.body.contains(btnEl)) { anims[key] = null; return; }
        var t = (now - t0) / 1000; st.animT = now - t0;
        if (now - last > 40) { last = now; st.f = posFn(t); redraw(); }
        anims[key] = requestAnimationFrame(frame);
      })(performance.now());
    }
    function pause() { st.paused = true; stop(); label(); }
    btnEl.addEventListener('click', function () { st.paused = !st.paused; label(); if (st.paused) stop(); else run(); });
    label();
    return { button: btnEl, pause: pause, run: run };
  }
  var ovRedrawers = [];
  function ovRedraw() { ovRedrawers.forEach(function (f) { f(); }); }

  // "one unit in →" above the inflow x1 and "one unit out →" above the outflow y
  function unitLabels(svg) {
    // make the y half-edge as long as x1 (card A only), moving the y label with it
    var px = svg.querySelector('path.edge[data-edge="x1"]'), py = svg.querySelector('path.edge[data-edge="y"]');
    if (px && py) {
      var nx = px.getAttribute('d').match(/-?[\d.]+/g).map(Number), ny = py.getAttribute('d').match(/-?[\d.]+/g).map(Number), Lx = Math.abs(nx[2] - nx[0]), grow = Lx - (ny[2] - ny[0]);
      py.setAttribute('d', 'M' + ny[0] + ' ' + ny[1] + ' L' + (ny[0] + Lx) + ' ' + ny[3]);
      svg.querySelectorAll('text.xname').forEach(function (t) { if (t.textContent === 'y') t.setAttribute('x', +t.getAttribute('x') + grow); });
      var vb = svg.getAttribute('viewBox').split(' ').map(Number); vb[2] += Math.max(0, grow); svg.setAttribute('viewBox', vb.join(' '));
    }
    // the words above, an arrow below them and above the half-edge
    [['x1', 'one unit in'], ['y', 'one unit out']].forEach(function (L) {
      var pth = svg.querySelector('path.edge[data-edge="' + L[0] + '"]'); if (!pth) return;
      var nums = pth.getAttribute('d').match(/-?[\d.]+/g).map(Number), x0 = Math.min(nums[0], nums[2]), x1 = Math.max(nums[0], nums[2]), yy = nums[1], mx = (x0 + x1) / 2;
      svg.appendChild(sv('text', { x: mx, y: yy - 28, 'text-anchor': 'middle', 'class': 'unitlab', text: L[1] }));
      svg.appendChild(sv('path', { d: 'M' + (x0 + 4) + ' ' + (yy - 14) + ' L' + (x1 - 6) + ' ' + (yy - 14), 'class': 'unitarrow' }));
      svg.appendChild(sv('path', { d: 'M' + (x1 - 2) + ' ' + (yy - 14) + ' l-8 -4.5 l0 9 z', 'class': 'unithead' }));
    });
  }
  // overlay the flow f on the graph of oru3: stroke width tracks the flow on each edge
  function flowOverlay(svg, f, route) {
    var old = svg.querySelector('g.fov'); if (old) old.remove();
    var g = sv('g', { 'class': 'fov' }), val = { x1: 1, y: 1 };
    for (var v = 1; v <= 3; v++) { val['e' + v + 'b'] = f[v - 1]; val['e' + v + 'a'] = 1 - f[v - 1]; }
    Object.keys(val).forEach(function (e) {
      var src = svg.querySelector('path.edge[data-edge="' + e + '"]'); if (!src || val[e] < 0.005) return;
      g.appendChild(sv('path', { d: src.getAttribute('d'), 'class': 'fpath teal' + (route ? ' route' : ''), 'stroke-width': (2 + 11 * val[e]).toFixed(1) }));
    });
    var layers = svg.querySelectorAll(':scope > g'); svg.insertBefore(g, layers[1] || null);
  }

  function renderOverview() {
    var root = document.getElementById('overview');
    stopPulse(); ovRedrawers = []; psRedrawers = []; root.textContent = '';
    if (state.ovPage === 'ps') { renderPSOverview(root); return; }
    var D = ovData(), ov = ovState();
    var sP = D.planar.s, rP = D.planar.r, m = rP.meta;

    // ---- card A: from a graph to a polytope
    var gA = drawGraph(sP, null, {}); gA.removeAttribute('height'); gA.setAttribute('width', '100%'); gA.style.maxWidth = '640px';
    unitLabels(gA);
    var cubeA = el('div', { 'class': 'cubebox' }), fvals = el('div', { 'class': 'fvals mono teal' });
    var anim = animControl('ov', ov, function (t) { return [0.5 + 0.38 * Math.sin(0.359375 * t), 0.5 + 0.38 * Math.sin(0.484375 * t + 1.1), 0.5 + 0.38 * Math.sin(0.265625 * t + 2.3)]; },
      function () { redrawA(); }, function () { return state.stage === 'overview' && state.ovPage !== 'ps'; });
    function routeOfF() { var b = ov.f.map(function (x) { return x === 0 || x === 1 ? x : null; }); return b.indexOf(null) < 0 ? bitStr(b) : null; }
    function redrawA() {
      var rb = routeOfF();
      cubeA.textContent = ''; cubeA.appendChild(drawCube({ size: 340, point: ov.f, shadow: true, sphere: true, hot: rb ? [rb] : [], tealHot: true, routeLabels: !!ov.routeLabels, label: 'The flow polytope of oru3, the unit cube' }));
      flowOverlay(gA, ov.f, !!rb);
      fvals.textContent = 'φ = (' + ov.f.map(function (x) { return x.toFixed(2); }).join(', ') + ')' + (rb ? '  ·  a vertex: the unit flow along the route ' + tripStr(rb.split('')) : '');
      chips.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-bits') === rb); });
      sliders.forEach(function (inp, k) { if (+inp.value !== Math.round(ov.f[k] * 100)) inp.value = String(Math.round(ov.f[k] * 100)); });
    }
    var sliders = [0, 1, 2].map(function (k) {
      return el('input', { type: 'range', min: '0', max: '100', value: String(Math.round(ov.f[k] * 100)), id: 'ov-f' + (k + 1), 'aria-label': 'Flow on t' + (k + 1),
        oninput: function (ev) { anim.pause(); ov.f[k] = +ev.target.value / 100; redrawA(); } });
    });
    function chipGlyph(b) { var g2 = sv('svg', { viewBox: '0 0 48 22', width: 80, height: 37, 'class': 'chipglyph', 'aria-hidden': 'true' }); routeGlyph(g2, 4, 11, b, false, false, 13.3, 7); return g2; }
    var chips = el('div', { 'class': 'row wrap routechips teal', role: 'group', 'aria-label': 'The 8 routes' });
    D.planar.bits.forEach(function (b, i) {
      var desc = b.map(function (x, k) { return x ? 't' + sub(k + 1) : 's' + sub(k); }).join(' ');
      chips.appendChild(el('button', { type: 'button', 'class': 'rchip', 'data-bits': bitStr(b), title: 'x₁ ' + desc + ' y',
        onclick: function () { anim.pause(); ov.f = b.slice(); redrawA(); } }, [el('span', { 'class': 'mono', text: tripStr(b) }), chipGlyph(b)]));
    });
    ovRedrawers.push(redrawA);
    var sliderBox = el('div', { 'class': 'sliders' }, sliders.map(function (inp, k) { return el('label', { 'class': 'sl' }, [el('span', { 'class': 'mono', text: 'φ(t' + sub(k + 1) + ')' }), inp]); }));
    root.appendChild(el('section', { 'class': 'card ovhero', id: 'ov-title' }, [
      el('h2', { text: 'The set of all flows through a network is a polytope.' }),
      el('p', { 'class': 'herolead', text: 'Let’s explore.' })]));
    root.appendChild(section('A basic example: the 3-oruga graph', null, [
      el('p', { 'class': 'intro' }, ['The 3-oruga graph has three pairs of parallel edges. Send one unit of flow in at vertex 0 and out at vertex 3. The flow splits at each vertex. The flow in all six edges is determined by the flow φ(t₁), φ(t₂), φ(t₃) in the upper three edges, so the flow polytope F', el('sub', { text: 'G' }), '(a) is the unit cube.']),
      el('div', { 'class': 'ovrow' }, [
        el('div', { 'class': 'ovcol grow' }, [el('div', { 'class': 'graphwrap' }, [gA]), sliderBox, fvals,
          el('p', { 'class': 'intro', text: 'Its 8 vertices are the unit flows along a single route from the inflow to y, one for each choice of s or t at every step. Click a route to move the flow to that vertex.' }), chips]),
        el('div', { 'class': 'ovcol' }, [el('div', { 'class': 'animbox' }, [cubeA, anim.button]),
          el('label', { 'class': 'chk' }, [el('input', { type: 'checkbox', id: 'ov-routelabels', checked: ov.routeLabels ? '' : null, onchange: function (ev) { ov.routeLabels = ev.target.checked; redrawA(); } }), ' Label the vertices by their routes']),
          el('p', { 'class': 'hint', text: 'Drag the cube to turn it.' })])])
    ], 'ov-flows'));
    redrawA();
    anim.run();

    // ---- card B, first part: simplices as collections of routes, then framings and coherence
    // a stack of route glyphs, highest route first, with each route's coordinates beside it; clash marks two crossing routes
    function routeStack(list, clashW, twist) {
      var gap = 34, H = list.length * gap + 8, svg = sv('svg', { viewBox: '0 0 190 ' + H, width: 190, height: H, 'class': 'rstack', role: 'img', 'aria-label': 'the routes ' + list.map(function (L) { return tripStr(L.bits); }).join(', ') });
      list.forEach(function (L, i) {
        var y = 22 + i * gap; routeGlyph(svg, 14, y, L.bits, false, true, 26, 12, twist);
        if (L.color) svg.lastChild.querySelectorAll('.rg-on').forEach(function (pth) { pth.style.stroke = L.color; });
        if (L.clash) { svg.lastChild.classList.add('clash'); if (clashW != null) svg.appendChild(sv('circle', { cx: 14 + 26 * clashW, cy: y, r: 6, 'class': 'clashring' })); }
        svg.appendChild(sv('text', { x: 108, y: y + 5, 'class': 'rslab' + (L.clash ? ' clash' : ''), style: L.color ? 'fill:' + L.color : null, text: tripStr(L.bits) }));
      });
      return svg;
    }
    function bitsOf(str) { return str.split('').map(Number); }
    function midOf(a, b) { return a.map(function (x, k) { return (x + b[k]) / 2; }); }
    var exCoh = ['111', '110', '100', '000'], exBad = ['111', '100', '010', '000'];
    var exCubeA = el('div', { 'class': 'cubebox' }), exCubeB = el('div', { 'class': 'cubebox' });
    function redrawEx() {
      exCubeA.textContent = ''; exCubeB.textContent = '';
      exCubeA.appendChild(drawCube({ size: 190, pad: 32, scale: 0.36, noExplode: true, tets: [{ id: 'coh', color: '#12908e', verts: exCoh.map(bitsOf) }], hot: exCoh, tealHot: true, label: 'the simplex of four coherent routes' }));
      exCubeB.appendChild(drawCube({ size: 190, pad: 32, scale: 0.36, noExplode: true, tealHot: true, tets: [{ id: 'bad', color: '#d1495b', verts: exBad.map(bitsOf) }], hot: exBad, hotColor: { '100': '#d1495b', '010': '#d1495b', '111': '#3d4650', '000': '#3d4650' }, label: 'the simplex of four routes with a conflict' }));
    }
    ovRedrawers.push(redrawEx); redrawEx();
    var simplexPart = [
      el('p', { 'class': 'intro' }, ['A full-dimensional simplex is the convex hull of n+1=4 vertices. Since every vertex corresponds to a route, a simplex is a collection of 4 routes, also called a ', el('b', { text: 'clique' }), '.']),
      el('p', { 'class': 'intro' }, ['A clique is ', el('b', { text: 'coherent' }), ' when no two of its routes cross, and has a ', el('b', { text: 'route conflict' }), ' when two of them do.']),
      el('div', { 'class': 'ovrow two' }, [
        el('div', { 'class': 'ovcol tri fr-coh', id: 'ov-ex-coh' }, [el('h3', { text: 'Coherent: no two routes cross' }),
          el('div', { 'class': 'exrow' }, [routeStack(exCoh.map(function (b) { return { bits: bitsOf(b) }; })), exCubeA])]),
        el('div', { 'class': 'ovcol tri fr-bad', id: 'ov-ex-bad' }, [el('h3', { text: 'A conflict: two routes cross' }),
          el('div', { 'class': 'exrow' }, [routeStack(exBad.map(function (b) { var c = b === '100' || b === '010'; return { bits: bitsOf(b), clash: c, color: c ? null : '#3d4650' }; }), 1), exCubeB]),
          el('p', { 'class': 'hint', text: 'The routes (1, 0, 0) and (0, 1, 0) cross at vertex 1: the first arrives on the upper edge t₁ and leaves on the lower edge s₁, and the second does the opposite.' })])
      ])
    ];

    // twist vertices one at a time, then build a coherent collection of routes under that framing
    if (!ov.tw) ov.tw = [false, false, false, false]; // incoming order reversed at vertex v
    if (!ov.two) ov.two = [false, false, false, false]; // outgoing order reversed at vertex v (by dragging an out-edge)
    if (!ov.pick) ov.pick = [];
    if (!ov.pickColor) ov.pickColor = {};
    var PICK_COLORS = ['#d42a2a', '#e3b000', '#2e9e4f', '#1f5fd1'];
    function colorPicks() { // keep each pick's color while it stays picked; new picks get the first free color
      Object.keys(ov.pickColor).forEach(function (k2) { if (ov.pick.indexOf(k2) < 0) delete ov.pickColor[k2]; });
      ov.pick.forEach(function (k2) { if (!ov.pickColor[k2]) { var used = Object.keys(ov.pickColor).map(function (q) { return ov.pickColor[q]; }); ov.pickColor[k2] = PICK_COLORS.filter(function (c) { return used.indexOf(c) < 0; })[0]; } });
    }
    function framed(tw, two) {
      var key = tw.map(Number).join('') + two.map(Number).join('');
      state.ovFramed = state.ovFramed || {};
      if (state.ovFramed[key]) return state.ovFramed[key];
      var s2 = C.makeSetup(3, [1, 0, 0], 'oruga'); C.applyPreset(s2, 'planar', 'first');
      for (var v = 1; v <= 3; v++) if (tw[v]) { var xs = s2.inOrd[v].filter(function (it) { return it[0] === 'x'; }), es = s2.inOrd[v].filter(function (it) { return it[0] !== 'x'; }); s2.inOrd[v] = xs.concat(es.reverse()); }
      for (v = 0; v < 3; v++) if (two[v]) s2.outOrd[v] = s2.outOrd[v].slice().reverse();
      var r2 = C.compute(s2), rid = {};
      r2.routes.forEach(function (rt, q) { rid[[1, 2, 3].map(function (v) { return rt.items.indexOf('e' + v + 'b') >= 0 ? 1 : 0; }).join('')] = q; });
      return (state.ovFramed[key] = { s: s2, r: r2, rid: rid });
    }
    // for each route: the picked routes it conflicts with, and where
    function clashes(F, key) {
      var out = [];
      ov.pick.forEach(function (pk) { if (pk === key) return; var ws = F.r.compareAt(F.rid[key], F.rid[pk]).filter(function (c) { return c.pre * c.suf < 0; }).map(function (c) { return c.w; }); if (ws.length) out.push({ other: pk, ws: ws }); });
      return out;
    }
    var twStack = el('div', { 'class': 'twstack' }), twGraph = el('div', { 'class': 'graphwrap small twgraph' }), twCube = el('div', { 'class': 'cubebox' }), twVerdict = el('span', { 'class': 'twstatus', id: 'ov-tw-verdict', 'aria-live': 'polite' });
    var twBtns = el('div', { 'class': 'row wrap' }), twChips = el('div', { 'class': 'row wrap routechips pairchips', role: 'group', 'aria-label': 'Build a coherent collection of routes' });
    D.planar.bits.forEach(function (b) {
      var key = bitStr(b);
      twChips.appendChild(el('button', { type: 'button', 'class': 'rchip', 'data-bits': key,
        onclick: function () { var at = ov.pick.indexOf(key); if (at >= 0) ov.pick.splice(at, 1); else ov.pick.push(key); redrawTw(); } }, [el('span', { 'class': 'mono', text: tripStr(b) })]));
    });
    function twist(v, side) { if (side === 'out') ov.two[v] = !ov.two[v]; else ov.tw[v] = !ov.tw[v]; var F = framed(ov.tw, ov.two); ov.pick = ov.pick.filter(function (k2, idx) { return ov.pick.slice(0, idx).every(function (k3) { return !F.r.compareAt(F.rid[k2], F.rid[k3]).some(function (c) { return c.pre * c.suf < 0; }); }); }); redrawTw(); }
    // drag an edge end across its vertex: above the vertex puts it on top, below puts it at the bottom
    function dragTwist(item, v, side, ev) {
      var startList = side === 'out' ? framed(ov.tw, ov.two).s.outOrd[v] : framed(ov.tw, ov.two).s.inOrd[v];
      document.body.classList.add('dragging-edge');
      function onMove(e2) {
        var g2 = twGraph.querySelector('svg.graph'); if (!g2) return;
        var pt = toSvg(e2, g2), vc2 = g2.querySelectorAll('circle.vertex')[v]; if (!vc2) return;
        var wantTop = pt[1] < +vc2.getAttribute('cy');
        var F2 = framed(ov.tw, ov.two), L = side === 'out' ? F2.s.outOrd[v] : F2.s.inOrd[v], es = L.filter(function (it) { return it[0] !== 'x'; });
        var isTop = es.indexOf(item) === es.length - 1; // framing lists run bottom to top
        if (wantTop !== isTop) twist(v, side);
      }
      function onUp() { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); document.body.classList.remove('dragging-edge'); }
      window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    }
    // the picked routes on the graph, all the same width; routes sharing an edge run side by side,
    // the highest route on the upper side, by offsetting a sampled copy of the edge along its normal
    function routeLanes(g, ovl, keys, colorOf) {
      keys = keys || ov.pick; colorOf = colorOf || ov.pickColor;
      var sorted = keys.slice().sort(function (a2, b2) { return a2 < b2 ? 1 : a2 > b2 ? -1 : 0; }), use = {};
      sorted.forEach(function (key) { ['x1', 'y'].concat(bitsOf(key).map(function (x, k2) { return 'e' + (k2 + 1) + (x ? 'b' : 'a'); })).forEach(function (e) { (use[e] = use[e] || []).push(key); }); });
      var W2 = 4.5, SP = 6;
      Object.keys(use).forEach(function (e) {
        var src = g.querySelector('path.edge[data-edge="' + e + '"]'); if (!src) return;
        var len = src.getTotalLength(), N = 48, pts = [];
        for (var i = 0; i <= N; i++) { var q = src.getPointAtLength(len * i / N); pts.push([q.x, q.y]); }
        var list = use[e], m2 = list.length;
        list.forEach(function (key, j) {
          var off = ((m2 - 1) / 2 - j) * SP, d = '';
          pts.forEach(function (P2, i2) {
            var A2 = pts[Math.max(0, i2 - 1)], B2 = pts[Math.min(N, i2 + 1)], dx = B2[0] - A2[0], dy = B2[1] - A2[1], L2 = Math.hypot(dx, dy) || 1;
            var nx = dy / L2, ny = -dx / L2; // points up for an edge drawn left to right
            d += (i2 ? ' L' : 'M') + (P2[0] + nx * off).toFixed(1) + ' ' + (P2[1] + ny * off).toFixed(1);
          });
          ovl.appendChild(sv('path', { d: d, 'class': 'proute pk', stroke: colorOf[key], 'stroke-width': W2, 'data-route': key }));
        });
      });
    }
    function redrawTw() {
      var F = framed(ov.tw, ov.two); colorPicks();
      var glyphTw = [false, false, false, false]; for (var gv = 1; gv <= 3; gv++) glyphTw[gv] = ov.tw[gv] !== ov.two[gv - 1]; // edge pair into gv drawn crossed
      // buttons: twist each inner vertex, or jump to the two named framings
      twBtns.textContent = '';
      [1, 2, 3].forEach(function (v) { var b = btn('Twist vertex ' + v, function () { twist(v); }, ov.tw[v]); b.id = 'ov-tw-' + v; twBtns.appendChild(b); });
      var noOut = !ov.two.some(Boolean), named = noOut && !ov.tw[1] && !ov.tw[2] && !ov.tw[3] ? 'the planar framing' : noOut && ov.tw[1] && ov.tw[2] && ov.tw[3] ? 'the twisted framing' : 'a mixed framing';
      var rb = btn('Reset', function () { ov.tw = [false, false, false, false]; ov.two = [false, false, false, false]; ov.pick = []; redrawTw(); }, false); rb.id = 'ov-tw-reset'; twBtns.appendChild(rb);
      twBtns.appendChild(el('span', { 'class': 'hint', id: 'ov-tw-name', text: 'This is ' + named + '.' }));
      // the graph, with picked routes drawn on it; inner vertices are clickable
      twGraph.textContent = '';
      // edges can be grabbed and dragged across the vertex, as on the framing page; that reverses the order there
      var g = drawGraph(F.s, null, { editable: true, onGrab: function (item, v, side, ev) { dragTwist(item, v, side, ev); } });
      g.removeAttribute('height'); g.setAttribute('width', '100%'); g.style.height = '170px';
      g.setAttribute('viewBox', '0 60 ' + g.viewBox.baseVal.width + ' 206'); // fixed frame: twisting must not rescale the drawing
      var ovl = sv('g', { 'class': 'pairov' });
      var layers = g.querySelectorAll(':scope > g'); g.insertBefore(ovl, layers[1] || null);
      var vc = g.querySelectorAll('circle.vertex');
      [1, 2, 3].forEach(function (v) { var C2 = vc[v]; if (!C2) return;
        var hit = sv('circle', { cx: C2.getAttribute('cx'), cy: C2.getAttribute('cy'), r: 16, 'class': 'twhit' + (ov.tw[v] ? ' on' : ''), tabindex: '0', role: 'button', 'aria-label': 'Twist vertex ' + v });
        hit.appendChild(sv('title', { text: 'Click to twist vertex ' + v }));
        hit.addEventListener('click', function () { twist(v); });
        hit.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); twist(v); } });
        g.appendChild(hit); });
      twGraph.appendChild(g);
      routeLanes(g, ovl);
      // chips: picked, available, or blocked by a conflict with a pick
      var nBlocked = 0;
      twChips.querySelectorAll('button').forEach(function (b) {
        var key = b.getAttribute('data-bits'), on = ov.pick.indexOf(key) >= 0, cl = on ? [] : clashes(F, key);
        b.classList.toggle('on', on); b.classList.toggle('pk', on);
        // a picture of the route, drawn in the current framing: a pair of edges is drawn crossed when it is twisted
        var og = b.querySelector('svg.chipglyph'); if (og) og.remove();
        var g2 = sv('svg', { viewBox: '0 0 48 22', width: 80, height: 37, 'class': 'chipglyph', 'aria-hidden': 'true' });
        routeGlyph(g2, 4, 11, bitsOf(key), false, false, 13.3, 7, [false, !!ov.tw[1] !== !!ov.two[0], !!ov.tw[2] !== !!ov.two[1], !!ov.tw[3] !== !!ov.two[2]]);
        g2.querySelectorAll('.rg-on').forEach(function (pth) { pth.style.stroke = on ? ov.pickColor[key] : '#3d4650'; });
        b.appendChild(g2);
        b.style.borderColor = on ? ov.pickColor[key] : ''; b.style.color = on ? ov.pickColor[key] : ''; b.style.background = on ? '#fff' : ''; b.classList.toggle('blocked', cl.length > 0); b.disabled = cl.length > 0;
        if (cl.length) nBlocked++;
        b.title = cl.length ? 'crosses ' + cl.map(function (c) { return tripStr(bitsOf(c.other)) + ' at vertex ' + c.ws.join(' and '); }).join('; ') : on ? 'click to remove' : 'click to add';
      });
      // the verdict
      var P = ov.pick.length;
      twVerdict.textContent = P >= 4 ? 'You found a clique!' : (4 - P) + ' to go.';
      twVerdict.classList.toggle('done', P >= 4);
      twStack.textContent = '';
      // the cube: the picked vertices, the segments between them, and the simplex once there are 4
      // every face spanned by the picks is colored by the average of its routes' colors
      function avgColor(keys) {
        var c = [0, 0, 0]; keys.forEach(function (k2) { var h = ov.pickColor[k2]; for (var q = 0; q < 3; q++) c[q] += parseInt(h.substr(1 + 2 * q, 2), 16) / keys.length; });
        return '#' + c.map(function (z) { return ('0' + Math.round(z).toString(16)).slice(-2); }).join('');
      }
      var segs = [], faces = [];
      ov.pick.forEach(function (a, i2) { ov.pick.forEach(function (b2, j2) { if (j2 > i2) segs.push({ a: bitsOf(a), b: bitsOf(b2), cls: 'pk', color: avgColor([a, b2]) }); }); });
      if (ov.pick.length === 3) faces.push({ verts: ov.pick.map(bitsOf), color: avgColor(ov.pick) });
      // the clique so far as a vertical stack of routes, highest route on top, drawn in the current framing
      twStack.textContent = '';
      var slots = 4, gapS = 30, stk = sv('svg', { viewBox: '0 0 190 ' + (slots * gapS + 8), width: 190, height: slots * gapS + 8, 'class': 'rstack', id: 'ov-tw-stack', role: 'img', 'aria-label': 'the picked routes' });
      // filled from the bottom: the highest route is on top of the filled slots, empty slots above
      var sorted = ov.pick.slice().sort(function (a2, b2) { return a2 < b2 ? 1 : a2 > b2 ? -1 : 0; }), empty = slots - sorted.length;
      for (var si = 0; si < slots; si++) {
        var y = 22 + si * gapS, key2 = si < empty ? null : sorted[si - empty];
        if (!key2) { stk.appendChild(sv('rect', { x: 8, y: y - 13, width: 174, height: 26, rx: 5, 'class': 'slot' })); continue; }
        routeGlyph(stk, 14, y, bitsOf(key2), false, true, 26, 12, glyphTw);
        stk.lastChild.querySelectorAll('.rg-on').forEach(function (pth) { pth.style.stroke = ov.pickColor[key2]; });
        stk.appendChild(sv('text', { x: 108, y: y + 5, 'class': 'rslab', style: 'fill:' + ov.pickColor[key2], text: tripStr(bitsOf(key2)) }));
      }
      twStack.appendChild(stk);
      twCube.textContent = '';
      twCube.appendChild(drawCube({ size: 220, pad: 28, scale: 0.37, noExplode: true, tets: P === 4 ? [{ id: 'pick', color: avgColor(ov.pick), verts: ov.pick.map(bitsOf) }] : [], segs: P === 4 ? [] : segs, faces: faces, hot: ov.pick.slice(), hotColor: ov.pickColor, label: 'the picked routes as vertices of the cube (drag to turn it)' }));
    }
    ovRedrawers.push(redrawTw); redrawTw();
    var framingPart = [
      el('p', { 'class': 'intro' }, ['Determining when two routes cross depends on a ', el('b', { text: 'framing' }), ' of G: an order on all incoming edges and on all outgoing edges. We represent this order visually, ordering edges from bottom to top on both sides of every vertex. The same graph can have many different framings. Use the buttons or drag the edges to change the framing on this graph.']),
      // two columns sized to come out about equal: everything you click on the left, the cube and the stack on the right
      el('div', { 'class': 'twgrid' }, [
        el('div', { 'class': 'ovcol' }, [twBtns, twGraph,
          el('div', { 'class': 'twhead' }, [el('p', { 'class': 'hint twhint' }, [el('span', { 'class': 'trytag', text: 'Try it' }), 'Build a collection of four coherent routes based on your framing.']), twVerdict]), twChips]),
        el('div', { 'class': 'ovcol tight' }, [twCube, twStack])
      ])
    ];

    // ---- card B: two framings, two triangulations
    var explode = el('input', { type: 'range', min: '0', max: '100', value: String(Math.round(ov.explode * 100)), id: 'ov-explode', 'aria-label': 'Pull the simplices apart',
      oninput: function (ev) { ov.explode = +ev.target.value / 100; syncExplode(); ovRedraw(); } });
    // the Adjacency pane has its own amount, pulled apart by default so its dual graph shows; the Triangulation pane starts closed
    if (ov.explodeAdj == null) ov.explodeAdj = 0.35;
    var explode2 = el('input', { type: 'range', min: '0', max: '100', value: String(Math.round(ov.explodeAdj * 100)), id: 'ov-explode-adj', 'aria-label': 'Pull the simplices apart',
      oninput: function (ev) { ov.explodeAdj = +ev.target.value / 100; ovRedraw(); } });
    function syncExplode() { var v = String(Math.round(ov.explode * 100)); if (explode.value !== v) explode.value = v; }
    function column(mode) {
      var Dm = D[mode], s = Dm.s, r = Dm.r, col = el('div', { 'class': 'ovcol tri fr-' + mode });
      var tets = r.objs.map(function (o) { return { id: o.id, color: Dm.color[o.id], verts: o.routeIds.map(function (rid) { return Dm.bits[rid]; }) }; });
      var dualEdges = []; r.objs.forEach(function (o) { o.up.forEach(function (c) { dualEdges.push([o.id, c.hi, c.type]); }); });
      var graphBox = el('div', { 'class': 'graphwrap small' }), cubeBox = el('div', { 'class': 'cubebox' }), info = el('div', { 'class': 'ovinfo', id: 'ov-info-' + mode });
      function pick(id) { ov.sel[mode] = ov.sel[mode] === id ? null : id; redraw(); }
      function redraw() {
        var sel = ov.sel[mode], o = sel == null ? null : r.objs[sel];
        graphBox.textContent = '';
        // the selected simplex is shown as its clique: its 4 routes drawn side by side on the graph, coloured as in the clique builder
        var cc0 = o ? cliqueColors(Dm, o) : null, cOf = cc0 ? cc0.byKey : {}; // lowest route (order at x) red, then yellow, green, blue
        var keys = cc0 ? cc0.ids.map(function (rid) { return bitStr(Dm.bits[rid]); }) : [];
        var g = drawGraph(s, null, {}); g.removeAttribute('height'); g.setAttribute('width', '100%'); g.style.height = '130px'; g.setAttribute('viewBox', '0 60 ' + g.viewBox.baseVal.width + ' 206'); graphBox.appendChild(g);
        if (o) { var ovl = sv('g', { 'class': 'pairov' }), layers = g.querySelectorAll(':scope > g'); g.insertBefore(ovl, layers[1] || null); routeLanes(g, ovl, keys, cOf); }
        cubeBox.textContent = '';
        cubeBox.appendChild(drawCube({ size: 220, pad: 14, scale: 0.46, tets: tets, sel: sel, onSelect: pick, dual: ov.dual ? dualEdges : null, hot: keys, hotColor: o ? cOf : null,
          label: mode + ' triangulation of the cube into 6 simplices' }));
        info.textContent = '';
        if (o) info.appendChild(el('div', {}, [el('span', { 'class': 'swatch', style: 'background:' + Dm.color[o.id] }), 'The clique ',
          el('span', { 'class': 'mono' }, keys.slice().reverse().map(function (k2, i2) { return el('span', { style: 'color:' + cOf[k2] + ';font-weight:600', text: (i2 ? ', ' : '') + tripStr(bitsOf(k2)) }); })),
          ': four routes, no two of which cross.']));
        else info.appendChild(el('span', { 'class': 'hint', text: 'Click a simplex to see its clique of routes on the graph.' }));
      }
      ovRedrawers.push(redraw); redraw();
      col.appendChild(el('h3', { text: mode === 'planar' ? 'Planar framing' : 'Twisted framing' }));
      col.appendChild(graphBox); col.appendChild(cubeBox); col.appendChild(info);
      col.appendChild(el('p', { 'class': 'hint', text: mode === 'planar'
        ? 'All six simplices contain the long diagonal from (0, 0, 0) to (1, 1, 1): this is the staircase triangulation.'
        : 'Here no edge is shared by all six. Two simplices cut off the corners (0, 0, 0) and (1, 1, 1), and the four in between share the diagonal from (0, 1, 0) to (1, 0, 1).' }));
      col.appendChild(el('button', { type: 'button', 'class': 'ghost gobtn', id: 'ov-go-' + mode, onclick: function () { openOru3(mode); } }, ['Explore this ' + (mode === 'planar' ? 'planar' : 'twisted') + ' example →']));
      return col;
    }
    // ---- card: flips and the poset of simplices
    if (!ov.flip) ov.flip = {};
    function flipColumn(mode) {
      var Dm = D[mode], s = Dm.s, r = Dm.r, col = el('div', { 'class': 'ovcol tri fr-' + mode }), tw = mode === 'twisted';
      if (!ov.flip[mode]) { var lo0 = r.objs.filter(function (o) { return !o.down.length; })[0]; ov.flip[mode] = { lo: lo0.id, hi: lo0.up[0].hi, t: 1 }; }
      var graphBox = el('div', { 'class': 'graphwrap small' }), cubeBox = el('div', { 'class': 'cubebox' }), stackBox = el('div', { 'class': 'flipstacks' }), hasseBox = el('div', { 'class': 'minihasse' }), info = el('div', { 'class': 'ovinfo', id: 'ov-flipinfo-' + mode });
      var raf = null;
      function play(lo, hi) {
        ov.flip[mode] = { lo: lo, hi: hi, t: 1 }; redraw(); // shown at rest: the user found the animation distracting
      }
      function redraw() {
        var F = ov.flip[mode], lo = r.objs[F.lo], hi = r.objs[F.hi], t = F.t;
        var loR = lo.routeIds.map(function (q) { return bitStr(Dm.bits[q]); }), hiR = hi.routeIds.map(function (q) { return bitStr(Dm.bits[q]); });
        var out = loR.filter(function (k) { return hiR.indexOf(k) < 0; })[0], inn = hiR.filter(function (k) { return loR.indexOf(k) < 0; })[0], shared = loR.filter(function (k) { return k !== out; });
        // phases: hold the lower simplex, slide the leaving vertex to the entering one across the shared triangle, hold the upper simplex
        var u = Math.max(0, Math.min(1, (t - 0.2) / 0.6)), ease = u * u * (3 - 2 * u), A = bitsOf(out), B = bitsOf(inn), mv = A.map(function (x, k) { return x + (B[k] - x) * ease; });
        graphBox.textContent = '';
        var g = drawGraph(s, ease < 0.5 ? lo : hi, {}); g.removeAttribute('height'); g.setAttribute('width', '100%'); graphBox.appendChild(g);
        cubeBox.textContent = '';
        cubeBox.appendChild(drawCube({ size: 230, pad: 40, noExplode: true, tets: [{ id: 'lo', color: Dm.color[lo.id], verts: loR.map(bitsOf) }, { id: 'hi', color: Dm.color[hi.id], verts: hiR.map(bitsOf) }, { id: 'mv', color: ease < 0.5 ? Dm.color[lo.id] : Dm.color[hi.id], verts: shared.map(bitsOf).concat([mv]) }],
          sel: 'mv', faces: [{ verts: shared.map(bitsOf), color: '#3d4650' }], hot: shared.concat([out, inn]), hotColor: (function () { var h = {}; shared.forEach(function (k) { h[k] = '#3d4650'; }); h[out] = '#d1495b'; h[inn] = '#2e9e4f'; return h; })(), label: 'a flip between two simplices' }));
        stackBox.textContent = '';
        function col4(list, mark, markColor) { return list.slice().sort(function (a2, b2) { return a2 < b2 ? 1 : -1; }).map(function (k) { return { bits: bitsOf(k), color: k === mark ? markColor : '#3d4650' }; }); }
        stackBox.appendChild(el('div', { 'class': 'flipcol' + (ease < 0.5 ? ' now' : '') }, [el('div', { 'class': 'hint', text: 'lower' }), routeStack(col4(loR, out, '#d1495b'), null, tw)]));
        stackBox.appendChild(el('div', { 'class': 'fliparrow', text: '→' }));
        stackBox.appendChild(el('div', { 'class': 'flipcol' + (ease >= 0.5 ? ' now' : '') }, [el('div', { 'class': 'hint', text: 'upper' }), routeStack(col4(hiR, inn, '#2e9e4f'), null, tw)]));
        hasseBox.textContent = ''; hasseBox.appendChild(miniHasse(r, Dm, ease < 0.5 ? lo.id : hi.id, function (id) { var o2 = r.objs[id], c2 = o2.up[0] || null; if (c2) play(id, c2.hi); else if (o2.down[0]) play(o2.down[0].lo, id); }, { onEdge: play, flip: F }));
        info.textContent = '';
        info.appendChild(el('div', {}, ['The route ', el('b', { 'class': 'mono', style: 'color:#d1495b', text: tripStr(A) }), ' leaves and ', el('b', { 'class': 'mono', style: 'color:#2e9e4f', text: tripStr(B) }), ' enters. The permutation flow goes from ',
          el('b', { 'class': 'mono', text: lo.zeta.map(letterText).join(' ') }), ' to ', el('b', { 'class': 'mono', text: hi.zeta.map(letterText).join(' ') }), '.']));
      }
      ovRedrawers.push(redraw); redraw();
      col.appendChild(el('h3', { text: mode === 'planar' ? 'Planar framing' : 'Twisted framing' }));
      col.appendChild(graphBox); col.appendChild(el('div', { 'class': 'exrow' }, [cubeBox, stackBox])); col.appendChild(info); col.appendChild(hasseBox);
      col.appendChild(el('p', { 'class': 'hint', text: mode === 'planar'
        ? 'Directed as in the paper, the flips of the staircase triangulation form the weak order on S₃: a hexagon of height 3.'
        : 'The flips of the twisted triangulation form a different lattice, of height 4.' }));
      col.appendChild(el('button', { type: 'button', 'class': 'ghost gobtn', id: 'ov-go-' + mode, onclick: function () { openOru3(mode); } }, ['Explore this ' + (mode === 'planar' ? 'planar' : 'twisted') + ' example →']));
      return col;
    }
    root.appendChild(section('Coherent routes define faces of the flow polytope.', null, simplexPart, 'ov-coherence'));
    root.appendChild(section('A framing determines when two routes cross.', null, framingPart, 'ov-framing'));
    root.appendChild(section('A framing determines a triangulation.', null, [
      el('p', { 'class': 'intro', text: 'Fix a framing. Danilov, Karzanov and Koshevoy proved that simplices determined by cliques provide a unimodular triangulation of the flow polytope. Different framings give different triangulations of the same cube.' }),
      el('p', { 'class': 'intro' }, ['The ', el('b', { text: 'dual graph' }), ' of a triangulation has one node for each simplex, drawn at its centroid, and an edge joining two simplices whenever they share a facet (a triangle). Two simplices share a facet exactly when their collections of routes differ in a single route, and swapping that route for the other is a flip.']),
      el('div', { 'class': 'row wrap' }, [el('label', { 'class': 'sl wide' }, [el('span', { text: 'Pull the simplices apart' }), explode]), el('label', { 'class': 'chk' }, [el('input', { type: 'checkbox', id: 'ov-dual', checked: ov.dual ? '' : null, onchange: function (ev) { ov.dual = ev.target.checked; ovRedraw(); } }), ' Show the dual graph'])]),
      el('div', { 'class': 'ovrow two' }, [column('planar'), column('twisted')])
    ], 'ov-triangulations'));
    // ---- adjacency of the dual graph, two drafts for the user to choose between
    var RED = '#d1495b', GRN = '#2e9e4f', INK = '#3d4650';
    function edgeName(e) { var v = +e[1]; return e === 'y' ? 'y' : e[2] === 'b' ? 't' + sub(v) : 's' + sub(v - 1); }
    function wordStr(w) { return w.map(letterText).join(' '); }
    // what changes across the cover lo < hi, in each of the three languages
    function adjDiff(Dm, lo, hi) {
      var r = Dm.r, A = r.objs[lo], B = r.objs[hi];
      var aR = A.routeIds.map(function (q) { return bitStr(Dm.bits[q]); }), bR = B.routeIds.map(function (q) { return bitStr(Dm.bits[q]); });
      var edges = ['e1a', 'e1b', 'e2a', 'e2b', 'e3a', 'e3b'].filter(function (e) { return A.words[e].join() !== B.words[e].join(); });
      var pos = A.zeta.map(function (l, k) { return l !== B.zeta[k] ? k : -1; }).filter(function (k) { return k >= 0; });
      var swap = pos.length === 2 && pos[1] === pos[0] + 1 ? [A.zeta[pos[0]], A.zeta[pos[1]]] : null;
      return { out: aR.filter(function (k) { return bR.indexOf(k) < 0; })[0], inn: bR.filter(function (k) { return aR.indexOf(k) < 0; })[0], edges: edges, ypos: pos, swap: swap, A: A, B: B };
    }
    function diffLines(Dm, d) {
      var edgesTxt = d.edges.map(edgeName); edgesTxt = edgesTxt.length > 1 ? edgesTxt.slice(0, -1).join(', ') + ' and ' + edgesTxt[edgesTxt.length - 1] : edgesTxt[0];
      return [
        ['Routes', tripStr(bitsOf(d.out)) + ' is replaced by ' + tripStr(bitsOf(d.inn)) + '.'],
        ['Permutation flow', 'the words change on ' + edgesTxt + ' (and at y).'],
        ['Word at y', wordStr(d.A.zeta) + '  →  ' + wordStr(d.B.zeta) + (d.swap ? ' (' + letterText(d.swap[0]) + ' and ' + letterText(d.swap[1]) + ' trade places)' : '')]];
    }
    // a compact drawing of a permutation flow on oru3: each edge carries its word; marks = { edge: color } highlights words
    function miniPF(g, x, y, o, twisted, marks, ymarks, noY) {
      var step = 46, amp = 13;
      for (var k = 0; k < 3; k++) {
        var a = x + k * step, b = a + step, m = (a + b) / 2;
        [['e' + (k + 1) + 'b', -1], ['e' + (k + 1) + 'a', 1]].forEach(function (E) {
          var sgn = E[1], d = twisted ? 'M' + a + ' ' + y + ' C' + (a + step * 0.4) + ' ' + (y + sgn * amp * 1.4) + ' ' + (b - step * 0.4) + ' ' + (y - sgn * amp * 1.4) + ' ' + b + ' ' + y
            : 'M' + a + ' ' + y + ' Q' + m + ' ' + (y + sgn * amp) + ' ' + b + ' ' + y;
          g.appendChild(sv('path', { d: d, 'class': 'pf-e' }));
          var tx = twisted ? a + step * 0.3 : m, ty = sgn < 0 ? y - amp * (twisted ? 0.95 : 0.55) - 4 : y + amp * (twisted ? 0.95 : 0.55) + 11;
          var col = marks && marks[E[0]];
          g.appendChild(sv('text', { x: tx, y: ty, 'text-anchor': 'middle', 'class': 'pf-w' + (col ? ' hot' : ''), style: col ? 'fill:' + col : null, text: o.words[E[0]].map(letterText).join('') }));
        });
      }
      for (k = 0; k <= 3; k++) g.appendChild(sv('circle', { cx: x + k * step, cy: y, r: 2.2, 'class': 'pf-v' }));
      if (noY) return;
      var yx = x + 3 * step + 6, t = sv('text', { x: yx, y: y + 4, 'class': 'pf-y' });
      o.zeta.forEach(function (l, i) { var ts = sv('tspan', { text: (i ? ' ' : '') + letterText(l) }); if (ymarks && ymarks[i]) { ts.setAttribute('style', 'fill:' + ymarks[i] + ';font-weight:700'); } t.appendChild(ts); });
      g.appendChild(t);
    }
    function sortedRoutes(Dm, o) { return o.routeIds.map(function (q) { return bitStr(Dm.bits[q]); }).sort(function (a2, b2) { return a2 < b2 ? 1 : -1; }); }

    // ---- adjacency: two simplices are adjacent when their cliques share all but one route
    if (!ov.adjSel) ov.adjSel = {};
    function adjacencyColumn(mode) {
      var Dm = D[mode], r = Dm.r, tw = mode === 'twisted', col = el('div', { 'class': 'ovcol tri fr-' + mode });
      var tets = r.objs.map(function (o) { return { id: o.id, color: Dm.color[o.id], verts: o.routeIds.map(function (q) { return Dm.bits[q]; }) }; });
      var dualEdges = []; r.objs.forEach(function (o) { o.up.forEach(function (c) { dualEdges.push([o.id, c.hi, c.type]); }); });
      if (!ov.adjSel[mode]) ov.adjSel[mode] = [dualEdges[0][0], dualEdges[0][1]];
      var bigBox = el('div', { 'class': 'cubebox' }), pairBox = el('div', { 'class': 'cubebox' }), stacks = el('div', { 'class': 'adjstacks' }), info = el('p', { 'class': 'ovinfo', id: 'ov-adjdef-' + mode });
      function redraw() {
        var E = ov.adjSel[mode], A = r.objs[E[0]], B = r.objs[E[1]];
        var aR = sortedRoutes(Dm, A), bR = sortedRoutes(Dm, B), shared = aR.filter(function (k) { return bR.indexOf(k) >= 0; });
        bigBox.textContent = '';
        bigBox.appendChild(drawCube({ size: 230, pad: 10, scale: 0.46, explode: ov.explodeAdj, tets: tets, sel: null, dual: dualEdges, dualSel: E, onDualEdge: function (a, b) { ov.adjSel[mode] = [a, b]; redraw(); }, label: 'the ' + mode + ' triangulation pulled apart, with its dual graph' }));
        // the chosen pair, put back together, sharing a triangle
        pairBox.textContent = '';
        pairBox.appendChild(drawCube({ size: 190, pad: 34, scale: 0.38, noExplode: true, tets: [tets[A.id], tets[B.id]], faces: [{ verts: shared.map(bitsOf), color: '#3d4650' }], hot: aR.concat(bR.filter(function (k) { return shared.indexOf(k) < 0; })), label: 'the two adjacent simplices' }));
        stacks.textContent = '';
        [[A, aR], [B, bR]].forEach(function (P) {
          var o = P[0], list = P[1], gap = 26, hgt = list.length * gap + 8, svg = sv('svg', { viewBox: '0 0 150 ' + hgt, width: 150, height: hgt, 'class': 'rstack', role: 'img', 'aria-label': 'clique ' + list.map(function (k) { return tripStr(bitsOf(k)); }).join(', ') });
          svg.appendChild(sv('rect', { x: 1, y: 1, width: 148, height: hgt - 2, rx: 7, fill: Dm.color[o.id], 'fill-opacity': 0.3, stroke: Dm.color[o.id] }));
          list.forEach(function (k, i) {
            var y = 17 + i * gap, own = shared.indexOf(k) < 0;
            if (own) svg.appendChild(sv('rect', { x: 4, y: y - 11, width: 142, height: 22, rx: 5, fill: '#fff', stroke: Dm.color[o.id], 'stroke-width': 2 })); // the route that differs, lifted out of the tint
            routeGlyph(svg, 10, y, bitsOf(k), false, own, 18, 8, tw);
            var txt = darken(Dm.color[o.id], 0.8);
            svg.lastChild.querySelectorAll('.rg-on').forEach(function (pth) { pth.style.stroke = own ? Dm.color[o.id] : '#3d4650'; if (own) pth.style.strokeWidth = '3.4'; });
            svg.appendChild(sv('text', { x: 70, y: y + 4, 'class': 'rslab' + (own ? ' own' : ''), style: own ? 'fill:' + txt : null, text: tripStr(bitsOf(k)) }));
          });
          stacks.appendChild(svg);
        });
        var oa = aR.filter(function (k) { return shared.indexOf(k) < 0; })[0], ob = bR.filter(function (k) { return shared.indexOf(k) < 0; })[0];
        info.textContent = 'These two cliques share ' + shared.length + ' of their 4 routes, so their simplices share a triangle (dark). Only ' + tripStr(bitsOf(oa)) + ' and ' + tripStr(bitsOf(ob)) + ' differ.';
      }
      ovRedrawers.push(redraw); redraw();
      col.appendChild(el('h3', { text: mode === 'planar' ? 'Planar framing' : 'Twisted framing' }));
      col.appendChild(bigBox);
      col.appendChild(el('div', { 'class': 'exrow' }, [pairBox, stacks]));
      col.appendChild(info);
      return col;
    }
    root.appendChild(section('When are two simplices adjacent?', null, [
      el('p', { 'class': 'intro' }, ['Two simplices of a triangulation are ', el('b', { text: 'adjacent' }), ' when they share a facet. In terms of cliques: two cliques are adjacent when they share all but one route, here 3 of their 4. The dual graph joins adjacent simplices. Click an edge of either dual graph to put its two simplices back side by side and compare their cliques.']),
      el('div', { 'class': 'row wrap' }, [el('label', { 'class': 'sl wide' }, [el('span', { text: 'Pull the simplices apart' }), explode2])]),
      el('div', { 'class': 'ovrow two' }, [adjacencyColumn('planar'), adjacencyColumn('twisted')])
    ], 'ov-adjacent'));

    // ---- card: flips are oriented, which turns the dual graph into a poset; its Hasse diagram, with a choice of object in each node
    if (!ov.hs) ov.hs = { mode: 'planar', obj: 'clique', edge: null };
    // the vertices where the exchanged routes cross, and so which way the flip goes (the route that leaves the crossing lower is in the lower simplex)
    function flipInfo(Dm, loId, hiId) {
      var r = Dm.r, lo = r.objs[loId], hi = r.objs[hiId];
      var P = lo.routeIds.filter(function (x) { return hi.routeIds.indexOf(x) < 0; })[0], Q = hi.routeIds.filter(function (x) { return lo.routeIds.indexOf(x) < 0; })[0];
      var ws = r.compareAt(P, Q).filter(function (e) { return e.pre * e.suf < 0; }).map(function (e) { return e.w; });
      return { P: P, Q: Q, ws: ws };
    }
    function scaleSvg(svg, k) { ['width', 'height'].forEach(function (a) { var v = parseFloat(svg.getAttribute(a)); if (v) svg.setAttribute(a, Math.round(v * k)); }); return svg; }
    function hasseNodeContent(Dm, o, kind, tw, k) {
      var cc = cliqueColors(Dm, o); k = k || 1;
      if (kind === 'clique') {
        var gap = 26, s2 = sv('svg', { viewBox: '0 0 170 ' + (4 * gap + 4), width: 170, height: 4 * gap + 4, role: 'img', 'aria-label': 'clique' });
        cc.ids.slice().reverse().forEach(function (rid, i) { routeGlyph(s2, 8, 16 + i * gap, Dm.bits[rid], false, true, 20, 8, tw); s2.lastChild.setAttribute('data-route', bitStr(Dm.bits[rid])); s2.lastChild.querySelectorAll('.rg-on').forEach(function (pth) { pth.style.stroke = cc.byRoute[rid]; });
          s2.appendChild(sv('text', { x: 74, y: 21 + i * gap, 'class': 'hsr', 'data-route': bitStr(Dm.bits[rid]), style: 'fill:' + cc.byRoute[rid], text: tripStr(Dm.bits[rid]) })); });
        return scaleSvg(s2, k);
      }
      if (kind === 'vine') { var v = famVine(Dm, o, cc); return scaleSvg(v, 0.8 * k); }
      if (kind === 'grove') { var g = famGrove(Dm, o, cc); g.classList.add('mini'); g.querySelectorAll('svg').forEach(function (q) { scaleSvg(q, 0.8 * k); }); return g; }
      var pf = sv('svg', { viewBox: '0 0 230 56', width: 230, height: 56, role: 'img', 'aria-label': kind === 'if' ? 'integer flow' : 'permutation flow' });
      var obj = o;
      if (kind === 'if') { var wd = {}; Object.keys(o.words).forEach(function (e) { wd[e] = [String(Math.max(0, o.words[e].length - 1))]; }); obj = { words: wd, zeta: [] }; }
      miniPF(pf, 12, 28, obj, tw, null, null, kind === 'if');
      return scaleSvg(pf, 1.25 * k);
    }
    // why two neighbouring simplices are adjacent, told in the language of the object on show
    function flipReason(Dm, loId, hiId, kind) {
      var r = Dm.r, lo = r.objs[loId], hi = r.objs[hiId], m = C.meta(Dm.s), ff = flipInfo(Dm, loId, hiId);
      var cover = lo.up.filter(function (c) { return c.hi === hiId; })[0], j = cover ? (cover.ruleLetter || cover.info.letter) : null;
      var tEdge = Object.keys(m.letter).filter(function (e) { return m.letter[e] === String(j) && m.isSplit[e]; })[0];
      var tName = 't' + sub(j), vStar = tEdge ? m.tail[tEdge] : null;
      var wtxt = ff.ws.length > 1 ? 'between vertices ' + ff.ws[0] + ' and ' + ff.ws[ff.ws.length - 1] : 'at vertex ' + ff.ws[0];
      function splitParent(o) { var key = Object.keys(o.pre).filter(function (q) { return o.pre[q].isSplit && o.pre[q].lam === String(j); })[0]; return key ? o.pre[o.pre[key].parent] : null; }
      function pname(P) { return P ? P.items.map(function (it) { return lab(it, m); }).join('') : '?'; }
      var A = tripStr(Dm.bits[ff.P]), B = tripStr(Dm.bits[ff.Q]);
      if (kind === 'clique') return 'They share three routes. The other two, ' + A + ' and ' + B + ', cross ' + wtxt + '. Coming out of the crossing, ' + A + ' is on the lower side, so its simplex is the lower one.';
      if (kind === 'vine') return 'The branch named ' + tName + ' moves. Below, it splits off the prefix ' + pname(splitParent(lo)) + '; above, it splits off ' + pname(splitParent(hi)) + ', the next prefix down at vertex ' + vStar + '. This is the raising operator R(' + tName + ').';
      if (kind === 'grove') return 'At vertex ' + vStar + ', one edge of the little tree swings over: the edge from ' + pname(splitParent(lo)) + ' to ' + lab(Dm.s.outOrd[vStar][0], m) + ' is replaced by an edge from ' + pname(splitParent(hi)) + ' to ' + tName + '. The tree changes from an S to a Z shape (an S–Z move), and the trees after vertex ' + vStar + ' follow along.';
      var l = hi.words[tEdge] && hi.words[tEdge][1];
      if (kind === 'pf') return 'The raising operator R(' + tName + ') moves one letter: ' + (l ? letterText(l) : 'a letter') + ' is removed from every word from vertex ' + vStar + ' on and written right after ' + tName + '.';
      return 'One unit moves: ' + tName + ' gains one, and the other edges that carried the moved letter from vertex ' + vStar + ' on each lose one. This is the raising operator R(' + tName + ') on integer flows.';
    }
    function hasseCard() {
      var box = el('div', { 'class': 'hsgrid' }), leftc = el('div', { 'class': 'hsleft' }), top = el('div', { 'class': 'row wrap hsctl' }), stage = el('div', { 'class': 'hsstage' }), bottom = el('div', { 'class': 'row wrap hsctl' }), side = el('div', { 'class': 'hsside', id: 'ov-hs-info' });
      function redraw() {
        var mode = ov.hs.mode, Dm = D[mode], r = Dm.r, tw = mode === 'twisted', kind = ov.hs.obj;
        top.textContent = ''; stage.textContent = ''; bottom.textContent = ''; side.textContent = '';
        top.appendChild(el('div', { 'class': 'seg' }, ['planar', 'twisted'].map(function (md) { var b = btn(md === 'planar' ? 'Planar framing' : 'Twisted framing', function () { ov.hs.mode = md; ov.hs.edge = null; redraw(); }, md === mode); b.id = 'ov-hs-' + md; return b; })));
        bottom.appendChild(el('span', { 'class': 'hsl', text: 'Show in each node:' }));
        bottom.appendChild(el('div', { 'class': 'seg' }, [['clique', 'Clique'], ['vine', 'Vine'], ['grove', 'Grove'], ['pf', 'Permutation flow'], ['if', 'Integer flow']].map(function (t) {
          var b = btn(t[1], function () { ov.hs.obj = t[0]; redraw(); }, kind === t[0]); b.id = 'ov-hs-obj-' + t[0]; return b; })));
        var nodeW = { clique: 190, vine: 290, grove: 270, pf: 310, if: 310 }[kind], nodeH = { clique: 130, vine: 170, grove: 250, pf: 96, if: 96 }[kind];
        var W = Math.max(520, stage.clientWidth || 700);
        var Ly = layered(r.objs, W, Math.min(nodeW + 30, W / 2), nodeH + 46), pos = Ly.pos, H = Ly.H + nodeH + 16;
        Object.keys(pos).forEach(function (id) { pos[id] = [pos[id][0], pos[id][1] + nodeH / 2 + 14]; });
        stage.style.height = H + 'px';
        var es = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'hsedges', role: 'img', 'aria-label': 'Hasse diagram of the ' + mode + ' triangulation' });
        var defs = sv('defs'); var mk = sv('marker', { id: 'hsarrow', viewBox: '0 0 10 10', refX: '5', refY: '5', markerWidth: '14', markerHeight: '14', markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' });
        mk.appendChild(sv('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#fff' })); defs.appendChild(mk); es.appendChild(defs);
        var sel = ov.hs.edge;
        r.objs.forEach(function (o) { o.up.forEach(function (c) {
          var a = pos[o.id], b2 = pos[c.hi], on = sel && sel[0] === o.id && sel[1] === c.hi, mx = (a[0] + b2[0]) / 2, my = (a[1] + b2[1]) / 2;
          es.appendChild(sv('line', { x1: a[0], y1: a[1], x2: b2[0], y2: b2[1], 'class': 'hsedge' + (on ? ' on' : '') }));
          es.appendChild(sv('line', { x1: a[0], y1: a[1], x2: mx, y2: my, 'class': 'hsedge arrow' + (on ? ' on' : ''), 'marker-end': 'url(#hsarrow)' }));
          var hit = sv('line', { x1: a[0], y1: a[1], x2: b2[0], y2: b2[1], 'class': 'hshit', tabindex: '0', role: 'button', 'aria-label': 'compare two neighbouring simplices' });
          hit.addEventListener('click', function () { ov.hs.edge = on ? null : [o.id, c.hi]; redraw(); });
          es.appendChild(hit);
        }); });
        stage.appendChild(es);
        function nodeBox(o, k, extra) {
          var n = Dm.order.indexOf(o.id) + 1;
          return el('div', { 'class': 'hsnode' + (extra || ''), 'data-id': String(o.id), style: '--sc:' + Dm.color[o.id] }, [el('span', { 'class': 'hstag', text: 'Simplex ' + n }), hasseNodeContent(Dm, o, kind, tw, k)]);
        }
        r.objs.forEach(function (o) {
          var p = pos[o.id], hot = sel && (sel[0] === o.id || sel[1] === o.id), nd = nodeBox(o, 1, hot ? ' on' : '');
          nd.style.left = p[0] + 'px'; nd.style.top = p[1] + 'px'; nd.classList.add('placed');
          stage.appendChild(nd);
        });
        if (sel) {
          var lo = r.objs[sel[0]], hi = r.objs[sel[1]], ff = flipInfo(Dm, sel[0], sel[1]);
          side.appendChild(el('h4', { text: 'Simplex ' + (Dm.order.indexOf(hi.id) + 1) + ' sits above Simplex ' + (Dm.order.indexOf(lo.id) + 1) }));
          side.appendChild(el('div', { 'class': 'hspair' }, [el('div', {}, [el('div', { 'class': 'hsl2', text: 'Upper' }), nodeBox(hi, 1.15)]), el('div', {}, [el('div', { 'class': 'hsl2', text: 'Lower' }), nodeBox(lo, 1.15)])]));
          if (kind === 'clique') {
            // the two exchanged routes on the graph, so the crossing can be seen
            var g = drawGraph(Dm.s, null, {}); g.removeAttribute('height'); g.setAttribute('width', '100%'); g.style.height = '120px'; g.setAttribute('viewBox', '0 60 ' + g.viewBox.baseVal.width + ' 206');
            var cc0 = cliqueColors(Dm, lo), cc1 = cliqueColors(Dm, hi), kP = bitStr(Dm.bits[ff.P]), kQ = bitStr(Dm.bits[ff.Q]), cOf = {}; cOf[kP] = darken(Dm.color[lo.id], 0.8); cOf[kQ] = darken(Dm.color[hi.id], 0.8); // each route in its own simplex's colour
            var ovl = sv('g', { 'class': 'pairov' }), layers = g.querySelectorAll(':scope > g'); g.insertBefore(ovl, layers[1] || null); routeLanes(g, ovl, [kP, kQ], cOf);
            side.appendChild(el('div', { 'class': 'graphwrap' }, [g]));
          }
          side.appendChild(el('p', { 'class': 'hsreason', text: flipReason(Dm, sel[0], sel[1], kind) }));
        } else {
          side.appendChild(el('div', { 'class': 'hsprompt' }, [el('div', { 'class': 'hsbig', text: '←' }), el('p', { text: 'Click an edge of the diagram to compare the two simplices it joins, and to see why one sits above the other.' })]));
        }
      }
      ovRedrawers.push(redraw);
      leftc.appendChild(stage); leftc.appendChild(bottom);
      box.appendChild(leftc); box.appendChild(el('div', { 'class': 'hsright' }, [top, side]));
      setTimeout(redraw, 0); redraw();
      return box;
    }
    root.appendChild(section('Adjacent simplices come with a direction.', null, [
      el('p', { 'class': 'intro', text: 'Two adjacent simplices exchange one route for another, and those two routes cross. Coming out of the crossing, one of them leaves on the lower side: call its simplex the lower one. Orienting every edge of the dual graph this way, from lower to higher, gives a partial order on the simplices. Its Hasse diagram draws the lower simplices below, with an arrow up each edge. In the planar framing it is the weak order on permutations of three letters; the twisted framing gives a different lattice.' }),
      hasseCard()
    ], 'ov-hasse'));

    // ---- card: the families of objects in bijection with the simplices (unshuffled, since a = e0 - e3 has one inflow)
    if (!ov.fam) ov.fam = { mode: 'planar', sel: {} };
    // colours of a clique's routes, lowest route (in the order at x) first: red, yellow, green, blue
    function cliqueColors(Dm, o) {
      var rt = Dm.r.routes, ids = o.routeIds.slice().sort(function (p, q) { return rt[p].rank - rt[q].rank; }), byRoute = {}, byKey = {};
      ids.forEach(function (rid, i) { byRoute[rid] = PICK_COLORS[i]; byKey[bitStr(Dm.bits[rid])] = PICK_COLORS[i]; });
      return { ids: ids, byRoute: byRoute, byKey: byKey };
    }
    // the route a prefix runs into by always taking the minimal continuation: its natural label comes from that route
    function minextRoute(o, key) { var P = o.pre[key]; while (P.kids.length) P = o.pre[P.kids[0]]; return P.route; }
    // every route that runs through a prefix, as ' id id ' for matching
    function routesThrough(o, key) { var out = []; (function rec(k) { var P = o.pre[k]; if (P.route >= 0) out.push(P.route); P.kids.forEach(rec); })(key); return ' ' + out.join(' ') + ' '; }
    function famLetter(l) { return l[0] === 'x' ? 'x' + sub(l.slice(1)) : 't' + sub(l); }
    function famVine(Dm, o, cc) {
      // the Hasse diagram of the vineyard (one vine here), read left to right; leaves are the 4 routes, the lowest at the bottom
      var keys = Object.keys(o.pre), W = 330, H = 190, colX = function (L) { return 22 + (L - 1) * 72; };
      var leaves = keys.filter(function (k) { return o.pre[k].route >= 0; }).sort(function (A, B) { return Dm.r.routes[o.pre[A].route].rank - Dm.r.routes[o.pre[B].route].rank; });
      var yOf = {}; leaves.forEach(function (k, i) { yOf[k] = H - 24 - i * ((H - 48) / 3); });
      function y(k) { if (yOf[k] != null) return yOf[k]; var P = o.pre[k], t = 0; P.kids.forEach(function (c) { t += y(c); }); return (yOf[k] = t / P.kids.length); }
      var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'famsvg', role: 'img', 'aria-label': 'the vine of this simplex' });
      keys.forEach(function (k) { var P = o.pre[k]; if (!P.parent) return; var c = cc.byRoute[minextRoute(o, k)], last = P.items[P.items.length - 1];
        var x1 = colX(P.items.length - 1), x2 = colX(P.items.length), y1 = y(P.parent), y2 = y(k);
        svg.appendChild(sv('path', { d: 'M' + x1 + ' ' + y1 + ' C' + (x1 + 36) + ' ' + y1 + ' ' + (x2 - 36) + ' ' + y2 + ' ' + x2 + ' ' + y2, 'class': 'famline', stroke: c, 'data-rids': routesThrough(o, k) }));
        svg.appendChild(sv('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 6, 'class': 'famedge', 'text-anchor': 'middle', text: lab(last, C.meta(Dm.s)) })); });
      keys.forEach(function (k) { var P = o.pre[k], c = cc.byRoute[minextRoute(o, k)];
        svg.appendChild(sv('circle', { cx: colX(P.items.length), cy: y(k), r: P.isSplit ? 6 : 4.5, 'class': 'famnode' + (P.isSplit ? ' split' : ''), fill: c, stroke: P.isSplit ? '#222' : '#fff', 'data-rids': routesThrough(o, k) }));
        if (P.isSplit || !P.parent) svg.appendChild(sv('text', { x: colX(P.items.length), y: y(k) + 19, 'class': 'famlam', 'text-anchor': 'middle', style: 'fill:' + c, text: famLetter(P.lam) })); });
      return svg;
    }
    function famGrove(Dm, o, cc) {
      // gamma_v at each vertex: left = prefixes ending at v (bottom to top), right = out-edges (bottom to top), joined when the prefix continues along the edge
      var s = Dm.s, m = C.meta(s), wrap = el('div', { 'class': 'famgrove' });
      for (var v = 0; v <= s.n; v++) {
        var left = []; s.inOrd[v].forEach(function (it) { (o.entries[it] || []).forEach(function (en) { if (v < s.n || it !== 'y') left.push(en.key); }); });
        if (v === 0) left = Object.keys(o.pre).filter(function (k) { return !o.pre[k].parent; });
        var right = s.outOrd[v], rows = Math.max(left.length, right.length), H = 26 + rows * 24, W = 140;
        var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'famsvg', role: 'img', 'aria-label': 'the noncrossing tree at vertex ' + v });
        var ly = function (i, N) { return H - 14 - (i + (rows - N) / 2) * 24; };
        left.forEach(function (k, i) { right.forEach(function (e, j) { var ck = k + ',' + e; if (!o.pre[ck]) return;
          svg.appendChild(sv('line', { x1: 62, y1: ly(i, left.length), x2: 112, y2: ly(j, right.length), 'class': 'famline', stroke: cc.byRoute[minextRoute(o, ck)], 'data-rids': routesThrough(o, ck) })); }); });
        left.forEach(function (k, i) { var P = o.pre[k];
          svg.appendChild(sv('circle', { cx: 62, cy: ly(i, left.length), r: 3.5, 'class': 'famnode', fill: cc.byRoute[minextRoute(o, k)], 'data-rids': routesThrough(o, k) }));
          svg.appendChild(sv('text', { x: 56, y: ly(i, left.length) + 4, 'text-anchor': 'end', 'class': 'famedge', text: P.items.map(function (it) { return lab(it, m); }).join('') })); });
        right.forEach(function (e, j) { svg.appendChild(sv('circle', { cx: 112, cy: ly(j, right.length), r: 3.5, 'class': 'famnode', fill: '#3d4650' }));
          svg.appendChild(sv('text', { x: 118, y: ly(j, right.length) + 4, 'class': 'famedge', text: e === 'y' ? 'y' : lab(e, m) })); });
        wrap.appendChild(el('div', { 'class': 'famgv' }, [el('div', { 'class': 'hint', text: 'γ' + sub(v) + ' at vertex ' + v }), svg]));
      }
      return wrap;
    }
    function colorLetters(svg, Dm, o, cc) {
      // letters on the graph take the colour of the route they label
      var lamColor = {}, lamRoute = {}; Object.keys(o.pre).forEach(function (k) { var P = o.pre[k]; if (P.route >= 0) { lamColor[letterText(P.lam)] = cc.byRoute[P.route]; lamRoute[letterText(P.lam)] = P.route; } });
      svg.querySelectorAll('text').forEach(function (t) { var c = lamColor[t.textContent]; if (c && /letter/.test(t.getAttribute('class') || '')) { t.style.fill = c; t.setAttribute('data-rid', String(lamRoute[t.textContent])); } });
    }
    function familiesCard() {
      var box = el('div', { 'class': 'famwrap' }), left = el('div', { 'class': 'ovcol famleft' }), chain = el('div', { 'class': 'famchain' });
      if (!ov.fam.view) ov.fam.view = 'pf';
      function redraw() {
        var mode = ov.fam.mode, Dm = D[mode], r = Dm.r, m = C.meta(Dm.s);
        if (ov.fam.sel[mode] == null) ov.fam.sel[mode] = Dm.order[0];
        var o = r.objs[ov.fam.sel[mode]], cc = cliqueColors(Dm, o), tw = mode === 'twisted';
        left.textContent = ''; chain.textContent = '';
        // ---- choosing the simplex
        var tb = el('div', { 'class': 'row wrap' }, ['planar', 'twisted'].map(function (md) { var b = btn(md === 'planar' ? 'Planar framing' : 'Twisted framing', function () { ov.fam.mode = md; redraw(); }, md === mode); b.id = 'ov-fam-' + md; return b; }));
        var tets = r.objs.map(function (q) { return { id: q.id, color: Dm.color[q.id], verts: q.routeIds.map(function (rid) { return Dm.bits[rid]; }) }; });
        var cube = el('div', { 'class': 'cubebox' }, [drawCube({ size: 200, pad: 30, tets: tets, sel: o.id, onSelect: function (id) { if (id != null) { ov.fam.sel[mode] = id; redraw(); } }, hot: Object.keys(cc.byKey), hotColor: cc.byKey, label: 'pick a simplex of the ' + mode + ' triangulation' })]);
        var picks = el('div', { 'class': 'row wrap famsel', role: 'group', 'aria-label': 'the six simplices' }, Dm.order.map(function (id, i) {
          return el('button', { type: 'button', 'class': 'ghost famchip' + (id === o.id ? ' on' : ''), 'data-id': String(id), style: 'box-shadow: inset 6px 0 0 ' + Dm.color[id], onclick: function () { ov.fam.sel[mode] = id; redraw(); } }, ['Simplex ' + (i + 1)]); }));
        var legend = el('div', { 'class': 'famlegend' }, cc.ids.slice().reverse().map(function (rid) {
          return el('span', { 'class': 'famkey', 'data-rid': String(rid), style: 'border-color:' + cc.byRoute[rid] + ';color:' + darken(cc.byRoute[rid], 0.8) }, [tripStr(Dm.bits[rid])]); }));
        left.appendChild(tb); left.appendChild(cube); left.appendChild(picks);
        left.appendChild(el('p', { 'class': 'hint', text: 'Point at a route to follow it.' }));
        left.appendChild(legend);
        // ---- the four objects, each obtained from the one before
        function stage(n, title, fig, text, extra) { return el('div', { 'class': 'famstage', id: 'ov-fam-st' + n }, [el('div', { 'class': 'famtext' }, [el('div', { 'class': 'famnum', text: String(n) }), el('h4', { text: title }), el('p', { text: text })].concat(extra || [])), el('div', { 'class': 'famfig' }, [fig])]); }
        function step(text) { return el('div', { 'class': 'famstep' }, [el('span', { 'class': 'famarrow', text: '↓' }), el('span', { text: text })]); }
        // 1 clique
        var gap = 36, cs = sv('svg', { viewBox: '0 0 200 ' + (4 * gap + 6), width: 330, height: Math.round((4 * gap + 6) * 1.65), 'class': 'rstack', role: 'img', 'aria-label': 'the clique' });
        cc.ids.slice().reverse().forEach(function (rid, i) { var y = 22 + i * gap; routeGlyph(cs, 12, y, Dm.bits[rid], false, true, 26, 12, tw);
          var g0 = cs.lastChild; g0.setAttribute('data-rid', String(rid)); g0.querySelectorAll('.rg-on').forEach(function (pth) { pth.style.stroke = cc.byRoute[rid]; });
          cs.appendChild(sv('text', { x: 106, y: y + 5, 'class': 'rslab', 'data-rid': String(rid), style: 'fill:' + cc.byRoute[rid], text: tripStr(Dm.bits[rid]) })); });
        chain.appendChild(stage(1, 'Clique', cs, 'Four routes, no two crossing. Hard to check: every pair must be compared.'));
        chain.appendChild(step('Glue the routes along their shared beginnings.'));
        chain.appendChild(stage(2, 'Vine', scaleSvg(famVine(Dm, o, cc), 1.75), 'One tree. Each branch is named by the edge where it splits off.'));
        chain.appendChild(step('Cut the tree at each vertex.'));
        var gv = famGrove(Dm, o, cc); gv.querySelectorAll('svg').forEach(function (q) { scaleSvg(q, 1.45); });
        chain.appendChild(stage(3, 'Grove', gv, 'At each vertex, a small tree that joins arriving paths to outgoing edges without crossings. It can be built one vertex at a time.'));
        chain.appendChild(step('Keep only the names on each edge.'));
        var isInt = ov.fam.view === 'if', fig4 = drawGraph(Dm.s, o, isInt ? { intflow: true } : {});
        fig4.removeAttribute('height'); fig4.setAttribute('width', '100%'); fig4.classList.add('fampf');
        if (!isInt) colorLetters(fig4, Dm, o, cc);
        var tog = el('div', { 'class': 'seg famtog', role: 'group', 'aria-label': 'Permutation flow or integer flow' }, [['pf', 'Permutation flow'], ['if', 'Integer flow']].map(function (t) {
          var b = btn(t[1], function () { ov.fam.view = t[0]; redraw(); }, ov.fam.view === t[0]); b.id = 'ov-fam-' + t[0]; return b; }));
        chain.appendChild(stage(4, isInt ? 'Integer flow' : 'Permutation flow', fig4, isInt
          ? 'Each edge keeps how many names it carries, minus one.'
          : 'Each edge lists the names of the routes along it, in order.', [tog]));
        if (ov.fam.hl != null) highlight(ov.fam.hl);
      }
      // point at a route anywhere to follow it everywhere; on the permutation flow it is drawn along the graph
      function highlight(rid) {
        ov.fam.hl = rid;
        box.querySelectorAll('[data-rid], [data-rids]').forEach(function (e) { var on = rid == null || e.getAttribute('data-rid') === String(rid) || (e.getAttribute('data-rids') || '').indexOf(' ' + rid + ' ') >= 0; e.style.opacity = on ? '' : '0.15'; });
        var g = box.querySelector('svg.fampf'); if (!g) return;
        var old = g.querySelector('.famlane'); if (old) old.remove();
        if (rid == null) return;
        var Dm = D[ov.fam.mode], o = Dm.r.objs[ov.fam.sel[ov.fam.mode]], cc = cliqueColors(Dm, o), key = bitStr(Dm.bits[rid]), cOf = {}; cOf[key] = cc.byRoute[rid];
        var ovl = sv('g', { 'class': 'famlane' }), layers = g.querySelectorAll(':scope > g'); g.insertBefore(ovl, layers[1] || null); routeLanes(g, ovl, [key], cOf);
      }
      box.addEventListener('mouseover', function (ev) { var t = ev.target.closest && ev.target.closest('[data-rid]'); if (t && +t.getAttribute('data-rid') !== ov.fam.hl) highlight(+t.getAttribute('data-rid')); });
      box.addEventListener('mouseleave', function () { highlight(null); });
      ovRedrawers.push(redraw); redraw();
      box.appendChild(left); box.appendChild(chain);
      return box;
    }
    root.appendChild(section('Better ways to record a simplex.', null, [
      el('p', { 'class': 'intro', text: 'Cliques are hard to work with. Other objects record the same simplex more simply. Follow one simplex from its clique to its permutation flow.' }),
      familiesCard()
    ], 'ov-families'));

    storyPager(root, 'oru', [['ov-title', 'Welcome'], ['ov-flows', 'Polytope'], ['ov-coherence', 'Faces'], ['ov-framing', 'Framing'], ['ov-triangulations', 'Triangulation'], ['ov-adjacent', 'Adjacency'], ['ov-hasse', 'Weak Order'], ['ov-families', 'Combinatorics']],
      ['Next: Multiple inflows →', function () { go('example'); }]);
  }
  // one pane at a time: the strip under the header names every pane of the story and marks the current one;
  // the bottom bar steps back and forth, and its last step leaves for the next page. Panes cross-fade.
  function storyPager(root, page, panes, last) {
    if (!state.pane) state.pane = {};
    var ids = panes.map(function (P) { return P[0]; });
    if (ids.indexOf(state.pane[page]) < 0) state.pane[page] = ids[0];
    root.classList.add('story');
    var nav = document.getElementById('storynav'); nav.textContent = ''; nav.hidden = false;
    var links = panes.map(function (P, i) {
      var b = el('button', { type: 'button', 'class': 'storylink', 'data-pane': P[0], onclick: function () { show(P[0]); } }, [P[1]]);
      nav.appendChild(b); return b;
    });
    var back = el('button', { type: 'button', 'class': 'ghost storyback', onclick: function () { var i = ids.indexOf(state.pane[page]); if (i > 0) show(ids[i - 1]); } }, ['← Back']);
    // scrolling on past the bottom of a pane flips to the next one, and up past the top to the previous one (shown from its end)
    pagerStep = function (dir) {
      var i = ids.indexOf(state.pane[page]);
      if (dir > 0 && i < ids.length - 1) { show(ids[i + 1]); return true; }
      if (dir < 0 && i > 0) { show(ids[i - 1], true); return true; }
      return false;
    };
    var next = el('button', { type: 'button', 'class': 'primary storynext', onclick: function () { var i = ids.indexOf(state.pane[page]); if (i < ids.length - 1) show(ids[i + 1]); else { last[1](); window.scrollTo(0, 0); } } });
    root.appendChild(el('div', { 'class': 'sumbar exbar', role: 'region', 'aria-label': 'Story navigation' }, [el('div', { 'class': 'sumgo' }, [back, next])]));
    function mark() {
      var cur = state.pane[page], i = ids.indexOf(cur);
      ids.forEach(function (id) { var sec = document.getElementById(id); if (sec) sec.classList.toggle('cur', id === cur); });
      labels();
    }
    function labels() {
      var i = ids.indexOf(state.pane[page]);
      links.forEach(function (b, k) { b.classList.toggle('on', k === i); b.classList.toggle('done', k < i); b.setAttribute('aria-current', k === i ? 'step' : 'false'); });
      back.hidden = i === 0;
      next.textContent = i < ids.length - 1 ? 'Next: ' + panes[i + 1][1] + ' →' : last[0];
      setHdr();
    }
    var busy = null;
    function show(id, atEnd) {
      if (id === state.pane[page] || !document.getElementById(id)) return;
      var old = root.querySelector('section.card.cur');
      state.pane[page] = id; labels(); // set at once, so quick clicks step on from here
      if (busy) clearTimeout(busy);
      if (old) old.classList.add('leaving');
      busy = setTimeout(function () {
        busy = null; root.querySelectorAll('section.card.leaving').forEach(function (x) { x.classList.remove('leaving'); });
        mark(); window.scrollTo(0, atEnd ? document.documentElement.scrollHeight : 0);
      }, old ? 220 : 0);
    }
    mark();
  }
  // flipping panes by scrolling past an edge: any scroll on past the bottom (or top) flips at once; after a flip, further
  // flips wait a moment so the rest of the same scroll cannot skip a second pane.
  var pagerStep = null, edge = { dir: 0, since: 0, push: 0, lock: 0 };
  function atEdge(dir) { var de = document.documentElement; return dir > 0 ? window.scrollY + window.innerHeight >= de.scrollHeight - 2 : window.scrollY <= 1; }
  function innerScrolls(t, dy) {
    for (var n = t; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
      var cs = getComputedStyle(n); if (!/(auto|scroll)/.test(cs.overflowY) || n.scrollHeight <= n.clientHeight + 1) continue;
      if (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0) return true;
    }
    return false;
  }
  // Two motions to flip: one scroll gesture reaches the end of the pane, and only a new gesture that starts there
  // (after a pause of 250 ms with no wheel events) flips to the next pane. Inertia from the flipping gesture never counts.
  function edgePush(dir, amount, target) {
    if (state.stage !== 'overview' || !pagerStep || !document.getElementById('overview').classList.contains('story')) return;
    var now = performance.now(), fresh = now - (edge.last || 0) > 250;
    edge.last = now;
    if (!edge.seen) edge.seen = { '1': false, '-1': false };
    if (fresh) { edge.armed = edge.seen[String(dir)] && atEdge(dir) ? dir : 0; edge.push = 0; }
    clearTimeout(edge.t);
    if (now < edge.lock) { edge.seen = { '1': false, '-1': false }; return; }
    edge.t = setTimeout(function () { edge.seen = { '1': atEdge(1), '-1': atEdge(-1) }; }, 150);
    if (innerScrolls(target, dir) || edge.armed !== dir || !atEdge(dir)) { edge.push = 0; return; }
    edge.push += amount;
    if (edge.push > 30) { edge.push = 0; edge.armed = 0; if (pagerStep(dir)) { edge.lock = now + 900; edge.seen = { '1': false, '-1': false }; clearTimeout(edge.t); } }
  }
  window.addEventListener('wheel', function (ev) { if (ev.ctrlKey) return; var dy = ev.deltaY * (ev.deltaMode === 1 ? 16 : 1); if (dy) edgePush(dy > 0 ? 1 : -1, Math.abs(dy), ev.target); }, { passive: true });
  var touchY = null, touchEdge = { '1': false, '-1': false };
  window.addEventListener('touchstart', function (ev) { touchY = ev.touches.length === 1 ? ev.touches[0].clientY : null; edge.dir = 0; touchEdge['1'] = atEdge(1); touchEdge['-1'] = atEdge(-1); }, { passive: true });
  window.addEventListener('touchend', function (ev) {
    if (touchY == null || !ev.changedTouches.length) return; var dy = touchY - ev.changedTouches[0].clientY; touchY = null;
    if (Math.abs(dy) < 70 || state.stage !== 'overview' || !pagerStep || !document.getElementById('overview').classList.contains('story')) return;
    var dir = dy > 0 ? 1 : -1, now = performance.now();
    if (now >= edge.lock && touchEdge[String(dir)] && atEdge(dir) && !innerScrolls(ev.target, dir) && pagerStep(dir)) edge.lock = now + 900;
  }, { passive: true });
  // the header's height, for things that stick below it
  function setHdr() { var h = document.querySelector('header.top'); if (h) document.documentElement.style.setProperty('--hdr', h.offsetHeight + 'px'); }
  window.addEventListener('resize', setHdr);
  document.addEventListener('keydown', function (ev) {
    if (state.stage !== 'overview' || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var t = ev.target, tag = t && t.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var b = ev.key === 'ArrowRight' ? document.querySelector('#overview .storynext') : ev.key === 'ArrowLeft' ? document.querySelector('#overview .storyback:not([hidden])') : null;
    if (b) { ev.preventDefault(); b.click(); }
  });
  // ------------------------------------------------------------ second overview: PS3 with a = (1, 1, 1, -3), the paper's example
  // Coordinates are the flows on the arcs (0,3), (1,3), (2,3), as in the paper's figure, all on the same scale.
  var PS_VERTS = ['000', '100', '110', '020', '021', '111', '102', '003'];
  var PS_EDGES = [['000', '100'], ['100', '110'], ['110', '020'], ['020', '000'], ['000', '003'], ['100', '102'], ['102', '003'], ['003', '021'], ['021', '020'], ['021', '111'], ['111', '110'], ['111', '102']];
  var CELL_COLORS = ['#4e79a7', '#e15759', '#59a14f', '#b07aa1', '#f28e2b', '#c9a227'];
  function psData() {
    if (state.psData) return state.psData;
    var out = {};
    ['planar', 'length'].forEach(function (mode) {
      var s = C.makeSetup(3, [1, 1, 1], 'ps'); C.applyPreset(s, mode, 'first');
      var r = C.compute(s);
      var pt = r.rms.map(function (rm) { var p = [0, 0, 0]; rm.forEach(function (rid) { for (var i = 0; i < 3; i++) if (r.routes[rid].items.indexOf('u' + i) >= 0) p[i]++; }); return p; });
      var corder = r.classes.slice().sort(function (p, q) { return p.rank - q.rank || p.id - q.id; }).map(function (c) { return c.id; });
      var ccolor = {}; corder.forEach(function (id, i) { ccolor[id] = CELL_COLORS[i % CELL_COLORS.length]; });
      var tets = r.objs.map(function (o) { return { id: o.id, cell: o.cls, color: ccolor[o.cls], verts: o.rmIds.map(function (rm) { return pt[rm]; }) }; });
      var dual = { cells: [], tets: [] };
      r.objs.forEach(function (o) { o.up.forEach(function (c) { dual.tets.push([o.id, c.hi, c.type]); }); });
      r.classes.forEach(function (c) { c.up.forEach(function (u) { dual.cells.push([c.id, u.hi, 'flow']); }); });
      out[mode] = { mode: mode, dual: dual, s: s, r: r, pt: pt, ccolor: ccolor, tets: tets };
    });
    return (state.psData = out);
  }
  function psCentroid() {
    if (!state.psCentroid) { var t = psData().planar.tets; state.psCentroid = cen(t.map(function (T) { return cen(T.verts); })); }
    return state.psCentroid;
  }
  function psState() { if (!state.ps) state.ps = { yaw: -0.5, pitch: 0.32, f: [0.5, 0.8, 0.9], explode: 0, view: 'simplices', sel: { planar: null, length: null } }; return state.ps; }
  var psRedrawers = [];
  function psRedraw() { psRedrawers.forEach(function (f) { f(); }); }
  function key3(p) { return p.join(''); }
  function cen(list) { return [0, 1, 2].map(function (k) { return list.reduce(function (p, q) { return p + q[k]; }, 0) / list.length; }); }

  // o: { size, tets, view ('cells'|'simplices'), selTet, selCell, onPick(kind, id), point, hot: [keys], points: [[x,y,z]], label }
  function drawPoly(o) {
    // rotation and pull-apart are both centered at the centroid of the polytope (the mean of the 16 equal-volume simplices)
    var P = psState(), S = o.size || 320, sc = S * (o.scale || 0.22), cx = S / 2, cy = S / 2 + 4, C0 = psCentroid(), STR = [1, 1, 1];
    var faces = [], tets = o.tets || [], cellCen = {}, polyC = C0, e = o.noExplode ? 0 : (P.explode || 0);
    var byCell = {}; tets.forEach(function (T) { (byCell[T.cell] = byCell[T.cell] || []).push(T); });
    Object.keys(byCell).forEach(function (c) { cellCen[c] = cen(byCell[c].map(function (T) { return cen(T.verts); })); });
    function offOf(T) {
      var cc = cellCen[T.cell], tc = cen(T.verts);
      return [0, 1, 2].map(function (k) { return (cc[k] - polyC[k]) * e * 1.3 + (o.view === 'simplices' ? (tc[k] - cc[k]) * e * 1.6 : 0); });
    }

    var cyw = Math.cos(P.yaw), syw = Math.sin(P.yaw), cp = Math.cos(P.pitch), sp = Math.sin(P.pitch);
    function proj(p) {
      var X = (p[0] - C0[0]) * STR[0], Y = (p[1] - C0[1]) * STR[1], Z = (p[2] - C0[2]) * STR[2];
      var x1 = X * cyw - Y * syw, dep = X * syw + Y * cyw;
      return { x: cx + sc * x1, y: cy - sc * (Z * cp + dep * sp), far: dep * cp - Z * sp };
    }
    var PAD = o.pad || 0, svg = sv('svg', { viewBox: (-PAD) + ' ' + (-PAD) + ' ' + (S + 2 * PAD) + ' ' + (S + 2 * PAD), width: S + 2 * PAD, height: S + 2 * PAD, 'class': 'cube', role: 'img', 'aria-label': o.label || 'The Pitman–Stanley polytope' });
    var gB = sv('g'), gF = sv('g'), gMid = sv('g'), gFront = sv('g'), gV = sv('g'); // hidden edges, faces, point, visible edges, labels
    function pK(k) { return [+k[0], +k[1], +k[2]]; }
    PS_EDGES.forEach(function (e) {
      var A = proj(pK(e[0])), B = proj(pK(e[1]));
      var hid = edgeHidden(pK(e[0]), pK(e[1]), PS_FACETS, P.yaw, P.pitch);
      (hid ? gB : gFront).appendChild(sv('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, 'class': 'cedge' + (hid ? ' back' : '') }));
    });
    [['t₁', [1.5, 0, 0]], ['t₂', [0, 2.4, 0]], ['t₃', [0, 0, 3.4]]].forEach(function (ax) {
      var A = proj([0, 0, 0]), B = proj(ax[1]), L = proj(ax[1].map(function (z) { return z * 1.08; }));
      gB.insertBefore(sv('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, 'class': 'caxis' }), gB.firstChild);
      gB.appendChild(sv('text', { x: L.x, y: L.y + 4, 'text-anchor': 'middle', 'class': 'caxlab', text: ax[0] }));
    });
    Object.keys(byCell).forEach(function (c) {
      var count = {};
      byCell[c].forEach(function (T) { [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]].forEach(function (f) { var k = f.map(function (i) { return key3(T.verts[i]); }).sort().join('|'); count[k] = (count[k] || 0) + 1; }); });
      byCell[c].forEach(function (T) {
        var off = offOf(T), V = T.verts.map(function (p) { return proj([p[0] + off[0], p[1] + off[1], p[2] + off[2]]); });
        [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]].forEach(function (f) {
          var k = f.map(function (i) { return key3(T.verts[i]); }).sort().join('|');
          if (o.view === 'cells' && count[k] > 1) return; // inner face of a cell
          faces.push({ T: T, pts: f.map(function (i) { return V[i]; }), far: (V[f[0]].far + V[f[1]].far + V[f[2]].far) / 3 });
        });
      });
    });
    faces.sort(function (p, q) { return q.far - p.far; });
    var anySel = o.selTet != null || o.selCell != null;
    faces.forEach(function (F) {
      var on = o.selTet != null ? F.T.id === o.selTet : o.selCell != null ? F.T.cell === o.selCell : false;
      var poly = sv('polygon', { points: F.pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' '), 'class': 'tface' + (anySel ? (on ? ' on' : ' dim') : '') + (o.view === 'cells' ? ' cellf' : ''), fill: F.T.color, stroke: F.T.color });
      if (o.onPick) { poly.style.cursor = 'pointer'; poly.addEventListener('click', function () { if (!state.ovMoved) o.onPick(o.view === 'cells' ? 'cell' : 'tet', o.view === 'cells' ? F.T.cell : F.T.id); }); }
      gF.appendChild(poly);
    });
    (o.points || []).forEach(function (p) {
      var Q = proj(p), k = key3(p), hot = (o.hot || []).indexOf(k) >= 0, vert = PS_VERTS.indexOf(k) >= 0;
      (vert || hot ? gV : gMid).appendChild(sv('circle', { cx: Q.x, cy: Q.y, r: hot ? 6 : vert ? 4 : 2.6, 'class': 'cvert' + (hot ? ' hot' : '') }));
      if (hot || (vert && !tets.length)) gV.appendChild(sv('text', { x: Q.x + (Q.x >= cx ? 9 : -9), y: Q.y - 6, 'text-anchor': Q.x >= cx ? 'start' : 'end', 'class': 'cvlab' + (hot ? ' hot' : ''), text: '(' + k.split('').join(', ') + ')' }));
    });
    // extra segments and marked points (the coherence walkthrough): segs [{a, b, cls}], marks [{p, cls}]
    (o.faces || []).forEach(function (Fc) { gF.appendChild(sv('polygon', { points: Fc.verts.map(function (q) { var P = proj(q); return P.x.toFixed(1) + ',' + P.y.toFixed(1); }).join(' '), 'class': 'cface', fill: Fc.color, stroke: Fc.color })); });
    (o.segs || []).forEach(function (S2) { var P = proj(S2.a), Q = proj(S2.b); gFront.appendChild(sv('line', { x1: P.x, y1: P.y, x2: Q.x, y2: Q.y, 'class': 'cseg ' + (S2.cls || ''), style: S2.color ? 'stroke:' + S2.color : null })); });
    (o.marks || []).forEach(function (M) { var P = proj(M.p); gV.appendChild(sv('circle', { cx: P.x, cy: P.y, r: 4.5, 'class': 'cmark ' + (M.cls || '') })); });
    if (o.point) {
      var Pp = proj(o.point);
      if (o.shadow) { // the point's projection to the floor t3 = 0, joined by a hairline, so the motion reads as 3D
        var Sh = proj([o.point[0], o.point[1], 0]);
        gMid.appendChild(sv('ellipse', { cx: Sh.x, cy: Sh.y, rx: 5.5, ry: Math.max(1.6, 5.5 * Math.abs(sp)), 'class': 'cshadow ps' }));
        gMid.appendChild(sv('line', { x1: Sh.x, y1: Sh.y, x2: Pp.x, y2: Pp.y, 'class': 'chair ps' }));
      }
      if (o.sphere) {
        var gid = 'psph' + (++sphereSeq), defs = sv('defs'), rg = sv('radialGradient', { id: gid, cx: '0.36', cy: '0.32', r: '0.7' });
        [['0', '#efe2f7'], ['0.45', '#8e5bb8'], ['1', '#3f1f5c']].forEach(function (S2) { rg.appendChild(sv('stop', { offset: S2[0], 'stop-color': S2[1] })); });
        defs.appendChild(rg); svg.insertBefore(defs, svg.firstChild);
        gMid.appendChild(sv('circle', { cx: Pp.x, cy: Pp.y, r: 7.5, 'class': 'cpoint sphere ps', style: 'fill:url(#' + gid + ')' }));
      } else gMid.appendChild(sv('circle', { cx: Pp.x, cy: Pp.y, r: 6.5, 'class': 'cpoint' }));
    }
    if (o.dual && tets.length) {
      var gD = sv('g', { 'class': 'dual' }), dpos = {}, colorOf;
      if (o.view === 'cells') {
        Object.keys(byCell).forEach(function (c) { var cc = cellCen[c], off = offOf(byCell[c][0]); var ccOff = [0, 1, 2].map(function (k) { return (cc[k] - polyC[k]) * e * 1.3; }); dpos[c] = proj([cc[0] + ccOff[0], cc[1] + ccOff[1], cc[2] + ccOff[2]]); });
        colorOf = function (id) { return byCell[id][0].color; };
        drawDual(gD, dpos, o.dual.cells, colorOf);
      } else {
        var tc = {}; tets.forEach(function (T) { var c = cen(T.verts), off = offOf(T); dpos[T.id] = proj([c[0] + off[0], c[1] + off[1], c[2] + off[2]]); tc[T.id] = T.color; });
        drawDual(gD, dpos, o.dual.tets, function (id) { return tc[id]; });
      }
      gV.insertBefore(gD, gV.firstChild);
    }
    svg.appendChild(gB); svg.appendChild(gF); svg.appendChild(gMid); svg.appendChild(gFront); svg.appendChild(gV);
    svg.addEventListener('pointerdown', function (ev) {
      var x0 = ev.clientX, y0 = ev.clientY, yaw0 = P.yaw, p0 = P.pitch; state.ovMoved = false;
      function mvF(e2) { var dx = e2.clientX - x0, dy = e2.clientY - y0; if (Math.abs(dx) + Math.abs(dy) > 4) state.ovMoved = true; if (!state.ovMoved) return; P.yaw = yaw0 + dx * 0.012; P.pitch = Math.max(-1.3, Math.min(1.3, p0 + dy * 0.012)); psRedraw(); }
      function upF() { window.removeEventListener('pointermove', mvF); window.removeEventListener('pointerup', upF); setTimeout(function () { state.ovMoved = false; }, 0); }
      window.addEventListener('pointermove', mvF); window.addEventListener('pointerup', upF);
    });
    return svg;
  }

  // The inflows x1, x2, x3 are blue, red and yellow. A flow f is split into what each inflow carries by writing f as a
  // convex combination of the corners of the planar simplex that contains it (each corner is a route matching, one
  // route per inflow). Each edge is then painted with its blend of the three colors, mixed like paint (RYB).
  var PS_X = { x1: '#1f5fd1', x2: '#d42a2a', x3: '#e3b000' };
  // Paint-style mixing anchored on the three inflow colors themselves: the corners of the cube are white, the three
  // inflow colors, their pairwise mixes and a dark brown, and the mix is the trilinear interpolation. A pure stream
  // therefore gets exactly its inflow's color.
  function hex3(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); }
  function ryb2rgb(r, y, b) {
    var R = hex3(PS_X.x2), Y = hex3(PS_X.x3), B = hex3(PS_X.x1);
    var W = [1, 1, 1], RY = [0.93, 0.47, 0.06], RB = [0.48, 0.16, 0.62], YB = [0.18, 0.56, 0.25], K = [0.24, 0.15, 0.08];
    function L(a, c, t) { return a + (c - a) * t; }
    var out = [0, 1, 2].map(function (k) {
      var x00 = L(W[k], B[k], b), x10 = L(R[k], RB[k], b), x01 = L(Y[k], YB[k], b), x11 = L(RY[k], K[k], b);
      return L(L(x00, x10, r), L(x01, x11, r), y);
    });
    return 'rgb(' + out.map(function (z) { return Math.round(z * 255); }).join(',') + ')';
  }
  function psMix(w) { // w = [blue, red, yellow] amounts
    var t = w[0] + w[1] + w[2]; if (t <= 0) return '#888';
    var b = w[0] / t, r = w[1] / t, y = w[2] / t, mx = Math.max(r, y, b);
    return ryb2rgb(r / mx, y / mx, b / mx);
  }
  // Well-mixed vertices: what arrives at a vertex (in-edges plus its own inflow) is blended, and every edge leaving
  // it carries that same blend, in proportion to its flow. So t1 and s0 are pure blue, t2 and s1 mix the blue from s0
  // with the red of x2, and t3 and s2 mix that with the yellow of x3.
  function psComposition(s, f) {
    var val = { u0: f[0], u1: f[1], u2: f[2] }; val.c1 = 1 - f[0]; val.c2 = val.c1 + 1 - f[1]; val.c3 = val.c2 + 1 - f[2];
    var comp = {}, k = s.X.length;
    s.X.forEach(function (x, i) { var w = [0, 0, 0]; w[i] = 1; comp[x.id] = w; });
    for (var v = 0; v <= s.n; v++) {
      var mix = [0, 0, 0];
      s.inOrd[v].forEach(function (it) { (comp[it] || [0, 0, 0]).forEach(function (z, i) { mix[i] += z; }); });
      var tot = mix[0] + mix[1] + mix[2];
      var outs = v < s.n ? s.outOrd[v] : ['y'];
      outs.forEach(function (e) { var fe = e === 'y' ? tot : val[e]; comp[e] = mix.map(function (z) { return tot > 0 ? z * fe / tot : 0; }); });
    }
    return comp;
  }
  function psFlowOverlay(svg, f, exact, Dp) {
    var old = svg.querySelector('g.fov'); if (old) old.remove();
    var g = sv('g', { 'class': 'fov' }), comp = psComposition(Dp.s, f);
    Object.keys(comp).forEach(function (e) {
      var w = comp[e], tot = w[0] + w[1] + w[2];
      var src = svg.querySelector('path.edge[data-edge="' + e + '"]'); if (!src || tot < 0.005) return;
      var col = e[0] === 'x' ? PS_X[e] : psMix(w);
      var path = sv('path', { d: src.getAttribute('d'), 'class': 'fpath mix', 'stroke-width': (2 + 5 * tot).toFixed(1) });
      path.style.stroke = col; path.appendChild(sv('title', { text: e + ': ' + tot.toFixed(2) + ' = ' + w.map(function (z, i) { return z.toFixed(2) + ' from x' + (i + 1); }).join(' + ') }));
      g.appendChild(path);
    });
    var layers = svg.querySelectorAll(':scope > g'); svg.insertBefore(g, layers[1] || null);
  }
  function psClamp(f) {
    f[0] = Math.max(0, Math.min(1, f[0])); f[1] = Math.max(0, Math.min(2 - f[0], f[1])); f[2] = Math.max(0, Math.min(3 - f[0] - f[1], f[2])); return f;
  }

  // ---- route matchings on PS3: a lattice point is an integer flow, which is a route matching (one route per inflow)
  function psRmByKey(Dm) {
    if (!Dm.rmByKey) { Dm.rmByKey = {}; Dm.pt.forEach(function (p, i) { Dm.rmByKey[key3(p)] = i; }); }
    return Dm.rmByKey;
  }
  function psRoutesOf(Dm, key) { var i = psRmByKey(Dm)[key]; return Dm.r.rms[i]; } // route ids, one per inflow, in the order x1, x2, x3
  // a tiny PS3: vertices 0..3 on a line, the path below and the arcs (v, 3) above; each route in its inflow colour
  function rmGlyph(Dm, key, opts) {
    opts = opts || {};
    var r = Dm.r, ids = opts.rids || psRoutesOf(Dm, key), st = opts.step || 18, W = 3 * st + 22, H = opts.h || 34, y0 = H - 8, x0 = 9;
    function vx(v) { return x0 + v * st; }
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W * (opts.scale || 1), height: H * (opts.scale || 1), 'class': 'rmglyph', 'aria-hidden': 'true' });
    var hArc = [0, 1, 2].map(function (v) { return (H - 12) * (3 - v) / 3; });
    function arcD(v, off) { var a = vx(v), b = vx(3); return 'M' + a + ' ' + (y0 + off) + ' Q' + ((a + b) / 2) + ' ' + (y0 + off - 2 * hArc[v]) + ' ' + b + ' ' + (y0 + off); }
    // the graph in grey
    for (var v = 1; v <= 3; v++) svg.appendChild(sv('path', { d: 'M' + vx(v - 1) + ' ' + y0 + ' L' + vx(v) + ' ' + y0, 'class': 'rmg-bg' }));
    for (v = 0; v < 3; v++) svg.appendChild(sv('path', { d: arcD(v, 0), 'class': 'rmg-bg' }));
    // each route: its inflow stub, the path edges it uses, then its arc (or the last path edge) and the outflow
    ids.forEach(function (rid) {
      var R = r.routes[rid], off = (+R.x.slice(1) - 2) * 2.4, d = '', v = R.v0, col = PS_X[R.x];
      d = 'M' + (vx(v) - 6) + ' ' + (y0 + off + 6) + ' L' + vx(v) + ' ' + (y0 + off);
      R.items.forEach(function (e) {
        if (e[0] === 'c') { var w = +e.slice(1); d += ' L' + vx(w) + ' ' + (y0 + off); }
        else if (e[0] === 'u') { var u = +e.slice(1); d += ' ' + arcD(u, off).replace(/^M[^Q]*/, ''); }
      });
      d += ' L' + (vx(3) + 8) + ' ' + (y0 + off);
      svg.appendChild(sv('path', { d: d, 'class': 'rmg-on', stroke: col, 'data-rid': String(rid) }));
    });
    for (v = 0; v <= 3; v++) svg.appendChild(sv('circle', { cx: vx(v), cy: y0, r: 1.7, 'class': 'rmg-v' }));
    return svg;
  }
  // routes drawn side by side along the edges of a drawn PS3 graph: list = [{rid, color, dash}]
  function psRouteLanes(svg, r, list, ring) {
    var old = svg.querySelector('g.fov'); if (old) old.remove();
    var g = sv('g', { 'class': 'fov' }), use = {}, order = [];
    list.forEach(function (L, j) { r.routes[L.rid].items.forEach(function (e) { if (!use[e]) { use[e] = []; order.push(e); } use[e].push(j); }); });
    var W2 = 4.5, SP = 6;
    order.forEach(function (e) {
      var src = svg.querySelector('path.edge[data-edge="' + e + '"]'); if (!src) return;
      var len = src.getTotalLength(), N = 40, pts = [];
      for (var i = 0; i <= N; i++) { var q = src.getPointAtLength(len * i / N); pts.push([q.x, q.y]); }
      var on = use[e], m2 = on.length;
      on.forEach(function (j, jj) {
        var off = ((m2 - 1) / 2 - jj) * SP, d = '';
        pts.forEach(function (P2, i2) {
          var A2 = pts[Math.max(0, i2 - 1)], B2 = pts[Math.min(N, i2 + 1)], dx = B2[0] - A2[0], dy = B2[1] - A2[1], L2 = Math.hypot(dx, dy) || 1;
          d += (i2 ? ' L' : 'M') + (P2[0] + dy / L2 * off).toFixed(1) + ' ' + (P2[1] - dx / L2 * off).toFixed(1);
        });
        var p = sv('path', { d: d, 'class': 'proute pk', stroke: list[j].color, 'stroke-width': W2 });
        if (list[j].dash) p.setAttribute('stroke-dasharray', '7 4');
        g.appendChild(p);
      });
    });
    [].concat(ring == null ? [] : ring).forEach(function (w) { var vc = svg.querySelectorAll('circle.vertex')[w]; if (vc) g.appendChild(sv('circle', { cx: vc.getAttribute('cx'), cy: vc.getAttribute('cy'), r: 19, 'class': 'conflring' })); });
    var layers = svg.querySelectorAll(':scope > g'); svg.insertBefore(g, layers[1] || null);
  }
  // why two route matchings (lattice keys a, b) are not coherent: a route conflict, an inflow conflict, or null
  function psConflict(Dm, a, b) {
    var r = Dm.r, A = psRoutesOf(Dm, a), B = psRoutesOf(Dm, b), i, j;
    for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) {
      if (A[i] === B[j]) continue;
      var c = r.compareAt(A[i], B[j]).filter(function (c2) { return c2.pre * c2.suf < 0; });
      if (c.length) return { type: 'route', a: a, b: b, i: i, j: j, w: c[0].w, ws: c.map(function (c2) { return c2.w; }), ra: A[i], rb: B[j] };
    }
    var lo = -1, hi = -1;
    for (i = 0; i < 3; i++) { var d = r.routes[A[i]].rank - r.routes[B[i]].rank; if (d < 0 && lo < 0) lo = i; if (d > 0 && hi < 0) hi = i; }
    if (lo >= 0 && hi >= 0) return { type: 'inflow', a: a, b: b, i: lo, j: hi };
    return null;
  }
  // a clique's route matchings in standard form: P^0 < P^1 < ... (each inflow's routes weakly increase)
  function psStd(Dm, o) {
    var rt = Dm.r.routes;
    function tot(i) { return Dm.r.rms[i].reduce(function (t, rid) { return t + rt[rid].rank; }, 0); }
    return o.rmIds.slice().sort(function (a, b) { return tot(a) - tot(b); });
  }
  function psKeyOf(Dm, rmIdx) { return key3(Dm.pt[rmIdx]); }
  function tName(l) { return l[0] === 'x' ? 'x' + sub(l.slice(1)) : 't' + sub(l); }
  // the multiclique: rows x1..x3, columns M^0..M^k; entry = the route of P^i at x
  function psMulti(Dm, o) { var std = psStd(Dm, o); return [0, 1, 2].map(function (i) { return std.map(function (rm) { return Dm.r.rms[rm][i]; }); }); }
  // the content of a node in the weak order: an svg of size w x h
  function psNodeSvg(Dm, o, kind, sc) {
    sc = sc || 1;
    var g, W, H;
    if (kind === 'clique') {
      W = 2 * 78 + 6; H = 2 * 34 + 4; g = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W * sc, height: H * sc, 'class': 'psnode' });
      psStd(Dm, o).forEach(function (rm, i) { var gl = rmGlyph(Dm, psKeyOf(Dm, rm)); gl.setAttribute('x', (i % 2) * 82); gl.setAttribute('y', (1 - Math.floor(i / 2)) * 36); g.appendChild(gl); });
    } else if (kind === 'multi') {
      var M = psMulti(Dm, o), cw = 46, ch = 22; W = 4 * cw; H = 3 * ch;
      g = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W * sc, height: H * sc, 'class': 'psnode' });
      M.forEach(function (row, i) { row.forEach(function (rid, j) {
        var gl = rmGlyph(Dm, null, { rids: [rid], h: 30 }); gl.setAttribute('x', j * cw); gl.setAttribute('y', (2 - i) * ch - 4); gl.setAttribute('width', cw - 2); gl.setAttribute('height', ch + 4);
        if (j && Dm.r.routes[row[j - 1]] === Dm.r.routes[rid]) gl.classList.add('same');
        g.appendChild(gl); }); });
    } else {
      W = o.zeta.length * 15 + 8; H = 34; g = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W * sc, height: H * sc, 'class': 'psnode pfs' });
      o.zeta.forEach(function (l, i) {
        var x = 11 + i * 15;
        g.appendChild(sv('text', { x: x, y: 13, 'text-anchor': 'middle', 'class': 'tv' + (o.tau[i] ? '' : ' zero'), text: String(o.tau[i]) }));
        g.appendChild(sv('text', { x: x, y: 29, 'text-anchor': 'middle', 'class': 'zl', style: l[0] === 'x' ? 'fill:' + darken(PS_X[l], 0.85) : null, text: letterText(l) }));
      });
    }
    return { svg: g, w: W * sc, h: H * sc };
  }
  // why hi covers lo: the route matching exchanged, the conflict between the two, and the kind of flip
  function psFlipReason(Dm, loId, hiId) {
    var r = Dm.r, lo = r.objs[loId], hi = r.objs[hiId], cv = lo.up.filter(function (c) { return c.hi === hiId; })[0];
    var out = lo.rmIds.filter(function (i) { return hi.rmIds.indexOf(i) < 0; })[0], inn = hi.rmIds.filter(function (i) { return lo.rmIds.indexOf(i) < 0; })[0];
    var a = psKeyOf(Dm, out), b = psKeyOf(Dm, inn), cf = psConflict(Dm, a, b), parts = [];
    parts.push(el('p', {}, ['The two simplices share three route matchings. The route matching ', el('b', { 'class': 'mono', text: ptStr(a) }), ' of the lower one is exchanged for ', el('b', { 'class': 'mono', text: ptStr(b) }), '. These two are not coherent: ',
      cf ? (cf.type === 'route' ? 'their ' + 'x' + sub(cf.i + 1) + '- and x' + sub(cf.j + 1) + '-routes cross ' + (cf.ws.length > 1 ? 'between vertices ' + cf.ws[0] + ' and ' + cf.ws[cf.ws.length - 1] : 'at vertex ' + cf.w) + ' (a route conflict).'
        : 'x' + sub(cf.i + 1) + ' and x' + sub(cf.j + 1) + ' order them differently (an inflow conflict).') : 'they conflict.']));
    if (cv && cv.type === 'shuffle') {
      var L = cv.info.letters, i = cv.info.i;
      parts.push(el('p', {}, [el('b', { text: 'A shuffle flip. ' }), 'The permutation flow stays the same; only the shuffle changes. The splits ', el('b', { text: tName(L[0]) }), ' and ', el('b', { text: tName(L[1]) }), ' swap the values ' + i + ' and ' + (i + 1) + '. Both simplices lie in the same cell.']));
    } else if (cv) {
      var j = cv.ruleLetter || cv.info.letter;
      parts.push(el('p', {}, [el('b', { text: 'A flow flip. ' }), 'The permutation flow changes by the raising operator R(' + tName(String(j)) + ') at vertex ' + cv.info.vertex + ': ', el('span', { 'class': 'mono', text: lo.zeta.map(letterText).join(' ') }), ' becomes ', el('span', { 'class': 'mono', text: hi.zeta.map(letterText).join(' ') }), ' on the outflow. The two simplices lie in neighbouring cells.']));
    }
    return parts;
  }
  function psThrough(o, key) { var out = []; (function rec(k) { var P = o.pre[k]; if (P.route >= 0) out.push(P.route); P.kids.forEach(rec); })(key); return ' ' + out.join(' ') + ' '; }
  function sigBox(svg, x, y, val, col) {
    svg.appendChild(sv('rect', { x: x - 8, y: y - 8, width: 16, height: 16, 'class': 'sigbox', stroke: col }));
    svg.appendChild(sv('text', { x: x, y: y + 4.5, 'text-anchor': 'middle', 'class': 'sigval', text: String(val) }));
  }
  // the vineyard shuffle: one vine per inflow, read left to right; splits carry their shuffle value in a box
  function psVineyard(Dm, o) {
    var m = C.meta(Dm.s), wrap = el('div', { 'class': 'psvines' });
    Dm.s.X.slice().reverse().forEach(function (X) {
      var x = X.id, col = PS_X[x], keys = Object.keys(o.pre).filter(function (k) { return k.split(',')[0] === x; });
      var leaves = keys.filter(function (k) { return o.pre[k].route >= 0; }).sort(function (A, B) { return Dm.r.routes[o.pre[A].route].rank - Dm.r.routes[o.pre[B].route].rank; });
      var H = 26 + Math.max(1, leaves.length - 1) * 30 + 10, W = 330, yOf = {};
      leaves.forEach(function (k, i) { yOf[k] = H - 18 - i * 30; });
      function y(k) { if (yOf[k] != null) return yOf[k]; var P = o.pre[k], t = 0; P.kids.forEach(function (c) { t += y(c); }); return (yOf[k] = t / P.kids.length); }
      function cx(k) { return 22 + (X.v + o.pre[k].items.length - 1) * 62; }
      var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'famsvg', role: 'img', 'aria-label': 'the vine of ' + x });
      keys.forEach(function (k) { var P = o.pre[k]; if (!P.parent) return; var last = P.items[P.items.length - 1], x1 = cx(P.parent), x2 = cx(k), y1 = y(P.parent), y2 = y(k);
        svg.appendChild(sv('path', { d: 'M' + x1 + ' ' + y1 + ' C' + (x1 + 30) + ' ' + y1 + ' ' + (x2 - 30) + ' ' + y2 + ' ' + x2 + ' ' + y2, 'class': 'famline', stroke: col, 'data-rids': psThrough(o, k) }));
        svg.appendChild(sv('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 5, 'class': 'famedge', 'text-anchor': 'middle', text: lab(last, m) })); });
      keys.forEach(function (k) { var P = o.pre[k];
        if (P.isSplit) { sigBox(svg, cx(k), y(k), o.sigma[P.lam], col); svg.lastChild.previousSibling.setAttribute('data-rids', psThrough(o, k)); }
        else svg.appendChild(sv('circle', { cx: cx(k), cy: y(k), r: 4, 'class': 'famnode', fill: col, 'data-rids': psThrough(o, k) }));
        if (!P.parent) svg.appendChild(sv('text', { x: cx(k) - 8, y: y(k) + 4, 'text-anchor': 'end', 'class': 'famlam', style: 'fill:' + darken(col, 0.85), text: letterText(x) }));
        if (P.route >= 0) svg.appendChild(sv('text', { x: cx(k) + 8, y: y(k) + 4, 'class': 'famedge', text: '→ ' + tName(P.lam) })); });
      wrap.appendChild(svg);
    });
    return wrap;
  }
  // the grove shuffle: at each vertex a noncrossing bipartite forest from arriving prefixes to outgoing edges
  function psGrove(Dm, o) {
    var s = Dm.s, m = C.meta(s), wrap = el('div', { 'class': 'famgrove psgrove' });
    for (var v = 0; v <= s.n; v++) {
      var left = []; s.inOrd[v].forEach(function (it) { (o.entries[it] || []).forEach(function (en) { left.push(en.key); }); });
      var right = s.outOrd[v], rows = Math.max(left.length, right.length), H = 22 + rows * 24, W = 190;
      var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'famsvg', role: 'img', 'aria-label': 'the forest at vertex ' + v });
      var ly = function (i, N) { return H - 14 - (i + (rows - N) / 2) * 24; };
      left.forEach(function (k, i) { right.forEach(function (e, j) { var ck = k + ',' + e; if (!o.pre[ck]) return;
        var col = PS_X[k.split(',')[0]], y1 = ly(i, left.length), y2 = ly(j, right.length);
        svg.appendChild(sv('line', { x1: 104, y1: y1, x2: 160, y2: y2, 'class': 'famline', stroke: col, 'data-rids': psThrough(o, ck) }));
        if (o.pre[ck].isSplit) sigBox(svg, 132, (y1 + y2) / 2, o.sigma[o.pre[ck].lam], col); }); });
      left.forEach(function (k, i) { var P = o.pre[k], col = PS_X[k.split(',')[0]];
        svg.appendChild(sv('circle', { cx: 104, cy: ly(i, left.length), r: 3.5, 'class': 'famnode', fill: col, 'data-rids': psThrough(o, k) }));
        svg.appendChild(sv('text', { x: 98, y: ly(i, left.length) + 4, 'text-anchor': 'end', 'class': 'famedge', text: P.items.map(function (it) { return lab(it, m); }).join('') })); });
      right.forEach(function (e, j) { svg.appendChild(sv('circle', { cx: 160, cy: ly(j, right.length), r: 3.5, 'class': 'famnode', fill: '#3d4650' }));
        svg.appendChild(sv('text', { x: 166, y: ly(j, right.length) + 4, 'class': 'famedge', text: lab(e, m) })); });
      wrap.appendChild(el('div', { 'class': 'famgv' }, [el('div', { 'class': 'hint', text: 'γ' + sub(v) + ' at vertex ' + v }), svg]));
    }
    return wrap;
  }
  function ptStr(k) { return '(' + k.split('').join(', ') + ')'; }

  function renderPSOverview(root) {
    var D = psData(), P = psState();
    psRedrawers = [];
    var sP = D.planar.s, rP = D.planar.r;
    var lattice = []; D.planar.pt.forEach(function (p) { if (!lattice.some(function (q) { return key3(q) === key3(p); })) lattice.push(p); });
    lattice.sort(function (p, q) { return key3(p) < key3(q) ? -1 : 1; });

    // ---- card A
    var gA = drawGraph(sP, null, { xpalette: PS_X }); gA.removeAttribute('height'); gA.setAttribute('width', '100%'); gA.style.maxWidth = '640px';
    var polyA = el('div', { 'class': 'cubebox' }), fvals = el('div', { 'class': 'fvals mono' });
    // drift strictly inside: each coordinate stays between 10% and 90% of what the earlier ones leave room for
    var anim = animControl('ps', P, function (t) {
      var a = 0.5 + 0.4 * Math.sin(0.359375 * t), b = (2 - a) * (0.5 + 0.4 * Math.sin(0.484375 * t + 1.1)), c = (3 - a - b) * (0.5 + 0.4 * Math.sin(0.265625 * t + 2.3));
      return [a, b, c];
    }, function () { redrawA(); }, function () { return state.stage === 'overview' && state.ovPage === 'ps'; });
    var chips = el('div', { 'class': 'routechips rmchips', role: 'group', 'aria-label': 'The 14 route matchings' });
    var sliders = [0, 1, 2].map(function (k) {
      return el('input', { type: 'range', min: '0', max: String((k + 1) * 100), step: '1', id: 'ps-f' + (k + 1), 'aria-label': 'Flow on t' + (k + 1),
        oninput: function (ev) { anim.pause(); P.f[k] = +ev.target.value / 100; psClamp(P.f); redrawA(); } });
    });
    function isInt() { return P.f.every(function (z) { return Math.abs(z - Math.round(z)) < 1e-9; }); }
    function redrawA() {
      var exact = isInt(), k = exact ? P.f.map(Math.round).join('') : null;
      polyA.textContent = ''; polyA.appendChild(drawPoly({ size: 340, pad: 20, scale: 0.26, point: P.f, shadow: true, sphere: true, points: lattice, hot: k ? [k] : [], label: 'The Pitman–Stanley polytope F(1,1,1,−3)' }));
      // an integer flow is a route matching: draw its three routes; otherwise the mixed streams
      if (exact) psRouteLanes(gA, rP, psRoutesOf(D.planar, k).map(function (rid) { return { rid: rid, color: PS_X[rP.routes[rid].x] }; }));
      else psFlowOverlay(gA, P.f, exact, D.planar);
      var c1 = 1 - P.f[0], c2 = c1 + 1 - P.f[1], c3 = c2 + 1 - P.f[2];
      fvals.textContent = 'φ(t) = (' + P.f.map(function (x) { return x.toFixed(2); }).join(', ') + ')  ·  φ(s) = (' + [c1, c2, c3].map(function (x) { return x.toFixed(2); }).join(', ') + ')' + (exact ? '  ·  a route matching' + (PS_VERTS.indexOf(k) >= 0 ? ', and a vertex' : '') : '');
      chips.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-k') === k); });
      sliders.forEach(function (inp, j) { var mx = j === 0 ? 1 : j === 1 ? 2 - P.f[0] : 3 - P.f[0] - P.f[1]; inp.max = String(Math.round(mx * 100)); inp.value = String(Math.round(P.f[j] * 100)); });
    }
    lattice.forEach(function (p) {
      var k = key3(p), vert = PS_VERTS.indexOf(k) >= 0;
      chips.appendChild(el('button', { type: 'button', 'class': 'rchip' + (vert ? ' vert' : ''), 'data-k': k, title: vert ? 'a vertex of the polytope' : 'an integer flow inside a face',
        onclick: function () { anim.pause(); P.f = p.slice(); redrawA(); } }, [rmGlyph(D.planar, k), el('span', { 'class': 'mono', text: '(' + p.join(', ') + ')' })]));
    });
    psRedrawers.push(redrawA);
    root.appendChild(section('The Pitman–Stanley graph PS₃', null, [
      el('p', { 'class': 'intro' }, ['PS₃ has the path 0 → 1 → 2 → 3 and an arc tᵢ from each of 0, 1, 2 to 3. One unit of flow enters at each of 0, 1 and 2 (x₁ blue, x₂ red, x₃ yellow) and all three leave at 3. The flows φ(t₁), φ(t₂), φ(t₃) on the arcs determine the rest, and they fill the ', el('b', { text: 'Pitman–Stanley polytope' }), '.']),
      el('div', { 'class': 'ovrow' }, [
        el('div', { 'class': 'ovcol grow' }, [el('div', { 'class': 'graphwrap psA' }, [gA]), el('div', { 'class': 'sliders three' }, sliders.map(function (inp, k) { return el('label', { 'class': 'sl' }, [el('span', { 'class': 'mono', text: 'φ(t' + sub(k + 1) + ')' }), inp]); })), fvals,
          el('p', { 'class': 'intro' }, ['Its 14 integer flows are ', el('b', { text: 'route matchings' }), ': one route per inflow, no two crossing (planar framing). Click one to move the flow there.']), chips]),
        el('div', { 'class': 'ovcol' }, [el('div', { 'class': 'animbox' }, [polyA, anim.button]), el('p', { 'class': 'hint', text: 'Drag the polytope to turn it. Colours mix like paint where the flows meet.' })])])
    ], 'ps-graph'));
    redrawA();
    anim.run();

    // ---- card: faces. Pick route matchings; their convex hull is drawn, and the status line says clique or names the conflict
    if (!P.fc) P.fc = { mode: 'planar', pick: [], level: 'easy' };
    var FC = P.fc, fcGraph = el('div', { 'class': 'graphwrap' }), fcPoly = el('div', { 'class': 'cubebox' }), fcStack = el('div', { 'class': 'rmstack', id: 'ps-fc-stack' });
    var fcStatus = el('span', { 'class': 'twstatus', id: 'ps-fc-status' }), fcWhy = el('p', { 'class': 'fcwhy', id: 'ps-fc-why' });
    var fcChips = el('div', { 'class': 'routechips rmchips', role: 'group', 'aria-label': 'Pick route matchings' });
    var fcSeg = el('div', { 'class': 'seg', role: 'group', 'aria-label': 'Framing' });
    var fcEx = el('div', { 'class': 'row wrap fcex' }), fcLevel = el('div', { 'class': 'seg', role: 'group', 'aria-label': 'Difficulty' });
    function fcExamples(mode) {
      var Dm = D[mode], keys = lattice.map(key3), out = {}, o = Dm.r.objs[Math.floor(Dm.r.objs.length / 2)];
      out.clique = o.rmIds.map(function (i) { return key3(Dm.pt[i]); });
      for (var a = 0; a < keys.length; a++) for (var b = a + 1; b < keys.length; b++) {
        var c = psConflict(Dm, keys[a], keys[b]);
        if (c && !out[c.type]) out[c.type] = [keys[a], keys[b]];
      }
      return out;
    }
    function fcFirstConflict(Dm) {
      for (var a = 0; a < FC.pick.length; a++) for (var b = a + 1; b < FC.pick.length; b++) { var c = psConflict(Dm, FC.pick[a], FC.pick[b]); if (c) return c; }
      return null;
    }
    function xs(i) { return 'x' + sub(i + 1); }
    function redrawFc() {
      var Dm = D[FC.mode], r = Dm.r, easy = FC.level !== 'hard';
      if (easy && fcFirstConflict(Dm)) FC.pick = []; // Easy mode never holds a conflict (e.g. after switching the framing)
      var conf = fcFirstConflict(Dm), n = FC.pick.length;
      fcLevel.textContent = '';
      [['easy', 'Easy'], ['hard', 'Hard']].forEach(function (m) { var b = btn(m[1], function () { FC.level = m[0]; redrawFc(); }, (FC.level || 'easy') === m[0]); b.id = 'ps-fc-' + m[0]; fcLevel.appendChild(b); });
      fcSeg.textContent = '';
      [['planar', 'Planar framing'], ['length', 'Length framing']].forEach(function (m) {
        fcSeg.appendChild(btn(m[1], function () { FC.mode = m[0]; redrawFc(); }, FC.mode === m[0]));
      });
      fcSeg.querySelectorAll('button').forEach(function (b, i) { b.id = 'ps-fc-' + (i ? 'length' : 'planar'); });
      // the framed graph, with the routes that matter drawn on it
      fcGraph.textContent = '';
      var g = drawGraph(Dm.s, null, { xpalette: PS_X }); g.removeAttribute('height'); g.setAttribute('width', '100%'); fcGraph.appendChild(g);
      var lanes = [], ring = null;
      if (conf && conf.type === 'route') { lanes = [{ rid: conf.ra, color: PS_X[r.routes[conf.ra].x] }, { rid: conf.rb, color: PS_X[r.routes[conf.rb].x], dash: true }]; ring = conf.ws; }
      else if (conf) { var A = psRoutesOf(Dm, conf.a), B = psRoutesOf(Dm, conf.b); [conf.i, conf.j].forEach(function (i) { lanes.push({ rid: A[i], color: PS_X[r.routes[A[i]].x] }); lanes.push({ rid: B[i], color: PS_X[r.routes[B[i]].x], dash: true }); }); }
      else if (n) lanes = psRoutesOf(Dm, FC.pick[n - 1]).map(function (rid) { return { rid: rid, color: PS_X[r.routes[rid].x] }; });
      if (lanes.length) psRouteLanes(g, r, lanes, ring);
      // status and the reason
      fcStatus.className = 'twstatus' + (conf ? ' bad' : n === 4 ? ' done' : '');
      fcStatus.textContent = conf ? (conf.type === 'route' ? 'Route conflict' : 'Inflow conflict') : n === 4 ? 'You found a clique!' : (4 - n) + ' to go.';
      fcWhy.textContent = '';
      if (conf && conf.type === 'route') fcWhy.append('The ', el('b', { text: xs(conf.i) }), '-route of ', el('b', { 'class': 'mono', text: ptStr(conf.a) }), ' (solid) and the ', el('b', { text: xs(conf.j) }), '-route of ', el('b', { 'class': 'mono', text: ptStr(conf.b) }), ' (dashed) ' + (conf.ws.length > 1 ? 'share the path from vertex ' + conf.ws[0] + ' to vertex ' + conf.ws[conf.ws.length - 1] + ' and cross there.' : 'cross at vertex ' + conf.w + '.'));
      else if (conf) fcWhy.append('At ', el('b', { text: xs(conf.i) }), ' the route of ', el('b', { 'class': 'mono', text: ptStr(conf.a) }), ' (solid) is lower than the route of ', el('b', { 'class': 'mono', text: ptStr(conf.b) }), ' (dashed), but at ', el('b', { text: xs(conf.j) }), ' it is higher. No two routes cross, yet the two inflows disagree on the order.');
      else if (n === 4) fcWhy.append('Every two of these route matchings are coherent, so their convex hull is a simplex of the ' + FC.mode + ' triangulation.');
      else if (n) fcWhy.append(easy ? 'Greyed-out route matchings are not coherent with your picks. The graph shows the routes of your last pick.' : 'So far every two picks are coherent. The graph shows the routes of your last pick.');
      else fcWhy.append(easy ? 'Click a route matching below. Those not coherent with your picks are greyed out.' : 'Hard mode: nothing is greyed out. Click the route matchings below, or try an example.');
      // chips
      fcChips.querySelectorAll('button').forEach(function (b) {
        var k = b.getAttribute('data-k'), on = FC.pick.indexOf(k) >= 0, bad = conf && (k === conf.a || k === conf.b);
        b.classList.toggle('on', on); b.classList.toggle('bad', !!bad);
        var blocked = easy && !on && FC.pick.some(function (q) { return psConflict(Dm, q, k); });
        b.classList.toggle('blocked', blocked); b.disabled = blocked;
        b.replaceChild(rmGlyph(Dm, k), b.firstChild); // the same integer flow splits into routes differently in each framing
      });
      // the picks, and their hull in the polytope
      fcStack.textContent = '';
      FC.pick.forEach(function (k) { fcStack.appendChild(el('div', { 'class': 'rmpick' + (conf && (k === conf.a || k === conf.b) ? ' bad' : '') }, [rmGlyph(Dm, k, { scale: 1.2 }), el('span', { 'class': 'mono', text: ptStr(k) })])); });
      var pts = FC.pick.map(function (k) { return [+k[0], +k[1], +k[2]]; }), col = conf ? '#d1495b' : '#3b1c32', segs = [], faces = [], tets = [];
      for (var a = 0; a < pts.length; a++) for (var b = a + 1; b < pts.length; b++) segs.push({ a: pts[a], b: pts[b], color: col });
      if (n === 3) faces.push({ verts: pts, color: col });
      if (n === 4) tets.push({ id: 'pick', cell: 'pick', color: col, verts: pts });
      fcPoly.textContent = '';
      fcPoly.appendChild(drawPoly({ size: 320, noExplode: true, view: 'simplices', tets: tets, segs: n === 4 ? [] : segs, faces: faces, points: lattice, hot: FC.pick.slice(), label: 'The picked route matchings in the polytope (drag to turn it)' }));
      // examples for this framing
      fcEx.textContent = ''; var ex = fcExamples(FC.mode);
      fcEx.appendChild(el('span', { 'class': 'optlab', text: 'Examples' }));
      [['clique', 'A clique'], ['route', 'A route conflict'], ['inflow', 'An inflow conflict']].filter(function (E) { return !easy || E[0] === 'clique'; }).forEach(function (E) {
        var b2 = el('button', { type: 'button', 'class': 'ghost', id: 'ps-fc-ex-' + E[0], onclick: function () { FC.pick = ex[E[0]].slice(); redrawFc(); } }, [E[1]]);
        if (!ex[E[0]]) b2.disabled = true;
        fcEx.appendChild(b2);
      });
      fcEx.appendChild(el('button', { type: 'button', 'class': 'ghost', id: 'ps-fc-clear', onclick: function () { FC.pick = []; redrawFc(); } }, ['Clear']));
    }
    lattice.forEach(function (p) {
      var k = key3(p);
      fcChips.appendChild(el('button', { type: 'button', 'class': 'rchip', 'data-k': k, onclick: function () {
        var i = FC.pick.indexOf(k);
        if (i >= 0) FC.pick.splice(i, 1); else { FC.pick.push(k); if (FC.pick.length > 4) FC.pick.shift(); }
        redrawFc();
      } }, [rmGlyph(D.planar, k), el('span', { 'class': 'mono', text: ptStr(k) })]));
    });
    psRedrawers.push(redrawFc);
    root.appendChild(section('Coherent route matchings define faces of the flow polytope.', null, [
      el('p', { 'class': 'intro' }, ['A full-dimensional simplex has n+1 = 4 vertices, and now every vertex is a route matching. A collection of route matchings is a ', el('b', { text: 'clique' }), ' when every two of them are coherent. In Easy mode, the route matchings that are not coherent with your picks are greyed out. The next pane explains what can go wrong; then come back and try Hard mode.']),
      el('div', { 'class': 'twgrid' }, [
        el('div', { 'class': 'ovcol' }, [el('div', { 'class': 'row wrap' }, [fcSeg, fcLevel]), fcGraph,
          el('div', { 'class': 'twhead' }, [el('p', { 'class': 'hint twhint' }, [el('span', { 'class': 'trytag', text: 'Try it' }), 'Build a clique of four route matchings.']), fcStatus]),
          fcWhy, fcChips, fcEx]),
        el('div', { 'class': 'ovcol tight' }, [fcPoly, fcStack])
      ])
    ], 'ps-faces'));
    redrawFc();

    // ---- Coherence: the definition, with one example of each case, then back to the clique game on Hard mode
    if (!P.coh) P.coh = { mode: 'planar' };
    var COH = P.coh, cohSeg = el('div', { 'class': 'seg', role: 'group', 'aria-label': 'Framing' }), cohRow = el('div', { 'class': 'cohrow' });
    function cohExamples(Dm) {
      var keys = lattice.map(key3), out = {}, best = -1;
      for (var a = 0; a < keys.length; a++) for (var b = a + 1; b < keys.length; b++) {
        var c = psConflict(Dm, keys[a], keys[b]);
        if (c) { if (!out[c.type]) out[c.type] = [keys[a], keys[b]]; continue; }
        var A = psRoutesOf(Dm, keys[a]), B = psRoutesOf(Dm, keys[b]), diff = A.filter(function (rid, i) { return rid !== B[i]; }).length;
        if (diff > best) { best = diff; out.ok = [keys[a], keys[b]]; }
      }
      return out;
    }
    function redrawCoh() {
      var Dm = D[COH.mode], r = Dm.r, ex = cohExamples(Dm);
      cohSeg.textContent = '';
      [['planar', 'Planar framing'], ['length', 'Length framing']].forEach(function (m) { var b = btn(m[1], function () { COH.mode = m[0]; redrawCoh(); }, COH.mode === m[0]); b.id = 'ps-coh-' + m[0]; cohSeg.appendChild(b); });
      cohRow.textContent = '';
      [['ok', 'Coherent'], ['route', 'Route conflict'], ['inflow', 'Inflow conflict']].forEach(function (E) {
        var pr = ex[E[0]]; if (!pr) return;
        var a = pr[0], b = pr[1], c = psConflict(Dm, a, b), A = psRoutesOf(Dm, a), B = psRoutesOf(Dm, b), lanes = [], ring = null;
        var g = drawGraph(Dm.s, null, { xpalette: PS_X }); g.removeAttribute('height'); g.setAttribute('width', '100%');
        if (!c) [0, 1, 2].forEach(function (i) { lanes.push({ rid: A[i], color: PS_X['x' + (i + 1)] }); lanes.push({ rid: B[i], color: PS_X['x' + (i + 1)], dash: true }); });
        else if (c.type === 'route') { lanes = [{ rid: c.ra, color: PS_X[r.routes[c.ra].x] }, { rid: c.rb, color: PS_X[r.routes[c.rb].x], dash: true }]; ring = c.ws; }
        else [c.i, c.j].forEach(function (i) { lanes.push({ rid: A[i], color: PS_X['x' + (i + 1)] }); lanes.push({ rid: B[i], color: PS_X['x' + (i + 1)], dash: true }); });
        psRouteLanes(g, r, lanes, ring);
        var why = !c ? ['No route of ', el('b', { 'class': 'mono', text: ptStr(a) }), ' (solid) crosses a route of ', el('b', { 'class': 'mono', text: ptStr(b) }), ' (dashed), and at every inflow the solid route is weakly lower. They are coherent.']
          : c.type === 'route' ? ['The x' + sub(c.i + 1) + '-route of ', el('b', { 'class': 'mono', text: ptStr(a) }), ' (solid) and the x' + sub(c.j + 1) + '-route of ', el('b', { 'class': 'mono', text: ptStr(b) }), ' (dashed) ' + (c.ws.length > 1 ? 'share the path from vertex ' + c.ws[0] + ' to vertex ' + c.ws[c.ws.length - 1] + ' and cross there.' : 'cross at vertex ' + c.w + '.')]
          : ['No routes cross. But at x' + sub(c.i + 1) + ' the route of ', el('b', { 'class': 'mono', text: ptStr(a) }), ' (solid) is lower, while at x' + sub(c.j + 1) + ' the route of ', el('b', { 'class': 'mono', text: ptStr(b) }), ' (dashed) is lower.'];
        cohRow.appendChild(el('div', { 'class': 'cohcard', id: 'ps-coh-ex-' + E[0] }, [el('h4', { 'class': c ? 'bad' : 'ok', text: E[1] }), el('div', { 'class': 'graphwrap' }, [g]),
          el('div', { 'class': 'psclique' }, [a, b].map(function (k, i) { return el('div', { 'class': 'rmpick' }, [el('span', { 'class': 'hint', text: i ? 'dashed' : 'solid' }), rmGlyph(Dm, k, { scale: 1.1 }), el('span', { 'class': 'mono', text: ptStr(k) })]); })),
          el('p', {}, why)]));
      });
    }
    psRedrawers.push(redrawCoh);
    root.appendChild(section('When are two route matchings coherent?', null, [
      el('p', { 'class': 'intro' }, ['Two route matchings P and Q are ', el('b', { text: 'route coherent' }), ' when all of their routes together are coherent: no route of P crosses a route of Q. Otherwise they have a ', el('b', { text: 'route conflict' }), '. They have an ', el('b', { text: 'inflow conflict' }), ' between inflows x and x′ when P’s route from x is lower than Q’s, but Q’s route from x′ is lower than P’s. They are ', el('b', { text: 'coherent' }), ' when they have neither.']),
      el('div', { 'class': 'row wrap' }, [cohSeg]), cohRow,
      el('div', { 'class': 'row wrap cohgo' }, [el('button', { type: 'button', 'class': 'primary', id: 'ps-coh-hard', onclick: function () {
        FC.level = 'hard'; FC.pick = []; redrawFc();
        var lk = document.querySelector('#storynav .storylink[data-pane="ps-faces"]'); if (lk) lk.click();
      } }, ['← Play the clique game on Hard mode']), el('span', { 'class': 'hint', text: 'In Hard mode nothing is greyed out: you have to spot the conflicts yourself.' })])
    ], 'ps-coh'));
    redrawCoh();

    // ---- Triangulation: two framings side by side; cells (permutation flows) or simplices (cliques)
    var viewSeg = el('div', { 'class': 'seg', role: 'group', 'aria-label': 'What to show' }, [
      btn('Simplices', function () { P.view = 'simplices'; P.sel = { planar: null, length: null }; renderOverview(); }, P.view === 'simplices'),
      btn('Cells', function () { P.view = 'cells'; P.sel = { planar: null, length: null }; renderOverview(); }, P.view === 'cells')]);
    viewSeg.firstChild.id = 'ps-view-simplices'; viewSeg.lastChild.id = 'ps-view-cells';
    var explode = el('input', { type: 'range', min: '0', max: '100', value: String(Math.round(P.explode * 100)), id: 'ps-explode', 'aria-label': 'Pull apart', oninput: function (ev) { P.explode = +ev.target.value / 100; psRedraw(); } });
    function column(mode) {
      var Dm = D[mode], s = Dm.s, r = Dm.r, col = el('div', { 'class': 'ovcol tri fr-' + mode });
      var graphBox = el('div', { 'class': 'graphwrap small' }), polyBox = el('div', { 'class': 'cubebox' }), info = el('div', { 'class': 'ovinfo psinfo', id: 'ps-info-' + mode });
      function pick(kind, id) { P.sel[mode] = P.sel[mode] && P.sel[mode].kind === kind && P.sel[mode].id === id ? null : { kind: kind, id: id }; redraw(); }
      function redraw() {
        var sel = P.sel[mode], cells = P.view === 'cells';
        var selCell = sel && sel.kind === 'cell' ? sel.id : null, selTet = sel && sel.kind === 'tet' ? sel.id : null;
        var o = selTet != null ? r.objs[selTet] : selCell != null ? r.objs[r.classes[selCell].rep] : null;
        graphBox.textContent = '';
        var g = drawGraph(s, cells ? o : null, { xpalette: PS_X }); g.removeAttribute('height'); g.setAttribute('width', '100%'); g.style.height = cells && o ? '170px' : '120px'; graphBox.appendChild(g);
        var std = o && !cells ? psStd(Dm, o) : [], hot = std.map(function (rm) { return psKeyOf(Dm, rm); });
        polyBox.textContent = '';
        polyBox.appendChild(drawPoly({ size: 300, scale: 0.2, tets: Dm.tets, dual: P.dual ? Dm.dual : null, view: P.view, selTet: selTet, selCell: selCell, onPick: pick, hot: hot, points: hot.map(function (k) { return [+k[0], +k[1], +k[2]]; }), label: (mode === 'planar' ? 'Planar' : 'Length') + ' framing: ' + (cells ? '5 cells' : '16 simplices') }));
        info.textContent = '';
        if (o && cells) {
          var c = r.classes[selCell];
          info.appendChild(el('div', {}, [el('span', { 'class': 'swatch', style: 'background:' + Dm.ccolor[selCell] }), 'This cell is one permutation flow (its words are on the graph). It is cut into ' + c.members.length + (c.members.length === 1 ? ' simplex' : ' simplices') + ', one for each shuffle of its splits.']));
        } else if (o) {
          info.appendChild(el('div', { 'class': 'psclique' }, std.map(function (rm) { var k = psKeyOf(Dm, rm); return el('div', { 'class': 'rmpick' }, [rmGlyph(Dm, k, { scale: 1.1 }), el('span', { 'class': 'mono', text: ptStr(k) })]); })));
          info.appendChild(el('div', { 'class': 'hint' }, [el('span', { 'class': 'swatch', style: 'background:' + Dm.ccolor[o.cls] }), 'Its clique: four route matchings, every two coherent, in standard form.']));
        } else info.appendChild(el('span', { 'class': 'hint', text: cells ? 'Click a cell to see its permutation flow.' : 'Click a simplex to see its clique of route matchings.' }));
      }
      psRedrawers.push(redraw); redraw();
      col.appendChild(el('h3', { text: mode === 'planar' ? 'Planar framing' : 'Length framing' }));
      col.appendChild(graphBox); col.appendChild(polyBox); col.appendChild(info);
      col.appendChild(el('button', { type: 'button', 'class': 'ghost gobtn', id: 'ps-go-' + mode, onclick: function () { openPS3(mode); } }, ['Explore this ' + mode + ' example →']));
      return col;
    }
    root.appendChild(section('A framing determines a triangulation.', null, [
      el('p', { 'class': 'intro', text: 'Fix a framing. The cliques of route matchings give a unimodular triangulation of the flow polytope, extending the triangulation of Danilov, Karzanov and Koshevoy to many inflows. Here each framing gives 16 simplices, the normalized volume of the Pitman–Stanley polytope. Simplices with the same permutation flow form a cell: the planar and length framings each have 5 cells, cut into 16 simplices in different ways.' }),
      el('div', { 'class': 'row wrap presets' }, [viewSeg, el('label', { 'class': 'sl wide' }, [el('span', { text: 'Pull apart' }), explode]),
        el('label', { 'class': 'chk' }, [el('input', { type: 'checkbox', id: 'ps-dual', checked: P.dual ? '' : null, onchange: function (ev) { P.dual = ev.target.checked; psRedraw(); } }), ' Show the dual graph'])]),
      el('div', { 'class': 'ovrow two' }, [column('planar'), column('length')])
    ], 'ps-tri'));

    // ---- Weak Order: the 16 simplices of one framing, ordered by their flips
    if (!P.wk) P.wk = { mode: 'planar', kind: 'clique', edge: null };
    var WK = P.wk;
    function weakCard() {
      var box = el('div', { 'class': 'hsgrid' }), leftc = el('div', { 'class': 'hsleft' }), top = el('div', { 'class': 'row wrap hsctl' }), stage = el('div', { 'class': 'pshs' }), bottom = el('div', { 'class': 'row wrap hsctl' }), side = el('div', { 'class': 'hsside', id: 'ps-wk-info' });
      function redraw() {
        var Dm = D[WK.mode], r = Dm.r, kind = WK.kind, sel = WK.edge;
        top.textContent = ''; stage.textContent = ''; bottom.textContent = ''; side.textContent = '';
        top.appendChild(el('div', { 'class': 'seg' }, ['planar', 'length'].map(function (md) { var b = btn(md === 'planar' ? 'Planar framing' : 'Length framing', function () { WK.mode = md; WK.edge = null; redraw(); }, md === WK.mode); b.id = 'ps-wk-' + md; return b; })));
        bottom.appendChild(el('span', { 'class': 'hsl', text: 'Show in each node:' }));
        bottom.appendChild(el('div', { 'class': 'seg' }, [['clique', 'Clique'], ['multi', 'Multiclique'], ['pfs', 'Permutation flow shuffle']].map(function (t) {
          var b = btn(t[1], function () { WK.kind = t[0]; redraw(); }, kind === t[0]); b.id = 'ps-wk-obj-' + t[0]; return b; })));
        var probe = psNodeSvg(Dm, r.objs[0], kind, kind === 'pfs' ? 1.25 : 0.62), nw = probe.w + 12, nh = probe.h + 12;
        var L = paperLayout(r.objs, PS3_PAPER_LAYOUT[WK.mode], Math.max(nw / 1.2, 70), Math.max(nh / 0.46, 60), nw / 2 + 8);
        var W = L.W, H = L.H + nh;
        var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'pshsvg', role: 'img', 'aria-label': 'Weak order on the simplices of the ' + WK.mode + ' framing' });
        function at(id) { var p = L.pos[id]; return [p[0], p[1] + nh / 2 - 12]; }
        r.objs.forEach(function (o) { o.up.forEach(function (c) {
          var a = at(o.id), b2 = at(c.hi), on = sel && sel[0] === o.id && sel[1] === c.hi;
          svg.appendChild(sv('line', { x1: a[0], y1: a[1], x2: b2[0], y2: b2[1], 'class': 'hsedge psedge' + (c.type === 'shuffle' ? ' shuf' : '') + (on ? ' on' : '') }));
          var hit = sv('line', { x1: a[0], y1: a[1], x2: b2[0], y2: b2[1], 'class': 'hshit', tabindex: '0', role: 'button', 'data-lo': String(o.id), 'data-hi': String(c.hi), 'aria-label': 'compare two neighbouring simplices' });
          hit.addEventListener('click', function () { WK.edge = on ? null : [o.id, c.hi]; redraw(); });
          svg.appendChild(hit);
        }); });
        r.objs.forEach(function (o) {
          var p = at(o.id), hot = sel && (sel[0] === o.id || sel[1] === o.id), n = psNodeSvg(Dm, o, kind, kind === 'pfs' ? 1.25 : 0.62);
          var g = sv('g', { 'class': 'psnodeg' + (hot ? ' on' : ''), transform: 'translate(' + (p[0] - nw / 2) + ',' + (p[1] - nh / 2) + ')' });
          g.appendChild(sv('rect', { x: 0, y: 0, width: nw, height: nh, rx: 6, 'class': 'nback' }));
          g.appendChild(sv('rect', { x: 0, y: 0, width: nw, height: nh, rx: 6, fill: Dm.ccolor[o.cls], 'class': 'ntint' }));
          n.svg.setAttribute('x', 6); n.svg.setAttribute('y', 6); g.appendChild(n.svg);
          svg.appendChild(g);
        });
        stage.appendChild(svg);
        if (sel) {
          var lo = r.objs[sel[0]], hi = r.objs[sel[1]];
          side.appendChild(el('h4', { text: 'One simplex sits above the other' }));
          function big(o, lbl) { var n2 = psNodeSvg(Dm, o, kind, kind === 'pfs' ? 1.6 : kind === 'multi' ? 1.05 : 0.95); return el('div', { 'class': 'pspair' }, [el('div', { 'class': 'hsl2', text: lbl }), el('div', { 'class': 'pspairbox', style: '--sc:' + Dm.ccolor[o.cls] }, [n2.svg])]); }
          side.appendChild(big(hi, 'Upper')); side.appendChild(big(lo, 'Lower'));
          psFlipReason(Dm, sel[0], sel[1]).forEach(function (p2) { p2.classList.add('hsreason'); side.appendChild(p2); });
        } else {
          side.appendChild(el('div', { 'class': 'hsprompt' }, [el('div', { 'class': 'hsbig', text: '←' }), el('p', { text: 'Click an edge of the diagram to compare the two simplices it joins, and to see why one sits above the other. Solid edges are flow flips, between cells; dashed edges are shuffle flips, inside a cell.' })]));
        }
      }
      psRedrawers.push(redraw);
      leftc.appendChild(stage); leftc.appendChild(bottom);
      box.appendChild(leftc); box.appendChild(el('div', { 'class': 'hsright' }, [top, side]));
      redraw();
      return box;
    }
    root.appendChild(section('Adjacent simplices come with a direction.', null, [
      el('p', { 'class': 'intro', text: 'Two adjacent simplices exchange one route matching for another, and the two are not coherent. As before, this orients every edge of the dual graph from the lower simplex to the higher one, giving the weak order on the 16 simplices. Nodes are coloured by their cell: a flip between cells changes the permutation flow, and a flip inside a cell changes only the shuffle.' }),
      weakCard()
    ], 'ps-weak'));

    // ---- Combinatorics: one simplex as a clique, multiclique, vineyard shuffle, grove shuffle and permutation flow shuffle
    if (!P.cb) P.cb = { mode: 'planar', sel: {} };
    var CB = P.cb;
    function combCard() {
      var box = el('div', { 'class': 'famwrap pscomb' }), left = el('div', { 'class': 'ovcol famleft' }), chain = el('div', { 'class': 'famchain' });
      function redraw() {
        var Dm = D[CB.mode], r = Dm.r;
        if (CB.sel[CB.mode] == null) CB.sel[CB.mode] = r.objs.filter(function (q) { return r.classes[q.cls].members.length > 1; })[0].id;
        var o = r.objs[CB.sel[CB.mode]];
        left.textContent = ''; chain.textContent = '';
        left.appendChild(el('div', { 'class': 'row wrap' }, ['planar', 'length'].map(function (md) { var b = btn(md === 'planar' ? 'Planar framing' : 'Length framing', function () { CB.mode = md; redraw(); }, md === CB.mode); b.id = 'ps-cb-' + md; return b; })));
        var hot = psStd(Dm, o).map(function (rm) { return psKeyOf(Dm, rm); });
        left.appendChild(el('div', { 'class': 'cubebox' }, [drawPoly({ size: 230, scale: 0.17, noExplode: true, tets: Dm.tets, view: 'simplices', selTet: o.id, onPick: function (kind, id) { CB.sel[CB.mode] = id; redraw(); }, hot: hot, points: hot.map(function (k) { return [+k[0], +k[1], +k[2]]; }), label: 'pick a simplex' })]));
        left.appendChild(el('div', { 'class': 'pscbsel', role: 'group', 'aria-label': 'the 16 simplices' }, r.objs.map(function (q, i) {
          return el('button', { type: 'button', 'class': 'ghost famchip' + (q.id === o.id ? ' on' : ''), 'data-id': String(q.id), style: 'box-shadow: inset 5px 0 0 ' + Dm.ccolor[q.cls], onclick: function () { CB.sel[CB.mode] = q.id; redraw(); } }, [String(i + 1)]); })));
        left.appendChild(el('p', { 'class': 'hint', text: 'Pick a simplex. Point at a route anywhere to follow it through every object.' }));
        function stage(n, title, fig, text) { return el('div', { 'class': 'famstage', id: 'ps-cb-st' + n }, [el('div', { 'class': 'famtext' }, [el('div', { 'class': 'famnum', text: String(n) }), el('h4', { text: title }), el('p', { text: text })]), el('div', { 'class': 'famfig' }, [fig])]); }
        function step(text) { return el('div', { 'class': 'famstep' }, [el('span', { 'class': 'famarrow', text: '↓' }), el('span', { text: text })]); }
        var cl = el('div', { 'class': 'psclique' }, psStd(Dm, o).map(function (rm, i) { var k = psKeyOf(Dm, rm); return el('div', { 'class': 'rmpick' }, [el('span', { 'class': 'hint', text: 'P' + ['⁰', '¹', '²', '³'][i] }), rmGlyph(Dm, k, { scale: 1.3 }), el('span', { 'class': 'mono', text: ptStr(k) })]); }));
        chain.appendChild(stage(1, 'Clique of route matchings', cl, 'Four route matchings, every two coherent, in standard form P⁰ < P¹ < P² < P³.'));
        chain.appendChild(step('Group the routes by inflow.'));
        var M = psMulti(Dm, o), tb = el('table', { 'class': 'psmulti' }, [el('tr', {}, [el('th', {})].concat([0, 1, 2, 3].map(function (j) { return el('th', { text: 'M' + ['⁰', '¹', '²', '³'][j] }); })))].concat(
          [2, 1, 0].map(function (i) { return el('tr', {}, [el('th', { style: 'color:' + darken(PS_X['x' + (i + 1)], 0.85), text: 'x' + sub(i + 1) })].concat(M[i].map(function (rid) { return el('td', {}, [rmGlyph(Dm, null, { rids: [rid], scale: 1.1 })]); }))); })));
        chain.appendChild(stage(2, 'Multiclique', tb, 'The same routes as an array: row x lists the routes from x in increasing order, with repeats. Column i is the route matching Pⁱ, and consecutive columns differ in some row.'));
        chain.appendChild(step('Glue each row\'s routes along their shared beginnings.'));
        chain.appendChild(stage(3, 'Vineyard shuffle', psVineyard(Dm, o), 'One vine per inflow. Each split gets a value from 1 to 3 (in the box); along each vine the values increase from bottom to top. The values record the order in which the columns of the multiclique change.'));
        chain.appendChild(step('Cut the vines at each vertex.'));
        chain.appendChild(stage(4, 'Grove shuffle', psGrove(Dm, o), 'At each vertex, a noncrossing forest joining the arriving paths to the outgoing edges. The splits keep their shuffle values.'));
        chain.appendChild(step('Keep only the names on each edge.'));
        var pf = drawGraph(Dm.s, o, { xpalette: PS_X, shuffled: true }); pf.removeAttribute('height'); pf.setAttribute('width', '100%'); pf.classList.add('fampf');
        chain.appendChild(stage(5, 'Permutation flow shuffle', pf, 'Each edge lists the names of the routes along it, in order; the shuffle values sit on the splits. Forgetting the shuffle gives the permutation flow of the cell.'));
        if (CB.hl != null) highlight(CB.hl);
      }
      function highlight(rid) {
        CB.hl = rid;
        box.querySelectorAll('[data-rid], [data-rids]').forEach(function (e) { var on = rid == null || e.getAttribute('data-rid') === String(rid) || (e.getAttribute('data-rids') || '').indexOf(' ' + rid + ' ') >= 0; e.style.opacity = on ? '' : '0.15'; });
        var g = box.querySelector('svg.fampf'); if (!g) return;
        var old = g.querySelector('g.fov'); if (old) old.remove();
        if (rid == null) return;
        var r = D[CB.mode].r; psRouteLanes(g, r, [{ rid: rid, color: PS_X[r.routes[rid].x] }]);
      }
      box.addEventListener('mouseover', function (ev) { var t = ev.target.closest && ev.target.closest('[data-rid]'); if (t && +t.getAttribute('data-rid') !== CB.hl) highlight(+t.getAttribute('data-rid')); });
      box.addEventListener('mouseleave', function () { highlight(null); });
      psRedrawers.push(redraw); redraw();
      box.appendChild(left); box.appendChild(chain);
      return box;
    }
    root.appendChild(section('Better ways to record a simplex.', null, [
      el('p', { 'class': 'intro', text: 'With several inflows, a simplex is a clique of route matchings. Follow one simplex through the objects that record it more simply, ending with its permutation flow shuffle.' }),
      combCard()
    ], 'ps-comb'));
    root.appendChild(section('Build your own', null, [
      el('p', { 'class': 'intro', text: 'Every framed graph and netflow vector works the same way: permutation flows give a subdivision into cells, counted by the Kostant partition function, and permutation flow shuffles refine it to a triangulation, counted by the Lidskii formula. Orienting the flips gives the weak order on each.' }),
      el('div', { 'class': 'row wrap' }, [el('button', { type: 'button', 'class': 'primary', id: 'btn-start-ps', onclick: function () { go('graph'); } }, ['Start: choose a graph →'])])
    ], 'ps-build'));
    storyPager(root, 'ps', [['ps-graph', 'Polytope'], ['ps-faces', 'Faces'], ['ps-coh', 'Coherence'], ['ps-tri', 'Triangulation'], ['ps-weak', 'Weak Order'], ['ps-comb', 'Combinatorics'], ['ps-build', 'Build your own']], ['Next: Build your own graph →', function () { go('graph'); }]);
  }
  function layered(items, W, gapX, gapY, rankOf) {
    var rows = {}, maxR = 0, pos = {}, xOf = {}, byId = {}, memo = {};
    items.forEach(function (it) { byId[it.id] = it; });
    function lr(id) { if (memo[id] != null) return memo[id]; var d = byId[id].down || []; memo[id] = d.length ? 1 + Math.max.apply(null, d.map(function (c) { return lr(c.lo); })) : 0; return memo[id]; }
    rankOf = function (it) { return lr(it.id); }; // longest chain from the bottom, so every cover goes up
    items.forEach(function (it) { (rows[rankOf(it)] = rows[rankOf(it)] || []).push(it.id); maxR = Math.max(maxR, rankOf(it)); });
    // order each row by the mean position of its lower covers, to cut down crossings
    for (var k = 0; k <= maxR; k++) {
      var row = rows[k] || [];
      row.forEach(function (id, i) { var lo = (byId[id].down || []).map(function (c) { return xOf[c.lo]; }).filter(function (z) { return z != null; }); byId[id]._b = lo.length ? lo.reduce(function (p, q) { return p + q; }, 0) / lo.length : i; });
      row.sort(function (a, b) { return byId[a]._b - byId[b]._b; });
      row.forEach(function (id, i) { xOf[id] = i - (row.length - 1) / 2; });
    }
    var H = 44 + maxR * gapY;
    Object.keys(rows).forEach(function (k) { rows[k].forEach(function (id, i) { pos[id] = [W / 2 + (i - (rows[k].length - 1) / 2) * gapX, H - 22 - (+k) * gapY]; }); });
    return { H: H, pos: pos };
  }
  // Height of a cell = (longest chain below it) / (longest chain through it), so that in the pentagon (Tamari) the short
  // side sits halfway up and the long side is split in thirds. Left and right come from the paper's shuffle figure:
  // the mean x of the cell's simplices there.
  function cellLayout(r, Dm, W) {
    var byId = {}, dn = {}, upm = {}; r.classes.forEach(function (c) { byId[c.id] = c; });
    function below(id) { if (dn[id] != null) return dn[id]; var d = byId[id].down || []; return (dn[id] = d.length ? 1 + Math.max.apply(null, d.map(function (u) { return below(u.lo); })) : 0); }
    function above(id) { if (upm[id] != null) return upm[id]; var u = byId[id].up || []; return (upm[id] = u.length ? 1 + Math.max.apply(null, u.map(function (q) { return above(q.hi); })) : 0); }
    var map = PS3_PAPER_LAYOUT[Dm.mode], H = 250, pos = {}, xs = {};
    r.classes.forEach(function (c, i) {
      xs[c.id] = map ? c.members.reduce(function (p, m) { var q = map[r.objs[m].key]; return p + (q ? q[0] : 0); }, 0) / c.members.length : i;
    });
    var vals = Object.keys(xs).map(function (k) { return xs[k]; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    r.classes.forEach(function (c) {
      var b = below(c.id), t = above(c.id), f = b + t ? b / (b + t) : 0.5;
      var xf = hi > lo ? (xs[c.id] - lo) / (hi - lo) : 0.5;
      pos[c.id] = [60 + xf * (W - 120), H - 22 - f * (H - 44)];
    });
    return { H: H, pos: pos };
  }
  function cellHasse(r, Dm, sel, pick) {
    var W = 300, L = cellLayout(r, Dm, W);
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + L.H, width: W, height: L.H, 'class': 'minih', role: 'img', 'aria-label': 'Poset of the cells' });
    r.classes.forEach(function (c) { c.up.forEach(function (u) { var a = L.pos[c.id], b = L.pos[u.hi]; svg.appendChild(sv('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'class': 'hl' })); }); });
    r.classes.forEach(function (c) {
      var p = L.pos[c.id], o = r.objs[c.rep], txt = o.zeta.map(letterText).join(''), w = txt.length * 8.5 + 30;
      var g = sv('g', { 'class': 'hn' + (sel === c.id ? ' on' : ''), tabindex: '0', role: 'button', transform: 'translate(' + p[0] + ',' + p[1] + ')' });
      g.appendChild(sv('rect', { x: -w / 2, y: -12, width: w, height: 24, rx: 6, 'class': 'back' }));
      g.appendChild(sv('rect', { x: -w / 2, y: -12, width: w, height: 24, rx: 6, fill: Dm.ccolor[c.id] }));
      g.appendChild(sv('text', { x: 0, y: 5, 'text-anchor': 'middle', text: txt + ' (' + c.members.length + ')' }));
      g.appendChild(sv('title', { text: 'A cell made of ' + c.members.length + ' simplices' }));
      g.addEventListener('click', function () { pick('cell', c.id); });
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick('cell', c.id); } });
      svg.appendChild(g);
    });
    return svg;
  }
  // Node positions of the 16 permutation flow shuffles in the paper's figure (fig:s-ps-posets-permuflowshuffles,
  // pictures/s-ps-planar-poset-permuflowshuffles.tikz and s-ps-length-poset-inverted-permuflowshuffles.tikz), keyed by
  // object key (piKey#shuffle). Matched by the words on every edge and the shuffle values; every cover goes upward.
  var PS3_PAPER_LAYOUT = {"planar": {"x1|x2|x3|x1|x2 x1|x3 x2 x1|1|2|3|x3 x2 x1 3 2 1#1:3,2:2,3:1": [0, 0], "x1|x2|x3|x1|x2 x1|x3|1|2|3 x2 x1|x3 3 x2 x1 2 1#1:3,2:2,3:1": [-3.5, 4.5], "x1|x2|x3|x1|x2|x3|1|2 x1|3 x2|x3 3 x2 2 x1 1#1:3,2:2,3:1": [-1.4, 5.2], "x1|x2|x3|x1|x2 x1|x3|1|2|3 x2 x1|x3 3 x2 x1 2 1#1:3,2:1,3:2": [-2.8, 3.8], "x1|x2|x3|x1|x2|x3|1|2 x1|3 x2|x3 3 x2 2 x1 1#1:2,2:3,3:1": [-2.1, 4.5], "x1|x2|x3|x1|x2|x3|1|2 x1|3 x2|x3 3 x2 2 x1 1#1:3,2:1,3:2": [-0.7, 4.5], "x1|x2|x3|x1|x2|x3 x2|1|2 x1|3|x3 x2 3 2 x1 1#1:3,2:2,3:1": [0.7, 3.1], "x1|x2|x3|x1|x2|x3|1|2 x1|3 x2|x3 3 x2 2 x1 1#1:2,2:1,3:3": [0, 3.8], "x1|x2|x3|x1|x2 x1|x3 x2|1|2|3 x1|x3 x2 3 x1 2 1#1:3,2:2,3:1": [-1.4, 2.4], "x1|x2|x3|x1|x2 x1|x3 x2|1|2|3 x1|x3 x2 3 x1 2 1#1:3,2:1,3:2": [-0.7, 1.7], "x1|x2|x3|x1|x2 x1|x3|1|2|3 x2 x1|x3 3 x2 x1 2 1#1:2,2:1,3:3": [-2.1, 3.1], "x1|x2|x3|x1|x2|x3|1|2 x1|3 x2|x3 3 x2 2 x1 1#1:1,2:3,3:2": [-1.4, 3.8], "x1|x2|x3|x1|x2|x3 x2|1|2 x1|3|x3 x2 3 2 x1 1#1:2,2:3,3:1": [0, 2.4], "x1|x2|x3|x1|x2|x3|1|2 x1|3 x2|x3 3 x2 2 x1 1#1:1,2:2,3:3": [-0.7, 3.1], "x1|x2|x3|x1|x2 x1|x3 x2|1|2|3 x1|x3 x2 3 x1 2 1#1:2,2:1,3:3": [0, 1], "x1|x2|x3|x1|x2|x3 x2|1|2 x1|3|x3 x2 3 2 x1 1#1:1,2:3,3:2": [0.7, 1.7]}, "length": {"x1|x2|x3|1|2 1|3 2 1|x1|x2|x3|x1 x2 x3 3 2 1#1:3,2:2,3:1": [0.7, 6.25], "x1|x2|x3|1|2|3 2|x1|x2 1|x3|x1 x2 1 x3 3 2#1:2,2:3,3:1": [2.1, 4.5], "x1|x2|x3|1|2 1|3 2 1|x1|x2|x3|x1 x2 x3 3 2 1#1:2,2:3,3:1": [1.4, 5.25], "x1|x2|x3|1|2 1|3 1|x1|x2|x3 2|x1 x2 x3 2 3 1#1:3,2:1,3:2": [-1.4, 3.9], "x1|x2|x3|1|2 1|3|x1|x2|x3 2 1|x1 x2 x3 2 1 3#1:2,2:1,3:3": [-2.1, 2.7], "x1|x2|x3|1|2 1|3 1|x1|x2|x3 2|x1 x2 x3 2 3 1#1:2,2:1,3:3": [-1.4, 3.3], "x1|x2|x3|1|2 1|3 2 1|x1|x2|x3|x1 x2 x3 3 2 1#1:3,2:1,3:2": [0, 5.4], "x1|x2|x3|1|2 1|3 2 1|x1|x2|x3|x1 x2 x3 3 2 1#1:2,2:1,3:3": [-0.7, 4.55], "x1|x2|x3|1|2|3 2|x1|x2 1|x3|x1 x2 1 x3 3 2#1:1,2:3,3:2": [2.1, 3.9], "x1|x2|x3|1|2 1|3|x1|x2|x3 2 1|x1 x2 x3 2 1 3#1:1,2:2,3:3": [-2.1, 2.1], "x1|x2|x3|1|2|3|x1|x2 1|x3 2|x1 x2 1 x3 2 3#1:1,2:2,3:3": [0, 1], "x1|x2|x3|1|2|3 2|x1|x2 1|x3|x1 x2 1 x3 3 2#1:1,2:2,3:3": [1.4, 3.25], "x1|x2|x3|1|2 1|3|x1|x2|x3 2 1|x1 x2 x3 2 1 3#1:1,2:3,3:2": [-1.4, 1.5], "x1|x2|x3|1|2 1|3 1|x1|x2|x3 2|x1 x2 x3 2 3 1#1:1,2:2,3:3": [-0.7, 2.55], "x1|x2|x3|1|2 1|3 2 1|x1|x2|x3|x1 x2 x3 3 2 1#1:1,2:2,3:3": [0, 3.55], "x1|x2|x3|1|2 1|3 2 1|x1|x2|x3|x1 x2 x3 3 2 1#1:1,2:3,3:2": [0.7, 4.4]}};
  function paperLayout(items, map, kx, ky, pad) {
    var xs = [], ys = [], pos = {};
    items.forEach(function (o) { var p = map[o.key]; xs.push(p[0]); ys.push(p[1]); });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var W = (x1 - x0) * kx + 2 * pad, H = (y1 - y0) * ky + 2 * 24;
    items.forEach(function (o) { var p = map[o.key]; pos[o.id] = [pad + (p[0] - x0) * kx, 24 + (y1 - p[1]) * ky]; });
    return { W: W, H: H, pos: pos };
  }
  function tetHasse(r, Dm, sel, pick) {
    var map = PS3_PAPER_LAYOUT[Dm.mode], ok = map && r.objs.every(function (o) { return map[o.key]; });
    var L = ok ? paperLayout(r.objs, map, 92, 84, 50) : layered(r.objs, 330, 104, 46, function (o) { return o.rank; }), W = L.W || 330;
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + L.H, width: W, height: L.H, 'class': 'minih', role: 'img', 'aria-label': 'Poset of the simplices' });
    r.objs.forEach(function (o) { o.up.forEach(function (u) { var a = L.pos[o.id], b = L.pos[u.hi]; svg.appendChild(sv('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'class': 'hl' + (u.type === 'shuffle' ? ' shuf' : '') })); }); });
    r.objs.forEach(function (o) {
      var p = L.pos[o.id], w = o.zeta.length * 14 + 8;
      var g = sv('g', { 'class': 'hn' + (sel === o.id ? ' on' : ''), tabindex: '0', role: 'button', transform: 'translate(' + p[0] + ',' + p[1] + ')' });
      g.appendChild(sv('rect', { x: -w / 2, y: -17, width: w, height: 34, rx: 6, 'class': 'back' }));
      g.appendChild(sv('rect', { x: -w / 2, y: -17, width: w, height: 34, rx: 6, fill: Dm.ccolor[o.cls] }));
      o.zeta.forEach(function (l, i) {
        var x = -w / 2 + 11 + i * 14;
        g.appendChild(sv('text', { x: x, y: -3, 'text-anchor': 'middle', 'class': 'tv' + (o.tau[i] ? '' : ' zero'), text: String(o.tau[i]) }));
        g.appendChild(sv('text', { x: x, y: 12, 'text-anchor': 'middle', 'class': 'zl', text: letterText(l) }));
      });
      g.addEventListener('click', function () { pick('tet', o.id); });
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick('tet', o.id); } });
      svg.appendChild(g);
    });
    return svg;
  }
  function openPS3(mode) {
    state.gtype = 'ps'; state.n = 3; state.a = [1, 1, 1]; state.twist = mode; state.xpos = 'first'; state.importTab = false;
    state.setup = mk(); C.applyPreset(state.setup, mode, 'first'); state.gconfirmed = true;
    doCompute(); go('explore');
  }

  // opts.onEdge(lo, hi): make each cover clickable; opts.flip = {lo, hi}: highlight that cover
  function miniHasse(r, Dm, sel, pick, opts) {
    opts = opts || {};
    var W = 300, Ly = layered(r.objs, W, 116, 130), H = Ly.H + 110, pos = Ly.pos; // rows ordered to avoid crossings: the planar case is a convex hexagon
    Object.keys(pos).forEach(function (id) { pos[id] = [pos[id][0], pos[id][1] + 55]; });
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'class': 'minih', role: 'img', 'aria-label': 'Poset of the six simplices' });
    r.objs.forEach(function (o) { o.up.forEach(function (c) {
      var a = pos[o.id], b = pos[c.hi], on = opts.flip && opts.flip.lo === o.id && opts.flip.hi === c.hi;
      svg.appendChild(sv('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'class': 'hl' + (on ? ' flipon' : '') }));
      if (opts.onEdge) {
        var hit = sv('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'class': 'hlhit', tabindex: '0', role: 'button', 'aria-label': 'flip between two simplices' });
        hit.appendChild(sv('title', { text: 'Click to watch this flip' }));
        hit.addEventListener('click', function () { opts.onEdge(o.id, c.hi); });
        hit.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); opts.onEdge(o.id, c.hi); } });
        svg.appendChild(hit);
      }
    }); });
    r.objs.forEach(function (o) {
      // the node shows its clique: the d + 1 = 4 coherent routes, stacked from the highest route down
      var p = pos[o.id], rts = o.routeIds.map(function (rid) { return Dm.bits[rid]; }).sort(function (a2, b2) { return b2.join('') < a2.join('') ? -1 : b2.join('') > a2.join('') ? 1 : 0; });
      var gapR = 24, w = 3 * 17 + 18, h = rts.length * gapR + 6;
      var g = sv('g', { 'class': 'hn clique' + (sel === o.id ? ' on' : ''), tabindex: '0', role: 'button', transform: 'translate(' + p[0] + ',' + p[1] + ')' });
      g.appendChild(sv('title', { text: 'The clique of routes ' + rts.map(tripStr).join(', ') + '; its permutation flow is ' + o.zeta.map(letterText).join('') }));
      g.appendChild(sv('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 6, 'class': 'back' }));
      g.appendChild(sv('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 6, fill: Dm.color[o.id] }));
      rts.forEach(function (b2, i) { routeGlyph(g, -25.5, -h / 2 + 15 + i * gapR, b2, false, false, 17, 7, Dm.mode === 'twisted'); });
      g.addEventListener('click', function () { pick(o.id); });
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(o.id); } });
      svg.appendChild(g);
    });
    return svg;
  }
  function openOru3(mode) {
    state.gtype = 'oruga'; state.n = 3; state.a = [1, 0, 0]; state.twist = mode; state.xpos = 'first'; state.importTab = false;
    state.setup = mk(); C.applyPreset(state.setup, mode, 'first'); state.gconfirmed = true;
    doCompute(); go('explore');
  }

  ['overview', 'example', 'graph', 'framing', 'object', 'explore'].forEach(function (k) { document.getElementById('tab-' + k).addEventListener('click', function () { go(k); }); });
  setStage('overview');
  window.__pf = { state: state, doCompute: doCompute, go: go };
})();
