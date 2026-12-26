// The camera tile and recents use demo media, never the device library.
const sheet=$('sheet'),scrollArea=$('scroll'),grid=$('grid');
const library=[7,12,17,0,1,2,3,4,20,5,10,6,14,16,15,19,18,9,11,21,8];
const videos={7:'0:09',17:'0:14',20:'0:13'},livePhotos=[5,6,10,11,15,21],limit=10;
const choices=new Set();
let folder='Recents',onlyChosen=false,liveOn=false,popover=null,hintTimer,dragStart=null,dragged=false;
const expanded=()=>sheet.classList.contains('full');
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||opts.has('capture');
function hint(message){
 clearTimeout(hintTimer);$('limit').textContent=message;
 hintTimer=setTimeout(()=>$('limit').textContent='',1850)
}
function popup(id){
 if(popover)$(popover).hidden=true;
 popover=id===popover?null:id;
 if(popover)$(popover).hidden=false;
 $('cover').hidden=!popover;
 $('folder').setAttribute('aria-expanded',popover==='albums');
 $('options').setAttribute('aria-expanded',popover==='moreMenu');
}
function setExpanded(full){
 sheet.classList.toggle('full',full);
 $('grip').setAttribute('aria-expanded',full);
 $('grip').setAttribute('aria-label',full?'Collapse gallery':'Expand gallery');
 if(!full)scrollArea.scrollTop=0;
 updateHead();
}
// Center the visible outline of each numeral in a fixed viewport, so a press
// scales the whole mark around the same point regardless of font side bearings.
const numberCache=new Map(), numberContext=document.createElement('canvas').getContext('2d');
function setNumber(el,value){
 const label=String(value||'');
 if(label===el.textContent)return;
 if(!label){el.replaceChildren();return}
 const header=el.id==='total', key=header+'-'+label;
 if(!numberCache.has(key)){
  const width=header?(label.length===1?12:21):25,height=header?22:25;
  const font=getComputedStyle(el);
  numberContext.font=font.fontWeight+' '+font.fontSize+' '+font.fontFamily;
  const m=numberContext.measureText(label);
  const x=width/2+(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2;
  const y=height/2+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
  const content='<text x="'+x+'" y="'+y+'" fill="currentColor" stroke="none" text-rendering="geometricPrecision">'+label+'</text>';
  numberCache.set(key,svg(content,width,height,'0 0 '+width+' '+height));
 }
 el.innerHTML=numberCache.get(key);
}

// Use noninteractive copies of the grid with graded masks. Keep the actual
// scroll surface and hit targets intact in both WebKit and the film renderer.
const edgeGrids=['soft','mid','deep'].map(level=>{
 const layer=document.createElement('div'), content=document.createElement('div');
 layer.className='edgeBlur '+level;
 layer.setAttribute('aria-hidden','true');layer.inert=true;
 content.className='edgeGrid';
 layer.append(content);sheet.insertBefore(layer,$('fadeTop'));
 return content;
});
function resetEdgeGrids(){
 const samples=document.createDocumentFragment();
 for(const tile of grid.children){
  const sample=document.createElement('div');
  sample.className=tile.id==='camera'?'sampleCamera':'sampleTile';
  for(const node of tile.children)sample.append(node.cloneNode(true));
  samples.append(sample);
 }
 for(const content of edgeGrids)content.replaceChildren(samples.cloneNode(true));
}
function syncEdges(){
 sheet.style.setProperty('--offset',-scrollArea.scrollTop+'px');
 for(const [i,tile] of [...grid.children].entries()){
  if(tile.id==='camera')continue;
  const badge=tile.querySelector('.order');
  for(const content of edgeGrids){
   const sample=content.children[i], mark=sample.lastElementChild;
   const on=tile.getAttribute('aria-pressed')==='true';
   sample.classList.toggle('picked',on);
   setNumber(mark,badge.textContent);
   if(mark.style.transform!==badge.style.transform)mark.style.transform=badge.style.transform;
  }
 }
}


function updateHead(){
 const distance=scrollArea.scrollTop;
 sheet.style.setProperty('--offset',-distance+'px');
 sheet.style.setProperty('--header-alpha',Math.min(1,Math.max(0,(distance-7)/47)));
 sheet.classList.toggle('scrolled',distance>34);
}
function available(){
 if(onlyChosen)return [...choices];
 return library.filter(id=>folder==='Recents'||(folder==='Live Photos'?livePhotos.includes(id):folder==='Videos'?isVideo(id):!isVideo(id)));
}
function drawGrid(){
 grid.replaceChildren();
 if(!onlyChosen&&folder==='Recents'){
  const cam=document.createElement('div');cam.id='camera';
  cam.innerHTML='<img src="'+photos[13]+'" alt="Camera preview" draggable="false">';
  grid.append(cam);
 }
 for(const id of available()){
  const tile=document.createElement('button');
  tile.className='tile';tile.dataset.id=id;tile.setAttribute('aria-label',descriptions[id]);
  const picture=document.createElement('img');picture.alt='';picture.src=photos[id];picture.draggable=false;
  tile.append(picture);
  if(isVideo(id))tile.insertAdjacentHTML('beforeend','<span class="duration">'+videos[id]+'</span>');
  if(livePhotos.includes(id))tile.insertAdjacentHTML('beforeend','<span class="motion">'+icons[liveOn?'motion':'still']+'</span>');
  tile.insertAdjacentHTML('beforeend','<span class="order"></span>');
  tile.onclick=()=>toggleItem(id);
  grid.append(tile);
 }
 resetEdgeGrids();sync();
}
function toggleItem(id){
 const remove=choices.has(id);
 if(remove)choices.delete(id);
 else if(choices.size===limit){hint('Up to 10 items in one album');return}
 else choices.add(id);
 if(onlyChosen){
  if(!choices.size)onlyChosen=false;
  drawGrid();
 }else sync();
}
function sync(){
 const ids=[...choices],n=ids.length;
 sheet.classList.toggle('hasItems',n>0);
 $('sendBar').inert=!n;$('dock').inert=!!n;
 $('chosen').hidden=$('actions').hidden=!n;
 $('chosen').setAttribute('aria-pressed',onlyChosen);
 $('chosen').setAttribute('aria-label',onlyChosen?'Show gallery':'Show '+n+' selected');
 $('folderName').textContent=onlyChosen?'Selected':folder;
 $('live').hidden=!ids.some(id=>livePhotos.includes(id));
 $('live').setAttribute('aria-pressed',liveOn);
 $('live').innerHTML=icons[liveOn?'motion':'still'];
 const count=$('total');
 if(count.textContent!==String(n)&&!reduced())count.animate([{opacity:.55},{opacity:1}],{duration:140});
 setNumber(count,n);
 for(const tile of grid.querySelectorAll('.tile')){
  const order=ids.indexOf(Number(tile.dataset.id))+1;
  const badge=tile.querySelector('.order');
  if(order&&!badge.textContent&&!reduced())badge.animate([{scale:'.7'},{scale:'1.1',offset:.65},{scale:'1'}],{duration:210});
  setNumber(badge,order);
  tile.setAttribute('aria-pressed',String(!!order));
  tile.setAttribute('aria-label',descriptions[tile.dataset.id]+(order?', selected '+order:''));
 }
 syncEdges();
}
function openPicker(initial=[]){
 shade(false);
 $('chat').inert=true;lift.inert=true;
 $('media').inert=false;
 choices.clear();initial.forEach(id=>choices.add(id));
 onlyChosen=liveOn=false;folder='Recents';$('caption').value='';
 $('limit').textContent='';$('tabs').scrollLeft=0;
 setExpanded(false);drawGrid();
 phone.classList.add('browsing');
 $('shortcut').textContent='Cancel menu';
}
function closePicker(){
 popup(null);phone.classList.remove('browsing');
 $('media').inert=true;$('chat').inert=false;lift.inert=!album.length;
 $('shortcut').textContent=album.length?'Gallery':'Cancel menu';
}
function escapePicker(){
 if(popover)popup(null);
 else if(onlyChosen)$('chosen').click();
 else if(expanded())setExpanded(false);
 else closePicker();
}
$('attach').onclick=()=>openPicker();
$('close').onclick=$('dim').onclick=closePicker;
$('grip').onclick=()=>{if(!dragged)setExpanded(!expanded())};
$('galleryTab').onclick=()=>{folder='Recents';drawGrid();setExpanded(!expanded())};
$('chosen').onclick=()=>{onlyChosen=!onlyChosen;scrollArea.scrollTop=0;drawGrid()};
$('folder').onclick=()=>popup('albums');
$('cover').onclick=()=>popup(null);
$('options').onclick=()=>popup('moreMenu');
$('live').onclick=()=>{liveOn=!liveOn;drawGrid()};
$('emoji').onclick=()=>popup('emojiList');
for(const symbol of ['❤️','😍','✨','🌊','🇮🇹','☀️']){
 const b=document.createElement('button');b.textContent=symbol;
 b.onclick=()=>{const c=$('caption');c.value=(c.value+symbol).slice(0,100);popup(null)};
 $('emojiList').append(b);
}
for(const button of $('albums').children){
 button.onclick=()=>{onlyChosen=false;folder=button.textContent;scrollArea.scrollTop=0;popup(null);drawGrid()}
}
$('pickRest').onclick=()=>{
 onlyChosen=false;
 for(const id of available()){if(choices.size===limit){hint('Up to 10 items in one album');break}choices.add(id)}
 popup(null);drawGrid()
};
$('unpick').onclick=()=>{choices.clear();onlyChosen=false;popup(null);drawGrid()};
$('sendBar').onsubmit=e=>{
 e.preventDefault();if(!choices.size)return;
 const ids=[...choices];
 closePicker();startAlbum(ids,$('caption').value.trim());
 if(!reduced())lift.animate([{opacity:0,transform:'translateY(38px) scale(.91)'},{opacity:1,transform:'none'}],{duration:380,easing:'cubic-bezier(.2,.8,.2,1)'});
};
scrollArea.addEventListener('scroll',()=>{
 if(scrollArea.scrollTop>2&&!expanded()&&has('browsing'))setExpanded(true);
 updateHead();
},{passive:true});
scrollArea.addEventListener('wheel',e=>{
 if(e.deltaY>0&&!expanded()){
  e.preventDefault();setExpanded(true);
 }else if(e.deltaY<0&&expanded()&&scrollArea.scrollTop<=0)setExpanded(false);
},{passive:false});
$('tabs').addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){$('tabs').scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});
$('sheetNav').onpointerdown=e=>{
 dragged=false;
 if(e.target.closest('button:not(#grip)'))return;
 dragStart=e.clientY;
 e.target.setPointerCapture(e.pointerId);
};
$('sheetNav').onpointerup=e=>{
 if(dragStart===null)return;
 const dy=(e.clientY-dragStart)*402/phone.getBoundingClientRect().width;
 dragStart=null;dragged=Math.abs(dy)>18;
 if(dy < -18)setExpanded(true);
 if(dy>18){if(expanded())setExpanded(false);else if(dy>60)closePicker()}
};
$('sheetNav').onpointercancel=()=>{dragStart=null};
function start(screen){
 startAlbum([], '',true);
 if(screen==='chat')return;
 if(['upload','menu','selection','single','canceled'].includes(screen)){
  startAlbum(preset,'',true);
  if(screen==='menu'||screen==='selection')openMenu(5);
  if(screen==='selection')pick(true);
  if(screen==='single')cancel([5]);
  if(screen==='canceled')cancel(album.slice());
  return;
 }
 openPicker(screen==='expanded'?preset:screen==='chosen'?[0,1,2]:[]);
 if(screen==='expanded'){setExpanded(true);scrollArea.scrollTop=64;updateHead()}
}
start(opts.get('screen')||'picker');
