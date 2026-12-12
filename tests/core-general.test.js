const C = require('../core.js');
function run(label, s) {
  const r = C.compute(s, { maxObjects: 50000 });
  if (r.error) { console.log(label, r.error); return; }
  const c = r.checks, m = r.meta;
  let cutOk = 0, cutBad = 0;
  r.classes.forEach(cl => { const o = r.objs[cl.rep]; const cuts = []; let ok = true;
    for (let v = 0; v < s.n; v++) { const cc = C.cutsOf(s, o.words, v, m); if (!cc) { ok = false; break; } cuts.push(cc); }
    if (ok && C.piKeyOf(s, C.wordsFromCuts(s, cuts)) === cl.piKey) cutOk++; else cutBad++; });
  const bad = (c.saturated !== c.predictedVolume) || c.unshuffled !== c.predictedUnshuffled || !c.sigmaBijective || c.distinctKeys !== c.saturated || !c.acyclic || c.rule.unexplained || c.rule.notCover || c.rule.notObject || c.problems.length || cutBad;
  console.log(`${bad ? 'BAD ' : 'ok  '}${label} d=${c.d} sat=${c.saturated}/${c.predictedVolume} unsh=${c.unshuffled}/${c.predictedUnshuffled} sizes=${JSON.stringify(c.maxCliqueSizes)} acyc=${c.acyclic} rule=${c.rule.applicable}/${c.rule.matched}/${c.rule.unexplained}/${c.rule.notCover}/${c.rule.notObject} probs=${c.problems.slice(0,2)} cuts=${cutOk}/${cutBad}`);
}
for (const n of [2,3,4,5]) for (const mode of ['planar','twisted']) {
  const a = [1].concat(Array(n-1).fill(0)); let s = C.makeSetup(n, a, 'caracol'); C.applyPreset(s, mode, 'first'); run(`car${n} a=${a} ${mode}`, s);
  const a2 = Array(n).fill(1); s = C.makeSetup(n, a2, 'caracol'); C.applyPreset(s, mode, 'last'); run(`car${n} a=${a2} ${mode}/last`, s);
}
// random custom graphs
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let t = 0; t < 400; t++) {
  const n = 2 + Math.floor(rnd() * 4), E = [];
  for (let v = 0; v < n; v++) E.push([v, v + 1 + Math.floor(rnd() * (n - v))]);
  const extra = 1 + Math.floor(rnd() * 3);
  for (let k = 0; k < extra; k++) { const a = Math.floor(rnd() * n), b = a + 1 + Math.floor(rnd() * (n - a)); E.push([a, b]); }
  const a = Array(n).fill(0).map(() => Math.floor(rnd() * 2)); a[0] = Math.max(1, a[0]);
  const s = C.makeSetup(n, a, 'custom', E);
  const mode = rnd() < .5 ? 'planar' : 'twisted';
  C.applyPreset(s, mode, rnd() < .5 ? 'first' : 'last');
  // random shuffles of out and in orders
  if (rnd() < .5) for (let v = 0; v <= n; v++) { s.outOrd[v].sort(() => rnd() - .5); s.inOrd[v].sort(() => rnd() - .5); }
  s.xOrder = C.defaultXOrder(s);
  if (C.validate(s).length) continue;
  run(`custom n=${n} E=${JSON.stringify(E)} a=${a} ${mode}`, s);
}
