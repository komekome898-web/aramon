"""宣伝動画の音の部品。すべてここで合成する(外の音源・曲は使わない=使える口を作っていない)。
楽器: braam boom crash taiko tik whoosh riser clang shatter thunder roar choir stab brass bell coins lead flute pluck screech chitter wind drone heart
置く: put(バス, 音, 秒, 大きさ, 左右, 響き, 長い響き) / hit(秒,強さ,爆発) / swell / wh / groove(開始,終わり,勢い0,勢い1,和音の並び) / theme(開始,終わり,旋律,楽器,大きさ)
仕上げ: master(段落ごとの大きさ, 無音の範囲)"""
import numpy as np
from scipy import signal as sg
from scipy.io import wavfile
import sys,json
from functools import lru_cache
JOB=json.load(open(sys.argv[1]));CUTS=JOB['cuts'];KEY=JOB.get('key',0);SR=48000;D=sum(c['n'] for c in CUTS)/24;N=int(SR*(D+3));rng=np.random.default_rng(7)
F=lambda f:f/24
bus={k:np.zeros((N,2)) for k in('mus','perc','sfx','sub','amb')};send=np.zeros((N,2));sendL=np.zeros((N,2))
def T(d):return np.arange(int(d*SR))/SR
def lp(x,f,o=2):return sg.sosfilt(sg.butter(o,min(f,SR*.45),'low',fs=SR,output='sos'),x,axis=0)
def hp(x,f,o=2):return sg.sosfilt(sg.butter(o,f,'high',fs=SR,output='sos'),x,axis=0)
def bp(x,a,b,o=2):return sg.sosfilt(sg.butter(o,[a,b],'band',fs=SR,output='sos'),x,axis=0)
def noise(d):return rng.standard_normal(int(d*SR))
def norm(x):return x/(np.abs(x).max()+1e-9)
def put(b,x,t,g=1,pan=0,rv=0,rl=0):
  i=int(round(t*SR));x=np.asarray(x)
  if x.ndim==1:x=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*1.2
  if i<0:x=x[-i:];i=0
  n=min(len(x),N-i);bus[b][i:i+n]+=x[:n]*g
  if rv:send[i:i+n]+=x[:n]*g*rv
  if rl:sendL[i:i+n]+=x[:n]*g*rl
def env(t,a,d,p=1):return np.minimum(1,t/max(a,1e-4))*np.exp(-np.maximum(0,t-a)/d)**p
def varlp(x,f0,f1,curve=1,blocks=128): # 時間で開閉するフィルター
  n=len(x);o=np.zeros(n);B=max(256,n//blocks);zi=None
  for i in range(0,n,B):
    k=(i/n)**curve;f=f0*(f1/f0)**k;s=sg.butter(2,min(f,SR*.45),'low',fs=SR,output='sos')
    if zi is None:zi=np.zeros((1,2))
    o[i:i+B],zi=sg.sosfilt(s,x[i:i+B],zi=zi)
  return o
def saw(f,t,det=0,ph=0):
  p=np.cumsum(np.broadcast_to(f,t.shape)*(1+det))/SR+ph;p%=1;dt=np.broadcast_to(f,t.shape)/SR
  y=2*p-1;a=p<dt;b=p>1-dt;y=y.copy();q=p/dt;y[a]-=(2*q-q*q-1)[a];q=(p-1)/dt;y[b]-=(q*q+2*q+1)[b];return y
MID=lambda m:440*2**((m+KEY-69)/12)
def braam(d=2.4,root=26,bright=1,seed=0):  # 金管の咆哮: 重ねたノコギリ波+歪み+口の開き
  t=T(d);out=np.zeros((len(t),2));r=np.random.default_rng(seed)
  for m,g in((root,1),(root+12,.9),(root+19,.45),(root+24,.5),(root+31,.2)):
    for k in range(5):
      det=(k-2)*.0032+r.normal()*.0008;f=MID(m)*(1+.0028*np.sin(2*np.pi*(4.6+k*.3)*t+k)*np.minimum(1,t*2))*(1-.035*np.exp(-t*28));s=saw(f,t,det,r.random());p=(k-2)/2.6
      out+=np.stack([s*(1-p)/2,s*(1+p)/2],1)*g
  o=np.tanh(out*.32)
  e=np.minimum(1,t/.018)*(.35+.65*np.exp(-t*1.5))*np.minimum(1,(d-t)/.5)
  cut=2600*bright
  a=np.stack([varlp(o[:,i],cut,240,.55) for i in(0,1)],1);b=np.stack([bp(o[:,i],380,900) for i in(0,1)],1)*np.exp(-t*2.2)[:,None]
  g=np.tanh((a+b*.8)*2.1)*e[:,None];return g*.6
def boom(d=2.6,f0=95,f1=27,dr=2.2): # 腹に来る一撃
  t=T(d);f=f1+(f0-f1)*np.exp(-t*17);x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*dr);x=np.tanh(x*2.4)
  c=bp(noise(d),1200,6500)*np.exp(-t*150)*1.3;b=lp(noise(d),320)*np.exp(-t*8)*3.2;return norm(x*1.0+c*.35+b*.33)
