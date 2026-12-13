const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html')); await p.evaluate(() => document.body.classList.add('allpanes'));
  await p.waitForTimeout(500);
  await p.screenshot({ path: '/tmp/ov1.png', fullPage: true });
  await p.click('.rchip[data-bits="101"]');
  await p.click('#ov-go-planar', { trial: true });
  // select simplices
  await p.locator('#ov-adjacent line.dualhit').nth(2).dispatchEvent('click'); await p.locator('#ov-adjacent line.dualhit').nth(9).dispatchEvent('click');
  await p.fill('#ov-explode', '70'); await p.dispatchEvent('#ov-explode', 'input');
  // drag cube
  const c = await p.$$('svg.cube'); const bb = await c[1].boundingBox();
  await p.mouse.move(bb.x + 100, bb.y + 100); await p.mouse.down(); await p.mouse.move(bb.x + 160, bb.y + 130, { steps: 5 }); await p.mouse.up();
  await p.waitForTimeout(200);
  await p.screenshot({ path: '/tmp/ov2.png', fullPage: true });
  await p.click('#ov-go-twisted'); await p.waitForTimeout(300);
  const cur = await p.evaluate(() => [window.__pf.state.stage, window.__pf.state.mode, window.__pf.state.result.objs.length]);
  await p.click('#tab-overview'); await p.waitForTimeout(200);
  await p.click('#btn-start'); const st = await p.evaluate(() => window.__pf.state.stage);
  console.log(cur, st, errs);
  await b.close();
})();
