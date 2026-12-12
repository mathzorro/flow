const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.stack); });
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html')); await p.click('#tab-graph'); await p.waitForTimeout(400);
  await p.screenshot({ path: '/tmp/g1.png' });
  await p.click('#btn-confirm-graph'); await p.waitForTimeout(300);
  await p.click('#step-plus-1'); await p.click('#step-plus-2'); await p.waitForTimeout(1500);
  console.log('oru3', await p.locator('#cnt-uns').textContent(), await p.locator('#cnt-vol').textContent());
  await p.screenshot({ path: '/tmp/g2.png' });
  // caracol
  await p.click('#btn-change-graph'); await p.click('text=Caracol'); await p.click('#n-plus'); await p.waitForTimeout(200);
  await p.screenshot({ path: '/tmp/g3.png' });
  await p.click('#btn-confirm-graph'); await p.waitForTimeout(1500);
  console.log('car4', await p.locator('#cnt-uns').textContent(), await p.locator('#cnt-vol').textContent());
  await p.screenshot({ path: '/tmp/g4.png' });
  await p.click('#btn-compute'); await p.waitForTimeout(300);
  // walk the builder
  for (let i = 0; i < 20; i++) { const c = p.locator('.cutrow .cut:not([disabled])'); const k = await c.count(); if (!k) break; await c.nth(k > 1 ? 1 : 0).click(); }
  await p.screenshot({ path: '/tmp/g5.png', fullPage: true });
  while (await p.locator('.sigpick:not([disabled])').count()) await p.locator('.sigpick:not([disabled])').nth(0).click();
  await p.click('text=Explore this permutation flow shuffle'); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/g6.png', fullPage: true });
  console.log('arrows', await p.locator('.arrow.flow').count(), await p.locator('.arrow.shuffle').count());
  console.log('errors', errs); await b.close();
})();
