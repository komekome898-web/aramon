// 映画用の効果(ゲームの部品 put / F.ray / F.shell / F.shard を組み合わせる)。座標はゲームの向き(x, y=奥行き, z=高さ)
const h=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);},cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,ss=(a,b,t)=>{t=cl((t-a)/(b-a));return t*t*(3-2*t);};
// 爆発: 火の玉が膨らみ、芯が冷えて煙へ変わる。o.R=大きさ
export function boom(o,t,put,g,F){const R=o.R||200,n=o.n||260,sp=o.sp||1;t*=sp;const z0=o.z||g;
  for(let i=0;i<n;i++){const a=h(i*2.9+o.id),b=h(i*7.7+o.id),c=h(i*4.3+o.id),th=i*2.39996,e=1-Math.exp(-t*(5+3*b)),up=Math.pow(a,.75)*(o.up||1.1);
    const lob=1+.45*Math.sin(th*3+o.id)*Math.sin(up*5+o.id*2),rr=R*(.15+.85*Math.sqrt(b))*e*lob*Math.sqrt(Math.max(.05,1-up*up*.5));
    const hz=R*up*e*lob+R*.55*t*(.3+c)*(o.rise||1);const s=R*(.13+.20*c)*(.35+.75*e+.30*t);
    const heat=(2.1-1.5*b*(.5+.5*a)-.5*c)*Math.exp(-t*(1.3+2.0*c)/(o.burn||1));put(o.x+Math.cos(th)*rr,o.y+Math.sin(th)*rr,z0+s*.3+hz,s,i*.53+o.id,heat,cl(t/.02)*(1-ss((o.end||2.2)*.55,o.end||2.2,t))*.95,cl(t*.45));}
  for(let i=0;i<(o.sparks??120);i++){const a=h(i*3.7+o.id),b=h(i*5.1+o.id),c=h(i*9.1+o.id),th=a*6.283,v=R*(3+7*b),L=.35+1.1*c;if(t>L)continue;
    const q=(u)=>{const d=(1-Math.exp(-u*1.6))/1.6*v,w=v*(.3+1.1*c);return[o.x+Math.cos(th)*d,o.y+Math.sin(th)*d,Math.max(z0+2,z0+R*.2+w*u*.8-R*3.2*u*u)];};F.streak(q(t),q(Math.max(0,t-.028)),R*.006*(1.2-t/L),1-t/L*.6,1.15*(1-t/L*.6));}
}
// 煙・土ぼこりの帯(冷たい煙)
export function dust(o,t,put,g){const n=o.n||120,L=o.L||1.2;for(let i=0;i<n;i++){const a=h(i*3.3+o.id),b=h(i*6.1+o.id),c=h(i*8.7+o.id),born=(o.trail?c*o.trail:0),u=(t-born)/(L*(.6+.8*b));if(u<0||u>1)continue;const th=a*6.283,r=(o.R||100)*(.25+Math.pow(u,.5)*(.5+b));
  const px=(o.px?o.px(born):0),py=(o.py?o.py(born):0);const s=(o.s||40)*(.5+c)*(.6+1.6*u);put(o.x+px+Math.cos(th)*r*(o.ax||1),o.y+py+Math.sin(th)*r,g+s*.35+(o.up||60)*u*(.3+b),s,i*.41+o.id,(o.heat??.42)*(1-.35*u),cl(u*9)*(1-u*u)*(o.den??.55),.15+u*.7);}}
// 舞う火の粉・光の粒(カメラのまわり)
export function motes(o,t,put,g,F){const n=o.n||140,B=o.B||500;const c=F.cam;for(let i=0;i<n;i++){const a=h(i*3.1+o.id),b=h(i*5.3+o.id),d=h(i*7.9+o.id),w=(x,p)=>((x%p)+p)%p;
  const P=(t)=>{const X=a*B*2+(o.vx||20)*t*(.5+d)+Math.sin(t*2+i)*12,Y=b*B*2+(o.vy||10)*t*(.5+a)+Math.cos(t*1.7+i*2)*12,Z=d*B*1.4+(o.vz??90)*t*(.4+b);return[X,Y,Z];};
  const p=P(t),q=P(t-Math.max(F.dt,.004));const x=w(p[0]-c.x,B*2)-B,y=w(p[1]-c.y,B*2)-B,z=w(p[2]-c.z,B*1.4)-B*.7;if(x*x+y*y+z*z<(o.near||110)**2)continue;const A=[c.x+x,c.y+y,c.z+z],tw=.4+.6*Math.abs(Math.sin(t*(5+6*d)+i));F.streak(A,[A[0]-(p[0]-q[0]),A[1]-(p[1]-q[1]),A[2]-(p[2]-q[2])],(o.s||1.1)*(.4+1.2*b*b),tw,o.heat||.8);}}