def crash(d=3,seed=1): # 爆発: 破裂→低いうなり→破片
  t=T(d);n=noise(d);a=varlp(n,9000,120,.33)*np.exp(-t*1.8)*(1+.45*np.sin(2*np.pi*np.cumsum(9+5*lp(noise(d),4)*40)/SR)*np.exp(-t));a=np.tanh(a*3.6)
  db=np.zeros(len(t));r=np.random.default_rng(seed)
  for i in range(46):
    q=.08+abs(r.normal())*.75;j=int(q*SR);m=int(.05*SR)
    if j+m<len(db):db[j:j+m]+=bp(r.standard_normal(m),500+r.random()*1500,2500+r.random()*4500)*np.exp(-np.arange(m)/SR*110)*r.random()*np.exp(-q)
  return norm(a+db*1.1)
def taiko(v=1,f=72,d=.9):
  t=T(d);x=np.sin(2*np.pi*np.cumsum(f*(1+.9*np.exp(-t*34)))/SR)*np.exp(-t*6.5)+.45*np.sin(2*np.pi*np.cumsum(f*2.3*(1+.3*np.exp(-t*30)))/SR)*np.exp(-t*13);c=bp(noise(d),300,2800)*np.exp(-t*65)*.75;return np.tanh((x+c)*1.7)*v
def tik(v=1):t=T(.12);return hp(noise(.12),5200)*np.exp(-t*75)*v*.5
def whoosh(d=.7,pk=.6,lo=250,hi=5200,g=1):
  t=T(d);n=noise(d);u=t/d;e=np.where(u<pk,(u/pk)**2.6,np.exp(-(u-pk)*9));o=np.zeros(len(t));B=512;zi=np.zeros((2,2))
  for i in range(0,len(t),B):
    k=e[i];c=lo*(hi/lo)**k;s=sg.butter(2,[c*.55,min(c*1.7,22000)],'band',fs=SR,output='sos');o[i:i+B],zi=sg.sosfilt(s,n[i:i+B],zi=zi)
  o=norm(o*e);p=-1+2*np.clip(u,0,1);return np.stack([o*np.cos((p+1)*np.pi/4),o*np.sin((p+1)*np.pi/4)],1)*g
def riser(d,f0=110,f1=880,g=1):
  t=T(d);u=t/d;f=f0*(f1/f0)**(u**1.6);x=sum(saw(f*r,t,det) for r,det in((1,0),(1,.006),(1.5,-.004),(2,.003)))*.2;x=varlp(x,300,9000,1.4);n=varlp(noise(d),400,14000,1.5)*.5;tr=.55+.45*np.sin(2*np.pi*np.cumsum(5+22*u**2)/SR);return norm((x*tr+n)*u**2.4)*g
