// floating navigation bar on the two example pages
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+__dirname+'/../index.html');await p.waitForTimeout(600);await p.click('#ov-play');
await p.click('.exbar a[data-target="ov-triangulations"]');await p.waitForTimeout(900);
await p.locator('#ov-adjacent line.dualhit').nth(0).dispatchEvent('click');await p.waitForTimeout(200);
await p.screenshot({path:'/tmp/bar1.png'});
await p.click('.exbar button.primary');await p.waitForTimeout(600);
await p.screenshot({path:'/tmp/bar2.png'});
console.log(await p.$$eval('.exbar a',a=>a.map(x=>x.textContent)));
const btns=await p.$$eval('.exbar button',x=>x.map(b=>b.textContent));
if(btns.length!==1||!/Build your own/.test(btns[0])) errs.push('PS3 bar buttons: '+JSON.stringify(btns));
console.log('ps3 bar',JSON.stringify(btns));
console.log('errs',JSON.stringify(errs));await b.close();})();
