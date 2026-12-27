"""Create an editable edition with compact MP3 tracks independent from the video packs."""
from pathlib import Path
import shutil,subprocess,json,os,zipfile,sys
sys.stdout.reconfigure(encoding='utf8')
root=Path(__file__).resolve().parents[1]
os.chdir(root)
base=Path(os.environ.get('SERIES_WORK',root/'build')).parent
dest=base/'deliver'
dest.mkdir(exist_ok=True,parents=True)
tracks=base/'build'/'tracks'
tracks.mkdir(exist_ok=True,parents=True)
files=sorted((root/'src/data').glob('??.json'))
for data in files:
 k=data.stem
 src=root/'out'/k/f'Android{k}.mp3'
 mp=tracks/f'{k}.mp3'
 if src.exists() and (root/'out'/k/f'Android{k}.mp4').is_file():
  shutil.copyfile(src,mp)
 elif not mp.exists() or mp.stat().st_mtime<data.stat().st_mtime:
  wav=root/'public'/'voice'/f'{k}.wav'
  if not wav.exists():mp=root/'public'/'voice'/f'{k}.mp3'
  if mp.parent==tracks:
   subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-i',str(wav),'-c:a','libmp3lame','-q:a','3','-metadata','title='+json.loads(data.read_text(encoding='utf8'))['title'],str(mp)],check=True)
  else:shutil.copyfile(mp,tracks/f'{k}.mp3')
 assert (tracks/f'{k}.mp3').stat().st_size>500000
 if int(k)%5==0:print('Audio',k,flush=True)
if '--tracks' in sys.argv:sys.exit()
zname=dest/'Android02-51-Remotion.zip'
assert not zname.is_file()
def add(z,f):
 key='AndroidSeries/'+f.relative_to(root).as_posix()
 if f.name=='episodes.ts':
  z.writestr(key,f.read_text(encoding='utf8').replace("extension='wav'","extension='mp3'"))
 else:z.write(f,key)
with zipfile.ZipFile(zname.with_suffix('.tmp'),'w',zipfile.ZIP_DEFLATED,compresslevel=3) as z:
 for d in ['src','tools','lessons','public/diagrams']:
  for f in sorted((root/d).rglob('*')):
   if f.is_file() and '__pycache__' not in str(f) and f.suffix!='.pyc':add(z,f)
 for filename in ['package.json','package-lock.json','tsconfig.json','README.md','Apache-2.0.txt','.gitignore']:
  add(z,root/filename)
 for data in files:
  z.write(tracks/f'{data.stem}.mp3',f'AndroidSeries/public/voice/{data.stem}.mp3')
 z.write(root/'out'/'课程目录.html','AndroidSeries/课程目录.html')
for p in [zname.with_suffix('.tmp')]:
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  assert sum(name.endswith('.mp3') for name in z.namelist())==len(files)==50
  assert b"extension='mp3'" in z.read('AndroidSeries/src/episodes.ts')
 p.rename(zname)
print('Source zip',zname.stat().st_size,flush=True)