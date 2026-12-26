// Render the native-sized interface at exact timestamps. Reuse unchanged frames.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
const theme=process.env.CANCEL_THEME||'dark';
if(!['dark','light'].includes(theme))throw new Error('Expected dark or light');
const frames=path.resolve(process.argv[2]||'Frames'), test=process.argv.slice(3).map(Number);
const app=path.resolve(__dirname,'..','Cancel-All-Photos.html');
fs.mkdirSync(frames,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--force-color-profile=srgb']});
 try{
 const errors=[];
 const page=await browser.newPage({viewport:{width:402,height:874},deviceScaleFactor:3,colorScheme:theme});
 page.on('pageerror',err=>{errors.push(err.message);console.error(err)});
 await page.goto(pathToFileURL(app).href+'?capture&screen=chat&theme='+theme);
 await page.addScriptTag({path:path.join(__dirname,'Timeline.js')});
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>x.decode()))});
 if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme)throw Error('Incorrect interface theme');
 const contacts=await page.evaluate(()=>window.contacts);
 if(!contacts||errors.length)throw Error('Timeline not ready');
 console.log('Touch map',JSON.stringify(contacts));
 fs.writeFileSync(path.join(__dirname,'Contacts.h'),contacts.map(data=>'{'+data.map(v=>v.toFixed(5)+'f').join(',')+'},').join('\n')+'\n');
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:402,height:874,deviceScaleFactor:3,mobile:false});
 const spans=[[0,0],[39,81],[93,195],[204,239],[259,642],[741,782]];
 // The last hold reuses the initial shot exactly, including rasterized text.
 const table=Array.from({length:900},(_,i)=>i>=782?0:Math.max(...spans.filter(([x])=>x<=i).map(([,y])=>Math.min(y,i))));
 const indices=test.length?test:[...new Set(table)];
 let start=Date.now(),done=0;
 for(const i of indices){
  const filename=path.join(frames,i+'.png');
  if(!test.length&&process.env.RESUME&&fs.existsSync(filename))continue;
  await page.evaluate(f=>window.layoutFilm(f),i);
  const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true,fromSurface:true,clip:{x:0,y:0,width:402,height:874,scale:1}});
  const png=Buffer.from(data,'base64');
  if(png.readUInt32BE(16)!==1206||png.readUInt32BE(20)!==2622)throw Error('Unexpected Retina resolution '+png.readUInt32BE(16));
  fs.writeFileSync(filename,png);
  done++;
  if(done%60===0)console.log(i+' / '+indices.length+' frames · '+((Date.now()-start)/1000).toFixed(1)+'s');
 }
 // Capture two separate planes at the settled menu. The foreground is the
 // actual menu row with the same SVG, type metrics, layout and theme colour.
 await page.evaluate(()=>{window.layoutFilm(642);document.getElementById('all').style.visibility='hidden'});
 const grab=async (name,width,height)=>{
  const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true,fromSurface:true,clip:{x:0,y:0,width,height,scale:1}});
  fs.writeFileSync(path.join(frames,name),Buffer.from(data,'base64'));
 };
 await grab('Underlay.png',402,874);
 const bounds=await page.evaluate(()=>{
  const row=document.getElementById('all'), panel=row.parentElement;
  const {width,height}=row.getBoundingClientRect();
  const color=getComputedStyle(row).color;
  document.getElementById('stage').style.display='none';
  document.body.append(panel);panel.replaceChildren(row);
  document.documentElement.style.background='transparent';
  document.body.style.setProperty('background','transparent','important');
  Object.assign(panel.style,{top:'0',left:'0',right:'auto',bottom:'auto',margin:'0',padding:'0',minWidth:'0',width:width+'px',height:height+'px',transform:'none',opacity:'1',background:'transparent',boxShadow:'none',backdropFilter:'none',borderRadius:'0',overflow:'visible'});
  Object.assign(row.style,{visibility:'visible',color,background:'transparent',borderRadius:'0'});
  return {width:Math.ceil(width),height:Math.ceil(height)};
 });
 await cdp.send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
 await cdp.send('Emulation.setDeviceMetricsOverride',{...bounds,deviceScaleFactor:8,mobile:false});
 await grab('Action.png',bounds.width,bounds.height);

 if(errors.length)throw Error(errors.join('\n'));
 fs.writeFileSync(path.join(__dirname,'Frames.h'),table.join(',')+'\n');
 console.log('Rendered '+done+' images in '+((Date.now()-start)/1000).toFixed(1)+'s');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
