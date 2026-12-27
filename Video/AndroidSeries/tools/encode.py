"""Render the common canvas layouts and 30 fps narration-reactive animations.
Run from the project directory: python tools/encode.py 02 03 ..."""
import os,sys,json,hashlib,time,math,wave,shutil,subprocess,traceback
from pathlib import Path
import av,cv2,numpy as np
cv2.setNumThreads(1)
sys.stdout.reconfigure(encoding='utf8')
root=Path(__file__).resolve().parents[1]
os.chdir(root)
build=Path(os.environ.get('SERIES_WORK',root/'build'))
build.mkdir(exist_ok=True,parents=True)
def readjson(p):return json.loads(p.read_text(encoding='utf8'))
def run(cmd):subprocess.run(list(map(str,cmd)),check=True)
def readimg(p):return cv2.imdecode(np.fromfile(str(p),np.uint8),cv2.IMREAD_COLOR)
def level(w):
 with wave.open(str(w),'rb') as f:
  assert f.getframerate()==24000 and f.getnchannels()==1
  x=np.frombuffer(f.readframes(f.getnframes()),'<i2').astype('float32').reshape(-1,800)
  amp=np.sqrt((x*x).mean(1))
  return np.clip(np.convolve(np.sqrt(amp/4000),[.25,.45,.3],'same'),0,1)
def pointer(route,p):
 if len(route)==3:
  a=p*(math.pi*2)-.5
  return round(route[0]+route[2]*math.cos(a)),round(route[1]+route[2]*math.sin(a))
 n=len(route)//2-1; k=min(n-1,int(n*p)); z=n*p-k;a,b,c,d=route[2*k:2*k+4]
 return round(a+(c-a)*z),round(b+(d-b)*z)
def plates(im):
 return [im[:1080,:],im[1080:1350,:].reshape(540,960),im[1350:,:].reshape(540,960)]
