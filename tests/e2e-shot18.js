const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html')); await p.evaluate(() => document.body.classList.add('allpanes')); await p.waitForTimeout(300); await p.evaluate(() => { window.__pf.state.ov.paused = true; }); // the drifting point rebuilds the cube every frame
  let i = 0;
  for (const [yaw, pitch] of [[-0.62, 0.42], [0.9, 0.3], [2.4, -0.5], [-2.2, 1.0]]) {
    await p.evaluate(([y, q]) => { const s = window.__pf.state; s.ov.yaw = y; s.ov.pitch = q; window.__pf.go('overview'); }, [yaw, pitch]);
    const c = await p.$('#overview svg.cube'); await c.screenshot({ path: `/tmp/c${i}.png` });
    await p.evaluate(([y, q]) => { const s = window.__pf.state; window.__pf.go('example'); s.ps.paused = true; s.ps.yaw = y; s.ps.pitch = q; window.__pf.go('example'); }, [yaw, pitch]);
    const d = await p.$('#overview svg.cube'); await d.screenshot({ path: `/tmp/d${i}.png` }); i++;
  }
  await p.click('#tab-graph'); await p.waitForTimeout(200);
  await p.screenshot({ path: '/tmp/g1.png' });
  console.log(errs); await b.close();
})();
