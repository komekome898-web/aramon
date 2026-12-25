// 探検モードPV(60秒)のためのカット。舞台は探検フィールドそのもの(map:'explore')
import { SHOTS, cam, V, cl, L, ss, F, n1 } from '/film/shots.js';
import * as X from '/film/fxlib.js';
import * as THREE from '/vendor/three.module.min.js';
const h=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
const G=(s,w,lv=9)=>({head:s,body:s,arms:s,weapon:w,weaponSet:s,lv:{head:lv,body:lv,arms:lv,weapon:lv}});
export const SUIT={quake:G('quake','quakegun'),hush:G('hush','hushbow'),magma:G('magma','magmagun'),verdant:G('verdant','verdantbow')};
const roar=(t0,d=1.8)=>(a,t)=>t>=t0&&t<t0+d?{state:'roar',t:t-t0,left:t0+d-t}:{};
// e1: 夜明け。丘のふちに立つ1体と、これから入る土地
SHOTS.e1={map:'explore',at:[3700,5800],n:72,clear:500,sh:900,async setup(S){
  const a=S.a=await S.mon('fire',{scale:120,yaw:Math.PI,env:.6});a.ev=[[F(50),'joy',1]];
  S.dir(0xffa050,3.5,-.6,.35,-1);S.fxo(X.motes,'#ffc070',{n:160,B:420,s:.6,vz:22,vx:30,life:9,fire:1},-2);
 },frame(S,t){const k=ss(0,F(72),t);cam(S,[L(120,-40,k),L(70,330,k),L(330,620,k)],[L(-30,0,k),L(190,170,k),L(-200,-900,k)],L(40,48,k),{hand:.6,sunK:1.2,sunCol:0xffb070,sunDir:[-.6,.30,-1],ap:2,fd:L(330,700,k)});S.marks={c:S.abs(-3000,1400,-5000)};}};
// e3: 地面を割って、ウネビが立ち上がる
const EB=F(10);
SHOTS.e3={map:'explore',at:[2700,4500],n:72,clear:900,sh:1400,async setup(S){
  const b=S.b=await S.mon('uneb',{boss:1,scale:370,yaw:.25,env:.8,pre:2.5});b.pose=(a,t)=>t<EB?{dive:1,state:'windup',move:'burrow',k:.9}:t<F(30)?{}:roar(F(30),1.8)(a,t);
  const a=S.a=await S.mon('fire',{scale:105,x:-150,z:640,yaw:Math.PI-.1,env:.6});a.ev=[[EB,'hurt',1]];
  S.debris(260,{t0:EB,r:260,v:700,up:1700,g:1500,size:46,color:0x6a5236,seed:5,life:6});S.debris(120,{t0:EB+.05,r:120,v:320,up:2300,g:1500,size:30,color:0x4e5a2c,seed:15,life:6});
  S.fxo(X.dust,'#a88a60',{x:0,y:0,R:900,s:120,n:260,L:1.8,up:170,den:.42,heat:.75,life:5},EB);S.fxo(X.motes,'#ffd8a0',{n:120,B:500,s:.8,vz:30,life:9},-2);
  S.dir(0xffa860,3.5,-.8,.5,-1);S.dir(0x80a8ff,1.2,1,.4,.2);
 },frame(S,t){const k=ss(0,F(72),t),u=ss(EB,F(34),t);cam(S,[L(-330,-250,k),L(120,80,k),L(1080,1180,k)],[L(-60,-20,u),L(140,470,u),0],L(40,46,u),{hand:1.3,hit:[[EB,3.6,.4],[F(30),1.6,.9]],ap:2,fd:1000,sunDir:[-.8,.5,-.6],roll:L(.03,-.05,k)});S.marks={c:S.abs(0,500,0)};}};
