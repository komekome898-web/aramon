// 60秒・90秒版のために足したカット
import { SHOTS, cam, V, cl, L, ss, F, n1 } from '/film/shots.js';
import * as X from '/film/fxlib.js';
import * as THREE from '/vendor/three.module.min.js';
const h=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
export const RB=['#ff3a5c','#ff8a1a','#ffd83a','#3aff8a','#3ab8ff','#8a5aff','#ff5ad8'];
let TX=null;const tex=async()=>{if(TX)return TX;const im=new Image();im.src='/images/summon_disk.png';await im.decode();const N=1024,mk=()=>{const c=document.createElement('canvas');c.width=c.height=N;return c;};
  const u=259/512,v=245/512,r=186/512;const dr=(bl)=>{const c=mk(),g=c.getContext('2d',{willReadFrequently:true});g.filter=bl?`blur(${bl}px)`:'none';g.drawImage(im,(u-r)*512,(v-r)*512,2*r*512,2*r*512,0,0,N,N);return c;};
  const col=dr(1.2),bl=dr(5).getContext('2d').getImageData(0,0,N,N).data,sm=dr(2.2).getContext('2d').getImageData(0,0,N,N).data,H=new Float32Array(N*N);for(let i=0;i<N*N;i++)H[i]=(sm[i*4]*.3+sm[i*4+1]*.6+sm[i*4+2]*.1)/255;
  const nm=mk(),ng=nm.getContext('2d'),nd=ng.createImageData(N,N),em=mk(),eg=em.getContext('2d'),ed=eg.createImageData(N,N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,X0=H[y*N+Math.max(0,x-2)],X1=H[y*N+Math.min(N-1,x+2)],Y0=H[Math.max(0,y-2)*N+x],Y1=H[Math.min(N-1,y+2)*N+x];let nx=(X0-X1)*3.2,ny=(Y1-Y0)*3.2;const m=Math.hypot(nx,ny,1);nd.data.set([127.5+127.5*nx/m,127.5+127.5*ny/m,127.5+127.5/m,255],i*4);
    const q=Math.hypot(x/N-.5,y/N-.5)*2,L0=(sm[i*4]*.3+sm[i*4+1]*.6+sm[i*4+2]*.1)/255,k=q<.80?cl((.50-L0)/.14):0;ed.data.set([255*k,255*k,255*k,255],i*4);}
  ng.putImageData(nd,0,0);eg.putImageData(ed,0,0);const T=(c,s)=>{const t=new THREE.CanvasTexture(c);t.anisotropy=8;if(s)t.colorSpace=THREE.SRGBColorSpace;return t;};return TX={c:T(col,1),n:T(nm),e:T(em)};};
// 円盤石(ゲームの絵をそのまま面に使い、彫りと厚みと縁を付ける)。face.emissive=彫りの線の光
export async function disc(S,R,o={}){const t=await tex(),G=new THREE.Group();
  const f=new THREE.CircleGeometry(R,128);
  const face=new THREE.MeshStandardMaterial({map:t.c,color:o.col||0xb08a64,normalMap:t.n,normalScale:new THREE.Vector2(1.5,1.5),roughness:.36,metalness:.72,emissiveMap:t.e,emissive:new THREE.Color(o.em||0x000000),emissiveIntensity:1,envMapIntensity:.7});
  const m=new THREE.Mesh(f,face);m.position.z=R*.082;const bk=new THREE.Mesh(new THREE.CylinderGeometry(R*1.0,R*.97,R*.14,96),new THREE.MeshStandardMaterial({color:0x4a4038,roughness:.6,metalness:.4}));bk.rotation.x=Math.PI/2;
  const rim=new THREE.Mesh(new THREE.TorusGeometry(R*.995,R*.035,16,160),new THREE.MeshStandardMaterial({color:0xc08a3a,metalness:1,roughness:.28,envMapIntensity:.8}));rim.position.z=R*.055;
  G.add(m,bk,rim);G.traverse(x=>{x.castShadow=x.receiveShadow=true;});S.root.add(G);G.face=face;return G;}
