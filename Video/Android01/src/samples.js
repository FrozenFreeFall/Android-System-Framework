// PCM teaching diagrams. Seekable at arbitrary frames using narration progress b.
const G='#54ebc1',B='#79baff',A='#ffb564',W='#f3f8ff',D='#98b2c8',GRID='#213b52',INK='#081424',PI=Math.PI;
const sat=x=>Math.min(1,Math.max(0,x));
const lerp=(x,y,f)=>x+(y-x)*f;
function step(x,a,b){const u=sat((x-a)/(b-a));return u*u*(3-2*u)}
function fade(c,a,draw){if(a<=0)return;c.save();c.globalAlpha*=sat(a);draw();c.restore()}
function label(c,s,x,y,n,col=W,bold=true,mono=false,align='center'){
 c.font=(bold?'bold ':'')+n+'px '+(mono?'Consolas, ':'')+'"Microsoft YaHei", "Noto Sans SC", sans-serif';
 c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y)
}
function line(c,x,y,X,Y,col,w=2){
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
function dot(c,x,y,r,col){c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=col;c.fill()}
function glow(c,x,y,r,col){
 let grad=c.createRadialGradient(x,y,0,x,y,r*4);
 grad.addColorStop(0,col+'99');grad.addColorStop(1,col+'00');
 dot(c,x,y,r*4,grad);dot(c,x,y,r,col);dot(c,x,y,r*.5,W)
}
function rect(c,x,y,w,h,r,col,stroke){
 c.beginPath();c.roundRect(x,y,w,h,r);
 c.fillStyle=col;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke()}
}
function arrow(c,x,y,col){
 line(c,x-9,y-9,x,y,col,3);line(c,x-9,y+9,x,y,col,3)
}
function flow(c,x,X,y,t,col){
 line(c,x,y,X,y,col+'88',3);arrow(c,X,y,col);
 const n=Math.max(1,Math.round((X-x)/135));
 for(let j=0;j<n;j++){
  let u=(t*140/(X-x)+j/n)%1;
  fade(c,Math.min(u,1-u)*8,()=>glow(c,lerp(x,X,u),y,5,col))
 }
}
function drawFile(c,x,y){
 c.save();c.translate(x,y);
 const f=c.createLinearGradient(-72,-90,66,96);
 f.addColorStop(0,'#204865');f.addColorStop(1,'#0c263b');
 c.beginPath();c.moveTo(-56,-98);c.lineTo(29,-98);c.lineTo(76,-51);c.lineTo(76,82);
 c.quadraticCurveTo(76,98,60,98);c.lineTo(-56,98);c.quadraticCurveTo(-76,98,-76,78);
 c.lineTo(-76,-78);c.quadraticCurveTo(-76,-98,-56,-98);c.closePath();
 c.fillStyle=f;c.fill();c.strokeStyle=B;c.lineWidth=3;c.stroke();
 c.beginPath();c.moveTo(29,-98);c.lineTo(29,-60);c.quadraticCurveTo(29,-51,38,-51);c.lineTo(76,-51);
 c.fillStyle='#265d86';c.fill();c.stroke();
 [9,19,27,15,35,22,12,22,6].forEach((h,i)=>line(c,12*i-48,-6-h,12*i-48,-6+h,B,6));
 label(c,'MP3',0,61,38,W,true,true);c.restore()
}
function drawChip(c,x,y,t){
 c.save();c.translate(x,y);
 for(let j=0;j<4;j++){
  for(let k=-3;k<=3;k++)line(c,k*23,-91,k*23,-108,['#51778a',G,'#51778a',B][j],6);
  c.rotate(PI/2)
 }
 rect(c,-93,-93,186,186,15,'#112f42','#56899c');
 rect(c,-77,-77,154,154,10,'#0b2030','#2b586a');
 dot(c,-63,-63,4,W);
 for(let j=0;j<3;j++){
  const l=-48+j*36,col=[B,'#80d7eb',G][j];
  fade(c,.73+.26*Math.sin(t*5-j),()=>{line(c,l,-30,l+26,0,col,11);line(c,l+26,0,l,30,col,11)})
 }
 c.restore()
}
function decode(c,t,b){
 const y=548,enter=step(b,.7,1.26),chip=step(b,1.68,2.18),data=step(b,2.05,2.44),graph=step(b,3.05,3.84);
 const start=866,end=1718,n=36;
 const x=k=>lerp(start,end,k/n);
 const sample=k=>Math.round(104*Math.sin(.28*k+.4)+42*Math.sin(.57*k-.7));
 fade(c,1-chip,()=>{
  const tip=320+1400*step(b,0,.79);
  flow(c,178,tip,y,t,G);
  for(let j=0;j<103;j++){
   const p=180+15*j;if(p>tip)break;
   const h=(9+54*(1+.65*Math.sin(.12*j-2.1*t))*Math.sin(.29*j-t*3.9)**2)*Math.sin(j*PI/103)*step(tip-p,0,160);
   line(c,p,y-h,p,y+h,G+'b2',5)
  }
 });
 fade(c,1-enter,()=>label(c,'音频数据',960,362,48,G));
 fade(c,enter,()=>{drawFile(c,260,y+24*(1-enter));label(c,'压缩音频',260,736,40)});
 fade(c,chip,()=>{
  flow(c,350,462,y,t,B);drawChip(c,586,y,t);label(c,'解码器',586,736,40);flow(c,706,823,y,t,G)
 });
 fade(c,data,()=>{
  label(c,'PCM 采样值',start,342,39,G,true,false,'left');
  fade(c,graph,()=>{
   for(let j=0;j<=6;j++)line(c,x(j*6),397,x(j*6),697,GRID);
   line(c,start-8,y,end+46,y,'#538098',2);arrow(c,end+47,y,'#538098');
   label(c,'时间',end+44,y-46,28,D,false,false,'right')
  });
  for(let j=0;j<7;j++){
   const k=j*6,p=step(b,2.06+j*.09,2.27+j*.09),lift=step(b,3+j*.085,3.44+j*.085),val=sample(k);
   fade(c,p,()=>{
    label(c,String(val),x(k),lerp(y+22*(1-p),744,lift),lerp(45,34,lift),W,true,true);
    fade(c,lift,()=>{
     line(c,x(k),y,x(k),y-val*lift,G+'8a',3);dot(c,x(k),y-val*lift,8,G)
    })
   })
  }
  fade(c,step(b,3.80,4.36),()=>{
   for(let k=0;k<=n;k++){
    if(k%6!==0){line(c,x(k),y,x(k),y-sample(k),G+'44',2);dot(c,x(k),y-sample(k),5,G)}
    if(k)line(c,x(k-1),y-sample(k-1),x(k),y-sample(k),G,3)
   }
   glow(c,x(24),y-sample(24),9+1.6*Math.sin(t*5),G);
   line(c,x(24)+8,y-sample(24)-7,x(24)+65,346,G,2);
   label(c,'一个样本',x(24)+79,342,32,W,true,false,'left')
  })
 })
}