def rev(x):return x[::-1]
def clang(d=2.4,f=620,seed=3): # 刃と盾
  t=T(d);r=np.random.default_rng(seed);x=sum(np.sin(2*np.pi*f*k*t+r.random()*6)*np.exp(-t*(1.8+i*1.05))*a for i,(k,a) in enumerate(((1,.8),(1.503,.7),(2.09,.9),(2.77,.7),(3.41,.6),(4.63,.55),(5.87,.45),(7.31,.4),(9.13,.3),(11.7,.25))));c=hp(noise(d),2500)*np.exp(-t*60)*2.2;return norm(x+c)
def shatter(d=1.2,seed=5):
  t=T(d);r=np.random.default_rng(seed);x=hp(noise(d),3500)*np.exp(-t*20)*.9
  for i in range(60):
    q=abs(r.normal())*.28;j=int(q*SR);m=int(.22*SR);
    if j+m<len(t):u=np.arange(m)/SR;x[j:j+m]+=np.sin(2*np.pi*(2200+7500*r.random())*u)*np.exp(-u*(25+50*r.random()))*r.random()*.45
  return norm(x)
def thunder(d=2.6,seed=9):
  t=T(d);r=np.random.default_rng(seed);c=np.zeros(len(t))
  for i in range(16):
    j=int(abs(r.normal())*.055*SR);m=int(.09*SR);c[j:j+m]+=hp(r.standard_normal(m),700)*np.exp(-np.arange(m)/SR*(50+60*r.random()))*r.random()
  z=np.sign(np.sin(2*np.pi*np.cumsum(90+60*(lp(noise(d),40)*20))/SR))*noise(d)*np.exp(-t*26)*.5
  b=lp(noise(d),190)*np.exp(-t*1.7)*(1+.7*np.sin(2*np.pi*np.cumsum(5+3*r.random(len(t)))/SR))*5;return norm(np.tanh((c*1.5+hp(z,900)+b*.7)*1.6))
def roar(d=1.4,f=78,seed=11,up=1): # 獣の咆哮: 息のうなり+喉の振動+口の形
  t=T(d);u=t/d;f0=f*(1+.55*np.sin(np.pi*np.minimum(1,u*1.25))**1.2*up)*(1+.05*lp(noise(d),30)*12);s=saw(f0,t)+.8*saw(f0*.5,t)+.5*saw(f0*1.51,t);am=.6+.4*np.sin(2*np.pi*np.cumsum(27+9*np.sin(u*7))/SR);n=noise(d)*(.55+.45*am)
  x=(s*.42+n*.9)*am;o=0
  for a,b,g in((180,420,1),(520,1050,1.1),(1500,2600,.55),(3200,5200,.22)):o=o+bp(x,a,b,1)*g
  e=np.minimum(1,t/.12)*np.minimum(1,(d-t)/(d*.45))**1.3;return norm(np.tanh(o*2.6)*e)
def choir(ms,d,a=.35,bright=1): # 人の声に似た和音
  t=T(d);o=np.zeros((len(t),2));r=np.random.default_rng(21)
  for m in ms:
    for k in range(6):
      f=MID(m)*(1+(r.normal()*.0035))*(1+.006*np.sin(2*np.pi*(5+r.random())*t+r.random()*6));s=saw(f,t,0,r.random());v=0
      for c,w,g in((640,140,1),(1080,160,.65),(2650,350,.30*bright),(3300,400,.18*bright)):v=v+bp(s,c-w,c+w,1)*g
      p=r.uniform(-.9,.9);o+=np.stack([v*(1-p)/2,v*(1+p)/2],1)
  return o/ np.abs(o).max()*(np.minimum(1,t/a)*np.minimum(1,(d-t)/.6))[:,None]
def stab(m,d=.17,br=2600):
  t=T(d);x=sum(saw(MID(m)*k,t,x) for k,x in((1,.003),(1,-.004),(2,.002)));return norm(varlp(x,br,500,.6)*np.minimum(1,t/.004)*np.exp(-t*13))