// 舞う宝石
export function gems(S,n,o){const g=new THREE.OctahedronGeometry(1,0);g.scale(.72,1,.72);const m=new THREE.InstancedMesh(g,new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:.55,roughness:.08,flatShading:true,envMapIntensity:2.2,emissive:0xffffff,emissiveIntensity:.0,clearcoat:1}),n);
  for(let i=0;i<n;i++)m.setColorAt(i,new THREE.Color(RB[Math.floor(h(i*3.3)*7)]).lerp(new THREE.Color(0xffffff),.12));m.frustumCulled=false;S.root.add(m);const d=new THREE.Object3D();
  S.deb.push({to(t){const u=t-(o.t0||0);m.visible=u>0;if(u<=0)return;for(let i=0;i<n;i++){const [x,y,z]=o.at(i,u);d.position.set(S.ox+x,S.oy+y,S.oz+z);d.rotation.set(u*(2+6*h(i))+i,u*(1+5*h(i+9))+i*2,i);d.scale.setScalar((o.s||9)*(.4+1.1*h(i*7.7)**2));d.updateMatrix();m.setMatrixAt(i,d.matrix);}m.instanceMatrix.needsUpdate=true;}});return m;}
// 円盤のひびから漏れる光。c=円盤の中心(ゲームの向き)
const crack=(o,t,put,g,Fp)=>{const k=o.k||0;if(k<=0)return;const R=o.R,y=o.y+5+R*.085;
  const run=(a,r0,r1,sd,w,dep)=>{let p=null;const N=26;for(let i=0;i<=N;i++){const u=i/N,r=r0+(r1-r0)*u;if(r/R>k*1.02)break;a+=(h(sd+i*2.1)-.5)*.30*(.5+R*.25/(r+R*.1));const q=[o.x+Math.cos(a)*r,y,o.z+Math.sin(a)*r];if(p){Fp.ray(p,q,R*w*(1.25-u),1,1.15);Fp.ray(p,q,R*w*5,.16*k,.6);}p=q;if(dep&&(i===9||i===17))run(a+(h(sd+i)-.5)*.9,r,r1*(.7+.3*h(sd*3+i)),sd*1.7+i*3,w*.6,0);}};
  for(let b=0;b<2;b++)run((o.i+b*7)/14*6.283+.3*h(o.i+b*3),R*.02,R*.97,o.i*7+b*5,.0052,1);
  if(k>.45){const e=(k-.45)/.55;for(let b=0;b<3;b++){const a=(o.i+b*7)/21*6.283+t*.35,l=R*4.2*e;for(let j=0;j<5;j++){const aa=a+(j-2)*.016,q=[o.x+Math.cos(aa)*R*.5,y,o.z+Math.sin(aa)*R*.5];Fp.ray(q,[q[0]+Math.cos(aa)*l*.8,y+l*.62,q[2]+Math.sin(aa)*l*.8],R*(.05+.03*j)*e,.10*e,.55);}}}};
// ---- n0: 闇の中の円盤。光がなぞる
SHOTS.n0={map:'wild_real',weather:'night',at:[8800,12600],n:48,clear:1700,sh:700,async setup(S){
  S.dk=await disc(S,170);S.dk.position.copy(S.abs(0,330,0));S.k=S.point(0xffe0b0,0,300,0,330,200);S.rim=S.dir(0xff6a20,3.2,-.7,.5,-1);S.dir(0x3a70ff,2.4,.9,.4,-.8);
  S.fxo(X.motes,'#ffb050',{n:200,B:330,s:.6,vz:36,life:9,fire:1},-2);S.cr=RB.map((c,i)=>S.fxo(crack,c,{x:0,y:0,z:330,R:170,i,k:0,life:9,id:i},-1));
 },frame(S,t){const g=ss(0,F(40),t);S.dk.rotation.set(0,L(-.75,-.12,g),t*.35);S.k.position.copy(S.abs(L(-420,300,g),330+160*Math.sin(g*3),210));S.k.intensity=90000*(5+3*Math.sin(g*3.14));const k=ss(F(30),F(46),t);S.dk.face.emissive.setRGB(1,.75,.45).multiplyScalar(.05+3.0*k*k);
  S.cr.forEach(f=>f.drive=(o)=>{o.k=0;});cam(S,[L(-190,40,g),L(290,326,g),L(560,430,g)],[0,330,0],L(34,38,g),{hand:.6,sunK:.0,fogN:200,fogF:1700,fogC:0x05060c,ap:4,fd:L(560,430,g),roll:L(-.08,.02,g)});S.marks={c:S.abs(0,330,0),k:S.k.position};}};
