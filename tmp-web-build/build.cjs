const fs=require('fs'),{marked}=require('marked'),assert=require('assert');
const {defs,icon:I,logo}=require('./icons.cjs');
const {loadCatalog}=require('./video-catalog.cjs');
const {videoMenu,player,watchButton}=require('./video-template.cjs');
const part=name=>fs.readFileSync(__dirname+'/'+name,'utf8').trim()
const input=fs.readdirSync('.').find(x=>x.endsWith('.md'));
const md=fs.readFileSync(input,'utf8').replace(/\r/g,'');
const raw=marked.parse(md,{gfm:true});
const [opening,...blocks]=raw.split(/<p><a id="(route|s\d+|l\d+|review)"><\/a><\/p>\n/);
let source=new Map;
for(let i=0;i<blocks.length;i+=2)source.set(blocks[i],blocks[i+1].trim());
const route=source.get('route');
let table=route.match(/<table>[\s\S]+?<\/table>/)[0];
let stages=[...table.matchAll(/<a href="#(s\d+)">(\d+)　([^<]+)<\/a><\/td>\n<td align="right">(\d+)–(\d+)<\/td>/g)].map(([,id,num,label,min,max])=>({id,num,label,min:+min,max:+max}));
assert.equal(stages.length,11);
const videos=loadCatalog(process.cwd());
const {scenarios}=require('../Lab/catalog.js');
// 每课第一个实验放在视频按钮旁，其余入口列在标题下方。
const experiments={
 3:['package'],4:['workshop'],5:['stack'],8:['memory'],10:['handler'],
 11:['binderPro'],12:['binder','oneway','death'],13:['service','boot'],14:['launch','stack'],
 15:['window'],16:['window'],18:['draw'],19:['draw'],20:['input'],21:['gesture','input'],
 22:['anr','binderWait'],24:['surface'],25:['draw'],27:['audio'],
 29:['notification','pending','systemui'],30:['recents','gesture'],34:['package'],36:['systemui'],
 40:['launcher'],41:['launcher'],44:['permission'],45:['permission'],
 48:['boot'],49:['launcher'],50:['launcher'],51:['stack','recents']
};
const pad=n=>String(n).padStart(2,'0');
let lessons=Array.from({length:51},(_,i)=>({id:'l'+(i+1),num:pad(i+1),title:source.get('l'+(i+1)).match(/<h3>\d+　(.+?)<\/h3>/)[1]}));
const caption=opening.match(/<h1>(.+?)<\/h1>/)[1];
const intro=opening.trim().split('\n').at(-1);
const guide=route.replace('<h2>学习路线</h2>','').replace(table,'').trim();
const subjects=[...opening.matchAll(/<a href="(#.+?)">(.+?)<\/a>/g)].map(([,hash,name],i)=>`<a class="subject" href="${hash}"><span class="tile">${I(['status','qs','recent','gesture','home'][i])}</span><span>${name}</span>${I('ext')}</a>`).join('\n');
const sidebar=stages.map(({id,num,label,min,max})=>{
 let nav=lessons.slice(min-1,max).map(l=>`<a href="#${l.id}" data-nav="${l.id}" title="${l.title}"><span>${l.num}</span><span>${l.title}</span>${I('check')}</a>`).join('\n');
 return `<div class="group" data-group="${id}">
 <div class="side-row"><a href="#${id}" data-nav="${id}"><span class="serial">${num}</span>${label}</a>
 <button type="button" class="disclose" aria-label="展开或收起${label}" aria-controls="nav-${id}" aria-expanded="false">${I('right')}</button></div>
 <div class="lessons" id="nav-${id}">${nav}</div>
</div>`;
}).join('\n');
const courseTable=table.replace('<table>','<table class="route-table">').replace(/ align="right"/g,'').replace(/<a href="#(s\d+)">(\d+)　([^<]+)<\/a>/g,(_,id,num,label)=>`<a href="#${id}"><span class="route-id">${num}</span>　${label}</a>`)
 .replace(/<td>(\d+–\d+)<\/td>/g,'<td><span class="range">$1</span></td>')
 .replace(/<tbody>|<\/tr>/g,m=>m==='<tbody>'?m:m)
 .replace(/<td>(.+?)<\/td>\n<\/tr>/g,(_,txt)=>'<td>'+txt+I('right')+'</td>\n</tr>');
