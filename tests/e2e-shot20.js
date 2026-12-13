// dragging an edge across vertex 1 on the oru3 overview twists that vertex
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('file://'+__dirname+'/../index.html');await p.evaluate(()=>document.body.classList.add('allpanes'));await p.waitForTimeout(600);await p.click('#ov-play');
for (const k of ['000','100','110']) await p.click('.pairchips [data-bits="'+k+'"]');
await p.locator('#ov-tw-verdict').scrollIntoViewIfNeeded();
// drag edge e1b (t1) near vertex 1 downward: should twist vertex 1 (in side)
const box=await p.evaluate(()=>{const g=document.querySelector('.twgraph svg.graph');const pth=g.querySelector('path.edge[data-edge="e1b"]');const L=pth.getTotalLength();const q=pth.getPointAtLength(L*0.9);const pt=g.createSVGPoint();pt.x=q.x;pt.y=q.y;const r=pt.matrixTransform(g.getScreenCTM());const v=g.querySelectorAll('circle.vertex')[1].getBoundingClientRect();return {x:r.x,y:r.y,vy:v.y+v.height/2}});
await p.mouse.move(box.x,box.y);await p.mouse.down();await p.mouse.move(box.x,box.vy+30,{steps:6});await p.mouse.up();
const pressed=await p.getAttribute('#ov-tw-1','aria-pressed'); if(pressed!=='true') errs.push('drag did not twist vertex 1'); console.log('drag twist',pressed);

console.log('errors',JSON.stringify(errs));await b.close();if(errs.length)process.exit(1);})();