// 枝分かれする稲妻 p→q。k=太さ
export function bolt(F,p,q,seed,k,al,jag,depth=0){const n=depth?9:42;let pts=[p];const m=(a,b,t)=>a+(b-a)*t;
  for(let i=1;i<=n;i++){const t=i/n,e=i===n?0:jag*(depth?.5:1);pts.push([0,1,2].map(a=>m(p[a],q[a],t)+((h(seed+Math.floor(i/(depth?4:5))*3.1+a*7.7)-.5)*.95+(h(seed*1.3+i*2.3+a*5.1)-.5)*.75)*e*(a===2?.35:1)));}
  for(let i=1;i<pts.length;i++){F.ray(pts[i-1],pts[i],k*(1-.35*i/n),al,1.4);if(!depth)F.ray(pts[i-1],pts[i],k*4.2,al*.22,.6);}
  if(depth<2)for(let b=0;b<(depth?2:7);b++){const i=2+Math.floor(h(seed+b*9.7)*(n-4)),o=pts[i],L=jag*(1.2+2.2*h(seed+b*3.3))*(depth?.5:1.2),th=h(seed+b*5.9)*6.283;bolt(F,o,[o[0]+Math.cos(th)*L,o[1]+Math.sin(th)*L,o[2]-L*(.5+h(seed+b))],seed*1.7+b*13,k*.45,al*.8,jag*.45,depth+1);}
}
// 光の奔流 p→q(両者の技のぶつかり合い)
export function beam(o,t,put,g,F){const p=o.p,q=o.q,k=cl(t/(o.grow||.18)),d=[0,1,2].map(i=>(q[i]-p[i])),L=Math.hypot(...d)*k,n=d.map(e=>e/Math.hypot(...d));if(L<5)return;
  const s=[-n[1],n[0],0],m=Math.hypot(...s)||1,S=s.map(e=>e/m),U=[S[1]*n[2]-S[2]*n[1],S[2]*n[0]-S[0]*n[2],S[0]*n[1]-S[1]*n[0]],r=(o.r||34)*(1+.10*Math.sin(t*47)+.06*Math.sin(t*83)),at=(x,a=0,b=0)=>[0,1,2].map(i=>p[i]+n[i]*x+S[i]*a+U[i]*b);
  const tl=L/300;F.shell({kind:'tube',o:at(0),x:S,y:U,z:n,r0:r*.35,r1:r*1.25,len:L,pow:.4,tile:[3,tl*1.4],flow:[.4,5.5],twist:tl*1.4,base:.28,rim:.75,rimPow:1.3,heat:.8,cut:[.34,.18],ends:[.02,.02],near:30});
  F.shell({kind:'tube',o:at(0),x:S,y:U,z:n,r0:r*.25,r1:r*.8,len:L,pow:.4,tile:[2,tl*1.0],flow:[-.6,8],twist:-tl*2,base:.4,rim:.5,heat:1.05,cut:[.25,.25],ends:[.02,.02],order:1.5,near:30});
  F.ray(at(4),at(L),r*.34,.95,1.15);F.ray(at(4),at(L),r*1.1,.25,.8);
  for(let k2=0;k2<3;k2++)for(let i=0;i<30;i++){const f=(x)=>{const a=x/L*9-t*26+k2*2.094,w=Math.min(1,x/90)*r*1.25;return at(x,Math.cos(a)*w,Math.sin(a)*w);};F.ray(f(L*i/30),f(L*(i+1)/30),2.4,.85,1.2);}
  for(let i=0;i<(o.n||240);i++){const a=h(i*3.3+o.id),b=h(i*7.1+o.id),x=L*((a+t*(2.2+b*1.4))%1),e=i*2.4+t*9,w=r*(.7+.9*b);put(...at(x,Math.cos(e)*w,Math.sin(e)*w),r*(.35+.5*b),i*.7,(o.heat||1.0)*(.75+.5*(1-b)),.55*Math.min(1,x/60),.25);}
}
// ぶつかり合いの玉
export function clash(o,t,put,g,F){const R=o.R*(.2+1.0*ss(0,.7,t))*(1+.06*Math.sin(t*61)),c=[o.x,o.y,o.z],T=Math.floor(t*24);
  F.ray(c,c,R*1.0,.9,1.3);F.ray(c,c,R*2.6,.28,.8);
  F.shell({kind:'ball',o:c,r:R*1.15,tile:[4,2],flow:[.8,1.2],base:.25,rim:.95,rimPow:1.6,heat:1,cut:[.3,.2],near:30});F.shell({kind:'ball',o:c,r:R*1.6,tile:[3,2],flow:[-.9,.7],base:.02,rim:.6,rimPow:2.2,heat:.7,cut:[.42,.2],near:30});
  for(let i=0;i<9;i++){const a=h(T*3.1+i*7)*6.283,b=(h(T*1.7+i*5)-.35)*2,L=R*(1.8+2.6*h(i+T*2)),q=[c[0]+Math.cos(a)*Math.cos(b)*L,c[1]+Math.sin(a)*Math.cos(b)*L,Math.max(g+2,c[2]+Math.sin(b)*L)];bolt(F,c,q,T*13.7+i*31,R*.035,.95,R*.55,1);}
  for(let i=0;i<150;i++){const a=h(i*3.7),b=h(i*5.9),e=h(i*8.3),u=((t*(1.1+b)+a)%1),th=i*2.39996,ph=(b-.4)*2.4,r=R*(1+7*u),v=[Math.cos(th)*Math.cos(ph),Math.sin(th)*Math.cos(ph),Math.sin(ph)];const p=v.map((x,k)=>c[k]+x*r-(k===2?R*4*u*u:0)),q=v.map((x,k)=>c[k]+x*(r-R*.45)-(k===2?R*4*u*u*.9:0));if(p[2]>g)F.ray(p,q,R*.012*(1.3-u),1-u,1.4);}
  for(let k=0;k<3;k++){const u=(t*1.6+k/3)%1;F.shell({kind:'tube',o:[c[0],c[1],g+6],r0:R*(1+6*u),r1:R*(1.15+6.4*u),len:R*.22,tile:[9,.4],flow:[.2,.6],base:.5,rim:.3,heat:.8,cut:[.2+.4*u,.3],ends:[.1,.7],a:(1-u)*.7});}
}
// 刃の軌跡(円弧): 中心 c、向き X/Y の面、角度 a0→a1
export function arc(o,t,put,g,F){const k=cl(t/(o.sw||.09)),f=1-ss(.10,o.life*.95,t);if(k<=0||f<=0)return;const c=[o.x,o.y,o.z];F.bound(...c,o.R);const Z=o.Z,X=o.X,Y=o.Y;const sp=o.span*k;
  for(let j=0;j<3;j++)F.shell({kind:'tube',o:c.map((e,i)=>e+Z[i]*j*o.R*.02),x:X,y:Y,z:Z,r0:o.R*(.90-.05*j),r1:o.R*(1.03-.02*j),len:o.R*.05,taper:1,phi0:o.a0,phi:o.sign*sp,tile:[3,.5],flow:[2,.4],base:.8-.25*j,rim:0,heat:.95-.25*j,cut:[-.2+.6*(1-f)+j*.18,.18],a:f*(1-.25*j),near:15});
  F.shell({kind:'tube',o:c,x:X,y:Y,z:Z,r0:o.R*1.0,r1:o.R*1.05,len:o.R*.03,taper:.9,phi0:o.a0,phi:o.sign*sp,base:1,rim:0,heat:1.35,cut:[-.2,.1],a:f*.9,near:15});}
