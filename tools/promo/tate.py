"""縦長(1080×1920)の1枚ずつを組む。上=ロゴ / まん中=1080×1206の絵 / 下=案内。まわりは同じ絵のぼかし。make.mjs から呼ばれる"""
import sys,json,os
from multiprocessing import Pool
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageEnhance
J=json.load(open(sys.argv[1]));Y=J['y'];HB=1206
def ttf():
  p=os.path.join(J['work'],'dela.ttf')
  if not os.path.exists(p):
    from fontTools.ttLib import TTFont
    f=TTFont(J['font']);f.flavor=None;f.save(p)
  return p
E=60;M=Image.new('L',(1080,HB),255)
for y in range(E):
  v=int(255*y/E);M.paste(v,(0,y,1080,y+1));M.paste(v,(0,HB-1-y,1080,HB-y))
LG=Image.open(J['logo']).convert('RGBA');LG=LG.resize((720,round(LG.height*720/LG.width)),3)
FT=Image.new('RGBA',(1080,140));d=ImageDraw.Draw(FT);z=ImageFont.truetype(ttf(),58);w=d.textlength(J['foot'],font=z);d.text(((1080-w)/2,100),J['foot'],font=z,anchor='ls',fill=(255,255,255,255),stroke_width=5,stroke_fill=(12,6,8,255))
def one(a):
  i,p=a;im=Image.open(p).convert('RGB');bg=im.resize((108,192)).filter(ImageFilter.GaussianBlur(7)).resize((1080,1920),3);bg=ImageEnhance.Brightness(bg).enhance(.40);bg.paste(im,(0,Y),M)
  k=min(1,i/8)
  if i<J['title'] and k>0: # 題名のカットでは、文字が重なるのでロゴと案内を出さない
    o=bg.convert('RGBA');o.alpha_composite(LG,(180,max(20,(Y-LG.height)//2+10)));o.alpha_composite(FT,(0,Y+HB+70));bg=Image.blend(bg,o.convert('RGB'),k)
  bg.save(f"{J['dir']}/{i:04d}.jpg",quality=95)
if __name__=='__main__':
  with Pool(4) as p:p.map(one,list(enumerate(J['seq'])),8)
