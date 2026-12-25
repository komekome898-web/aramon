import * as THREE from '/vendor/three.module.min.js';
import { LOOK, overlay, flares, titleText, capLook, cutText, capFlares } from '/film/look.js';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HF=THREE.HalfFloatType;
export class Comp{
  constructor(r,W,H){this.r=r;this.W=W;this.H=H;this.c=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.s=new THREE.Scene();this.m=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.m.frustumCulled=false;this.s.add(this.m);
    const rt=(k)=>new THREE.WebGLRenderTarget(Math.max(2,Math.round(W*k)),Math.max(2,Math.round(H*k)),{type:HF,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});
    this.base=rt(1);this.dn=[1/2,1/4,1/8,1/16,1/32,1/64].map(rt);this.up=[1/2,1/4,1/8,1/16,1/32].map(rt);this.st=[rt(1/4),rt(1/4)];this.gr=[rt(1/4),rt(1/4)];
    const mk=(fs,u)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'precision highp float;varying vec2 v;\n'+fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending});
    const T=()=>({value:null}),F=(x=0)=>({value:x}),V2=(x=0,y=0)=>({value:new THREE.Vector2(x,y)}),C=(x)=>({value:new THREE.Vector3(...x)});
    // 1. ピントのぼけ + 速さのぶれ + 熱のゆらぎ + 衝撃波のゆがみ + 文字を入れる
    this.mBase=mk(`uniform sampler2D t,ov,fl;uniform float ovd;uniform vec2 px;uniform vec4 dof;uniform vec4 rad;uniform vec4 shock;uniform float asp,tm,ovg,hz;uniform vec2 shk;
      vec4 S(vec2 u){return texture2D(t,clamp(u,vec2(.001),vec2(.999)));}
      float coc(float d){return dof.y*clamp(abs(1./dof.x-1./max(d,1.))*dof.x-dof.z,0.,1.);}
      void main(){vec2 u=v+shk;
        if(hz>0.){u+=vec2(sin(u.y*70.+tm*9.)+sin(u.y*131.-tm*13.),sin(u.x*60.+tm*8.))*hz*smoothstep(.6,.1,v.y);}
        if(shock.w>0.){vec2 d=(u-shock.xy)*vec2(asp,1.);float r=length(d),w=.09+shock.z*.10,k=(r-shock.z)/w;float g=exp(-k*k)*sin(k*2.2)*shock.w;u-=normalize(d+1e-5)*g/vec2(asp,1.);}
        vec4 c=vec4(0.);
        if(rad.z>0.){float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);for(int i=0;i<14;i++){float k=(float(i)+j)/14.;c+=S(mix(u,rad.xy,k*rad.z));}c/=14.;}
        else if(dof.y>0.){vec4 a=S(u);float r0=coc(a.a);c=a;float w=1.;float mx=max(r0,dof.w);for(int i=1;i<40;i++){float q=sqrt(float(i)/40.),an=float(i)*2.39996;vec2 o=vec2(cos(an)*.72,sin(an)*1.2)*q;vec4 b=S(u+o*mx*px);float cb=min(coc(b.a),b.a<a.a?99.:r0);float k=smoothstep(q*mx-1.5,q*mx+.5,cb);k*=1.+min(4.,dot(b.rgb,vec3(.3)));c+=b*k;w+=k;}c/=w;c.a=a.a;}
        else c=S(u);
        vec4 o=texture2D(ov,v);if(ovd>0.){float k=smoothstep(ovd*.96,ovd*1.02,S(u).a);o*=k;}c.rgb=c.rgb*(1.-o.a)+pow(o.rgb,vec3(2.2))*ovg;vec3 f=texture2D(fl,v).rgb;c.rgb+=f*f*7.;gl_FragColor=c;}`,
      {t:T(),ov:T(),fl:T(),ovd:F(),px:V2(1/W,1/H),dof:{value:new THREE.Vector4()},rad:{value:new THREE.Vector4()},shock:{value:new THREE.Vector4()},asp:F(W/H),tm:F(),ovg:F(1),hz:F(),shk:V2()});
    this.mDn=mk(`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=texture2D(t,v+px*vec2(-1.,-1.)).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v+px*vec2(-1.,1.)).rgb+texture2D(t,v+px*vec2(1.,1.)).rgb;c/=8.;
      if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.6,th*1.8,l);c=min(c,vec3(24.));}gl_FragColor=vec4(c,1.);}`,{t:T(),px:V2(),th:F()});
    this.mUp=mk(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(b,v+px*vec2(-2.,0.)).rgb+texture2D(b,v+px*vec2(2.,0.)).rgb+texture2D(b,v+px*vec2(0.,2.)).rgb+texture2D(b,v+px*vec2(0.,-2.)).rgb;
      c+=2.*(texture2D(b,v+px*vec2(-1.,1.)).rgb+texture2D(b,v+px).rgb+texture2D(b,v-px).rgb+texture2D(b,v+px*vec2(1.,-1.)).rgb);gl_FragColor=vec4(texture2D(t,v).rgb+c/12.*k,1.);}`,{t:T(),b:T(),px:V2(),k:F(1)});
    this.mSt=mk(`uniform sampler2D t;uniform float s,th;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-7;i<=7;i++){float k=exp(-float(i*i)*.05);c+=texture2D(t,v+vec2(float(i)*s,0.)).rgb*k;w+=k;}c/=w;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.5,l);}gl_FragColor=vec4(c,1.);}`,{t:T(),s:F(),th:F()});
    this.mGr=mk(`uniform sampler2D t;uniform vec2 c;uniform float l,dec;void main(){vec3 a=vec3(0.);float w=1.,s=0.;for(int i=0;i<24;i++){vec2 u=mix(v,c,float(i)/24.*l);a+=texture2D(t,u).rgb*w;s+=w;w*=dec;}gl_FragColor=vec4(a/s,1.);}`,{t:T(),c:V2(),l:F(),dec:F(.95)});
    this.mFin=mk(`uniform sampler2D t,bl,st,gr;uniform float exp_,blA,stA,grA,ca,vig,grain,seed,flash,sat,con,fade,hal;uniform vec3 lift,gain,sh,hi,stC,flashC;uniform float split;uniform vec2 res;
      vec3 aces(vec3 x){x*=.62;const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031+seed*.0713);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec2 d=v-.5;float r2=dot(d*vec2(1.,.75),d*vec2(1.,.75));vec2 o=d*ca*(.3+r2*4.);
        vec3 c=vec3(texture2D(t,v+o).r,texture2D(t,v).g,texture2D(t,v-o).b);vec3 b=texture2D(bl,v).rgb;
        c+=b*blA;c+=b*vec3(1.,.28,.10)*hal;c+=texture2D(st,v).rgb*stC*stA;c+=texture2D(gr,v).rgb*grA;
        c*=exp_;c*=mix(1.,smoothstep(.62,.06,r2),vig);
        c=aces(c);c=pow(c,vec3(1./2.2));
        float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);c=(c-.5)*con+.5;c=max(c,vec3(0.));l=clamp(l,0.,1.);
        c+=(sh*(1.-l)*(1.-l)+hi*l*l*(1.2-l))*split;c=c*gain+lift*(1.-l);
        float g=(h(floor(gl_FragCoord.xy/1.4))+h(floor(gl_FragCoord.xy/1.4)+17.)-1.)*grain*(1.-.6*l);c+=g;c=mix(c,clamp(flashC,0.,1.),flash);c*=fade;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`,
      {t:T(),bl:T(),st:T(),gr:T(),exp_:F(1),blA:F(.1),stA:F(.1),grA:F(0),ca:F(.004),vig:F(.8),grain:F(.05),seed:F(),flash:F(),sat:F(1),con:F(1.05),fade:F(1),hal:F(.02),lift:C([0,0,0]),gain:C([1,1,1]),sh:C([-.03,.01,.06]),hi:C([.07,.02,-.05]),stC:C([.4,.7,1]),flashC:C([1,1,1]),split:F(1),res:V2(W,H)});
    this.cv=document.createElement('canvas');this.cv.width=W;this.cv.height=H;this.g=this.cv.getContext('2d');this.tx=new THREE.CanvasTexture(this.cv);this.tx.minFilter=THREE.LinearFilter;this.tx.generateMipmaps=false;this.tx.premultiplyAlpha=true;this.cf=document.createElement('canvas');this.cf.width=W>>1;this.cf.height=H>>1;this.gf=this.cf.getContext('2d');this.tf=new THREE.CanvasTexture(this.cf);this.tf.minFilter=THREE.LinearFilter;this.tf.generateMipmaps=false;
  }
  pass(m,out){this.m.material=m;this.r.setRenderTarget(out||null);if(out)this.r.setViewport(0,0,out.width,out.height);else this.r.setViewport(0,0,this.W/this.r.getPixelRatio(),this.H/this.r.getPixelRatio());this.r.render(this.s,this.c);}
  run(tex,id,marks={}){const r=this.r,W=this.W,H=this.H,g=this.g,L=Object.assign({exp:1,bloom:.09,th:1.1,streak:.05,stC:[.45,.7,1],rays:0,rayC:null,ca:.004,vig:.8,grain:.034,flash:0,flashC:[1,1,1],sat:1.04,con:1.06,split:1,sh:[-.035,.008,.055],hi:[.06,.02,-.045],lift:[0,0,0],gain:[1,1,1],fade:1,dof:null,rad:null,shock:null,hz:0,shk:[0,0],hal:.02,ovg:1},id.cap?capLook(id.cut,id.f,id.i):(LOOK[id.shot]||(()=>({})))(id.f,marks,id.n));
    r.setScissorTest(false);r.autoClear=true;
    g.clearRect(0,0,W,H);g.setTransform(1,0,0,1,0,0);if(!id.cap)overlay(g,W,H,id.shot,id.f,marks);if(id.end)titleText(g,W,H,id.end,id.f);if(id.cut)cutText(g,W,H,id.cut,id.f-(id.cap?0:id.cut.s));const q=this.gf;q.setTransform(1,0,0,1,0,0);q.globalCompositeOperation='source-over';q.fillStyle='#000';q.fillRect(0,0,W,H);q.globalCompositeOperation='lighter';if(id.cap)capFlares(q,W>>1,H>>1,id.cut,id.f);else flares(q,W>>1,H>>1,id.shot,id.f,marks);this.tf.needsUpdate=true;this.tx.needsUpdate=true;
    let u=this.mBase.uniforms;u.t.value=tex;u.ov.value=this.tx;u.fl.value=this.tf;u.ovd.value=L.ovd||0;u.dof.value.set(...(L.dof?[L.dof[0],L.dof[1]*H/804,L.dof[2]||0,(L.dof[3]??L.dof[1]*.5)*H/804]:[1,0,0,0]));u.rad.value.set(...(L.rad||[0,0,0]),0);u.shock.value.set(...(L.shock||[0,0,0,0]));u.hz.value=L.hz;u.tm.value=id.f/24;u.shk.value.set(...L.shk);u.ovg.value=L.ovg;this.pass(this.mBase,this.base);
    let p=this.base;this.dn.forEach((d,i)=>{u=this.mDn.uniforms;u.t.value=p.texture;u.px.value.set(1/p.width,1/p.height);u.th.value=i?0:L.th;this.pass(this.mDn,d);p=d;});
    for(let i=4;i>=0;i--){const b=i===4?this.dn[5]:this.up[i+1];u=this.mUp.uniforms;u.t.value=this.dn[i].texture;u.b.value=b.texture;u.px.value.set(1/b.width,1/b.height);u.k.value=1.15;this.pass(this.mUp,this.up[i]);}
    let a=this.dn[1];[[.0022,L.stTh||2.2],[.009,0],[.03,0]].forEach(([s,th],i)=>{u=this.mSt.uniforms;u.t.value=a.texture;u.s.value=s;u.th.value=th;this.pass(this.mSt,this.st[i%2]);a=this.st[i%2];});
    if(L.rays&&L.rayC){u=this.mGr.uniforms;u.t.value=this.dn[1].texture;u.c.value.set(L.rayC[0],L.rayC[1]);u.l.value=.75;this.pass(this.mGr,this.gr[0]);u.t.value=this.gr[0].texture;u.l.value=.2;this.pass(this.mGr,this.gr[1]);}
    u=this.mFin.uniforms;u.t.value=this.base.texture;u.bl.value=this.up[0].texture;u.st.value=a.texture;u.gr.value=this.gr[1].texture;
    const S=(k,x)=>u[k].value=x,C=(k,x)=>u[k].value.set(...x);S('exp_',L.exp);S('blA',L.bloom);S('stA',L.streak);S('grA',L.rayC?L.rays:0);S('ca',L.ca);S('vig',L.vig);S('grain',L.grain);S('seed',id.f*1.37);S('flash',L.flash);S('sat',L.sat);S('con',L.con);S('fade',L.fade);S('hal',L.hal);S('split',L.split);C('lift',L.lift);C('gain',L.gain);C('sh',L.sh);C('hi',L.hi);C('stC',L.stC);{const m=Math.max(...L.flashC);C('flashC',L.flashC.map(x=>Math.pow(x/m,.45)));}
    this.pass(this.mFin,null);
  }
}
