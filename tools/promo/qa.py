"""できあがりの自動検査。 python3 qa.py <コマのフォルダ> <コマ数> <結果.json> [黒でよいコマ,…]
暗いコマ・止まったコマ・強い点滅(画面の25%以上で明るさ10%以上の上下が1秒に3回を超えないか)"""
import sys,json
import numpy as np
from PIL import Image
d,n,out=sys.argv[1],int(sys.argv[2]),sys.argv[3];L=[];P=None;D=[]
for i in range(n):
  im=Image.open(f'{d}/{i:04d}.jpg');im.draft('L',(240,101));a=np.asarray(im.convert('L').resize((96,40)),float)/255;L.append(a);D.append(1 if P is None else np.abs(a-P).mean());P=a
L=np.array(L)**2.2;dark=[i for i in range(n) if L[i].mean()<.002];still=[i for i in range(1,n) if D[i]<.0008]
ev=[];ref=L[0].copy();st=np.zeros(L[0].shape)
for i in range(1,n):
  d_=L[i]-ref;lo=np.minimum(L[i],ref)<.8;up=(d_>.1)&lo;dn=(d_<-.1)&lo
  if (up&(st<=0)).mean()>.25:ev.append(i)
  if (dn&(st>=0)).mean()>.25:ev.append(i)
  st[up]=1;st[dn]=-1;ref=np.where(up|dn,L[i],np.where(st>0,np.maximum(ref,L[i]),np.where(st<0,np.minimum(ref,L[i]),ref)))
m=[(sum(1 for x in ev if a<=x<a+24)/2,a) for a in range(n)]
json.dump(dict(dark=dark,still=still,flash=max(m)[0],flashAt=sorted({round(a/24,1) for c,a in m if c>3})),open(out,'w'))
