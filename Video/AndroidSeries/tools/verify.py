"""Check full audio / video decoding plus chapter, transcript, timing and source integrity."""
import sys,os,json,wave,hashlib,re,time,subprocess,math
from pathlib import Path
import numpy as np
sys.stdout.reconfigure(encoding='utf8')
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)
work=Path(os.getenv('SERIES_WORK',ROOT/'build'))
def probe(p):
 return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_chapters','-of','json',str(p)]))
def run(p):
 args=['ffmpeg','-nostdin','-xerror','-v','error','-threads','3','-i',str(p),'-map','0:v?','-map','0:a','-f','null','-']
 subprocess.run(args,check=True)
def check(id):
 d=ROOT/'out'/id
 vid=d/f'Android{id}.mp4'
 mp3=d/f'Android{id}.mp3'
 ep=json.loads((ROOT/f'src/data/{id}.json').read_text(encoding='utf8'))
 digest=hashlib.sha256((ROOT/f'lessons/{id}.txt').read_bytes()).hexdigest()
 assert ep['sourceHash']==digest
 assert ep['frames']>=9000
 frames=ep['frames']
 sec=frames/30
 rows=(d/f'Android{id}.srt').read_text(encoding='utf-8-sig').strip().split('\n\n')
 sub=''.join(item.split('\n')[2] for item in rows)
 assert sub==''.join(sc['words'] for sc in ep['scenes'])
 assert len(rows)==sum(len(sc['captions']) for sc in ep['scenes'])
 assert len(ep['scenes'])==10
 assert (d/f'Android{id}.md').stat().st_size>5000
 w=d/f'{id}.wav'
 assert (ROOT/f'public/voice/{id}.wav').read_bytes()==w.read_bytes()
 with wave.open(str(w),'rb') as wav:
  assert (wav.getnframes(),wav.getframerate(),wav.getnchannels())==(frames*800,24000,1)
  pcm=np.frombuffer(wav.readframes(frames*800),dtype='<i2').astype(np.float32)/32768
 rms=10*math.log10(float(np.mean(pcm**2)))
 peak=float(np.max(abs(pcm)))
 assert -32<rms<-8 and .2<peak<1
 last=0
 for sc in ep['scenes']:
  for a,b,txt in sc['captions']:
   t0=sc['offset']/30+a;t1=sc['offset']/30+b
   assert t0>=last-.001 and t1<=sec+.001 and t1-t0>.11
   assert max(abs(pcm[round(t0*24000):round(t1*24000):10]))>.008
   last=t1
 info=probe(vid)
 v=next(s for s in info['streams'] if s['codec_type']=='video')
 a=next(s for s in info['streams'] if s['codec_type']=='audio')
 assert (v['codec_name'],v['width'],v['height'],v['r_frame_rate'],int(v['nb_frames']))==('h264',1920,1080,'30/1',frames)
 assert a['codec_name']=='aac' and abs(float(a['duration'])-sec)<.066
 m=probe(mp3)['streams'][0]
 assert m['codec_name']=='mp3' and abs(float(m['duration'])-sec)<.22
 assert len(info['chapters'])==10
 for sc,chapter in zip(ep['scenes'],info['chapters']):
  assert abs(float(chapter['start_time'])-sc['offset']/30)<.039
  assert chapter['tags']['title']==sc['name']
 run(vid);run(mp3)
 result={'id':id,'frames':frames,'title':ep['title'],'cues':len(rows),'rms':round(rms,2),'peak':round(peak,3),'sha256':hashlib.sha256(vid.read_bytes()).hexdigest(),'bytes':vid.stat().st_size,'hash':digest}
 p=work/id/'qc.json'
 p.parent.mkdir(parents=True,exist_ok=True)
 p.with_suffix('.tmp').write_text(json.dumps(result,ensure_ascii=False),encoding='utf8')
 p.with_suffix('.tmp').replace(p)
 print('PASS',id,len(rows),round(sec,2),round(rms,2),flush=True)
if __name__=='__main__':
 watch='--watch' in sys.argv
 target=sys.argv[1:] if len(sys.argv)>1 and not watch else [f'{i:02}' for i in range(2,52)]
 checked=set()
 while True:
  for id in target:
   if id in checked:continue
   if watch and not (work/id/'finished').exists():continue
   if not watch or not (work/id/'qc.json').exists():check(id)
   checked.add(id)
  if len(checked)==len(target) or not watch:break
  time.sleep(5)
 print('FINISHED',len(checked))