// 48 kHz: the highlighted region contains 480 stereo frames in 10 ms.
function pcm(c,t,b){
 const x0=413,x1=1745,mid=(x0+x1)/2;
 const zoom=step(b,.08,.92),stereo=step(b,1.99,2.45),depth=step(b,2.95,3.36);
 const span=lerp(40,10,zoom),x=ms=>mid+(ms-5)*(x1-x0)/span;
 const cursor=lerp(0,10,.5+.45*Math.sin(.95*t-1.2));
 const focus=Math.round(lerp(cursor,5.50,step(b,1.75,2.5))*48)/48;
 const h=lerp(103,43,stereo),target=x(focus),L=x(0),R=x(10);
 const signal=(ms,ch)=>ch
   ? .72*Math.cos(1.14*PI*ms+.65)+.26*Math.sin(1.68*PI*ms-1)
   :.66*Math.sin(.68*PI*ms-.1)+.3*Math.cos(1.56*PI*ms+.48);
 const level=ch=>lerp(510,ch?590:451,stereo);
 const sampleY=(ms,ch)=>level(ch)-h*signal(ms,ch);
 const grad=c.createLinearGradient(0,376,0,650);
 grad.addColorStop(0,G+'11');grad.addColorStop(1,B+'08');
 rect(c,L,378,R-L,260,1,grad);
 for(const p of [L,R]){line(c,p,365,p,656,G+'b0');line(c,p,344,p,367,G,3)}
 line(c,L,355,mid-92,355,G,3);line(c,mid+92,355,R-step(b,2.73,2.95)*222,355,G,3);
 label(c,'10 ms',mid,355,46,G,true,true);
 fade(c,depth,()=>label(c,'16 位 / 样本',x1-24,349,32,A,true,false,'right'));
 fade(c,zoom,()=>{
  for(let k=0;k<=10;k++){
   if(k>0&&k<10)line(c,x(k),381,x(k),644,GRID);
   if(k%2===0)label(c,k===10?'10 ms':String(k),x(k),676,28,D,false,true)
  }
 });
 for(let ch=0;ch<2;ch++){
  let col=ch?B:G,y=level(ch);
  fade(c,ch?stereo:1,()=>{
   line(c,x0,y,x1,y,'#48647b');
   fade(c,stereo,()=>{
    label(c,ch?'R':'L',183,y,45,col,true,true);
    label(c,ch?'右声道':'左声道',293,y,37,W)
   });
   if(!ch)fade(c,1-step(b,1.89,2.02),()=>{
    label(c,'48 kHz',254,y-25,47,W,true,true);label(c,'采样率',254,y+35,33,D,false)
   });
   c.strokeStyle=col;c.lineWidth=3;c.beginPath();
   for(let k=0;k<=600;k++){
    const ms=5+(k/600-.5)*span;
    if(!k)c.moveTo(x(ms),sampleY(ms,ch));else c.lineTo(x(ms),sampleY(ms,ch))
   }
   c.stroke()
  })
 }
 line(c,target,379,target,640,A+'9c');
 glow(c,target,sampleY(focus,0),8+1.7*Math.sin(t*6),G);
 fade(c,stereo,()=>{
  glow(c,target,sampleY(focus,1),8+1.7*Math.sin(t*6),B);
  rect(c,target-10,393,20,239,10,A+'14',A);
  fade(c,step(b,2.4,2.66),()=>{
   line(c,target+10,518,target+39,518,A);
   rect(c,target+39,494,125,48,14,INK,A+'7c');
   label(c,'1 帧',target+101,518,31,A)
  })
 });
 const a=step(b,1.03,1.31),result=step(b,4.29,4.65);
 fade(c,1-step(b,.91,1.04),()=>label(c,'每秒 48,000 帧',960,781,46));
 fade(c,a*(1-step(b,1.76,1.90)),()=>{
  label(c,'48,000 帧/秒  ×  0.01 秒',780,781,48);
  fade(c,step(b,1.48,1.78),()=>label(c,'=  480 帧',1314,781,51,G))
 });
 fade(c,step(b,1.90,2.04),()=>{
  const m=960-174*stereo-197*depth-222*step(b,3.85,4.27);
  label(c,'480 帧',m,781,51);
  fade(c,stereo,()=>{
   label(c,'×',m+153,781,48,D);label(c,'2 样本/帧',m+335,781,47,B)
  });
  fade(c,depth,()=>{
   label(c,'×',m+518,781,48,D);label(c,'2 字节/样本',m+720,781,47,A)
  });
  fade(c,result,()=>{
   label(c,'=',m+927,781,51,D);label(c,'1,920 字节',m+1175,781,57,G)
  })
 })
}

