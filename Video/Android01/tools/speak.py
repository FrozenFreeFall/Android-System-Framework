"""Optional offline Mandarin regeneration. Inputs stay on the user's machine."""
from pathlib import Path
import argparse, wave, json
import numpy as np
import sherpa_onnx as so

p=argparse.ArgumentParser(description='Read each row of src/story.json using local Kokoro.')
p.add_argument('model',type=Path,help='Extracted kokoro-int8-multi-lang-v1_1 model directory')
p.add_argument('output',type=Path,help='Directory for individual 24 kHz WAV clips')
p.add_argument('--sid',type=int,default=59)
p.add_argument('--speed',type=float,default=.92)
p.add_argument('--threads',type=int,default=1)
p.add_argument('--only',type=str,help='Comma-separated line IDs, for example s0_4,s1_0')
args=p.parse_args()
model=args.model.resolve()
args.output.mkdir(parents=True,exist_ok=True)
voice=so.OfflineTtsKokoroModelConfig(model=str(model/'model.int8.onnx'),voices=str(model/'voices.bin'),
    tokens=str(model/'tokens.txt'),lexicon=','.join(str(model/f'lexicon-{t}.txt') for t in ['us-en','zh']))
cfg=so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=voice,num_threads=args.threads,provider='cpu'),max_num_sentences=1)
if not cfg.validate():raise SystemExit('Check model files.')
engine=so.OfflineTts(cfg)
items=json.loads((Path(__file__).resolve().parent.parent/'src/story.json').read_text(encoding='utf-8'))
for i,item in enumerate(items):
 for j,(_,__,sentence) in enumerate(item['rows']):
  stem=f's{i}_{j}'
  if args.only and stem not in args.only.split(','):continue
  clip=engine.generate(sentence,sid=args.sid,speed=args.speed)
  x=np.asarray(clip.samples,dtype=np.float32)
  if len(x)==0 or clip.sample_rate!=24000:raise ValueError(stem)
  with wave.open(str(args.output/(stem+'.wav')),'wb') as w:
   w.setparams((1,2,24000,0,'NONE','NONE'))
   w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
  print(stem,round(len(x)/24000,3),flush=True)