def brass(ms,d,br=2200):
  t=T(d);o=np.zeros((len(t),2))
  for i,m in enumerate(ms):
    for k in range(3):s=saw(MID(m)*(1-.02*np.exp(-t*30)),t,(k-1)*.004,k*.3);p=(i%3-1)*.4+(k-1)*.3;o+=np.stack([s*(1-p)/2,s*(1+p)/2],1)
  o=np.stack([varlp(o[:,i],br,600,.8) for i in(0,1)],1);return np.tanh(o/len(ms)*1.4)*(np.minimum(1,t/.03)*np.minimum(1,(d-t)/.12)*(.7+.3*np.exp(-t*4)))[:,None]
stab_=lru_cache(None)(stab);taiko_=lru_cache(None)(taiko);tik_=lru_cache(None)(tik)
at={}
for c in CUTS:at.setdefault(c['src'],[]).append(c)
def G0(src,i=0):return F(at[src][i]['g'])
duckev=[];cuts_=[]
def bell(m,d=1.6,br=1):t=T(d);f=MID(m);return norm(sum(np.sin(2*np.pi*f*k*t+i)*np.exp(-t*(2.6+i*1.7))*a for i,(k,a) in enumerate(((1,1),(2.0,.55*br),(2.76,.38*br),(4.07,.25*br),(5.4,.20*br),(8.9,.10*br))))*np.minimum(1,t/.0015))
bell=lru_cache(None)(bell)
def coins(d,n,seed,dens=1.):
  r=np.random.default_rng(seed);o=np.zeros((int(d*SR),2))
  for i in range(n):
    j=int(r.random()**dens*(d-.35)*SR);m=[86,88,90,93,95,98,100,102,105][r.integers(9)];b=bell(int(m),.35)*r.uniform(.15,.7);p=r.uniform(-.9,.9);k=min(len(b),len(o)-j);o[j:j+k,0]+=b[:k]*(1-p)/2;o[j:j+k,1]+=b[:k]*(1+p)/2
  return o/np.abs(o).max()
