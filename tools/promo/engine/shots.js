import * as X from '/film/fxlib.js';
import * as THREE from '/vendor/three.module.min.js';
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,L=(a,b,t)=>a+(b-a)*t,ss=(a,b,t)=>{t=cl((t-a)/(b-a));return t*t*(3-2*t);};
export const F=f=>f/24;
export const n1=(t,s)=>{const i=Math.floor(t),f=t-i,u=f*f*(3-2*f),h=n=>{const q=Math.sin(n*127.1+311.7)*43758.5453;return q-Math.floor(q);};return L(h(i+s*57.3),h(i+1+s*57.3),u)*2-1;};
// 手持ちのゆれ + 衝撃のゆれ
export function cam(S,p,q,fov,o={}){const C=S.cam,t=S.t;let k=(o.hand??1)*.6,i=0;for(const [a,s,d] of (o.hit||[])){if(t>=a)i+=s*Math.exp(-(t-a)/(d||.16));}
  const D=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])*Math.tan(fov*.00873);const e=(s,f)=>n1(t*f,s);
  const jx=(e(1,1.6)*.012*k+e(2,17)*.030*i)*D,jy=(e(3,1.9)*.012*k+e(4,19)*.036*i)*D;
  C.pos.copy(S.abs(p[0]+jx*.4,p[1]+jy*.4,p[2]));C.tgt.copy(S.abs(q[0]+jx,q[1]+jy,q[2]));C.fov=fov+(o.punch||0);C.roll=(o.roll||0)+e(5,1.3)*.006*k+e(6,15)*.012*i;C.ap=o.ap||0;C.fd=o.fd||0;
  const gy=S.gy(C.pos.x-S.ox,C.pos.z-S.oz)+12;if(C.pos.y<gy)C.pos.y=gy;for(const n of ['fogN','fogF','fogC','sunK','sunCol','sunDir','sunTgt','near','shut'])C[n]=o[n];}