// 火山の斜面を流れる溶岩。[x,y]=山の中心, Rr=裾の半径, Hh=高さ
export function slope(o,t,put,g,F){for(let b=0;b<9;b++){let a=o.a0+(b-4)*.33+.1*Math.sin(b*9),p=null;const A=a,N=60;for(let i=0;i<=N;i++){const k=i/N*(.40+.26*((b*.618)%1)),r=o.Rr*(o.top+(1-o.top)*k),z=o.Hh*(1-k);const an=A+.05*Math.sin(i*.23+b*5)+.022*Math.sin(i*.61+b*3);const q=[o.x+Math.cos(an)*r*1.02,o.y+Math.sin(an)*r*1.02,o.z+z+14],w=(6+9*k)*(.75+.35*Math.sin(i*.55+b*3-t*5));put(q[0],q[1],q[2]-6,(20+26*k)*(.8+.4*h(i*3.1+b)),i*.37+b*3+t*.4,.70+.30*Math.sin(i*.7-t*8+b)+.45*(1-k),.9,.02);if(p)put((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2-6,(20+26*k)*(.8+.4*h(i*7.1+b)),i*.57+b*3+t*.4,.64+.30*Math.sin(i*.7-t*8+b)+.45*(1-k),.9,.02);p=q;}}}
export function sparks(o,t,put,g,F){const n=o.n||160,v0=o.v||900;for(let i=0;i<n;i++){const a=h(i*3.7+o.id),b=h(i*5.1+o.id),c=h(i*9.1+o.id),L=(o.L||.6)*(.3+c);if(t<=0||t>L)continue;const th=(o.dir||0)+(a-.5)*(o.spread||6.28),el=(b-.25)*(o.el||1.6),v=v0*(.25+c);
  const q=u=>{const d=(1-Math.exp(-u*3))/3*v;return[o.x+Math.cos(th)*Math.cos(el)*d,o.y+Math.sin(th)*Math.cos(el)*d,Math.max(g+1,o.z+Math.sin(el)*d-500*u*u)];};F.streak(q(t),q(Math.max(0,t-(o.tail||.03))),(o.s||1.6)*(1.1-t/L),1,1.35*(1-.6*t/L));}
  if(t>0&&t<.12){const c=[o.x,o.y,o.z];F.ray(c,c,(o.s||1.6)*30*(1-t/.12),1,1.5);}}
// 噴火
export function erupt(o,t,put,g,F){const R=o.R||160;for(let i=0;i<420;i++){const a=h(i*2.7),b=h(i*5.9),c=h(i*8.1),L=1.6+1.6*c,u=((t+a*9)%L)/L,th=b*6.283,sp=R*(.2+.8*h(i*4.4));const lava=i%3===0;
    if(lava){const w=R*(5+6*c),x=Math.cos(th)*sp*u*5,y=Math.sin(th)*sp*u*5,z=w*u*1.3-R*8*u*u;if(z<-R*4)continue;put(o.x+x,o.y+y,o.z+z,R*(.16+.22*b)*(1.2-u*.5),i*.6,1.9-1.2*u,1-u*u,.1+.4*u);}
    else put(o.x+Math.cos(th)*sp*(.6+u*3)+u*u*R*2,o.y+Math.sin(th)*sp*(.6+u*3),o.z+R*(.2+7*u),R*(.5+2.0*u)*(.7+.6*b),i*.4,.95*Math.exp(-u*4)+.05,cl(u*8)*(1-u)*.85,.15+.4*u);}
  for(let i=0;i<220;i++){const a=h(i*3.1+5),b=h(i*6.7+5),c=h(i*7.3+5),L=1.2+1.2*c,u=((t+a*7)%L),th=b*6.283,v=R*(.5+1.6*c),w=R*(6+6*a);const q=u=>[o.x+Math.cos(th)*v*u,o.y+Math.sin(th)*v*u,o.z+w*u-R*6*u*u];F.streak(q(u),q(Math.max(0,u-.05)),R*.024,1,.95*(1-.4*u/L));}}
// 走る氷の柱
export function spikes(o,t,put,g,F){const n=o.n||70,ca=Math.cos(o.angle),sa=Math.sin(o.angle);for(let i=0;i<n;i++){const a=h(i*3.1+o.id),b=h(i*5.9+o.id),c=h(i*9.7+o.id),D=o.range*(i+a)/n,s=(b-.5)*o.width*(.4+.6*D/o.range),x=o.x+ca*D-sa*s,y=o.y+sa*D+ca*s,age=t-D/o.v;if(age<0)continue;const z=ghAt(x,y),gr=age<.09?age/.09*1.2:1.2-.2*cl((age-.09)/.12),big=(o.s||110)*(.35+1.1*c*c+.35*D/o.range);
    for(let k=0;k<4;k++){const q=k*2.1+a*6,tl=k?.35+.35*h(k+i):.12+(b-.5)*.3,L=k?big*(.35+.35*h(k*3+i)):big,d=[ca*.35+Math.cos(q)*tl,sa*.35+Math.sin(q)*tl,1],m=Math.hypot(...d);F.shard([x+Math.cos(q)*(k?16:0),y+Math.sin(q)*(k?16:0),z-8],d.map(e=>e/m),(k?.10:.15)*L,L*gr,k+a*3,1,.05+.6*Math.exp(-age*6),1);}
    if(age<.5)for(let k=0;k<3;k++)put(x+(h(k+i)-.5)*90,y+(h(k*3+i)-.5)*90,z+20+120*age,34+140*age,k+i*.3,.75,.5*(1-age/.5),.2+age);}}