SHOTS.k1={map:'explore',at:[2700,4500],n:36,clear:900,sh:1200,async setup(S){
  const b=S.b=await S.mon('uneb',{boss:1,scale:430,yaw:.1,env:.7});b.pose=(a,t)=>Object.assign({rage:1},roar(F(2),1.6)(a,t));
  S.fxo(X.dust,'#a88a60',{x:0,y:-100,R:700,s:120,n:140,L:3,up:120,den:.4,life:8,trail:2},-2);S.fxo(X.motes,'#ffb060',{n:160,B:400,s:1,vz:60,life:9,fire:1},-2);
  S.dir(0xff9040,5,-.8,.4,-1);S.dir(0x70a0ff,2.2,1,.4,-.3);S.k=S.point(0xffd0a0,2.4,400,-250,700,900);
 },frame(S,t){const k=t/1.5;cam(S,[L(-260,-120,k),L(560,640,k),L(1120,960,k)],[L(0,10,k),L(700,720,k),300],36,{hand:1.4,hit:[[F(2),2,.9]],ap:4,fd:L(800,620,k),sunK:.9,sunDir:[-.8,.4,-.6],roll:-.06});S.marks={c:S.b.bone('head')};}};
// k2: 吹雪の中を、音もなく滑ってくる
SHOTS.k2={map:'explore',at:[14600,5200],n:48,clear:900,sh:1400,async setup(S){
  const b=S.b=await S.mon('yukizna',{boss:1,scale:420,yaw:0,env:.7,fly:1});b.drive=(a,t)=>{const k=ss(0,F(26),t);a.z=L(-1900,0,k);a.y=L(520,60,k)+30*Math.sin(t*3);a.x=L(300,0,k);a.roll=.25*(1-k);a.pitch=.35*(1-k);};
  b.pose=(a,t)=>t<F(20)?{state:'windup',move:'glide',k:.9}:t<F(26)?{state:'windup',move:'glide',k:.5}:Object.assign({rage:ss(F(26),F(30),t)},roar(F(26),2)(a,t));
  S.fxo((o,t,put,g,Fp)=>{const c=Fp.cam;for(let i=0;i<420;i++){const a=h(i*3.1),b=h(i*5.3),d=h(i*7.9),w=(x,p)=>((x%p)+p)%p,B=700;const x=w(a*1400+t*(900+500*d)-c.x,B*2)-B,y=w(b*1400+t*120-c.y,B*2)-B,z=w(d*1000-t*(160+200*a)-c.z,1000)-500;if(x*x+y*y+z*z<14000)continue;Fp.streak([c.x+x,c.y+y,c.z+z],[c.x+x-22,c.y+y,c.z+z+5],1.0+1.2*b,.6,.62);}},'#dfeeff',{life:9},-1);
  S.fxo(X.dust,'#e8f2ff',{x:0,y:0,R:800,s:170,n:200,L:3,trail:2,up:160,den:.4,life:8},-2);
  S.dir(0x90c8ff,4,-.7,.5,-1);S.dir(0xb090ff,2.5,.9,.4,-.6);S.k=S.point(0xe8f2ff,2,420,150,560,760);
 },frame(S,t){const k=ss(0,F(48),t);cam(S,[L(-160,90,k),L(170,330,k),L(1150,930,k)],[L(60,0,ss(0,F(26),t)),L(520,640,k),L(-300,0,k)],L(46,50,k),{hand:1,hit:[[F(26),1.6,.4]],ap:3,fd:L(1300,900,k),sunK:.7,fogN:500,fogF:4200,roll:L(.07,-.03,k)});S.marks={c:S.b.bone('head')};}};
