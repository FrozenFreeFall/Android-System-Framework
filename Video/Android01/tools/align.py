"""Build the teaching timeline from numbered local WAV files (s0_0.wav etc.)."""
from pathlib import Path
import wave, json, sys, math, re
import numpy as np
base=Path(__file__).resolve().parent
project=base.parent
source=Path(sys.argv[1]).resolve()
timeline=json.loads((project/'src/story.json').read_text(encoding='utf8'))
rate=24000
def read_wav(path):
 with wave.open(str(path),'rb') as f:
  assert (f.getframerate(),f.getnchannels(),f.getsampwidth())==(rate,1,2),path
  data=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype('float64')/32768
 # Keep consonants, final breaths and a short tail. Avoid hard cuts at active samples.
 idx=np.where(abs(data)>.0019)[0]
 if len(idx)<rate*.04:raise ValueError(path)
 data=data[max(0,idx[0]-960):idx[-1]+1680]
 data[:240]*=np.linspace(0,1,240)
 data[-480:]*=np.linspace(1,0,480)
 rms=np.mean(data**2)**.5
 data*= min(.091/max(.002,rms), 1.12/np.max(abs(data)))
 # Soft limiting only on unusually loud transients.
 m=abs(data)>.73
 data[m]=np.sign(data[m])*(.73+.15*np.tanh((abs(data[m])-.73)/.15))
 return data
def silence(s):return np.zeros(round(s*rate))
segments=[]; offset=0;subs=[]; durations=[]
for i,scene in enumerate(timeline):
 pieces=[silence(.44 if i==0 else .21)]
 for j,row in enumerate(scene['rows']):
  clip=read_wav(source/f's{i}_{j}.wav')
  begin=sum(map(len,pieces))/rate
  end=begin+len(clip)/rate
  row[0:2]=[round(begin,4),round(end,4)]
  gap=.155 if row[2].endswith('，') else .31
  if (i,j) in [(0,3),(6,0),(13,4),(16,2)]:gap=.84
  if (i,j)==(16,1):gap=.65
  if j==len(scene['rows'])-1:
   gap=1.52 if i==16 else 1.3 if i==13 else .48
  pieces.extend([clip,silence(gap)])
  subs.append((offset+begin,offset+end+.10,row[2].rstrip('，。')))
  durations.append((i,j,round(len(clip)/rate,2),round(len(re.sub(r'[^一-龥]','',row[2]))/(len(clip)/rate),2)))
 n=sum(map(len,pieces));frames=(n+799)//800
 pieces.append(np.zeros(frames*800-n))
 scene['seconds']=frames/30
 segments.extend(pieces)
 offset+=frames/30
print('Duration',offset,'sec. Fastest:',sorted(durations,key=lambda a:-a[-1])[:6], 'Slowest:',sorted(durations,key=lambda a:a[-1])[:5])
with wave.open(str(project/'public/narration.wav'),'wb') as out:
 out.setparams((1,2,rate,0,'NONE','NONE'))
 for chunk in segments:out.writeframes((chunk*32767).astype('<i2').tobytes())
(project/'src/story.json').write_text(json.dumps(timeline,ensure_ascii=False,indent=2),encoding='utf8')
def tc(x):
 ms=round(x*1000)
 return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'
(project/'Android01.srt').write_text(''.join(f'{i+1}\n{tc(s)} --> {tc(e)}\n{line}\n\n' for i,(s,e,line) in enumerate(subs)),encoding='utf-8-sig')
