// Match the visual grid with its scrollable, interactive source even during selection.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const appPath=pathToFileURL(path.resolve(__dirname,'..','Cancel-All-Photos.html')).href;
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:548,height:1000},deviceScaleFactor:2,reducedMotion:'reduce'}), errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 for(const mode of ['light','dark']){
  await page.goto(appPath+'?theme='+mode+'&screen=expanded&capture');
  await page.evaluate(async()=>{await Promise.all([...document.images].map(x=>x.decode()))});
  for(const distance of [0,22,44,64,123,246,331,180,64]){
   const info=await page.evaluate(async d=>{
    scrollArea.scrollTop=d;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    let maxDelta=0;
    for(const c of edgeGrids) {
     for(let i=0;i<grid.children.length;i++){
      const src=grid.children[i].getBoundingClientRect(),copy=c.children[i].getBoundingClientRect();
      maxDelta=Math.max(maxDelta,...['height','width','x','y'].map(k=>Math.abs(src[k]-copy[k])));
     }
    }
    const header=+getComputedStyle(sheet).getPropertyValue('--header-alpha');
    return [maxDelta,header,scrollArea.scrollTop,document.querySelectorAll('.tile').length,
      edgeGrids.every(x=>x.parentElement.inert&&getComputedStyle(x.parentElement).maskImage!=='none')];
   },distance);
   assert(info[0]<.51&&info[3]===21&&info[4],JSON.stringify(info));
   assert.equal(info[1],Math.min(1,Math.max(0,(info[2]-7)/47)));
  }
  await page.locator('#chosen').click();
  assert.equal(await page.locator('#grid .tile').count(),6);
  await page.locator('.tile').nth(3).click();
  assert.equal(await page.locator('#grid .tile').count(),5);
  assert(await page.evaluate(()=>edgeGrids.every(x=>x.children.length===5&&x.lastElementChild.lastElementChild.textContent==='5')));
  console.log(mode,'grid alignment, scroll, selected-only filter and renumbering passed');
  await page.goto(appPath+'?theme='+mode+'&screen=chat&capture');
  const metrics=await page.evaluate(()=>{
   const solid=el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).backgroundImage];
   const surfaces=[...document.querySelectorAll('#thread .msg'),$('sentCaption')].map(solid);
   openPicker();
   const offsets=[];
   for (let i=0;i<10;i++){
    const tile=grid.querySelectorAll('.tile')[i];
    tile.click();
    const mark=tile.querySelector('.order');
    const nth=String(i+1);
    if(mark.textContent!==nth||$('total').textContent!==nth)throw Error('Incorrect selection number');
    for(const node of [mark,$('total')]){
     const text=node.querySelector('text'), svg=node.querySelector('svg');
     const style=getComputedStyle(text), ctx=document.createElement('canvas').getContext('2d');
     ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
     const m=ctx.measureText(nth), box=svg.viewBox.baseVal;
     offsets.push(Math.abs(+text.getAttribute('x')+(m.actualBoundingBoxRight-m.actualBoundingBoxLeft)/2-box.width/2),
                  Math.abs(+text.getAttribute('y')+(m.actualBoundingBoxDescent-m.actualBoundingBoxAscent)/2-box.height/2));
    }
   }
   return {surfaces,worst:Math.max(...offsets)};
  });
  assert(metrics.surfaces.length>=5&&metrics.surfaces.every(([bg,img])=>img==='none'&&bg===metrics.surfaces[0][0]&&bg!=='rgba(0, 0, 0, 0)'));
  assert(metrics.worst<.5,JSON.stringify(metrics));
  console.log(mode,'solid bubbles and counters 1–10 passed');

 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

