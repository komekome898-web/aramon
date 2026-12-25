const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,L=(a,b,t)=>a+(b-a)*t,ss=(a,b,t)=>{t=cl((t-a)/(b-a));return t*t*(3-2*t);},ex=(f,a,d)=>f<a?0:Math.exp(-(f-a)/d),oq=t=>1-Math.pow(1-cl(t),4);
const h=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
export const ORDER=[['s01',36],['s02',48],['s03',30],['s04',24],['s05',30],['s06',24],['s07',24],['m1',4],['m2',4],['m3',4],['m4',4],['m5',4],['m6',4],['s09',24],['s10',36],['s11',60]];
const shock=(m,f,a,sp,k)=>m&&f>=a&&f<a+16?[m[0],m[1],(f-a)*sp+.02,k*Math.exp(-(f-a)/6)]:null;
export const LOOK={
 s01:(f,m)=>({exp:L(.9,1.25,ss(4,30,f)),fade:ss(-1,7,f),bloom:.10,streak:.07,stC:[1,.5,.25],vig:.95,sh:[-.02,.01,.05],hi:[.06,.015,-.05],hz:.0006*ss(12,30,f),rad:f>31?[.45,.5,.10*(f-31)/4]:null,flash:ex(f,35,1)*.0}),
 s02:(f,m)=>({exp:1.35,bloom:.11,streak:.10,stC:[1,.55,.3],rays:.12,rayC:m.v&&m.v[2]<1?m.v:null,flash:.75*ex(f,0,2.2),flashC:[3,1.5,.6],hz:.0009,rad:f<5?[.5,.6,.16*(1-f/5)]:null,sh:[-.03,.015,.075],hi:[.07,.02,-.05]}),
 s03:(f,m)=>({exp:1.05+.5*(ex(f,8,3)+ex(f,15,3)+ex(f,21,3)),bloom:.09,streak:.06,stC:[1,.7,.5],flash:.55*ex(f,0,1.6),flashC:[2.5,1.4,.7],sh:[-.045,.012,.075],hi:[.08,.02,-.06],con:1.12,rad:f>=21&&f<27?[.7,.5,.05*(27-f)/6]:null}),
 s04:(f,m)=>({exp:1.0+.7*ex(f,9,1.6),bloom:.10,streak:.16,stC:[.4,.75,1],flash:.5*ex(f,9,1.1),con:1.18,sat:1.0,sh:[-.05,.02,.06],hi:[.05,.04,.0],ca:.004+.016*ex(f,9,4),shock:shock(m.c,f,9,.055,.05),rad:f<7?[1.1,.5,.10*(1-f/7)]:null}),
 s05:(f,m)=>({exp:.95+.8*ex(f,12,3),bloom:.08,streak:.09,stC:[1,.75,.4],flash:.6*ex(f,12,1.2),flashC:[3,2,1],con:1.2,sh:[-.03,.015,.075],hi:[.06,.02,-.05],ca:.004+.02*ex(f,12,5),shock:shock(m.c,f,12,.075,.07),rad:f>=12&&f<20?[.5,.35,.12*(1-(f-12)/8)]:null}),
 s06:(f,m)=>({exp:1.1,bloom:.08,streak:.10,con:1.15,sh:[-.05,.02,.08],hi:[-.01,.03,.03],ca:.004+.012*ex(f,3,5),rad:m.c&&f>=3?[m.c[0],m.c[1],.055]:null,flash:.4*ex(f,0,1.4)*1,flashC:[.8,1.6,2.6]}),
 s07:(f,m)=>({exp:1.2+.25*Math.min(1,[2,6,10,12,15,17,19].reduce((a,k)=>a+ex(f,k,1.4),0)),bloom:.11,streak:.17,stC:[.75,.8,1],con:1.12,sh:[-.02,.0,.08],hi:[.05,.03,-.02],flash:Math.min(.5,[2,6,10,12,15,17,19].reduce((a,k)=>a+(k===19?.20:.06)*ex(f,k,.55),0)),flashC:[1.1,1.15,1.5],ca:.004+.008*ex(f,12,4)}),
 s09:(f,m)=>({exp:1.12,bloom:.09,streak:.08,stC:[1,.6,.35],dof:[395,15,.02,11],con:1.14,sh:[-.03,.02,.08],hi:[.07,.02,-.05],lift:[0,0,0],vig:.95}),
 s10:(f,m)=>({exp:L(1.15,.85,ss(9,14,f))+1.8*ss(27,35,f),bloom:.10+.12*ss(24,35,f),streak:.20,stC:[.8,.8,1],rays:.35,rayC:f>8?m.c:null,con:1.12,ca:.004+.02*ex(f,9,4)+.02*ss(26,35,f),shock:shock(m.c,f,9,.06,.06),rad:m.c&&f>24?[m.c[0],m.c[1],.16*ss(24,35,f)]:f>=9&&f<15?[.5,.5,.10*(1-(f-9)/6)]:null,flash:.32*ex(f,9,.9)+.95*ss(30.5,35,f),flashC:[4,3.6,3.2]}),
 s11:(f,m)=>({exp:1.12,bloom:.09,streak:.10+.12*ex(f,0,8),stC:[.9,.75,.55],flash:Math.min(1,1.25*ex(f,0,2.1)),flashC:[4,3.4,2.8],shock:shock(m.c,f,1,.07,.05),ca:.0035+.018*ex(f,0,5),con:1.12,sh:[-.03,.012,.07],hi:[.06,.02,-.04],rays:.22,rayC:m.c,fade:1-ss(123,131,f),ovg:1.5}),
};
for(const [k,c] of [['m1',[1.6,.3,2]],['m2',[.4,1,2.4]],['m3',[.3,1.4,2.4]],['m4',[2.4,1.6,.4]],['m5',[.6,2,.6]],['m6',[2,1,2.4]]])LOOK[k]=(f,m)=>({exp:k==='m1'?1.9:k==='m3'?1.45:1.2,bloom:.09,streak:.14,con:1.15,flash:.16*ex(f,0,.8),flashC:c,ca:.006,ovd:680,ovg:1.35,rad:f===0?[.5,.5,.10]:f===3?[.5,.5,.06]:null});
const NAME={m1:['ジョーカー','JOKER','#ff3a5c'],m2:['タマモノマエ','TAMAMONOMAE','#38b6ff'],m3:['ペルセポネ','PERSEPHONE','#38ffe6'],m4:['ライガー','LIGER','#ffc21a'],m5:['ナーガ','NAGA','#a64dff'],m6:['フェニックス','PHOENIX','#ff7be8']};
function track(g,s,x,y,sp,fn){g.textAlign='center';g.textBaseline='middle';const ch=[...s],w=ch.map(c=>g.measureText(c).width),T=w.reduce((a,b)=>a+b,0)+sp*(ch.length-1);let q=x-T/2;ch.forEach((c,i)=>{fn(c,q+w[i]/2,y,i,ch.length);q+=w[i]+sp;});return T;}
export function overlay(g,W,H,shot,f,m){const u=W/1920;g.save();
 if(shot==='s02'&&f>=5){{const q=g.createLinearGradient(0,H*.6,0,H);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,`rgba(0,0,0,${.80*ss(4,12,f)})`);g.fillStyle=q;g.fillRect(0,0,W,H);}const a=ss(5,12,f)*(1-ss(43,48,f));g.font=`${92*u}px Mincho`;const sp=(20+f*.42)*u,y=H*.80;
   const gr=g.createLinearGradient(0,y-50*u,0,y+50*u);gr.addColorStop(0,'#fff6e6');gr.addColorStop(.55,'#ffd9a0');gr.addColorStop(1,'#d98a4a');
   track(g,'喰うか、喰われるか。',W/2+16*u,y,sp,(c,x,yy,i,n)=>{const k=ss(5+i*.8,12+i*.8,f);if(k<=0)return;g.save();g.globalAlpha=k*(1-ss(43,47,f));g.translate(x,yy);g.scale(L(1.5,1,k),L(1.5,1,k));g.shadowColor='rgba(0,0,0,.9)';g.shadowBlur=30*u;g.fillStyle=gr;g.translate(0,-yy);g.fillText(c,0,yy);g.restore();});}
 if(NAME[shot]){const [ja,en,c]=NAME[shot];const k=f/4;g.translate(W/2,H*.50);g.transform(1,0,-.18,1,0,0);let s=360*u;g.font=`${s}px Dela`;const w=g.measureText(ja).width;s*=Math.min(1.25,W*1.02/w);g.font=`${s}px Dela`;g.textAlign='center';g.textBaseline='middle';const z=L(1.0,1.10,k);g.scale(z,z);
   g.fillStyle=c;g.globalAlpha=.95;g.fillText(ja,0,0);g.globalAlpha=.9;g.lineWidth=3*u;g.strokeStyle='#fff';g.strokeText(ja,14*u,-10*u);}
 if(shot==='s11'){{const q=g.createLinearGradient(0,H*.58,0,H);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,`rgba(0,0,0,${.7*ss(12,24,f)})`);g.fillStyle=q;g.fillRect(0,0,W,H);}const y1=H*.745,y2=H*.885;const a=ss(17,27,f);
   if(a>0){g.font=`${70*u}px Mincho`;const gr=g.createLinearGradient(0,y1-38*u,0,y1+38*u);gr.addColorStop(0,'#ffffff');gr.addColorStop(1,'#ffcf8a');track(g,'最後の一体になれ。',W/2+14*u,y1,(26+(f-17)*.16)*u,(c,x,y,i)=>{const k=ss(16+i*.6,23+i*.6,f);if(k<=0)return;g.save();g.globalAlpha=k;g.translate(x,0);const q=L(1.45,1,k);g.translate(0,y);g.scale(q,q);g.translate(0,-y);g.shadowColor='rgba(0,0,0,.95)';g.shadowBlur=20*u;g.fillStyle=gr;g.fillText(c,0,y);g.restore();});}
   const b=ss(26,33,f);if(b>0){g.globalAlpha=b;const w=640*u*oq((f-26)/12);g.shadowColor='rgba(0,0,0,.95)';g.shadowBlur=14*u;const lg=g.createLinearGradient(W/2-w,0,W/2+w,0);lg.addColorStop(0,'rgba(255,190,90,0)');lg.addColorStop(.5,'rgba(255,220,160,1)');lg.addColorStop(1,'rgba(255,190,90,0)');g.fillStyle=lg;g.fillRect(W/2-w,H*.815,w*2,2.5*u);
     g.fillStyle='#fff';g.textBaseline='middle';g.font=`${46*u}px Dela, DelaL`;track(g,'ブラウザで今すぐ無料プレイ',W/2,y2-20*u,9*u,(c,x,y)=>g.fillText(c,x,y));g.font=`${46*u}px Url`;g.fillStyle='#ffdca8';track(g,'komekome898-web.github.io/aramon',W/2,y2+40*u,3.5*u,(c,x,y)=>g.fillText(c,x,y));}}
 g.restore();}
