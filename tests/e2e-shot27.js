// Multiple inflows: Polytope pane chips show route matchings (glyphs); an integer flow draws its 3 routes.
// Faces pane: picks, hull, clique / route conflict / inflow conflict status, examples in both framings.
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1440,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/../index.html');await p.waitForTimeout(500);
await p.click('#tab-example');await p.waitForTimeout(600);
const chips=await p.$$('#ps-graph .rmchips .rchip'); if(chips.length!==14) errs.push('polytope chips '+chips.length);
if((await p.$$('#ps-graph .rmchips .rmglyph')).length!==14) errs.push('glyphs');
await p.click('#ps-graph .rmchips .rchip[data-k="011"]');await p.waitForTimeout(200);
const lanes=await p.$$eval('#ps-graph .graphwrap path.proute',x=>x.map(e=>e.getAttribute('stroke')));
if(new Set(lanes).size!==3) errs.push('route lanes '+JSON.stringify([...new Set(lanes)]));
if(!(await p.$eval('#ps-graph .rmchips .rchip[data-k="011"]',e=>e.classList.contains('on')))) errs.push('chip on');
await p.screenshot({path:'/tmp/ps-polytope.png'});
await p.click('#storynav .storylink[data-pane="ps-faces"]');await p.waitForTimeout(500);
const st=()=>p.textContent('#ps-fc-status');
if(!/4 to go/.test(await st())) errs.push('start '+await st());
for(const mode of ['planar','length']){
  await p.click('#ps-fc-'+mode);await p.waitForTimeout(150);
  await p.click('#ps-fc-ex-clique');await p.waitForTimeout(150);
  if(!/clique/.test(await st())) errs.push(mode+' clique '+await st());
  if((await p.$$('#ps-fc-stack .rmpick')).length!==4) errs.push(mode+' stack');
  if(mode==='planar') await p.screenshot({path:'/tmp/ps-faces-clique.png'});
  await p.click('#ps-fc-ex-route');await p.waitForTimeout(150);
  if(!/Route conflict/.test(await st())) errs.push(mode+' route '+await st());
  if(!/cross (at vertex \d|there)/.test(await p.textContent('#ps-fc-why'))) errs.push(mode+' route why');
  if(!(await p.$('#ps-faces circle.conflring'))) errs.push(mode+' ring');
  if(mode==='planar') await p.screenshot({path:'/tmp/ps-faces-route.png'});
  await p.click('#ps-fc-ex-inflow');await p.waitForTimeout(150);
  if(!/Inflow conflict/.test(await st())) errs.push(mode+' inflow '+await st());
  if(mode==='planar') await p.screenshot({path:'/tmp/ps-faces-inflow.png'});
}
// the same lattice point is drawn with different routes in the two framings
await p.click('#ps-fc-planar');await p.waitForTimeout(100);
const gP=await p.$eval('#ps-faces .rmchips .rchip[data-k="011"] svg',e=>e.innerHTML);
await p.click('#ps-fc-length');await p.waitForTimeout(100);
const gL=await p.$eval('#ps-faces .rmchips .rchip[data-k="011"] svg',e=>e.innerHTML);
if(gP===gL) errs.push('glyph does not follow the framing');
await p.click('#ps-fc-clear');await p.waitForTimeout(100);
await p.click('#ps-faces .rmchips .rchip[data-k="000"]');await p.waitForTimeout(100);
if(!/3 to go/.test(await st())) errs.push('one pick '+await st());
const h=await p.evaluate(()=>document.documentElement.scrollHeight);console.log('faces page height',h);
console.log('errs',JSON.stringify(errs));await b.close();if(errs.length)process.exit(1);})();
