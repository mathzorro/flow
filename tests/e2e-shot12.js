const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1300, height: 950 } });
  const errs = []; p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.stack); });
  const st = () => p.evaluate(() => { const s = window.__pf.state; return JSON.stringify({ tw: s.twist, xp: s.xpos, in: s.setup.inOrd }); });
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html')); await p.click('#tab-graph'); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/k1.png' });
  await p.click('#setup >> text=Caracol'); await p.screenshot({ path: '/tmp/k1b.png' }); await p.click('#setup >> text=Oruga');
  await p.click('#btn-confirm-graph'); await p.waitForTimeout(200);
  await p.click('#setup >> text=Twisted'); console.log('twist', await st());
  await p.click('#step-plus-1'); await p.click('#step-plus-1'); await p.click('#step-plus-0'); console.log('add', await st());
  await p.click('#step-minus-1'); console.log('remove', await st());
  // drag x at vertex 1 to top -> xpos custom

  await p.evaluate(() => { const s = window.__pf.state.setup; const L = s.inOrd[1]; const i = L.indexOf('x3'); L.splice(i,1); L.splice(i+1,0,'x3'); }); await p.evaluate(() => 0); console.log('x moved', await st());
  await p.click('#setup >> text=Planar'); console.log('planar keeps custom x', await st());
  await p.click('#setup >> text=Inflows last'); console.log('last', await st());
  await p.click('#step-plus-2'); console.log('add at v2 with last', await st());
  await p.fill('#in-netflow', '1 1 1'); await p.press('#in-netflow', 'Enter'); console.log('typed', await st());
  await p.click('#setup >> text=(1, 1, …, 1, −3)'); console.log('preset', await st());
  await p.waitForTimeout(1200); await p.screenshot({ path: '/tmp/k2.png' });
  await p.click('#btn-compute'); await p.waitForTimeout(300);
  console.log('nav', await p.evaluate(() => ['graph','framing','object','explore'].map(k => k + ':' + document.getElementById('tab-'+k).getAttribute('aria-current') + (document.getElementById('tab-'+k).disabled?'(off)':'')).join(' ')));
  await p.click('#tab-explore'); await p.waitForTimeout(200);
  console.log('nav', await p.evaluate(() => ['graph','framing','object','explore'].map(k => k + ':' + document.getElementById('tab-'+k).getAttribute('aria-current')).join(' ')));
  await p.click('#tab-framing'); await p.click('#step-plus-2'); 
  console.log('after edit', await p.evaluate(() => document.getElementById('tab-object').disabled));
  await p.click('#tab-graph'); await p.screenshot({ path: '/tmp/k3.png' });
  console.log('errors', errs); await b.close();
})();
