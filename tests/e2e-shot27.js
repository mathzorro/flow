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
const visible2=async()=>p.$$eval('#overview > section',s=>s.filter(x=>getComputedStyle(x).visibility==='visible'&&x.offsetHeight>0).map(x=>x.id));
const st=()=>p.textContent('#ps-fc-status');
if(!/4 to go/.test(await st())) errs.push('start '+await st());
// Easy mode (the default): picking one route matching greys out those not coherent with it; only the clique example is offered
if(!(await p.$eval('#ps-fc-easy',e=>e.classList.contains('on')))) errs.push('easy not default');
if(await p.$('#ps-fc-ex-route')) errs.push('route example in easy mode');
await p.click('#ps-faces .rmchips .rchip[data-k="000"]');await p.waitForTimeout(100);
const blocked=await p.$$eval('#ps-faces .rmchips .rchip.blocked',x=>x.map(e=>e.dataset.k));
if(!blocked.length) errs.push('nothing greyed out');
await p.click('#ps-faces .rmchips .rchip[data-k="'+blocked[0]+'"]',{force:true});await p.waitForTimeout(100);
if(!/3 to go/.test(await st())) errs.push('blocked chip was picked '+await st());
// greedy: keep picking an unblocked chip until four are picked
for(let g=0;g<3;g++){ const free=await p.$$eval('#ps-faces .rmchips .rchip:not(.blocked):not(.on)',x=>x.map(e=>e.dataset.k)); await p.click('#ps-faces .rmchips .rchip[data-k="'+free[0]+'"]'); await p.waitForTimeout(80); }
if(!/clique/.test(await st())) errs.push('easy greedy did not reach a clique '+await st());
await p.screenshot({path:'/tmp/ps-faces-easy.png'});
await p.click('#ps-fc-hard');await p.waitForTimeout(100);
// the Coherence pane: three examples and a button back to Faces in Hard mode
await p.click('#storynav .storylink[data-pane="ps-coh"]');await p.waitForTimeout(500);
for(const e of ['ok','route','inflow']) if(!(await p.$('#ps-coh-ex-'+e))) errs.push('coh example '+e);
await p.screenshot({path:'/tmp/ps-coh.png'});
await p.click('#ps-coh-length');await p.waitForTimeout(100);
for(const e of ['ok','route','inflow']) if(!(await p.$('#ps-coh-ex-'+e))) errs.push('coh length example '+e);
await p.click('#ps-fc-easy').catch(()=>{});
await p.click('#ps-coh-hard');await p.waitForTimeout(500);
if((await visible2()).join()!=='ps-faces') errs.push('hard button did not go to faces '+(await visible2()));
if(!(await p.$eval('#ps-fc-hard',e=>e.classList.contains('on')))) errs.push('hard not on');
if(!/4 to go/.test(await st())) errs.push('hard start '+await st());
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
