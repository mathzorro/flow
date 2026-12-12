const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1800, height: 1000 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html')); await p.click('#tab-graph');
  await p.click('#n-plus'); await p.click('#btn-confirm-graph'); await p.click('#step-plus-1'); await p.click('#step-plus-2');
  await p.click('#btn-compute'); await p.waitForTimeout(300);
  for (let i = 0; i < 4; i++) { const c = p.locator('.cutrow .cut:not([disabled])'); const k = await c.count(); await c.nth(k > 1 ? 1 : 0).click(); }
  while (await p.locator('.sigpick:not([disabled])').count()) await p.locator('.sigpick:not([disabled])').nth(0).click();
  await p.click('text=Explore this permutation flow shuffle');
  const arr = p.locator('.arrow.shuffle'); const n = await arr.count();
  for (let i = 0; i < n; i++) console.log(await arr.nth(i).getAttribute('aria-label'));
  const shuffleCovers = await p.evaluate(() => { const st = window.__pf.state; const o = st.result.objs[st.cur]; return o.up.concat(o.down).filter(c => c.type === 'shuffle').length; });
  console.log('shuffle covers', shuffleCovers, 'arrows', n);
  await p.addStyleTag({ content: 'main{max-width:none !important}' }); await arr.nth(0).hover(); await p.locator('#explore svg.graph').screenshot({ path: '/tmp/e1.png' }); await p.locator('.fsum').first().screenshot({ path: '/tmp/e2.png' });
  const before = (await p.locator('.fsum').first().getAttribute('aria-label'));
  await arr.nth(n - 1).click();
  console.log(before, '->', await p.locator('.fsum').first().getAttribute('aria-label'));
  console.log('errors', errs); await b.close();
})();