const btn=(id,ic,label,cls='icon-btn')=>`<button type="button" id="${id}" class="${cls}" title="${label}" aria-label="${label}">${I(ic)}</button>`;
const close=`<button type="button" class="icon-btn close" aria-label="关闭" title="关闭">${I('close')}</button>`;
let images=0,autoid=0;
function asLesson(html){
 return html
 .replace(/<p><a id="([^"]+)"><\/a><\/p>\n<h([45])>/g,'<h$2 id="$1">')
 .replace(/<h([345])>/g,(_,n)=>`<h${n} id="topic-${++autoid}">`)
 .replace(/<a href="(https:[^"]+)">/g,'<a href="$1" target="_blank" rel="noopener noreferrer">')
 .replace(/<table>/g,'<div class="scroll-table" tabindex="0" role="region" aria-label="知识点对照表"><table>').replace(/<\/table>/g,'</table></div>')
 .replace(/<pre>/g,`<div class="snippet"><button class="copy" title="复制代码" aria-label="复制代码">${I('copy')}<span>复制</span></button><pre>`).replace(/<\/pre>/g,'</pre></div>')
 .replace(/\n<img src="\.\/Diagrams\/03-apk.png"/,'</p>\n<p><img src="./Diagrams/03-apk.png"')
 .replace(/<p><img src="(\.\/[^"]+\.png)" alt="([^"]*)"><\/p>(?:\n<p><em>([^\n]+)<\/em><\/p>)?/g,(_,src,alt,cap)=>{
  const buf=fs.readFileSync(src),w=buf.readUInt32BE(16),h=buf.readUInt32BE(20);
  images++;
  return `<figure>
 <button type="button" class="diagram" aria-label="放大查看图解　${alt}">
  <img src="${src}" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${alt}">
  <span class="enlarge">${I('zoom')}</span>
 </button>${cap?'\n <figcaption>'+cap+'</figcaption>':''}
</figure>`;
 })
 .replace(/<p><strong>((?:面试|高频面试|易错|难点|得分点)[^<]*)<\/strong>/g,'<p class="takeaway"><strong>$1</strong>')
 .replace(/<p><a href="#route">返回学习路线/g,'<p class="return"><a href="#route">返回学习路线')
}
let course=stages.map(({id,num,min,max})=>{
 let lead=source.get(id).replace(/<h2>(\d+)　(.+?)<\/h2>/,'<h2><span class="stage-id">$1</span>　$2</h2>').replace(/<p>(<a href="#l\d+">[^\n]+)<\/p>/,'<p class="local-links">$1</p>');
 const articles=lessons.slice(min-1,max).map(({id:numId,num:n,title},j)=>{
  const body=asLesson(source.get(numId).replace(/<h3>.*?<\/h3>\n/,''));
  const watch=watchButton(videos[+n-1]), [lab,...related]=experiments[+n]||[];
  const tools=lab?`<div class="lesson-tools">${watch}<a class="lab-link" href="./Lab/index.html#${lab}" title="${scenarios[lab].title}" aria-label="进入第 ${n} 课的互动实验　${scenarios[lab].title}">${I('flask')}互动实验</a></div>`:watch;
  const more=related.map(key=>`<a href="./Lab/index.html#${key}">${scenarios[key].title}</a>`).join(' · ');
  const next=+n===51?'review':+n===max?'s'+(+num+1):('l'+(+n+1));
  return `<article class="lesson" id="${numId}">
<div class="video-slot"></div>
<div class="lesson-title"><h3><span class="lesson-number">${n}</span>　${title}</h3>${tools}</div>
${more?`<p class="local-links">相关实验　${more}</p>\n`:''}${body}
<footer class="lesson-foot">
 <button type="button" class="learned" aria-pressed="false">${I('checked')}<span>标记已学</span></button>
 <a class="next" href="#${next}">${next==='review'?'综合面试与自测':('下一课　'+pad(+n+1))}${I('next')}</a>
</footer>
</article>`;
 }).join('\n\n');
 return `<section class="stage prose" id="${id}">
<header class="stage-head">${asLesson(lead)}</header>
${articles}
</section>`;
}).join('\n\n');
const review=asLesson(source.get('review'));
assert.equal(images,70);
const output=`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>${caption}</title>
<meta name="description" content="从系统构建、Binder 通信、窗口与输入，到 SystemUI、Launcher3 源码和综合面试自测。11 个学习阶段、51 课、70 张图解。">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(logo)}">
<script>
try {
 const root = document.documentElement;
 if(localStorage.getItem('android-guide.mode') === 'dark') root.dataset.mode='dark';
 const size=localStorage.getItem('android-guide.size');
 if(['15','17','19','21'].includes(size)) root.style.setProperty('--size',size+'px');
} catch {}
</script>
<style>
${part('style.css')}
${part('reading.css')}
${part('video.css')}
</style>
</head>
<body>
${defs}
<a class="skip" href="#route">跳到学习路线</a>
<header class="bar">
 ${btn('drawer','menu','打开学习目录')}
 <a class="brand" href="#route" aria-label="返回学习路线">${logo}<span>Android 系统精读</span></a>
 <div class="tools">
  <button type="button" class="search-btn" id="open-search" aria-label="搜索图文和视频">${I('search')}<span>搜索课程、视频或源码</span><kbd>/</kbd></button>
  <div class="divider"></div>
  <div class="font-settings">
   <button id="typesize" class="icon-btn" aria-label="调整正文字号" aria-expanded="false" aria-controls="choices" title="正文字号">${I('text')}</button>
   <div id="choices" hidden><b>正文字号</b><div>${['小','标准','大','特大'].map((s,i)=>`<button data-size="${15+i*2}">${s}</button>`).join('')}</div></div>
  </div>
  <button type="button" class="icon-btn" id="theme" title="切换深色模式" aria-label="切换深色模式">${I('moon')}${I('sun')}</button>
 </div>
 <div class="reading-line"></div>
</header>
<div class="shade"></div>
<aside id="sidebar" aria-label="学习目录">
 <div class="side-heading"><span>学习目录</span>${btn('fold','sidebar','收起侧栏')}${btn('hide-nav','close','关闭学习目录')}</div>
 ${videoMenu(stages,videos)}
 <nav id="reading-nav" class="toc" aria-label="章节导航">
  <a href="#route" data-nav="route" class="side-main current">${I('map')}学习路线</a>
  ${sidebar}
  <a href="#review" data-nav="review" class="side-main test">${I('grad')}综合面试与自测</a>
 </nav>
 <div class="progress">
  <div><span>已学进度</span><span><b id="done">0</b> / 51 课</span></div>
  <progress max="51" value="0" aria-label="已学课程数"></progress>
 </div>
</aside>
${btn('unfold','sidebar','展开侧栏')}
<main>
<section id="route" class="start">
 <header class="hero">
  ${part('cover.svg')}
  <div class="hero-text">
   <h1>${caption}</h1>
   <div class="facts"><span>${I('layers')}11 个阶段</span><span>${I('video')}51 集视频</span><span>${I('image')}70 张图解</span></div>
   <div class="actions"><a href="#s1" id="begin">开始学习 ${I('next')}</a><button type="button" id="watch-start">${I('play')}<span>观看视频</span></button></div>
  </div>
 </header>
 <dialog id="guide" aria-label="阅读指南">
  <div class="dialog-title"><strong>阅读指南</strong>${close}</div>
  <div class="prose">${intro}
  ${guide}</div>
 </dialog>
 <div class="road-title subject-heading"><h2 class="subhead">源码专题直达</h2><a class="lab-link" href="./Lab/index.html">${I('flask')}Framework 实验室${I('next')}</a></div>
 <div class="subjects">${subjects}</div>
 <div class="road-title"><h2 class="subhead" id="roadmap">学习路线</h2><button type="button" id="show-guide">${I('book')}阅读指南</button></div>
 <div class="road">${courseTable}</div>
</section>
${player}

<!-- 每个阶段对应一个 section，每节课对应一个 article。 -->
${course}

<section id="review" class="stage prose">
${review}
</section>
</main>
${btn('back-top','up','返回顶部')}
<dialog id="finder" aria-label="搜索图文和视频">
 <div class="search-line">${I('search')}<input id="term" type="search" aria-label="输入搜索关键词" placeholder="搜索课程、知识点、源码或旁白" autocomplete="off" spellcheck="false">${close}</div>
 <div id="search-scope" class="mode-switch" role="group" aria-label="搜索范围">
  <button data-scope="all" aria-pressed="true">全部</button><button data-scope="text" aria-pressed="false">图文</button><button data-scope="video" aria-pressed="false">视频</button>
 </div>
 <div id="result-status" role="status" aria-live="polite"></div>
 <div id="results"></div>
</dialog>
<dialog id="viewer" aria-label="图解查看器">
 <div class="view-bar"><span id="image-title"></span>
  <div>${btn('smaller','minus','缩小')}<output id="scale">100%</output>${btn('bigger','plus','放大')}${btn('fit','fit','适应窗口')}${close}</div>
 </div>
 <div class="canvas" tabindex="0"><img id="full" alt="" draggable="false"></div>
</dialog>
<script type="application/json" id="video-data">${JSON.stringify(videos).replace(/</g,'\\u003c')}</script>
<script>
${part('video.js')}
${part('reader.js')}
</script>
</body>
</html>
`;
fs.writeFileSync(__dirname+'/index.html',output.replace('data-directory="./Video/"','data-directory="../Video/"').replaceAll('<img src="./','<img src="../').replaceAll('href="./Lab/', 'href="../Lab/'));
const embedded=output.replace(/<img src="(\.\/[^"]+\.png)"/g,(_,p)=>`<img data-file="${p}" src="data:image/png;base64,${fs.readFileSync(p).toString('base64')}"`)
fs.writeFileSync('index.html',embedded);
console.log('HTML:',Buffer.byteLength(output),'embedded:',Buffer.byteLength(embedded),'diagrams:',images)