// k3: 山だと思ったものが、動いた
SHOTS.k3={map:'explore',at:[12650,16200],n:48,clear:1000,sh:1500,async setup(S){
  const b=S.b=await S.mon('doromag',{boss:1,scale:470,yaw:.35,env:.6});b.pose=(a,t)=>t<F(12)?{state:'sleep'}:t<F(24)?{state:'windup',move:'erupt',k:(t-F(12))/F(12)*.9,pulse:.3,color:'#ff7a2a'}:Object.assign({rage:1,pulse:.25,color:'#ff7a2a'},roar(F(24),1.4)(a,t));
  b.post=(a,t)=>{const D=a.it.bossDoze,E=a.rig.extra||{};if(!D||t<F(12))return;let q=Math.min(1,(t-F(12))/.5);q=q*q*(3-2*q);if(q>=1)return;const o={};for(const n of new Set([...Object.keys(D),...Object.keys(E)])){const x=D[n]||[0,0,0],y=E[n]||[0,0,0];o[n]=[0,1,2].map(i=>x[i]+(y[i]-x[i])*q);}a.rig.extra=o;};
  S.fxo(X.erupt,'#ff5a10',{x:-20,y:-40,z:840,R:70,life:9,fire:1},F(22));S.fxo(X.boom,'#ff6a18',{x:-20,y:-40,z:800,R:230,n:260,life:4,fire:1,id:5,sp:1,burn:1.6,sparks:150},F(22));
  S.debris(120,{t0:F(22),x:0,z:0,r:90,v:900,up:1500,size:34,g:1200,color:0x3a2a22,seed:9,life:5});
  S.fxo(X.motes,'#ff7a1a',{n:300,B:560,s:1.1,vz:110,vx:50,life:9,fire:1},-2);S.fxo(X.dust,'#806050',{x:0,y:0,R:800,s:140,n:160,L:3,trail:2,up:120,den:.4,life:8,heat:.5},-2);
  S.dir(0xff5a20,5,-.7,.5,-1);S.dir(0x6080ff,1.8,1,.5,-.2);S.k=S.point(0xff7a30,1,420,-20,900,300);S.k2=S.point(0xffb080,1.6,420,-300,360,1000);
 },frame(S,t){S.k.intensity=t>F(22)?16*420*420*(.8+.3*n1(t*18,3)):420*420*1.5;const k=ss(0,F(48),t);cam(S,[L(-420,-160,k),L(70,190,k),L(1200,1330,k)],[L(-40,0,k),L(250,520,k),0],L(38,46,k),{hand:1,hit:[[F(12),1,.4],[F(22),3.4,.45]],ap:2,fd:1150,sunK:.7,sunCol:0xff9a60,fogC:0x4a2212,roll:L(.04,-.05,k)});S.marks={c:S.abs(0,850,0)};}};
// k4: 闇の密林。二つの刃が開く
SHOTS.k4={map:'explore',at:[3100,15300],n:48,clear:700,sh:1100,async setup(S){
  const T=F(24);const b=S.b=await S.mon('shidara',{boss:1,scale:400,yaw:-.1,env:.6});b.pose=(a,t)=>t<T?{state:'windup',move:'reap',k:cl(.2+t/T*.6)*.74,pulse:.12,color:'#8be05a'}:t<T+.05?{}:{rage:1};b.ev=[[T,'sp',1.2]];
  for(const [s,d] of [[-1,0],[1,F(4)]])S.fxo(X.arc,'#a0ff50',{x:s*60,y:180,z:560,R:520,a0:s>0?-.6:3.7,sign:s,span:3.0,sw:.10,X:[1,0,0],Y:[0,.75,.66],Z:[0,-.66,.75],life:.6},T+d);
  S.fxo(X.motes,'#b0ff70',{n:240,B:460,s:.9,vz:24,vx:20,life:9},-2);S.fxo(X.dust,'#90b890',{x:0,y:-200,R:900,s:200,n:140,L:4,trail:3,up:60,den:.35,life:9},-3);
  S.dir(0x70ff80,3.6,.8,.5,-1);S.dir(0x60a0ff,2.2,-1,.4,-.5);S.k=S.point(0xe8ffd0,.6,400,200,620,760);
 },frame(S,t){const k=ss(0,F(48),t),T=F(24);S.k.intensity=400*400*(.5+1.8*ss(F(6),T,t)+5*(t>T?Math.exp(-(t-T)*6):0));cam(S,[L(210,-150,k),L(300,420,k),L(1050,900,k)],[L(0,10,k),L(560,620,k),60],L(36,42,k),{hand:1.1,hit:[[T,2.6,.3],[T+F(4),2.2,.3]],ap:4,fd:L(850,720,k),sunK:.35,sunCol:0xa8ffc0,fogC:0x16281e,fogN:400,fogF:3600,roll:L(-.05,.05,k)});S.marks={c:S.b.bone('head')};}};