const P=(S,b)=>[b.x-S.ox,b.y-S.oy,b.z-S.oz];
export const SHOTS={
/* 1. 闇の中の竜。のどの奥に火がともる */
s01:{map:'kaurea_real',at:[13600,10800],n:36,clear:700,async setup(S){
   const d=S.d=await S.actor('fire',{scale:150,yaw:.35,env:.35,em:.03,detail:'scale'});d.drive=(a,t)=>{const k=ss(F(8),F(26),t),r=ss(F(26),F(33),t);a.rig.extra={jaw:[34*k+16*r,0,0],neck:[-4*k+6*r,0,0],head:[-2*k-8*r+(r>.2?Math.sin(t*70)*1.2:0),0,Math.sin(t*2)*2],chest:[6*r,0,0]};};
   S.rim=S.dir(0xff5a1c,6,-.9,.45,-1);S.rim2=S.dir(0x3a6cff,2.6,1,.4,-.5);S.throat=S.point(0xff7a20,0,40,0,0,0);S.key=S.point(0xff8a30,.0,120,60,170,190);
   S.em=S.fxo(X.motes,'#ff7a1a',{n:170,B:260,s:.55,vz:60,life:9,fire:1});
   S.fire=S.fxo((o,t,put,g,Fp)=>{const k=ss(0,.45,t);if(k<=0)return;for(let i=0;i<90;i++){const a=(i*.618)%1,u=(t*2.6+a)%1,b=(i*.381)%1;put(o.hx+o.dx*u*46*k+(b-.5)*14*u,o.hy+o.dy*u*46*k+((i*.271%1)-.5)*14*u,o.hz+o.dz*u*46*k+20*u*u,(3+9*u)*k,i*.7,(1.8-1.2*u),k*(1-u*u)*.8,.2+.6*u);}},'#ff6a10',{life:3,fire:1},F(12));
  },frame(S,t){const d=S.d,j=d.bone('jaw'),h=d.bone('head'),f=V(0,0,1).applyQuaternion(d.rig.bones.head.getWorldQuaternion(new THREE.Quaternion()));
   const g=ss(F(6),F(30),t),fl=1+.18*n1(t*22,3);const m=j.clone().addScaledVector(f,46);S.throat.position.copy(m);S.throat.intensity=S.throat.distanceE=g*fl*52000;S.key.position.copy(m).addScaledVector(f,70);S.key.intensity=g*fl*34000;
   Object.assign(S.fire.o,{hx:m.x,hy:m.z,hz:m.y,dx:f.x,dy:f.z,dz:f.y});
   const hp=P(S,h);const k=ss(0,1.5,t);cam(S,[hp[0]+L(150,96,k),hp[1]+L(-26,-14,k),hp[2]+L(205,178,k)],[hp[0]+L(6,12,k),hp[1]+L(-4,-8,k),hp[2]+20],L(27,24,k),{ap:2.6,fd:L(205,165,k),sunK:.05,hit:[[F(26),.8,.5]],fogN:200,fogF:2200,fogC:0x1a0a04,roll:-.03});}},
/* 2. 火の山へ。ヒノトリと一緒に溶岩の上を飛ぶ */
s02:{map:'kaurea_real',at:[12869,7470],n:48,sh:1100,async setup(S){
   for(let i=volcanoObstacles.length-1;i>=0;i--)if(Math.hypot(volcanoObstacles[i].x-S.ox+2009,volcanoObstacles[i].y-S.oz-132)>1200)volcanoObstacles.splice(i,1);
   const b=S.b=await S.actor('phoenix',{scale:120,fly:1,speed:5,em:.10,env:.8});b.drive=(a,t)=>{a.x=L(520,-760,t/2);a.z=L(250,60,t/2)+Math.sin(t*2)*30;a.y=L(110,640,t/2);a.yaw=-Math.PI/2+.12;a.roll=.25*Math.sin(t*2.2+.6);a.pitch=-.18;};
   S.fxo(X.erupt,'#ff5a10',{x:-2009,y:132,z:1560,R:330,life:9,fire:1},-3);S.fxo(X.slope,'#ff5a10',{x:-2009,y:132,z:0,Rr:1450,Hh:1560,top:.13,a0:.05,life:9,fire:1},-1);
   S.fxo(X.motes,'#ff7a1a',{n:240,B:620,s:.8,vz:120,vx:60,life:9,fire:1});
   S.fxo((o,t,put,g,Fp)=>{for(let i=0;i<26;i++){const u=i/26,w=t-u*.32-.07;const x=L(520,-760,w/2)+S.ox,y=L(250,60,w/2)+Math.sin(w*2)*30+S.oz,z=L(110,640,w/2)+110+S.oy;for(const s of [-1,1])put(x+60*u,y+s*(95-20*u)+Math.sin(i*7)*8,z+Math.sin(i*3)*12,9+13*u,i*.5+s,1.1-.8*u,.45*(1-u),.2+.6*u);}},'#ff7010',{life:9,fire:1},-1);
   S.pl=S.point(0xff6a20,14,200,-100,90,0);S.vl=S.point(0xff4a10,16,900,-1500,2150,250);S.dir(0xff8a4a,1.6,-1,.4,.1);
  },frame(S,t){const k=ss(-.2,2.3,t);cam(S,[L(760,-60,k),L(70,470,k*k),L(330,440,k)],[L(-900,-2000,k),L(520,1230,k),L(170,140,k)],L(47,45,k),{sunK:1.1,fogC:0x3a1708,fogN:900,fogF:5600,roll:L(-.10,.07,k),hand:1.4,hit:[[0,.9,.3]],sunDir:[.35,.5,.9]});S.pl.position.copy(S.b.g.position);S.pl.intensity=5*200*200;S.marks={v:S.abs(-2009,1750,132)};}},
/* 3. 突撃 */
s03:{map:'wild_real',weather:'sunset',at:[7600,9800],n:30,clear:2600,sh:900,async setup(S){
   const mk=async(k,o)=>{const a=await S.actor(k,o);a.speed=6.2;const z=a.z;a.drive=(q,t)=>{q.z=z+900*t;};return a;};
   S.a=[await mk('fire',{scale:165,x:20,z:0,detail:'scale',env:.5,seed:2}),await mk('spark',{scale:120,x:-250,z:110,env:.5,seed:4}),await mk('dullahan',{scale:125,x:235,z:70,seed:6,metal:.55,rough:.35}),await mk('rock',{scale:165,x:-430,z:-190,seed:3}),await mk('narga',{scale:140,x:470,z:-170,seed:8}),await mk('zan',{scale:120,x:150,z:-240,seed:9}),await mk('mocchi',{scale:78,x:-105,z:215,seed:5})];
   S.dir(0xff9a50,6.5,.35,.45,-1);S.dir(0x5a86ff,1.6,-1,.4,-.2);
   for(const [f,x,z,R] of [[1,-420,-300,330],[8,520,0,360],[15,-560,430,340],[21,330,520,420]]){S.fxo(X.boom,'#ff7a18',{x,y:z,R,n:300,life:2.4,fire:1,id:f*3.7},F(f));S.debris(60,{t0:F(f),x,z,r:R*.3,v:900,up:900,size:26,color:0x7a6248,seed:f});const l=S.point(0xff8a30,0,300,x,160,z);l.t0=F(f);}
   for(const a of S.a)S.fxo(X.dust,'#d8b890',{x:a.x,y:a.z,R:60,s:46,n:90,L:.8,trail:2.6,py:b=>900*(b-1)+0,den:.5,life:6,id:a.x*.1},-1);
  },frame(S,t){for(const l of S.lights)l.intensity=t<l.t0?0:14*90000*Math.exp(-(t-l.t0)*5);const z=900*t;const k=t/1.25;cam(S,[L(-90,120,k),L(46,60,k),z+L(760,640,k)],[L(10,0,k),L(170,205,k),z],L(36,34,k),{hand:2.6,hit:[[0,.7,.2],[F(8),1,.18],[F(15),1,.18],[F(21),1.4,.2]],sunK:.8,sunDir:[.35,.30,-1],fogN:1200,fogF:5200,roll:L(.05,-.04,k),ap:2.5,fd:L(640,480,k)});}},
/* 4. ザン一閃 */
s04:{map:'palepale_real',weather:'mist',at:[12600,12200],n:24,clear:1500,sh:520,warp:t=>{const c=F(9),d=F(17);return t<c?t:t<d?c+(t-c)*.13:c+(d-c)*.13+(t-d)*1.1;},async setup(S){const T=S.T=F(9);
   const z=S.z=await S.actor('zan',{scale:120,yaw:Math.PI/2,env:.8,rough:.4,metal:.3});z.drive=(a,t)=>{const k=t<T?L(-1150,-105,Math.pow(cl(t/T),.8)):-105+(t-T)*1500;a.x=k;a.speed=t<T-.1?6:2;a.yaw=Math.PI/2-(t>T?.5*cl((t-T)*8):0);const h=cl((t-T+.12)*9);const w=ss(-.07,.05,t-T),b=cl(t/.15);a.rig.extra={spine:[10*b,L(26,-34,w),0],chest:[4,L(24,-34,w),0],neck:[-6,L(-14,22,w),0],head:[-10,L(-26,34,w),0],armR:[L(-55,-86,w),0,L(-78,34,w)],foreR:[L(-30,8,w),0,0],armL:[L(20,46,w),0,L(24,44,w)],foreL:[-20,0,0]};};
   const d=S.k=await S.actor('dullahan',{scale:140,x:75,z:0,yaw:-Math.PI/2+.45,metal:.6,rough:.32});d.ev=[[T,'hurt']];d.drive=(a,t)=>{a.x=75+(t>T?160*(1-Math.exp(-(t-T)*7)):0);a.roll=t>T?-.18*cl((t-T)*9):0;};
   S.fxo(X.arc,'#7fd8ff',{x:-40,y:0,z:165,R:235,a0:2.4,sign:-1,span:3.4,sw:.03,X:[1,0,0],Y:[0,.55,.84],Z:[0,-.84,.55],life:.34},T-.018);S.fxo(X.arc,'#dff6ff',{x:-40,y:10,z:165,R:205,a0:.4,sign:1,span:3.0,sw:.03,X:[1,0,0],Y:[0,.75,-.66],Z:[0,.66,.75],life:.30},T+.035);
   S.fxo(X.sparks,'#ffb040',{x:28,y:35,z:185,n:330,v:1500,dir:.4,spread:4.5,s:1.5,life:1.2,fire:1,L:.5,tail:.012},T);
   S.fxo(X.dust,'#b8c8a8',{x:-1000,y:0,R:40,s:38,n:150,L:.5,trail:.4,px:b=>b*2700,den:.45,life:2},0);
   S.fl=S.point(0x9fe0ff,0,200,20,210,120);S.dir(0xd8f0ff,2.6,-.5,.7,-1);S.dir(0xffd8a0,1.2,.8,.5,.6);
  },frame(S,t,w){const T=S.T;S.fl.intensity=w<T?0:8*40000*Math.exp(-(w-T)*14);const k=cl(t/1);const a=L(-.55,.42,ss(F(5),F(24),t));const zx=L(-1150,-105,Math.pow(cl(t/T),.8)),f=L(zx+150,-20,ss(F(2.5),F(8.5),t));const R=L(470,430,k);
   cam(S,[f+Math.sin(a)*R*.7,L(105,120,k),Math.cos(a)*R],[f+L(30,10,k),L(170,172,k),0],30,{hand:1.5,ap:3,fd:R*.97,hit:[[F(9),2.2,.12]],roll:L(-.12,.10,ss(F(6),F(24),t)),sunK:1.1,fogN:350,fogF:2600,sunDir:[-.4,.5,-1]});S.marks={c:S.abs(25,185,35)};}},
/* 5. 金継ぎの巨神、大地を割る */
s05:{map:'mandy_real',weather:'sunset',at:[8300,9000],n:30,clear:1500,sh:800,warp:t=>{const a=F(9),b=F(12);return t<a?t*.30:t<b?a*.30+(t-a)*1.65:a*.30+(b-a)*1.65+(t-b)*.62;},async setup(S){const T=S.T=F(9)*.30+F(3)*1.65;
   const g=S.g=await S.actor('kintsugi_ssr',{scale:235,yaw:.12,metal:.35,rough:.42,em:.5,env:1.0,detail:'rock'});g.ev=[[T-.297,'sp',1.1]];
   S.fxo(X.boom,'#ffb040',{x:10,y:250,R:190,n:130,life:1.1,end:1.0,fire:1,burn:.45,up:.6,id:3.3},T);S.fxo(X.dust,'#b88a58',{x:0,y:250,R:600,s:80,n:230,L:1.3,up:60,den:.17,life:3,heat:.7},T);
   for(const [i,n] of [[0,120],[1,26]])S.debris(n,{t0:T,x:0,z:240,r:120,v:i?1150:900,up:i?800:1150,size:i?40:26,g:1500,color:0xa07c50,seed:5+i*9});
   S.fxo((o,t,put,g,Fp)=>{if(t<0)return;const k=1-Math.exp(-t*9);for(let b=0;b<11;b++){let a=b/11*6.283+.2,x=o.x,y=o.y,len=780*k*(.6+.5*((b*.618)%1));let p=[x,y,ghAt(x,y)+4];for(let i=1;i<=18;i++){const d=len/18;a+=(Math.sin(b*7.1+i*2.3)*.42);x+=Math.cos(a)*d;y+=Math.sin(a)*d;const q=[x,y,ghAt(x,y)+4];Fp.ray(p,q,(7.5-.33*i)*Math.exp(-t*.5),1,1.3);Fp.ray(p,q,24*Math.exp(-t*.8),.30,.7);p=q;}}},'#ffb020',{x:0,y:240,life:3,fire:1},T);
   S.fxo((o,t,put,g,Fp)=>{const u=t/.5;if(u>1)return;Fp.bound(o.x,o.y,g,900);for(let k=0;k<2;k++){const r=1500*Math.pow(u,.6)*(1-.12*k);Fp.shell({kind:'tube',o:[o.x,o.y,g+4],r0:r*.93,r1:r*1.05,len:90*(1-u)+20,pow:2,tile:[14,.5],flow:[.3,1.5],base:.7,rim:.2,heat:.8,cut:[.2+.5*u,.25],ends:[.02,.7],a:1-u});}},'#ffd090',{x:0,y:240,life:1},T);
   S.fl=S.point(0xffa040,0,300,0,120,330);S.dir(0xffa860,3.2,-.55,.35,-1);S.dir(0x6a90ff,.8,1,.3,.2);
  },frame(S,t,w){const T=S.T;S.fl.intensity=w<T?0:30*90000*Math.exp(-(w-T)*6);const k=t/1.25,b=ss(F(12),F(30),t);cam(S,[L(-190,-40,k),L(34,520,b*b),L(850,1080,b)],[L(0,10,k),L(L(330,230,ss(F(8),F(13),t)),130,b),L(40,150,b)],L(38,44,b),{hand:1,hit:[[F(12),4.2,.22]],sunK:.75,fogN:900,fogF:5200,sunDir:[-.55,.3,-1],roll:L(.06,-.03,k),ap:3,fd:L(780,800,b)});S.marks={c:S.abs(0,60,240)};}},
/* 6. 氷獄竜 */
s06:{map:'papas_real',weather:'night',at:[6500,11800],n:24,clear:1300,sh:800,async setup(S){
   const g=S.g=await S.actor('glacies_ssr',{scale:250,z:-60,yaw:.05,env:1.2,em:.10,rough:.28,metal:.1,detail:'scale'});g.ev=[[-.25,'sp',1.3]];
   S.br=S.fxo((o,t,put,g,Fp)=>{const n=420;for(let i=0;i<n;i++){const a=(i*.618)%1,b=(i*.7548)%1,c=(i*.5698)%1,L=.62,u=((t+a*L)%L)/L;if(t-u*L<0)continue;const D=1250*u,w=30+400*u,x=o.hx+o.dx*D+(b-.5)*w,y=o.hy+o.dy*D+(b-.5)*w*.3,z=Math.max(ghAt(x,y)+12,o.hz+o.dz*D*(1-.2*u)+(c-.5)*w*.55);put(x,y,z,16+150*u*(.5+c*.8),i*.4,1.15-.55*u,(1-u*u)*.34,.15+.6*u);}
     for(let i=0;i<260;i++){const a=(i*.618)%1,b=(i*.7548)%1,c=(i*.5698)%1,u=(t*1.9+a)%1,D=1400*u,w=20+420*u,x=o.hx+o.dx*D+(b-.5)*w,y=o.hy+o.dy*D,z=o.hz+o.dz*D+(c-.5)*w*.6,e=70;Fp.ray([x,y,z],[x-o.dx*e,y-o.dy*e,z-o.dz*e],.9+.5*b,(1-u)*.9,1.3);}},'#2f86d8',{life:3,a:.75},F(3));
   S.fxo(X.spikes,'#2a7fc4',{x:20,y:120,angle:1.52,range:470,width:900,v:1100,n:80,s:150,life:3},F(6));
   S.debris(110,{t0:F(6),x:10,z:300,r:300,v:420,up:900,size:15,color:0xbfeaff,seed:4,rough:.15,mat:{emissive:0x2a6a9a,emissiveIntensity:.6}});
   S.fxo(X.motes,'#cfefff',{n:320,B:420,s:.9,vz:-60,vx:160,life:9});
   S.ml=S.point(0x7fd0ff,0,200,0,0,0);S.dir(0x60ffd0,2.2,.7,.5,-1);S.dir(0x5a7cff,2.4,-1,.35,-.5);
  },frame(S,t){const h=S.g.bone('jaw'),q=S.g.rig.bones.head.getWorldQuaternion(new THREE.Quaternion());const f=V(0,-.30,1).applyQuaternion(q).normalize();f.y=Math.max(-.34,Math.min(-.12,f.y));f.x*=.45;f.normalize();const m=h.clone().addScaledVector(f,85);Object.assign(S.br.o,{hx:m.x,hy:m.z,hz:m.y,dx:f.x,dy:f.z,dz:f.y});S.ml.position.copy(m).addScaledVector(f,60);S.ml.intensity=t>F(3)?7*40000*(1+.2*n1(t*20,1)):0;
   const k=t;cam(S,[L(-360,-220,k),L(40,75,k),L(850,840,k)],[L(20,10,k),L(330,310,k),0],L(38,40,k),{hand:1.3,hit:[[F(3),1.2,.2],[F(8),1.6,.35]],sunK:1.3,fogN:800,fogF:5200,sunDir:[.6,.5,-1],roll:L(-.08,.05,k),ap:3,fd:L(900,850,k)});S.marks={c:m};}},
/* 7. ゼウスの雷 */
s07:{map:'wild_real',weather:'night',at:[11800,6200],n:24,clear:1200,sh:900,async setup(S){
   const z=S.z=await S.actor('zeus_ssr',{scale:210,yaw:-.1,y:120,metal:.75,rough:.3,env:1.2,em:.18});z.ev=[[F(4),'sp',1.2]];z.drive=(a,t)=>{a.y=130+40*t;};
   const B=S.B=[[2,-520,-330],[6,480,-120],[10,-300,280],[12,620,330],[15,130,-560],[17,-90,330],[19,330,120]];
   S.fxo((o,t,put,g,Fp)=>{for(const [f,x,y] of B){const u=t*24-f;if(u<0||u>7)continue;const T=Math.floor(t*24*1.0),a=u<1?1:(u<2?.35:u<4?.9:.45*(1-(u-4)/3)),X0=S.ox+x,Y0=S.oz+y,gz=ghAt(X0,Y0);X.bolt(Fp,[X0+(f%3-1)*260,Y0-120,gz+1900],[X0,Y0,gz],f*17.3+Math.floor(u/2)*5,9,a,210);Fp.ray([X0,Y0,gz+10],[X0,Y0,gz+10],70*a,a,1.5);
       for(let i=0;i<9;i++){const an=i/9*6.283+f,q=[X0+Math.cos(an)*190,Y0+Math.sin(an)*190];X.bolt(Fp,[X0,Y0,gz+6],[q[0],q[1],ghAt(...q)+4],f*3+i*7+Math.floor(u),3.5,a,60,1);}}
     const T=Math.floor(t*24);if(t>F(4))for(let i=0;i<9;i++){const an=i/9*6.283+T,c=[S.ox,S.oz,S.oy+360+40*t];X.bolt(Fp,c,[c[0]+Math.cos(an)*330,c[1]+Math.sin(an)*230,c[2]+(i%3-1)*160],T*9+i*13,3.4,.9,90,1);}},'#ffd84a',{life:3},0);
   for(const [f,x,y] of B){S.debris(26,{t0:F(f),x,z:y,r:40,v:600,up:900,size:22,color:0x5a4a3a,seed:f});S.fxo(X.boom,'#ffc050',{x,y,R:110,n:80,life:1,fire:1,id:f,burn:.5},F(f));}
   S.fl=[S.point(0xffe08a,0,400,0,500,200),S.point(0xbfd0ff,0,500,0,900,-300)];S.dir(0x6a8cff,2.4,-.6,.5,-1);
  },frame(S,t){let e=0,bx=0,bz=0;for(const [f,x,z] of S.B){const u=t*24-f;if(u>=0){const q=Math.exp(-u*.55);if(q>e){e=q;bx=x;bz=z;}}}S.e=e;S.fl[0].position.copy(S.abs(bx*.8,260,bz));S.fl[0].intensity=e*30*160000;S.fl[1].intensity=e*14*250000;S.fl[1].position.copy(S.abs(bx*.3,1100,-500));
   const k=t;cam(S,[L(220,120,k),L(30,46,k),L(820,700,k)],[0,L(330,390,k),0],L(40,37,k),{hand:1.5,hit:S.B.map(b=>[F(b[0]),.9,.12]),sunK:1.2,fogN:900,fogF:5600,sunDir:[-.5,.5,-1],roll:L(.07,-.05,k)});}},
/* 9. 爆発を背に、振り向かない */
s09:{map:'wild_real',weather:'sunset',at:[5200,6400],n:24,clear:2400,sh:500,warp:t=>t*.42,async setup(S){
   const m=S.m=await S.actor('mocchi_ssr',{scale:130,yaw:.12,env:.8,rough:.5,detail:'skin'});m.speed=2.0;m.drive=(a,t)=>{a.z=170*t;};
   for(const [f,x,z,R] of [[-3,-380,-900,430],[-1.5,420,-1000,470],[1,20,-1250,640]]){S.fxo(X.boom,'#ff7a18',{x,y:z,R,n:380,life:5,fire:1,id:f*3.1+20,sp:1.1,burn:1.7,sparks:50},F(f));S.debris(80,{t0:F(f),x,z,r:R*.3,v:1300,up:1500,size:34,g:900,color:0x5a4634,seed:f*3+30,life:9});}
   S.fxo(X.motes,'#ff8a2a',{n:260,B:300,s:.8,vz:80,vx:70,life:9,fire:1},-2);
   S.dir(0xff7a28,5.5,.25,.35,-1);S.dir(0xff9a50,2.0,-.9,.25,-.5);S.k=S.point(0xffd2a0,1.6,240,-150,260,330);S.ex=S.point(0xff7a20,6,500,0,200,-400);
  },frame(S,t,w){const z=170*w,k=t;S.k.position.copy(S.abs(-170,250,z+260));cam(S,[L(-70,-46,k),L(150,166,k),z+L(430,385,k)],[L(16,8,k),L(188,192,k),z],L(30,28,k),{hand:.7,sunK:.5,sunDir:[.25,.3,-1],fogN:1200,fogF:6000,ap:6,fd:L(395,350,k),shut:.5,hit:[[F(1),.7,.4]]});
   const e=S.m.bone('head',[.22,.27,.48]);S.marks={g:e};}},
/* 10. 炎と氷の激突 */
s10:{map:'wild_real',weather:'night',at:[8800,12600],n:36,clear:1700,sh:1000,async setup(S){
   const D=560;const d=S.d=await S.actor('fire',{scale:185,x:-D,yaw:Math.PI/2,detail:'scale',env:.6}),g=S.g=await S.actor('glacies_ssr',{scale:185,x:D,yaw:-Math.PI/2,env:.9,rough:.3,em:.08,detail:'scale'});
   for(const a of [d,g]){a.ev=[[F(3),'burst',2.6]];a.drive=(q,t)=>{q.x=(a===d?-1:1)*(D+(t>F(9)?70*(1-Math.exp(-(t-F(9))*2)):0));};}
   S.b1=S.fxo(X.beam,'#ff5a08',{p:[0,0,0],q:[0,0,0],r:32,life:4,fire:1,id:1,heat:1.1},F(5));S.b2=S.fxo(X.beam,'#48b8ff',{p:[0,0,0],q:[0,0,0],r:32,life:4,id:2},F(5));
   S.cl=S.fxo(X.clash,'#ffd9a0',{x:0,y:0,z:250,R:80,life:4},F(9));S.cl.drive=(o,t)=>{o.R=78+52*ss(.3,1.1,t);};
   S.debris(150,{t0:F(9),x:0,z:-60,r:620,v:420,up:900,size:22,g:420,color:0x6a5c4c,seed:7,life:5});
   S.fxo(X.dust,'#b8a8a0',{x:0,y:0,R:620,s:120,n:260,L:1.6,trail:1,up:120,den:.5,life:4},F(9));
   S.fxo(X.motes,'#ffb060',{n:260,B:480,s:1.1,vz:160,vx:-40,life:9,fire:1},0);S.fxo(X.motes,'#8fd8ff',{n:220,B:480,s:1.1,vz:160,vx:50,life:9,id:31},0);
   S.lc=S.point(0xfff0d8,0,400,0,280,0);S.lf=S.point(0xff6a20,0,240,-420,250,80);S.li=S.point(0x50b0ff,0,240,420,250,80);S.dir(0xff7a3a,1.6,-1,.3,-.8);S.dir(0x4a90ff,1.8,1,.3,-.8);
  },frame(S,t){const o=a=>{const h=a.bone('jaw'),s=a===S.d?1:-1;return[h.x+s*70,h.z,h.y+6];};const c=[S.ox,S.oz,S.oy+250];S.b1.o.p=o(S.d);S.b2.o.p=o(S.g);S.b1.o.q=c;S.b2.o.q=c;
   const a=ss(F(5),F(7),t),b=ss(F(9),F(30),t);S.lf.intensity=14*57600*a;S.li.intensity=14*57600*a;S.lc.intensity=t>F(8)?(5+16*b)*160000*(1+.25*n1(t*30,2)):0;
   const k=ss(0,1.7,t),an=L(-.55,.50,k),R=L(1080,900,ss(0,F(20),t))-L(0,330,ss(F(22),F(36),t));cam(S,[Math.sin(an)*R,L(60,170,k),Math.cos(an)*R],[0,L(200,245,k),0],L(44,38,k),{hand:1.6,hit:[[F(5),1.2,.2],[F(9),3.2,.3],[F(24),1.2,1.2]],sunK:.6,fogN:900,fogF:5600,sunDir:[0,.5,-1],roll:L(-.09,.06,k)});S.marks={c:S.abs(0,250,0)};}},
};
/* 8. 連打。1カット4コマ */
const M=(id,o)=>{SHOTS[id]=Object.assign({n:4,clear:900,sh:500},o);};
const mk=(key,map,wx,at,act,actT,o)=>({map,weather:wx,at,async setup(S){const a=S.a=await S.actor(key,Object.assign({scale:170},o.a));a.ev=[[-actT,act,o.hold||1]];if(o.speed)a.speed=o.speed;for(const l of o.L)S.dir(...l);if(o.fx)await o.fx(S);},
  frame(S,t){const k=t/F(4);cam(S,[0,1,2].map(i=>L(o.c0[i],o.c1[i],k)),[0,1,2].map(i=>L(o.t0[i],(o.t1||o.t0)[i],k)),o.fov||34,{hand:1.5,hit:[[0,1.6,.1]],roll:L(o.roll||0,-(o.roll||0)*.3,k),sunK:o.sunK??.6,fogN:700,fogF:4500,sunDir:o.sun||[.3,.4,-1],ap:3});if(o.fr)o.fr(S,t);}});
