// Local demo. Uploads are simulated and never leave the browser.
const preset=[0,1,2,3,4,5];
let album=[],selected=new Set(),target=5,held=false,holdTime;
let sent=false,elapsed=0,autoUpload=false,caption='',pressed=false;
const phone=$('phone'),pics=$('pics'),menu=$('menu'),lift=$('lift'),thread=$('thread');
const has=x=>phone.classList.contains(x);

const doc=document.documentElement;
const opts=new URLSearchParams(location.search);
const systemTheme=matchMedia('(prefers-color-scheme: dark)');
let fixed=opts.get('theme');
if(opts.has('capture'))doc.dataset.export='true';
function setAppearance(value){
 const dark=value==='dark';
 doc.dataset.theme=dark?'dark':'light';
 document.querySelector('meta[name=theme-color]').content=dark?'#121e34':'#e6effc';
 $('modeName').textContent=dark?'Light Mode':'Dark Mode';
 $('modeIcon').innerHTML=dark?svg('<circle cx="12" cy="12" r="4.3"/>'+p('M12 1v2.5m0 17V23M1 12h2.5m17 0H23M4.3 4.3l1.8 1.8m11.8 11.8 1.8 1.8M4.3 19.7l1.8-1.8M17.9 6.1l1.8-1.8'),18):svg(p('M20.9 14.5A9.2 9.2 0 0 1 9.5 3.1a9.3 9.3 0 1 0 11.4 11.4Z'),18);
}
function toggleAppearance(){fixed=doc.dataset.theme==='dark'?'light':'dark';setAppearance(fixed)}
$('mode').onclick=toggleAppearance;
addEventListener('keydown',e=>{if(e.target.tagName!=='INPUT'&&e.key.toLowerCase()==='d'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat)toggleAppearance()});
systemTheme.addEventListener('change',e=>{if(!fixed)setAppearance(e.matches?'dark':'light')});
setAppearance(fixed||(systemTheme.matches?'dark':'light'));

function fit(){
 let m=Math.min(innerWidth,innerHeight),pad=m<560?36:78;
 let z=Math.max(.2,Math.min((innerWidth-pad)/402,(innerHeight-54)/958,1.52));
 $('stage').style.setProperty('--z',z);
 $('stage').style.marginTop=(-63*z)+'px'
}
window.addEventListener('resize',fit);fit()