// e4: 四つの王座。小さな1体の前に、四頭がそろう
SHOTS.e4={map:'wild_real',weather:'sunset',at:[5200,6400],n:48,clear:2600,sh:1700,sa:200,async setup(S){
  const Q=[['yukizna',-1000,-420,400,.45,120],['uneb',-330,-760,470,.12,0],['shidara',420,-700,440,-.12,0],['doromag',1080,-330,400,-.5,0]];S.B=[];
  for(const [i,[k,x,z,sc,yaw,y]] of Q.entries()){const b=await S.mon(k,{boss:1,scale:sc,x,z,y,yaw,env:.6,seed:i+1});b.pose=(a,t)=>Object.assign({rage:1},t>F(14+i*4)?roar(F(14+i*4),1.6)(a,t):{});S.B.push(b);}
  const a=await S.mon('fire',{scale:112,x:10,z:640,yaw:Math.PI,env:.7,gear:SUIT.magma});a.ev=[[F(8),'angry',1.5]];
  for(const [f,x,z,R] of [[-8,-1500,-2000,420],[-4,1500,-2100,460],[14,0,-2300,520],[22,-900,-2100,380],[26,900,-2000,380]])S.fxo(X.boom,'#ff7a18',{x,y:z,R,n:240,life:6,fire:1,id:f*3.1+9,sp:.8,burn:1.7,sparks:60},F(f));
  S.fxo(X.motes,'#ff9a3a',{n:320,B:620,s:1.2,vz:90,vx:60,life:9,fire:1},-3);S.fxo(X.dust,'#c8a080',{x:0,y:-300,R:1300,s:170,n:170,L:4,up:50,den:.22,life:8,heat:.6,trail:2},-2.0);
  S.dir(0xff8038,6,.3,.4,-1);S.dir(0x6a90ff,2,-1,.5,-.2);S.k=S.point(0xffc890,1.6,700,-100,500,900);
 },frame(S,t){const k=ss(0,F(48),t);cam(S,[L(170,-60,k),L(60,90,k),L(960,1180,k)],[L(20,0,k),L(330,430,k),-200],L(48,54,k),{hand:1,hit:[[F(14),2,.6],[F(22),1.6,.8]],sunK:.75,sunDir:[.3,.32,-1],fogN:1500,fogF:7000,ap:2,fd:L(900,1300,k),roll:L(-.05,.03,k)});S.marks={c:S.abs(0,1200,-4000)};}};