function flare(g,W,H,p,k,c,ghost=1,len=1){if(!p||k<=.01||p[2]>1)return;const x=p[0]*W,y=(1-p[1])*H,R=(r,a,X=x,Y=y,sx=1)=>{g.save();g.translate(X,Y);g.scale(sx,1);const q=g.createRadialGradient(0,0,0,0,0,r);q.addColorStop(0,`rgba(${c},${a})`);q.addColorStop(.25,`rgba(${c},${a*.35})`);q.addColorStop(1,`rgba(${c},0)`);g.fillStyle=q;g.beginPath();g.arc(0,0,r,0,7);g.fill();g.restore();};
  R(H*.10*k,1);R(H*.45*k,.28);R(H*.012*Math.sqrt(k)+1,1,x,y,W*.055*len);R(H*.035*k,.35,x,y,W*.012*len);
  if(ghost)for(const [t,r,a] of [[.35,.035,.16],[.62,.02,.22],[1.35,.06,.10],[1.7,.028,.18],[2.05,.10,.07]])R(H*r*(.6+k*.5),a*k*ghost,W/2+(x-W/2)*(1-t),H/2+(y-H/2)*(1-t));}
export function flares(g,W,H,shot,f,m){
 if(shot==='s02')flare(g,W,H,m.v,.55+.1*h(f),'255,120,50',.8,1);
 if(shot==='s04'&&f>=9)flare(g,W,H,m.c,1.5*ex(f,9,3.2),'170,225,255',1,1.3);
 if(shot==='s06'&&f>=3)flare(g,W,H,m.c,.55+.15*h(f)+.7*ex(f,3,3),'110,200,255',1,1);
 if(shot==='s09'){const k=Math.max(0,1-Math.abs(f-14)/5);flare(g,W,H,m.g,.95*k*k,'255,236,205',.7,1.2);if(k>0&&m.g){const x=m.g[0]*W,y=(1-m.g[1])*H;g.save();g.translate(x,y);g.rotate(.4+f*.03);for(let i=0;i<4;i++){g.rotate(Math.PI/2);const q=g.createLinearGradient(0,0,H*.22*k,0);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(1,'rgba(255,230,190,0)');g.fillStyle=q;g.beginPath();g.moveTo(0,-2.5*W/960);g.lineTo(H*.22*k,0);g.lineTo(0,2.5*W/960);g.fill();}g.restore();}}
 if(shot==='s10'&&f>=8)flare(g,W,H,m.c,.6+.12*h(f*3)+1.2*ex(f,9,3)+1.3*ss(24,35,f),'255,225,200',1,1.4);
 if(shot==='s11'||TITLES.has(shot)){flare(g,W,H,m.c,1.7*ex(f,0,4),'255,220,170',.6,1.5);if(m.sw&&f>10&&f<34)flare(g,W,H,m.sw,.75*Math.sin(ss(10,34,f)*Math.PI),'255,232,190',.6,1.3);}
}
// ===== 探検PV =====
const AM={sh:[-.03,.012,.07],hi:[.07,.02,-.05]},CO={sh:[-.045,.01,.08],hi:[-.01,.02,.03]},GR={sh:[-.03,.03,.03],hi:[.03,.03,-.04]};
Object.assign(LOOK,{
 e1b:(f,m)=>LOOK.e1(f*6/7,m),
 e1:(f,m)=>({exp:L(1.0,1.55,ss(0,30,f)),fade:ss(-1,14,f),bloom:.10,streak:.05,stC:[1,.7,.4],rays:.22,rayC:m.c&&m.c[2]<1?m.c:null,con:1.10,vig:.7,sat:1.12,...AM}),
 e3:(f,m)=>({exp:1.4+.4*ex(f,10,3),bloom:.08,streak:.05,con:1.12,sat:1.1,vig:.7,ca:.004+.016*ex(f,10,5),shock:shock(m.c,f,10,.07,.05),rad:f>=10&&f<18?[.5,.6,.10*(1-(f-10)/8)]:null,flash:.25*ex(f,10,1.3),flashC:[3,2.2,1.2],...AM}),
 k1:(f,m)=>({exp:1.45,bloom:.09,streak:.06,con:1.12,sat:1.1,vig:.7,ca:.004+.01*ex(f,2,5),rad:f>=2&&f<14?[.5,.4,.05*(1-(f-2)/12)]:null,...AM}),
 k2:(f,m)=>({exp:1.25,bloom:.10,streak:.08,stC:[.5,.8,1],con:1.14,sat:1.08,vig:.7,ca:.004+.014*ex(f,26,4),rad:f>=26&&f<34?[.5,.4,.08*(1-(f-26)/8)]:null,flash:.2*ex(f,26,1.2)+.2*ex(f,0,1.4),flashC:[1.8,2.2,3],...CO}),
 k3:(f,m)=>({exp:1.55+.5*ex(f,22,4),bloom:.10,streak:.09,stC:[1,.55,.3],con:1.12,vig:.7,ca:.004+.014*ex(f,22,5),shock:shock(m.c,f,22,.06,.05),flash:.35*ex(f,22,1.4)+.2*ex(f,0,1.4),flashC:[3,1.5,.6],hz:.0007*ss(20,28,f),...AM}),
 k4:(f,m)=>({exp:1.6+.6*ex(f,24,3),bloom:.10,streak:.10,stC:[.6,1,.5],con:1.12,sat:1.1,vig:.7,ca:.004+.016*ex(f,24,4)+.012*ex(f,28,4),flash:.30*ex(f,24,1.1)+.18*ex(f,28,1)+.2*ex(f,0,1.4),flashC:[1.8,3,1.4],rad:f>=24&&f<31?[.5,.4,.08*(1-(f-24)/7)]:null,...GR}),
 e4:(f,m)=>({exp:1.45+.3*ex(f,14,5),bloom:.10,streak:.10,stC:[1,.55,.35],rays:.15,rayC:m.c,con:1.13,vig:.75,sat:1.08,ca:.004+.012*ex(f,14,5),flash:.45*ex(f,0,1.8),flashC:[3,1.8,.8],rad:f>=14&&f<24?[.5,.45,.06*(1-(f-14)/10)]:null,...AM}),
 c1:(f,m)=>({exp:1.35+.35*[6,14,24,34].reduce((s,q)=>s+ex(f,q,2.6),0),bloom:.09,streak:.07,stC:[1,.7,.5],con:1.13,vig:.75,flash:.35*ex(f,0,1.4)+.12*[6,14,24,34].reduce((s,q)=>s+ex(f,q,1),0),flashC:[3,1.8,.8],...AM}),
 x2:(f,m)=>({exp:1.55+.5*ex(f,26,6),bloom:.15,streak:.16,stC:[.8,.6,1],con:1.14,sat:1.15,vig:.75,fade:ss(-1,6,f),ca:.004+.02*ex(f,26,5),shock:shock(m.c,f,26,.07,.07),flash:.5*ex(f,26,1.4),flashC:[2.2,1.6,3],rad:f>=26&&f<36?[.5,.45,.10*(1-(f-26)/10)]:null,...CO}),
 q1:(f,m)=>({exp:1.3,bloom:.09,streak:.08,stC:[1,.6,.35],con:1.12,vig:.95,fade:ss(-1,3,f),...AM}),
 z1:(f,m)=>({exp:1.4+.3*ex(f,12,4)+1.5*ss(28,36,f),bloom:.10+.1*ss(26,36,f),streak:.12,stC:[1,.7,.5],con:1.13,vig:.8,ca:.004+.014*ex(f,12,4)+.02*ss(26,36,f),rad:f>22?[.5,.45,.13*ss(22,36,f)]:f<6?[.5,.5,.10*(1-f/6)]:null,flash:.3*ex(f,0,1.3)+.2*ex(f,12,1.2)+.95*ss(31,36,f),flashC:[4,3.5,2.9],...AM}),
 t1:(f,m)=>({...LOOK.s11(f,m)}),
});
for(const [k,c] of [['g1',[3,2.2,1]],['g2',[1.4,2.2,3]],['g3',[3,1.3,.5]],['g4',[1.4,3,1]]])LOOK[k]=(f,m)=>({exp:1.25+.5*ex(f,0,3),bloom:.10,streak:.12,stC:c.map(x=>x/3),con:1.12,sat:1.12,vig:.7,ca:.004+.012*ex(f,0,4),flash:.5*ex(f,0,1.5),flashC:c,rad:f<4?[.5,.5,.12*(1-f/4)]:f>21?[.5,.5,.04*(f-21)]:null});
// ===== 60秒・90秒版 =====
const sum=(a,f,d)=>a.reduce((s,[q,k])=>s+(k||1)*ex(f,q,d),0);
Object.assign(LOOK,{
 n0:(f,m)=>({exp:L(.9,1.5,ss(0,30,f)),fade:ss(-1,9,f),bloom:.12,streak:.12+.2*ss(30,46,f),stC:[1,.7,.4],rays:.35*ss(28,46,f),rayC:m.c,con:1.12,vig:.95,flash:.9*ss(43,48,f)**3,flashC:[3,1.8,1],sh:[-.03,.01,.06],hi:[.07,.02,-.05]}),
 n3:(f,m)=>({exp:1.1+.5*sum([[2,.6],[12,1],[22,1.4]],f,2.5)+.5*ss(38,48,f),bloom:.10+.07*ss(30,48,f),streak:.18,stC:[.9,.8,1],rays:.25+.35*ss(22,46,f),rayC:m.c,con:1.12,ca:.004+.016*sum([[2,.5],[12,.8],[22,1.4]],f,3),shock:shock(m.c,f,22,.07,.07)||shock(m.c,f,12,.05,.03),rad:m.c&&f>30?[m.c[0],m.c[1],.14*ss(30,46,f)]:null,flash:.95*ss(41,47,f)**2,flashC:[3.4,3,3.4],sat:1.12}),
 n1:(f,m)=>({exp:1.35+.3*ex(f,26,4),bloom:.09,streak:.10,stC:[1,.6,.35],rays:.10,rayC:m.c,con:1.13,sh:[-.03,.012,.075],hi:[.07,.02,-.05],flash:.22*ex(f,26,1.4)+.35*ex(f,0,1.6),flashC:[3,1.8,.8],ca:.004+.012*ex(f,26,4),rad:f>=26&&f<32?[.5,.4,.08*(1-(f-26)/6)]:null}),
 n2:(f,m)=>({exp:1.0+.4*ex(f,2,5),bloom:.12,streak:.18,stC:[.9,.7,1],con:1.12,sat:1.12,flash:.75*ex(f,0,2),flashC:[3,2.8,3.2],ca:.004+.01*ex(f,2,5),lift:[.0,.0,.004]}),
 n5:(f,m)=>({exp:1.05+.35*ex(f,30,5)+.15*ex(f,12,4),bloom:.10,streak:.18,stC:[.8,.8,1],con:1.14,ca:.004+.02*ex(f,30,5)+.01*ex(f,12,4),shock:shock(m.c,f,30,.07,.07),flash:.3*ex(f,30,1.2)+.25*ex(f,0,1.2),flashC:[2.4,2,2.6],rays:.2,rayC:f>12&&m.c&&m.c[2]<1?m.c:null,rad:f>=30&&f<38?[.5,.45,.10*(1-(f-30)/8)]:null,sat:1.1}),
});
for(const k of ['v1','v2','v3','v4','v5','v6'])LOOK[k]=(f,m,n)=>({exp:k==='v2'||k==='v3'?1.5:1.3,bloom:.09,streak:.08,con:1.14,sat:1.12,flash:.14*ex(f,0,.8),flashC:[2,2,2],rad:f<2?[.5,.5,.12]  :null});
// ゲーム画面の仕上げ
export function capLook(c,f,i){const R=c.rad0||.09,out=c.n-f;let flash=(c.fl??.2)*ex(f,0,1.5)+.10*(c.hits||[]).reduce((s,[q,k])=>s+(k>1.2?k:0)*ex(f,q,1.1),0),rad=f<3?[.5,.5,R*(1-f/3)]:i>1.05?[(c.c||[.5,.5])[0],1-(c.c||[.5,.5])[1],.028*Math.min(1.6,i)]:out<=2&&c.n>=24?[.5,.5,.05*(3-out)]:null;let ex_=(c.exp||1.4)*(1+.12*Math.min(2,i)),str=.07,bl=.075;
 if(c.gz){const k=ss(20,70,f)*(f<72?1:0);bl+=.05*k;str+=.08*k;if(f>=40&&f<72)rad=[.5,.5,.11*ss(40,70,f)];flash=.55*ex(f,72,1.6)+.05*[0,1,2,3,4,5,6,7,8,9].reduce((s,j)=>s+ex(f,78+j*3,.8)*(j===9?3:j===5?2:.7),0);if(f>=108)str=.12;}
 return{exp:ex_,bloom:bl,th:1.5,streak:str,stTh:2.6,stC:[.9,.8,.9],ca:.0022+.006*Math.min(2,i),vig:.55,grain:.026,flash:Math.min(.8,flash),flashC:c.fc||[2,2,2.2],sat:1.10,con:1.05,split:.5,rad,fade:c.fi?ss(-1,c.fi,f):1,hal:.012,ovg:1.45};}