M('m1',mk('joker','kaurea_real','night',[13600,10800],'sp',.16,{a:{em:.08,env:.8},L:[[0xff2a4a,9,-.8,.4,-1],[0x7a5aff,8,1,.4,-.5],[0xffd0c0,3.4,.2,.5,1]],c0:[-260,130,560],c1:[-150,150,480],t0:[30,240,0],roll:.16,fx:S=>{S.fxo(X.arc,'#c040ff',{x:0,y:60,z:230,R:300,a0:-1.4,sign:1,span:3.6,sw:.10,X:[1,0,0],Y:[0,.9,.43],Z:[0,-.43,.9],life:.9},-.02);S.fxo(X.motes,'#c050ff',{n:160,B:300,s:1,life:9},-1);}}));
M('m2',mk('tamamo_ssr','papas_real','aurora',[6500,11800],'sp',.30,{a:{em:.22,env:.7,scale:165},L:[[0x40a0ff,4,.8,.4,-1],[0x7af0ff,2.2,-1,.5,-.3],[0xdfe8ff,1.3,-.2,.4,1]],c0:[240,150,520],c1:[130,170,430],t0:[0,210,0],roll:-.13,fx:S=>{S.fxo((o,t,put,g)=>{for(let k=0;k<7;k++)for(let i=0;i<26;i++){const u=((i/26)+t*2)%1,a=k/7*6.283+t*2,r=210;put(o.x+Math.cos(a)*r+Math.sin(i*5)*14*u,o.y+Math.sin(a)*r+Math.cos(i*3)*14*u,g+130+Math.sin(k*2)*60+110*u,34*(1-u*.7),i*.5+k,1.5-u,.8*(1-u*u),.2+.5*u);}},'#3aa0ff',{life:5},-1);}}));
M('m3',mk('persephone_ssr','toble_real','night',[9000,6200],'sp',.28,{a:{em:.16,env:.8,scale:170},L:[[0x30d0ff,4,-.7,.5,-1],[0xc060ff,3,1,.4,-.4],[0xe0f0ff,3,.1,.4,1]],c0:[-60,90,620],c1:[-20,130,500],t0:[0,220,0],roll:.12,fx:S=>{S.fxo((o,t,put,g,Fp)=>{for(let k=0;k<3;k++){const N=60;for(let i=0;i<N;i++){const f=x=>{const a=x*9+t*14+k*2.094,r=120+130*x;return[o.x+Math.cos(a)*r,o.y+Math.sin(a)*r,g+20+440*x];};const p=f(i/N);put(...p,15+16*(i/N),i*.5+k,.75+.3*Math.sin(i),.6,.12);Fp.ray(p,f((i+1)/N),2.4,.8,1.0);}}},'#38b8ff',{life:5},-1);}}));
M('m4',mk('spark','mandy_real','sunset',[8300,9000],'melee',.12,{a:{scale:190,env:.8},speed:5,L:[[0xffa040,4.5,.7,.4,-1],[0x70a0ff,2,-1,.4,-.2],[0xffe8d0,1.4,.2,.4,1]],c0:[150,110,560],c1:[60,150,400],t0:[0,235,120],roll:-.14,fx:S=>{S.fxo((o,t,put,g,Fp)=>{const T=Math.floor(t*24)+40;for(let i=0;i<12;i++){const a=i/12*6.283,c=[o.x,o.y+60,g+190];X.bolt(Fp,c,[c[0]+Math.cos(a)*300,c[1]+60,c[2]+Math.sin(a)*230],T*7+i*11,3.6,.9,90,1);}},'#ffd040',{life:5},-1);}}));
M('m5',mk('narga','palepale_real','rain',[12600,12200],'sp',.30,{a:{scale:185,env:1,rough:.35},L:[[0x60ff80,4,.8,.4,-1],[0xa050ff,3.4,-1,.5,-.4],[0xe0ffe0,1.0,.1,.4,1]],c0:[-250,70,540],c1:[-120,90,430],t0:[0,235,0],roll:.15,fx:S=>{S.fxo((o,t,put,g)=>{for(let i=0;i<180;i++){const a=i*2.4,u=((i*.618)+t*1.5)%1;put(o.x+Math.cos(a)*(120+330*u),o.y+Math.sin(a)*(120+330*u),g+20+190*u*((i*.381)%1),40+70*u,i*.4,1.0-.5*u,.6*(1-u),.2+.5*u);}},'#8a3aff',{life:5},-1);}}));
M('m6',mk('phoenix_ssr','papas_real',null,[6500,11800],'sp',.28,{a:{scale:200,env:.9,y:120,em:.3},L:[[0xff70ff,3.5,-.8,.3,-1],[0x70e0ff,3,1,.4,-.6],[0xffffff,1.0,0,.4,1]],c0:[90,60,680],c1:[30,120,520],t0:[0,330,0],roll:-.12,sunK:.35,fx:S=>{S.fxo((o,t,put,g,Fp)=>{const T=Math.floor(t*24)+9;for(let i=0;i<14;i++){const a=i/14*6.283,c=[o.x,o.y,g+330];X.bolt(Fp,c,[c[0]+Math.cos(a)*460,c[1]-40,c[2]+Math.sin(a)*300],T*7+i*11,4,.9,130,1);}},'#e080ff',{life:5},-1);}}));