// g1〜g4: 倒した王を、まとう。後ろにその王
const GS=[['g1','fire','quake','uneb','#d8a860',240,150,0xffb060,0x7090ff],['g2','centaur','hush','yukizna','#bfe4ff',225,140,0x90d0ff,0xc0a0ff],['g3','dullahan','magma','doromag','#ff7a2a',280,140,0xff5a20,0xffb060],['g4','ogre','verdant','shidara','#8be05a',240,140,0x80ff70,0x60a0ff]];
for(const [id,mk,su,bk,col,bs,ms,c1,c2] of GS)SHOTS[id]={map:'wild_real',weather:'night',at:[8800,12600],n:24,clear:1700,sh:900,async setup(S){
  const b=await S.mon(bk,{boss:1,scale:bs,x:id==='g3'?-120:0,z:-330,y:bk==='yukizna'?70:0,yaw:id==='g3'?.3:0,env:.12,dim:.5});b.pose=(a,t)=>Object.assign({rage:.9},roar(F(4),1.6)(a,t));
  const a=S.a=await S.mon(mk,{scale:ms,yaw:-.2,env:1.0,gear:SUIT[su]});a.ev=[[F(3),'angry',1.3]];
  S.fxo((o,t,put,g,Fp)=>{const e=Math.exp(-t*4);for(let k=0;k<2;k++)Fp.shell({kind:'tube',o:[o.x,o.y,g+6],r0:120+500*(1-e)+k*60,r1:130+520*(1-e)+k*60,len:26,tile:[9,.4],flow:[.2,.6],base:.6,rim:.3,heat:.9,cut:[.2,.3],ends:[.1,.7],a:e});for(let j=0;j<60;j++){const a=h(j*3.7)*6.283,r=60+240*h(j*5.1),z=g+((h(j*9.3)+t*(.6+h(j)))%1)*620;Fp.ray([o.x+Math.cos(a)*r,o.y+Math.sin(a)*r,z],[o.x+Math.cos(a)*r,o.y+Math.sin(a)*r,z+12],1.0,.7,1.0);}},col,{life:9},-.02);
  S.fxo(X.motes,col,{n:160,B:360,s:.9,vz:90,life:9},-2);
  S.dir(c1,7,-.8,.5,-1);S.dir(c2,5,.9,.5,-.7);S.dir(0xffeedd,1.6,.35,.5,1);S.k=S.point(0xfff0e0,1.5,260,-160,280,330);
 },frame(S,t){const k=ss(0,F(24),t),s=(id==='g2'||id==='g4')?-1:1;cam(S,[s*L(-270,-110,k),L(50,110,k),L(450,540,k)],[0,L(215,225,k),0],L(46,50,k),{hand:1,hit:[[0,1.6,.2]],sunK:.05,fogN:700,fogF:3600,fogC:0x080810,ap:5,fd:L(480,520,k),roll:s*L(-.08,.03,k)});S.marks={c:S.abs(0,200,0)};}};
// c1: 転がってくる火の山から、3人で駆ける
SHOTS.c1={map:'mandy_real',weather:'sunset',at:[8300,9000],n:48,clear:2800,sh:1100,async setup(S){
  const V0=880;S.H=[];for(const [k,x,z,sc,su,sd] of [['fire',10,0,150,'quake',2],['centaur',-250,-110,140,'hush',4],['dullahan',240,-70,130,'verdant',6]]){const a=await S.mon(k,{scale:sc,x,z,env:.7,gear:SUIT[su],seed:sd});a.speed=6.2;a.drive=(q,t)=>{q.z=z+V0*t;};S.H.push(a);S.fxo(X.dust,'#d8b890',{x,y:z,R:60,s:42,n:80,L:.7,trail:3,py:b=>V0*(b-1),den:.5,life:6,id:x*.1},-1);}
  const b=S.b=await S.mon('doromag',{boss:1,scale:330,env:.6,pre:2});b.pose=()=>({charging:1,move:'roll',rage:1,pulse:.3,color:'#ff7a2a'});b.drive=(q,t)=>{q.z=-900+L(960,1080,ss(0,2,t))*t;q.x=60*Math.sin(t*2);};
  S.fxo((o,t,put,g)=>{for(let i=0;i<150;i++){const a=h(i*3.1),c=h(i*7.3),u=((a+t*1.6)%1);put(o.x+S.b.x+(h(i*5.7)-.5)*520,o.y+S.b.z-60-700*u,g+30+260*u*c,50+130*u,i*.5,1.3*(1-u)*c+.35,.75*(1-u),.2+.6*u);}},'#ff7a20',{life:9,fire:1},-1);
  for(const [f,x,z] of [[6,-820,300],[14,860,700],[24,-900,1100],[34,900,1400]]){S.fxo(X.boom,'#ff7a18',{x,y:z,R:300,n:260,life:3,fire:1,id:f*3.7,sparks:80},F(f));S.debris(60,{t0:F(f),x,z,r:90,v:900,up:1000,size:26,color:0x4a3626,seed:f});const l=S.point(0xff8a30,0,300,x,160,z);l.t0=F(f);}
  S.bl=S.point(0xff6a20,8,420,0,300,-500);S.dir(0xff9a50,6.5,.35,.45,-1);S.dir(0x5a86ff,1.8,-1,.4,-.2);S.fxo(X.motes,'#ffa040',{n:200,B:460,s:1,vz:60,life:9,fire:1},-2);
 },frame(S,t){for(const l of S.lights)if(l.t0!=null)l.intensity=t<l.t0?0:14*90000*Math.exp(-(t-l.t0)*5);const z=880*t,k=t/2;S.bl.position.copy(S.abs(S.b.x,330,S.b.z+260));cam(S,[L(-190,210,k),L(150,110,k),z+L(740,620,k)],[L(20,-10,k),L(230,290,k),z-60],L(46,50,k),{hand:2.4,hit:[[F(6),1,.18],[F(14),1,.18],[F(24),1.2,.2],[F(34),1.4,.2]],sunK:.8,sunDir:[.35,.30,-1],fogN:1400,fogF:5600,roll:L(.07,-.06,k),ap:2.5,fd:L(700,560,k)});}};
