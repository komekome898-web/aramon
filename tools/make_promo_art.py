import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
import os
# 告知画像(1280x720)とレイド画面の絵を、ゲーム内のモンスターの絵とオーロラの雪原から合成する。末尾の数行を差し替えて使う
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/';rng=np.random.default_rng(5)
def noise(w,h,o=5,seed=1):
    r=np.random.default_rng(seed);out=np.zeros((h,w),np.float32)
    for i in range(o):
        n=2**(i+2);a=Image.fromarray((r.random((n,int(n*w/h)+1))*255).astype(np.uint8)).resize((w,h),Image.BICUBIC)
        out+=np.asarray(a,np.float32)/255/2**i
    return (out-out.min())/(out.max()-out.min())
def scene(w,h,warm=False):
    y=np.linspace(0,1,h)[:,None,None];x=np.linspace(0,1,w)[None,:,None]
    img=np.array([6,12,38])*(1-y)+np.array([38,86,128])*y
    img=np.broadcast_to(img,(h,w,3)).astype(np.float32).copy()
    xs=np.linspace(0,1,w)
    for k,(c,base,amp,ph) in enumerate([((60,255,190),.34,.09,0),((90,150,255),.24,.07,2),((190,90,255),.42,.06,4)]):
        cy=base+amp*np.sin(xs*7+ph)+.03*np.sin(xs*23+ph)
        d=(cy[None]-np.linspace(0,1,h)[:,None])
        cur=np.where(d>0,np.exp(-d/.16),np.exp(d/.015))*(.45+.55*np.interp(xs*60,np.arange(62),rng.random(62)))[None]
        img+=cur[...,None]*np.array(c)*.6
    st=rng.random((h,w))>.9988;img[st]+=150
    for lay,(lvl,rough,col,sn) in enumerate([(.62,.16,(40,66,104),(150,186,220)),(.74,.12,(24,42,74),(196,222,244))]):
        r=np.random.default_rng(20+lay);pts=r.random(int(9+6*lay));ridge=np.interp(xs*(len(pts)-1),np.arange(len(pts)),pts)
        fine=np.interp(xs*90,np.arange(92),r.random(92))*.03
        top=((lvl-ridge*rough-fine)*h)[None];Y=np.arange(h)[:,None];m=Y>top
        dep=(Y-top)/h; n=noise(w,h,6,40+lay)
        snow=np.clip((n-.42+(.10-dep)*2)*5,0,1)[...,None]
        c=np.array(col)*(1-snow)+np.array(sn)*snow
        img=np.where(m[...,None],c,img)
    gy=.84;Y=np.linspace(0,1,h)[:,None,None];k=np.clip((Y-gy)/.03,0,1);n=noise(w,h,6,9)[...,None]
    img=img*(1-k)+(np.array([120,160,200])+90*n*(1-(Y-gy)))*k
    if warm:
        g=np.exp(-(((x-.5)/.42)**2+((y-.62)/.34)**2));img=img*(1-.55*g)+np.array([255,96,24])*g*.75
    return Image.fromarray(np.clip(img,0,255).astype(np.uint8)).convert('RGBA')
def put(bg,name,cx,foot,hh,rim):
    im=Image.open(R+name).convert('RGBA');im=im.crop(im.getchannel('A').point(lambda v:255 if v>40 else 0).getbbox())
    im=im.resize((round(im.width*hh/im.height),hh),Image.LANCZOS);p=(int(cx-im.width/2),foot-hh)
    sh=Image.new('RGBA',bg.size);e=Image.new('L',(im.width,hh//8));
    from PIL import ImageDraw;ImageDraw.Draw(e).ellipse((0,0,im.width-1,hh//8-1),fill=170)
    sh.paste((4,10,30,255),(p[0],foot-hh//14),e);bg.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9)))
    gl=Image.new('RGBA',bg.size);gl.paste(rim+(255,),p,im.getchannel('A'));bg.alpha_composite(Image.blend(Image.new('RGBA',bg.size,rim+(0,)),gl.filter(ImageFilter.GaussianBlur(hh//22)),.85))
    bg.alpha_composite(im,p) if p[0]>=0 and p[1]>=0 else bg.paste(im,p,im)
def snow(bg,n,seed):
    r=np.random.default_rng(seed);l=Image.new('RGBA',bg.size);from PIL import ImageDraw;d=ImageDraw.Draw(l)
    for _ in range(n):
        x,y,s=r.random()*bg.width,r.random()*bg.height,1+r.random()**3*5;d.ellipse((x,y,x+s,y+s),fill=(240,250,255,int(90+150*r.random())))
    bg.alpha_composite(l.filter(ImageFilter.GaussianBlur(.7)))
b=scene(976,602);put(b,'monsters/glacies_ssr.png',488,585,530,(120,235,255));snow(b,260,1);b.convert('RGB').save(R+'images/raid_glacies.jpg',quality=86)
b=scene(1280,720,True);put(b,'monsters/metag_ssr.png',285,660,400,(255,140,40));put(b,'monsters/phoenix_ssr.png',1010,600,380,(255,170,60));put(b,'monsters/ganon_ssr.png',640,690,520,(255,70,30));snow(b,220,2)
b.convert('RGB').save(R+'images/promo_raid_r4.jpg',quality=86)
