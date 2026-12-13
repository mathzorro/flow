// story pages: sticky header with a strip of pane names; one pane at a time; Back/Next and the strip switch panes;
// the last Next leaves for the next page; neighbouring panes have different colours
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/../index.html');await p.waitForTimeout(600);
const ids=await p.$$eval('#overview > section',s=>s.map(x=>x.id));
const want=['ov-title','ov-flows','ov-coherence','ov-framing','ov-triangulations','ov-adjacent','ov-hasse','ov-families'];
if(JSON.stringify(ids)!==JSON.stringify(want)) errs.push('panes '+JSON.stringify(ids));
if(await p.$eval('header.top',h=>getComputedStyle(h).position)!=='sticky') errs.push('header not sticky');
if(!/Multiple inflows/.test(await p.textContent('#tab-example'))) errs.push('tab name');
const names=await p.$$eval('#storynav .storylink',x=>x.map(b=>b.textContent));
if(names.join('|')!=='Welcome|Polytope|Faces|Framing|Triangulation|Adjacency|Weak Order|Combinatorics') errs.push('strip '+names.join('|'));
const visible=async()=>p.$$eval('#overview > section',s=>s.filter(x=>getComputedStyle(x).visibility==='visible'&&x.offsetHeight>0).map(x=>x.id));
const fields=await p.$$eval('#overview > section',s=>s.map(x=>getComputedStyle(x).backgroundColor));
for(let i=1;i<fields.length;i++) if(fields[i]===fields[i-1]) errs.push('same colour on neighbours '+i);
let v=await visible(); if(v.join()!=='ov-title') errs.push('start '+v);
if(await p.isVisible('.storyback')) errs.push('back shown on first pane');
for(let i=1;i<want.length;i++){ const t=await p.textContent('.storynext'); if(!t.includes(names[i])) errs.push('next label '+t);
  await p.click('.storynext');await p.waitForTimeout(350); v=await visible(); if(v.join()!==want[i]) errs.push('after next '+i+': '+v);
  const on=await p.$eval('#storynav .storylink.on',b=>b.dataset.pane); if(on!==want[i]) errs.push('strip mark '+on); }
if(!/Next: Multiple inflows/.test(await p.textContent('.storynext'))) errs.push('last next');
await p.click('.storyback');await p.waitForTimeout(350); if((await visible()).join()!=='ov-hasse') errs.push('back');
await p.click('#storynav .storylink[data-pane="ov-framing"]');await p.waitForTimeout(350); if((await visible()).join()!=='ov-framing') errs.push('strip click');
await p.keyboard.press('ArrowRight');await p.waitForTimeout(350); if((await visible()).join()!=='ov-triangulations') errs.push('arrow key');
// scrolling: a push past the bottom flips forward; one past the top flips back and lands at the end of the previous pane
await p.mouse.move(700,500);
const gesture=async(dy,v0)=>{ for(let k=0;k<40;k++){ await p.mouse.wheel(0,dy); await p.waitForTimeout(40); if(await p.$('#overview section.leaving')) return true; if((await visible()).join()!==v0) return true; } return false; };
// two motions: one long gesture reaches the edge and must not flip; after a pause, a second gesture flips
const wheelTo=async(dy)=>{ const v0=(await visible()).join(); if(await gesture(dy,v0)) errs.push('flipped in one motion'); await p.waitForTimeout(400); if(!(await gesture(dy,v0))) errs.push('second motion did not flip'); await p.waitForTimeout(700); };
await wheelTo(120); if((await visible()).join()!=='ov-adjacent') errs.push('wheel down: '+(await visible()));
await wheelTo(-120); const vv=await visible(); if(vv.join()!=='ov-triangulations') errs.push('wheel up: '+vv);
else { const atEnd=await p.evaluate(()=>scrollY+innerHeight>=document.documentElement.scrollHeight-3); if(!atEnd) errs.push('wheel up did not land at the end'); }
const bg=await p.$eval('.exbar',e=>getComputedStyle(e).backgroundColor), bb=await p.$eval('.storynext',e=>getComputedStyle(e).backgroundColor);
if(bg!=='rgb(34, 34, 34)'||bb!=='rgb(215, 206, 178)') errs.push('bar colours '+bg+' '+bb);
await p.click('#storynav .storylink[data-pane="ov-families"]');await p.waitForTimeout(350);
await p.click('.storynext');await p.waitForTimeout(600);
const n2=await p.$$eval('#storynav .storylink',x=>x.map(b=>b.textContent));
if(n2.join('|')!=='Polytope|Faces|Coherence|Triangulation|Weak Order|Combinatorics|Build your own') errs.push('ps strip '+n2.join('|'));
if((await visible()).join()!=='ps-graph') errs.push('ps start '+(await visible()));
for(let i=0;i<6;i++){await p.click('.storynext');await p.waitForTimeout(400);}
if(!/Build your own graph/.test(await p.textContent('.storynext'))) errs.push('ps last next');
await p.click('.storynext');await p.waitForTimeout(600);
if(!(await p.isHidden('#storynav'))) errs.push('strip shown off the story pages');
const sb=await p.$eval('.sumbar',e=>getComputedStyle(e).backgroundColor);
if(sb!=='rgb(34, 34, 34)') errs.push('graph bar colour '+sb);
console.log('errs',JSON.stringify(errs));await b.close();if(errs.length)process.exit(1);})();
