// Canvas2D preview and accelerated export. Run from the project root.
import {createCanvas} from '@napi-rs/canvas';
import {writeFileSync, readFileSync, mkdirSync,existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {join} from 'node:path';
import {paint} from './src/film.js';
const story=JSON.parse(readFileSync(process.env.STORY||'src/story.json','utf-8'));
const dir=process.env.OUT_DIR || 'out';
mkdirSync(dir,{recursive:true});
const fps=30, all=story.reduce((s,a)=>s+Math.round(fps*a.seconds),0);
const canvas=createCanvas(1920,1080),c=canvas.getContext('2d');
const preview=process.argv.includes('--preview');
if(preview){
  const sheet=createCanvas(1800,Math.ceil(story.length/3)*338),g=sheet.getContext('2d');
  for(const [i,a] of story.entries()){
    let place=Number(process.env.BEAT??3.55);
    const j=Math.min(Math.floor(place),a.rows.length-1),r=a.rows[j];
    const t=r[0]+(r[1]-r[0])*(place%1);
    paint(c,i,t,a,(i+.5)/story.length);
    writeFileSync(join(dir,'scene'+i+'.png'),canvas.toBuffer('image/png'));
    g.drawImage(canvas,(i%3)*600,Math.floor(i/3)*338,600,338);g.getImageData(0,0,1,1);
  }
  writeFileSync(join(dir,'sheet.jpg'),sheet.toBuffer('image/jpeg',91));
}else{
 const from=Number(process.env.START_SCENE||0),last=Number(process.env.END_SCENE||story.length-1);
 const encoder=process.env.ENCODER==='nvenc'?['-c:v','h264_nvenc','-preset','fast','-rc','vbr','-cq','18','-b:v','0']:['-c:v','libx264','-preset','veryfast','-crf','17'];
 const exe=process.env.FFMPEG||'ffmpeg';
 const head=story.slice(0,from).reduce((s,a)=>s+Math.round(fps*a.seconds),0);
 const total=story.slice(from,last+1).reduce((s,a)=>s+Math.round(fps*a.seconds),0);
 const mute=process.argv.includes('--silent');
 let audio=mute?[]:['-ss',String(head/fps),'-t',String(total/fps),'-i','public/narration.wav','-c:a','aac','-b:a','160k'];
 let out=join(dir,process.env.OUTPUT||'Android01.mp4');
 const ff=spawn(exe,['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-video_size','1920x1080','-framerate',String(fps),'-i','pipe:0',...audio,...encoder,'-pix_fmt','yuv420p','-movflags','+faststart',out],{stdio:['pipe','inherit','inherit'],windowsHide:true});
 const done=once(ff,'close');let frame=head,now=Date.now();
 for(let i=from;i<=last;i++){
   let a=story[i];
   for(let f=0;f<Math.round(a.seconds*fps);f++){
     paint(c,i,f/fps,a,frame++/all,!process.argv.includes('--no-captions'));
     if(!ff.stdin.write(canvas.data()))await once(ff.stdin,'drain');
   }
   console.log('scene',i,'frames',frame-head, '/',total,'fps',Math.round((frame-head)*1000/(Date.now()-now)));
 }
 ff.stdin.end();const [status]=await done;if(status!==0)throw Error('FFmpeg '+status);
 console.log('Saved '+out);
}