// ---- n3: 円盤が虹に割れ、宝石が噴き出す
SHOTS.n3={map:'wild_real',weather:'night',at:[8800,12600],n:48,clear:1700,sh:700,async setup(S){
  S.dk=await disc(S,190);S.dk.position.copy(S.abs(0,340,0));S.k=S.point(0xfff0d8,1,300,0,340,330);S.dir(0xff50c0,4,-.8,.4,-1);S.dir(0x30b0ff,4,.9,.4,-.8);S.dir(0xffffff,1.2,.1,.5,1);
  S.cr=RB.map((c,i)=>{const f=S.fxo(crack,c,{x:0,y:0,z:340,R:190,i,k:0,life:9,id:i},-1);f.drive=(o)=>{const q=S.t;o.k=Math.max(ss(F(2),F(7),q)*.25,ss(F(12),F(15),q)*.5,ss(F(22),F(26),q)*.75,ss(F(30),F(44),q)*1.25);};return f;});
  RB.forEach((c,i)=>S.fxo((o,t,put,g,Fp)=>{const k=ss(F(22),F(44),t);if(k<=0)return;for(let j=0;j<26;j++){const a=h(j*3.1+i)*6.283+t*(.8+h(j)),r=190*(.9+2.6*(((h(j*7+i)+t*.9)%1)));const p=[Math.cos(a)*r,40+130*h(j*5),340+Math.sin(a)*r];Fp.ray(p,[p[0]*1.07,p[1]+16,340+(p[2]-340)*1.07],2.6*k,k,1.3);}},c,{life:9,id:i},0));
  gems(S,420,{t0:F(22),s:7.5,at:(i,u)=>{const a=h(i*2.1)*6.283,e=h(i*5.7)*2-1,v=(260+900*h(i*9.1)),d=(1-Math.exp(-u*1.6))/1.6;return[Math.cos(a)*Math.sqrt(1-e*e*.4)*v*d*1.3,340+Math.sin(a)*v*d*.8-120*u*u,40+(.25+.9*h(i*4.4))*v*d];}});
 },frame(S,t){const hits=[[F(2),.8,.12],[F(12),1.4,.14],[F(22),2.2,.18],[F(30),1.2,1.1]];const e=ss(F(28),F(46),t),q=ss(F(22),F(46),t);S.dk.rotation.set(.04*Math.sin(t*50)*e,.08*Math.sin(t*3),t*.4+e*1.2);
  S.dk.face.emissive.setRGB(1,.85,.7).multiplyScalar(.3+2.5*q*q+5*e*e);S.k.intensity=90000*(1.8+2.5*q+7*e*e);const k=ss(0,F(46),t);cam(S,[L(-50,20,k),L(310,342,k),L(640,470,k)-60*e],[0,340,0],L(38,33,k),{hand:1.2,hit:hits,sunK:0,fogN:200,fogF:1700,fogC:0x070510,ap:3,fd:L(620,460,k),roll:L(.05,-.05,k)});S.marks={c:S.abs(0,340,0)};}};