function albumLayout(n){
 // Two wide rows above smaller cells for asymmetric albums.
 const rows = [[],[373],[187],[153,150],[187,187],[187,122],[187,187,167],[154,154,120],[154,120,120],[123,123,123],[143,143,120,120]][n];
 const spans = [[],[6],[3,3],[3,3,3],[3,3,3,3],[3,3,2,2,2],[3,3,3,3,3,3],
 [3,3,3,3,2,2,2],[3,3,2,2,2,2,2,2],[2,2,2,2,2,2,2,2,2],[3,3,3,3,2,2,2,2,2,2]][n];
 pics.style.gridTemplateColumns='repeat(6, minmax(0, 1fr))';
 pics.style.gridTemplateRows=rows.map(x=>x+'px').join(' ');
 return spans;
}
function shade(on){
 phone.classList.toggle('open',on);
 menu.inert=!on;
 const n=album.length;
 const kind=album.some(isVideo)?'Items':'Photos';
 $('one').lastElementChild.textContent=n===1?'Cancel Sending':isVideo(target)?'Cancel This Video':'Cancel This Photo';
 $('all').hidden=$('selectAll').hidden=n<=1;
 $('all').lastElementChild.textContent='Cancel All '+n+' '+kind;
 $('selectAll').lastElementChild.textContent='Select All '+n+' Items';
 lift.style.setProperty('--rise',(menu.offsetHeight+39-84)+'px');
 $('shortcut').textContent=on||n?'Gallery':'Cancel menu';
 $('attach').disabled=on;
}
const isVideo=id=>[7,17,20].includes(id);
function updateControls(){
 const n=album.length;
 if(!n||has('picking'))return;
 const duration=11000+n*1800;
 sent=elapsed>=duration;
 if(sent)autoUpload=false;
 for(const [i,tile] of [...pics.children].entries()){
  const el=tile.lastElementChild;
  const fraction=Math.min(1,Math.max(0,elapsed/duration*(n+1)-i*.95)/Math.max(2,n+1-(n-1)*.95));
  // A file can be ready but still waiting for its album to finish.
  const done=fraction>=1||sent;
  const state=done?'ready':'pending';
  if(el.dataset.state!==state){
   el.dataset.state=state;
   el.innerHTML=done?svg(tick,24,24,undefined,1.7):svg(cross,26,26,undefined,1.2)+'<svg class="track" viewBox="0 0 32 32" width="32" height="32"><circle cx="16" cy="16" r="13.8" fill="none" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="0 90"/></svg>';
  }
  el.classList.toggle('finished',sent);
  if(!done){
   const ring=el.querySelector('circle');ring.style.visibility=fraction>0?'visible':'hidden';
   ring.setAttribute('stroke-dasharray',(fraction*86)+' 90');
  }
  tile.disabled=sent;
 }
 const current=sent?'sent':'upload';
 const time=lift.querySelector('.stamp');
 if(time.dataset.state!==current){time.dataset.state=current;time.innerHTML='11:54 '+(sent?svg(tick,20):icons.clock)}
}
function layout(){
 const n=album.length;
 lift.classList.toggle('gone',!n);
 lift.inert=!n;
 thread.lastElementChild.style.display=n?'flex':'none';
 pics.replaceChildren();
 if(n){
  const spans=albumLayout(n);
  $('sentCaption').textContent=caption;
  $('sentCaption').hidden=!caption;
  album.forEach((id,i)=>{
   const a=document.createElement('button');
   a.dataset.id=id;
   a.setAttribute('aria-label',descriptions[id]+' · options');
   a.style.gridColumn='span '+spans[i];
   if(n===3 && !i)a.style.gridRow='span 2';
   const image=document.createElement('img');image.alt=descriptions[id];image.src=photos[id];image.draggable=false;
   const control=document.createElement('span');control.className='progress';
   if(has('picking')){
    a.setAttribute('aria-pressed',selected.has(id));control.innerHTML=selected.has(id)?svg(tick,21,21,undefined,2.4):'';
   }
   a.append(image,control);
   a.oncontextmenu=e=>{e.preventDefault();if(!has('picking'))openMenu(id)};
   a.onpointerdown=e=>{
    held=false;pressed=true;
    clearTimeout(holdTime);
    if(!has('open')&&!has('picking'))holdTime=setTimeout(()=>{held=true;pressed=false;openMenu(id)},380)
   };
   a.onpointerup=a.onpointercancel=a.onpointerleave=()=>{clearTimeout(holdTime);pressed=false};
   a.onclick=e=>{
    if(held){held=false;return}
    if(has('picking')){selected.has(id)?selected.delete(id):selected.add(id);layout();return}
    if(has('open')){shade(false);return}
    if(e.detail&&control.dataset.state==='pending'){
     const r=a.getBoundingClientRect(),s=r.width/a.offsetWidth;
     if(Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)<20*s){cancel([id]);return}
    }
    openMenu(id)
   };
   pics.append(a)
  });
  updateControls();
  if(n===10&&caption)pics.style.gridTemplateRows="116px 116px 108px 108px";
  if(n===6&&caption)pics.style.gridTemplateRows='154px 154px 144px';
 }
 $('count').textContent=selected.size+' Selected';
 $('remove').disabled=!selected.size;
 positionThread();
}
function positionThread(){
 thread.style.bottom=(album.length?lift.offsetHeight+91:84)+'px'
}
function openMenu(id){
 if(!album.includes(id)||sent||has('browsing'))return;
 target=id; shade(true);positionThread();
}
function pick(all){
 shade(false);selected=new Set(all?album:[target]);phone.classList.add('picking');layout()
}
function cancel(ids){
 if(!ids.length)return;
 const progress=elapsed/(11000+album.length*1800);

 album=album.filter(n=>!ids.includes(n));
 if(!album.length)autoUpload=false;
 elapsed=progress*(11000+album.length*1800);
 phone.classList.remove('picking');selected.clear();
 shade(false);
 const old=Object.fromEntries([...pics.children].map(c=>[c.dataset.id,[c.offsetLeft,c.offsetTop,c.offsetWidth,c.offsetHeight]]));
 layout();
 if(album.length&&!opts.has('capture')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  for(const c of pics.children){
   const b=old[c.dataset.id];
   if(!b)continue;
   c.animate([{transformOrigin:'0 0',transform:'translate('+(b[0]-c.offsetLeft)+'px,'+(b[1]-c.offsetTop)+'px) scale('+(b[2]/c.offsetWidth)+','+(b[3]/c.offsetHeight)+')'},{transformOrigin:'0 0',transform:'none'}],{duration:285,easing:'cubic-bezier(.22,.7,.27,1)'})
  }
 }
}

function startAlbum(ids,text='',preview=false){
 phone.classList.remove('picking');selected.clear();
 album=ids.slice();caption=text;sent=false;autoUpload=!preview;held=pressed=false;clearTimeout(holdTime);
 elapsed=preview?0.48*(11000+album.length*1800):50;
 target=album[album.length-1];
 shade(false);layout();
}
function jump(){
 if(has('browsing')||!album.length){closePicker();startAlbum(preset,'',true);openMenu(5)}
 else {startAlbum([],'',true);openPicker()}
}
// On touchscreens a synthetic click lands under the finger *after* the album lifts.
// A long press must only present the menu, never invoke the action that moved under it.
pics.addEventListener('touchend',e=>{
 if(held&&has('open')){e.preventDefault();held=false}
},{passive:false});
$('shade').onclick=()=>shade(false);
$('one').onclick=()=>cancel([target]);
$('all').onclick=()=>cancel(album.slice());
$('repeat').onclick=jump;
$('select').onclick=()=>pick(false);
$('selectAll').onclick=()=>pick(true);
$('remove').onclick=()=>cancel([...selected]);
$('done').onclick=()=>{selected.clear();phone.classList.remove('picking');layout()};
addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(has('browsing'))escapePicker();
  else if(has('picking'))$('done').click();
  else shade(false);
 }
 if(e.target.tagName!=='INPUT'&&e.key.toLowerCase()==='r'&&!e.metaKey&&!e.ctrlKey)jump()
});
setInterval(()=>{
 if(!autoUpload||!album.length||document.hidden||pressed||has('open')||has('picking')||has('browsing'))return;
 elapsed+=120;updateControls()
},120);

