"""Build five-lesson downloadable editions from verified final files."""
import json,zipfile,os,hashlib,sys,time,runpy
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.stdout.reconfigure(encoding='utf-8')
work=Path(os.environ.get('SERIES_WORK',root/'build'))
dest=work.parent/'deliver'
dest.mkdir(exist_ok=True,parents=True)
out=root/'out'
guide=runpy.run_path(str(root/'tools'/'guide.py'))
def pack(a,b):
 name=f'Android{a:02}-{b:02}'
 file=dest/(name+'.zip')
 if file.exists():return
 lessons=list(guide['load_lessons'](a,b))
 assert len(lessons)==b-a+1
 data=json.dumps(lessons,ensure_ascii=False,separators=(",", ":")).replace("<",r"\u003c")
 page=guide["PAGE"].replace("__LESSONS__",data)
 c=[]
 with zipfile.ZipFile(file.with_suffix('.tmp'),'w',zipfile.ZIP_DEFLATED,compresslevel=2) as z:
  z.writestr(f'课程目录{a:02}-{b:02}.html',page.encode('utf8'))
  for ep in lessons:
   k=ep['id'];p=out/k
   qc=json.loads((work/k/'qc.json').read_text(encoding='utf8'))
   assert qc['hash']==hashlib.sha256((root/f'lessons/{k}.txt').read_bytes()).hexdigest()
   assert qc['sha256']==hashlib.sha256((p/f'Android{k}.mp4').read_bytes()).hexdigest()
   c.append(qc['sha256']+'  '+k+'/Android'+k+'.mp4')
   for f in [f'Android{k}.{e}' for e in ['mp4','mp3','srt','md']]+[k+'.wav']:
    z.write(p/f,k+'/'+f)
  z.writestr(name+'.sha256','\n'.join(c)+'\n')
 with zipfile.ZipFile(file.with_suffix('.tmp')) as z:
  assert z.testzip() is None and len(z.infolist())==len(lessons)*5+2
 file.with_suffix('.tmp').rename(file)
 print('PACK',file.name,file.stat().st_size,flush=True)
if __name__=='__main__':
 ranges=list(range(2,52,5))
 while ranges:
  for start in list(ranges):
   if all((work/f'{i:02}/qc.json').exists() for i in range(start,start+5)):
    pack(start,start+4);ranges.remove(start)
  if '--watch' not in sys.argv:break
  if ranges:time.sleep(4)
 