// ---- n1: 21体の勢ぞろい
const ALL=['fire','spark','dullahan','phoenix','mocchi','rock','suezo','aqua','narga','fox','joker','leaf','ark','warm','illumine','god','zan','pixie','hum','ogre','centaur'];
SHOTS.n1={map:'wild_real',weather:'sunset',at:[5200,6400],n:72,clear:2600,sh:1100,sa:300,async setup(S){
  const rows=[[0,-1,1,-2,2],[.5,-.5,1.5,-1.5,2.5,-2.5],[0,-1,1,-2,2,-3,3],[.5,-.5,1.7]];let i=0;S.A=[];
  for(let r=0;r<4;r++)for(const c of (r===3?[-1,0,1]:rows[r])){const k=ALL[i++];if(!k)break;const big=['fire','rock','phoenix'].includes(k);const x=c*(255+r*26),z=-r*200-Math.abs(c)*62;const a=await S.actor(k,{scale:big?150:122,x,z,y:k==='phoenix'?70:0,yaw:-c*.07,env:.85,detail:k==='rock'?'rock':k==='fire'?'scale':'skin',seed:i});a.ev=[[F(26)+i*.02,i%3?'joy':'roar',1.4]];S.A.push(a);}
  for(const [f,x,z,R] of [[27,-900,-1700,330],[29,900,-1750,330],[32,-150,-2300,420],[42,-1700,-2000,380],[46,1700,-2000,380],[54,500,-1900,340]])S.fxo(X.boom,'#ff7a18',{x,y:z,R,n:240,life:6,fire:1,id:f*3.1,sp:.8,burn:1.6,sparks:60},F(f));
  S.fxo(X.motes,'#ff9a3a',{n:300,B:600,s:1.2,vz:90,vx:60,life:9,fire:1},-3);S.fxo(X.dust,'#c8a080',{x:0,y:-300,R:1000,s:150,n:160,L:4,up:40,den:.22,life:6,heat:.6,ax:1.3},-1.0);
  S.dir(0xff8038,5,.3,.35,-1);S.dir(0x6a90ff,1.6,-1,.4,-.3);S.k=S.point(0xffdcb8,3,500,-300,420,560);S.k2=S.point(0xffdcb8,2.4,500,400,420,560);
 },frame(S,t){const a=ss(0,F(26),t),b=ss(F(18),F(72),t);const x=L(-520,0,a),z=L(L(260,470,a),840,b),y=L(L(80,130,a),560,b);cam(S,[x+60*b,y,z],[L(-60,0,a),L(L(150,185,a),150,b),L(-120,-330,b)],L(42,50,b),{hand:.7,hit:[[F(26),2.2,.3]],sunK:.75,sunDir:[.3,.32,-1],fogN:1500,fogF:7000,ap:L(5,2,b),fd:L(L(330,480,a),1200,b),roll:L(-.05,0,b)});S.marks={c:S.abs(0,1200,-4000)};}};
// ---- n2: SSRの広間
const HALL=['mocchi_ssr','phoenix_ssr','zeus_ssr','tamamo_ssr','glacies_ssr','persephone_ssr','iblees_ssr','kintsugi_ssr','choco_ssr'];
SHOTS.n2={map:'wild_real',weather:'night',at:[8800,12600],n:48,clear:2200,sh:1000,async setup(S){
  const O=[4,1,2,3,0,5,6,7,8];for(let i=0;i<9;i++){const an=(i-4)/4*1.12,R=780,x=Math.sin(an)*R,z=-Math.cos(an)*R+260,k=HALL[O[i]];const mid=i===4;const d=await disc(S,mid?120:104);d.rotation.x=-Math.PI/2;d.position.copy(S.abs(x,S.gy(x,z)-S.oy+16,z));d.face.emissive.set(RB[i%7]).multiplyScalar(.25);
   const a=await S.actor(k,{scale:/zeus|glacies|kintsugi|iblees/.test(k)?150:128,x,z,y:24+(k==='phoenix_ssr'?50:0),yaw:-an*.8,env:.9,em:.12,detail:/kintsugi/.test(k)?'rock':/glacies/.test(k)?'scale':'skin',seed:i});a.ev=[[F(6+Math.abs(i-4)*3),'joy',1.3]];
   const t0=F(2+Math.abs(i-4)*3);S.fxo((o,t,put,g,Fp)=>{const k=ss(0,.12,t),e=Math.exp(-t*3);Fp.shell({kind:'tube',o:[o.x,o.y,g+20],r0:96+40*e,r1:70+20*e,len:1900,tile:[5,3],flow:[.3,3],twist:1,base:.10+.4*e,rim:.20,rimPow:1.0,heat:.7+.5*e,cut:[.25,.35],ends:[.02,.5],a:k*.85,near:30});Fp.shell({kind:'tube',o:[o.x,o.y,g+22],r0:115+260*(1-e),r1:125+280*(1-e),len:26,tile:[9,.4],flow:[.2,.6],base:.6,rim:.3,heat:.9,cut:[.2,.3],ends:[.1,.7],a:e});
     for(let j=0;j<22;j++){const a=h(j*3.7+i)*6.283,r=40+80*h(j*5.1),z=g+((h(j*9.3)+t*(.5+h(j)))%1)*620;Fp.ray([o.x+Math.cos(a)*r,o.y+Math.sin(a)*r,z],[o.x+Math.cos(a)*r,o.y+Math.sin(a)*r,z+34],1.8,k*.9,1.2);}},RB[i%7],{x,y:z-10,life:9,id:i},t0);
   const l=S.point(new THREE.Color(RB[i%7]).lerp(new THREE.Color(1,1,1),.35).getHex(),0,200,x*.86,260,z*.86+150);l.t0=t0;(S.PL=S.PL||[]).push(l);}
  S.fxo(X.motes,'#ffe0a0',{n:260,B:500,s:.9,vz:70,life:9,fire:1},-2);S.dir(0x5060ff,1.4,0,.5,-1);S.dir(0xffe8d8,1.1,.1,.5,1);gems(S,150,{t0:-1,s:8,at:(i,u)=>[(h(i)-.5)*1900,900-((h(i*3)*900+u*260)%900),(h(i*5)-.7)*1300+200]});
 },frame(S,t){for(const l of S.PL)l.intensity=t<l.t0?0:40000*(5.5+12*Math.exp(-(t-l.t0)*5));const k=ss(0,F(48),t);cam(S,[L(-140,60,k),L(70,190,k),L(330,860,k)],[0,L(190,235,k),L(-520,-420,k)],L(44,46,k),{hand:.8,hit:[[F(2),2,.2],[F(14),1.2,.2]],sunK:.0,fogN:600,fogF:3600,fogC:0x0a0a1c,ap:2,fd:L(850,1350,k),roll:L(.05,0,k)});S.marks={c:S.abs(0,260,-520)};}};
