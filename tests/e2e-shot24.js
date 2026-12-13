// regressions from the web pass: twisting keeps the graph's frame fixed, and a click with a little
// pointer jitter still selects a simplex in both triangulations (rotation starts only past the drag threshold)
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/../index.html');await p.evaluate(()=>document.body.classList.add('allpanes'));await p.waitForTimeout(600);
await p.addStyleTag({content:'.exbar{display:none!important}'});
const vb=()=>p.evaluate(()=>document.querySelector('#ov-framing .twgrid svg.graph').getAttribute('viewBox'));
const v0=await vb(); for (const k of [1,2,3]) { await p.click('#ov-tw-'+k); if((await vb())!==v0) errs.push('twisting vertex '+k+' changed the frame'); }
if((await p.inputValue('#ov-explode'))!=='0') errs.push('triangulation should start closed');
await p.fill('#ov-explode','35'); await p.dispatchEvent('#ov-explode','input'); // pulled apart, every simplex shows a face
for (const mode of ['planar','twisted']) {
  const col=p.locator('#ov-triangulations .tri').nth(mode==='planar'?0:1);
  await col.locator('svg.cube').scrollIntoViewIfNeeded(); const box=await col.locator('svg.cube').boundingBox(); const got=new Set();
  for (let gx=0.1;gx<0.95;gx+=0.08) for (let gy=0.1;gy<0.95;gy+=0.08){ const x=box.x+box.width*gx,y=box.y+box.height*gy;
    if((await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e?e.tagName:''},[x,y]))!=='polygon') continue;
    await p.mouse.move(x,y); await p.mouse.down(); await p.mouse.move(x+2,y+1); await p.mouse.up();
    const t=await p.textContent('#ov-info-'+mode); if(/The clique/.test(t)){ got.add(t); await p.mouse.move(x,y); await p.mouse.down(); await p.mouse.up(); } }
  if(got.size<5) errs.push(mode+': only '+got.size+' simplices could be selected by clicking');
}
console.log('errors',errs);await b.close();if(errs.length)process.exit(1);})();
