const {chromium}=require('playwright'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 process.chdir(require('node:path').resolve(__dirname, '..'));
 const url=pathToFileURL(process.cwd()+'/Cancel-All-Photos.html').href;
 try{
 const page=await browser.newPage({viewport:{width:476,height:1000},deviceScaleFactor:3});
 const imgs=[];
 for(const theme of ['light','dark']){
  await page.goto(url+'?theme='+theme+'&capture&screen=upload');
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>x.decode()))});
  await page.waitForTimeout(140);
  imgs.push((await page.screenshot({clip:{x:0,y:26,width:476,height:277}})).toString('base64'));
 }
 const sheet=await browser.newPage({viewport:{width:952,height:277},deviceScaleFactor:3});
 await sheet.setContent('<style>body{display:flex;margin:0}img{width:476px;height:277px;display:block}</style>'+imgs.map(img=>'<img alt="" src="data:image/png;base64,'+img+'">').join(''));
 await sheet.evaluate(()=>Promise.all([...document.images].map(x=>x.decode())));
 await sheet.screenshot({path:'Status-Bar.png'});
 }finally{await browser.close()}
})()

