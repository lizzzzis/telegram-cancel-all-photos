// Seekable 60 fps scene. All dimensions below are in 402 × 874 screen points.
// This script runs after the offline interactive prototype has initialized.
(() => {
 const light=document.documentElement.dataset.theme==='light';
 const sat=x=>Math.min(1,Math.max(0,x)), lerp=(a,b,k)=>a+(b-a)*k;
 const smooth=x=>(x=sat(x),x*x*(3-2*x));
 const travel=x=>(x=sat(x),x*x*x*(10+x*(6*x-15)));
 const px=n=>n+'px';
 const css=(x,v)=>Object.assign(x.style,v);
 const show=(el,a)=>{el.style.opacity=sat(a);el.style.visibility=a>.0001?'visible':'hidden'};
 const center=el=>{const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]};
 const targets=[97,114,130,146,208,226];
 const x6=[0,151,0,151,0,151],y6=[0,0,188,188,376,376];
 const goal6=i=>[x6[i],y6[i],150+(i%2),i<4?187:167];
 const style=document.createElement('style');document.head.append(style);
 style.textContent=[
  'body{background:'+(light?'#e6effc':'#101520')+'!important} #stage{top:0;left:0} #frame,#phone::after{display:none} #phone{border-radius:0}',
  '#sheet.full{bottom:var(--bottom)!important;top:var(--top)!important}',
  '#lift{z-index:7;transform-origin:50% 56%} #lift::after{opacity:var(--tail);background:var(--end,#251c18)}',
  '#pics{display:block;width:100%;height:100%;background:transparent}#pics button{position:absolute;}',
  '#pics button img{pointer-events:none} #pics .progress{isolation:isolate} #pics svg.track{inset:0}',
  '#menu{transform-origin:78% 0;} #shade{pointer-events:none} #scroll{overflow:hidden}',
  '#grid{padding-bottom:0}#status{opacity:1} #sheetNav .frost{-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}',
  '#media{transition:none}#lift .stamp{z-index:3}'
 ].join('\n');
 startAlbum(preset,'',true);openPicker(preset);
 const day=thread.lastElementChild;
 day.style.display='flex';
 const media=$('media'),dock=$('dock'),bar=$('sendBar'),nav=$('sheetNav'),badge=$('chosen'),more=$('actions');
 const tiles=preset.map(i=>document.querySelector('.tile[data-id="'+i+'"]'));
 const cells=[...pics.children];
 const dial=svg(cross,26,26,undefined,1.22)+'<svg class="track" viewBox="0 0 32 32" width="32" height="32"><circle cx="16" cy="16" r="13.8" fill="none" stroke="white" stroke-width="1.5" stroke-linecap="round"/></svg>';
 const stamp=lift.querySelector('.stamp');
 const lowerPhoto=cells[4].cloneNode(true);lowerPhoto.lastElementChild.remove();pics.append(lowerPhoto);
 cells.forEach(c=>{const el=c.lastElementChild;el.innerHTML=dial+svg(tick,24,24,undefined,1.6);css(el.lastElementChild,{position:'absolute'});});
 $('all').lastElementChild.textContent='Cancel All 5 Photos';
 $('selectAll').lastElementChild.textContent='Select All 5 Items';
 $('all').hidden=$('selectAll').hidden=false;
 sheet.classList.remove('hasItems');sheet.classList.add('full');
 const shots=[];
 function film(f){
  const k=(a,b)=>smooth((f-a)/(b-a)), glide=(a,b)=>travel((f-a)/(b-a));
  const beat=(p,l=4,r=7)=>k(p-l,p)*(1-k(p,p+r));
  const sheetIn=1-Math.pow(1-sat((f-43)/37),3.7);
  const expanded=glide(159,194), out=glide(263,297);
  const layout5=glide(444,478);
  const hold=k(577,589)*(1-k(610,624)), liftUp=glide(609,639);
  const cancel=glide(748,782), remove=k(749,770);
  const shadeAlpha=k(609,628)*(1-k(750,779)), menuAlpha=k(614,630)*(1-k(748,761));
  const enter=k(97,111), last=k(226,239);
  $('attach').style.transform='scale('+(1-.075*beat(43))+')';
  css($('dim'),{opacity:(light?.22:.43)*sheetIn*(1-out)});
  media.style.display=f>43&&f<298?'block':'none';
  const w=392+10*expanded, edge=(402-w)/2, cell=(w-2)/3, bottom=5-5*expanded;
  const top=lerp(291,64,expanded), gap=15+expanded, gridY=lerp(66,11,expanded);
  const translation=606*(1-sheetIn)+844*out;
  if(f>43&&f<299){
   sheet.style.setProperty('--bottom',px(bottom));sheet.style.setProperty('--top',px(top));
   sheet.style.setProperty('--edge',px(edge));sheet.style.setProperty('--cell',px(cell));
   sheet.style.setProperty('--gutter',px(gap));sheet.style.setProperty('--bar',px(gap));
   sheet.style.setProperty('--nav',px(66+9*expanded));
   css(sheet,{transform:'translateY('+px(translation)+')',borderRadius:'38px 38px '+px(57+5*expanded)+' '+px(57+5*expanded)});
   sheet.style.setProperty('--grid-top',px(gridY));
   const contrast=k(169,182);
   sheet.classList.toggle('scrolled',contrast>.53);
   sheet.style.setProperty('--header-alpha',contrast);
   // The picker inherits its label colour from the sheet until it scrolls over photos.
   const chosen=targets.filter(t=>f>=t).length;
   tiles.forEach((tile,i)=>{
     const order=tile.querySelector('.order'), t=targets[i];
     const scale=1-.19*beat(t)+.1*beat(t+5,4,8);
     tile.setAttribute('aria-pressed',String(f>=t));setNumber(order,f>=t?i+1:0);
     order.style.transform='scale('+scale+')';
     tile.style.opacity=1;
   });
   syncEdges();
   const previousTap=targets[Math.max(0,chosen-1)];
   setNumber($('total'),chosen||1);
   $('total').style.opacity=.55+.45*k(previousTap,previousTap+8);
   [badge,more].forEach(el=>{show(el,enter);el.style.transform='scale('+(0.72+enter*.28)+')'});
   $('live').hidden=false;
   more.style.width=px(44+44*last);
   $('options').style.position='absolute';$('options').style.right='0';
   $('live').style.position='absolute';$('live').style.left='0';
   show($('live'),last);$('live').style.transform='scale('+(.75+last*.25)+')';
   show(dock,1-k(97,106));show(bar,k(101,114));
   css(dock,{bottom:'17px',transform:'translateX(-50%) translateY('+px(22*enter)+') scale('+(1-.12*enter)+')'});
   css(bar,{bottom:px(23+5*expanded),translate:'none',scale:'1',transform:'translateX(-50%) translateY('+px(17*(1-enter))+') scale('+(.94+.06*enter)+')'});
   $('send').style.transform='scale('+(1-.10*beat(263))+')';
  }
  // Old chat history scrolls by the exact size occupied by the album and day divider.
  const h=lerp(543,310,layout5);
  const pushed=glide(268,312)*(1-cancel);
  thread.style.bottom=px(48+(h+43)*pushed);
  show(day,pushed);
  // Keep the text above the final message in its initial position at the seam.
  day.style.display='flex';
  const arrivalY=(h+43)*(1-glide(268,312));
  const atRest=790;
  const menuY=874-30-menu.offsetHeight;
  const liftY=lerp(atRest,menuY-9,liftUp)-h+arrivalY;
  show(lift,f>=264?1-remove:0);
  lift.style.zIndex='7';
  lift.style.clipPath=arrivalY>0?'inset(0 -8px '+px(arrivalY)+' 0 round 14px)':'none';
  css(lift,{left:'89px',top:px(liftY),bottom:'auto',height:px(h),width:'302px',right:'auto',
   transform:'translateY('+px(10*remove)+') scale('+(1-.024*hold-.092*remove)+')'});
  lift.style.setProperty('--tail',String(k(306,312)));
  lift.style.setProperty('--end',layout5>.55?'#7b6254':'#332324');
  pics.style.overflow='hidden';
  if(!light)pics.style.backgroundColor='#11151d';
  show(stamp,k(305,312)*(1-.96*beat(458,17,20)));
  if(f>=264&&f<773){
    // The disappearing row is clipped as a third column opens at the right.
    const extraH=Math.max(0,167-270*layout5);
    const middleH=h-188-Math.max(0,extraH+1-layout5);
    const front=k(455,475), third=101*front;
    const leftW=150-50*front, rightW=301-third-leftW;
    css(lowerPhoto,{left:'0',top:px(h-extraH),width:px(150+152*k(441,458)),height:px(Math.max(1,extraH)),opacity:+(extraH>0),zIndex:0});
    const boxes=[goal6(0),goal6(1),[0,188,leftW,middleH],[leftW+1,188,rightW,middleH],
                          [303-third,188,100,middleH],[151+151*k(441,458),h-extraH,151,Math.max(1,extraH)]];
    cells.forEach((c,i)=>{
     const box=boxes[i], loss=i===5?k(441,455):0;
     if(i===4&&f<456){box[0]=0;box[1]=h-extraH;box[2]=150+152*k(441,458);box[3]=Math.max(1,extraH);}
     css(c,{left:px(box[0]),top:px(box[1]),width:px(box[2]),height:px(box[3]),borderRadius:0,opacity:1-loss,zIndex:i===5?'2':'1'});
     const ring=c.lastElementChild, arc=ring.children[1], startAt=[293,312,357,387,434,484][i];
     const fraction=sat((Math.min(618,f)-startAt)/[93,125,175,273,308,340][i]);
     const ready=smooth((Math.min(618,f)-startAt-[93,125,175,273,308,340][i])/9);
     const arrival=k(285+i,296+i)*(i===4?1-beat(456,11,16):1);
     css(ring,{opacity:arrival,transform:'scale('+(.72+.28*arrival-(i===5?.12*beat(440):0))+')'});
     arc.style.setProperty('transform','rotate('+(Math.min(618,f)*2.7+i*47)+'deg)','important');
     arc.firstElementChild.setAttribute('stroke-dasharray',(fraction*86.7)+' 90');
     arc.style.opacity=(fraction>0?1:0)*(1-ready);
     ring.children[0].style.opacity=1-ready;
     ring.lastElementChild.style.opacity=ready;
    });
  }
  // Present the original context menu over a frosted chat, then dismiss the five as one object.
  show($('shade'),shadeAlpha);
  $('chat').style.transform=shadeAlpha?'scale('+(1+.035*shadeAlpha)+')':'none';
  $('status').style.opacity=1-shadeAlpha;
  show(menu,menuAlpha);
  const appear=k(613,635);
  menu.style.transform='translateY('+px(-12*(1-appear)-6*remove)+') scale('+(.92+appear*.08-.05*remove)+')';
  $('all').style.background='rgba('+(light?'18,18,32,':'255,255,255,')+(light?.078:.102)*beat(747,6,6)+')';
 }
 const hit=(t,el,r,lead=24,release=13,held=0,dx=0,dy=0)=>{
   film(t);const xy=center(el);
   shots.push([t,...xy,r,lead,release,held,dx,dy]);
 };
 hit(43,$('attach'),.75,30,14);
 tiles.forEach((el,i)=>hit(targets[i],el.querySelector('.order'),.438,9,7));
 shots.push([160,62,653,.56,7,8,30,0,-253]);
 hit(263,$('send'),.735,21,12);
 hit(440,cells[5].lastElementChild,.72,30,14);
 hit(580,cells[4],.76,25,15,30);
 hit(747,$('all'),.91,15,13);
 film(0);
 window.layoutFilm=film;
 window.contacts=shots.sort((a,b)=>a[0]-b[0]);
})();
