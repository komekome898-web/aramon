"""並びの表から曲と効果音を自動で組み立てる。 python3 score.py job.json
job = { out, key(半音の上げ下げ), tune(旋律 1〜3), cuts:[{ src, k, g(始まりのコマ), n, hits:[[コマ,強さ]], mu(ここから始まる曲の段落), se:[[コマ,'名前',大きさ]], tpl, at }] }
段落(mu): dawn 夜明け / march 進軍 / light 軽やか / battle 戦い / bright 高まり / festive お祝い / dark 闇 / hits 連打 / quiet 静けさ / rise 上りつめる / title 題名"""
from synth import *
from synth import t_
TUNE=[TH,TH2,TH3][int(JOB.get('tune',2))-1];ALT=TH3 if TUNE is not TH3 else TH2
UP=((28,(52,59,64,67)),(26,(50,57,62,66,69)),(24,(48,55,60,64,67)),(23,(47,54,59,63,66)))
END=D
st=lambda c:F(c['g'])
# ---- 段落に分ける
sec=[]
for i,c in enumerate(CUTS):
  mu=c.get('mu') or ('title' if c.get('tpl')=='title' else None) or ('march' if i==0 else None)
  if mu:sec.append([mu,st(c),None])
for i,s in enumerate(sec):s[2]=sec[i+1][1] if i+1<len(sec) else END
silence=[];levels=[]
def dawn(a,b):
  d=b-a;wind(a,d+.3,.28,2200);drone(a,d+.3,.20,(26,33,38,45));put('mus',choir((50,57,62,69),d,min(1.6,d*.5),.7)*.22,a,1,rv=.8)
  theme(a+.4,b,[(q,m,l) for q,m,l in TUNE],flute,.30,0,.8)
  for j in range(int(d/1.1)):put('mus',bell((86,93,90,98)[j%4],2)*.07,a+.3+j*1.1,1,.5*(-1)**j,.9,.7)
  for u in(.5,.72,.9):put('sub',boom(1.4,60,27,3)*(.3+.6*(u-.4)),a+d*u,1,rv=.3);put('perc',taiko(.8,48,1)*.3*u,a+d*u,1,0,.5)
  swell(b,min(.8,d*.4),.35)