// ---- 文字
const RBW=['#ff4a6a','#ffa030','#ffe850','#50ff9a','#50c8ff','#a070ff','#ff70e0'];
const sha=(g,u,b=26)=>{g.shadowColor='rgba(0,0,0,.92)';g.shadowBlur=b*u;};
function burst(g,W,H,x,y,k,c){if(k>=1||k<0)return;const u=W/1920;g.save();g.globalAlpha=1-k;g.strokeStyle=c;g.lineCap='round';for(let i=0;i<34;i++){const a=i/34*6.283+h(i)*.2,r0=(120+620*oq(k)*(.6+.6*h(i*3)))*u,r1=r0+(60+190*h(i*7))*u*(1-k);g.lineWidth=(1+4*h(i*5))*u*(1-k);g.beginPath();g.moveTo(x+Math.cos(a)*r0*1.7,y+Math.sin(a)*r0*.5);g.lineTo(x+Math.cos(a)*r1*1.7,y+Math.sin(a)*r1*.5);g.stroke();}g.restore();}
/* 縦長では文字を大きくし、横にはみ出すぶんは縮める。左右に寄せた文字も中央へ戻す */
const fit=(g,s,z,fam,sp,W)=>{g.font=`${z}px ${fam}`;const w=g.measureText(s).width+sp*z*(s.length-1),m=W*.92;return w>m?z*m/w:z;};
export function cutText(g,W,H,c0,f){const tall=W<H,u=tall?W/1200:W/1920,c=tall?{...c0,tx:(c0.tx||[]).map(t=>({...t,x:undefined,...(t.tate||{})}))}:c0;for(const t of c.tx||[]){const a=t.a??0,b=t.b??c.n+99;g.save();g.textBaseline='middle';
 if(t.t==='note'){g.globalAlpha=.72;g.textAlign='right';g.font=`${21*u}px Mincho`;sha(g,u,8);g.fillStyle='#fff';g.fillText(t.s,W-28*u,H-24*u);}
 else if(f<a||f>b){}
 else if(t.t==='min'){const y=H*(t.y??.8),z=tall?fit(g,t.s,(t.z||92)*u*1.15,'Mincho',.34,W):(t.z||92)*u;g.font=`${z}px Mincho`;const gr=g.createLinearGradient(0,y-z*.55,0,y+z*.55);gr.addColorStop(0,'#fffaf0');gr.addColorStop(.55,'#ffdfa8');gr.addColorStop(1,'#dc9450');
   const q=g.createLinearGradient(0,y-z*1.6,0,y+z*1.6);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(.5,`rgba(0,0,0,${.5*ss(a,a+6,f)*(1-ss(b-4,b,f))})`);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;if(t.x==null)g.fillRect(0,y-z*1.6,W,z*3.2);
   track(g,t.s,W*(t.x??.5),y,(z*.22+(f-a)*.42*u),(ch,x,yy,i)=>{const k=ss(a+i*.7,a+6+i*.7,f);if(k<=0)return;g.save();g.globalAlpha=k*(1-ss(b-4,b,f));g.translate(x,yy);const s=L(1.5,1,k);g.scale(s,s);sha(g,u,28);g.fillStyle=gr;g.translate(0,-yy);g.fillText(ch,0,yy);g.restore();});}
 else if(t.t==='slam'||t.t==='rain'){const x=W*(t.x??.5),y=H*(t.y??.5);const p=f-a,k=cl(p/3.2),o=b<c.n+50?1-ss(b-3,b,f):1;let z=(t.z||160)*u;g.font=`${z}px Dela`;let w=g.measureText(t.s).width;const mx=W*.92*(t.x!=null?.52:1);if(w>mx){z*=mx/w;g.font=`${z}px Dela`;w=mx;}
   const s=L(3.0,1,oq(k))*(1+.0016*p)*(1+(p>3&&p<9?.05*Math.exp(-(p-3)/1.6):0)),jx=p>2&&p<9?(h(f*3)-.5)*16*u*Math.exp(-(p-3)/2):0,jy=p>2&&p<9?(h(f*7)-.5)*18*u*Math.exp(-(p-3)/2):0;
   {const q=g.createRadialGradient(x,y,0,x,y,w*.75);q.addColorStop(0,`rgba(0,0,0,${.55*k*o})`);q.addColorStop(1,'rgba(0,0,0,0)');g.save();g.translate(0,y);g.scale(1,.42);g.translate(0,-y);g.fillStyle=q;g.fillRect(0,-H*2,W,H*5);g.restore();}
   if(p>=2)burst(g,W,H,x,y,(p-2)/12,t.t==='rain'?RBW[f%7]:'#ffdca0');
   g.globalAlpha=Math.min(1,p<0?0:.35+k)*o;g.translate(x+jx,y+jy);g.transform(1,0,-.10,1,0,0);g.scale(s,s);g.textAlign='center';let fl;
   if(t.t==='rain'){fl=g.createLinearGradient(-w/2,0,w/2,0);for(let i=0;i<=14;i++){fl.addColorStop(i/14,RBW[((i-Math.floor(f*.7))%7+7)%7]);}}else{fl=g.createLinearGradient(0,-z*.5,0,z*.5);fl.addColorStop(0,'#ffffff');fl.addColorStop(.46,'#fff0cc');fl.addColorStop(.52,'#ffc85a');fl.addColorStop(1,'#ff8a1e');}
   if(p<4){g.save();g.globalAlpha*=.35;g.fillStyle='#ff3a20';g.fillText(t.s,-14*u*(4-p),0);g.fillStyle='#30b0ff';g.fillText(t.s,14*u*(4-p),0);g.restore();}
   sha(g,u,34);g.lineJoin='round';g.lineWidth=z*.115;g.strokeStyle='#120a06';g.strokeText(t.s,0,0);g.shadowBlur=0;g.lineWidth=z*.045;g.strokeStyle=t.t==='rain'?'#ffffff':'#7a2a08';g.strokeText(t.s,0,0);g.fillStyle=fl;g.fillText(t.s,0,0);
   {const q=((p-4)/16);if(q>0&&q<1){g.globalCompositeOperation='source-atop';const X=L(-w*.7,w*.7,q),sg=g.createLinearGradient(X-90*u,0,X+90*u,30*u);sg.addColorStop(0,'rgba(255,255,255,0)');sg.addColorStop(.5,'rgba(255,255,255,.95)');sg.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=sg;g.fillText(t.s,0,0);}}
   if(t.sub){g.globalCompositeOperation='source-over';g.globalAlpha=ss(4,9,p)*o;g.font=`${z*.26}px Bebas`;sha(g,u,14);g.fillStyle='#fff';track(g,t.sub,0,z*.78,z*.09,(ch,xx,yy)=>g.fillText(ch,xx,yy));}}
 else if(t.t==='name'){const [ja,en,col]=t.v,p0=f-a,k=oq(p0/4);g.translate(W*(t.x??.5)+L(260,0,k)*u-(p0*1.2)*u,H*(t.y??.76));g.transform(1,0,-.14,1,0,0);let z=fit(g,ja,150*u,'Dela',0,W);g.font=`${z}px Dela`;g.textAlign='center';sha(g,u,30);g.lineJoin='round';g.lineWidth=z*.12;g.strokeStyle='#0c0806';g.strokeText(ja,0,0);g.shadowBlur=0;g.fillStyle='#fff';g.fillText(ja,0,0);g.font=`${58*u}px Bebas`;sha(g,u,12);g.lineWidth=12*u;track(g,en,0,z*.72,15*u,(ch,x,y)=>{g.strokeStyle='#0c0806';g.strokeText(ch,x,y);g.fillStyle=col;g.fillText(ch,x,y);});}
 g.restore();}
 if(c.tap&&f>=c.tap[0]-8){const [q,x,y]=c.tap,p=f-q;g.save();g.translate(x*W,y*H);if(p<0){const k=(p+8)/8;g.strokeStyle=`rgba(255,240,200,${k})`;g.lineWidth=5*u;g.beginPath();g.arc(0,0,L(170,46,k)*u,0,7);g.stroke();}else for(let i=0;i<3;i++){const k=cl((p-i*2)/14);if(k<=0||k>=1)continue;g.strokeStyle=`rgba(255,${225-i*30},${150-i*40},${1-k})`;g.lineWidth=(14*(1-k)+2)*u;g.beginPath();g.ellipse(0,0,(60+620*oq(k))*u,(60+620*oq(k))*u,0,0,7);g.stroke();}g.restore();}}
