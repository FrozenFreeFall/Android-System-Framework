import { createCanvas, loadImage } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';
import {plate,stages,subtitle,diagramName,routes,isChart} from '../src/film.js';
const dest=process.env.SERIES_WORK||'build';
async function make(id) {
 let ep=JSON.parse(fs.readFileSync('src/data/'+id+'.json','utf-8'));
 let dir=path.join(dest,id);fs.mkdirSync(dir,{recursive:true});
 let img={};for(let i=0;i<10;i++)if(isChart(id,i))img[i]=await loadImage('public/diagrams/'+diagramName(id,i));
 let c=createCanvas(1920,1080),ctx=c.getContext('2d'), plans=[];
 for(let [i,scene] of ep.scenes.entries()){
   let cut=stages(scene),paths=[];
   for(let st=0;st<3;st++){
     let r=plate(ctx,ep,i,st,img);
     paths.push(routes(i,st,r));
     fs.writeFileSync(path.join(dir,i+'_'+st+'.jpg'),c.toBuffer('image/jpeg',96))
   }
   let caps=scene.captions.map(([a,b])=>[Math.round(a*30),Math.round(b*30)]);
   let cc=createCanvas(1920,104*caps.length),ctr=cc.getContext('2d');
   ctr.fillStyle='#050f1a';ctr.fillRect(0,0,1920,104*caps.length);
   scene.captions.forEach((cap,j)=>subtitle(ctr,cap[2],52+104*j));
   fs.writeFileSync(path.join(dir,i+'_subs.png'),cc.toBuffer('image/png'));
   plans.push({cut,paths,caps})
 }
 fs.writeFileSync(path.join(dir,'plan.json'),JSON.stringify({hash:ep.sourceHash,plans}));
}
for(const n of process.argv.slice(2)){await make(String(n).padStart(2,'0'));console.log('ready',n)}
