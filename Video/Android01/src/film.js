import {phone, headphones} from './devices.js';
import {sampleScene} from './samples.js';
const W=1920,H=1080, FG='#f3f8ff', DIM='#9db7cc', M='#54ebc1', O='#ffb564', B='#79baff', V='#bcb0ff', INK='#081424', RED='#ff8377';
const baseFont='"Microsoft YaHei", "Noto Sans SC", "PingFang SC", sans-serif';
const clamp=x=>Math.min(1,Math.max(0,x)), smooth=x=>(x=clamp(x),x*x*(3-2*x));
const e=(x,start=0,d=.28)=>smooth((x-start)/d), mix=(a,b,t)=>a+(b-a)*t;
const {PI,sin,cos}=Math,TAU=PI*2;
function local(c,x,y,fn,scale=1,alpha=1){
  if (alpha<=.001||scale<=0) return;
  c.save();c.translate(x,y);c.scale(scale,scale);c.globalAlpha*=clamp(alpha);fn();c.restore();
}
function rect(c,x,y,w,h,r,f,st,l=2){
  c.beginPath();c.roundRect(x,y,w,h,r);
  if(f){c.fillStyle=f;c.fill()} if(st){c.strokeStyle=st;c.lineWidth=l;c.stroke()}
}
function dot(c,x,y,r,f,st,l=2){
  c.beginPath();c.arc(x,y,r,0,TAU);if(f){c.fillStyle=f;c.fill()} if(st){c.strokeStyle=st;c.lineWidth=l;c.stroke()}
}
function path(c,p,col,w=3,fill=null){
  c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(col){c.strokeStyle=col;c.lineWidth=w;c.stroke()}
}
function label(c,s,x,y,size=40,col=FG,align='left',bold=600,font=baseFont){
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.font=bold+' '+size+'px '+font;c.fillText(s,x,y);
}
function mono(c,s,x,y,size=32,col=DIM,align='left',weight=500){label(c,s,x,y,size,col,align,weight,'Consolas, monospace')}
function mid(c,s,x,y,size,col,bold=600){label(c,s,x,y,size,col,'center',bold)}
function glow(c,x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function beam(c,x,y,X,Y,t,color=M,weight=4,n=2){
  path(c,[[x,y],[X,Y]],color+'55',weight);const theta=Math.atan2(Y-y,X-x);
  local(c,X,Y,()=>{c.rotate(theta);path(c,[[-16,-10],[0,0],[-16,10]],color,4)});
  for(let k=0;k<n;k++){
    const u=((t*.53+20+k/n)%1);local(c,mix(x,X,u),mix(y,Y,u),()=>{
      c.rotate(theta);path(c,[[-21,0],[0,0]],color+'99',weight);dot(c,0,0,weight*1.5,color)
    },1,Math.min(1,u*12,(1-u)*10))
  }
}
function bars(c,x,y,w,h,t,col=M,count=55,gain=1){
  let gap=w/count;
  for(let j=0;j<count;j++){
    let u=j/count,q=.18+.82*Math.abs(sin(j*.31+t*2.3)*.63+sin(j*.92-t*3.6)*.37);
    let a=3+q*(.45+.55*sin(PI*u))*gain*h;
    path(c,[[x+j*gap,y-a],[x+j*gap,y+a]],col,gap*.53)
  }
}
function trace(c,x,y,w,h,t,col=M,phase=0,amp=()=>1){
  const points=[];for(let j=0;j<=Math.ceil(w/3);j++){
    const v=j/Math.ceil(w/3),k=v*29-t*4.5+phase;
    points.push([x+w*v,y+h*amp(v)*(.53*sin(k)+.26*sin(3.33*k+phase)+.21*cos(1.49*k+phase))])
  }
  path(c,points,col+'1b',15);path(c,points,col,4)
}
function icon(c,x,y,id,col,r=55) {
  local(c,x,y,()=>{
    const line=(...pts)=>path(c,pts,col,5);
    if(id==='play')path(c,[[-12,-21],[21,0],[-12,21]],null,0,col);
    if(id==='pause'){line([-9,-16],[-9,16]);line([9,-16],[9,16])}
    if(id==='mic'){rect(c,-10,-25,20,33,10,null,col,5);c.beginPath();c.arc(0,-2,19,0,PI);c.strokeStyle=col;c.lineWidth=5;c.stroke();line([0,17],[0,25]);line([-10,25],[10,25])}
    if(id==='check')line([-20,0],[-6,14],[22,-15]);
    if(id==='music'){line([-10,11],[-10,-16],[17,-22],[17,6]);dot(c,-18,13,9,col);dot(c,9,8,9,col)}
    if(id==='nav') {line([-12,21],[-12,-5],[17,-5]);line([3,-19],[17,-5],[3,9])}
    if(id==='vol'){path(c,[[-23,-9],[-12,-9],[1,-20],[1,20],[-12,9],[-23,9]],null,0,col);for(let a of [13,23]){c.beginPath();c.arc(0,0,a,-.78,.78);c.lineWidth=4;c.strokeStyle=col;c.stroke()}}
    if(id==='route'){line([-17,17],[-17,-8],[12,-8]);line([-17,3],[10,3],[10,18]);dot(c,-17,18,5,col);dot(c,15,-8,6,col);dot(c,10,18,6,col)}
    if(id==='bt')line([-15,-13],[12,11],[-2,24],[-2,-24],[12,-11],[-15,13]);
    if(id==='head'){c.strokeStyle=col;c.lineWidth=5;c.beginPath();c.arc(0,1,20,PI,TAU);c.stroke();rect(c,-22,0,10,21,4,col);rect(c,12,0,10,21,4,col)}
  },r/48)
}
function badge(c,x,y,id,col,r=50){dot(c,x,y,r,col+'12',col+'74',2);icon(c,x,y,id,col,r)}
function reveal(c,b,at,fn,dr=.23){
  const p=e(b,at,dr);local(c,0,22*(1-p),fn,1,p)
}
function drawBg(c,i,t){
  const g=c.createLinearGradient(0,0,1750,1000);g.addColorStop(0,'#0d2033');g.addColorStop(.64,'#081423');g.addColorStop(1,'#060e1c');c.fillStyle=g;c.fillRect(0,0,W,H);
  glow(c,1490,310,760,i>=4&&i<=6?'#b9814430':'#158d9b27');
  c.fillStyle='#9dced617';for(let y=148;y<880;y+=49)for(let x=112;x<1820;x+=49)c.fillRect(x,y,2,2);
  for(let n=0;n<4;n++){
    const q=[];for(let x=0;x<=1920;x+=20) q.push([x,862+27*sin(x*.005+t*.24+n*.12)+n*9+28*cos(x*.0026-t*.51)]);
    path(c,q,'#4fc9d111',1.6)
  }
}
const group=['开场','系统分层','系统分层','双路径','控制指令','控制指令','控制指令','声音采样','声音采样','源码追踪','源码追踪','音轨混合','硬件输出','故障排查','故障排查','回顾','课后思考'];
function frame(c,i,t,a,percent){
  const accent=(i>=4&&i<=6)?O:M;
  bars(c,114,85,63,25,t,accent,7);
  label(c,'Android 系统精读',200,82,32,FG,'left',700);
  path(c,[[513,65],[513,100]],'#547389',2);label(c,'第 01 课',548,82,30,DIM,'left',500);
  if(i>0){label(c,group[i],1670,83,31,accent,'right');mono(c,String(i+1).padStart(2,'0')+' / 17',1812,84,28,DIM,'right')}
  path(c,[[112,136],[1808,136]],'#294157',2);
  if(i) {
    let v=e(t,0,.42);
    label(c,a.title,110+18*(1-v),212,66,FG,'left',700)
  }
  rect(c,112,1022,1696,4,2,'#213749');rect(c,112,1022,Math.max(4,1696*percent),4,2,accent);
}
function opening(c,t,b){
  const nav=e(b,.96,.2)*(1-e(b,2.12,.31));
  const gain=1-.78*nav;
  const a=e(t,0,1);
  glow(c,1438,505,451,'#3ae4ba22');
  for(let j=0;j<3;j++)dot(c,1438,521,276+j*59+7*sin(t+j),null,'#68e2ce22',2);
  local(c,1430,525+6*sin(t*1.37),()=>{
    c.rotate(-.083+.012*sin(t*.7));phone(c,0,0,670,t,{screen:'player',playing:true,progress:.21+t/222,nav,gain})
  },.94+.06*a);
  local(c,0,25*(1-a),()=>{
    label(c,'Android 系统',114,317,98,FG,'left',700);
    label(c,'是如何工作的？',109,457,117,M,'left',700);
    label(c,'从按下播放键，到耳机出声',116,597,47,'#cadaed','left',500);
    bars(c,122,746,772,73,t,M,83,gain);
    local(c,0,0,()=>bars(c,122,746,772,70,t+2.7,O,83,nav),1,nav);
    label(c,nav>.3?'导航播报':'音乐播放',990,744,29,nav>.3?O:M,'center',500);
  })
}
function player(c,t,b){
  const isHome=b<.72,play=b>1.62, tap=Math.max(0,1-Math.abs((b-.55)*5),1-Math.abs((b-1.58)*5));
  const shift=e(b,1.78,.45);
  phone(c,410,576,576,t,{playing:play,screen:isHome?'home':'player',tap,progress:play?Math.max(0,(t-4.9)/222):0});
  headphones(c,1510,544,402,t,e(b,1.7,.56));
  if(shift<1)local(c,0,0,()=>{
    mid(c,isHome?'打开应用':'选好曲目',950,480,55,FG);badge(c,950,622,'play',M,58)
  },1,1-shift);
  local(c,0,0,()=>{
    trace(c,603,551,645,76,t,M);mid(c,'从触摸到声音',925,408,44,FG);
    mid(c,'以有线耳机的普通 PCM 播放为例',920,714,31,DIM,500);
    reveal(c,b,3.1,()=>mid(c,'应用  ·  框架  ·  本地库  ·  HAL  ·  内核',932,800,32,B))
  },1,shift)
}
function app(c,t,b){
  const v=e(b,2,.3);
  phone(c,374,576,576,t,{screen:'player',playing:true,progress:.38+t/222,nav:v,gain:1});
  const show=(j,tag,title,detail,col,id)=>{let y=370+j*183;
    reveal(c,b,tag,()=>{
      badge(c,735,y,id,col,53);label(c,title,837,y-23,43,FG);
      label(c,detail,837,y+43,33,col,'left',500);
      if(j===0)bars(c,1430,y,288,49,t,col,33);
      if(j===1)bars(c,1430,y,288,46,t+1,col,28);
      if(j===2){trace(c,1430,y,288,63,t,M);trace(c,1430,y,288,64,t+4,O,2)}
    })
  };
  show(0,-.3,'音乐播放器','曲目《潮汐》  ·  上次播放位置',M,'music');
  show(1,1.97,'导航应用','准备播报下一次转向',O,'nav');
  show(2,3,'同时出声','两路声音相互干扰',RED,'vol')
}
function two(c,t,b){
  const row=(y,color,n,labels,sublabels,at)=>{
    const alpha=.22+.78*e(b,at,.22);
    local(c,0,0,()=>{
      label(c,n,131,y,47,color);
      for(let j=0;j<3;j++){
        const x=585+j*506;
        if(j>0)beam(c,x-317,y,x-193,y,t,color,4,1);
        rect(c,x-171,y-91,342,182,24,color+'0e',color+'70',2);
        mid(c,labels[j],x,y-27,43,FG);mono(c,sublabels[j],x,y+36,30,color,'center');
      }
    },1,alpha)
  };
  row(419,O,'控制指令',['申请焦点','系统协调','选择输出'],['AudioManager','AudioService','Audio Policy'],.9);
  row(737,M,'音频数据',['提交采样','处理音轨','硬件输出'],['AudioTrack','AudioFlinger','HAL + Driver'],2.94);
  const v=e(b,1.7,.3);if(v) local(c,0,0,()=>{
    path(c,[[1597,514],[1597,639]],O+'66',3);beam(c,1597,522,1597,624,t,O,3,1)
  },1,v)
}

function focus(c,t,b){
  const z=e(b,1.42,.42),u=e(b,2.3,.38),muted=e(b,3.85,.26);
  const node=(x,name,detail,ico,col)=>{
    badge(c,x,460,ico,col,76);mid(c,name,x,620,49,FG);mono(c,detail,x,694,33,col,'center')
  };
  node(340,'音乐应用','AudioManager','music',O);
  node(1580,'系统服务','AudioService','mic',B);
  beam(c,465,404,1445,404,t,O,4,4);
  mono(c,'requestAudioFocus(…)',960,345,40,O,'center');
  local(c,0,0,()=>{
    beam(c,1445,540,465,540,t+.32,B,4,4);
    mid(c,'焦点申请通过',957,600,38,B);mono(c,'Binder',960,470,34,DIM,'center')
  },1,z);
  local(c,0,0,()=>{
    badge(c,629,798,'mic',O,34);
    label(c,'轮到你发言',693,795,38,O);mid(c,muted>.1?'≠':'…',964,794,54,FG);
    label(c,'话筒已经出声',1032,795,38,M);bars(c,1330,798,177,30,t,M,26,.12+muted)
  },1,u)
}
function duck(c,t,b){
  const v=e(b,1.3,.66),restore=e(b,4,.48),d=v*(1-restore);
  const nav=e(b,.1,.27)*(1-e(b,4.02,.38));
  phone(c,354,576,576,t,{screen:'player',playing:true,nav,gain:1-.75*d,progress:.32+t/222});
  const x=674,w=1080;
  const env=u=>1-.74*e(u,.25,.08)*(1-e(u,.71,.08));
  const pos=.015+.97*(b/5);
  rect(c,x+w*.29,371,w*.46,316,17,O+'13');
  label(c,'音乐',x,330,36,M);mid(c,'导航播报',x+w*.52,330,36,O);
  label(c,'恢复',x+w,330,36,M,'right');
  for(let r=0;r<5;r++)path(c,[[x,382+r*72],[x+w,382+r*72]],'#203950',1);
  for(let j=0;j<118;j++){
    const f=j/117,px=x+w*f,k=sin(f*31)+sin(f*85);
    const a=env(f)*(94+k*21);
    path(c,[[px,539-a],[px,539+a]],f<pos?M:'#366269',5);
    if(f>=.29&&f<=.75){let h=18+69*Math.abs(sin(f*44)*cos(f*11));path(c,[[px,540-h],[px,540+h]],f<pos?O:'#986b42',4)}
  }
  path(c,[[x+pos*w,365],[x+pos*w,699]],FG,3);dot(c,x+pos*w,696,7,FG);
  label(c,'音乐增益',x,763,36,DIM);rect(c,x+189,754,535,20,10,'#244156');rect(c,x+189,754,535*(1-.74*d),20,10,M);
  label(c,d>.5?'暂时压低':(restore>.5?'已恢复':'正常播放'),x+w,763,38,d>.5?O:M,'right');
  mono(c,'AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK',x,838,29,DIM)
}
function rules(c,t,b){
  const v=e(b,2.86,.25),p=e(b,1.98,.24);
  local(c,0,0,()=>{
    local(c,410,548,()=>{
      c.rotate(-.08);
      rect(c,-174,-209,344,426,14,'#355986');rect(c,-160,-218,342,424,14,'#e4e8de');
      rect(c,-173,-224,336,419,14,'#186f74');rect(c,-151,-224,5,416,1,'#7bd4c8');
      mid(c,'有声书',7,-94,53,FG);bars(c,-103,5,225,54,t,M,29,1-p*.94);
      mid(c,'第  3  章',5,110,32,'#a8e3de')
    });
    label(c,'导航播报中',776,402,42,O);
    bars(c,780,514,928,83,t,M,89,.55*(1-p));bars(c,780,514,928,75,t+1,O,89);
    badge(c,818,703,p>.5?'pause':'play',p>.5?O:M,47);
    label(c,p>.5?'暂停朗读，保留听到的位置':'两段人声同时出现',910,699,45,FG)
  },1,1-v);
  local(c,0,0,()=>{
    [['焦点','谁先说','mic',O],['音量','声音多大','vol',B],['路由','从哪里响','route',M]].forEach(([s,q,k,col],j)=>{
      let x=412+542*j,z=e(b,[3,3.52,4][j],.2);
      local(c,x,0,()=>{
        for(let d=0;d<2;d++)dot(c,0,463,107+d*22+6*sin(t*2+j),null,col+'35',2);
        badge(c,0,463,k,col,85);mid(c,s,0,670,62,col);mid(c,q,0,763,40,FG,500)
      },1,.21+z*.79)
    })
  },1,v)
}
function source(c,t,b){
  rect(c,119,304,1682,359,24,'#06101d','#27475c');
  dot(c,168,355,8,M);mono(c,'AOSP  /  AudioTrack.java  /  write(short[], …)',200,353,32,DIM);
  path(c,[[119,400],[1801,400]],'#224058',2);
  const q=e(b,.94,.23);
  local(c,0,0,()=>{rect(c,151,423,1609,62,7,'#17393c');rect(c,151,423,7,62,3,M)},1,q);
  mono(c,'final int ret = ',206,454,41,FG);mono(c,'native_write_short(',567,454,41,M,'left',700);
  mono(c,'    audioData, offsetInShorts, sizeInShorts,',206,526,40,FG);
  mono(c,'    mAudioFormat, writeMode == WRITE_BLOCKING);',206,598,40,FG);
  const d=e(b,1.85,.34),m=e(b,3,.44);
  label(c,'Java',192,766,49,B);beam(c,350,767,624,767,t,B,4,2);
  rect(c,668,713,240,106,18,'#443625','#b88955',2);mono(c,'JNI',788,767,54,O,'center',700);
  local(c,0,0,()=>{
    beam(c,948,767,1203,767,t,M,4,2);mid(c,'C / C++',1349,764,47,M);
    local(c,0,0,()=>{path(c,[[155,732],[155,840],[1499,840],[1499,732]],B+'a0',3);mid(c,'可在同一进程',1661,770,36,FG)},1,m);
  },1,d)
}
function mixer(c,t,b){
  const d=e(b,2.9,.35);
  [393,557,756].forEach((y,j)=>{
    const col=[M,O,B][j],head=['音乐','导航','混合输出'][j],x=456,w=878;
    local(c,0,0,()=>{
      label(c,head,151,y,45,col);
      path(c,[[x-30,y],[x+w+15,y]],'#34546b',2);
      let pts=[];
      for(let n=0;n<=330;n++){
        const u=n/330,a=35*sin(u*58-5*t)+18*cos(u*90-11*t),v=sin(PI*u)**2*(37*cos(u*67+4*t)+23*cos(u*119-4*t)),f=1-.68*d;
        pts.push([x+u*w,y+[a*f,v,a*f+v][j]])
      }
      path(c,pts,col+'25',14);path(c,pts,col,4);
      if(!j){label(c,'增益',1421,y,33,DIM);rect(c,1532,y-7,221,14,7,'#25475a');rect(c,1532,y-7,221*(1-.68*d),14,7,M)}
      if(j===1)mid(c,'前方路口右转',1594,y,36,O);
      if(j===2){beam(c,1386,y,1503,y,t,B,3,1);headphones(c,1638,y,166,t,1)}
    },1,.16+.84*e(b,[0,1.25,3.35][j],.27))
  });
  path(c,[[140,648],[1770,648]],'#365970',2);mid(c,'+',330,483,47,DIM);
}
function chip(c,x,y,s,title,col){
  local(c,x,y,()=>{
    for(let j=0;j<9;j++){
      const d=-80+20*j;
      for(let k of [-1,1]){
        path(c,[[d,k*93],[d,k*122]],col+'b8',7);path(c,[[k*93,d],[k*122,d]],col+'b8',7)
      }
    }
    rect(c,-103,-103,206,206,15,'#132e45',col,3);rect(c,-86,-86,172,172,9,'#183c52',col+'66',2);
    mono(c,title,0,0,45,col,'center',700);dot(c,-66,-65,6,col)
  },s)
}
function hardware(c,t,b){
  let turn=e(b,1.58,.28),pump=e(b,3.3,.25),p=e(b,3.85,.45);
  let x=302;badge(c,x,522,'vol',M,83);mid(c,'音频 HAL',x,721,47,M);mid(c,'统一接口',x,795,33,DIM);
  beam(c,430,520,591,520,t,M,4);
  local(c,0,0,()=>{
    chip(c,784,523,.92,'OEM',B);mid(c,'厂商实现',784,721,47,B);mid(c,'适配芯片',784,795,33,DIM)
  },1,.22+e(b,.83,.26)*.78);
  local(c,0,0,()=>{
    beam(c,948,520,1091,520,t,B,4);
    chip(c,1243,523,.87,'I/O',O);mid(c,'内核驱动',1243,721,47,O);mid(c,'控制硬件',1243,795,33,DIM)
  },1,.22+e(b,2.52,.26)*.78);
  local(c,0,0,()=>{
    beam(c,1395,520,1510,520,t,O,4,1);
    headphones(c,1663,515,244,t,pump);mid(c,'有线耳机',1663,721,44,FG);mid(c,'振膜发声',1663,795,33,DIM)
  },1,.22+e(b,2.99,.27)*.78);
  if(p>0){for(let k=0;k<3;k++){let z=(t*.85+k/3)%1;local(c,0,0,()=>dot(c,1663,520,127+z*79,null,M,3),1,p*(1-z)*.67)}}
  if(turn>0) local(c,0,0,()=>{mono(c,'AudioFlinger',296,329,34,M,'center');path(c,[[296,357],[296,402]],M,3)},1,turn)
}

function troubleshoot(c,t,b){
  phone(c,362,576,576,t,{playing:true,screen:'player',progress:.4+t/222});
  const z=e(b,1,.35);
  
  label(c,'当前状态',661,339,34,DIM);label(c,'耳机无声',877,336,50,RED);
  headphones(c,1592,527,270,t,0);
  local(c,1588,710,()=>{dot(c,0,0,48,'#422d37',RED,3);icon(c,0,0,'vol',RED,40);path(c,[[-29,28],[29,-28]],RED,6)},1,z);
  [['解码输出','有采样',2],['缓冲区','正在消耗',2.47],['媒体音量','已开启',3],['播放状态','未暂停',3.46]].forEach(([q,r,k],j)=>{
    const y=449+j*93,aa=e(b,k,.17);
    label(c,q,666,y,36,FG,'left',500);
    path(c,[[661,y+47],[1300,y+47]],'#233c50',1.5);
    if(aa<=.01) label(c,'待检查',1035,y,33,'#57738a');
    else local(c,0,0,()=>{label(c,r,1035,y,34,M);icon(c,1263,y,'check',M,42)},1,aa)
  });
  reveal(c,b,4,()=>label(c,'还漏了哪一步？',664,841,40,O));
}
function routing(c,t,b){
  const v=e(b,1.23,.36);
  phone(c,332,576,576,t,{screen:'player',playing:true,progress:.52+t/222});
  const x=754;
  mid(c,'媒体输出',x,402,38,DIM);badge(c,x,562,'route',B,69);
  beam(c,509,562,642,562,t,B,3,1);
  const route=(y,val,name,id,col)=>{
    path(c,[[852,562],[987,562],[987,y],[1156,y]],val>.46?col:'#284155',5);
    local(c,0,0,()=>{
      for(let k=0;k<4;k++){
        const u=((t*.48+k/4)%1);let X=u<.3?852+135*u/.3:u<.62?987:987+169*(u-.62)/.38;
        let Y=u<.3?562:u<.62?562+(y-562)*(u-.3)/.32:y;
        dot(c,X,Y,8,col)
      }
    },1,val);
    local(c,0,0,()=>{
      badge(c,1235,y,id,col,52);label(c,name,1327,y-19,42,FG);
      label(c,val>.5?'当前输出':'可用设备',1327,y+42,32,col,'left',500);
      bars(c,1627,y,141,64,t,col,17,val);
    },1,.36+.64*val)
  };
  route(410,1-v,'客厅音箱','bt',O);route(708,v,'有线耳机','head',M);
  dot(c,987,562,10,B);
  reveal(c,b,2.28,()=>mid(c,'检查实际选中的设备',1021,836,38,M))
}
function recap(c,t,b){
  phone(c,358,576,576,t,{screen:'player',progress:.53+t/222,playing:true,tap:Math.max(0,1-Math.abs(b-.72)*5)});
  const items=[['应用','选曲、响应播放',M,.48],['应用框架','协调音频焦点',O,1.45],['运行时与本地库','执行代码、处理采样',B,1.95],['硬件抽象层','对接厂商实现',V,2.45],['内核与驱动','配合硬件输出',M,2.99]];
  const hot=e(b,4,.3);
  items.forEach(([k,v,col,at],j)=>{
    const y=340+108*j,p=e(b,at,.23);local(c,0,0,()=>{
      rect(c,661,y-42,1077,88,17,col+'10',col+'52',1.8);
      mono(c,'0'+(j+1),699,y,32,col);
      label(c,k,814,y,39,FG);label(c,v,1288,y,36,col,'left',500);
      if(p>.1) dot(c,1697,y,7+3*sin(t*4+j),col);
    },1,.25+.75*p)
  });
  local(c,0,0,()=>{
    mid(c,'控制指令',944,845,36,O);mid(c,'声音数据',1450,845,36,M);
    beam(c,1070,845,1185,845,t,O,3,1);beam(c,1215,845,1328,845,t,M,3,1)
  },1,hot)
}
function question(c,t,b){
  const p=e(b,2.98,.24),q=e(b,3.94,.31);
  label(c,'把解码放进 Service，界面就一定不卡吗？',124,345,57,FG);
  const track=(y,col,key,name)=>{
    label(c,key,135,y-23,43,col);mono(c,name,135,y+36,28,DIM);
    path(c,[[464,y],[1735,y]],'#2b4159',3);
    for(let j=0;j<21;j++){
      let x=477+61*j;path(c,[[x,y+47],[x,y+58]],'#546c82',2)
    }
  };
  track(544,B,'主线程','main');track(765,M,'工作线程','worker');
  const a=e(b,.98,.32);
  local(c,0,0,()=>{
    for(let j=0;j<5;j++){
      const x=[468,664,1191,1387,1583][j];rect(c,x,506,169,76,14,'#143656',B+'9b',2);
      mid(c,j===1?'回调':'界面更新',x+84,542,30,B)
    }
    const y=mix(544,765,q);
    rect(c,860,y-38,304,76,12,q>.5?'#12493f':'#563a25',q>.5?M:O,2);
    mid(c,'耗时解码',1012,y,36,q>.5?M:O);
    if(q>.1) local(c,0,0,()=>{
      path(c,[[784,598],[784,765],[842,765]],M,3);path(c,[[829,755],[843,765],[829,775]],M,3);
      for(let j=0;j<2;j++){rect(c,864+154*j,506,141,76,13,'#143656',B+'b9');mid(c,'更新',934+154*j,542,31,B)}
    },1,q);
    const u=469+(t*178)%1282;
    path(c,[[u,461],[u,610]],'#f3f8ff83',2);dot(c,u,461,5,FG);
  },1,a);
  if(p>0) local(c,0,0,()=>mid(c,q>.65?'把耗时任务交给工作线程':'默认回调仍在主线程',1410,667,35,q>.65?M:O),1,p)
}
const scenes=[opening,player,app,two,focus,duck,rules,null,null,source,null,mixer,hardware,troubleshoot,routing,recap,question];
export function paint(c,i,t,a,percent,subtitles=true){
  c.save();c.lineCap='round';c.lineJoin='round';
  const rows=a.rows;let j=rows.findLastIndex(r=>r[0]<=t);if(j<0)j=0;
  const r=rows[j],next=rows[j+1]?.[0]??a.seconds;
  const b=j+clamp((t-r[0])/(next-r[0]));
  drawBg(c,i,t);frame(c,i,t,a,(i+clamp(t/a.seconds))/scenes.length);
  const fade=i===0?1:e(t,0,.32);
  local(c,(1-fade)*45,0,()=>{
    if(scenes[i])scenes[i](c,t,b);else sampleScene(c,i,t,b)
  },1,fade);
  if(subtitles&&t>=r[0]-.03&&t<Math.min(r[1]+.13,next)){
    const txt=r[2].replace(/[，。]$/,'');
    c.font='600 46px '+baseFont;
    const w=Math.min(1710,c.measureText(txt).width+92);
    rect(c,960-w*.5,905,w,89,20,'#030b15dc');
    mid(c,txt,960,946,46,'#ffffff',600)
  }
  if(i===16&&t>a.seconds-.56){
    c.fillStyle='rgba(5,12,23,'+e(t,a.seconds-.56,.53)+')';c.fillRect(0,0,1920,1080)
  }
  c.restore()
}
