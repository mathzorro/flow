// Multiple inflows round 2: Triangulation (both framings, clique on click), Weak Order (16 nodes, 20 edges,
// node kinds, edge reasons for flow and shuffle flips), Combinatorics (5 stages, simplex picker, hover highlight)
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1440,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/../index.html');await p.waitForTimeout(500);
await p.click('#tab-example');await p.waitForTimeout(600);
const names=await p.$$eval('#storynav .storylink',x=>x.map(b=>b.textContent));
if(names.join('|')!=='Polytope|Faces|Coherence|Triangulation|Weak Order|Combinatorics|Build your own') errs.push('strip '+names.join('|'));
await p.click('#storynav .storylink[data-pane="ps-tri"]');await p.waitForTimeout(500);
if(await p.$eval('#ps-explode',e=>e.value)!=='0') errs.push('explode not 0');
await p.screenshot({path:'/tmp/ps-tri0.png'});
await p.$eval('#ps-explode',e=>{e.value='40';e.dispatchEvent(new Event('input'));});await p.waitForTimeout(150);
for(const mode of ['planar','length']){
  const faces=await p.$$('#ps-tri .fr-'+mode+' polygon.tface'); if(faces.length<16) errs.push(mode+' faces '+faces.length);
  await faces[faces.length-1].click({force:true});await p.waitForTimeout(150);
  const n=(await p.$$('#ps-info-'+mode+' .rmpick')).length; if(n!==4) errs.push(mode+' clique shown '+n);
}
await p.screenshot({path:'/tmp/ps-tri.png'});
await p.click('#storynav .storylink[data-pane="ps-weak"]');await p.waitForTimeout(500);
for(const mode of ['planar','length']){ await p.click('#ps-wk-'+mode);await p.waitForTimeout(150);
  for(const k of ['clique','multi','pfs']){ await p.click('#ps-wk-obj-'+k);await p.waitForTimeout(120);
    const nodes=await p.$$eval('#ps-weak g.psnodeg',g=>g.map(x=>{const r=x.querySelector('rect');const t=x.getAttribute('transform').match(/[-\d.]+/g).map(Number);return [t[0],t[1],+r.getAttribute('width'),+r.getAttribute('height')];}));
    if(nodes.length!==16) errs.push(mode+k+' nodes '+nodes.length);
    for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const A=nodes[i],B=nodes[j];if(A[0]<B[0]+B[2]-1&&B[0]<A[0]+A[2]-1&&A[1]<B[1]+B[3]-1&&B[1]<A[1]+A[3]-1) errs.push(mode+k+' overlap '+i+','+j);}
    if((await p.$$('#ps-weak line.hshit')).length!==20) errs.push(mode+' edges');
  }
  const kinds={};
  const nE=(await p.$$('#ps-weak line.hshit')).length;
  for(let e=0;e<nE;e++){ await p.$eval('#ps-weak line.hshit >> nth='+0,()=>0).catch(()=>{});
    const h=(await p.$$('#ps-weak line.hshit'))[e]; await h.dispatchEvent('click'); await p.waitForTimeout(60);
    const t=await p.textContent('#ps-wk-info'); if(/shuffle flip/.test(t)) kinds.s=1; if(/flow flip/.test(t)) kinds.f=1;
    if(!/exchanged for/.test(t)) errs.push('reason text'); if(!/(route|inflow) conflict/.test(t)) errs.push(mode+' no conflict named: '+t.slice(0,200)); }
  if(!kinds.s||!kinds.f) errs.push(mode+' flip kinds '+JSON.stringify(kinds));
}
await p.click('#ps-wk-planar');await p.click('#ps-wk-obj-clique');await p.waitForTimeout(100);
await (await p.$$('#ps-weak line.hshit'))[3].dispatchEvent('click');await p.waitForTimeout(150);
await p.screenshot({path:'/tmp/ps-weak.png'});
await p.click('#ps-wk-obj-multi');await p.waitForTimeout(150);await p.screenshot({path:'/tmp/ps-weak-multi.png'});
await p.click('#storynav .storylink[data-pane="ps-comb"]');await p.waitForTimeout(500);
for(let i=1;i<=5;i++) if(!(await p.$('#ps-cb-st'+i))) errs.push('stage '+i);
if((await p.$$('#ps-comb .pscbsel button')).length!==16) errs.push('picker');
await (await p.$$('#ps-comb .pscbsel button'))[7].click();await p.waitForTimeout(150);
const sig=await p.$$eval('#ps-cb-st3 .sigval',x=>x.map(e=>e.textContent).sort().join(''));if(sig!=='123') errs.push('vineyard sigma '+sig);
const gsig=await p.$$eval('#ps-cb-st4 .sigval',x=>x.map(e=>e.textContent).sort().join(''));if(gsig!=='123') errs.push('grove sigma '+gsig);
await p.$eval('#ps-cb-st2 path.rmg-on',e=>e.dispatchEvent(new MouseEvent('mouseover',{bubbles:true})));await p.waitForTimeout(150);
const dim=await p.$$eval('#ps-comb [data-rid],#ps-comb [data-rids]',x=>x.filter(e=>e.style.opacity==='0.15').length); if(!dim) errs.push('no highlight');
await p.screenshot({path:'/tmp/ps-comb.png',fullPage:true});
await p.click('#ps-cb-length');await p.waitForTimeout(150);
console.log('errs',JSON.stringify(errs));await b.close();if(errs.length)process.exit(1);})();