// x1: 晶殻個体。闇の中で、結晶だけが光っている
for(const [id,key] of [['x1','uneb'],['x2','shidara']])SHOTS[id]={map:'papas_real',weather:'aurora',at:[6500,11800],n:60,clear:1300,sh:1300,async setup(S){
  const b=S.b=await S.mon(key,{boss:1,scale:key==='uneb'?400:380,yaw:.12,env:.5});b.pose=(a,t)=>Object.assign({variant:'crystal',rage:0},t<F(22)?{state:'sleep'}:roar(F(24),2)(a,t));
  S.fxo(X.motes,'#c0a0ff',{n:260,B:460,s:1,vz:40,life:9},-2);S.fxo(X.motes,'#a0f0ff',{n:160,B:460,s:.8,vz:30,life:9,id:9},-2);
  S.fxo((o,t,put,g,Fp)=>{const u=t/.9;if(u>1)return;const c=[S.ox,S.oz,S.oy+500];for(let k=0;k<2;k++)Fp.shell({kind:'ball',o:c,r:(160+1500*Math.pow(u,.5))*(1-k*.2),tile:[5,3],flow:[.5,1],base:.03,rim:.8,rimPow:2.6,heat:.9,cut:[.2+.6*u,.25],near:30,a:1-u});for(let i=0;i<180;i++){const a=h(i)*6.283,e=h(i*3)*2-1,v=1300*(.3+h(i*5))*(1-Math.exp(-t*3)),d=[Math.cos(a)*Math.sqrt(1-e*e),Math.sin(a)*Math.sqrt(1-e*e),e];Fp.shard(c.map((x,k)=>x+d[k]*v),d,7*(1-u*.5),46*(1-u*.4),i,1,.6,1);}},'#c090ff',{life:1},F(26));
  S.r1=S.dir(0x8060ff,0,-.8,.5,-1);S.r2=S.dir(0x40c0ff,0,.9,.5,-.7);S.k=S.point(0xe0d8ff,0,420,-240,560,900);
 },frame(S,t){const w=ss(F(18),F(30),t);S.r1.intensity=1.2+6*w;S.r2.intensity=.8+4*w;S.k.intensity=420*420*(.15+2*w);const k=ss(0,F(60),t),q=ss(F(20),F(34),t);cam(S,[L(330,-160,k),L(120,170,k),L(760,1230,q)],[L(-20,0,k),L(430,520,q),0],L(36,44,q),{hand:1,hit:[[F(26),3.2,.8]],sunK:L(.05,.35,w),fogN:700,fogF:5000,ap:3,fd:L(700,1150,q),roll:L(.06,-.04,k)});S.marks={c:S.abs(0,560,0)};}};
