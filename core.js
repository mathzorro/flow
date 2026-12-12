// Permutation flow core for framed graphs on vertices 0..n (oruga, caracol or custom). Pure functions, no DOM.
// Conventions follow "Permutation Flows I": framing lists are ordered bottom to top.
(function (root) {
  'use strict';

  function edgeId(v, k) { return 'e' + v + (k === 0 ? 'a' : 'b'); } // oruga edge from v-1 to v

  // Edge list of the underlying graph. Each edge has a lane: its height in the drawing
  // (negative is below the spine). The planar preset orders edges by lane at both ends.
  function graphEdges(type, n, custom) {
    var E = [], v, i;
    if (type === 'caracol') {
      for (v = 1; v <= n; v++) E.push({ id: 'c' + v, t: v - 1, h: v, lane: 0 });
      for (i = 1; i <= n - 1; i++) E.push({ id: 'l' + i, t: 0, h: i, lane: -i });
      for (i = 1; i <= n - 1; i++) E.push({ id: 'u' + i, t: i, h: n, lane: n - i });
    } else if (type === 'ps') {
      for (v = 1; v <= n; v++) E.push({ id: 'c' + v, t: v - 1, h: v, lane: 0 });
      for (i = 0; i <= n - 1; i++) E.push({ id: 'u' + i, t: i, h: n, lane: n - i });
    } else if (type === 'custom') {
      (custom || []).forEach(function (e, k) { E.push({ id: 'g' + (k + 1), t: e[0], h: e[1], lane: e[2] == null ? (k % 2 ? 1 : -1) * (1 + Math.floor(k / 2)) : e[2] }); });
    } else {
      for (v = 1; v <= n; v++) { E.push({ id: edgeId(v, 0), t: v - 1, h: v, lane: -1 }); E.push({ id: edgeId(v, 1), t: v - 1, h: v, lane: 1 }); }
    }
    return E;
  }

  function makeSetup(n, a, type, custom) {
    var X = [], v, i, c = 0;
    for (v = 0; v < n; v++) for (i = 0; i < (a[v] || 0); i++) { c++; X.push({ id: 'x' + c, v: v }); }
    type = type || 'oruga';
    var s = { type: type, n: n, a: a.slice(0, n), X: X, E: graphEdges(type, n, custom), inOrd: [], outOrd: [], xOrder: X.map(function (x) { return x.id; }) };
    applyPreset(s, 'planar', 'first');
    return s;
  }
  function edgeById(s) { var r = {}; s.E.forEach(function (e) { r[e.id] = e; }); return r; }

  // mode: 'planar' | 'twisted'; xPos: 'first' | 'last'. Twisted reverses the incoming order at every vertex.
  function applyPreset(s, mode, xPos) {
    var n = s.n, v;
    s.inOrd = []; s.outOrd = [];
    // 'length' mirrors the planar drawing top to bottom (for the Pitman-Stanley graph: arcs (v, n) below the path)
    function ln(e) { return mode === 'length' ? -e.lane : e.lane; }
    function byLane(e1, e2) { return ln(e1) - ln(e2) || (e1.h - e2.h) * (ln(e1) < 0 ? -1 : 1); }
    function byLaneIn(e1, e2) { return ln(e1) - ln(e2) || (e2.t - e1.t) * (ln(e1) < 0 ? -1 : 1); }
    for (v = 0; v <= n; v++) {
      var xs = s.X.filter(function (x) { return x.v === v; }).map(function (x) { return x.id; });
      var ins = s.E.filter(function (e) { return e.h === v; }).sort(byLaneIn).map(function (e) { return e.id; });
      if (mode === 'twisted') ins.reverse();
      s.inOrd[v] = xPos === 'last' ? ins.concat(xs) : xs.concat(ins);
      s.outOrd[v] = v < n ? s.E.filter(function (e) { return e.t === v; }).sort(byLane).map(function (e) { return e.id; }) : ['y'];
    }
    s.xOrder = defaultXOrder(s);
  }

  // paper's convention (Section 6): by vertex, then by framing position at that vertex
  function defaultXOrder(s) {
    var out = [];
    for (var v = 0; v < s.n; v++) s.inOrd[v].forEach(function (it) { if (it[0] === 'x') out.push(it); });
    return out;
  }

  // Splits are every outgoing edge but the lowest. Canonical labels t_j: by tail vertex, and at a vertex
  // from the top edge down to the next-to-lowest (Section 2 of the paper).
  function meta(s) {
    var m = { tail: {}, head: {}, letter: {}, label: {}, isSplit: {}, splitAt: [], splitsAt: [], slackAt: [], splitLetters: [], d: 0 };
    s.X.forEach(function (x) { m.tail[x.id] = null; m.head[x.id] = x.v; m.letter[x.id] = x.id; m.label[x.id] = x.id; });
    m.tail.y = s.n; m.head.y = null; m.label.y = 'y';
    s.E.forEach(function (e) { m.tail[e.id] = e.t; m.head[e.id] = e.h; });
    var j = 0;
    for (var v = 0; v < s.n; v++) {
      var L = s.outOrd[v]; if (!L.length) { m.splitsAt[v] = []; continue; }
      m.slackAt[v] = L[0]; m.label[L[0]] = 's' + v; m.splitsAt[v] = [];
      for (var i = L.length - 1; i >= 1; i--) {
        j++; var sp = L[i];
        m.label[sp] = 't' + j; m.letter[sp] = String(j); m.isSplit[sp] = true; m.splitsAt[v].push(sp); m.splitLetters.push(String(j));
      }
      m.splitAt[v] = L.length > 1 ? L[L.length - 1] : null;
    }
    m.d = j;
    return m;
  }

  // ---------- validity and counting ----------
  function validate(s) {
    var probs = [];
    for (var v = 0; v < s.n; v++) if (!s.E.some(function (e) { return e.t === v; })) probs.push('vertex ' + v + ' has no outgoing edge');
    if (!s.X.length) probs.push('there is no inflow half-edge');
    var reach = []; s.X.forEach(function (x) { reach[x.v] = true; });
    for (v = 0; v < s.n; v++) if (reach[v]) s.E.forEach(function (e) { if (e.t === v) reach[e.h] = true; });
    var dead = []; for (v = 0; v < s.n; v++) if (!reach[v]) dead.push(v);
    if (dead.length) probs.push((dead.length > 1 ? 'vertices ' : 'vertex ') + dead.join(', ') + (dead.length > 1 ? ' are' : ' is') + ' not reached by any flow: add an inflow there or an edge into it');
    return probs;
  }
  // number of nonnegative integer flows on G with netflow b_v at v = 0..n-1 (vertex n absorbs the rest)
  function kostant(s, b) {
    var n = s.n, outs = [], v, memo = {};
    for (v = 0; v < n; v++) outs[v] = s.E.filter(function (e) { return e.t === v; }).map(function (e) { return e.h; });
    function rec(v, inflow) {
      if (v === n) return 1;
      var key = v + ':' + inflow.slice(v).join(',');
      if (key in memo) return memo[key];
      var tot = b[v] + inflow[v], res = 0;
      if (tot < 0) return (memo[key] = 0);
      var O = outs[v];
      if (!O.length) return (memo[key] = tot === 0 ? rec(v + 1, inflow) : 0);
      (function dist(i, left, inf) {
        if (i === O.length - 1) { var f = inf.slice(); f[O[i]] += left; res += rec(v + 1, f); return; }
        for (var c = 0; c <= left; c++) { var f2 = inf.slice(); f2[O[i]] += c; dist(i + 1, left - c, f2); }
      })(0, tot, inflow);
      return (memo[key] = res);
    }
    var z = []; for (v = 0; v <= n; v++) z.push(0);
    return rec(0, z);
  }
  function indeg(s, v) { return s.E.filter(function (e) { return e.h === v; }).length; }
  function outdeg(s, v) { return s.E.filter(function (e) { return e.t === v; }).length; }
  function dHat(s) { var r = []; for (var v = 0; v < s.n; v++) r.push((s.a[v] || 0) + indeg(s, v) - 1); return r; }
  function countUnshuffled(s) { if (validate(s).length) return 0; return kostant(s, dHat(s)); }
  // reformulated Lidskii formula: sum over weak compositions j of d indexed by X
  function lidskiiVolume(s) {
    if (validate(s).length) return 0;
    var n = s.n, d = s.E.length - n, k = s.X.length, total = 0;
    if (k === 0 || d < 0) return 0;
    var j = new Array(k).fill(0), od = []; for (var v = 0; v < n; v++) od.push(outdeg(s, v) - 1);
    var fact = [1]; for (var i = 1; i <= d; i++) fact[i] = fact[i - 1] * i;
    (function rec(idx, left) {
      if (idx === k - 1) {
        j[idx] = left;
        var hat = new Array(n).fill(0), mult = fact[d];
        for (var q = 0; q < k; q++) { hat[s.X[q].v] += j[q]; mult /= fact[j[q]]; }
        total += mult * kostant(s, hat.map(function (h, w) { return h - od[w]; }));
        return;
      }
      for (var t = 0; t <= left; t++) { j[idx] = t; rec(idx + 1, left - t); }
    })(0, d);
    return total;
  }

  // ---------- main computation ----------
  function compute(s, limits) {
    limits = limits || {};
    var n = s.n, m = meta(s), d = m.d;
    var inIdx = [], outIdx = [], v;
    for (v = 0; v <= n; v++) {
      inIdx[v] = {}; outIdx[v] = {};
      s.inOrd[v].forEach(function (it, i) { inIdx[v][it] = i; });
      s.outOrd[v].forEach(function (it, i) { outIdx[v][it] = i; });
    }
    function sgn(z) { return z < 0 ? -1 : z > 0 ? 1 : 0; }
    function cmpPrefix(P, pe, Q, qe) { // compare P[0..pe] and Q[0..qe], both ending at the same vertex
      var i = pe, j = qe;
      while (true) {
        if (P[i] !== Q[j]) { var w = m.head[P[i]]; return sgn(inIdx[w][P[i]] - inIdx[w][Q[j]]); }
        if (i === 0 || j === 0) return 0;
        i--; j--;
      }
    }
    function cmpSuffix(P, ps, Q, qs) { // compare P[ps..] and Q[qs..], both starting at the same vertex
      var i = ps, j = qs;
      while (i < P.length && j < Q.length) {
        if (P[i] !== Q[j]) { var w = m.tail[P[i]]; return sgn(outIdx[w][P[i]] - outIdx[w][Q[j]]); }
        i++; j++;
      }
      return 0;
    }

    // routes
    var routes = [], routesOf = {};
    s.X.forEach(function (x) {
      routesOf[x.id] = [];
      (function rec(w, items) {
        if (w === n) {
          var its = items.concat(['y']), pos = {};
          its.forEach(function (it, q) { if (it !== 'y') pos[m.head[it]] = q; });
          routes.push({ id: routes.length, x: x.id, v0: x.v, items: its, pos: pos }); routesOf[x.id].push(routes.length - 1); return;
        }
        s.outOrd[w].forEach(function (e) { rec(m.head[e], items.concat([e])); });
      })(x.v, [x.id]);
    });
    // index of the item of route R whose head is vertex w: w - v0
    var R = routes.length;
    // suffix-order rank within Routes(x)
    s.X.forEach(function (x) {
      var ids = routesOf[x.id].slice().sort(function (p, q) { return cmpSuffix(routes[p].items, 1, routes[q].items, 1); });
      ids.forEach(function (id, r) { routes[id].rank = r; });
      routesOf[x.id] = ids;
    });
    var coh = new Uint8Array(R * R);
    // conflictAt(P,Q) -> list of vertices with conflict
    function conflicts(P, Q) {
      var res = [];
      for (var w = Math.max(P.v0, Q.v0); w <= n; w++) {
        if (!(w in P.pos) || !(w in Q.pos)) continue;
        var pi = P.pos[w], qi = Q.pos[w];
        var pre = cmpPrefix(P.items, pi, Q.items, qi), suf = cmpSuffix(P.items, pi + 1, Q.items, qi + 1);
        if (pre * suf < 0) res.push(w);
      }
      return res;
    }
    for (var p = 0; p < R; p++) for (var q = p; q < R; q++) {
      var ok = conflicts(routes[p], routes[q]).length === 0 ? 1 : 0;
      coh[p * R + q] = ok; coh[q * R + p] = ok;
    }

    // route matchings
    var rms = [], k = s.X.length;
    (function rec(i, chosen) {
      if (i === k) { rms.push(chosen.slice()); return; }
      var cand = routesOf[s.X[i].id];
      for (var c = 0; c < cand.length; c++) {
        var r = cand[c], good = true;
        for (var j = 0; j < i; j++) if (!coh[r * R + chosen[j]]) { good = false; break; }
        if (good) { chosen.push(r); rec(i + 1, chosen); chosen.pop(); }
      }
    })(0, []);
    var N = rms.length;
    if (limits.maxRM && N > limits.maxRM) return { error: 'Too many route matchings (' + N + ').' };
    function rmCoherent(A, B) {
      var up = false, down = false, i, j;
      for (i = 0; i < k; i++) {
        var dA = routes[A[i]].rank - routes[B[i]].rank;
        if (dA < 0) up = true; else if (dA > 0) down = true;
        for (j = 0; j < k; j++) if (!coh[A[i] * R + B[j]]) return false;
      }
      return !(up && down);
    }
    var adj = []; for (var i = 0; i < N; i++) adj.push([]);
    for (i = 0; i < N; i++) for (var j2 = i + 1; j2 < N; j2++) if (rmCoherent(rms[i], rms[j2])) { adj[i].push(j2); adj[j2].push(i); }
    var adjSet = adj.map(function (l) { return new Set(l); });

    // maximal cliques (Bron–Kerbosch with pivot)
    var cliques = [], sizes = {}, aborted = false;
    (function bk(Rr, P, Xx) {
      if (aborted) return;
      if (P.length === 0 && Xx.length === 0) {
        sizes[Rr.length] = (sizes[Rr.length] || 0) + 1;
        cliques.push(Rr.slice());
        if (limits.maxObjects && cliques.length > limits.maxObjects) aborted = true;
        return;
      }
      var pivot = -1, best = -1, u, cnt, t;
      var PX = P.concat(Xx);
      for (t = 0; t < PX.length; t++) { u = PX[t]; cnt = 0; for (var z = 0; z < P.length; z++) if (adjSet[u].has(P[z])) cnt++; if (cnt > best) { best = cnt; pivot = u; } }
      var cands = P.filter(function (w) { return !adjSet[pivot].has(w); });
      for (t = 0; t < cands.length; t++) {
        var w = cands[t];
        Rr.push(w);
        bk(Rr, P.filter(function (z) { return adjSet[w].has(z); }), Xx.filter(function (z) { return adjSet[w].has(z); }));
        Rr.pop();
        P = P.filter(function (z) { return z !== w; });
        Xx.push(w);
      }
    })([], rms.map(function (_, i) { return i; }), []);
    if (aborted) return { error: 'More than ' + limits.maxObjects + ' saturated objects; reduce n or the netflow.' };

    function rmCmp(A, B) { for (var i = 0; i < k; i++) { var dd = routes[rms[A][i]].rank - routes[rms[B][i]].rank; if (dd) return dd; } return 0; }

    // build the permutation flow shuffle of each saturated clique
    var allItems = s.X.map(function (x) { return x.id; });
    s.E.forEach(function (e) { allItems.push(e.id); });
    allItems.push('y');

    function buildObject(cl, idx) {
      var C = cl.slice().sort(rmCmp);
      var tau = {}, rset = [];
      C.forEach(function (rm, jj) { rms[rm].forEach(function (r) { if (!(r in tau)) { tau[r] = jj; rset.push(r); } }); });
      // vineyard prefixes
      var pre = {}; // key -> {items, kids:[]}
      rset.forEach(function (r) {
        var it = routes[r].items;
        for (var L = 1; L <= it.length; L++) {
          var key = it.slice(0, L).join(',');
          if (!pre[key]) {
            pre[key] = { key: key, items: it.slice(0, L), kids: [], route: L === it.length ? r : -1, parent: L > 1 ? it.slice(0, L - 1).join(',') : null };
            if (L > 1) pre[pre[key].parent].kids.push(key);
          }
        }
      });
      var keys = Object.keys(pre).sort(function (A, B) { return pre[A].items.length - pre[B].items.length; });
      var splitsList = [];
      keys.forEach(function (key) {
        var P = pre[key], last = P.items[P.items.length - 1];
        if (last !== 'y') { var w = m.head[last]; P.kids.sort(function (A, B) { return outIdx[w][pre[A].items[pre[A].items.length - 1]] - outIdx[w][pre[B].items[pre[B].items.length - 1]]; }); }
        if (!P.parent) { P.lam = last; P.isSplit = false; }
        else {
          var par = pre[P.parent];
          // parent kids are sorted when parent processed (shorter first)
          if (par.kids[0] === key) { P.lam = par.lam; P.isSplit = false; }
          else { P.lam = m.letter[last]; P.isSplit = true; splitsList.push(key); }
        }
      });
      // words
      var byItem = {};
      allItems.forEach(function (it) { byItem[it] = []; });
      keys.forEach(function (key) { var P = pre[key]; byItem[P.items[P.items.length - 1]].push(P); });
      var words = {}, entries = {};
      allItems.forEach(function (it) {
        var arr = byItem[it];
        arr.sort(function (A, B) {
          var ae = A.items.length - 1, be = B.items.length - 1;
          if (it === 'y') { ae--; be--; }
          return cmpPrefix(A.items, ae, B.items, be);
        });
        words[it] = arr.map(function (P) { return P.lam; });
        entries[it] = arr.map(function (P) { return { letter: P.lam, items: P.items, key: P.key }; });
      });
      var sigma = {};
      rset.forEach(function (r) { if (tau[r] > 0) sigma[pre[routes[r].items.join(',')].lam] = tau[r]; });
      var zeta = words.y, tauWord = zeta.map(function (l) { return sigma[l] || 0; });
      var piKey = allItems.map(function (it) { return words[it].join(' '); }).join('|');
      var sigKey = Object.keys(sigma).sort().map(function (l) { return l + ':' + sigma[l]; }).join(',');
      return { id: idx, rmIds: C, routeIds: rset.slice().sort(function (a2, b2) { return a2 - b2; }), words: words, entries: entries,
        sigma: sigma, zeta: zeta, tau: tauWord, piKey: piKey, key: piKey + '#' + sigKey, pre: pre, splitKeys: splitsList, up: [], down: [] };
    }
    var objs = cliques.filter(function (c) { return c.length === d + 1; }).map(buildObject);
    objs.forEach(function (o, i) { o.id = i; });

    // adjacency through shared facets
    var facet = {};
    objs.forEach(function (o) {
      var sorted = o.rmIds.slice().sort(function (a2, b2) { return a2 - b2; });
      for (var t = 0; t < sorted.length; t++) {
        var key = sorted.filter(function (_, q) { return q !== t; }).join(',');
        (facet[key] = facet[key] || []).push({ o: o.id, rm: sorted[t] });
      }
    });
    var xPos = {}; s.xOrder.forEach(function (x, i) { xPos[x] = i; });
    var xIndex = {}; s.X.forEach(function (x, i) { xIndex[x.id] = i; });
    var covers = [], problems = [];
    Object.keys(facet).forEach(function (key) {
      var L = facet[key];
      if (L.length > 2) problems.push('facet shared by ' + L.length + ' simplices');
      if (L.length !== 2) return;
      var A = objs[L[0].o], B = objs[L[1].o], PA = rms[L[0].rm], PB = rms[L[1].rm];
      var sameRoutes = A.routeIds.join(',') === B.routeIds.join(',');
      var less, info;
      if (sameRoutes) {
        // minimal inflow conflict; reverse lexicographic by the order on X
        var first = null;
        s.xOrder.forEach(function (x) { var i = xIndex[x]; if (first === null && PA[i] !== PB[i]) first = i; });
        less = routes[PB[first]].rank < routes[PA[first]].rank; // A < B
        var diff = Object.keys(A.sigma).filter(function (l) { return A.sigma[l] !== B.sigma[l]; });
        var lo = Math.min.apply(null, diff.map(function (l) { return A.sigma[l]; }));
        info = { type: 'shuffle', i: lo, letters: diff };
      } else {
        var setB = new Set(B.routeIds), setA = new Set(A.routeIds);
        var onlyA = A.routeIds.filter(function (r) { return !setB.has(r); }), onlyB = B.routeIds.filter(function (r) { return !setA.has(r); });
        if (onlyA.length !== 1 || onlyB.length !== 1) { problems.push('flow flip with route difference ' + onlyA.length + '/' + onlyB.length); return; }
        var P = routes[onlyA[0]], Q = routes[onlyB[0]], cf = conflicts(P, Q), wv = -1;
        cf.forEach(function (w) { if (P.items[P.pos[w] + 1] !== Q.items[Q.pos[w] + 1]) wv = w; });
        if (wv < 0) { problems.push('no conflict vertex found'); return; }
        var pe = P.items[P.pos[wv] + 1], qe = Q.items[Q.pos[wv] + 1];
        less = outIdx[wv][pe] < outIdx[wv][qe];
        info = { type: 'flow', vertex: wv, letter: m.letter[outIdx[wv][pe] > outIdx[wv][qe] ? pe : qe], minimal: cf.length >= 1 };
      }
      var lower = less ? A : B, upper = less ? B : A;
      var c = { lo: lower.id, hi: upper.id, type: info.type, info: info };
      covers.push(c); lower.up.push(c); upper.down.push(c);
    });

    // unshuffled classes
    var classes = [], classOf = {};
    objs.forEach(function (o) {
      if (!(o.piKey in classOf)) { classOf[o.piKey] = classes.length; classes.push({ id: classes.length, piKey: o.piKey, members: [], up: [], down: [], rep: o.id }); }
      o.cls = classOf[o.piKey]; classes[o.cls].members.push(o.id);
    });
    var seen = {};
    covers.forEach(function (c) {
      if (c.type !== 'flow') return;
      var a2 = objs[c.lo].cls, b2 = objs[c.hi].cls, key = a2 + '>' + b2;
      if (seen[key]) return; seen[key] = true;
      var cc = { lo: a2, hi: b2, type: 'flow', info: c.info };
      classes[a2].up.push(cc); classes[b2].down.push(cc);
    });

    // the paper's word rule for R_t (Definition 4.7), applied to each unshuffled flow
    function raise(o, t) { // Definition 4.7 for the split t = (v*, w*)
      var v = m.tail[t], tl = m.letter[t];
      var Qk = o.splitKeys.filter(function (k2) { var it = o.pre[k2].items; return it[it.length - 1] === t; })[0];
      if (!Qk) return { ok: false, why: m.label[t] + ' carries no split' };
      var P = o.pre[o.pre[Qk].parent], l = P.lam, carrier = o.pre[P.kids[0]], e = carrier.items[carrier.items.length - 1];
      // Q = Pt must be the smallest non-minimal cover of P (Definition 4.4, condition 1)
      if (P.kids[1] !== Qk) return { ok: false, why: 'another split of ' + l + ' sits below ' + m.label[t], l: l };
      var we = o.words[e];
      if (we.length < 2) return { ok: false, why: '|π(' + m.label[e] + ')| < 2', l: l };
      var blocked = o.splitKeys.some(function (sk) { return sk.length > carrier.key.length && sk.indexOf(carrier.key + ',') === 0; });
      if (blocked) return { ok: false, why: 'letter ' + l + ' still has splits after ' + m.label[e], l: l };
      var words = {};
      allItems.forEach(function (it) {
        var tailV = it[0] === 'x' ? -1 : m.tail[it];
        if (tailV < v) { words[it] = o.words[it].slice(); return; }
        var w2 = [];
        o.words[it].forEach(function (c) { if (c === l) return; w2.push(c); if (c === tl) w2.push(l); });
        words[it] = w2;
      });
      return { ok: true, l: l, e: e, piKey: allItems.map(function (it) { return words[it].join(' '); }).join('|') };
    }
    var rule = { applicable: 0, matched: 0, unexplained: 0, notCover: 0, notObject: 0, notes: [] };
    classes.forEach(function (cl) {
      var o = objs[cl.rep]; cl.ops = [];
      var explained = {};
      s.E.forEach(function (E1) {
        var t = E1.id; if (!m.isSplit[t]) return;
        var r = raise(o, t), op = { v: m.tail[t], t: t, letter: m.letter[t], ok: r.ok, why: r.why, l: r.l, target: -1, isCover: false };
        if (r.ok) {
          rule.applicable++;
          if (r.piKey in classOf) {
            op.target = classOf[r.piKey];
            op.isCover = cl.up.some(function (c) { return c.hi === op.target; });
            if (op.isCover) { rule.matched++; explained[op.target] = op.letter; } else rule.notCover++;
          } else rule.notObject++;
        }
        cl.ops.push(op);
      });
      cl.ops.sort(function (p1, p2) { return +p1.letter - +p2.letter; });
      cl.up.forEach(function (c) { if (c.hi in explained) c.ruleLetter = explained[c.hi]; else rule.unexplained++; });
    });
    classes.forEach(function (cl) { cl.up.forEach(function (c) { var back = classes[c.hi].down.filter(function (z) { return z.lo === cl.id; })[0]; if (back) back.ruleLetter = c.ruleLetter; }); });
    covers.forEach(function (c) {
      if (c.type !== 'flow') return;
      var cc = classes[objs[c.lo].cls].up.filter(function (z) { return z.hi === objs[c.hi].cls; })[0];
      c.ruleLetter = cc ? cc.ruleLetter : undefined;
    });

    // acyclicity (Kahn)
    function acyclic(nodes) {
      var indeg = nodes.map(function (o) { return o.down.length; }), q = [], seenN = 0;
      nodes.forEach(function (o, i) { if (indeg[i] === 0) q.push(i); });
      var rank = nodes.map(function () { return 0; });
      while (q.length) { var u = q.pop(); seenN++; nodes[u].up.forEach(function (c) { rank[c.hi] = Math.max(rank[c.hi], rank[u] + 1); if (--indeg[c.hi] === 0) q.push(c.hi); }); }
      nodes.forEach(function (o, i) { o.rank = rank[i]; });
      return seenN === nodes.length;
    }
    var checks = {
      routeMatchings: N, saturated: objs.length, maxCliqueSizes: sizes, d: d,
      distinctKeys: new Set(objs.map(function (o) { return o.key; })).size,
      sigmaBijective: objs.every(function (o) { var vals = Object.keys(o.sigma).map(function (l) { return o.sigma[l]; }).sort(function (a2, b2) { return a2 - b2; }); return vals.length === d && vals.every(function (x, i) { return x === i + 1; }); }),
      unshuffled: classes.length, predictedVolume: lidskiiVolume(s), predictedUnshuffled: countUnshuffled(s),
      acyclic: acyclic(objs), acyclicClasses: acyclic(classes), covers: covers.length, rule: rule, problems: problems
    };
    // compareAt(p, q): for each vertex w where routes p and q meet, the sign of p against q in the framing
    // just before w (pre) and just after w (suf); -1 means p is lower. A conflict is pre * suf < 0.
    function compareAt(p, q) {
      var P = routes[p], Q = routes[q], res = [];
      for (var w = Math.max(P.v0, Q.v0); w <= n; w++) {
        if (!(w in P.pos) || !(w in Q.pos)) continue;
        var pi = P.pos[w], qi = Q.pos[w];
        res.push({ w: w, pre: cmpPrefix(P.items, pi, Q.items, qi), suf: cmpSuffix(P.items, pi + 1, Q.items, qi + 1) });
      }
      return res;
    }
    return { setup: s, meta: m, routes: routes, rms: rms, objs: objs, classes: classes, covers: covers, checks: checks, allItems: allItems, compareAt: compareAt };
  }


  // Saturated permutation flows built left to right. At vertex v the letters of InPerm(v) are kept in order
  // and cut into consecutive blocks, one for each outgoing edge, bottom to top; every split edge t also
  // starts with its own letter. cuts[v] is the list of block ends (nondecreasing, one per split).
  function inPerm(s, words, v) {
    var out = [];
    s.inOrd[v].forEach(function (it) { if (it[0] === 'x') out.push(it); else out = out.concat(words[it] || []); });
    return out;
  }
  function wordsFromCuts(s, cuts) {
    var m = meta(s), words = {};
    s.X.forEach(function (x) { words[x.id] = [x.id]; });
    for (var v = 0; v < cuts.length; v++) {
      var ip = inPerm(s, words, v), L = s.outOrd[v], c = cuts[v], prev = 0;
      L.forEach(function (e, i) {
        var end = i < c.length ? c[i] : ip.length, blk = ip.slice(prev, end); prev = end;
        words[e] = m.isSplit[e] ? [m.letter[e]].concat(blk) : blk;
      });
    }
    if (cuts.length === s.n) words.y = inPerm(s, words, s.n);
    return words;
  }
  // the cuts at vertex v that describe a given flow (null if its words are not of that shape)
  function cutsOf(s, words, v, m) {
    var ip = inPerm(s, words, v), L = s.outOrd[v], pos = 0, c = [];
    for (var i = 0; i < L.length; i++) {
      var w = words[L[i]] || []; if (m.isSplit[L[i]]) { if (w[0] !== m.letter[L[i]]) return null; w = w.slice(1); }
      for (var q = 0; q < w.length; q++) if (ip[pos + q] !== w[q]) return null;
      pos += w.length; if (i < L.length - 1) c.push(pos);
    }
    return pos === ip.length ? c : null;
  }
  function piKeyOf(s, words) {
    var items = s.X.map(function (x) { return x.id; });
    s.E.forEach(function (e) { items.push(e.id); });
    items.push('y');
    return items.map(function (it) { return (words[it] || []).join(' '); }).join('|');
  }

  // ---------- framing edits that keep everything else ----------
  function isX(it) { return it[0] === 'x'; }
  // reorder the graph edges at every vertex as in a preset, keeping the slots of the inflow half-edges
  function setEdgeOrder(s, mode) {
    var t = { E: s.E, X: [], n: s.n, a: [] }; applyPreset(t, mode, 'first');
    for (var v = 0; v <= s.n; v++) {
      var want = t.inOrd[v].slice(), L = s.inOrd[v];
      s.inOrd[v] = L.map(function (it) { return isX(it) ? it : want.shift(); });
      s.outOrd[v] = t.outOrd[v].slice();
    }
  }
  function setXPos(s, pos) {
    for (var v = 0; v <= s.n; v++) {
      var xs = s.inOrd[v].filter(isX), es = s.inOrd[v].filter(function (it) { return !isX(it); });
      s.inOrd[v] = pos === 'last' ? es.concat(xs) : xs.concat(es);
    }
  }
  function xPosState(s) {
    var first = true, last = true;
    for (var v = 0; v <= s.n; v++) {
      var L = s.inOrd[v], k = L.filter(isX).length; if (!k) continue;
      if (!L.slice(0, k).every(isX)) first = false;
      if (!L.slice(L.length - k).every(isX)) last = false;
    }
    return first ? 'first' : last ? 'last' : 'custom';
  }
  // change the netflow: remove the top-most inflow half-edges, add new ones just above the highest one
  // (or at the bottom, or the top when inflows go last, if the vertex had none). Ids are renumbered by
  // vertex and then bottom to top, and the framing is kept.
  function changeInflows(s, a, xpos) {
    var wasDefault = s.xOrder.join() === defaultXOrder(s).join(), tmp = 0, v;
    for (v = 0; v < s.n; v++) {
      var L = s.inOrd[v], want = a[v] || 0, have = L.filter(isX).length;
      while (have > want) { for (var i = L.length - 1; i >= 0; i--) if (isX(L[i])) { L.splice(i, 1); break; } have--; }
      while (have < want) {
        var top = -1; L.forEach(function (it, i2) { if (isX(it)) top = i2; });
        var id = 'xnew' + (tmp++);
        if (top >= 0) L.splice(top + 1, 0, id); else if (xpos === 'last') L.push(id); else L.unshift(id);
        have++;
      }
    }
    var ren = {}, X = [], c = 0;
    for (v = 0; v < s.n; v++) s.inOrd[v].forEach(function (it) { if (isX(it)) { c++; ren[it] = 'x' + c; X.push({ id: 'x' + c, v: v }); } });
    for (v = 0; v <= s.n; v++) s.inOrd[v] = s.inOrd[v].map(function (it) { return isX(it) ? ren[it] : it; });
    var oldOrder = s.xOrder.filter(function (x) { return x in ren; }).map(function (x) { return ren[x]; });
    s.X = X; s.a = a.slice(0, s.n);
    var def = defaultXOrder(s);
    if (wasDefault) s.xOrder = def;
    else {
      var out = oldOrder.slice();
      def.forEach(function (x, i) { if (out.indexOf(x) < 0) { var prev = i ? out.indexOf(def[i - 1]) : -1; out.splice(prev + 1, 0, x); } });
      s.xOrder = out;
    }
  }

  var api = { setEdgeOrder: setEdgeOrder, setXPos: setXPos, xPosState: xPosState, changeInflows: changeInflows, kostant: kostant, validate: validate, graphEdges: graphEdges, cutsOf: cutsOf, edgeById: edgeById, makeSetup: makeSetup, applyPreset: applyPreset, defaultXOrder: defaultXOrder, meta: meta, compute: compute,
    lidskiiVolume: lidskiiVolume, inPerm: inPerm, wordsFromCuts: wordsFromCuts, piKeyOf: piKeyOf, countUnshuffled: countUnshuffled, dHat: dHat, edgeId: edgeId };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PFCore = api;
})(typeof window !== 'undefined' ? window : this);
