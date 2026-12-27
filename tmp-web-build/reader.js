// 全部内容均在页面中。浏览器脚本负责目录、进度、搜索与图片浏览。
(() => {
'use strict';
const $ = (q, el=document) => el.querySelector(q);
const $$ = (q, el=document) => Array.from(el.querySelectorAll(q));
const root = document.documentElement, body = document.body;
const get = k => {try {return localStorage.getItem('android-guide.'+k)} catch {return null}};
const save = (k,v) => {try {localStorage.setItem('android-guide.'+k,v)} catch {}};
const byId = id => document.getElementById(id);
const visibleDialog = () => $('dialog[open]');
function openBox(dialog){
  setDrawer(false);
  showFonts(false);
  if (!dialog.open) dialog.showModal();
}
$$('.close').forEach(b => b.onclick=()=>b.closest('dialog').close());
$$('dialog').forEach(d => {
  d.addEventListener('click',e=>{
    if (e.target.closest('a[href^="#"]')) d.close();
    if (e.target!==d) return;
    const r=d.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) d.close();
  });
});
$('#show-guide').onclick=()=>openBox($('#guide'));

// 显示设置
const theme=$('#theme'), choices=$('#choices'), sizeBtn=$('#typesize');
function themeTitle(){
  const title=root.dataset.mode==='dark'?'切换浅色模式':'切换深色模式';
  theme.title=title;
  theme.setAttribute('aria-label',title);
}
themeTitle();
theme.onclick=()=>{
  root.dataset.mode=root.dataset.mode==='dark'?'light':'dark';
  themeTitle();
  save('mode',root.dataset.mode);
};
function showFonts(on){
  sizeBtn.setAttribute('aria-expanded',String(on));
  choices.hidden=!on;
  $$('[data-size]',choices).forEach(b=>{
    b.setAttribute('aria-pressed',String(b.dataset.size+'px'===getComputedStyle(root).getPropertyValue('--size').trim()));
  });
}
sizeBtn.onclick=()=>showFonts(choices.hidden);
choices.onclick=e=>{
  const btn=e.target.closest('[data-size]');
  if(!btn) return;
  const top=byId(activeId);
  const y=top?.getBoundingClientRect().top;
  root.style.setProperty('--size',btn.dataset.size+'px');
  if(top && y<0) window.scrollBy(0,top.getBoundingClientRect().top-y);
  save('size',btn.dataset.size);
  showFonts(true);
};
document.addEventListener('click',e=>{
  if(!choices.hidden&&!e.target.closest('.font-settings')) showFonts(false);
});

// 目录与当前位置
const side=$('#sidebar'), toc=$('.toc'), drawer=$('#drawer');
const small=matchMedia('(max-width:980px)');
drawer.setAttribute('aria-controls','sidebar');
function setDrawer(show){
  body.classList.toggle('nav-open',show);
  drawer.setAttribute('aria-expanded',String(show));
  for (const el of [$('.bar'),$('main'),$('#back-top')]) el.inert=show;
  if(show){
    $('#hide-nav').focus({preventScroll:true});
    requestAnimationFrame(()=>videos.reading()?revealNav($('.current',toc)):videos.revealVideo());
  }
}
function closeDrawer(){
  setDrawer(false);
  drawer.focus({preventScroll:true});
}
drawer.onclick=()=>setDrawer(true);
$('#hide-nav').onclick=$('.shade').onclick=closeDrawer;
small.addEventListener('change',()=>setDrawer(false));
$('#fold').onclick=()=>{
  body.classList.add('folded');
  $('#unfold').focus({preventScroll:true});
};
$('#unfold').onclick=()=>{
  body.classList.remove('folded');
  $('#fold').focus({preventScroll:true});
  if(videos.reading())revealNav($('.current',toc));else videos.revealVideo();
};
function toggleGroup(group,on){
  group.classList.toggle('open',on);
  $('.disclose',group).setAttribute('aria-expanded',String(on));
}
function revealNav(link){
  if(!link) return;
  const r=link.getBoundingClientRect(),zone=toc.getBoundingClientRect();
  if(r.top<zone.top+5 || r.bottom>zone.bottom-6)
    toc.scrollTop+=r.top-zone.top-(zone.height-r.height)/2;
}
toc.addEventListener('click',e=>{
  const btn=e.target.closest('.disclose');
  if(btn){
    const group=btn.closest('.group');
    toggleGroup(group,!group.classList.contains('open'));
    return;
  }
  const link=e.target.closest('a');
  if(!link) return;
  const group=link.closest('.group');
  if(group)toggleGroup(group,true);
  setDrawer(false);
});
$$('.route-table tbody tr').forEach(tr=>{
  tr.onclick=e=>{
    if(!e.target.closest('a')&&!String(getSelection())) $('a',tr).click();
  };
});
const stops=$$('#route,.stage,.lesson'), line=$('.reading-line'), up=$('#back-top');
const nav=new Map($$('[data-nav]').map(el=>[el.dataset.nav, el]));
let activeId, ticking=false;
function highlight(id){
  if(activeId===id) return;
  const previous=nav.get(activeId), link=nav.get(id);
  if(previous){
    previous.classList.remove('current');
    previous.removeAttribute('aria-current');
  }
  const oldGroup=previous?.closest('.group'), group=link.closest('.group');
  if(oldGroup!==group){
    oldGroup?.classList.remove('active');
    if(oldGroup) toggleGroup(oldGroup,false);
    group?.classList.add('active');
  }
  if(group)toggleGroup(group,true);
  link.classList.add('current');
  link.setAttribute('aria-current','location');
  activeId=id;
  revealNav(link);
  if(/^l\d+$/.test(id)){
    save('where',id);
    setBegin(id);
  }
}
function onRead(){
  ticking=false;
  const offset=$('.bar').offsetHeight+48;
  let left=0,right=stops.length;
  while(left<right){
    const mid=(left+right)>>1;
    if(stops[mid].getBoundingClientRect().top<=offset) left=mid+1;
    else right=mid;
  }
  highlight(stops[Math.max(0,left-1)].id);
  up.classList.toggle('shown',scrollY>innerHeight*.75);
  line.style.transform='scaleX('+Math.min(1,scrollY/Math.max(1,root.scrollHeight-innerHeight))+')';
}
function scheduleRead(){
  if(!ticking){ticking=true;requestAnimationFrame(onRead)}
}
window.addEventListener('scroll',scheduleRead,{passive:true});
window.addEventListener('resize',scheduleRead);
window.addEventListener('hashchange',scheduleRead);
window.addEventListener('load',scheduleRead);
new ResizeObserver(scheduleRead).observe($('main'));
up.onclick=()=>$('.brand').click();

// 用户主动标为已学。滚过某课只记录上次读到的课次。
const begin=$('#begin');
let finished=new Set();
try {
  const data=JSON.parse(get('learned'));
  if(Array.isArray(data)) finished=new Set(data.filter(id=>/^l\d+$/.test(id)&&nav.has(id)));
}catch {}
function setBegin(id){
  if(!id||!nav.has(id)||!/^l\d+$/.test(id))return;
  if(finished.has(id)){
    const next=stops.find(s=>s.classList.contains('lesson')&&+s.id.slice(1)>+id.slice(1)&&!finished.has(s.id));
    const pending=next||$('.lesson:not(.complete)');
    id=pending?.id||'review';
  }
  begin.href='#'+id;
  begin.firstChild.nodeValue=id==='review'?'综合自测 ':'继续学习 ';
  begin.title=nav.get(id).textContent.trim();
}
function renderProgress(){
  for(const el of $$('.lesson')){
    const done=finished.has(el.id), btn=$('.learned',el);
    btn.setAttribute('aria-pressed',String(done));
    $('span',btn).textContent=done?'已学完':'标记已学';
    btn.title=done?'取消已学标记':'将本课标记为已学';
    el.classList.toggle('complete',done);
    nav.get(el.id).classList.toggle('done',done);
  }
  $('#done').textContent=finished.size;
  $('progress').value=finished.size;
}
renderProgress();
setBegin(get('where'));
$$('.learned').forEach(btn=>btn.onclick=()=>{
  const id=btn.closest('.lesson').id;
  if(finished.has(id))finished.delete(id);else finished.add(id);
  save('learned',JSON.stringify([...finished]));
  renderProgress();
  setBegin(id);
});
$$('.copy').forEach(btn=>btn.onclick=async()=>{
  const code=$('code',btn.parentElement), label=$('span',btn);
  try{
    await navigator.clipboard.writeText(code.textContent);
    label.textContent='已复制';
  }catch{
    let r=document.createRange(),s=getSelection();
    r.selectNodeContents(code);s.removeAllRanges();s.addRange(r);
    label.textContent=document.execCommand('copy')?'已复制':'已选中';
  }
  setTimeout(()=>label.textContent='复制',1700);
});
scheduleRead();

// 本地全文检索。按小节返回最贴近关键词的一处命中。
const finder=$('#finder'), term=$('#term'), listing=$('#results'), status=$('#result-status');
let index, searchRows=[], selected=0;
const norm=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
const videos=setupCourseVideo({$, $$, byId, get, save, setDrawer, revealNav, norm});
let scope='all';
function setScope(value){
  scope=value;
  for(const b of $$('#search-scope button'))b.setAttribute('aria-pressed',String(b.dataset.scope===value));
  drawResults();
}
$('#search-scope').onclick=e=>{
  const b=e.target.closest('button');
  if(b){setScope(b.dataset.scope);term.focus()}
};
function buildIndex(){
  const chunks=[];
  let current;
  for(const el of $$('.stage :is(h2,h3,h4,h5,p,li,tr,pre,figcaption,img)')){
    if(el.matches('h2,h3,h4,h5')){
      const title=el.textContent.trim();
      const target=el.id||el.closest('[id]').id;
      const owner=el.closest('article,.stage');
      const label=owner.matches('article')?$('h3',owner).textContent:$('h2',owner).textContent;
      current={target,title,label,items:[]};
      chunks.push(current);
    }else if(current&&!el.matches('.return,.local-links,li:has(p)')){
      const text=(el.alt||el.textContent).replace(/\s+/g,' ').trim();
      if(text) current.items.push({el,text,raw:norm(text)});
    }
  }
  return chunks;
}
function appendMatch(box,s,q){
  let pos=q?norm(s).indexOf(q):-1;
  if(pos<0){box.textContent=s;return}
  const mark=document.createElement('mark');
  mark.textContent=s.slice(pos,pos+q.length);
  box.append(s.slice(0,pos),mark,s.slice(pos+q.length));
}
function drawResults(){
  const q=norm(term.value);
  selected=0;
  listing.replaceChildren();
  if(!q){
    status.textContent='常用入口';
    searchRows=$$('.subject').map(a=>({title:a.textContent.trim(),target:a.hash.slice(1)}));
    searchRows.push({title:'综合面试与自测',target:'review'});
    if(scope==='video'){
      searchRows=videos.results('');
      status.textContent='全部 51 集视频';
    }
  }else{
    index||=buildIndex();
    searchRows=[];
    for(const s of scope==='video'?[]:index){
      const hit=norm(s.title).includes(q);
      const item=s.items.find(r=>r.raw.includes(q));
      if(!item&&!hit)continue;
      let text=s.label===s.title?'':s.label;
      if(item){
        const p=item.raw.indexOf(q),from=Math.max(0,p-23),to=p+q.length+44;
        text=(from?'…':'')+item.text.slice(from,to)+(to<item.text.length?'…':'');
      }
      searchRows.push({...s,hit,entry:hit?null:item?.el,text});
    }
    if(scope!=='text')searchRows.push(...videos.results(q));
    searchRows.sort((a,b)=>Number(b.hit)-Number(a.hit));
    status.textContent=searchRows.length?'找到 '+searchRows.length+' 条结果':'没有找到相关内容，换个关键词试试。';
  }
  for(const [i,r] of searchRows.entries()){
    const a=document.createElement('a');
    a.href=r.video!==undefined?'#l'+(r.video+1):'#'+r.target;
    if(r.video!==undefined)a.className='video-result';
    const title=document.createElement('b');
    appendMatch(title,r.title,q);
    a.append(title);
    if(r.text){
      const sub=document.createElement('small');
      appendMatch(sub,r.text,q); a.append(sub);
    }
    a.onclick=e=>{
      finder.close();
      if(r.video!==undefined){
        e.preventDefault();
        videos.open(r.video,r.part);
        return;
      }
      videos.useMenu(false);
      requestAnimationFrame(()=>{
        const hit=r.entry||byId(r.target);
        hit.scrollIntoView({block:'start'});
        const block=hit.closest('figure')||hit;
        block.classList.add('found');
        setTimeout(()=>block.classList.remove('found'),2700);
      });
    };
    if(i===0)a.setAttribute('aria-current','true');
    listing.append(a);
  }
  listing.scrollTop=0;
}
function search(){
  openBox(finder);
  term.value='';
  setScope(videos.reading()?'all':'video');
  term.focus();
}
$('#open-search').onclick=search;
term.addEventListener('input',drawResults);
term.addEventListener('keydown',e=>{
  if(e.isComposing || !searchRows.length)return;
  if(e.key==='Enter'){
    e.preventDefault();listing.children[selected].click();
  }else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    listing.children[selected].removeAttribute('aria-current');
    selected=(selected+(e.key==='ArrowUp'?-1:1)+searchRows.length)%searchRows.length;
    const link=listing.children[selected];
    link.setAttribute('aria-current','true');
    link.scrollIntoView({block:'nearest'});
  }
});

