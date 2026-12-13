// Flows -> Simplices handover: the cube and route buttons stay exactly in place; the Simplices picker draws the hull,
// starts on the coherent example, flags a route conflict, and accepts clicks on cube vertices
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1440,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/../index.html');await p.waitForTimeout(600);
await p.click('.storynext');await p.waitForTimeout(700);
const box=id=>p.$eval('#'+id+' .keepfig',e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round).join(',');});
const b1=await box('ov-flows');
await p.click('.storynext');await p.waitForTimeout(150);
const mid=await p.$eval('#ov-flows',s=>s.classList.contains('softleaving'));
if(!mid) errs.push('no soft handover');
await p.waitForTimeout(1000);
const b2=await box('ov-coherence'); if(b1!==b2) errs.push('cube block moved '+b1+' -> '+b2);
let v=await p.textContent('#ov-sp-verdict'); if(!/Coherent: no two of these 4 routes cross/.test(v)) errs.push('default '+v);
if(await p.locator('#ov-coherence svg.cube polygon.cface').count()!==4) errs.push('no tetrahedron');
await p.click('#ov-sp-bad');await p.waitForTimeout(200); v=await p.textContent('#ov-sp-verdict');
if(!/Route conflict: \(1, 0, 0\) and \(0, 1, 0\) cross at vertex 1/.test(v)) errs.push('conflict '+v);
if(await p.locator('#ov-coherence .spchips .rchip.clash').count()!==2) errs.push('clash chips');
await p.click('#ov-sp-clear');await p.click('#ov-coherence .spchips [data-bits="000"]');await p.click('#ov-coherence .spchips [data-bits="111"]');await p.waitForTimeout(150);
if(await p.locator('#ov-coherence svg.cube line.cseg.hull').count()!==1) errs.push('no segment for 2');
await p.click('#ov-coherence svg.cube .cvhit[data-bits="110"]');await p.waitForTimeout(150);
v=await p.textContent('#ov-sp-verdict'); if(!/3 routes cross\. Their convex hull is a triangle/.test(v)) errs.push('three '+v);
await p.click('.storyback');await p.waitForTimeout(1200); if(await box('ov-flows')!==b1) errs.push('back moved the cube');
console.log('errors',JSON.stringify(errs));await b.close();if(errs.length)process.exit(1);})();