// ---- n5: 空中戦。フェニックス 対 ゼウス
SHOTS.n5={map:'papas_real',weather:'night',at:[6500,11800],n:48,clear:1300,sh:900,async setup(S){
  const A=S.a=await S.actor('phoenix_ssr',{scale:290,x:-400,y:520,yaw:1.0,env:.9,em:.5}),B=S.b=await S.actor('zeus_ssr',{scale:240,x:400,y:470,yaw:-1.0,env:1,em:.25});A.fly=B.fly=true;A.ev=[[F(2),'sp',1.4],[F(26),'roar',1.2]];B.ev=[[F(6),'sp',1.4],[F(28),'sp',1.2]];
  A.drive=(a,t)=>{a.x=-400+50*Math.sin(t*2)-90*ss(F(30),F(38),t);a.y=520+40*Math.sin(t*3)+40*ss(F(28),F(40),t);a.roll=.12*Math.sin(t*2.4);};B.drive=(a,t)=>{a.x=400-40*Math.sin(t*2.2);a.y=470+30*Math.sin(t*2.6+1);};
  S.fxo(X.beam,'#ff50c8',{p:[-270,60,690],q:[0,60,690],r:26,life:F(19),id:1,heat:1.1},F(11));
  S.fxo((o,t,put,g,Fp)=>{const T=Math.floor(t*24),p=[S.ox+290,S.oz+60,S.oy+740],q=[S.ox,S.oz+60,S.oy+690];for(let j=0;j<3;j++)X.bolt(Fp,p,q,T*17+j*31,j?5:10,1,70,1);for(let j=0;j<3;j++){const a=h(T*3+j)*6.28;X.bolt(Fp,[p[0]+60,p[1],p[2]-60],[p[0]+60+Math.cos(a)*300,p[1]+120*Math.sin(a*3),p[2]+Math.sin(a)*260],T*5+j*13,4,.85,70,1);}},'#ffe060',{life:F(19)},F(11));
  S.c=S.fxo(X.clash,'#e0d8ff',{x:0,y:60,z:690,R:56,life:F(19)},F(12));
  S.fxo((o,t,put,g,Fp)=>{const T=Math.floor(t*12);for(let j=0;j<3;j++){const a=(j-1)*620+h(T*2.3+j*4)*200;X.bolt(Fp,[S.ox+a,S.oz-700,S.oy+2300],[S.ox+a*1.2,S.oz-800,S.oy+20],T*7+j*23,13,Math.exp(-((t*12)%1)*1.5),150);}},'#ffe27a',{life:F(18)},F(30));
  S.fxo((o,t,put,g,Fp)=>{const u=t/.6;if(u>1)return;const c=[S.ox,S.oz+60,S.oy+690];for(let k=0;k<2;k++)Fp.shell({kind:'ball',o:c,r:(120+1000*Math.pow(u,.5))*(1-k*.25),tile:[5,3],flow:[.5,1],base:.04,rim:.9,rimPow:2.4,heat:.95,cut:[.2+.6*u,.25],near:30,a:1-u});for(let i=0;i<110;i++){const a=h(i)*6.283,e=h(i*3)*2-1,v=1000*(.4+h(i*5))*(1-Math.exp(-t*3)),d=[Math.cos(a)*Math.sqrt(1-e*e),Math.sin(a)*Math.sqrt(1-e*e),e];Fp.ray(c.map((x,k)=>x+d[k]*v),c.map((x,k)=>x+d[k]*v*.86),5*(1-u),1-u,1.3);}},'#ffa0f0',{life:1},F(30));
  S.fxo(X.motes,'#ff90e0',{n:220,B:500,s:1.2,vz:120,vx:-60,life:9},-2);S.fxo(X.motes,'#ffe080',{n:200,B:500,s:1.1,vz:120,vx:60,life:9,id:9},-2);
  S.l=S.point(0xffe8f8,0,400,0,690,160);S.dir(0xff80d0,4,-.9,.3,-.8);S.dir(0x60b0ff,4,.9,.4,-.8);S.dir(0xffe8d8,1.7,0,.3,1);
 },frame(S,t){const f=t*24;S.l.intensity=160000*(f>=12&&f<30?6+3*n1(t*40,3):f>=30?22*Math.exp(-(f-30)/6):0);const k=ss(0,F(48),t),an=L(-.6,.5,k),R=L(880,960,k);cam(S,[Math.sin(an)*R,L(430,690,k),Math.cos(an)*R],[0,L(640,670,k),0],L(46,44,k),{hand:1.5,hit:[[F(12),2.2,.25],[F(30),3.4,.35]],sunK:.7,sunDir:[0,.3,-1],fogN:1500,fogF:7500,ap:2,fd:R,roll:L(-.16,.12,k)});S.marks={c:S.abs(0,690,60)};}};
