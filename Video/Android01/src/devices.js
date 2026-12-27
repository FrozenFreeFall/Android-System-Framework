// Both illustrations share only standard Canvas 2D operations.
const T=Math.PI*2, M='#54ebc1', W='#f3f8ff', clamp=v=>Math.max(0,Math.min(1,+v||0));
function g(c,x,y,u,v,...colors){
  const f=c.createLinearGradient(x,y,u,v);
  colors.forEach((s,i)=>f.addColorStop(i/(colors.length-1),s));
  return f;
}
function paint(c,f,s,w){
  if(f){c.fillStyle=f;c.fill();}
  if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke();}
}
function box(c,x,y,w,h,r,f,s,l=1){
  r=Math.min(r,w/2,h/2);
  c.beginPath();c.moveTo(x+r,y);
  c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);
  c.closePath();paint(c,f,s,l);
}
function oval(c,x,y,a,b,f,s,w=1){c.beginPath();c.ellipse(x,y,a,b,0,0,T);paint(c,f,s,w)}
function dot(c,x,y,r,f,s,w=1){oval(c,x,y,r,r,f,s,w)}
function glow(c,x,y,r,f){
  const v=c.createRadialGradient(x,y,0,x,y,r);
  v.addColorStop(0,f);v.addColorStop(1,'rgba(0,0,0,0)');dot(c,x,y,r,v);
}
function path(c,a,f,s,w=1){
  c.beginPath();a.forEach((p,i)=>{
    if(!i)c.moveTo(...p);
    else if(p.length===2)c.lineTo(...p);
    else if(p.length===4)c.quadraticCurveTo(...p);
    else c.bezierCurveTo(...p);
  });
  if(f)c.closePath();paint(c,f,s,w);
}
function line(c,a,s,w=1){path(c,a,null,s,w)}
function arc(c,x,y,r,a,b,s,w){
  c.beginPath();c.arc(x,y,r,a,b);paint(c,null,s,w);
}
function text(c,v,x,y,size,f=W,bold=false,align='center'){
  c.font=(bold?'bold ':'normal ')+size+'px "Microsoft YaHei", "Noto Sans SC", sans-serif';
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=f;c.fillText(v,x,y);
}
// Original cover "Tide". Different ripple speeds make the cape look far away.
function coast(c,x,y,size,t){
  c.save();c.translate(x,y);c.scale(size/300,size/300);
  c.fillStyle=g(c,0,0,0,185,'#124568','#488898','#c5c7b3','#ffd299','#ff9667');
  c.fillRect(0,0,300,300);
  glow(c,186,109,103,'rgba(255,193,109,.78)');
  dot(c,186,109,32,g(c,186,77,186,141,'#fffbe0','#ffda9a'));
  path(c,[[0,71],[61,84,88,64,146,80],[80,75,45,90,0,80]],'#fff1d12b');
  path(c,[[300,94],[244,83,240,109,173,100],[230,102,250,87,300,89]],'#fff1d142');
  for(const [bx,by,k] of [[92,87,1],[74,78,.62],[105,72,.48]]){
    c.save();c.translate(bx,by);c.scale(k,k);
    line(c,[[-7,-4],[-1,-3,0,0],[3,-4,8,-4]],'#23415b',1.8);c.restore();
  }
  path(c,[[0,87],[32,93],[61,117],[84,112],[130,141],[146,138],[185,163],[0,182]],'#788796');
  path(c,[[300,86],[268,109],[259,108],[246,124],[226,132],[203,153],[175,162],[300,170]],'#8f8e97');
  path(c,[[0,98],[16,109],[26,115],[40,135],[62,139],[72,146],[87,145],[137,164],[0,172]],'#426681');
  path(c,[[300,107],[286,113],[274,132],[259,134],[245,145],[233,149],[212,163],[300,165]],'#4c657d');
  c.fillStyle=g(c,0,161,0,300,'#f8bc87','#74a1a1','#24677d','#0d3e60','#092b48');
  c.fillRect(0,161,300,140);
  path(c,[[0,121],[12,129],[31,143],[45,148],[60,160],[95,165],[113,170],[0,173]],'#234963');
  path(c,[[300,132],[284,144],[278,153],[262,158],[239,169],[221,172],[300,177]],'#2e4e6b');
  path(c,[[0,160],[21,166],[33,174],[68,181],[83,187],[0,189]],'#193e59');
  c.save();
  const alpha=c.globalAlpha;
  for(let i=0;i<32;i++){
    const f=i/32,py=163+125*f*f,px=186+(5+24*f)*Math.sin(i*9.8+t*.7);
    const w=(10+58*f)*(.77+.23*Math.sin(t*1.2+i*3));
    c.globalAlpha=alpha*.87*(1-f);
    line(c,[[px-w*.5,py],[px+w*.5,py]],'#ffe2a4',1+f*2);
  }
  c.restore();
  for(let i=0;i<21;i++){
    const px=(i*137)%300,py=184+(i*31)%112;
    line(c,[[px,py],[px+11+9*Math.sin(i+t*.45),py]],'#b5edf044',1.25);
  }
  c.save();c.translate(115,212+Math.sin(t*1.35)*1.3);
  path(c,[[-20,0],[17,-1],[11,5],[-14,5]],'#0a263d');
  line(c,[[0,-38],[0,0]],'#123147',1.5);
  path(c,[[-2,-36],[-7,-18,-19,-4],[-2,-5]],'#fff0cb');
  path(c,[[2,-28],[12,-10,13,-5],[2,-5]],'#ffc286');
  line(c,[[-18,8],[16,8]],'#9ad7c877',1.5);
  line(c,[[-10,12],[7,12]],'#9ad7c844',1.3);
  c.restore();
  path(c,[[300,215],[271,223],[251,241],[225,244],[205,257],[178,260],[153,276],[130,282],[106,300],[300,300]],'#102d49');
  path(c,[[300,237],[255,247],[243,267],[223,266],[200,289],[178,300],[300,300]],'#091e37');
  path(c,[[0,231],[19,238],[30,254],[66,266],[79,282],[110,294],[125,300],[0,300]],'#0b223a');
  c.restore();
}
function frame(c){
  box(c,0,173,9,107,4,g(c,0,0,7,0,'#799bb5','#d9edff','#617c93','#0d1a28'));
  box(c,391,242,9,73,4,g(c,391,0,400,0,'#152d44','#9eb8cb','#304c65'));
  const metal=g(c,6,0,379,800,'#a8bcce','#5c7189','#10293f','#7991a7','#253c55','#102439','#7d97ac','#1a3147','#597589');
  box(c,3.5,1,393,798,55,metal,'#a9cfecaa',1.15);
  box(c,7.5,5,385,790,51,'#030910','#000710',1.5);
  box(c,9.5,7,381,786,49,null,'#718a9e66',.9);
  box(c,13,11,374,778,46,'#0a192b');c.clip();
}
function status(c){
  text(c,'9:41',67,41,17,W,true);
  dot(c,200,35,11,'#020912','#a0cced30');dot(c,200,35,5,'#0d263c');dot(c,198.5,33.5,2,'#48617a');
  for(let i=0;i<4;i++)box(c,275+i*5,46-3.5*(i+1),3.3,3.5*(i+1),1.5,W);
  for(let i=0;i<2;i++)arc(c,311,45,6+i*5,-2.35,-.79,W,2.5);
  dot(c,311,45,1.6,W);
  box(c,331,33,23,12,3,null,W,1.6);box(c,333.6,35.5,16.5,7,1.2,W);box(c,356,36.5,2.2,5,1,W);
  box(c,142,765,116,5,2.5,'#edf7ffcf');
}
function touch(c,x,y,v){
  if(!v)return;
  c.save();c.globalAlpha*=v;
  dot(c,x,y,45+20*(1-v),'#54ebc12e',M,2.5);
  dot(c,x,y,34+16*(1-v),null,'#e6fff4',1.8);
  dot(c,x+5,y+9,14,'#ffffffa8','#fff',1.4);
  c.restore();
}
function home(c,t,tap){
  coast(c,-260,0,815,t);
  c.fillStyle=g(c,0,0,0,800,'#061c389d','#10263b52','#0014248f','#081424ee');c.fillRect(0,0,400,800);
  text(c,'09:41',200,126,85);text(c,'星期日  ·  晴',200,188,22,W,true);
  const icon=(x,y,color)=>box(c,x-33,y-33,66,66,18,color,'#ffffff55',1.1);
  icon(87,524,g(c,87,493,87,557,'#BDDDF2','#7696b6'));
  box(c,66,511,42,30,7,'#14314a');box(c,79,507,16,6,2,'#14314a');
  dot(c,87,526,10,'#3a7397','#b5d5eb',2);dot(c,87,526,5,'#12263c');dot(c,100,517,2,'#ffdc8c');
  icon(200,524,g(c,180,490,220,559,'#a5ffdd','#32dfad','#13a79c'));
  path(c,[[192,510],[217,504],[217,529],[212,529],[212,515],[197,519],[197,535],[192,535]],'#062939');
  oval(c,189,535,8,6,'#062939');oval(c,209,530,8,6,'#062939');
  icon(313,524,g(c,313,491,313,555,'#ffdb9c','#f18b67'));
  dot(c,325,512,5,W);path(c,[[290,539],[305,514],[316,530],[324,521],[337,539]],W);
  ['相机','音乐','相册'].forEach((s,i)=>text(c,s,87+113*i,581,20,W,true));
  touch(c,200,524,tap);
  dot(c,193,626,3.5,M);dot(c,207,626,3.5,'#ffffff66');
  box(c,36,659,328,84,32,'#dcefff20','#ffffff35');
  for(let i=0;i<4;i++)dot(c,84+77.5*i,701,25,['#42c397','#469ee9','#3784a3','#9eacc0'][i]);
  path(c,[[71,690],[77,687],[83,696],[79,700],[81,705,87,708],[91,704],[100,710],[97,716],[77,717,69,695]],W);
  box(c,148,691,27,19,6,W);path(c,[[152,708],[152,715],[161,708]],W);
  dot(c,239,701,14,null,W,2.3);oval(c,239,701,6.5,14,null,W,1.7);line(c,[[225,701],[253,701]],W,2);
  for(let i=0;i<8;i++){
    const u=Math.cos(i*T/8),v=Math.sin(i*T/8);
    line(c,[[316.5+u*9,701+v*9],[316.5+u*14,701+v*14]],W,5);
  }
  dot(c,316.5,701,9,null,W,5);
}
function clock(s){
  const v=Math.floor(s);
  return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');
}
function player(c,t,playing,gain,progress,tap){
  c.fillStyle=g(c,0,10,0,786,'#1b344b','#11283b','#0c1d30','#091729');c.fillRect(0,0,400,800);
  glow(c,200,250,270,'rgba(73,198,190,.27)');
  line(c,[[48,92],[58,101],[68,92]],W,2.8);
  text(c,'音乐播放器',200,97,21,W,true);
  for(let i=0;i<3;i++) dot(c,333+9*i,97,2.4,W);
  c.save();box(c,52,135,296,296,21,null);c.clip();coast(c,52,135,296,t);c.restore();
  box(c,52,135,296,296,21,null,'#d9fff845',1.25);
  text(c,'潮汐',51,480,36,W,true,'left');
  text(c,'海岸录音室',52,519,20,'#a4bcd0',false,'left');
  if(playing)for(let i=0;i<4;i++){
    const h=5+19*gain*(.52+.48*Math.sin(t*8+i*2.35));
    box(c,138+i*6.2,480-h/2,3.8,h,2,M);
  }
  path(c,[[329,505],[323,499,310,491,310,481],[310,470,323,467,329,477],
    [335,467,348,470,348,481],[348,491,335,499,329,505]],null,M,2.7);
  const left=52,w=296,py=568;
  for(let i=0;i<53;i++){
    const pos=i/52,env=(.54+.26*Math.sin(i*.83)+.2*Math.sin(i*1.94))*(.8-.2*Math.cos(i*.41));
    const h=5+40*env*(playing?gain*(.8+.2*Math.sin(t*6.2+i*.38)):.72);
    box(c,left+w*pos-1.8,py-h/2,3.6,h,1.8,pos<=progress?M:'#5b7589');
  }
  dot(c,left+w*progress,py,5.5,W);
  text(c,clock(progress*222),52,608,17,'#b7cce0',false,'left');
  text(c,'03:42',348,608,17,'#b7cce0',false,'right');
  for(const dir of [-1,1]){
    c.save();c.translate(200+dir*86,670);c.scale(dir,1);
    path(c,[[-11,-12],[7,0],[-11,12]],W);box(c,7,-12,4,24,2,W);c.restore();
  }
  const muted='#a4bcd0';
  line(c,[[43,663],[49,663],[56,663,56,678,64,678],[69,678]],muted,2.6);
  line(c,[[65,674],[69,678],[65,682]],muted,2.6);
  line(c,[[43,678],[49,678],[52,678,53,674]],muted,2.6);
  line(c,[[58,667],[61,663,64,663],[69,663]],muted,2.6);
  line(c,[[65,659],[69,663],[65,667]],muted,2.6);
  for(let i=0;i<3;i++){
    dot(c,332,662+8*i,1.8,muted);
    line(c,[[339,662+8*i],[356,662+8*i]],muted,2.5);
  }
  glow(c,200,670,65,'rgba(59,250,193,.21)');
  dot(c,200,670,41,g(c,180,636,220,708,'#99ffdc',M,'#2ccfae'),'#cdfff483',1.3);
  if(playing)for(const px of [188,204])box(c,px,656,8,28,2,'#052537');
  else path(c,[[191,654],[215,670],[191,686]],'#052537');
  touch(c,200,670,tap);
}
function navigation(c,v){
  c.save();c.translate(0,-124*(1-v));c.globalAlpha*=v;
  box(c,29,75,342,98,21,'#000a1899');
  box(c,29,69,342,98,21,'#14263a','#ffbf73',2);
  box(c,45,88,60,60,15,g(c,45,88,105,148,'#ffdb9c','#ffac50'));
  line(c,[[68,134],[68,118],[68,111,76,111],[88,111]],'#34241c',5.5);
  line(c,[[80,103],[88,111],[80,119]],'#34241c',5.5);
  text(c,'前方 200 米',124,103,20,'#ffbf73',false,'left');text(c,'请向右转',124,137,26,W,true,'left');
  c.restore();
}
/** Handset centered at (x,y). Dimensions 0.5h × h. Time in seconds. */
export function phone(ctx,x,y,h,t,opts={}){
  if(!(h>0))return;
  ctx.save();ctx.translate(x,y);ctx.scale(h/800,h/800);ctx.translate(-200,-400);
  ctx.lineCap='round';ctx.lineJoin='round';
  frame(ctx);
  const tap=clamp(opts.tap),nav=clamp(opts.nav);
  if(opts.screen==='home')home(ctx,t,tap);
  else player(ctx,t,!!opts.playing,clamp(opts.gain??1),clamp(opts.progress??.32),tap);
  status(ctx);if(nav)navigation(ctx,nav);
  ctx.restore();
}

