import {topics} from './topics.js';
const M='#56e9c0',B='#80bbff',O='#ffbb6a',P='#c5b2ff',W='#f4f8ff',D='#a2bbce',BG='#081521',H='#233d54',ink='#061220';
const pi=Math.PI,clamp=n=>Math.max(0,Math.min(1,n));
export const colors=[M,B,O];
function box(c,x,y,w,h,r,col,st,l=2){
 c.beginPath();c.roundRect(x,y,w,h,r);
 if(col){c.fillStyle=col;c.fill()}if(st){c.strokeStyle=st;c.lineWidth=l;c.stroke()}
}
function line(c,p,col,w=3,fill){
 c.beginPath();p.forEach(([x,y],k)=>k?c.lineTo(x,y):c.moveTo(x,y));
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}if(col){c.strokeStyle=col;c.lineWidth=w;c.stroke()}
}
function circle(c,x,y,r,col,st,l=2){
 c.beginPath();c.arc(x,y,r,0,2*pi);if(col){c.fillStyle=col;c.fill()}if(st){c.strokeStyle=st;c.lineWidth=l;c.stroke()}
}
export function tx(c,s,x,y,sz=40,col=W,al='left',max=1700,bold=600,mono=false){
 c.fillStyle=col;c.textAlign=al;c.textBaseline='middle';
 const f=(mono?'Consolas, ':'')+'"Microsoft YaHei","Noto Sans SC","PingFang SC",sans-serif';
 c.font=bold+' '+sz+'px '+f;
 let z=c.measureText(s).width;
 if(z>max)c.font=bold+' '+Math.floor(sz*max/z)+'px '+f;
 c.fillText(s,x,y)
}
const mid=(c,s,x,y,z,col,w,b=600,mono=false)=>tx(c,s,x,y,z,col,'center',w,b,mono);
function loc(c,x,y,s,fn){c.save();c.translate(x,y);c.scale(s,s);fn();c.restore()}
function arrow(c,x,y,X,Y,color){
 line(c,[[x,y],[X,Y]],color,4);let a=Math.atan2(Y-y,X-x);loc(c,X,Y,1,()=>{c.rotate(a);line(c,[[-14,-10],[0,0],[-14,10]],color,4)})
}
function tile(c,x,y,s,col,mode){
 box(c,x-s/2,y-s/2,s,s,s*.27,col);
 if(mode%4===0){box(c,x-s*.28,y-s*.17,s*.56,s*.37,s*.045,null,ink,s*.06);line(c,[[x-s*.235,y-s*.125],[x,y+s*.035],[x+s*.235,y-s*.125]],ink,s*.05)}
 if(mode%4===1)line(c,[[x-s*.15,y-s*.225],[x+s*.22,y],[x-s*.15,y+s*.225]],null,0,ink)
 if(mode%4===2){circle(c,x,y,s*.218,null,ink,s*.09);circle(c,x,y,s*.055,ink)}
 if(mode%4===3){for(let j=0;j<4;j++)box(c,x+((j%2)-1)*s*.265+s*.025,y+((j>>1)-1)*s*.265+s*.025,s*.213,s*.213,3,ink)}
}
function gradient(c,x,y,w,h,a,b){const g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g}
function poster(c,w,h){
 c.fillStyle=gradient(c,0,0,0,h,'#15546c','#ffd19e');c.fillRect(0,0,w,h);
 circle(c,w*.66,h*.45,w*.095,'#ffe0aa');
 for(let i=0;i<3;i++){
  const y=h*(.46+i*.09);line(c,[[0,y],[w*.26,y+h*.12],[w*.58,y+h*.21],[w*.88,y-h*.01],[w,y-h*.04],[w,h],[0,h]],null,0,['#4b7188','#28516c','#15374e'][i])
 }
 c.fillStyle='#236785';c.fillRect(0,h*.83,w,h*.17);
 line(c,[[w*.24,h*.91],[w*.32,h*.68],[w*.32,h*.91]],null,0,W);
}
function phone(c,k,stage,x,y,scale,id){
 loc(c,x,y,scale,()=>{
 box(c,-158,-298,316,596,52,'#07121f','#7697ae',4);box(c,-149,-289,298,578,44,'#10283d','#46637b',2);
 box(c,160,-149,4,80,2,B);box(c,160,-32,4,45,2,B);
 c.save();c.beginPath();c.roundRect(-143,-283,286,566,38);c.clip();
 if(['image','widgets','grid','gesture','status','keyboard','touch'].includes(k)){
  loc(c,-144,-282,1,()=>poster(c,288,565));
  if(k==='image'&&stage===2&&id==='05'){box(c,-144,-224,288,466,0,'#162e43');mid(c,'未能读取',0,0,33,O)}
  if(k==='grid'||k==='widgets'||k==='gesture'||k==='status'){
   if(k==='widgets'){
    for(let r=0;r<2;r++){box(c,-120,-181+r*171,240,143,26,'#0d2137ec');tx(c,['北京','上海'][r],-96,-140+r*171,25,W);tx(c,['18°','25°'][r],-93,-86+r*171,44,M);circle(c,64,-114+r*171,25,O)}
   }else{
    for(let j=0;j<16;j++){
     if(j===0&&stage&&['41','50'].includes(id))continue;
     tile(c,-99+(j%4)*66,-136+Math.floor(j/4)*84,47,[M,B,O,P,W][j%5],j+Math.floor(j/4));
    }
    if(stage&&['41','50'].includes(id))tile(c,stage===1?-10:58,stage===1?-45:28,stage===1?60:28,M,0);
    if(k==='gesture'&&stage){
     box(c,-144,stage===1?-70:-201,288,480,22,'#102335f7');for(let j=0;j<12;j++)tile(c,-98+(j%4)*65,(stage===1?-18:-142)+Math.floor(j/4)*85,43,[B,M,O,P][(j+2)%4],j)
    }
    if(k==='status'&&stage){
     box(c,-145,-229,291,stage===1?275:475,25,'#061323fa');for(let j=0;j<4;j++)box(c,-128+(j%2)*133,-193+(j>>1)*70,124,55,27,j===stage?M:H);
     if(stage===2){box(c,-124,-25,247,79,17,'#25425b');box(c,-124,67,247,89,17,'#25425b')}
    }
   }
  }
  if(k==='touch'||k==='keyboard'){
    box(c,-145,-232,290,509,0,'#12273a');for(let r=0;r<5;r++){box(c,-116,-174+r*74-(stage*19),232,57,10,(r===2?'#236452':'#1c3b53'));line(c,[[-92,-146+r*74-stage*19],[62,-146+r*74-stage*19]],r===2?M:D,6)}
    if(k==='keyboard'&&stage>0){box(c,-144,63,288,225,6,'#081826');for(let j=0;j<24;j++)box(c,-135+(j%8)*34,75+(j>>3)*43,29,36,5,'#49647d');box(c,-74,211,151,32,8,D)}
    if(k==='touch'||stage===0){circle(c,44,6-stage*41,42,M+'33',M,2);circle(c,44,6-stage*41,14,W)}
  }
 }else if(k==='music'){
  box(c,-119,-204,238,240,18,'#26537b');loc(c,-116,-201,1,()=>poster(c,232,234));
  tx(c,stage===0?'清晨':'日出',-111,80,32,W);
  line(c,[[-112,135],[112,135]],'#44647b',6);line(c,[[-112,135],[-46+stage*32,135]],M,7);
  circle(c,0,207,35,M);line(c,[[-8,192],[14,207],[-8,222]],null,0,ink)
 }else if(k==='calculator'||k==='dial'){
  mid(c,k==='dial'?'拨号盘':'计算器',0,-169,30,D);
  mid(c,k==='dial'?'•••  4567':stage===2?'15':'3 × (2 + 3)',0,-83,40,M,247);
  for(let j=0;j<12;j++){let x=-85+(j%3)*85,y=-2+Math.floor(j/3)*67;circle(c,x,y,28,j===11?M:H);mid(c,j<9?String(j+1):['·','0',k==='dial'?'↗':'='][j-9],x,y,27,j===11?ink:W)}
 }else if(k==='message'){
  mid(c,'会话',0,-177,28,W);for(let j=0;j<3;j++){box(c,j===1?-118:-42,-99+95*j,160,65,20,j===1?H:M);mid(c,['到了吗','马上到','好的'][j],j===1?-39:37,-66+95*j,23,j===1?W:ink)}mid(c,['待发送','发送中','已发送'][stage],54,198,22,M)
 }else{
  mid(c,k==='wireless'?'连接设备':k==='settings'?'显示设置':'系统信息',0,-161,34,W);
  for(let j=0;j<4;j++){const u=-73+75*j;box(c,-119,u-21,237,58,13,'#1c394f');line(c,[[-96,u+8],[-23,u+8]],D,6);box(c,43,u-6,56,29,15,j<=stage?M:'#52647c');circle(c,(j<=stage?84:58),u+8,11,W)}
  if(k==='settings'){line(c,[[-106,221],[107,221]],H,12);line(c,[[-106,221],[-50+stage*52,221]],O,12);circle(c,-50+stage*52,221,12,W)}
 }
 c.restore();mid(c,'9:41',-83,-254,17,W);circle(c,0,-257,8,ink);box(c,69,-259,39,13,5,null,W);box(c,73,-256,27,7,3,M);box(c,-54,267,108,5,3,W)
 })
}
function hero(c,topic,x,y,s,st,id){
 const k=topic.kind;loc(c,x,y,s,()=>{
 for(let q=0;q<3;q++)circle(c,0,0,222+q*48,null,'#42738c45',2);
 if(['image','widgets','grid','gesture','status','touch','keyboard','settings','calculator','message','music','dial','wireless'].includes(k)){phone(c,k,st,0,0,.96,id);return}
 if(['build','package','layers','stack','boot'].includes(k)){
  for(let j=2;j>=0;j--){
   let u=colors[j],z=-125+j*126;
   const p=[[0,z-108],[235,z],[0,z+108],[-235,z]];
   line(c,[[-235,z],[-235,z+27],[0,z+135],[235,z+27],[235,z],[0,z+108]],u+'7a',2,'#133044');
   line(c,p,u,3,st===j?'#2b5368':'#162d42');mid(c,topic.items[j+3],0,z+34,30,st===j?W:u,290)
  }
 }else if(k==='triangle'){
  let pts=[[-215,175],[0,-208],[215,175]];line(c,pts,M,5,st===2?gradient(c,0,-208,0,175,M,B):'#123953');
  for(let j=0;j<3;j++)circle(c,...pts[j],j===st?23:14,colors[j],W,3)
 }else if(k==='clock'){
  circle(c,0,0,224,'#132d44',B,4);
  for(let j=0;j<60;j++){let a=j*pi/30;line(c,[[183*Math.cos(a),183*Math.sin(a)],[203*Math.cos(a),203*Math.sin(a)]],j%5===0?W:D,j%5===0?5:2)}
  let a=st*.71-1;line(c,[[0,-132],[0,0],[165*Math.cos(a),165*Math.sin(a)]],M,9);circle(c,0,0,14,O)
 }else if(k==='wave'){
  for(let j=0;j<2;j++){let p=[];for(let a=0;a<=84;a++){
   const x=a*6-252,y=j*184-92+Math.sin(a*.18+st+j)*51+Math.sin(a*.43)*15;
   p.push([x,y]);if(a%4===0)circle(c,x,y,5,colors[j])
  }line(c,p,colors[j],3)}
 }else if(k==='text'){
  ['A','中','☺'].forEach((s,j)=>{if(j===2){circle(c,174,-80,47,O);circle(c,159,-94,5,ink);circle(c,189,-94,5,ink);line(c,[[150,-75],[158,-64],[174,-59],[190,-64],[198,-75]],ink,6)}else mid(c,s,-174+174*j,-80,105,colors[j]);let n=[1,3,4][j];for(let k=0;k<n;k++)box(c,-174+174*j-(n*33)/2+k*33,65,26,84,5,colors[j])});
  mid(c,'UTF-8',0,222,33,D)
 }else if(k==='terminal'){
  box(c,-264,-190,528,380,23,ink,'#42647f',4);for(let j=0;j<3;j++)circle(c,-221+j*30,-155,7,colors[j]);
  for(let j=0;j<3;j++)tx(c,'> '+topic.items[3+j],-205,-58+74*j,39,j===st?M:D,'left',420,500,true);
 }else {
  for(let j=0;j<3;j++){let y=j*161-160;box(c,-215,y-53,430,106,20,'#112d42',colors[j],3);mid(c,topic.items[j+3],0,y,37,j===st?W:colors[j],376);if(j<2)arrow(c,0,y+60,0,y+99,colors[j])}
 }
 })
}

