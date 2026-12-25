"""探検PV(60秒)専用の曲。films/explore60.js から使う"""
from synth import *
from synth import S_, t_
# --- 1 夜明け → 大地が割れる
A=0.;E3=t_('e3');EB=E3+F(10);wind(0,E3+.4,.30,2200);drone(0,E3+.4,.20,(26,33,38,45))
for q,m,d in((.55,69,.70),(1.25,74,.28),(1.55,76,.50),(2.05,77,.42),(2.5,81,1.0)):put('mus',flute(m,d)*.30,q,1,-.1,.8,.6)
put('mus',choir((50,57,62,69),E3,1.6,.7)*.22,.1,1,rv=.8);[put('mus',bell(m,2)*.07,q,1,p,.9,.7) for q,m,p in((.3,86,-.5),(1.3,93,.5),(2.4,90,-.3))]
for q,v in((1.9,.35),(2.6,.55),(3.2,.8)):put('sub',boom(1.4,60,27,3)*v,q,1,rv=.3);put('perc',taiko(.8,48,1)*v*.45,q,1,0,.5)
eq(E3-.5,.9,.55);put('sfx',chitter(.8,40)*np.linspace(0,1,int(.8*SR))*.30,EB-.8,1,.1,.2);swell(EB,.8,.4)
hit(EB,1.4,1.0,21);put('mus',braam(2.4,26,1.1,1)*.95,EB,1,rv=.4);put('sfx',crash(2.8,8)*.6,EB+.12,1,-.3,.4);t=T(1.6);put('sfx',norm(lp(noise(1.6),700)*np.exp(-t*2))*.4,EB,1,.2,.3)
for i in range(9):put('perc',taiko(.4,90+r_*3 if (r_:=i%4) else 70,.4)*.35,EB+.35+i*.11,1,.5*(-1)**i,.2)
q=E3+F(30);put('sfx',roar(1.7,58,11,.8)*.75,q,1,0,.5,.3);put('sfx',screech(1.4,420,3)*.22,q+.05,1,.2,.5);hit(q+F(4),.9);put('mus',braam(1.5,29,1.15,2)*.7,q+F(4),1,rv=.35)
# --- 2 四頭
K=t_('k1');E4=t_('e4')
for i in range(int((E4-K)/.25)):
  q=K+i*.25;put('perc',taiko_(1 if i%8 in(0,3,6) else .45,62 if i%8 in(0,3,6) else 92,.6)*.42,q,1,.25*(-1)**i,.25);i%2 or put('perc',tik(.6)*.35,q,1,.3)
hit(K,.9,.2,5);put('mus',braam(1.3,26,1.25,5)*.8,K+F(2),1,rv=.35);put('sfx',roar(1.3,74,12,.7)*.70,K+F(2),1,-.1,.4);put('sfx',chitter(1.4,34,9)*.18,K+.05,1,.4,.2)
q=t_('k2');cuts_.append((q-.04,q,0));wind(q,2.1,.55,4200,31);wh(q+F(24),.55,.95,.9,3800);[put('mus',bell(m,2)*.15,q+x,1,p,.9,.6) for x,m,p in((0,93,-.5),(.25,98,.5),(.5,90,-.2),(.75,95,.3))];put('mus',choir((62,69,74,81),2.0,.3,1.4)*.30,q,1,rv=.8)
q+=F(26);hit(q,1.1,.3,41);put('sfx',screech(1.0,760,5)*.55,q,1,.1,.6,.3);put('mus',braam(.9,24,1.35,6)*.7,q,1,rv=.4);[put('sfx',shatter(1,60+j)*.22,q+j*.05,1,(-1)**j*.5,.5) for j in range(4)]
q=t_('k3');eq(q,.92,.75);put('sfx',roar(.9,34,14,.2)*.40,q+F(10),1,0,.4);X=q+F(22);swell(X,.5,.4);hit(X,1.4,1.0,43);put('sfx',crash(2.6,44)*.8,X+.03,1,.15,.5);put('mus',braam(1.6,22,1.1,7)*.95,X,1,rv=.4);put('sfx',roar(1.4,44,15,.6)*.75,X+.10,1,0,.5,.3)
for i in range(8):put('sfx',crash(.8,70+i)*.16,X+.2+i*.1,1,.6*(-1)**i,.4)
q=t_('k4');wind(q,1.1,.2,900,51);put('amb',chitter(1.0,18,17)*.10,q,1,-.5,.5);t=T(1.0);put('mus',sum(np.sin(2*np.pi*MID(m)*t*(1+.004*np.sin(2*np.pi*6*t))) for m in(74,75,80))*np.minimum(1,t/.8)*.07,q,1,0,.8);put('sfx',rev(clang(.9,900,7))*.25,q+.1,1,.3,.3)
for k,(f,p) in enumerate(((24,-.6),(28,.6))):
  X=q+F(f);hit(X,1.0-.1*k,.25,46+k);put('sfx',whoosh(.4,.3,900,12000)*.8,X-.10,1,rv=.3);put('sfx',clang(1.6,760+190*k,9+k)*.32,X,1,p,.6,.4)
