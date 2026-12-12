const C = require('../core.js');
function run(n, a, mode, xpos, verbose) {
  const s = C.makeSetup(n, a); C.applyPreset(s, mode, xpos || 'first');
  const t0 = Date.now(); const r = C.compute(s, { maxObjects: 50000 });
  if (r.error) { console.log(n, a, mode, r.error); return r; }
  const c = r.checks;
  console.log(`n=${n} a=${a} ${mode}/${xpos||'first'}: RM=${c.routeMatchings} sat=${c.saturated} vol=${c.predictedVolume} keys=${c.distinctKeys} sigBij=${c.sigmaBijective} unsh=${c.unshuffled}/${c.predictedUnshuffled} sizes=${JSON.stringify(c.maxCliqueSizes)} covers=${c.covers} acyc=${c.acyclic}/${c.acyclicClasses} rule=${JSON.stringify(c.rule)} problems=${c.problems.length} ${Date.now()-t0}ms`);
  if (verbose) r.objs.forEach(o => console.log(' ', o.id, 'zeta', o.zeta.join(''), 'tau', o.tau.join(''), 'up', o.up.map(c => `${c.hi}(${c.type}${c.info.letter||c.info.i}/${c.ruleLetter})`).join(' ')));
  return r;
}
run(2, [1,0], 'planar', 'first', true);
run(3, [1,0,0], 'planar', 'first', true);
run(3, [1,0,0], 'twisted', 'first', true);
run(4, [1,0,0,0], 'planar');
run(4, [1,0,0,0], 'twisted');
run(5, [1,0,0,0,0], 'planar');
run(2, [1,1], 'planar', 'first', true);
run(2, [1,1], 'planar', 'last');
run(3, [1,1,1], 'planar');
run(3, [1,1,1], 'twisted', 'last');
run(3, [2,0,1], 'planar');
run(3, [2,1,0], 'twisted');
run(4, [1,1,1,1], 'planar');
run(4, [2,0,1,0], 'twisted','last');