SHOTS.s11={map:'wild_real',weather:'night',at:[8800,12600],n:60,clear:1700,sh:1000,async setup(S){
  await S.logo();S.LG.scale.setScalar(1.5);S.LG.position.copy(S.abs(0,330,0));
  S.sp=S.point(0xffd8a0,0,300,0,330,260);S.k1=S.point(0xfff0e0,0,320,-900,420,330);S.fire=[S.point(0xff5a18,7,420,-520,60,-260),S.point(0xff5a18,7,420,520,60,-260),];S.dir(0xff7a30,5,.3,.35,-1);S.dir(0x4a80ff,2.4,-1,.6,.1);
  S.fxo(X.boom,'#ff7a18',{x:-760,y:-900,R:330,n:300,life:9,fire:1,id:3,sp:.45,end:9,burn:2.2,sparks:60},-.6);S.fxo(X.boom,'#ff7a18',{x:720,y:-980,R:360,n:300,life:9,fire:1,id:8,sp:.45,end:9,burn:2.2,sparks:60},-.6);S.fxo(X.boom,'#ff7a18',{x:0,y:-1300,R:380,n:300,life:9,fire:1,id:18,sp:.45,end:9,burn:2.4,sparks:60},-.6);
  S.fxo(X.sparks,'#ffb040',{x:0,y:40,z:330,n:520,v:1700,s:1.5,life:2,fire:1,L:1.1,id:3,tail:.03},0);S.fxo(X.sparks,'#ffb040',{x:-420,y:30,z:330,n:160,v:1000,s:1.2,life:2,fire:1,L:.8,id:13},F(2));S.fxo(X.sparks,'#ffb040',{x:430,y:30,z:330,n:160,v:1000,s:1.2,life:2,fire:1,L:.8,id:23},F(3));
  S.fxo(X.motes,'#ff8a2a',{n:320,B:620,s:1.3,vz:120,vx:40,life:9,fire:1},-3);S.fxo(X.motes,'#7fc8ff',{n:90,B:620,s:1.0,vz:90,vx:-40,life:9,id:44},-3);
  S.fxo(X.dust,'#b89880',{x:0,y:-260,R:900,s:120,n:200,L:2.8,up:40,den:.30,life:4,heat:.6},-.1);
  const d=await S.actor('fire',{scale:330,x:-1010,z:-620,yaw:.5,detail:'scale',env:.2}),g=await S.actor('glacies_ssr',{scale:330,x:1010,z:-620,yaw:-.5,detail:'scale',env:.35,em:.03});d.ev=[[F(-20),'roar']];g.ev=[[F(-17),'roar']];
 },frame(S,t){const e=Math.exp(-Math.max(0,t)*4.5);S.sp.intensity=(1.0+26*e)*90000;const sw=ss(F(10),F(34),t);S.k1.position.copy(S.abs(L(-900,900,sw),430,300));S.k1.intensity=Math.sin(sw*Math.PI)*26*90000;for(const [i,l] of S.fire.entries())l.intensity=(8+3*n1(t*11,i+3))*420*420;
  const k=1-Math.exp(-Math.max(0,t)*2.2);S.LL.forEach((l,i)=>{const q=1-Math.exp(-Math.max(0,t)*(7+i%3));l.m.position.z=L(260+i*18,0,q);l.m.rotation.x=L(.5*((i%2)*2-1),0,q);});
  cam(S,[L(-60,60,t/2.5),L(150,205,k),L(1000,1400,k)-t*30],[0,L(330,272,k),0],38,{hand:.5,hit:[[0,3.2,.28]],sunK:.5,fogN:900,fogF:5600,sunDir:[.3,.4,-1],ap:3,fd:L(960,1350,k)-t*30});S.marks={c:S.abs(0,330,0),sw:S.abs(L(-560,560,sw),390,40)};}};