export function capFlares(g,W,H,c,f){for(const [q,k] of c.hits||[])if(f>=q&&k>1.15){const x=(c.c||[.5,.5]);flare(g,W,H,[x[0],1-x[1],0],k*.55*ex(f,q,2.4),'255,225,190',.7,1.5);}
 if(c.gem){const u=W/960;for(let i=0;i<110;i++){const a=h(i*2.1)*6.283,v=.25+1.1*h(i*5.3),t=f+1+h(i*9)*3,d=(1-Math.exp(-t*.16))*v,x=W*(.5+Math.cos(a)*d*.62),y=H*(.55+Math.sin(a)*d*.75)+t*t*.055*u,tw=.35+.65*Math.abs(Math.sin(f*.8+i*1.7)),r=(1.5+6*h(i*3.7)**2)*u*tw;if(y>H)continue;g.save();g.translate(x,y);g.rotate(i+f*.25*(h(i)-.5));g.globalAlpha=.85*tw*Math.min(1,(c.n-f)/3+.4);g.fillStyle=RBW[i%7];g.beginPath();g.moveTo(0,-r*1.5);g.lineTo(r,0);g.lineTo(0,r*1.5);g.lineTo(-r,0);g.fill();if(i%4===0&&tw>.8){g.fillStyle='#fff';g.fillRect(-r*4,-.5*u,r*8,1*u);g.fillRect(-.5*u,-r*4,1*u,r*8);}g.restore();}}
 if(c.gz)for(let j=0;j<10;j++){const k=(j===9?1.5:j===5?1.1:.3)*ex(f,78+j*3,2.4);if(k>.03)flare(g,W,H,[.5,.55,0],k,j===9?'255,190,255':j===5?'255,225,160':'210,225,255',.5,1.4);}}
