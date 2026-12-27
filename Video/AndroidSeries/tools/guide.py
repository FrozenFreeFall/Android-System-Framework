"""Build an offline index next to the numbered lesson folders.

Run python tools/guide.py [first [last [filename.html]]] from AndroidSeries.
"""
import argparse
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
FPS = 30


def load_lessons(first, last):
    # These are the extra terms shown on the title cards. Read them as data,
    # without running JS or depending on the presence of the rendering tools.
    topics = ROOT / "src" / "topics.js"
    terms = {}
    if topics.is_file():
        for line in re.findall(r"(?:^|\x60)(\d\d\|[^\x60\n]+)", topics.read_text(encoding="utf-8"), re.M):
            fields = line.split("|")
            if len(fields) == 9:
                terms[fields[0]] = fields

    for number in range(first, last + 1):
        key = f"{number:02d}"
        source = ROOT / "src" / "data" / f"{key}.json"
        if not source.is_file():
            continue
        lesson = json.loads(source.read_text(encoding="utf-8-sig"))
        if not lesson.get("scenes"):
            continue
        scenes = [
            dict(start=s["offset"] / FPS, title=s["name"], terms=s["nodes"], text=s["words"])
            for s in lesson["scenes"]
        ]
        fields = terms.get(key)
        extra = []
        if fields:
            extra = scenes[0]["terms"]
            scenes[0]["terms"] = [f"{a} · {b}" for a, b in zip(fields[3:6], fields[6:])]
        yield dict(id=key, title=lesson["title"], sub=lesson["sub"], seconds=lesson["frames"] / FPS,
                   topic=fields[1] if fields else "", extra=extra, scenes=scenes)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="生成可直接在浏览器中播放的本地课程目录")
    parser.add_argument("first", type=int, nargs="?", default=2)
    parser.add_argument("last", type=int, nargs="?", default=51)
    parser.add_argument("name", nargs="?", default="课程目录.html")
    args = parser.parse_args()
    if args.first > args.last:
        parser.error("起始集数应小于或等于结束集数")
    if Path(args.name).name != args.name or Path(args.name).suffix.lower() not in (".html", ".htm"):
        parser.error("第三个参数应为文件名，如 课程目录.html，默认保存在 out 下")
    lessons = list(load_lessons(args.first, args.last))
    if not lessons:
        parser.error("所选范围尚无配音时间轴")
    # File URLs cannot reliably fetch neighbouring JSON. Include all data here.
    data = json.dumps(lessons, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    target = ROOT / "out" / args.name
    target.parent.mkdir(exist_ok=True)
    target.write_text(PAGE.replace("__LESSONS__", data), encoding="utf-8")
    print(f"{target.name}  |  {len(lessons)} lessons, {lessons[0]['id']}-{lessons[-1]['id']}")


PAGE = r"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#080f17">
<title>Android 系统精读 · 课程目录</title>
<style>
*{box-sizing:border-box}
:root{--bg:#080f17;--panel:#0e1a27;--line:#22364a;--text:#edf5fd;--soft:#a5b9cb;--mint:#56e9c0;--blue:#90c2ff;--track:#123536;--mono:Consolas,"SFMono-Regular",monospace}
html{background:var(--bg);color:var(--text);font:15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif}
body,h1,h2,p{margin:0}
body{background:radial-gradient(ellipse 64% 550px at 25% 0%,#11263988,transparent);min-height:100vh}
button,a,input,summary{font:inherit;color:inherit;outline-offset:3px;-webkit-tap-highlight-color:transparent}
button,summary,a{cursor:pointer;touch-action:manipulation}
button{padding:0;border:0;background:none}
button:disabled{cursor:default;opacity:.35}
a{text-decoration:none}
:focus-visible{outline:2px solid var(--blue)}
svg{display:block;flex:none}
[hidden]{display:none!important}
::selection{color:var(--bg);background:var(--mint)}
.shell{max-width:1520px;padding-inline:clamp(18px,4vw,60px);margin:auto}
header{display:flex;align-items:center;justify-content:space-between;height:80px}
.brand,.controls,.info,.tabhead,.topline,.search,.navigate,.materials{display:flex;align-items:center}
.brand{font-size:20px;font-weight:700;gap:12px;letter-spacing:.2px}
.info{color:var(--soft);gap:12px;font-size:13px;font-variant-numeric:tabular-nums}
.info span{border-right:1px solid var(--line);padding-right:12px}
.info svg{color:var(--mint)}
#browse{display:none}
main{display:grid;grid-template-columns:minmax(0,1fr) clamp(318px,25vw,376px);gap:clamp(22px,2.5vw,40px);padding-bottom:52px;align-items:start}
#watch{min-width:0}
.screen{position:relative;isolation:isolate;aspect-ratio:16/9;background:#050910;box-shadow:0 14px 42px #01060c60;border-radius:16px;overflow:hidden;outline:1px solid #25394b}
video{display:block;width:100%;height:100%;object-fit:contain}
#warning{pointer-events:none;position:absolute;inset:0 0 46px;display:grid;place-content:center;padding:20px;text-align:center;line-height:1.9;background:#0b1622;white-space:pre-line;color:#c4d7e9;font-size:14px}
.controls{margin-top:24px;gap:16px;justify-content:space-between;align-items:flex-start}
.topline{color:var(--mint);gap:12px;font-size:13px;letter-spacing:.8px;font-weight:600}
.topline time{color:var(--soft);letter-spacing:0;font:13px var(--mono);padding-left:12px;border-left:1px solid #345169}
h1{font-size:clamp(22px,2.05vw,31px);line-height:1.38;letter-spacing:.2px;margin:7px 0 6px}
#sub{color:var(--soft)}
.navigate{gap:9px;margin-top:2px}
.action{border:1px solid #2d4256;border-radius:9px;height:37px;min-width:37px;display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:0 11px;white-space:nowrap;font-size:13px;background:#112030}
#chapters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 15px}
.tabhead{justify-content:space-between;margin:26px 0 11px;gap:12px}
h2{font-size:17px;letter-spacing:.4px;font-weight:600}
.small{font-size:12px;color:var(--soft)}
.chapter{display:flex;align-items:center;text-align:left;gap:13px;padding:11px 12px;min-height:45px;border-radius:7px;line-height:1.55;font-size:14px;color:#d5e3ef}
.chapter time{flex:none;color:var(--blue);font:13px var(--mono)}
.chapter[aria-current=true]{background:var(--track);color:#e6fff8}
.chapter[aria-current=true] time{color:var(--mint)}
details{margin:18px 0 21px;background:var(--panel);border:1px solid var(--line);border-radius:11px}
summary{font-size:14px;line-height:1.65;color:var(--soft);padding:13px 17px;list-style-position:inside}
summary strong{font-weight:500;color:var(--text);margin-left:10px}
#terms{display:flex;gap:8px;flex-wrap:wrap;padding:1px 17px 12px;overflow-wrap:anywhere}
#terms span{padding:3px 8px;border-radius:5px;color:var(--mint);background:var(--track);font-size:13px}
#text{padding:0 17px 17px;line-height:1.95;color:#d6e2ec}
.materials{gap:10px;flex-wrap:wrap;margin:12px 0}
.materials a{padding:8px 12px;display:inline-flex;gap:8px;align-items:center;background:var(--panel);font-size:13px;border-radius:7px;border:1px solid var(--line)}
.materials b{font:12px var(--mono);color:var(--blue)}
#library{position:sticky;top:22px;height:calc(100vh - 104px);height:calc(100dvh - 104px);min-height:370px;display:flex;flex-direction:column;background:var(--panel);border-radius:16px;border:1px solid var(--line);overflow:hidden}
#library .tabhead{margin:18px 19px 14px}
#count{color:var(--soft);font-size:13px}
.search{gap:10px;background:#09131e;color:var(--soft);margin:0 16px 14px;padding:0 12px;height:41px;flex:none;border:1px solid #2d4156;border-radius:9px}
.search:focus-within{border-color:var(--mint)}
#query{background:transparent;border:0;outline:none;color:var(--text);height:100%;width:100%;min-width:0;font-size:14px}
#query::placeholder{color:#8ea3b6}
#query::-webkit-search-cancel-button{display:none}
#clear{font-size:21px;width:24px;line-height:1}
kbd{font:12px var(--mono);border:1px solid var(--line);border-radius:4px;padding:1px 5px}
#list{overflow-y:auto;scrollbar-color:#37506a transparent;scrollbar-width:thin;overscroll-behavior:contain;padding:0 9px 10px}
.lesson{position:relative;display:flex;gap:14px;align-items:flex-start;text-align:left;width:100%;padding:13px 11px;border-radius:10px;outline-offset:-2px}
.lesson .num{flex:none;color:#94a8bd;font:15px/1.5 var(--mono);padding-top:1px}
.lesson strong{display:block;font-size:14px;font-weight:500;line-height:1.65;overflow-wrap:anywhere}
.lesson small{display:block;margin-top:3px;color:var(--soft);font-size:12px;line-height:1.6}
.lesson[aria-current=true]{background:var(--track)}
.lesson[aria-current=true] strong,.lesson[aria-current=true] .num{color:var(--mint)}
.lesson[aria-current=true] small{color:#a2cfc9}
.empty{padding:24px 12px;color:var(--soft);text-align:center;font-size:14px}
@media (hover:hover){.action:enabled:hover,.chapter:hover,.lesson:hover,.materials a:hover{background:#1a3045;color:#fff}.materials a:hover,.action:enabled:hover{border-color:#55748d}}
@media (max-width:1080px){.shell{padding-inline:22px}main{gap:20px}#chapters{gap:3px 5px}.chapter{gap:9px;padding-inline:7px}.action{padding:0 8px}.controls{gap:10px}}
@media (max-width:900px){
 header{height:66px}.info{display:none}#browse{display:inline-flex}.brand{font-size:18px;gap:9px}
 main{display:block}#library{display:none;position:static;height:calc(100vh - 80px);height:calc(100dvh - 80px);min-height:270px}
 body.listing #library{display:flex}body.listing #watch{display:none}body.listing main{padding-bottom:10px}
 #chapters{gap:3px 10px}#query{font-size:16px}kbd{display:none}.lesson strong{font-size:15px}.lesson{padding:12px 15px}
}
@media (max-width:600px){
 .shell{padding-inline:16px}.screen{margin-inline:-16px;border-radius:0;box-shadow:none}
 .controls{position:relative;display:block;margin-top:20px}.topline{height:32px;font-size:12px;gap:8px;letter-spacing:.1px}.topline time{padding-left:8px;font-size:12px}
 .navigate{position:absolute;top:0;right:0;gap:8px;margin:0}.navigate .action{height:33px;padding:0;width:36px}.navigate span{display:none}
 h1{margin-top:10px;font-size:22px}#sub{font-size:14px}
 #chapters{grid-template-columns:1fr}.chapter{padding-inline:11px;font-size:15px;gap:16px}
 .tabhead{margin-top:21px}.materials{gap:8px}.materials a{padding:8px 10px}summary strong{display:block;margin:4px 0 0 17px}
}
</style>
</head>
<body>
<div class="shell">
<header>
 <div class="brand">
  <svg width="32" height="34" viewBox="0 0 32 34" aria-hidden="true">
   <path d="M2 23 16 31 30 23" stroke="#80bbff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
   <path d="M2 16 16 24 30 16" stroke="#56e9c0" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
   <path d="M1 9 16 1 31 9 16 17Z" fill="#56e9c0"/><path d="M13 5.5 20 9 13 12.5Z" fill="#061220"/>
  </svg>
  Android 系统精读
 </div>
 <div class="info">
  <span id="total"></span>
  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="16" height="11" rx="2"/><path d="M6 17h8M7 8l2 2 4-4"/></svg>
  离线播放
 </div>
 <button id="browse" class="action" aria-controls="library" aria-expanded="false">课程目录</button>
</header>
<main>
 <article id="watch">
  <div class="screen">
   <video id="video" controls playsinline preload="metadata" aria-label="课程视频"></video>
   <div hidden id="warning" role="status"></div>
  </div>
  <div class="controls">
   <div>
    <div class="topline"><span id="number"></span><time id="duration"></time></div>
    <h1 id="title"></h1><p id="sub"></p>
   </div>
   <nav class="navigate" aria-label="切换课程">
    <button id="prev" class="action" aria-label="上一集" title="上一集">
     <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M10 3 5 8 10 13"/></svg><span>上一集</span>
    </button>
    <button id="next" class="action" aria-label="下一集" title="下一集">
     <span>下一集</span><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>
    </button>
   </nav>
  </div>
  <div class="tabhead"><h2>章节导航</h2><span class="small">点击小节即可跳转</span></div>
  <div id="chapters"></div>
  <details>
   <summary>本节旁白<strong id="scene"></strong></summary>
   <div id="terms"></div><p id="text"></p>
  </details>
  <h2>本集文件</h2><div id="materials" class="materials"></div>
  <p class="small">视频已内嵌中文字幕。请将本页与各集文件夹放在同一目录。</p>
 </article>
 <aside id="library" aria-label="课程目录">
  <div class="tabhead"><h2>课程目录</h2><span id="count" aria-live="polite"></span></div>
  <div class="search">
   <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="6.7" cy="6.7" r="5.1"/><path d="m10.5 10.5 4 4"/></svg>
   <input id="query" type="search" aria-label="搜索标题、术语或旁白" placeholder="搜索标题、术语或旁白" autocomplete="off">
   <kbd id="hotkey">/</kbd><button hidden id="clear" aria-label="清空搜索">×</button>
  </div>
  <div id="list"></div>
 </aside>
</main>
</div>
<noscript>请启用 JavaScript，或直接打开各集文件夹中的视频。</noscript>
<script id="data" type="application/json">__LESSONS__</script>
<script>
'use strict';
const el = id => document.getElementById(id);
const video = el('video'), query = el('query'), list = el('list');
const lessons = JSON.parse(el('data').textContent);
const narrow = matchMedia('(max-width:900px)');
let index = -1, chapter = -1, pending = null;

function make(tag, text = '', cls = '') {
  const x = document.createElement(tag);
  x.textContent = text;
  if (cls) x.className = cls;
  return x;
}
function stamp(seconds) {
  const n = Math.floor(seconds);
  return String(Math.floor(n/60)).padStart(2,'0') + ':' + String(n%60).padStart(2,'0');
}
function normalized(text) {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
}
const keys = lessons.map(l => ({
  name: normalized([l.id, l.title, l.sub, l.topic].join(' ')),
  parts: l.scenes.map((s,i) => normalized([s.title, ...s.terms, ...(i ? [] : l.extra)].join(' '))),
  words: l.scenes.map(s => normalized(s.text))
}));
function reveal() {
  const row = list.querySelector('[aria-current="true"]');
  if (!row || !list.clientHeight) return;
  const r = row.getBoundingClientRect(), box = list.getBoundingClientRect();
  if (r.top < box.top || r.bottom > box.bottom) list.scrollTop += r.top - box.top - list.clientHeight/3;
}
function displayList(scrollToLesson) {
  const q = normalized(query.value);
  el('clear').hidden = !query.value;
  el('hotkey').hidden = !!query.value;
  const rows = document.createDocumentFragment();
  let count = 0;
  lessons.forEach((l,i) => {
    const k = keys[i];
    let part = -1;
    if (q && !k.name.includes(q)) {
      part = k.parts.findIndex(v => v.includes(q));
      if (part < 0) part = k.words.findIndex(v => v.includes(q));
      if (part < 0) return;
    }
    const btn = make('button', '', 'lesson');
    btn.setAttribute('aria-current',String(index === i));
    const info = make('span');
    const desc = part >= 0 ? stamp(l.scenes[part].start) + '  ·  ' + l.scenes[part].title :
      [l.topic,stamp(l.seconds)].filter(Boolean).join('  ·  ');
    info.append(make('strong',l.title),make('small',desc));
    btn.append(make('span',l.id,'num'),info);
    btn.onclick = () => select(i, part, true);
    rows.append(btn);
    count++;
  });
  if (!count) rows.append(make('p','没有匹配的课程，试试其他关键词。','empty'));
  list.replaceChildren(rows);
  el('count').textContent = q ? count + ' / ' + lessons.length + ' 集' : '共 ' + count + ' 集';
  if (scrollToLesson) reveal();
  else list.scrollTop = 0;
}
function browse(open) {
  document.body.classList.toggle('listing', open);
  el('browse').textContent = open ? '返回播放' : '课程目录';
  el('browse').setAttribute('aria-expanded',String(open));
  if (open) { window.scrollTo(0,0); reveal(); }
}
function active(i) {
  if (chapter === i) return;
  chapter = i;
  const s = lessons[index].scenes[i];
  el('scene').textContent = s.title;
  el('text').textContent = s.text;
  el('terms').replaceChildren(...s.terms.map(t => make('span',t)));
  Array.from(el('chapters').children).forEach((b,j) => b.setAttribute('aria-current',String(i === j)));
}
function seek(i, play) {
  const s = lessons[index].scenes[i];
  active(i);
  if (video.readyState >= 1) {
    pending = null;
    video.currentTime = s.start;
  } else pending = s.start;
  if (play) video.play().catch(() => {}); // The native controls remain available.
}
function attachments(id, base) {
  const files = [
    ['视频','MP4',base+'.mp4'], ['旁白','MP3',base+'.mp3'],
    ['文稿','MD',base+'.md'], ['字幕','SRT',base+'.srt'], ['旁白原声','WAV',id+'/'+id+'.wav']
  ];
  el('materials').replaceChildren(...files.map(([label,type,link]) => {
    const a = make('a',label);
    a.append(make('b',type));
    a.href = link;
    a.download = link.split('/').pop();
    return a;
  }));
}
function select(i, part = -1, play = false) {
  const l = lessons[i];
  if (!l) return;
  if (narrow.matches) browse(false);
  if (index !== i || video.error) {
    index = i;
    chapter = -1;
    pending = null;
    el('warning').hidden = true;
    const base = l.id + '/Android' + l.id;
    video.src = base + '.mp4';
    video.setAttribute('aria-label', l.title);
    el('number').textContent = '第 ' + l.id + ' 集' + (l.topic ? '  /  ' + l.topic : '');
    el('title').textContent = l.title;
    el('sub').textContent = l.sub;
    el('duration').textContent = stamp(l.seconds);
    document.title = l.id + ' · ' + l.title + ' | Android 系统精读';
    el('prev').disabled = i === 0;
    el('next').disabled = i === lessons.length - 1;
    el('chapters').replaceChildren(...l.scenes.map((s,j) => {
      const b = make('button','','chapter');
      b.append(make('time',stamp(s.start)),make('span',s.title));
      b.onclick = () => {
        seek(j,true);
        if (video.getBoundingClientRect().top < -8) window.scrollTo(0,0);
      };
      return b;
    }));
    attachments(l.id,base);
    displayList(true);
    if (part < 0) part = 0;
    try { history.replaceState(null,'','#'+l.id); } catch (_) {}
  }
  if (part >= 0) seek(part,play);
  else if (play) video.play().catch(() => {});
  if (play) window.scrollTo(0,0);
}
video.onloadedmetadata = () => {
  if (pending !== null && pending > 0) video.currentTime = pending;
  pending = null;
};
video.ontimeupdate = () => {
  if (index < 0 || pending !== null) return;
  const scenes = lessons[index].scenes;
  let i = scenes.length - 1;
  while (i > 0 && scenes[i].start > video.currentTime + .001) i--;
  active(i);
};
video.onerror = () => {
  const id = lessons[index].id;
  el('warning').textContent = '本集暂时无法播放\n请确认 ' + id + '/Android' + id + '.mp4 与目录位置正确，或使用本地播放器打开。';
  el('warning').hidden = false;
};
el('browse').onclick = () => browse(!document.body.classList.contains('listing'));
narrow.addEventListener('change',() => browse(false));
el('prev').onclick = () => select(index-1, -1, true);
el('next').onclick = () => select(index+1, -1, true);
query.oninput = () => displayList(false);
el('clear').onclick = () => { query.value = ''; displayList(true); query.focus(); };
document.addEventListener('keydown',e => {
  if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === '/' && e.target !== query) {
    e.preventDefault();
    if (narrow.matches) browse(true);
    query.focus();
  } else if (e.key === 'Enter' && e.target === query) {
    const result = list.querySelector('button');
    if (result) { query.blur(); result.click(); }
  } else if (e.key === 'Escape') {
    if (e.target === query && query.value) el('clear').click();
    else if (narrow.matches) browse(false);
    else query.blur();
  }
});
const minutes = Math.round(lessons.reduce((sum,l) => sum+l.seconds, 0)/60);
const total = (minutes >= 60 ? Math.floor(minutes/60)+' 小时 ' : '') + (minutes%60 ? (minutes%60)+' 分钟' : '');
el('total').textContent = lessons.length + ' 集　·　' + total;
select(Math.max(0, lessons.findIndex(l => l.id === location.hash.slice(1))));
</script>
</body>
</html>
"""


if __name__ == "__main__":
    main()
