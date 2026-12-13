// oru3 overview: the Hasse diagram card. Both framings have 6 nodes and one edge per cover; every object
// view renders; the object toggle sits below the diagram; the side panel prompts for a click, then shows
// the upper and lower simplex and the reason for the flip in the chosen object
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/../index.html');await p.evaluate(()=>document.body.classList.add('allpanes'));await p.waitForTimeout(600);
for (const m of ['planar','twisted']) {
  await p.click('#ov-hs-'+m);
  for (const k of ['clique','vine','grove','pf','if']) { await p.click('#ov-hs-obj-'+k);
    const n=await p.locator('#ov-hasse .hsstage .hsnode').count(); if(n!==6) errs.push(m+' '+k+': '+n+' nodes');
    const empty=await p.evaluate(()=>[...document.querySelectorAll('#ov-hasse .hsstage .hsnode')].filter(d=>!d.querySelector('svg')).length); if(empty) errs.push(m+' '+k+': empty nodes'); }
  const e=await p.locator('#ov-hasse .hshit').count(); if(e!==6) errs.push(m+': expected 6 covers, got '+e);
  const pr=await p.textContent('#ov-hs-info'); if(!/Click an edge/i.test(pr)) errs.push(m+': no prompt: '+pr);
  const below=await p.evaluate(()=>{const st=document.querySelector('#ov-hasse .hsstage').getBoundingClientRect(),b=document.querySelector('#ov-hs-obj-grove').getBoundingClientRect(),sd=document.querySelector('#ov-hs-info').getBoundingClientRect();return b.top>=st.bottom-1 && sd.left>=st.right-1;});
  if(!below) errs.push(m+': layout (toggle below diagram, panel at right) wrong');
  const re={clique:/cross (between vertices|at vertex) .* on the lower side/,vine:/branch named .* moves/,grove:/S.Z move/,pf:/R\(.*\) moves one letter/,if:/./};
  for (let i=0;i<e;i++){ await p.locator('#ov-hasse .hshit').nth(i).dispatchEvent('click');
    for (const k of ['clique','vine','grove','pf','if']) { await p.click('#ov-hs-obj-'+k);
      const h=await p.textContent('#ov-hs-info'); const r=await p.textContent('#ov-hs-info .hsreason').catch(()=>'');
      if(!/Simplex \d sits above Simplex \d/.test(h)) errs.push(m+' edge '+i+' '+k+': header '+h.slice(0,80));
      if(await p.locator('#ov-hs-info .hsnode').count()!==2) errs.push(m+' edge '+i+' '+k+': expected 2 boxes');
      if(!re[k].test(r)) errs.push(m+' edge '+i+' '+k+': reason '+r); } }
}
console.log('hasse ok');console.log('errors',errs);await b.close();if(errs.length)process.exit(1);})();
