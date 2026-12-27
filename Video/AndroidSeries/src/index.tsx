import React, {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {AbsoluteFill,Audio,Composition,Series,registerRoot,staticFile,useCurrentFrame,delayRender,continueRender,cancelRender} from 'remotion';
import {motion,plate,stages,subtitle,diagramName,isChart} from './film';
import {episodes,extension} from './episodes';
import meters from './levels.json';

type Episode=typeof episodes[number];
type Options={episode:string,captions:boolean};
type PageProps={ep:Episode,idx:number,captions:boolean,img:Record<number,HTMLImageElement>};
const Page:React.FC<PageProps>=({ep,idx,captions,img})=>{
 const ref=useRef<HTMLCanvasElement>(null);
 const f=useCurrentFrame();
 const scene=ep.scenes[idx], frame=scene.offset+f;
 useLayoutEffect(()=>{
   const c=ref.current?.getContext('2d');
   if(!c)return;
   const stops=stages(scene);
   const st=f>=stops[2]?2:f>=stops[1]?1:0;
   const dif=f-stops[st];
   let route:number[]=[];
   if(dif<11&&(st||idx)){
    plate(c,ep,st?idx:idx-1,st?st-1:2,img);
    const layer=document.createElement('canvas');layer.width=1920;layer.height=1080;
    route=plate(layer.getContext('2d')!,ep,idx,st,img);
    c.save();c.globalAlpha=.5-.5*Math.cos(Math.PI*(dif+1)/11);c.drawImage(layer,0,0);c.restore();
   }else{route=plate(c,ep,idx,st,img)}
   const cell=scene.captions.find(row=>Math.round(Number(row[0])*30)<=f&&Math.round(Number(row[1])*30)>f);
   if(cell&&captions)subtitle(c,cell[2],958);
   const level=(((meters as Record<string,string>)[ep.id]||'').charCodeAt(frame)-65)/25;
   motion(c,ep,idx,st,frame,route,Number.isFinite(level)?level:0);
 },[ep,idx,captions,frame,f,img,scene]);
 return <canvas ref={ref} width={1920} height={1080} style={{width:'100%',height:'100%'}}/>;
};
const Film:React.FC<Options>=({episode,captions})=>{
 const ep=episodes.find(item=>item.id===episode)!;
 const [handle]=useState(()=>delayRender('正在加载课程图解'));
 const [img,setImg]=useState<Record<number,HTMLImageElement>>();
 useEffect(()=>{
  let active=true;
  const diagrams:Record<number,HTMLImageElement>={};
  const loads=ep.scenes.map((_,idx)=>new Promise<void>((resolve,reject)=>{
    if(!isChart(ep.id,idx)){resolve();return}
    const picture=new Image();diagrams[idx]=picture;
    picture.onload=()=>resolve();
    picture.onerror=()=>reject(new Error('图解加载失败 '+ep.id+' / '+idx));
    picture.src=staticFile('diagrams/'+diagramName(ep.id,idx));
  }));
  Promise.all(loads).then(()=>{if(active){setImg(diagrams);continueRender(handle)}}).catch(err=>{if(active)cancelRender(err)});
  return ()=>{active=false};
 },[handle,ep]);
 return <AbsoluteFill style={{backgroundColor:'#081521'}}>
  <Audio src={staticFile('voice/'+ep.id+'.'+extension)} name="普通话男声"/>
  {img&&<Series>{ep.scenes.map((scene,idx)=><Series.Sequence key={idx} durationInFrames={scene.frames} name={scene.name}>
    <Page ep={ep} idx={idx} img={img} captions={captions} />
  </Series.Sequence>)}</Series>}
 </AbsoluteFill>
};
const Root=()=> <>{episodes.map(ep=><Composition key={ep.id} id={'Android'+ep.id} component={Film} durationInFrames={ep.frames} width={1920} height={1080} fps={30} defaultProps={{episode:ep.id,captions:true}} />)}</>;
registerRoot(Root);