// q1: 静けさ。装備の奥の目
SHOTS.q1={map:'wild_real',weather:'sunset',at:[5200,6400],n:48,clear:2400,sh:400,warp:t=>t*.5,async setup(S){
  const a=S.a=await S.mon('fire',{scale:150,yaw:.95,env:.9,gear:SUIT.magma});S.dir(0xff7a28,6,-.6,.4,-1);S.dir(0x6a90ff,2,.9,.3,-.3);S.k=S.point(0xffd0a0,1.2,220,120,330,260);S.fxo(X.motes,'#ff9a3a',{n:200,B:260,s:.6,vz:40,vx:40,life:9,fire:1},-2);
 },frame(S,t){const b=S.a.bone('head'),x=b.x-S.ox,y=b.y-S.oy,z=b.z-S.oz,k=t/2;cam(S,[x+L(120,96,k),y+L(4,10,k),z+L(210,184,k)],[x+L(8,12,k),y+6,z+14],L(28,26,k),{hand:.5,sunK:.5,sunDir:[-.6,.3,-1],ap:4,fd:L(205,172,k),fogN:900,fogF:5000});S.marks={g:S.abs(x+30,y+20,z+60)};}};
// z1: 四頭へ、跳ぶ
SHOTS.z1={map:'wild_real',weather:'sunset',at:[5200,6400],n:36,clear:2600,sh:1500,warp:t=>t<F(12)?t:F(12)+(t-F(12))*.35,async setup(S){
  const Q=[['yukizna',-900,-420,400,.6,160],['uneb',-280,-620,470,.15,0],['shidara',420,-560,440,-.2,0],['doromag',1050,-300,400,-.6,0]];for(const [i,[k,x,z,sc,yaw,y]] of Q.entries()){const b=await S.mon(k,{boss:1,scale:sc,x,z,y,yaw,env:.6,seed:i+1});b.pose=(a,t)=>Object.assign({rage:1},roar(F(i),2)(a,t));}
  S.H=[];for(const [i,[k,x,su,sc]] of [['fire',0,'magma',150],['centaur',-300,'hush',135],['dullahan',300,'verdant',130]].entries()){const a=await S.mon(k,{scale:sc,x,yaw:Math.PI,env:.8,gear:SUIT[su],fly:0,seed:i+3});a.speed=6;a.ev=[[F(6),i?'dash':'sp',1.4]];a.drive=(q,t)=>{q.z=L(900,120,cl(t/.9))+i*40;q.y=(i?120:330)*Math.sin(cl((t-F(4))/.9)*Math.PI*.72);q.pitch=-.15;};S.H.push(a);}
  for(const [f,x,z,R] of [[0,-1500,-1700,420],[4,1500,-1800,460],[9,0,-1900,560]])S.fxo(X.boom,'#ff7a18',{x,y:z,R,n:260,life:6,fire:1,id:f*3.1+4,sp:.9,burn:1.7,sparks:90},F(f));
  S.debris(110,{t0:0,x:0,z:300,r:500,v:500,up:900,size:20,g:500,color:0x6a5236,seed:8,life:6});S.fxo(X.motes,'#ff9a3a',{n:320,B:560,s:1.3,vz:130,vx:60,life:9,fire:1},-3);S.fxo(X.dust,'#c8a080',{x:0,y:300,R:800,s:120,n:160,L:2,trail:1,up:80,den:.4,life:6},-.6);
  S.dir(0xff8038,7,.3,.4,-1);S.dir(0x6a90ff,2.4,-1,.5,-.2);S.k=S.point(0xffc890,2,600,0,500,700);
 },frame(S,t){const k=ss(0,F(36),t);cam(S,[L(-240,140,k),L(60,260,k),L(1360,760,k)],[L(0,20,k),L(260,430,k),L(0,-260,k)],L(48,42,k),{hand:1.8,hit:[[F(4),1.4,.2],[F(12),2.4,.3]],sunK:.8,sunDir:[.3,.32,-1],fogN:1500,fogF:7000,ap:2,fd:L(700,640,k),roll:L(.10,-.06,k)});S.marks={c:S.abs(0,430,-200)};}};

