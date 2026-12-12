// oru3 overview: the Hasse diagram card. Both framings have 6 nodes and one edge per cover; every object
// view renders; clicking an edge names the two exchanged routes and says which simplex is lower
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/../index.html');await p.waitForTimeout(600);
for (const m of ['planar','twisted']) {
  await p.click('#ov-hs-'+m);
  for (const k of ['clique','vine','grove','pf','if']) { await p.click('#ov-hs-obj-'+k);
    const n=await p.locator('#ov-hasse .hsnode').count(); if(n!==6) errs.push(m+' '+k+': '+n+' nodes');
    const empty=await p.evaluate(()=>[...document.querySelectorAll('#ov-hasse .hsnode')].filter(d=>!d.querySelector('svg')).length); if(empty) errs.push(m+' '+k+': empty nodes'); }
  const e=await p.locator('#ov-hasse .hshit').count(); if(e!==6) errs.push(m+': expected 6 covers, got '+e);
  for (let i=0;i<e;i++){ await p.locator('#ov-hasse .hshit').nth(i).dispatchEvent('click'); const t=await p.textContent('#ov-hs-info');
    if(!/is exchanged for .* cross .* leaves on the lower side, so Simplex \d is below Simplex \d/.test(t)) errs.push(m+' edge '+i+': '+t);
    await p.locator('#ov-hasse .hshit').nth(i).dispatchEvent('click'); }
}
console.log('hasse ok');console.log('errors',errs);await b.close();if(errs.length)process.exit(1);})();
