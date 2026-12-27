"""Offline Mandarin narration using the official Kokoro v1.1-zh weights and the sherpa Mandarin lexicon."""
import os, sys, json, time, re, wave, types, warnings, random, math, hashlib, traceback
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
CACHE=Path(os.environ.get('SERIES_WORK',ROOT/'out'/'cache'))
MODEL=Path(os.environ.get('KOKORO_DIR',CACHE.parent))
LEX=Path(os.environ.get('ANDROID_TTS',MODEL))
warnings.filterwarnings('ignore',category=FutureWarning)
if (MODEL/'modules'/'kokoro').is_dir():
 # Only import KModel, which has no text frontend dependency.
 pkg=types.ModuleType('kokoro');pkg.__path__=[str(MODEL/'modules'/'kokoro')];sys.modules['kokoro']=pkg
 sys.path.append(str(MODEL/'modules'))
import torch
from loguru import logger
logger.disable('kokoro')
from kokoro.model import KModel
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')
torch.set_num_threads(2)
torch.backends.cudnn.allow_tf32=True
torch.backends.cuda.matmul.allow_tf32=True
torch.manual_seed(1227)
device='cuda' if torch.cuda.is_available() else 'cpu'
model=KModel(repo_id='hexgrad/Kokoro-82M-v1.1-zh',config=str(MODEL/'config.json'),model=str(MODEL/'kokoro-v1_1-zh.pth')).to(device).eval()
voices=torch.load(MODEL/'zm_010.pt',map_location='cpu',weights_only=True).reshape(-1,256).to(device)
lex={}
for line in (LEX/'lexicon-zh.txt').read_text(encoding='utf8').splitlines():
 parts=line.strip().split()
 if len(parts)>1:lex[parts[0]]=''.join(parts[1:])
punct={'，':',','。':'.','？':'?','！':'!','：':',','；':',','、':',','！':'!','—':',','…':',',',':',','.':'.','?':'?','!':'!','(':'',')':'','（':'','）':'','“':'','”':'','「':'','」':'','《':'','》':'',' ':'','‘':'','’':'','～':'','·':'','%':'','/':',','：':',',';':',',':':','}
lex.update(punct)
# Contextual readings for Mandarin Android terminology.
for word in '重绘 重排 重做 重试 重发 重启 重建 重入 重置 重叠 重算 重名 重放 重复 重连 重现 重跑 重新 重载 重启 重测 重定向 重启 重采样 重执行'.split():
 lex[word]='ㄔ中2'+''.join(lex[ch] for ch in word[1:])
for word in '调节 调低 调高 调整 调音 调试 调用 调度'.split():
 lex[word]=('ㄉ要4' if word in ['调用','调度'] else 'ㄊ要2')+lex[word[1]]
for word in '切换 切到 切回 切分 切断 切开 切成 切片 切入 切走'.split():lex[word]='ㄑㄝ1'+lex[word[1]]
for word in '一行 两行 三行 四行 五行 六行 八行 这行 换行 每行 同行'.split():lex[word]=lex[word[0]]+'ㄏㄤ2'
for word in ['行数','行列','行高','行号','行距']:lex[word]='ㄏㄤ2'+lex[word[1]]
for word in ['栈顶','栈底','栈帧','栈内']:lex[word]='ㄓㄢ4'+lex[word[1]]
for word in ['采样率','分辨率','帧率','比特率','刷新率','速率','概率']:lex[word]=''.join(lex[c] for c in word[:-1])+'ㄌㄩ4'
for word in ['选中','命中','击中','看中']:lex[word]=lex[word[0]]+'ㄓ中4'
lex.update({'空闲':'ㄎ中4ㄒ言2','空位':'ㄎ中4为4','为例':'为2ㄌㄧ4','成为':'ㄔㄥ2为2','称为':'ㄔㄥ1为2','改为':'ㄍㄞ3为2','认为':'ㄖㄣ4为2','分为':'ㄈㄣ1为2','作为':'ㄗ我4为2','设为':'ㄕㄜ4为2','还得':'ㄏㄞ2ㄉㄟ3','得先':'ㄉㄟ3ㄒ言1','得等':'ㄉㄟ3ㄉㄥ3','回调':'ㄏ为2ㄉ要4','栈':'ㄓㄢ4','卡顿':'ㄎㄚ3ㄉ文4','响应':'ㄒ阳3应4','应用':'应4用4','混音':'ㄏ文4阴1','长按':'ㄔㄤ2ㄢ4','一帧':'ㄧ4ㄓㄣ1','只读':'ㄓ十3ㄉㄨ2','字节':'ㄗㄭ4ㄐㄝ2','主线程':'ㄓㄨ3ㄒ言4ㄔㄥ2','长期':'ㄔㄤ2ㄑㄧ1','长宽':'ㄔㄤ2ㄎ万1','长时间':'ㄔㄤ2ㄕ十2ㄐ言1','长度':'ㄔㄤ2ㄉㄨ4','重心':'ㄓ中4ㄒ阴1','暂存':'ㄗㄢ4ㄘ文2','处理':'ㄔㄨ3ㄌㄧ3','进程':'ㄐ阴4ㄔㄥ2','队列':'ㄉ为4ㄌㄝ4','间隔':'ㄐ言4ㄍㄜ2','请求':'ㄑ应3ㄑ又2'})
def phon(text):
 out=[];i=0
 while i<len(text):
  for n in range(min(len(text)-i,6),0,-1):
   w=text[i:i+n]
   if w in lex:break
  if w not in lex:raise ValueError('missing phoneme '+repr(w)+' in '+text)
  out.append(lex[w]);i+=len(w)
 s=''.join(out);s=re.sub(r'[,]{2,}',',',s)
 return s
