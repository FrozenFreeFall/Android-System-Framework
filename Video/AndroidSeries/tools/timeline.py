"""Prepare Remotion imports and the audio meter for a set of lessons (standard library)."""
from pathlib import Path
from array import array
import wave,math,json,sys
root=Path(__file__).resolve().parents[1]
src=root/'src'
ids=[];levels={}
for j in sorted((src/'data').glob('??.json')):
 key=j.stem; ids.append(key)
 f=src/'levels.json'
 wav=root/'public'/'voice'/f'{key}.wav'
 if not wav.exists():
  levels[key]=json.loads(f.read_text(encoding='utf8'))[key] if f.exists() else ''
  continue
 with wave.open(str(wav),'rb') as w:
  total=w.getnframes()//800
  data=array('h',w.readframes(total*800))
  if sys.byteorder!='little':data.byteswap()
  samples=[min(1,(sum(x*x for x in data[i:i+800:8])/100/16000000)**.25) for i in range(0,len(data),800)]
  levels[key]=''.join(chr(65+round(25*v)) for v in samples)
(src/'levels.json').write_text(json.dumps(levels),encoding='utf8')
ext='wav' if (root/'public'/'voice'/f'{ids[0]}.wav').exists() else 'mp3'
(src/'episodes.ts').write_text(''.join(f"import ep{i} from './data/{i}.json';\n" for i in ids)+"export const episodes=["+','.join('ep'+i for i in ids)+"];\nexport const extension='"+ext+"';\n",encoding='utf8')
print('Updated',len(ids),'episodes,',ext)