def render(id,ep,plans,d,wav,tmp):
 t=time.monotonic();vol=level(wav)
 assert len(vol)==ep['frames']
 out=av.open(str(tmp),'w')
 enc=os.environ.get('SERIES_ENCODER','h264_nvenc')
 s=out.add_stream(enc,rate=30);s.width=1920;s.height=1080;s.pix_fmt='yuv420p';s.gop_size=300
 if enc=='h264_nvenc':s.options={'preset':'p1','cq':'21','rc':'vbr','b':'0','bf':'0','delay':'5','surfaces':'12','forced-idr':'1'}
 else:s.options={'preset':'veryfast','crf':'18','threads':'6','sc_threshold':'0','bf':'0'}
 fr=0;old=None;ft=[]
 for i,(scene,plan) in enumerate(zip(ep['scenes'],plans)):
  assert fr==scene['offset']
  atlas=readimg(d/f'{i}_subs.png')
  caps=[None]*scene['frames']
  for j,(a,b) in enumerate(plan['caps']):
   assert 0<=a<b<=len(caps)
   caps[a:b]=[j]*(b-a)
  atlas=cv2.cvtColor(atlas,cv2.COLOR_BGR2GRAY)
  atlas=cv2.convertScaleAbs(atlas,alpha=219/255,beta=16)
  for st,routes in enumerate(plan['paths']):
   start,stop=plan['cut'][st:st+2]
   im=cv2.cvtColor(readimg(d/f'{i}_{st}.jpg'),cv2.COLOR_BGR2YUV_I420)
   bk=plates(im)
   f=av.VideoFrame.from_ndarray(im,format='yuv420p')
   Y,U,V=[np.frombuffer(a,dtype=np.uint8).reshape(a.height,-1)[:,:a.width] for a in f.planes]
   prior=[];last=-1
   for now in range(start,stop):
    j=now-start
    if old is not None and j<=10:
     alpha=.5-.5*math.cos(math.pi*(j+1)/11)
     for m,prev,cur in zip((Y,U,V),old,bk):
      l=900 if m is Y else 450
      cv2.addWeighted(prev[:l],1-alpha,cur[:l],alpha,0,dst=m[:l])
    else:
     for x,y in prior:
      Y[y-21:y+22,x-21:x+22]=bk[0][y-21:y+22,x-21:x+22]
    prior=[]
    for r,route in enumerate(routes):
     u=(now/(221 if len(route)==3 else 66)+r*.17)%1 if r else j/(stop-start)
     x,y=pointer(route,u);prior.append((x,y))
     cv2.circle(Y,(x,y),14 if r else 10,132,-1,cv2.LINE_AA)
     cv2.circle(Y,(x,y),9 if r else 6,230,-1,cv2.LINE_AA)
     cv2.circle(Y,(x,y),4,250,-1,cv2.LINE_AA)
    Y[31:93,75:134]=bk[0][31:93,75:134]
    for v in range(6):
     h=6+round(vol[fr]*(8+13*abs(math.cos(.24*fr+v))));x=78+v*9
     Y[62-h:62+h,x:x+5]=199
    k=caps[now]
    if k!=last:
     Y[906:1010]=bk[0][906:1010] if k is None else atlas[104*k:104*(k+1)]
     last=k
    right=76+int(1768*fr/ep['frames'])
    Y[1014:1019,76:right]=190;U[507:509,38:right//2]=132;V[507:509,38:right//2]=62
    f.pts=fr
    for pkt in s.encode(f):out.mux(pkt)
    fr+=1
   old=bk
  (d/'progress.txt').write_text(f'{i+1} / 10   {fr} frames   {round(fr/(time.monotonic()-t))} fps')
  if i in (0,4,9):print(id,i+1,fr,round(fr/(time.monotonic()-t)),'fps',flush=True)
 assert fr==ep['frames']
 for pkt in s.encode():out.mux(pkt)
 out.close()
def get(id):
 ep=readjson(root/f'src/data/{id}.json')
 assert ep['sourceHash']==hashlib.sha256((root/f'lessons/{id}.txt').read_bytes()).hexdigest(), f'{id} SCRIPT CHANGE'
 return ep
def process(id):
 ep=get(id);d=build/id;out=root/'out'/id;out.mkdir(exist_ok=True,parents=True)
 wav=root/f'public/voice/{id}.wav'
 stem='Android'+id
 dest=out/(stem+'.mp4')
 if dest.exists() and (d/'finished').is_file() and (d/'finished').read_text()==ep['sourceHash']:print('skip',id,flush=True);return
 print('START',id,ep['frames'],flush=True)
 if not (d/'plan.json').is_file() or readjson(d/'plan.json')['hash']!=ep['sourceHash']:
  run(['node','tools/plates.mjs',id])
 plans=readjson(d/'plan.json')['plans']
 tmp=d/'track.mp4'
 if not (d/'silent').exists() or (d/'silent').read_text()!=ep['sourceHash'] or not tmp.exists():
  render(id,ep,plans,d,wav,tmp)
  (d/'silent').write_text(ep['sourceHash'])
 if not (out/'chapters.ffmeta').exists():run([sys.executable,'tools/companions.py'])
 assert get(id)['sourceHash']==ep['sourceHash']
 shutil.copyfile(wav,out/f'{id}.wav')
 ff=['ffmpeg','-nostdin','-loglevel','error','-y']
 run(ff+['-i',tmp,'-i',wav,'-f','ffmetadata','-i',out/'chapters.ffmeta','-map','0:v','-map','1:a','-map_metadata','2','-map_chapters','2','-metadata:s:a:0','language=zho','-c:v','copy','-c:a','aac','-ar','48000','-b:a','128k','-movflags','+faststart',out/'merge.temp.mp4'])
 run(ff+['-i',wav,'-c:a','libmp3lame','-q:a','3','-metadata','title='+ep['title'],out/(stem+'.mp3')])
 (out/'merge.temp.mp4').replace(dest)
 (d/'finished').write_text(ep['sourceHash'])
 print('DONE',id,round(dest.stat().st_size/1e6,1),'MB',flush=True)
if __name__=='__main__':
 bad=[]
 for id in sys.argv[1:]:
  try:process(id.zfill(2))
  except Exception as err:
   traceback.print_exc();print('ERR',id,str(err),flush=True);bad.append(id)
 if bad:sys.exit('Failed: '+str(bad))
