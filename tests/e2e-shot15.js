const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1300, height: 1000 } });
  const errs = []; p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.stack); });
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html')); await p.click('#tab-graph');
  await p.click('text=Caracol'); await p.click('#n-plus'); await p.screenshot({ path: '/tmp/o1.png' });
  await p.click('#btn-confirm-graph'); await p.screenshot({ path: '/tmp/o2.png', fullPage: true });
  await p.click('#btn-compute'); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/o3.png', fullPage: true });
  await p.click('#sec-builder button:has-text("Integer flows")'); await p.click('#sec-builder button:has-text("Random")');
  await p.screenshot({ path: '/tmp/o4.png', fullPage: true });
  await p.click('#sec-builder button.primary'); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/o5.png', fullPage: true });
  const up = p.locator('.arrow.flow'); console.log('flow arrows', await up.count()); if (await up.count()) { await up.first().click(); }
  await p.click('.bar button:has-text("Permutation flow shuffles")'); console.log('mode', await p.evaluate(()=>window.__pf.state.objType+' '+window.__pf.state.shuffled));
  await p.click('.bar button:has-text("Change framing")'); console.log('stage', await p.evaluate(()=>window.__pf.state.stage+' '+window.__pf.state.gconfirmed));
  await p.click('#tab-object'); await p.click('#btn-skip'); console.log('after skip', await p.evaluate(()=>window.__pf.state.mode));
  console.log('nav', await p.evaluate(()=>[...document.querySelectorAll('nav.stages button')].map(b=>b.textContent).join('|')));
  console.log('errors', errs); await b.close();
})();