// t1: 題名
SHOTS.t1={map:'wild_real',weather:'night',at:[8800,12600],n:144,clear:1700,sh:1000,async setup(S){
  await S.logo();S.LG.scale.setScalar(1.42);S.LG.position.copy(S.abs(0,390,0));
  S.sp=S.point(0xffd8a0,0,300,0,390,260);S.k1=S.point(0xfff0e0,0,320,-900,480,330);S.fire=[S.point(0xff5a18,7,420,-620,60,-160),S.point(0xff5a18,7,420,620,60,-160)];S.dir(0xff7a30,5,.3,.35,-1);S.dir(0x4a80ff,2.4,-1,.6,.1);
  for(const [x,z,R,i] of [[-760,-900,330,3],[720,-980,360,8],[0,-1300,380,18]])S.fxo(X.boom,'#ff7a18',{x,y:z,R,n:300,life:9,fire:1,id:i,sp:.45,end:9,burn:2.3,sparks:60},-.6);
  S.fxo(X.sparks,'#ffb040',{x:0,y:40,z:390,n:520,v:1700,s:1.5,life:2,fire:1,L:1.1,id:3,tail:.03},0);for(const [x,f] of [[-420,2],[430,3]])S.fxo(X.sparks,'#ffb040',{x,y:30,z:390,n:160,v:1000,s:1.2,life:2,fire:1,L:.8,id:13+f},F(f));
  S.fxo(X.motes,'#ff8a2a',{n:320,B:620,s:1.3,vz:120,vx:40,life:9,fire:1},-3);S.fxo(X.motes,'#a0ff90',{n:90,B:620,s:1.0,vz:90,vx:-40,life:9,id:44},-3);S.fxo(X.dust,'#b89880',{x:0,y:-260,R:900,s:120,n:200,L:2.8,up:40,den:.30,life:4,heat:.6},-.1);
  for(const [k,x,z,yaw,sc] of [['shidara',-1050,-560,.5,350],['uneb',1040,-560,-.5,350]]){const b=await S.mon(k,{boss:1,scale:sc,x,z,yaw,env:.3});b.pose=(a,t)=>Object.assign({rage:1},t<F(8)?{state:'roar',t:t+1,left:F(8)-t}:t>F(66)&&t<F(110)?{state:'roar',t:t-F(66),left:F(110)-t}:{});}
 },frame(S,t){const e=Math.exp(-Math.max(0,t)*4.5);S.sp.intensity=(1.0+26*e)*90000;const sw=ss(F(10),F(34),t);S.k1.position.copy(S.abs(L(-900,900,sw),490,300));S.k1.intensity=Math.sin(sw*Math.PI)*26*90000;for(const [i,l] of S.fire.entries())l.intensity=(8+3*n1(t*11,i+3))*420*420;
  const k=1-Math.exp(-Math.max(0,t)*2.2);S.LL.forEach((l,i)=>{const q=1-Math.exp(-Math.max(0,t)*(7+i%3));l.m.position.z=L(260+i*18,0,q);l.m.rotation.x=L(.5*((i%2)*2-1),0,q);});
  cam(S,[L(-60,60,t/2.5),L(150,205,k),L(1000,1400,k)-t*30],[0,L(390,290,k),0],38,{hand:.5,hit:[[0,3.2,.28]],sunK:.5,fogN:900,fogF:5600,sunDir:[.3,.4,-1],ap:3,fd:L(960,1350,k)-t*30});S.marks={c:S.abs(0,390,0),sw:S.abs(L(-560,560,sw),450,40)};}};
SHOTS.e1b={...SHOTS.e1,n:84,rate:6/7};   // e1 をゆっくり(コマの重複を出さないため、時間を6/7倍で描く)
