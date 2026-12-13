// oru3 overview: the objects card follows one simplex through clique, vine, grove and permutation flow
// (with an integer-flow toggle) in both framings; the grove has one edge per non-root prefix, no grove
// has crossing edges, the permutation flows are distinct, and pointing at a route dims the others
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/../index.html');await p.evaluate(()=>document.body.classList.add('allpanes'));await p.waitForTimeout(600);
await p.addStyleTag({content:'.exbar{display:none!important}'});
if(!(await p.$('#ov-families'))) errs.push('no objects card');
for (const m of ['planar','twisted']) {
  await p.click('#ov-fam-'+m); const seen=new Set();
  for (let i=0;i<6;i++){ await p.locator('#ov-families .famchip').nth(i).click();
    const r=await p.evaluate(()=>{
      const titles=[...document.querySelectorAll('#ov-families .famstage h4')].map(h=>h.textContent);
      const pf=[...document.querySelectorAll('#ov-fam-st4 svg text')].map(t=>t.textContent).join(' ');
      const lines=document.querySelectorAll('#ov-families .famgv line').length;
      const vineNodes=document.querySelectorAll('#ov-fam-st2 circle.famnode').length;
      let crossing=0; document.querySelectorAll('#ov-families .famgv svg').forEach(sv=>{const L=[...sv.querySelectorAll('line')].map(l=>[+l.getAttribute('y1'),+l.getAttribute('y2')]);
        L.forEach(a=>L.forEach(c=>{ if(a[0]<c[0]&&a[1]>c[1]) crossing++; })); });
      return {titles, pf, lines, vineNodes, crossing};
    });
    if(r.titles.join('|')!=='Clique|Vine|Grove|Permutation flow') errs.push(m+': titles '+r.titles.join('|'));
    if(r.lines!==r.vineNodes-1) errs.push(m+' simplex '+i+': grove has '+r.lines+' edges, vine has '+r.vineNodes+' nodes');
    if(r.crossing) errs.push(m+' simplex '+i+': grove crosses');
    seen.add(r.pf);
  }
  if(seen.size!==6) errs.push(m+': permutation flows not distinct');
}
await p.click('#ov-fam-if'); if((await p.textContent('#ov-fam-st4 h4'))!=='Integer flow') errs.push('integer flow toggle');
await p.click('#ov-fam-pf'); if((await p.textContent('#ov-fam-st4 h4'))!=='Permutation flow') errs.push('permutation flow toggle');
await p.hover('#ov-families .famkey >> nth=0'); await p.waitForTimeout(250);
const dim=await p.evaluate(()=>[...document.querySelectorAll('#ov-families [data-rid],#ov-families [data-rids]')].filter(e=>e.style.opacity==='0.15').length);
if(!dim) errs.push('pointing at a route dims nothing');
if(!(await p.$('#ov-fam-st4 .famlane path'))) errs.push('pointing at a route does not draw it on the permutation flow');
console.log('objects ok');console.log('errors',errs);await b.close();if(errs.length)process.exit(1);})();