// ---- v1..v6: 六つの戦場を駆ける(各8コマ)。走る1体を、前へ逃げるカメラで
const VS=[['v1','wild_real',null,[5200,6400],3.14,'spark',160,1.6],['v2','kaurea_real',null,[12869,7470],3.6,'fire',165,1.4],['v3','papas_real','aurora',[6500,11800],-.94,'zan',160,1.8],['v4','palepale_real','rain',[12600,12200],-2.1,'narga',165,1.6],['v5','toble_real','sunset',[9000,6200],-.5,'centaur',165,1.5],['v6','mandy_real','sunset',[8300,9000],.9,'dullahan',165,1.5]];
for(const [id,map,weather,at,a,key,sc,lk] of VS)SHOTS[id]={map,weather,at,n:8,clear:700,sh:900,async setup(S){const ux=Math.cos(a),uz=Math.sin(a);S.u=[ux,uz];const m=S.m=await S.actor(key,{scale:sc,yaw:Math.atan2(ux,uz),speed:6,env:.9,detail:key==='fire'?'scale':'skin'});m.drive=(q,t)=>{const d=(t-F(4))*950;q.x=ux*d;q.z=uz*d;};
   S.fxo(X.motes,id==='v2'?'#ff7a20':'#ffffff',{n:70,B:400,s:.6,vz:-40,vx:60,life:9,fire:id==='v2'?1:0},-1);S.fxo(X.dust,id==='v3'?'#e8f4ff':'#c8a880',{x:0,y:0,R:70,s:34,n:140,L:.7,trail:1.2,up:50,den:.5,life:4,px:t=>ux*(t-1-F(4))*950,py:t=>uz*(t-1-F(4))*950},-1);
   S.k=S.point(0xffe8d0,lk,300,0,200,0);S.dir(0xffb070,2.6,-uz-ux*.6,.4,ux-uz*.6);S.dir(0x80a8ff,2,uz-ux*.5,.5,-ux-uz*.5);},
  frame(S,t){const k=t/F(8),d=(t-F(4))*950,[ux,uz]=S.u,r=L(560,400,k),sd=L(-190,140,k),x=ux*d,z=uz*d,g=S.gy(x,z)-S.oy;S.k.position.copy(S.abs(x+ux*230-uz*120,g+230,z+uz*230+ux*120));S.k.intensity=S.k.distanceE||90000*lk;cam(S,[x+ux*r-uz*sd,g+L(60,95,k),z+uz*r+ux*sd],[x-uz*20,g+L(158,152,k),z+ux*20],50,{hand:2.2,hit:[[0,.8,.2]],roll:L(-.16,.10,k),fogN:1400,fogF:7500,ap:3,fd:r,sunK:1.1});}};
SHOTS.s11.n=132;