def heart(q,v=1):put('sub',lp(boom(.7,68,40,9),160)*.75*v,q,1,rv=.1);put('sub',lp(boom(.7,68,40,9),160)*.5*v,q+.20,1,rv=.1)
def hit(q,v=1,cr=0,seed=1):put('sub',boom(1.8,105,30,2.4)*.85*v,q,1);put('perc',taiko(1,56,1.2)*.8*v,q,1,0,.3);(cr and put('sfx',crash(2.6,seed)*cr*.8*v,q,1,0,.35));duckev.append((q,.35*min(1.2,v),.3))
def swell(q,d,v=.5):put('sfx',rev(crash(d,int(q*7)+3))*v,q-d,1)
def wh(q,v=.6,d=.5,pk=.8,hi=8000):put('sfx',whoosh(d,pk,220,hi)*v,q-d*pk,1,rv=.2)
Dm=(26,(50,57,62,65));Bb=(22,(46,53,58,62,65));Fa=(29,(53,57,60,65));Cc=(24,(48,55,60,64));DM=(26,(50,57,62,66,69));Gg=(31,(43,50,55,59,62));Bm=(23,(47,54,59,62,66));AA=(21,(45,52,57,61,64))
MIN=(Dm,Bb,Fa,Cc);MAJ=(DM,Gg,Bm,AA);pat=(0,0,3,0,7,0,5,3);patM=(0,0,4,0,7,0,9,4)
TH=((0,62,1.5),(1.5,65,.5),(2,69,2),(4,70,1),(5,69,.5),(5.5,67,.5),(6,65,2),(8,69,1.5),(9.5,72,.5),(10,77,2),(12,76,1),(13,74,.5),(13.5,72,.5),(14,69,2))
THM=((0,62,1),(1,66,.5),(1.5,69,.5),(2,74,2),(4,74,1),(5,71,.5),(5.5,74,.5),(6,79,2),(8,78,1),(9,74,.5),(9.5,71,.5),(10,78,2),(12,76,1),(13,78,.5),(13.5,76,.5),(14,81,2))
def groove(a,b,l0,l1,prog=MIN,kick=True,th=None,tv=.42,br=1,half=False,skip=()):
  n=int(round((b-a)/.125));maj=prog is MAJ;P=patM if maj else pat
  for i in range(n):
    q=a+i*.125;u=i/max(1,n);lv=l0+(l1-l0)*u
    if any(x<=q<y for x,y in skip):continue
    root,ch=prog[int(i//16)%4]
    put('mus',stab_(root+12+P[i%8],.16,int((2000+2600*lv)*br))*.50*lv*(1.25 if i%4==0 else .85),q,1,-.35,.22);put('mus',stab_(root+24+P[(i*3)%8],.13,int((2600+3000*lv)*br))*.30*lv,q,1,.4,.3)
    if maj:put('mus',bell(root%12+72+(0,4,7,12,16,12,7,4)[i%8]+(0 if root%12+72<80 else -12),.5)*.10*lv,q,1,.5*(-1)**i,.4)
    if kick and i%4==0:put('perc',taiko_(1,60,.6)*.62*lv,q,1,0,.12);put('sub',boom_k*.34*lv,q,1)
    if i%2==0 and not half:put('perc',taiko_(.62 if i%8 else 1,84 if i%8 not in(0,6) else 64)*.55*lv,q,1,-.25 if i%4 else .15,.22)
    if i%8==4:put('perc',clap*.42*lv,q,1,0,.35)
    if i%8==6 or i%16==15:put('perc',taiko_(.55,112,.5)*.5*lv,q,1,.4,.25)
    put('perc',tik_(.6 if i%4 else 1)*lv*.42,q,1,.3*(-1)**i)
    if i%16==0:
      d=min(2.0,b-q);put('mus',brass(ch,d,2300*br)*.30*lv,q,1,rv=.35);put('mus',choir(tuple(m+12 for m in ch[-3:]),d+.1,.12,1.3)*.20*lv,q,1,rv=.5)
  if th:
    nb=(b-a)/.5
    for q0,m,d in th:
      if q0<nb:put('mus',lead(m,min(d,nb-q0)*.5,br)*tv,a+q0*.5,1,rv=.45,rl=.15)
@lru_cache(None)
def lead(m,d,br):
  t=T(d+.12);o=np.zeros((len(t),2))
  for k in range(4):
    for j,g in((0,1),(12,.55),(-12,.5)):
      s=saw(MID(m+j)*(1+.004*np.sin(2*np.pi*5.4*t+k)*np.minimum(1,t*3))*(1-.03*np.exp(-t*35)),t,(k-1.5)*.0035,k*.23);p=(k-1.5)/2;o+=np.stack([s*(1-p)/2,s*(1+p)/2],1)*g
  o=np.stack([varlp(o[:,i],5200*br,1500,.7) for i in(0,1)],1);return np.tanh(o*.5)*(np.minimum(1,t/.02)*np.minimum(1,(d+.12-t)/.10)*(.75+.25*np.exp(-t*3)))[:,None]
boom_k=lp(boom(.4,95,42,12),200);clap=norm(bp(noise(.3),900,5200)*np.exp(-T(.3)*20)*(1+np.sin(2*np.pi*70*T(.3))))
def drone(a,d,v=.2,ms=(26,26,33,38)):
  t=T(d);put('amb',lp(sum(np.sin(2*np.pi*MID(m)*t*(1+x))*g for m,x,g in zip(ms,(0,.004,.002,-.003),(1,.8,.4,.3))),420)*np.minimum(1,t/.5)*np.minimum(1,(d-t)/.08)*v,a,1)

TH2=((0,69,1.5),(1.5,74,.5),(2,76,1),(3,77,1),(4,79,1.5),(5.5,77,.5),(6,76,1),(7,72,1),(8,74,1.5),(9.5,69,.5),(10,72,1),(11,67,1),(12,69,3))
TH3=((0,74,1),(1,77,.5),(1.5,79,.5),(2,81,1.5),(3.5,79,.5),(4,79,1),(5,76,.5),(5.5,77,.5),(6,79,2),(8,77,1),(9,74,.5),(9.5,72,.5),(10,74,1.5),(11.5,76,.5),(12,81,3))
PR=(Dm,Cc,Bb,AA)
def flute(m,d,v=1): # 木の笛: 息と、出だしのしゃくり
  t=T(d+.25);r=np.random.default_rng(int(m*7+d*10));f=MID(m)*(1-.055*np.exp(-t*26))*(1+.007*np.sin(2*np.pi*5.1*t)*np.clip((t-.18)*3,0,1));p=2*np.pi*np.cumsum(f)/SR
  x=np.sin(p)+.32*np.sin(2*p+.4)+.13*np.sin(3*p)+.05*np.sin(4*p);n=r.standard_normal(len(t));n=bp(n,MID(m)*.9,min(9000,MID(m)*5))*(.10+.55*np.exp(-t*22));e=np.minimum(1,t/.035)*np.minimum(1,(d+.25-t)/.2)*(.82+.18*np.exp(-t*3));return np.tanh((x+n)*.7)*e*v
def pluck(m,d=.7): # 弦をはじく
  P_=int(SR/MID(m));n=int(d*SR);r=np.random.default_rng(int(m));buf=r.uniform(-1,1,P_);buf=lp(buf,5000);o=np.zeros(n);k=0
  for i in range(0,n,P_):
    q=min(P_,n-i);o[i:i+q]=buf[:q];buf=.5*(buf+np.roll(buf,1))*.994
  return norm(o)*np.exp(-T(d)*3.0)[:n]
pluck=lru_cache(None)(pluck)
def screech(d=1.2,f=900,seed=4,v=1): # 鳥・虫の叫び
  t=T(d);u=t/d;r=np.random.default_rng(seed);g=f*(1+.9*np.sin(np.pi*np.minimum(1,u*1.4))**.7)*(1+.05*lp(r.standard_normal(len(t)),45)*10);x=saw(g,t)+.7*saw(g*1.49,t,.004)+.6*saw(g*.5,t);x=x*(.55+.45*np.sin(2*np.pi*np.cumsum(38+22*np.sin(u*9))/SR))+.7*r.standard_normal(len(t));x=bp(x,f*.8,f*5.5);return norm(np.tanh(x*2.4)*np.minimum(1,t/.03)*np.minimum(1,(d-t)/(d*.5))**1.4)*v
def chitter(d,rate=26,seed=6): # 無数の脚の音
  o=np.zeros(int(d*SR));r=np.random.default_rng(seed);q=0.
  while q<d-.05:
    m=int(.03*SR);j=int(q*SR);o[j:j+m]+=bp(r.standard_normal(m),900+1800*r.random(),4500+3000*r.random())*np.exp(-np.arange(m)/SR*170)*(.4+.6*r.random());q+=r.uniform(.6,1.4)/rate
  return norm(o)
def wind(a,d,v=.12,hi=1500,seed=8):t=T(d);x=np.stack([bp(np.random.default_rng(seed+i).standard_normal(len(t)),220,hi,1)*(.5+.5*np.sin(2*np.pi*(.23+.1*i)*t+i*2)) for i in(0,1)],1);put('amb',x/np.abs(x).max()*(np.minimum(1,t/.4)*np.minimum(1,(d-t)/.35))[:,None]*v,a,1)
def theme(a,b,th,fn,g,oc=0,rv=.5,b_=.5,pan=0):
  for q,m,d in th:
    if a+q*b_<b-.05:put('mus',fn(m+oc,min(d*b_,b-a-q*b_)),a+q*b_,g,pan,rv,rv*.4)
S_={c['src']+str(i):F(c['g']) for k,v in at.items() for i,c in enumerate(v)}
t_=lambda k,i=0:F(at[k][i]['g'])
def eq(q,d,v):t=T(d);put('sub',norm(lp(noise(d),70,3))*np.minimum(1,t/(d*.8))*np.minimum(1,(d-t)/.05)*v,q,1);put('sfx',norm(lp(noise(d),420))*np.minimum(1,t/d)**1.5*np.minimum(1,(d-t)/.03)*v*.5,q,1,0,.2)

def master(levels,silence=(),drive=1.):
  def ir(d,dk,lo,hi,seed):
    r=np.random.default_rng(seed);t=T(d);x=r.standard_normal((len(t),2))*np.exp(-t*dk)[:,None];x=bp(x,lo,hi,1);x*=np.minimum(1,t/.012)[:,None];return x/np.sqrt((x**2).sum(0))
  wet=np.stack([sg.oaconvolve(send[:,i],ir(2.2,2.9,180,6500,1)[:,i])[:N] for i in(0,1)],1)*.58+np.stack([sg.oaconvolve(sendL[:,i],ir(3.6,1.6,300,9000,2)[:,i])[:N] for i in(0,1)],1)*.5
  tt=np.arange(N)/SR;w=int(.006*SR);sm=lambda g:np.convolve(g,np.ones(w)/w,'same')
  gate=np.ones(N);blk=np.ones(N)
  for a,b in silence:blk[(tt>=a)&(tt<b)]=0;gate[(tt>=a)&(tt<b)]=0
  for a,b,l in cuts_:
    if l==0:blk[(tt>=a)&(tt<b)]=0;gate[(tt>=a)&(tt<b)]=.05
  duck=np.ones(N)
  for q,a,rl in duckev:i0=int(max(0,q)*SR);duck[i0:]*=1-min(.6,a)*np.exp(-(tt[i0:]-q)/rl)
  duck=np.maximum(duck,.35)
  mix=(bus['mus']*duck[:,None]*.86+bus['perc']*.95*np.sqrt(duck)[:,None]+bus['sfx']*.92+bus['amb']+np.repeat(lp(bus['sub'].mean(1),220)[:,None],2,1)*.70)*sm(blk)[:,None]+wet*sm(gate)[:,None]
  mix=hp(mix,30);mix=mix+.40*hp(mix,1600,1)+.20*bp(mix,220,900,1)-.12*bp(mix,30,75,1)
  # 場面ごとの大きさ(静→動の落差をのこす)
  P=sorted(levels+[(D+3,levels[-1][1])])
  ts,vs=[],[]
  for i,(a,v) in enumerate(P):
    if i:ts.append(a-.004);vs.append(P[i-1][1])
    ts.append(a);vs.append(v)
  ts,vs=zip(*[(a,v) for a,v in zip(ts,vs)]);mix=mix*np.interp(tt,ts,vs)[:,None]
  mix=np.tanh(mix*.42);M=mix.mean(1);S=hp((mix[:,0]-mix[:,1])/2,140)*1.15;mix=np.stack([M+S,M-S],1)
  DR=1.30*drive;x4=np.abs(sg.resample_poly(mix,4,1,axis=0)).max(1);pk=x4[:N*4].reshape(-1,4).max(1)*DR;la=int(.004*SR);from scipy.ndimage import maximum_filter1d,uniform_filter1d
  g=uniform_filter1d(np.minimum(1,.84/np.maximum(maximum_filter1d(pk,la*2),1e-6)),la*2);r2=np.empty(N);c=1.;al=np.exp(-1/(.12*SR));gl=g.tolist()
  for i in range(N):
    v=gl[i]
    if v<c:c=v
    else:
      u=1-(1-c)*al;c=u if u<v else v
    r2[i]=c
  y=mix*DR*r2[:,None];y=y[:int(D*SR)];fo=int(.9*SR);y[-fo:]*=np.linspace(1,0,fo)[:,None]**1.4;y=np.clip(y,-.89,.89)
  wavfile.write(JOB['out'],SR,(y*32767).astype(np.int16))
