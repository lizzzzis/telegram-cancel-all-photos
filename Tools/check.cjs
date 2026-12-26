// Run from the project folder with Playwright and local Chrome.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const appPath=pathToFileURL(path.resolve(__dirname,'..','Cancel-All-Photos.html')).href;
const sourcePath=pathToFileURL(path.resolve(__dirname,'..','Source','index.html')).href;
(async()=>{
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
try {
 const p=await browser.newPage({viewport:{width:960,height:880},reducedMotion:'reduce'});
 const errors=[];const network=[];
 p.setDefaultTimeout(2800);
 p.on('pageerror',err=>errors.push(err.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
 p.on('request',req=>{if(req.url().startsWith('http'))network.push(req.url())});
 const loc=s=>p.locator(s),click=s=>loc(s).click(),visible=s=>loc(s).isVisible();
 const ids=()=>loc('#pics button').evaluateAll(all=>all.map(x=>+x.dataset.id));
 const pickIt=i=>click('.tile[data-id="'+i+'"]');
 const flow=async url=>{
 await p.goto(url+'?theme=light');
 await loc('.tile').first().waitFor();
 assert(await visible('#dock'));assert(!await visible('#sendBar'));
 assert.equal(await loc('.tile').count(),21);
 await click('#close');await click('#attach');await pickIt(0);await pickIt(1);await pickIt(2);await pickIt(1);
 assert.equal(await loc('.tile[data-id="2"] .order').innerText(),'2');
 assert(await visible('#sendBar'));assert(!await visible('#dock'));
 await click('#grip');assert.equal(await loc('#grip').getAttribute('aria-expanded'),'true');
 for(const id of [1,3,4,5])await pickIt(id);
 assert.equal(await loc('#total').innerText(),'6');assert(await visible('#live'));
 await click('#chosen');assert.equal(await loc('.tile').count(),6);
 await click('#chosen');await click('#mode');assert.equal(await loc('html').getAttribute('data-theme'),'dark');
 await loc('#caption').fill('Dream trip');await p.keyboard.press('d');await p.keyboard.press('r');
 assert.equal(await loc('html').getAttribute('data-theme'),'dark');
 await click('#send');
 assert.deepEqual(await ids(),[0,2,1,3,4,5]);
 assert.equal(await loc('#sentCaption').innerText(),'Dream tripdr');
 await loc('#pics button').last().click({delay:500});
 assert(await visible('#phone.open #menu'));
 await click('#one');assert.deepEqual(await ids(),[0,2,1,3,4]);
 assert.equal(await loc('#toast,#undo').count(),0);
 await loc('#pics button').last().click({button:'right'});
 assert.equal(await loc('#all').innerText(),'Cancel All 5 Photos');
 await click('#all');assert.deepEqual(await ids(),[]);
 assert.equal(await loc('#thread').evaluate(x=>x.style.bottom),'84px');
 await click('#repeat');assert(await visible('#phone.open #menu'));
 await loc('#shade').click({position:{x:10,y:215}});
 await loc('#pics button').last().click();
 assert.deepEqual(await ids(),[0,1,2,3,4]);
 await loc('#pics button').last().click({button:'right'});
 await click('#selectAll');assert.equal(await loc('#count').innerText(),'5 Selected');
 await loc('#pics button').first().click();assert.equal(await loc('#count').innerText(),'4 Selected');
 await click('#remove');assert.deepEqual(await ids(),[0]);
 await loc('#pics button').first().click({position:{x:6,y:36}});
 assert(!await visible('#all'));
 await click('#one');assert.deepEqual(await ids(),[]);
 await click('#repeat');assert(await visible('#phone.open #menu'));
 await click('#repeat');assert(await visible('#dock'));await click('#repeat');assert(await visible('#phone.open #menu'));
 await click('#all');await click('#attach');await click('#folder');await click('#albums button:nth-child(3)');
 assert.equal(await loc('.tile').count(),3);
 await pickIt(7);await click('#send');await loc('#pics button').first().click({position:{x:10,y:30}});
 assert(!await visible('#all'));assert.equal(await loc('#one').innerText(),'Cancel Sending');
 await click('#one');assert.deepEqual(await ids(),[]);
 console.log('Passed gallery, numbering, theme, caption, long press, single/group cancellation, selection & direct return to chat',url.split('/').pop());
 };
 await flow(appPath);await flow(sourcePath);
 // iOS status indicators and font weights must survive theming and the standalone build.
 for(const theme of ['light','dark']){
  await p.goto(appPath+'?theme='+theme+'&capture&screen=picker');
  assert(await p.locator("#chat").evaluate(el=>getComputedStyle(el,":before").maskImage.startsWith("url(")));
  const metrics=await p.evaluate(async()=>{
    await document.fonts.ready;
    const weight=s=>getComputedStyle(document.querySelector(s)).fontWeight;
    const mid=s=>{const box=document.querySelector(s).getBoundingClientRect();return box.top+box.height/2-phone.getBoundingClientRect().top};
    const fallback=await document.fonts.load('590 17px Demo', 'Saved Messages');
    return [weight('#head .title'),weight('#pin b'),weight('.itinerary'),weight('#one'),fallback.length,
      ...['.clockText','[data-icon=mute]','[data-icon=signal]','[data-icon=wifi]','[data-icon=battery]'].map(mid)];
  });
  assert.deepEqual(metrics.slice(0,5),['590','500','400','400',1]);
  assert(metrics.slice(5).every(y=>Math.abs(y-32.5)<1),JSON.stringify(metrics));
 }
 console.log('Passed header typography, offline font and status alignment in both themes.');
 await p.goto(appPath+'?theme=dark&screen=menu');
 for(let n=1;n<=10;n++){
  let info=await p.evaluate(n=>{
    startAlbum(Array.from({length:n},(_,i)=>i),'An example caption with a few words and some additional details to check a long caption',true);openMenu(0);
    const label=$('all').lastElementChild;
    return [pics.children.length,menu.scrollWidth-menu.clientWidth,lift.getBoundingClientRect().top-phone.getBoundingClientRect().top,
     menu.getBoundingClientRect().top-lift.getBoundingClientRect().bottom];
  },n);assert(info[0]===n&&info[1]<=1&&info[2]>36&&info[3]>1,JSON.stringify(info));
 }
 assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
 console.log('Passed geometry with captions, 1–10 items. Zero errors, no network requests.');
}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