// Each highlighted buffer block represents 80 audio frames. At b=3,
// twelve of them must leave the buffer before the new samples can be read.
function queue(c,t,b){
 const settle=step(b,1.87,2.28),wait=step(b,2.14,2.76);
 const played=sat((b-3.96)/.68),finished=step(b,4.69,4.90);
 const y=523,x0=484,pitch=73,x1=x0+pitch*13,center=(x0+x1)/2;
 label(c,'共享缓冲区',center,347,43);
 rect(c,x0-11,y-87,x1-x0+22,174,28,'#0b2033','#35516a');
 for(let k=0;k<13;k++)rect(c,x0+k*pitch+4,y-75,pitch-8,150,12,'#132d42');
 const offset=(1-settle)*((t*2.25)%1)+12*played;
 c.save();c.beginPath();c.rect(x0,y-78,x1-x0,156);c.clip();
 for(let k=-13;k<=12;k++){
  const x=x0+(k+offset)*pitch;
  if(x>=x1||x+pitch<x0)continue;
  const amber=k===0&&wait>.4,tint=amber?A:G;
  const l=Math.floor(t*2.25)*(1-settle);
  const strength=.25+.75*Math.abs(Math.cos((k-l)*1.21));
  rect(c,x+4,y-74,pitch-8,148,12,amber?'#735032':'#164448',tint+'94');
  for(let j=0;j<5;j++){
   const v=12+38*strength*(.5+.5*Math.cos((k*5+j-l*5)*.9));
   line(c,x+17+j*10,y-v,x+17+j*10,y+v,tint,5)
  }
  if(k===0)fade(c,finished,()=>rect(c,x+4,y-74,pitch-8,148,12,'#132d42'))
 }
 c.restore();
 fade(c,1-step(b,2.09,2.35),()=>{
  label(c,'AudioTrack',263,485,40,G,true,true);
  label(c,'播放器',263,550,36);
  flow(c,396,456,y,t,G);flow(c,x1+26,1524,y,t,G);
  label(c,'AudioFlinger',1660,485,36,G,true,true);
  label(c,'音频服务',1660,550,36);
  fade(c,step(b,.87,1.16),()=>{label(c,'写入',263,637,37,A);label(c,'读取',1660,637,37,A)});
  label(c,'音频帧依次排队，先写入的先读出',960,774,42,D,false)
 });
 fade(c,step(b,2.35,2.63),()=>{
  label(c,'播放器',255,489,39);label(c,'写入',255,553,36,A);
  label(c,'音频服务',1660,489,39);label(c,'读取',1660,553,36,G);
  line(c,345,y,456,y,A,3);arrow(c,456,y,A);
  line(c,x1+26,y,1525,y,G,3);arrow(c,1525,y,G);
  const pos=x0+(offset+.5)*pitch;
  fade(c,1-step(b,4.56,4.69),()=>{
   line(c,pos,y+78,pos,640,A,3);label(c,'新数据',pos,671,32,A)
  });
  const q=x0+pitch;
  fade(c,1-step(b,3.83,4.03),()=>{
   line(c,q,410,q,426,G,3);line(c,q,410,x1,410,G,3);line(c,x1,410,x1,426,G,3);
   fade(c,1-step(b,2.88,3.06),()=>label(c,'前面还有 960 帧',960,781,54,G))
  });
  fade(c,step(b,3.85,4.05),()=>{
   line(c,q,410,x1,410,GRID,4);line(c,q,410,lerp(q,x1,played),410,A,5);
   glow(c,lerp(q,x1,played),410,7,A);
   fade(c,finished,()=>{
    label(c,'进入混音与输出环节',x1-104,680,34,A);
    glow(c,1527,y,8,A)
   })
  });
  fade(c,step(b,3.06,3.27),()=>{
   label(c,'960 帧  ÷  48,000 帧/秒',785,782,48);
   fade(c,step(b,3.45,3.88),()=>label(c,'=  20 ms',1328,782,58,G))
  })
 })
}

export function sampleScene(ctx,i,t,b){
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 if(i===7)decode(ctx,t,b);
 if(i===8)pcm(ctx,t,b);
 if(i===10)queue(ctx,t,b);
 ctx.restore()
}

