// Pitman-Stanley graphs: counts against Lidskii / Kostant, word rule, acyclicity; plus the PS3 numbers from the paper.
const C = require('../core.js'); let bad = 0;
[1, 2, 3, 4].forEach(n => ['planar', 'length', 'twisted'].forEach(m => [[1], [1, 1, 1, 1], [2, 0, 1, 0], [1, 0, 0, 0]].forEach(a0 => {
  const a = a0.slice(0, n); while (a.length < n) a.push(0); if (!a.some(Boolean)) a[0] = 1;
  const s = C.makeSetup(n, a, 'ps'); C.applyPreset(s, m, 'first'); const r = C.compute(s, { maxObjects: 5000 }); if (r.error) return;
  const k = r.checks, ok = k.saturated === k.predictedVolume && k.unshuffled === k.predictedUnshuffled && !k.problems.length && k.rule.unexplained + k.rule.notCover + k.rule.notObject === 0 && k.acyclic;
  if (!ok) { bad++; console.log('BAD', n, m, a); }
})));
['planar', 'length'].forEach(m => { const s = C.makeSetup(3, [1, 1, 1], 'ps'); C.applyPreset(s, m, 'first'); const r = C.compute(s);
  const ok = r.objs.length === 16 && r.classes.length === 5 && r.rms.length === 14; if (!ok) bad++; console.log('PS3', m, r.objs.length, r.classes.length, r.rms.length); });
console.log('BAD total', bad);
