// oru3 overview: the adjacency card, no flow locator, and the shaded point in card A
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|net::/.test(m.text()))errs.push(m.text())});
await p.goto('file://'+__dirname+'/../index.html');await p.evaluate(()=>document.body.classList.add('allpanes'));await p.waitForTimeout(600);await p.click('#ov-play');
if(!(await p.$('#ov-flows .cpoint.sphere'))||!(await p.$('#ov-flows .cshadow'))||!(await p.$('#ov-flows .chair'))) errs.push('card A point is missing its sphere, shadow or hairline');
if(await p.$('#ov-locate')) errs.push('the flow locator should be gone');
// adjacency card: clicking a dual-graph edge compares two cliques that share 3 of 4 routes
for (const [k,m] of [[0,'planar'],[1,'twisted']]) {
  const n=await p.locator('#ov-adjacent .tri').nth(k).locator('line.dualhit').count();
  if(n!==6) errs.push(m+': expected 6 dual edges, got '+n);
  for (let e=0;e<n;e++){ await p.locator('#ov-adjacent .tri').nth(k).locator('line.dualhit').nth(e).dispatchEvent('click');
    const t=await p.textContent('#ov-adjdef-'+m); if(!/share 3 of their 4 routes/.test(t)) errs.push(m+' edge '+e+': '+t); }
}
console.log('adjacency ok');
console.log('errors',JSON.stringify(errs));await b.close();if(errs.length)process.exit(1);})();
