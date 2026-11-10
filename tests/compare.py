import base64, io, json, re, html
from pathlib import Path
from PIL import Image
raw=Path('tests/browser-output.txt').read_text(encoding='utf-8')
data=json.loads(html.unescape(re.search(r'<pre id="result">(.*?)</pre>',raw,re.S).group(1)))
ref=Image.open('docs/references/124-led-reference.png').convert('RGB')
regions=[('start',0,0,80,32),('route',80,0,32,32),('upper',112,0,32,16),('lower',112,16,32,16),('end',144,0,80,32)]
def decode(uri): return Image.open(io.BytesIO(base64.b64decode(uri.split(',')[1]))).convert('RGB')
def lit(im,x,y):
 r,g,b=im.getpixel((16+x*6+2,16+y*6+3)); return r>200 and g>200 and b<100
blank=decode(data['blank']); errors=0
for y in range(224):
 for x in range(1376):
  # Exclude all pixels belonging to a lit reference bead.
  gx=(x-16)//6; gy=(y-16)//6
  if 0<=gx<224 and 0<=gy<32 and lit(ref,gx,gy): continue
  errors += ref.getpixel((x,y)) != blank.getpixel((x,y))
print('blank geometry pixel differences excluding reference lit beads:',errors)
for font in ('song','hei'):
 im=decode(data[font]['png']); diff=Image.new('RGB',(224,32)); total=0
 for name,x,y,w,h in regions:
  mismatch=0; ref_count=0; got_count=0
  for yy in range(y,y+h):
   for xx in range(x,x+w):
    a=lit(ref,xx,yy); b=lit(im,xx,yy); mismatch+=a!=b; ref_count+=a; got_count+=b
    diff.putpixel((xx,yy), (255,255,255) if a and b else (255,64,64) if a else (70,170,255) if b else (25,25,25))
  total+=mismatch; print(font,name,'mismatch',mismatch,'reference',ref_count,'actual',got_count)
 print(font,'total',total,'issues',data[font]['issues'])
 diff.resize((1344,192),Image.Resampling.NEAREST).save(f'tests/diff-{font}.png')
print('empty:',data['empty'],'long:',data['long'],'symbols:',data['symbol'])