// ===== ひな形のカット =====
export const TITLES=new Set(['t1']);
const URL_='komekome898-web.github.io/aramon';
/* 題名のカットの文字。end={line:'ひとこと', sub:'小さな一行', url:false で消す} */
export function titleText(g,W,H,end,f){const tall=W<H,u=tall?W/1150:W/1920;g.save();g.textBaseline='middle';
 {const q=g.createLinearGradient(0,H*.52,0,H);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,`rgba(0,0,0,${.75*ss(12,24,f)})`);g.fillStyle=q;g.fillRect(0,0,W,H);}
 const y1=H*(tall?.60:.705),y2=H*(tall?.76:.875);
 if(f>16){const z=fit(g,end.line,104*u,'Dela, DelaL',.12,W);g.font=`${z}px Dela, DelaL`;const gr=g.createLinearGradient(0,y1-38*u,0,y1+38*u);gr.addColorStop(0,'#ffffff');gr.addColorStop(1,'#ffcf8a');
  track(g,end.line,W/2,y1,z*.10+(f-17)*.10*u,(c,x,y,i)=>{const k=ss(16+i*.6,23+i*.6,f);if(k<=0)return;g.save();g.globalAlpha=k;g.translate(x,y);const q=L(1.45,1,k);g.scale(q,q);sha(g,u,20);g.fillStyle=gr;g.fillText(c,0,0);g.restore();});}
 const b=ss(26,33,f);if(b>0){g.globalAlpha=b;const w=Math.min(W*.46,640*u)*oq((f-26)/12),yl=(y1+y2)/2+(tall?0:4*u);sha(g,u,14);const lg=g.createLinearGradient(W/2-w,0,W/2+w,0);lg.addColorStop(0,'rgba(255,190,90,0)');lg.addColorStop(.5,'rgba(255,220,160,1)');lg.addColorStop(1,'rgba(255,190,90,0)');g.fillStyle=lg;g.fillRect(W/2-w,yl,w*2,2.5*u);
  const sub=end.sub??'ブラウザで今すぐ無料プレイ';let z=fit(g,sub,(tall?62:46)*u,'Dela, DelaL',.2,W);g.fillStyle='#fff';g.font=`${z}px Dela, DelaL`;track(g,sub,W/2,y2-(tall?38:20)*u,z*.2,(c,x,y)=>g.fillText(c,x,y));
  if(end.url!==false){z=fit(g,URL_,(tall?58:46)*u,'Url',.08,W);g.font=`${z}px Url`;g.fillStyle='#ffdca8';track(g,URL_,W/2,y2+(tall?48:40)*u,z*.08,(c,x,y)=>g.fillText(c,x,y));}}
 g.restore();}
const MOOD={warm:AM,cool:CO,green:GR};
/* ひな形の光。p=設定(col/mood/exp/at)。at のコマで光が走る */
export const tplLook=(p,d)=>(f,m,n)=>{const c=d.rgb.map(x=>.6+2.4*x),at=p.at??d.at,e=f>=at;return{exp:(p.exp||d.exp)*(p.fi?ss(-1,p.fi,f):1)+.35*ex(f,at,3),fade:p.fi?ss(-1,p.fi,f):1,bloom:.10,streak:.09,stC:c.map(x=>x/3),con:1.12,sat:1.10,vig:.75,ca:.004+.014*ex(f,at,4),
  flash:(p.fl??.3)*ex(f,0,1.4)*(p.fi?0:1)+(p.pop??d.pop??.22)*ex(f,at,1.2),flashC:c,rad:e&&f<at+8?[.5,.45,.07*(1-(f-at)/8)]:f<4&&!p.fi?[.5,.5,.10*(1-f/4)]:null,shock:d.shock?shock(m.c,f,at,.06,.05):null,rays:d.rays||0,rayC:m.c,...MOOD[p.mood||d.mood]};};
export const titleLook=(f,m)=>LOOK.s11(f,m);