@torch.inference_mode()
def infer(line,speed=.94):
 ph=phon(line)
 if not ph or len(ph)>505:raise ValueError((len(ph),line))
 y=model(ph,voices[len(ph)-1].unsqueeze(0),speed=speed,return_output=True)
 return y.audio.numpy(), y.pred_dur.numpy()
def save(path,x):
 with wave.open(str(path),'wb') as f:
  f.setparams((1,2,24000,0,'NONE','NONE'))
  f.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
if __name__=='__main__' and '--test' in sys.argv:
 print('DEVICE',device,voices.shape)
 print('matching voice',np.max(abs(voices.cpu().numpy()-np.fromfile(LEX/'voices.bin','float32').reshape(103,510,256)[59])))
 for j,s in enumerate(['打开音乐播放器，选好一首歌，按下播放。','你把系统设置里的设备名称，改成了我的手机。','编译时没有一条报错，测试机也顺利重启。','打开设置一看，屏幕上怎么还是原来那四个字？','当主线程正在处理点击，另一条消息只能排队。','检测到两次手势，系统只收到一次按键。','这两个应用，为什么不在同一个进程里呢？']):
  t=time.time();x,ds=infer(s);print(j,round(time.time()-t,3),len(x)/24000,abs(x).max(),s,phon(s),flush=True);save(CACHE/f'test{j}.wav',x)

def split_into_chunks(text,limit=44):
 # Preserve full sentences as much as possible. Short words get their natural context.
 units=[m.group() for m in re.finditer(r'[^。？！；]+[。？！；]*',text)]
 result=[]
 for part in units:
  while len(part)>limit:
   pts=[k+1 for k,c in enumerate(part) if c in '，：、' and 10<k<limit-1]
   pivot=min(pts,key=lambda k:abs(k-min(34,len(part)*.5))) if pts else 29
   result.append(part[:pivot]);part=part[pivot:]
  if len(part)<10 and result and len(part)+len(result[-1])<=limit:result[-1]+=part
  elif part:result.append(part)
 return result
def captions(s):
 if len(s)<=28:return [s]
 pivots=[i+1 for i,v in enumerate(s) if v in '，。？！；：、' and min(i+1,len(s)-i-1)>=6]
 k=min(pivots,key=lambda k:abs(k-len(s)*.5)) if pivots else len(s)//2
 return captions(s[:k])+captions(s[k:])
def speak(text,speed):
 parts=captions(text)
 x,d=infer(text,speed)
 q=np.where(np.abs(x)>.0015)[0]
 if len(q)<1200 or not np.isfinite(x).all():raise ValueError('Invalid narration: '+text)
 head=max(0,int(q[0])-960); end=min(len(x),int(q[-1])+1680)
 cursor=0;times=[0]
 for part in parts[:-1]:
  cursor+=len(part)
  k=len(phon(text[:cursor]))+1
  t=round(int(d[:k].sum())/int(d.sum())*len(x))-head
  times.append(min(end-head-1,max(times[-1]+1,t)))
 times.append(end-head)
 x=x[head:end].astype('float64');x[:180]*=np.linspace(0,1,180);x[-385:]*=np.linspace(1,0,385)
 x*=min(.132/max(.003,np.sqrt(np.mean(x*x))),2.1/max(.01,abs(x).max()))
 m=abs(x)>.54;x[m]=np.sign(x[m])*(.54+.29*np.tanh((abs(x[m])-.54)/.29))
 assert len(x)>8000
 return x.astype('float32'),[(times[k],times[k+1],s) for k,s in enumerate(parts)]
def load_lesson(p):
 lines=[s.strip() for s in p.read_text(encoding='utf-8-sig').splitlines() if s.strip()]
 assert len(lines)==11,(p.name,len(lines))
 title,sub=lines[0].split('|')
 rows=[]
 for line in lines[1:]:
  name,a,b,c,words=[v.strip() for v in line.split('|')]
  assert len(words)>50 and all([name,a,b,c])
  phon(words)
  rows.append([name,[a,b,c],words])
 return title,sub,rows
