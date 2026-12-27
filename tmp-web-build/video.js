// A single media element is shared across lessons. The catalogue is inline for file://.
function setupCourseVideo({$, $$, byId, get, save, setDrawer, revealNav, norm}) {
  const catalog=JSON.parse($('#video-data').textContent);
  const host=$('#video-player'), media=$('#course-video'), side=$('#video-nav');
  const library=$('#video-library'), filter=$('#video-filter'), count=$('#video-count');
  const normalCount=count.textContent, menu=$$('[data-video-id]',side);
  const rate=$('#video-rate'), autoplay=$('#autoplay-next'), chapters=$('#video-chapters');
  const start=$('#watch-start'), failure=$('.video-error');
  const buttons=$$('.lesson .watch-lesson');
  const lesson=i=>byId('l'+(i+1));
  const time=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
  const positionKey=i=>'position.'+catalog[i].id;
  const position=i=>{
    const t=Number(get(positionKey(i)));
    return Number.isFinite(t)&&t>0&&t<catalog[i].seconds-0.5?t:0;
  };
  const searchData=catalog.map((v,i)=>({
    title:norm([v.id,'第'+(i+1)+'集',v.title,v.sub,v.topic,$('h3',lesson(i)).textContent,...v.extra].join(' ')),
    chapters:v.scenes.map(s=>norm([s.title,...s.terms].join(' '))),
    words:v.scenes.map(s=>norm(s.text))
  }));
  let current=-1, active=-1, pending=null, lastUpdate=0;
  function match(i,q) {
    const data=searchData[i];
    if(!q||data.title.includes(q))return -1;
    const part=data.chapters.findIndex(t=>t.includes(q));
    if(part>=0)return part;
    const spoken=data.words.findIndex(t=>t.includes(q));
    return spoken>=0?spoken:null;
  }
  function results(q){
    const list=[];
    catalog.forEach((v,i)=>{
      const part=match(i,q);
      if(part===null)return;
      const s=v.scenes[part];
      let text=s?[s.title,...s.terms].join(' · '):v.sub;
      if(s&&searchData[i].words[part].includes(q)&&!norm(text).includes(q)){
        const offset=Math.max(0,searchData[i].words[part].indexOf(q)-16);
        text=s.title+' · '+(offset?'…':'')+s.text.slice(offset,offset+q.length+40);
      }
      list.push({video:i,part,hit:part===-1,title:'视频 '+v.id+'　'+v.title,
        text:(s?'跳至 '+time(s.start):time(Math.round(v.seconds)))+'　'+text});
    });
    return list;
  }
  function useMenu(show) {
    $('#reading-mode').setAttribute('aria-pressed',String(!show));
    $('#video-mode').setAttribute('aria-pressed',String(show));
    $('#reading-nav').hidden=show;
    library.hidden=!show;
    if(show)revealVideo();
    else revealNav($('#reading-nav .current'));
  }
  function revealVideo(){
    const button=menu[current];
    if(library.hidden||!button||button.hidden)return;
    button.closest('details').open=true;
    const r=button.getBoundingClientRect(), view=side.getBoundingClientRect();
    if(r.top<view.top+button.closest('details').querySelector('summary').offsetHeight||r.bottom>view.bottom)
      side.scrollTop+=r.top-view.top-(view.height-r.height)/2;
  }
  $('#video-mode').onclick=()=>useMenu(true);
  $('#reading-mode').onclick=()=>useMenu(false);
  function filterMenu(){
    const q=norm(filter.value);
    let matches=0;
    menu.forEach((button,i)=>{
      const part=match(i,q);
      button.hidden=part===null;
      button.dataset.part=part??-1;
      if(part!==null)matches++;
      const s=catalog[i].scenes[part];
      let hint=$('.v-hint',button);
      if(s){
        if(!hint){hint=document.createElement('small');hint.className='v-hint';button.append(hint)}
        hint.textContent='跳至 '+time(s.start)+' · '+s.title;
      }else hint?.remove();
    });
    for(const group of $$('details',side)){
      group.hidden=!$('button:not([hidden])',group);
      if(!group.hidden)group.open=true;
    }
    side.scrollTop=0;
    count.textContent=!q?normalCount:matches?'找到 '+matches+' 集':'没有匹配的视频，请更换关键词';
  }
  filter.oninput=filterMenu;
  filter.onkeydown=e=>{
    if(!e.isComposing&&e.key==='Enter')$('button:not([hidden])',side)?.click();
  };
  function markProgress(i,t){
    const percent=Math.min(100,Math.round(t/catalog[i].seconds*100));
    menu[i].style.setProperty('--watched',String(percent/100));
    const finished=get('watched.'+catalog[i].id)==='yes'&&!t;
    menu[i].classList.toggle('watched',finished);
    const label=t>0?'继续观看':finished?'重新观看':'观看视频';
    $('span',buttons[i]).textContent=label;
    buttons[i].title=t>0?'从 '+time(t)+' 继续':catalog[i].title;
    buttons[i].setAttribute('aria-label',label+' · 第 '+catalog[i].id+' 集');
  }
  function resumeLabel(){
    const id=get('lastVideo');
    const i=catalog.findIndex(v=>v.id===id);
    const resume=i>=0&&position(i)>0;
    $('span',start).textContent=resume?'继续观看 '+id:'观看视频';
    start.title=resume?catalog[i].title+' · '+time(position(i)):'从第一集开始观看';
    return resume?i:0;
  }
  buttons.forEach((b,i)=>{
    markProgress(i,position(i));
    b.onclick=()=>open(i);
  });
  menu.forEach((b,i)=>b.onclick=()=>open(i,Number(b.dataset.part??-1)));
  resumeLabel();
  start.onclick=()=>open(resumeLabel());
  function remember(force=false){
    if(current<0||host.hidden||media.error||media.readyState<1||pending!==null||media.ended)return;
    if(!force&&Date.now()-lastUpdate<1500)return;
    lastUpdate=Date.now();
    const t=media.currentTime;
    if(!Number.isFinite(t))return;
    save(positionKey(current),t.toFixed(2));
    save('lastVideo',catalog[current].id);
    markProgress(current,t);
    resumeLabel();
  }
  window.addEventListener('pagehide',()=>remember(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)remember(true)});
  media.onpause=()=>remember(true);
  media.onseeked=()=>remember(true);
  function stepTo(t){
    const scenes=catalog[current].scenes;
    let j=scenes.length-1;
    while(j>0&&scenes[j].start>t+.001)j--;
    if(j===active)return;
    chapters.children[active]?.removeAttribute('aria-current');
    active=j;
    const button=chapters.children[j];
    button.setAttribute('aria-current','step');
    $('#chapter-count').textContent=(j+1)+' / '+scenes.length;
    revealChapter();
  }
  function revealChapter(){
    const button=chapters.children[active];
    if(!button||host.classList.contains('v-mini'))return;
    const r=button.getBoundingClientRect(),bounds=chapters.getBoundingClientRect();
    if(r.top<bounds.top||r.bottom>bounds.bottom)chapters.scrollTop+=r.top-bounds.top-6;
  }
  media.ontimeupdate=()=>{
    if(current<0||pending!==null||host.hidden)return;
    stepTo(media.currentTime);remember();
  };
  function showError(reason){
    $('span',failure).textContent=reason;
    failure.hidden=false;
  }
  media.onerror=()=>{
    if(current<0||host.hidden)return;
    showError('视频无法播放，请确认 Video 目录中有 '+catalog[current].file+'，并使用支持 H.264 的浏览器。');
  };
  function play(){
    const id=current;
    media.play().catch(err=>{
      if(current!==id||host.hidden||err.name==='AbortError'||err.name==='NotAllowedError')return;
      if(!media.error)showError('播放中断，请重试。');
    });
  }
  function seek(t){
    stepTo(t);
    if(media.readyState>=1){pending=null;media.currentTime=t}
    else pending=t;
  }
  function renderChapters(){
    active=-1;
    chapters.replaceChildren(...catalog[current].scenes.map((scene,j)=>{
      const b=document.createElement('button'), stamp=document.createElement('time'), label=document.createElement('span');
      b.type='button';b.dataset.chapter=j;
      stamp.textContent=time(scene.start);
      label.textContent=scene.title;
      b.append(stamp,label);
      b.onclick=()=>{seek(scene.start);play()};
      return b;
    }));
    chapters.scrollTop=0;
  }
  function mini(on,keepPlace=false){
    // The desktop reading column changes width. Hold the visible paragraph or
    // figure in place as all preceding lessons wrap to their new width.
    let anchor,top;
    if(keepPlace){
      const main=$('main').getBoundingClientRect(),x=main.left+main.width*.4;
      const y=$('.bar').offsetHeight+24;
      for(const offset of [0,32,72,120]){
        const el=document.elementFromPoint(x,y+offset);
        anchor=el?.closest('.lesson>*,.stage-head>*,#review>*,#route>*');
        if(anchor&&!anchor.contains(host))break;
        anchor=null;
      }
      top=anchor?.getBoundingClientRect().top;
    }
    host.classList.toggle('v-mini',on);
    document.body.classList.toggle('with-video',on);
    if(anchor)window.scrollBy(0,anchor.getBoundingClientRect().top-top);
  }
  function scrollPlayer(){
    mini(false);
    host.scrollIntoView({block:'start'});
    revealChapter();
    revealVideo();
  }
  function open(i,part=-1,fromStart=false){
    const v=catalog[i];
    if(!v)return;
    setDrawer(false);
    const same=i===current&&!host.hidden&&!media.error;
    if(!same){
      remember(true);
      media.pause();
      if(current>=0)menu[current].removeAttribute('aria-current');
      if(!filter.value.trim()||menu[i].hidden){filter.value='';filterMenu()}
      current=i;
      pending=0;
      const slot=$('.video-slot',lesson(i));
      if(slot!==host.parentNode)slot.append(host);
      host.hidden=false;
      failure.hidden=true;
      $('#playing-id').textContent='第 '+v.id+' 集';
      $('#playing-title').textContent=v.title;
      media.setAttribute('aria-label',v.title);
      $('#video-prev').disabled=i===0;
      $('#video-next').disabled=i===catalog.length-1;
      menu[i].setAttribute('aria-current','true');
      renderChapters();
      media.src=host.dataset.directory+encodeURIComponent(v.file);
      media.defaultPlaybackRate=Number(rate.value);
      media.playbackRate=Number(rate.value);
      save('lastVideo',v.id);
      seek(fromStart?0:position(i));
    }
    if(part>=0&&v.scenes[part])seek(v.scenes[part].start);
    useMenu(true);
    scrollPlayer();
    play();
  }
  media.onloadedmetadata=()=>{
    if(pending!==null&&current>=0)seek(pending);
    media.playbackRate=Number(rate.value);
  };
  media.onended=()=>{
    if(current<0||host.hidden)return;
    save(positionKey(current),'0');
    save('watched.'+catalog[current].id,'yes');
    markProgress(current,0);
    resumeLabel();
    if(autoplay.checked&&current+1<catalog.length){
      const reading=host.classList.contains('v-mini');
      open(current+1,-1,true);
      if(reading)readNotes();
    }
  };
  $('#video-prev').onclick=()=>open(current-1);
  $('#video-next').onclick=()=>open(current+1);
  $('#video-retry').onclick=()=>{
    failure.hidden=true;pending=position(current);media.load();play();
  };
  autoplay.checked=get('autoplay')!=='off';
  autoplay.onchange=()=>save('autoplay',autoplay.checked?'on':'off');
  const speeds=Array.from(rate.options,o=>o.value);
  if(speeds.includes(get('speed')))rate.value=get('speed');
  rate.onchange=()=>{media.playbackRate=Number(rate.value);save('speed',rate.value)};
  media.onratechange=()=>{
    const speed=String(media.playbackRate);
    if(speeds.includes(speed)&&media.readyState>=1){rate.value=speed;save('speed',speed)}
  };
  function readNotes(){
    if(current<0)return;
    mini(true);useMenu(false);
    $('.lesson-title',lesson(current)).scrollIntoView({block:'start'});
  }
  $('#video-notes').onclick=readNotes;
  $('#video-expand').onclick=()=>{useMenu(true);scrollPlayer();stepTo(media.currentTime)};
  $('#video-close').onclick=()=>{
    const button=buttons[current];
    remember(true);
    media.pause();
    menu[current].removeAttribute('aria-current');
    current=-1;pending=null;
    host.hidden=true;mini(false,host.classList.contains('v-mini'));
    media.removeAttribute('src');media.load();
    useMenu(false);
    button.focus({preventScroll:true});
  };
  // Keep the controls accessible if a reader scrolls past a playing lesson.
  const observer=new IntersectionObserver(entries=>{
    if(current<0||host.hidden||host.classList.contains('v-mini')||media.paused)return;
    const slot=$('.video-slot',lesson(current));
    if(entries.some(e=>e.target===slot&&!e.isIntersecting)){
      const rect=slot.getBoundingClientRect();
      if(rect.bottom<=0||rect.top>=innerHeight)mini(true,true);
    }
  });
  $$('.video-slot').forEach(slot=>observer.observe(slot));
  return {results,open,useMenu,revealVideo,reading:()=>library.hidden};
}

