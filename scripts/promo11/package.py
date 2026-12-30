from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from collections import Counter
base=Path('promo/v11')
pub=base/'01-可转发给商家'
private=base/'02-自己留用'
out=Path('releases')
secret=Path('data/private/看板口令.txt').read_bytes().strip()
assert secret
assert len(list(pub.glob('*/*.jpg')))==5
assert len(list(pub.glob('*/*.png')))==5
assert len(list(pub.glob('*/*.txt')))==5
for folder,desc in [(pub,'鲜潮-商家可发素材'),(base,'鲜潮-商家试用推广全套')]:
 dst=out/(desc+'-V1.1.zip')
 with ZipFile(dst,'w',compression=ZIP_DEFLATED,compresslevel=8) as z:
  for p in sorted(folder.rglob('*')):
   if not p.is_file() or p.name.startswith('.'): continue
   assert p.suffix in ('.txt','.html','.jpg','.png')
   payload=p.read_bytes()
   assert secret not in payload
   if p.is_relative_to(pub):
    assert b'/report' not in payload and b'qa=1' not in payload
   if p.suffix=='.txt':payload=payload.decode('utf-8').replace('\n','\r\n').encode('utf-8-sig')
   z.writestr(desc+'/'+p.relative_to(folder).as_posix(),payload)
 with ZipFile(dst) as z:
  assert not z.testzip()
  assert len(z.namelist())==(15 if folder==pub else 20)
  print(dst,Counter(Path(n).suffix for n in z.namelist()),dst.stat().st_size)