export function diagramName(id,idx){
 if(id==='29')return 'systemui/'+({1:'02-registration',2:'01-regions',3:'03-pipeline',4:'q2-fraction',5:'05-quick-settings',6:'s2-bluetooth',7:'04-pending-intent'}[idx]||'01-regions')+'.png';
 if(id==='30')return 'systemui/'+({2:'06-insets',3:'g1-map',4:'g2-cancel',5:'r1-overview',6:'r2-tasks'}[idx]||'06-insets')+'.png';
 return diagramMap[id];
}
export const diagramMap={"10":"10-handler-timing.png","11":"11-jni-parcel.png","12":"12-binder-roundtrip.png","13":"13-zygote-tree.png","14":"14-activity-cold-start.png","15":"15-window-ownership.png","16":"16-first-frame.png","17":"17-window-insets.png","18":"18-measure-spec.png","19":"19-display-list.png","20":"20-input-channel.png","21":"21-touch-cancel.png","22":"22-anr-waits.png","23":"23-egl.png","24":"24-queue.png","25":"25-vsync.png","26":"26-pcm.png","27":"27-route.png","28":"28-media.png","31":"31-wallpaper.png","32":"32-widgets.png","33":"33-calculator-intent.png","34":"34-install-result.png","35":"35-wal-checkpoint.png","36":"36-wifi-state.png","37":"37-brightness-modes.png","38":"38-outgoing-call.png","39":"39-sms-queue.png","40":"40-grid.png","41":"41-drop.png","42":"42-nfc-routing.png","43":"43-target.png","44":"44-identity.png","45":"45-decision.png","46":"46-boot.png","47":"47-ota.png","48":"l1-home.png","49":"l2-binding.png","50":"l3-folder.png","51":"l4-states.png","01":"01-playback.png","02":"02-product.png","03":"03-apk.png","04":"04-adb.png","05":"05-intent.png","06":"06-resources.png","07":"07-unicode.png","08":"08-shared-pages.png","09":"09-buffer-handoff.png"};
export const phases=['现场','角色','图解','原理','推演','源码','边界','排查','回顾','思考'];
export function stages(scene){
 const stops=[0];
 for(let j=1;j<=2;j++){
  let goal=scene.frames*j/3, a=scene.captions.map(k=>Math.round(k[0]*30)).sort((x,y)=>Math.abs(x-goal)-Math.abs(y-goal))[0];
  stops.push(Math.abs(a-goal)>scene.frames*.115?Math.round(goal):a);
 }stops.push(scene.frames);return stops;
}
export function isChart(id,i){return i===2||(id==='29'&&[1,3,4,5,6,7].includes(i))||(id==='30'&&[3,4,5,6].includes(i))}
const pad=n=>String(n).padStart(2,'0');
export function plate(c,ep,i,st,img){
 const topic=topics[ep.id],scene=ep.scenes[i], col=colors[st], n=scene.nodes;
 c.lineCap='round';c.lineJoin='round';
 c.fillStyle=gradient(c,0,0,1730,1000,'#07121f','#0b2133');c.fillRect(0,0,1920,1080);
 let g=c.createRadialGradient(1410,354,38,1410,354,823);
 g.addColorStop(0,'#12465a72');g.addColorStop(1,'#11344800');c.fillStyle=g;c.fillRect(0,0,1920,890);
 for(let a=70;a<1900;a+=50)for(let b=135;b<880;b+=50)circle(c,a,b,1.5,'#50769235');
 tx(c,'Android 系统精读',142,62,33,W,'left',369);
 line(c,[[456,47],[456,77]],'#456881',2);
 tx(c,'第 '+ep.id+' 课',484,62,31,M);
 tx(c,topic.category,644,62,31,D,'left',365);
 for(let j=0;j<10;j++)box(c,1271+j*56,54,44,11,5,j===i?W:j<i?M:'#345269');
 line(c,[[82,110],[1838,110]],'#234054',2);
 if(i!==0&&!isChart(ep.id,i)){
   tx(c,scene.name,96,205,66,W,'left',1650);
 }
 let path=[];
 function focus(x,y,X,Y){path=[x,y,X,Y];line(c,[[x,y],[X,Y]],col+'68',4)}
 function indexed(j,x,y){
  circle(c,x,y,32,j===st?colors[j]:'#193246',colors[j],2);
  mid(c,pad(j+1),x,y,29,j===st?BG:colors[j],53,700,true)
 }
 function chip(j,x,y,w,h){
   box(c,x,y,w,h,19,st===j?'#18374a':'#102537',st===j?colors[j]:'#2d4e65',st===j?4:2);
   indexed(j,x+67,y+h/2);
   tx(c,n[j],x+125,y+h/2,47,j===st?W:D,'left',w-158)
 }
 if(i===0){
  box(c,94,214,94,12,6,col);tx(c,scene.name,94,282,40,col,'left',931);
  tx(c,ep.title,90,418,94,W,'left',1060);
  tx(c,ep.sub,96,547,47,D,'left',1050,500);
  for(let j=0;j<3;j++){
   let x=98+j*342;
   tx(c,topic.items[j],x,701,40,j===st?colors[j]:W,'left',295);
   tx(c,topic.items[j+3],x,766,29,D,'left',290,500,true);
   if(st===j)focus(x,817,x+256,817)
  }
  hero(c,topic,1484,508,1.062,st,ep.id);
 }else if(isChart(ep.id,i)){
  img=img[i]||img;
  const w=1366,h=733,k=Math.min(w/img.width,h/img.height);
  const a=img.width*k,b=img.height*k;
  box(c,68,136,1376,740,22,'#ffffff');c.save();c.beginPath();c.roundRect(68,136,1376,740,21);c.clip();
  c.drawImage(img,756-a/2,506-b/2,a,b);c.restore();
  tx(c,'读图线索',1495,190,38,M);
  for(let j=0;j<3;j++){
   let y=307+j*196;tx(c,pad(j+1),1498,y-28,30,colors[j],'left',100,600,true);
   tx(c,n[j],1498,y+32,43,st===j?W:D,'left',346);
   if(st===j)focus(1499,y+93,1821,y+93)
  }
 }else if(i===1||i===8){
  for(let j=0;j<3;j++){
   let x=357+j*602,u=j===st,co=colors[j];
   if(j!==2)arrow(c,x+198,507,x+380,507,j<st?M:'#41617b');
   for(let a=0;a<3;a++)circle(c,x,507,128+a*21,null,u?co+['c0','5f','23'][a]:'#254156',a===0?4:2);
   circle(c,x,507,116,u?co:'#12324b');
   if(i===8){mid(c,pad(j+1),x,508,96,u?BG:co,194,600,true)}
   else loc(c,x,507,1,()=>{
    const ucol=u?BG:co;
    if(j===0){for(let k=0;k<3;k++){line(c,[[-49,k*30-30],[-49,k*30-30]],ucol,11);line(c,[[-24,k*30-30],[49-(k===2?22:0),k*30-30]],ucol,9)}}
    if(j===1){for(let k=0;k<3;k++){const y=k*26-26;line(c,[[-53,y],[0,y-24],[53,y],[0,y+24],[-53,y]],ucol,6,u?co:'#12324b')}}
    if(j===2){box(c,-52,-43,104,86,12,null,ucol,7);line(c,[[-23,0],[-6,17],[27,-17]],ucol,9)}
   });
   mid(c,n[j],x,749,49,u?W:D,524);if(u)focus(x-156,821,x+156,821)
  }
 }else if(i===3){
  for(let j=0;j<3;j++){
   let x=105+j*368,y=315+j*182;chip(j,x,y,955,133);
   if(j===st)focus(x+121,y+110,x+902,y+110);
   if(j<2){line(c,[[x+193,y+148],[x+193,y+250],[x+317,y+250]],'#41617b',4);arrow(c,x+300,y+250,x+348,y+250,'#41617b')}
  }
 }else if(i===4||i===7){
  let L=i===4;
  hero(c,topic,L?473:1464,562,.89,st,ep.id);
  for(let j=0;j<3;j++){
   let y=317+j*171,x=L?918:105;
   if(j!==2)line(c,[[x+65,y+40],[x+65,y+223]],'#40627f',4);
   chip(j,x,y,899,133);
   if(j===st)focus(x+125,y+111,x+854,y+111);
  }
 }else if(i===5){
  box(c,95,307,1730,527,28,'#081724','#395570',3);
  for(let j=0;j<3;j++)circle(c,149+34*j,353,9,[O,B,M][j]);
  tx(c,'Android  /  '+topic.category,274,352,31,D,'left',1190,500);
  line(c,[[99,404],[1821,404]],H,2);
  for(let j=0;j<3;j++){
   let y=482+j*133;
   if(j===st){box(c,119,y-55,1685,110,13,'#112f43');box(c,123,y-48,9,96,4,col);focus(324,y+49,1717,y+49)}
   tx(c,pad(j+1),177,y,38,j===st?col:D,'left',102,500,true);
   tx(c,n[j],323,y,52,j===st?W:D,'left',1400,600,true);
   if(j===st)mid(c,'›',1747,y,56,col)
  }
 }else if(i===6){
  let cx=960,cy=462;
  for(let j=1;j<3;j++){let x=473+(j-1)*974;line(c,[[cx,527],[cx,591],[x,591],[x,641]],'#567894',4);arrow(c,x,633,x,657,'#567894')}
  for(let j=0;j<3;j++){
   let x=j?473+(j-1)*974:cx,y=j?735:cy;
   box(c,x-374,y-69,748,138,30,j===st?colors[j]:'#10283c',colors[j],3);
   mid(c,n[j],x,y,50,j===st?BG:W,678);if(j===st)focus(x-314,y+88,x+314,y+88)
  }
 }else{
  circle(c,415,555,234,null,'#29526d',3);circle(c,415,555,196,'#16364b',col,3);
  mid(c,st===2?'!':'?',415,550,246,col,258,700,true);
  for(let j=0;j<3;j++){
   let y=311+j*177;
   if(j<=st)chip(j,818,y,994,134);
   else{line(c,[[846,y+65],[1790,y+65]],'#284760',3);circle(c,849,y+65,8,H)}
   if(j===st)focus(946,y+109,1753,y+109)
  }
 }
 box(c,0,897,1920,183,0,'#050f1a');
 line(c,[[76,1016],[1844,1016]],'#1c3447',2);
 tx(c,pad(i+1)+' / 10',86,1049,25,M,'left',160,600,true);
 tx(c,phases[i],232,1047,25,D);
 tx(c,i===0?'从现象出发':scene.name,346,1047,25,D,'left',944,500);
 let a=ep.frames/30;tx(c,Math.floor(a/60)+':'+pad(Math.floor(a)%60),1832,1049,26,D,'right',153,600,true);
 return path;
}
export function subtitle(c,s,y=958){if(s)mid(c,s,960,y,48,W,1752,500)}