put('sfx',screech(.8,1150,8)*.38,q+F(26),1,0,.5);put('mus',braam(.9,27,1.3,8)*.75,q+F(24),1,rv=.4)
# --- 3 四つの王座
d=t_('q_uke')-E4;hit(E4,1.1,.4,51);put('mus',brass((38,50,57,62,65),d,2600)*.45,E4,1,rv=.5);put('mus',choir((62,65,69,74,77),d,.1,1.5)*.50,E4,1,rv=.7);groove(E4,E4+d,.7,1,(Dm,),br=1.1)
for i,f in enumerate((14,18,22,26)):put('sfx',(screech(1.0,760,5)*.32 if i==0 else screech(.9,1150,8)*.25 if i==2 else roar(1.2,(60,60,0,42)[i],60+i)*.42),E4+F(f),1,(-.7,-.2,.3,.7)[i],.4)
hit(E4+F(14),1.1,.3,52);put('mus',braam(1.4,26,1.35,9)*.8,E4+F(14),1,rv=.35);put('sfx',riser(.7,120,2200)*.5,E4+d-.7,1,rv=.2)
# --- 4 受ける・歩く・集める(軽やかに)
Q=t_('q_uke');H_=t_('h_uneb');cuts_.append((Q-.05,Q,0));put('perc',taiko(1,58,.8)*.6,Q,1,0,.3)
for i in range(int((H_-Q)/.125)):
  q=Q+i*.125;b,ch=PR[int(i//16)%4];m=(ch[-3:]+(ch[-3]+12,))[(0,2,1,3,2,1,3,2)[i%8]];put('mus',pluck(m+12,.8)*(.34 if i%2==0 else .22),q,1,.45*(-1)**i,.4)
  if i%8==0:put('mus',pluck(b+12,1.3)*.55,q,1,0,.3);put('perc',taiko_(1,64,.7)*.55,q,1,0,.3)
  if i%8 in(3,6):put('perc',taiko_(.6,98,.5)*.45,q,1,.3,.3)
  if i%4==2:put('perc',clap*.20,q,1,-.3,.4)
  put('perc',tik_(.7 if i%4 else 1)*.35,q,1,.3*(-1)**i)
  if i%16==0:put('mus',choir(tuple(x+12 for x in ch[-3:]),min(2.1,H_-q),.2,1.1)*.18,q,1,rv=.6)
theme(Q,H_,TH2,flute,.34);theme(Q,H_,TH2,lambda m,d:lead(m,d,.8),.12,0,.5)
X=Q+F(42);put('sub',boom(.6,130,46,8)*.7,X,1);[put('sfx',bell(m,1.2)*.22,X+j*.05,1,.4,.6,.4) for j,m in enumerate((86,93,98))]
for k in('r_m2','f_frost','r_v2','r_j2','vill'):wh(t_(k),.42,.32,.8,8000)
wind(t_('r_m2'),2,.10,2600,61);X=t_('crate')+F(7);hit(X,.9);put('sfx',coins(.9,50,114,1.4)*.32,X,1,rv=.5);[put('mus',bell(m,1.5)*.28,X+j*.0625,1,-.5+.2*j,.5,.3) for j,m in enumerate((74,77,81,86,89,93))];put('sfx',riser(.65,140,2600)*.45,H_-.65,1,rv=.2)
# --- 5 狩り
R_=t_('e_res');groove(H_,R_,.85,1.05,PR,br=1.15);theme(H_,H_+8,TH2,lambda m,d:lead(m,d,1.15),.42);theme(H_+8,R_,TH3,lambda m,d:lead(m,d,1.25),.46);theme(H_+8,R_,TH3,flute,.16,12)
hit(H_,1,.2,71);eq(H_,.92,.45)
for s in('h_uneb','h_doro','h_yuki','h_fire','h_shida','h_break','h_kill'):
  c=at[s][0];A=F(c['g']);s=='h_uneb' or wh(A,.45,.35)
  for f,g in c['hits']:
    x=A+F(f);hit(x,.72*g,.35*(g>1.2),130+int(f))
    if s=='h_uneb' and g>1.2:put('sfx',crash(1.8,72)*.6,x,1,.2,.3);put('sfx',roar(1.1,64,73)*.45,x+.08,1,.2,.4)
    if s=='h_doro':put('sfx',crash(1.4,75+int(f))*.4*g,x,1,-.2,.3)
    if s=='h_yuki':[put('sfx',whoosh(.3,.5,1500,9000)*.35,x+.06*j,1,rv=.3) for j in range(3)]
    if s=='h_fire':t=T(1.0);put('sfx',norm(lp(noise(1.0),2800)*np.exp(-t*3)*(1+.5*np.sin(2*np.pi*17*t)))*.42*g,x,1,.2,.3)
    if s=='h_shida':put('sfx',clang(1.2,820,int(f))*.24,x,1,.4,.5);put('sfx',whoosh(.35,.35,900,11000)*.5,x-.1,1)
    if s=='h_break':put('sfx',shatter(1.3,79)*.7,x,1,0,.5);put('sfx',clang(1.8,520,33)*.35,x,1,.1,.6);put('sfx',screech(.9,1000,81)*.32,x+.12,1,.2,.4)
    if s=='h_kill' and g>1.5:put('sfx',crash(2.4,83)*.7,x,1,0,.4);put('sfx',roar(1.5,46,84,-.6)*.55,x+.1,1,0,.5);put('mus',brass((38,50,57,62,65,69),1.8,3200)*.45,x,1,rv=.5)
# --- 6 持ち帰る・鍛える・まとう
hit(R_,.9,.1,91);put('mus',brass((50,57,62,66,69),1.4,3000)*.45,R_,1,rv=.5);[put('mus',lead(m,l,1.0)*.32,R_+q,1,rv=.5) for q,m,l in((0,74,.24),(.25,74,.12),(.375,78,.12),(.5,81,.9))];put('sfx',coins(1.2,60,92)*.28,R_+.1,1,rv=.5);[put('mus',bell(74+(0,4,7,12,16,19)[j],1.4)*.20,R_+F(16)+j*.07,1,-.5+.2*j,.6) for j in range(6)]
W_=t_('e_forge');c=at['e_forge'][0];drone(W_,1.6,.22);fl=W_+F(34)
for i,f in enumerate((6,17,26)):x=W_+F(f);put('sfx',clang(1.8,410+30*i,21+i)*.50,x,1,.1*(-1)**i,.6,.3);hit(x,.85);put('sfx',hp(noise(.3),4000)*np.exp(-T(.3)*16)*.16,x,1,0,.3)
put('sfx',riser(1.3,90,2600)*.5,fl-1.3,1,rv=.2);hit(fl,1.3,.5,95);put('mus',choir((62,66,69,74,78,81),1.2,.04,1.7)*.5,fl,1,rv=.6);put('mus',brass((38,50,57,62,66,69),1.0,3400)*.5,fl,1,rv=.5);put('sfx',coins(1.0,60,96)*.25,fl,1,rv=.5)
G1=t_('g1');C1=t_('c1');N9=t_('q_nine');X2=t_('x2');M1=t_('k1',1)
UP=((28,(52,59,64,67)),(26,(50,57,62,66,69)),(24,(48,55,60,64,67)),(23,(47,54,59,63,66)));groove(G1,X2-.02,.95,1.15,UP,br=1.25);theme(G1,X2,TH3,lambda m,d:lead(m,d,1.3),.44,2);theme(G1,X2,TH3,flute,.14,14)
for i,k in enumerate(('g1','g2','g3','g4')):
  q=t_(k);wh(q,.5,.35,.8,9000);hit(q,1.0,.15,97+i);put('sfx',(crash(1.2,98)*.5,shatter(1.2,99)*.5,crash(1.4,100)*.6,whoosh(.6,.2,900,12000)*.8)[i],q,1,0,.4);put('mus',bell((88,90,91,95)[i],1.5)*.28,q,1,.4*(-1)**i,.6,.4);put('sfx',(roar(.8,66,101)*.3,screech(.8,760,5)*.25,roar(.8,46,102)*.35,screech(.7,1150,8)*.22)[i],q+F(4),1,.3*(-1)**i,.4)
hit(C1,1.2,.5,103)
for f,p in((6,-.6),(14,.6),(24,-.5),(34,.5)):x=C1+F(f);put('sfx',crash(2.2,104+f)*.75,x,1,p,.4);put('sub',boom(1.4,85,30,3)*.6,x,1)
eq(C1,1.9,.35);hit(N9,1.0,.2,109);hit(N9+1,.7);put('mus',brass((52,59,64,67,71),1.0,3200)*.4,N9,1,rv=.5)
# --- 7 闇の結晶
cuts_.append((X2-.05,X2,0));drone(X2,1.15,.34,(26,27,38,44));[heart(X2+q,1.0) for q in(.15,.75)];[put('mus',bell(m,2.2)*.13,X2+.1+j*.13,1,.6*(-1)**j,.9,.7) for j,m in enumerate((86,92,87,98,93,99,104))];put('sfx',rev(shatter(.9,111))*.4,X2+F(26)-.9,1)
x=X2+F(26);hit(x,1.5,.6,112);[put('sfx',shatter(1.3,113+j)*.42,x+j*.05,1,(-1)**j*.5,.6) for j in range(5)];put('mus',braam(1.5,26,1.4,20)*1.0,x,1,rv=.4);put('sfx',screech(1.3,900,21)*.50,x+.05,1,0,.6,.3);put('sfx',roar(1.2,70,22)*.35,x+.05,1,0,.4);wh(M1,.7,.5,.95)
# --- 8 連打 → 静けさ → 跳ぶ
Q1=t_('q1');Z1=t_('z1');last=t_('t1')
for i in range(12):
  q=M1+i*F(4);m=26+int(i*10/12);put('mus',braam(.42,m,1.4+.8*i/12,30+i)*.95,q,1,rv=.2);put('perc',taiko(1,60+4*i)*.72,q,1,0,.2);put('sfx',whoosh(.20,.75,600+150*i,9000)*.45,q-.13,1);put('sfx',shatter(.4,90+i)*.16,q,1,(-1)**i*.5,.3);put('sub',boom(.5,110,40,8)*.6,q,1)
wind(Q1,2,.16,1200,71);put('sub',boom(2,70,28,2)*.5,Q1,1,rv=.3)
for q in(.35,.95,1.5):heart(Q1+q,.8)
for q,m,d in((.45,69,.42),(.9,74,.18),(1.1,76,.75)):put('mus',flute(m,d)*.34,Q1+q,1,0,.9,.8)
put('sfx',rev(braam(.8,26,1,50))*.40,Z1-.78,1)
hit(Z1,1.2,.5,121);put('sfx',roar(1.0,80,122)*.5,Z1+.04,1,-.3,.4);put('sfx',roar(1.2,46,123)*.4,Z1+.08,1,.5,.4);put('sfx',screech(1,900,124)*.25,Z1+.1,1,-.6,.4)
E1=last-F(2);d=E1-Z1;put('sfx',riser(d,150,3200)*.68,Z1,1,rv=.2);put('mus',choir((50,57,62,65,69,74,77),d,.3,1.6)*np.linspace(.35,1,int(d*SR))[:,None]*.6,Z1,1,rv=.4);t=T(d);u=t/d;sh=sum(np.sin(2*np.pi*np.cumsum(70*2**(((k/6+u*.9)%1)*6))/SR)*np.exp(-((((k/6+u*.9)%1)-.5)/.22)**2) for k in range(6));put('mus',norm(sh)*u**1.2*.24,Z1,1,rv=.3)
x=Z1+F(12);hit(x,1.0,.3,125);put('sfx',whoosh(1.0,.2,200,5000)*.5,x-.1,1,rv=.3)
for i in range(18):put('perc',taiko(.35+.65*i/18,66+3*i,.4)*.55,Z1+d*(1-(1-i/18)**1.6),1,.2*(-1)**i,.2)
Z=last;L=D-Z;put('sub',boom(4.2,110,24.5,.75)*1.25,Z,1);put('sfx',crash(3.6,99)*1.0,Z,1,0,.6);put('mus',braam(3.2,26,1.35,70)*.95,Z,1,rv=.5);put('perc',taiko(1,50,1.6)*1.0,Z,1,0,.5);put('sfx',clang(3,300,12)*.30,Z,1,0,.7,.4)
put('mus',choir((50,57,62,66,69,74),L-.1,.06,1.6)*.62,Z,1,rv=.7);put('mus',brass((38,50,57,62,66),L-.4,3000)*.34,Z,1,rv=.5)
for q,m,l in((.75,69,.4),(1.125,74,.35),(1.5,76,.45),(2.0,78,.45),(2.5,81,2.2)):put('mus',lead(m,l,1.0)*.32,Z+q,1,0,.6,.4);put('mus',flute(m+12 if m<76 else m,l)*.16,Z+q,1,.2,.7,.5)
for f,v in((17,1),(26,.7),(48,.8),(66,.9)):put('perc',taiko(.9,60)*.5*v,Z+F(f),1,0,.4);put('sub',boom(1.6,70,33,3)*.5*v,Z+F(f),1,rv=.3)
put('sfx',roar(1.5,60,131)*.22,Z+F(66),1,.7,.6);put('sfx',screech(1.2,1000,132)*.10,Z+F(68),1,-.7,.6);put('sfx',bell(98,2)*.12,Z+4.2,1,.2,.9,.8)
P=sorted({(0,1.0),(EB,1.1),(K,.98),(E4,1.0),(Q,.92),(H_,.90),(R_,.95),(G1,.90),(C1,.94),(X2,1.05),(M1,1.0),(Q1,1.0),(Z1,1.0),(Z,1.35),(Z+1,1.15)})
master(P,[(E1,Z)])
