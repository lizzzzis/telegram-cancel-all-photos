const {chromium}=require("playwright"),app=require("url").pathToFileURL(require('node:path').resolve(__dirname,'..','Cancel-All-Photos.html'));
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});try{
 const p=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 p.setDefaultTimeout(3000);p.on('pageerror',m=>console.log(m.message));await p.goto(app+'?theme=light');await p.waitForTimeout(540);
 let tap=s=>p.locator(s).tap();
 await tap('.tile[data-id="0"]');await tap('.tile[data-id="1"]');await tap('.tile[data-id="2"]');
 await tap('#grip');await p.waitForTimeout(500);
 assert(await p.locator('#sheet').evaluate(x=>x.classList.contains('full')));
 for(let i of [3,4,5])await tap('.tile[data-id="'+i+'"]');
 assert.equal(await p.locator('#total').innerText(),'6');
 await tap('#send');await p.waitForTimeout(820);
 const tile=p.locator('#pics button').last();
 const rect=await tile.boundingBox();const c=await p.context().newCDPSession(p);
 const down={x:Math.round(rect.x+rect.width/2),y:Math.round(rect.y+rect.height/2)};
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[down]});
 await p.waitForTimeout(520);
 await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await p.waitForTimeout(320);
 assert(await p.locator('#phone.open #all').isVisible());
 await tap('#all');await p.waitForTimeout(420);
 assert.equal(await p.locator('#toast,#undo,#pics button').count(),0);
 assert(await p.locator('#lift').evaluate(el=>el.classList.contains('gone')));
 assert.equal(await p.locator('#thread').evaluate(el=>el.style.bottom),'84px');
 console.log('Mobile 393px, full motion. Tap, expand, send, hold, cancel all, direct return passed.');
 const tools=await p.locator('#tools').boundingBox();assert(tools.y+tools.height<=852);
 } finally {await b.close()}
})()