def process(p):
 id=p.stem
 start=time.time()
 title,sub,rows=load_lesson(p)
 rate=24000
 scenes=[];all_audio=[];tot=0; tempo=.94
 sha=hashlib.sha256(p.read_bytes()).hexdigest()
 print('START',id,round(start),title,flush=True)
 for idx,(name,nodes,words) in enumerate(rows):
  clips=[];caps=[];pos=0; pauses=[]
  def wait(n):
   nonlocal pos
   clips.append(np.zeros(n,dtype='float32'));pos+=n
  wait(9600 if idx==0 else 5400)
  for line in split_into_chunks(words):
   h=hashlib.sha256(('v3:'+str(tempo)+':'+line).encode()).hexdigest()[:22]
   db=CACHE/'clips'/f'{id}_{h}.npz'
   if db.exists():
    with np.load(db,allow_pickle=False) as r:
     x=r['audio'];cc=json.loads(str(r['caps']))
   else:
    x,cc=speak(line,tempo)
    np.savez(db,audio=x,caps=json.dumps(cc,ensure_ascii=False))
   clips.append(x)
   for s,e,phrase in cc:
    caps.append([round((s+pos)/rate,4),round((e+pos)/rate,4),phrase])
   pos+=len(x)
   gap=.095 if line[-1] in '，、：' else .24
   if line[-1] in '？?':gap=.86 if idx==9 else .49
   wait(round(gap*rate))
  wait(round((1.16 if idx==9 else .38)*rate));wait((-pos)%800)
  scenes.append(dict(name=name,nodes=nodes,frames=pos//800,offset=tot//800,captions=caps,words=words))
  tot+=pos;all_audio.extend(clips)
  print('part',id,idx+1,round(pos/rate,2),round(time.time()-start,1),flush=True)
 audio=np.concatenate(all_audio)
 if tot<300*rate:
  # Modest time scaling, using FFmpeg tempo rather than changing the speaker's pitch.
  import subprocess
  factor=tot/(302*rate)
  x=subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(rate),'-ac','1','-i','pipe:0','-af',f'atempo={factor}','-f','f32le','pipe:1'],input=audio.tobytes())
  audio=np.frombuffer(x,'float32');original=tot
  tot=math.ceil(len(audio)/800)*800;audio=np.pad(audio,(0,tot-len(audio)))
  for sc in scenes:
   end=round((sc['offset']+sc['frames'])*tot/original);sc['offset']=round(sc['offset']*tot/original);sc['frames']=end-sc['offset']
   for cc in sc['captions']: cc[:2]=[round(n*tot/original,4) for n in cc[:2]]
 assert tot==sum(row['frames'] for row in scenes)*800
 data=dict(id=id,title=title,sub=sub,frames=tot//800,scenes=scenes,sourceHash=sha)
 wav=ROOT/'public'/'voice'/f'{id}.wav'
 save(wav.with_suffix('.temp'),audio);wav.with_suffix('.temp').replace(wav)
 dest=ROOT/'src'/'data'/f'{id}.json'
 dest.with_suffix('.temp').write_text(json.dumps(data,ensure_ascii=False,indent=1),encoding='utf8')
 dest.with_suffix('.temp').replace(dest)
 print('DONE',id,round(tot/rate,2),round(time.time()-start,2),flush=True)
if __name__=='__main__' and '--test' not in sys.argv:
 (CACHE/'clips').mkdir(exist_ok=True,parents=True)
 (ROOT/'src'/'data').mkdir(exist_ok=True)
 (ROOT/'public'/'voice').mkdir(exist_ok=True,parents=True)
 failed={}
 while True:
  ready=0;todo=[]
  for p in sorted((ROOT/'lessons').glob('??.txt')):
   digest=hashlib.sha256(p.read_bytes()).hexdigest()
   f=ROOT/'src'/'data'/f'{p.stem}.json'
   if f.exists() and json.loads(f.read_text(encoding='utf8'))['sourceHash']==digest and (ROOT/'public'/'voice'/f'{p.stem}.wav').exists():
    ready+=1;continue
   if time.time()-p.stat().st_mtime>1 and failed.get(p)!=digest:todo.append(p)
  if not todo:
   if ready>=50 or '--watch' not in sys.argv or (CACHE/'halt-voice').exists():break
   time.sleep(3);continue
  for p in todo:
   if (CACHE/'halt-voice').exists():sys.exit()
   try:process(p)
   except Exception as err:
    traceback.print_exc()
    failed[p]=hashlib.sha256(p.read_bytes()).hexdigest()
    print('FAILED',p,str(err),flush=True)
 print('READY',ready,flush=True)