// One half of the suspension, the brushed metal cup and the inner cushion.
function ear(c,right,t,active){
  c.save();
  if(right){c.translate(400,0);c.scale(-1,1)}
  const steel=g(c,8,0,58,0,'#1e3447','#91aabf','#d5e8ee','#425a74','#111e32');
  const hinge=[[35,133],[17,186,19,254,37,292]];
  line(c,hinge,'#0b1825',29);line(c,hinge,steel,23);
  line(c,[[27,168],[18,215,25,242]],'#142d41',4);
  box(c,11,175,32,41,8,g(c,11,0,43,0,'#1d354d','#6c879e','#334861','#162b3f'),'#7997ae',1.2);
  line(c,[[15,202],[39,202]],active?M:'#618a9b',2.5);
  c.translate(77,309);c.rotate(-.244);
  // Scalloped caps and a broad circumaural cushion.
  const shell=g(c,-59,-55,21,47,'#7f9db4','#365272','#233d57','#0b1e32','#2b435c');
  box(c,-61,-84,87,168,42,shell,'#658299',1.6);
  oval(c,-14,0,32,87,g(c,-39,-69,3,75,'#abd4e3','#48627d','#1b364f','#486282','#182a40'));
  oval(c,-5,0,28,91,'#132637','#5c7f96',1.8);
  oval(c,3,0,27,91,'#102638',active?'#49bea8':'#426178',2.7);
  const pad=g(c,6,-91,6,92,'#6a869e','#364e64','#192e44','#122538','#091724','#21384a');
  box(c,6,-95,57,190,28,pad,'#607b93',1.25);
  oval(c,44,0,33,94,g(c,20,-80,67,79,'#56748d','#1a3245','#0b1727','#2a4359'),'#486076',1.5);
  oval(c,51,0,20,69,'#08121f','#142437',3);
  oval(c,56,0,14,59,g(c,40,0,70,0,'#030a13','#0b1e2d','#0d2234'));
  line(c,[[28,-75],[16,-49,17,46,28,73]],'#9cbac62b',2);
  for(let i=-4;i<5;i++){
    const y=i*10;
    for(let j=-1;j<2;j++)dot(c,55+j*5,y+(j?0:4),1.1,'#284154');
  }
  box(c,-65,-53,27,106,13,g(c,-65,0,-38,0,'#364f63','#86a4b9','#3d5d79','#162e47'),'#95aec1',1);
  box(c,-62,-48,21,96,10,'#203c55');
  dot(c,-51.5,-29,6,'#132b40','#94b4c9',1.2);
  dot(c,-51.5,-29,2.5,active?M:'#8faec3');
  c.save();c.translate(-51,21);if(right)c.scale(-1,1);
  text(c,right?'R':'L',0,0,13,'#bed7e2',true);c.restore();
  if(active>0){
    const base=c.globalAlpha;
    for(let i=0;i<3;i++){
      const q=((t*.9+i/3)%1+1)%1;
      c.globalAlpha=base*active*Math.sin(q*Math.PI);
      arc(c,44,0,39+q*47,-.54,.54,M,4.6-1.4*q);
    }
  }
  c.restore();
}
/** Centered over-ear headphones, 1.05w high. Active controls sound ripples. */
export function headphones(ctx,x,y,w,t,active=1){
  if(!(w>0))return;
  const c=ctx;c.save();c.translate(x,y);c.scale(w/400,w/400);c.translate(-200,-210);
  c.lineCap='round';c.lineJoin='round';active=clamp(active);
  const band=[[28,179],[31,88,98,26,200,26],[302,26,369,88,372,179]];
  const liner=[[47,153],[64,80,128,44,200,44],[272,44,336,80,353,153]];
  line(c,liner,'#526a7d',34);
  line(c,liner,g(c,0,32,0,154,'#172840','#304760','#182b42','#0a1828'),31);
  line(c,band,'#81a1b7',38);
  line(c,band,g(c,0,10,0,180,'#587890','#334e69','#152d45','#36536b','#1b364d'),35);
  line(c,[[29,147],[44,66,111,12,200,12],[289,12,356,66,371,147]],'#b6d4df80',2.5);
  line(c,[[54,133],[72,75,124,41,200,41],[276,41,328,75,346,133]],'#183349',3);
  for(const side of [false,true])ear(c,side,t,active);
  c.restore();
}

