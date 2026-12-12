// oru3 overview: the families card shows six descriptions of the chosen simplex in both framings,
// the grove has one edge per non-root prefix, every grove is noncrossing, and the final summaries are distinct
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/../index.html');await p.waitForTimeout(600);
if(!(await p.$('#ov-families'))) errs.push('no families card');
for (const m of ['planar','twisted']) {
  await p.click('#ov-fam-'+m); const seen=new Set();
  for (let i=0;i<6;i++){ await p.locator('#ov-families .famchip').nth(i).click();
    const r=await p.evaluate(()=>{
      const titles=[...document.querySelectorAll('#ov-families .famcard h4')].map(h=>h.textContent);
      const z=[...document.querySelectorAll('#ov-families .famsum tr:nth-child(2) td')].map(t=>t.textContent).join(' ');
      const lines=document.querySelectorAll('#ov-families .famgv line').length;
      const vineNodes=document.querySelectorAll('#ov-families .famcard:nth-child(2) circle.famnode').length;
      // noncrossing: within each gamma_v, no two lines (a->b), (c->d) with a above c and b below d (svg y grows downward)
      let crossing=0; document.querySelectorAll('#ov-families .famgv svg').forEach(sv=>{const L=[...sv.querySelectorAll('line')].map(l=>[+l.getAttribute('y1'),+l.getAttribute('y2')]);
        L.forEach(a=>L.forEach(c=>{ if(a[0]<c[0]&&a[1]>c[1]) crossing++; })); });
      return {titles, z, lines, vineNodes, crossing};
    });
    if(r.titles.join('|')!=='Clique|Vine|Grove|Permutation flow|Integer flow|Final summary') errs.push(m+': titles '+r.titles.join('|'));
    if(r.lines!==r.vineNodes-1) errs.push(m+' simplex '+i+': grove has '+r.lines+' edges, vine has '+r.vineNodes+' nodes');
    if(r.crossing) errs.push(m+' simplex '+i+': grove crosses');
    seen.add(r.z);
  }
  if(seen.size!==6) errs.push(m+': final summaries not distinct '+[...seen].join(' / '));
}
console.log('families ok');console.log('errors',errs);await b.close();if(errs.length)process.exit(1);})();