def march(a,b):groove(a,b,.70,1.0,MIN,br=1.05);theme(a,b,TUNE,lambda m,d:lead(m,d,1.0),.42)
def light(a,b):
  put('perc',taiko(1,58,.8)*.6,a,1,0,.3)
  for i in range(int((b-a)/.125)):
    q=a+i*.125;bs,ch=PR[int(i//16)%4];m=(ch[-3:]+(ch[-3]+12,))[(0,2,1,3,2,1,3,2)[i%8]];put('mus',pluck(m+12,.8)*(.34 if i%2==0 else .22),q,1,.45*(-1)**i,.4)
    if i%8==0:put('mus',pluck(bs+12,1.3)*.55,q,1,0,.3);put('perc',taiko_(1,64,.7)*.55,q,1,0,.3)
    if i%8 in(3,6):put('perc',taiko_(.6,98,.5)*.45,q,1,.3,.3)
    if i%4==2:put('perc',clap*.20,q,1,-.3,.4)
    put('perc',tik_(.7 if i%4 else 1)*.35,q,1,.3*(-1)**i)
    if i%16==0:put('mus',choir(tuple(x+12 for x in ch[-3:]),min(2.1,b-q),.2,1.1)*.18,q,1,rv=.6)
  theme(a,b,TUNE,flute,.34);theme(a,b,TUNE,lambda m,d:lead(m,d,.8),.12)
def battle(a,b):
  groove(a,b,.85,1.05,PR,br=1.15);m=min(b,a+8);theme(a,m,TUNE,lambda m,d:lead(m,d,1.15),.42)
  if b>m:theme(m,b,ALT,lambda m,d:lead(m,d,1.25),.46)
def bright(a,b):groove(a,b,.95,1.15,UP,br=1.25);theme(a,b,ALT,lambda m,d:lead(m,d,1.3),.44,2);theme(a,b,ALT,flute,.14,14)
def festive(a,b):groove(a,b,.85,1.1,MAJ,br=1.2);theme(a,b,THM,lambda m,d:lead(m,d,1.2),.42);put('sfx',coins(min(2.5,b-a),70,92)*.22,a,1,rv=.5)
def dark(a,b):
  d=b-a;cuts_.append((a-.05,a,0));drone(a,d,.34,(26,27,38,44));put('mus',choir((50,51,57),d,.8,.5)*.16,a,1,rv=.8)
  for j in range(int(d/1.0)+1):
    if a+.15+j<b-.4:heart(a+.15+j,1.0)
  for j in range(int(d/.3)):put('mus',bell((86,92,87,98,93,99,104)[j%7],2.2)*.10,a+.1+j*.3,1,.6*(-1)**j,.9,.7)
def hits(a,b):
  L=[c for c in CUTS if a-.01<=st(c)<b-.01];n=len(L)
  for i,c in enumerate(L):
    q=st(c);put('mus',braam(.42,26+int(i*10/n),1.4+.8*i/n,30+i)*.95,q,1,rv=.2);put('perc',taiko(1,60+4*i)*.72,q,1,0,.2);put('sfx',whoosh(.20,.75,600+150*i,9000)*.45,q-.13,1);put('sfx',shatter(.4,90+i)*.16,q,1,(-1)**i*.5,.3);put('sub',boom(.5,110,40,8)*.6,q,1)
def quiet(a,b):
  d=b-a;wind(a,d,.16,1200,71);put('sub',boom(2,70,28,2)*.5,a,1,rv=.3)
  for j in range(int(d/.6)):heart(a+.35+j*.6,.8)
  for q,m,l in((.45,69,.42),(.9,74,.18),(1.1,76,.75)):
    if q<d-.3:put('mus',flute(m,l)*.34,a+q,1,0,.9,.8)
def rise(a,b):
  e=b-F(2) if b<END else b;d=e-a;silence.append((e,b));hit(a,1.1,.3,121)
  put('sfx',riser(d,150,3200)*.68,a,1,rv=.2);put('mus',choir((50,57,62,65,69,74,77),d,min(.3,d/3),1.6)*np.linspace(.35,1,int(d*SR))[:,None]*.6,a,1,rv=.4)
  t=T(d);u=t/d;sh=sum(np.sin(2*np.pi*np.cumsum(70*2**(((k/6+u*.9)%1)*6))/SR)*np.exp(-((((k/6+u*.9)%1)-.5)/.22)**2) for k in range(6));put('mus',norm(sh)*u**1.2*.24,a,1)
  n=max(6,int(d*12))
  for i in range(n):put('perc',taiko(.35+.65*i/n,66+3*i*18/n,.4)*.55,a+d*(1-(1-i/n)**1.6),1,.2*(-1)**i,.2)
def title(a,b):
  L=b-a;put('sub',boom(4.2,110,24.5,.75)*1.25,a,1);put('sfx',crash(3.6,99)*1.0,a,1,0,.6);put('mus',braam(3.2,26,1.35,70)*.95,a,1,rv=.5);put('perc',taiko(1,50,1.6)*1.0,a,1,0,.5);put('sfx',clang(3,300,12)*.30,a,1,0,.7,.4)
  put('mus',choir((50,57,62,66,69,74),L-.1,.06,1.6)*.62,a,1,rv=.7);put('mus',brass((38,50,57,62,66),L-.4,3000)*.34,a,1,rv=.5)
  for q,m,l in((.75,69,.4),(1.125,74,.35),(1.5,76,.45),(2.0,78,.45),(2.5,81,2.2)):
    if q<L-.4:put('mus',lead(m,min(l,L-q),1.0)*.32,a+q,1,0,.6,.4);put('mus',flute(m+12 if m<76 else m,min(l,L-q))*.16,a+q,1,.2,.7,.5)
  for f,v in((17,1),(26,.7)):put('perc',taiko(.9,60)*.5*v,a+F(f),1,0,.4);put('sub',boom(1.6,70,33,3)*.5*v,a+F(f),1,rv=.3)
MU=dict(dawn=dawn,march=march,light=light,battle=battle,bright=bright,festive=festive,dark=dark,hits=hits,quiet=quiet,rise=rise,title=title)
LV=dict(light=.92,battle=.92,bright=.92,dark=1.05,title=1.35)
for i,(mu,a,b) in enumerate(sec):
  MU[mu](a,b);levels.append((a,LV.get(mu,1.0)));mu=='title' and b-a>1.2 and levels.append((a+1,1.15))
  if mu not in('dawn','dark','quiet','hits','rise','title') and i:hit(a,1.0,.25,50+i)
  if mu in('battle','bright','festive') and i and sec[i-1][0] in('light','march','dark','battle'):put('sfx',riser(.65,140,2600)*.4,a-.65,1,rv=.2)
# ---- 効果音の名前(se と、ひな形が自動で付けるもの)
SE={
 'roar':lambda q,v:put('sfx',roar(1.4,62,int(q*9)+1,.8)*.7*v,q,1,0,.5,.3),'roarbig':lambda q,v:(put('sfx',roar(1.6,44,int(q*9)+2,.6)*.75*v,q,1,0,.5,.3),put('mus',braam(1.5,26,1.2,int(q))*.75*v,q,1,rv=.35)),
 'screech':lambda q,v:put('sfx',screech(1.1,860,int(q*9)+3)*.45*v,q,1,.1,.6,.3),'crash':lambda q,v:hit(q,1.2*v,1.0,int(q*9)+4),'boom':lambda q,v:hit(q,v),
 'clang':lambda q,v:put('sfx',clang(1.8,430+40*(int(q*3)%4),int(q*9)+5)*.5*v,q,1,.1,.6,.3),'shatter':lambda q,v:put('sfx',shatter(1.3,int(q*9)+6)*.6*v,q,1,0,.5),'thunder':lambda q,v:put('sfx',thunder(2.4,int(q*9)+7)*.8*v,q,1,0,.4),
 'coins':lambda q,v:put('sfx',coins(1.2,60,int(q*9)+8)*.32*v,q,1,rv=.5),'bell':lambda q,v:[put('mus',bell(m,1.5)*.26*v,q+j*.06,1,-.4+.2*j,.6,.4) for j,m in enumerate((74,78,81,86,90))],
 'whoosh':lambda q,v:wh(q,.7*v,.5),'blade':lambda q,v:(put('sfx',whoosh(.35,.35,900,12000)*.7*v,q-.1,1,rv=.3),put('sfx',clang(1.4,860,int(q*9))*.25*v,q,1,.3,.6)),
 'braam':lambda q,v:put('mus',braam(1.6,26,1.2,int(q*5))*.85*v,q,1,rv=.35),'fire':lambda q,v:put('sfx',norm(lp(noise(1.2),2800)*np.exp(-T(1.2)*2.6)*(1+.5*np.sin(2*np.pi*17*T(1.2))))*.45*v,q,1,.1,.3),'swell':lambda q,v:swell(q,.7,.5*v),
}
mood=lambda q:[m for m,a,b in sec if a-.001<=q<b][-1]
for i,c in enumerate(CUTS):
  q=st(c);m=mood(q)
  if m not in('hits','title') and i:
    if c['n']>=12:wh(q,.5,.4)
    if m in('battle','bright','festive','march') and c['n']>=12 and not any(abs(q-a)<.01 for _,a,_ in sec):hit(q,.5)
  for f,g in c.get('hits') or []:hit(q+F(f),.72*g,.35*(g>1.2),130+int(f)+i)
  if m!='hits' and c['n']>=12: # 場面のひな形から
    t=c.get('tpl');at_=c.get('at')
    if t=='boss':SE['roarbig'](q+F(at_ if at_ is not None else 8),1);hit(q+F(at_ if at_ is not None else 8),1.0,.2,60+i)
    if t=='hero':x=q+F(at_ if at_ is not None else 6);hit(x,.9,.1,70+i);put('mus',bell((88,90,91,95)[i%4],1.5)*.26,x,1,.4*(-1)**i,.6,.4);put('sfx',whoosh(.6,.2,500,9000)*.5,x,1,0,.4)
    if t=='march':
      for j,f in enumerate(c.get('blasts') or (6,14,24,34)):
        if f<c['n']-4:put('sfx',crash(2.0,104+f+i)*.65,q+F(f),1,.6*(-1)**j,.4);put('sub',boom(1.4,85,30,3)*.55,q+F(f),1)
  for e in c.get('se') or []:
    if e[1] not in SE:raise SystemExit('効果音の名前がありません: '+e[1]+' / '+' '.join(SE))
    SE[e[1]](q+F(e[0]),e[2] if len(e)>2 else 1)
master(sorted(levels),silence,JOB.get('drive',1.))
