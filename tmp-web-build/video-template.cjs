const {icon:I}=require('./icons.cjs');
const escapeHTML=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function duration(t) {
  const sec=Math.round(t);
  return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
}
function watchButton(v) {
  return `<button class="watch-lesson" type="button" aria-label="观看第 ${v.id} 集视频">${I('play')}<span>观看视频</span><time>${duration(v.seconds)}</time></button>`;
}
function videoMenu(stages,videos) {
  const minutes=Math.round(videos.reduce((n,v)=>n+v.seconds,0)/60);
  const nav=stages.map(({num,label,min,max})=>{
    const entries=videos.slice(min-1,max).map(v=>`<button type="button" data-video-id="${v.id}">
      <span class="v-no">${v.id}</span><span class="v-label">${escapeHTML(v.title)}</span><time>${duration(v.seconds)}</time>
    </button>`).join('\n');
    return `<details class="v-group" open>
      <summary><span>${num}</span>${escapeHTML(label)}${I('right')}</summary>
      ${entries}
    </details>`;
  }).join('\n');
  return `<div class="mode-switch" role="group" aria-label="学习方式">
    <button id="reading-mode" aria-pressed="true" aria-controls="reading-nav">${I('book')}图文教程</button>
    <button id="video-mode" aria-pressed="false" aria-controls="video-library">${I('video')}视频课程</button>
  </div>
  <div id="video-library" hidden>
    <label class="v-filter">${I('search')}<input id="video-filter" type="search" aria-label="搜索视频" placeholder="搜索视频、知识点或旁白" autocomplete="off"></label>
    <div id="video-count" role="status">51 集 · ${Math.floor(minutes/60)} 小时 ${minutes%60} 分钟</div>
    <nav id="video-nav" aria-label="视频课程目录">${nav}</nav>
  </div>`;
}
const player=`<section id="video-player" hidden aria-label="课程播放器" data-directory="./Video/">
  <header class="player-head">
    <span class="player-episode" id="playing-id"></span>
    <strong id="playing-title"></strong>
    <button id="video-expand" type="button" aria-label="展开播放器" title="展开播放器">${I('expand')}</button>
    <button id="video-close" type="button" aria-label="关闭视频" title="关闭视频">${I('close')}</button>
  </header>
  <div class="video-layout">
    <div class="video-screen">
      <video id="course-video" controls playsinline preload="none" aria-label="课程视频"></video>
      <div class="video-error" role="alert" hidden><span></span><button type="button" id="video-retry">重新加载</button></div>
    </div>
    <div class="chapter-panel">
      <div class="chapter-head">${I('list')}本集章节<span id="chapter-count"></span></div>
      <nav id="video-chapters" aria-label="本集章节"></nav>
    </div>
  </div>
  <div class="video-tools">
    <div class="video-skip">
      <button type="button" id="video-prev">${I('step')}上一集</button>
      <button type="button" id="video-next">下一集${I('step')}</button>
    </div>
    <label class="auto-toggle"><input id="autoplay-next" type="checkbox" checked>自动连播</label>
    <select id="video-rate" aria-label="播放倍速">
    ${[0.5,0.75,1,1.25,1.5,1.75,2].map(rate=>`<option value="${rate}"${rate===1?' selected':''}>${rate===1?'1.0':rate}×</option>`).join('')}
    </select>
    <button type="button" id="video-notes">${I('book')}边看边读</button>
  </div>
</section>`;
module.exports={videoMenu,player,watchButton};