export function routes(i,st,main){
 let paths=[main];if(main[0]===1499)return paths;
 if(i===0||i===4||i===7){
  let [x,y,r]=i===0?[1484,508,338]:[i===4?473:1464,562,283];
  paths.push([x,y,r]);
 }
 if(i===1||i===8)paths.push([555,507,731,507],[1157,507,1333,507]);
 if(i===3)paths.push([298,463,298,565,449,565],[666,645,666,747,817,747]);
 if(i===6)paths.push([960,533,960,591,st===1?473:1447,591,st===1?473:1447,651]);
 return paths
}
export function vector(c,r,p,j){
 const a=r.length===3?p*2*pi-.5:0;
 let x,y;
 if(r.length===3){x=r[0]+r[2]*Math.cos(a);y=r[1]+r[2]*Math.sin(a)}
 else{let n=r.length/2-1,k=Math.min(n-1,Math.floor(n*p)),f=n*p-k;x=r[k*2]*(1-f)+r[k*2+2]*f;y=r[k*2+1]*(1-f)+r[k*2+3]*f}
 circle(c,x,y,j?18:12,'#6dffe73c');circle(c,x,y,j?9:7,'#a7fff1');circle(c,x,y,4,W)
}
export function motion(c,ep,i,st,frame,main,level){
 let scene=ep.scenes[i], k=stages(scene), t=frame-scene.offset, u=(t-k[st])/(k[st+1]-k[st]);
 routes(i,st,main).forEach((r,j)=>vector(c,r,j?(t/(r.length===3?221:66)+j*.17)%1:u,j));
 for(let j=0;j<6;j++){
  let h=6+Math.round(level*(8+13*Math.abs(Math.cos(.24*frame+j))));
  box(c,78+j*9,62-h,5,2*h,2,M)
 }
 box(c,76,1014,1768*frame/ep.frames,5,1,M);
}
