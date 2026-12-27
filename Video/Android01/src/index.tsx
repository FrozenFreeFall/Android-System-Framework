import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, Audio, Composition, Series, registerRoot, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {paint} from './film';
import story from './story.json';

const frames = (n: number, fps = 30) => Math.round(story[n].seconds * fps);
const whole = story.reduce((f, _, i) => f + frames(i), 0);

const Scene: React.FC<{n:number, captions:boolean}> = ({n, captions}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const prior = story.slice(0,n).reduce((f,a)=>f+Math.round(a.seconds*fps),0);
  useLayoutEffect(()=>{
    const ctx = ref.current?.getContext('2d');
    if (ctx) paint(ctx,n,frame/fps,story[n],(prior+frame)/durationInFrames,captions);
  }, [n, frame, captions, prior, fps, durationInFrames]);
  return <canvas ref={ref} width={1920} height={1080} style={{width:'100%',height:'100%'}}/>;
};

const Android01: React.FC<{captions:boolean}> = ({captions}) => {
  const {fps}=useVideoConfig();
  return <AbsoluteFill style={{backgroundColor:'#081424'}}>
    <Audio name="普通话旁白" src={staticFile('narration.wav')}/>
    <Series>
      <Series.Sequence name="从一声导航说起" durationInFrames={frames(0,fps)}><Scene n={0} captions={captions}/></Series.Sequence>
      <Series.Sequence name="一次点击，五层协作" durationInFrames={frames(1,fps)}><Scene n={1} captions={captions}/></Series.Sequence>
      <Series.Sequence name="应用负责什么？" durationInFrames={frames(2,fps)}><Scene n={2} captions={captions}/></Series.Sequence>
      <Series.Sequence name="一次播放，两条路径" durationInFrames={frames(3,fps)}><Scene n={3} captions={captions}/></Series.Sequence>
      <Series.Sequence name="谁来分配音频焦点？" durationInFrames={frames(4,fps)}><Scene n={4} captions={captions}/></Series.Sequence>
      <Series.Sequence name="音乐为什么会自动变轻？" durationInFrames={frames(5,fps)}><Scene n={5} captions={captions}/></Series.Sequence>
      <Series.Sequence name="焦点、音量、路由" durationInFrames={frames(6,fps)}><Scene n={6} captions={captions}/></Series.Sequence>
      <Series.Sequence name="压缩文件怎样变成声音？" durationInFrames={frames(7,fps)}><Scene n={7} captions={captions}/></Series.Sequence>
      <Series.Sequence name="十毫秒的声音有多大？" durationInFrames={frames(8,fps)}><Scene n={8} captions={captions}/></Series.Sequence>
      <Series.Sequence name="从 Java 到本地代码" durationInFrames={frames(9,fps)}><Scene n={9} captions={captions}/></Series.Sequence>
      <Series.Sequence name="写入之后，声音还要排队" durationInFrames={frames(10,fps)}><Scene n={10} captions={captions}/></Series.Sequence>
      <Series.Sequence name="两条线在哪里相遇？" durationInFrames={frames(11,fps)}><Scene n={11} captions={captions}/></Series.Sequence>
      <Series.Sequence name="从系统接口到耳机" durationInFrames={frames(12,fps)}><Scene n={12} captions={captions}/></Series.Sequence>
      <Series.Sequence name="进度在走，耳机却没声" durationInFrames={frames(13,fps)}><Scene n={13} captions={captions}/></Series.Sequence>
      <Series.Sequence name="顺着输出设备找答案" durationInFrames={frames(14,fps)}><Scene n={14} captions={captions}/></Series.Sequence>
      <Series.Sequence name="回到播放键" durationInFrames={frames(15,fps)}><Scene n={15} captions={captions}/></Series.Sequence>
      <Series.Sequence name="课后思考" durationInFrames={frames(16,fps)}><Scene n={16} captions={captions}/></Series.Sequence>
    </Series>
  </AbsoluteFill>;
};
const Root = () => <Composition id="Android01" component={Android01} durationInFrames={whole} fps={30} width={1920} height={1080} defaultProps={{captions:true}}/>;
registerRoot(Root);
