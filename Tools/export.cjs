// Static exports of the same offline prototype. No personal media/results included.
const {chromium}=require("playwright");
const fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.join(root,'Cancel-All-Photos.html')).href;
const frames=['chat','picker','chosen','expanded','upload','menu','selection','single','canceled'];
const viewport={width:548,height:1000};
(async()=>{
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
try{
 const page=await browser.newPage({viewport,deviceScaleFactor:2});
 const menus=[];
 for(const theme of ['Light','Dark']){
  const dir=path.join(root,'Screens',theme);
  fs.mkdirSync(dir,{recursive:true});
  const board=[];
  let bg='';
  for(const [i,state] of frames.entries()){
   const file=path.join(dir,String(i+1).padStart(2,'0')+'-'+state+'.png');
   await page.goto(url+'?capture&theme='+theme.toLowerCase()+'&screen='+state);
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>x.decode()))});
   await page.waitForTimeout(110);
   if(await page.evaluate(()=>document.getAnimations().some(a=>a.playState==='running')))throw new Error('Unsettled capture: '+state);
   const screen=await page.screenshot({path:file});
   if(state==='menu'){
    fs.writeFileSync(path.join(root,'Cancel-All-'+theme+'.png'),screen);
    menus.push(screen);
   }
   if(['picker','expanded','menu'].includes(state)){
    bg=await page.evaluate(()=>getComputedStyle(document.body).backgroundImage);
    await page.addStyleTag({content:'html,body{background:transparent!important;color-scheme:light!important}'});
    board.push(await page.screenshot({omitBackground:true}));
   }
  }
  await compose(board,'Picker-'+theme+'.png',bg,1.5);
  console.log('Saved 9 '+theme+' screenshots and preview');
 }
 await compose(menus,'Cancel-All-Themes.png','white',2);
 async function compose(images,filename,bg,scale){
  const grid=await browser.newPage({viewport:{width:images.length*548,height:1000},deviceScaleFactor:scale});
  await grid.setContent('<body style="display:flex;margin:0;background:'+bg+'">'+images.map(buf=>'<img width="548" height="1000" src="data:image/png;base64,'+buf.toString('base64')+'">').join('')+'</body>');
  await grid.evaluate(()=>Promise.all([...document.images].map(x=>x.decode())));
  await grid.screenshot({path:path.join(root,filename)});
  await grid.close();
 }
}finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
