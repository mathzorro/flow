// framing widget on the oru3 overview: twist vertices, build maximal coherent collections, height stays fixed
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('file://'+__dirname+'/../index.html');await p.evaluate(()=>document.body.classList.add('allpanes'));await p.waitForTimeout(600);
await p.click('#ov-play');
const bad=[];const H=()=>p.evaluate(()=>document.getElementById('ov-framing').getBoundingClientRect().height);
const h0=await H();
// planar: (1,0,0) blocks (0,1,0); twisting vertex 1 unblocks it
await p.click('.pairchips [data-bits="100"]');
if(!(await p.isDisabled('.pairchips [data-bits="010"]'))) bad.push('planar: 010 should be blocked by 100');
await p.click('#ov-tw-1');
if(await p.isDisabled('.pairchips [data-bits="010"]')) bad.push('vertex 1 twisted: 010 should be allowed');
await p.click('.pairchips [data-bits="100"]'); // remove
for (const tw of [[0,0,0],[1,0,0],[0,1,0],[1,1,1]]) {
  for (const v of [1,2,3]) { const on=await p.getAttribute('#ov-tw-'+v,'aria-pressed')==='true'; if(on!==!!tw[v-1]) await p.click('#ov-tw-'+v); }
  // clear picks
  for (const k of await p.$$eval('.pairchips .rchip.on',bs=>bs.map(x=>x.dataset.bits))) await p.click('.pairchips [data-bits="'+k+'"]');
  for (let step=0;step<8;step++){ const free=await p.$$eval('.pairchips .rchip:not(.on):not(.blocked)',bs=>bs.map(x=>x.dataset.bits)); if(!free.length) break; await p.click('.pairchips [data-bits="'+free[free.length-1]+'"]'); }
  const n=await p.$$eval('.pairchips .rchip.on',bs=>bs.length);
  const name=await p.textContent('#ov-tw-name');
  if(n!==4) bad.push('framing '+tw+': maximal collection has '+n+' routes');
  if((await H())!==h0) bad.push('height changed in framing '+tw+': '+(await H())+' vs '+h0);
  console.log('framing',tw.join(''),name,'picks',n);
}
await p.locator('#ov-tw-verdict').scrollIntoViewIfNeeded();
await p.locator('#ov-framing').screenshot({path:'/tmp/shots/framing.png'});
console.log('BAD',bad.length,JSON.stringify(bad),'errors',JSON.stringify(errs));
await b.close(); if(bad.length||errs.length) process.exit(1);})();