// 图解原图、缩放和拖动
const viewer=$('#viewer'),canvas=$('.canvas'),full=$('#full');
let zoom=1, naturalW=1, naturalH=1,drag=null;
function setZoom(newZoom,x=canvas.clientWidth/2,y=canvas.clientHeight/2){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  const px=(canvas.scrollLeft+x-Math.max(0,(width-full.offsetWidth)/2))/Math.max(1,full.offsetWidth);
  const py=(canvas.scrollTop+y-Math.max(0,(height-full.offsetHeight)/2))/Math.max(1,full.offsetHeight);
  zoom=Math.max(1,Math.min(8,newZoom));
  const fit=Math.min(width/naturalW,height/naturalH,1);
  full.width=Math.round(naturalW*fit*zoom);
  full.height=Math.round(naturalH*fit*zoom);
  canvas.classList.toggle('large',zoom>1);
  canvas.scrollLeft=full.width*px-x;
  canvas.scrollTop=full.height*py-y;
  $('#scale').value=Math.round(zoom*100)+'%';
  $('#smaller').disabled=zoom===1;
  $('#bigger').disabled=zoom===8;
}
$$('.diagram').forEach(button=>button.onclick=()=>{
  const img=$('img',button);
  naturalW=+img.getAttribute('width');naturalH=+img.getAttribute('height');
  full.src=img.src;
  full.alt=img.alt;
  $('#image-title').textContent=img.alt;
  openBox(viewer);setZoom(1);
});
viewer.addEventListener('close',()=>{full.removeAttribute('src');drag=null});
$('#bigger').onclick=()=>setZoom(zoom*1.45);
$('#smaller').onclick=()=>setZoom(zoom/1.45);
$('#fit').onclick=()=>setZoom(1);
window.addEventListener('resize',()=>{if(viewer.open)setZoom(zoom)});
canvas.addEventListener('wheel',e=>{
  if(e.ctrlKey || (zoom===1&&e.deltaY<0)){
    e.preventDefault();
    const r=canvas.getBoundingClientRect();
    setZoom(zoom*(e.deltaY<0?1.2:1/1.2),e.clientX-r.left,e.clientY-r.top);
  }
},{passive:false});
canvas.addEventListener('pointerdown',e=>{
  if(e.target!==full||e.button!==0)return;
  drag={x:e.clientX,y:e.clientY,left:canvas.scrollLeft,top:canvas.scrollTop,moved:false};
  if(e.pointerType==='mouse')canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(!drag)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;
  if(drag.moved&&e.pointerType==='mouse'){
    canvas.classList.add('drag');
    canvas.scrollLeft=drag.left-dx;canvas.scrollTop=drag.top-dy;
  }
});
canvas.addEventListener('pointerup',e=>{
  if(drag&&!drag.moved){
    const r=canvas.getBoundingClientRect();
    setZoom(zoom===1?(small.matches?3:2):1,e.clientX-r.left,e.clientY-r.top);
  }
  drag=null;canvas.classList.remove('drag');
});
canvas.addEventListener('pointercancel',()=>{drag=null;canvas.classList.remove('drag')});
document.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(viewer.open){
    if(e.key==='+'||e.key==='=')setZoom(zoom*1.45);
    if(e.key==='-')setZoom(zoom/1.45);
    if(e.key==='0')setZoom(1);
    return;
  }
  if(visibleDialog())return;
  if(e.key==='Escape'){
    if(body.classList.contains('nav-open'))closeDrawer();
    if(!choices.hidden){showFonts(false);sizeBtn.focus()}
  }
  if((e.key==='/'&&!e.ctrlKey&&!e.metaKey)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){
    e.preventDefault();search();
  }
});
})();
