import * as THREE from '/vendor/three.module.min.js';
import { GLTFLoader } from '/vendor/GLTFLoader.js';
import '/real3d.js';
import { MonsterRig } from '/mon3d_motion.js';
import { FxVolume, BUILD, FIRE_KINDS } from '/fx_vol.js';
import { SHOTS } from '/film/shots.js';import '/film/shots2.js';import '/film/shots3.js';
import { addTemplates } from '/film/templates.js';
import { guardMon } from '/film/rules.js';
import { makeInstance } from '/mon3d.js';
import { dressBoss, poseBoss } from '/mon3d_boss.js';
import { dressGear, tickGear } from '/gear3d.js';
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, ss=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t);};
export const h1=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
const noise1=(t,s)=>{const i=Math.floor(t),f=t-i,u=f*f*(3-2*f);return lerp(h1(i+s*57.3),h1(i+1+s*57.3),u)*2-1;};
const W=+Q.get('w')||1920,H=+Q.get('h')||804,N=+Q.get('n')||8;
const loader=new GLTFLoader(),cache={};
const load=k=>cache[k]||(cache[k]=loader.loadAsync(`/models/${k}.glb`));
let shot,S,ctx,rtA,rtS,quad,qs,qc,cur={};
const FPS=24,SHUT=.5;
// 肌・うろこ・石の細かい凹凸(元の絵の色はそのまま、光の当たり方だけを細かくする)
function detail(m,kind,k){const T={skin:[0,34,.0035],scale:[1,17,.011],rock:[2,7,.014],metal:[3,26,.003]}[kind];
  m.onBeforeCompile=s=>{s.uniforms.uDk={value:new THREE.Vector3(T[1],T[2]*k,T[0])};
    s.vertexShader='varying vec3 vRest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;');
    s.fragmentShader=`varying vec3 vRest;uniform vec3 uDk;float dH=0.;
      float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float cell(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),q=i+g;vec3 o=vec3(h3(q),h3(q+7.3),h3(q+13.7))*.8;float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return clamp((b-a)*1.6,0.,1.);}
      float dfun(vec3 p){vec3 q=p*uDk.x;if(uDk.z<.5)return n3(q)*.6+n3(q*2.3)*.4;if(uDk.z<1.5)return cell(q*vec3(1.,1.25,1.))*.85+n3(q*4.)*.15;if(uDk.z<2.5)return n3(q)*.5+n3(q*2.7)*.3+n3(q*7.)*.2;return n3(q*vec3(1.,.12,1.))*.6+n3(q*vec3(3.,.3,3.))*.4;}
      `+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {float fw=length(fwidth(vRest))*uDk.x;float fade=1.-smoothstep(.35,1.1,fw);dH=.5;if(fade>0.){dH=mix(.5,dfun(vRest),fade);vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition);float sc=length(X)/max(1e-6,length(dFdx(vRest)));vec3 R1=cross(Y,normal),R2=cross(normal,X);float D=dot(X,R1);vec3 G=sign(D)*(dFdx(dH)*R1+dFdy(dH)*R2)*uDk.y*sc;normal=normalize(abs(D)*normal-clamp(G,-abs(D)*1.2,abs(D)*1.2));}}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.78+.5*n3(vRest*9.)),.06,1.);')
      .replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=.80+.36*n3(vRest*5.)*.6+.2*n3(vRest*23.);');};
  m.customProgramCacheKey=()=>'dt'+kind;}
class Actor{
  constructor(S,node,o){Object.assign(this,{S,node,yaw:0,scale:100,x:0,z:0,y:0,speed:0,dir:0,turn:0,ev:[],lift:0,pitch:0,roll:0},o);
    this.g=new THREE.Group();this.g.add(node);S.root.add(this.g);
    node.traverse(m=>{if(m.isSkinnedMesh){const hi=m.name==='lod0'||m.name.endsWith('0');m.visible=hi;m.frustumCulled=false;m.castShadow=hi;m.receiveShadow=true;
      const c=m.material=m.material.clone();const gl=node.userData.glow||0;c.envMapIntensity=o.env??.9;const d=o.dim??1;c.color.setScalar(d);
      if(o.metal!=null)c.metalness=o.metal;if(o.rough!=null){c.roughness=o.rough;c.roughnessMap=null;}
      c.emissiveMap=c.map;c.emissive.setRGB(1,1,1);c.emissiveIntensity=o.em??Math.min(.06,gl*.15);for(const t of ['map','normalMap','roughnessMap','emissiveMap'])if(c[t])c[t].anisotropy=8;if(c.normalScale&&o.ns)c.normalScale.setScalar(o.ns);detail(c,o.detail||'skin',o.dk??1);this.mat=c;}});
    this.rig=o.fake?null:new MonsterRig(node,node.userData.motion,o.seed||1);this.t=-1.2;this.wt=null;}
  to(t){ // 世界時刻 t まで進める
    if(this.wt==null)this.wt=-1.0; let n=0;
    while(this.wt<t-1e-5){const d=Math.min(1/60,t-this.wt);const a=this.wt;this.wt+=d;
      for(const e of this.ev)if(e[0]>=a&&e[0]<this.wt)this.rig.play(e[1],e[2]);
      if(this.drive)this.drive(this,this.wt);
      this.rig.update(d,{speed:this.speed,dir:this.dir,turn:this.turn});if(++n>4000)break;}
    if(this.drive)this.drive(this,t);
    const s=this.scale;this.g.position.set(this.S.ox+this.x,(this.fly?this.S.oy:this.S.gy(this.x,this.z))+this.y,this.S.oz+this.z);
    this.g.rotation.set(this.pitch,this.yaw,this.roll,'YXZ');this.g.scale.setScalar(s);this.g.updateMatrixWorld(true);}
  bone(n,off){const b=this.rig.bones[n];const p=off?V(...off):V();return p.applyMatrix4(b.matrixWorld);}
}
// 今のゲームの質感(毛・うろこ・結晶)と装備をそのまま着た1体。o.boss=大型の見せ方 / o.gear=装備 / o.pose=(a,t)=>ボスの状態
class Mon extends Actor{
  constructor(S,model,key,o){const it=makeInstance(model,o.seed||1);
    const dummy=new THREE.Object3D();super(S,dummy,Object.assign({},o,{fake:1}));
    this.g.removeFromParent();this.it=it;this.g=it.root;it.root.visible=true;S.root.add(this.g);this.rig=it.rig;this.mat=it.mat;this.key=key;
    it.mat.envMapIntensity=o.env??.7;if(o.dim)it.mat.color.multiplyScalar(o.dim);for(const t of ['map','normalMap','roughnessMap'])if(it.mat[t])it.mat[t].anisotropy=8;
    it.lod.forEach((m,i)=>{if(!m)return;m.visible=i===0;m.castShadow=i===0;m.receiveShadow=true;});if(it.fur)it.fur.visible=true;
    if(o.boss)dressBoss(it,key);
    if(o.gear){dressGear(it,key,o.gear,window.__R3R());it.root.traverse(m=>{if(m.isMesh&&!m.name.startsWith('lod')){m.castShadow=true;m.receiveShadow=true;}});if(it.lod[1])it.lod[1].visible=false;}
    if(o.em!=null&&it.mat.emissiveMap)it.mat.emissive.setScalar(o.em);}
  to(t){if(this.wt==null)this.wt=t-(this.pre??1.5);let n=0;
    while(this.wt<t-1e-5){const d=Math.min(1/60,t-this.wt),a=this.wt;this.wt+=d;
      for(const e of this.ev)if(e[0]>=a&&e[0]<this.wt)this.rig.play(e[1],e[2]);
      if(this.drive)this.drive(this,this.wt);
      if(this.boss){const b=Object.assign({state:'',t:0,left:9,k:0,w:0,side:1,rage:0,broken:false,grey:0,pulse:0,color:'#ffffff',move:'',charging:0,dive:0,variant:'',weak:0,floor:-1e6},this.pose?this.pose(this,this.wt):{});poseBoss(this.it,b,this.wt+30);if(this.post)this.post(this,this.wt);}
      else if(this.extra)this.rig.extra=this.extra(this,this.wt);
      this.rig.update(d,{speed:this.speed,dir:this.dir,turn:this.turn});if(++n>6000)break;}
    if(this.drive)this.drive(this,t);
    this.g.position.set(this.S.ox+this.x,(this.fly?this.S.oy:this.S.gy(this.x,this.z))+this.y,this.S.oz+this.z);this.g.rotation.set(this.pitch,this.yaw,this.roll,'YXZ');this.g.scale.setScalar(this.scale);
    if(this.it.gear)tickGear(this.it,t+3,this.scale,0);this.g.updateMatrixWorld(true);}
}
const mcache={};
const loadModel=async k=>mcache[k]||(mcache[k]=loader.loadAsync(`/models/${k}.glb`).then(g=>{const base=g.scene.getObjectByName('monster')||g.scene,m={tex:{},state:'ready'};base.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;m.mat=o.material;}});m.base=base;m.info=base.userData;return m;}));
class Fx{ // kind は BUILD の名前か関数。o はゲームの技と同じ形(座標は舞台の中心から)
  constructor(S,kind,tint,o,t0=0){this.vol=new FxVolume();this.S=S;this.tint=tint;this.t0=t0;this.kind=kind;
    if(typeof kind==='function'){this.kind='c'+(Fx.n=(Fx.n||0)+1);BUILD[this.kind]=kind;if(o&&o.fire)FIRE_KINDS.add(this.kind);}
    this.o=Object.assign({x:0,y:0,z:0,angle:0,id:7,spawnAt:0,telegraphTime:0,life:2,range:600,fillSpeed:900,width:200},o);
    this.root=this.vol.scene;S.root.add(this.root);this.root.traverse(m=>{m.castShadow=false;m.renderOrder+=10;});}
  to(t){const o=Object.assign({},this.o);if(this.drive)this.drive(o,t-this.t0);o.x+=this.S.ox;o.y+=this.S.oz;if(!o.z)o.z=0;else o.z+=this.S.oy;
    const v=this.vol,S=this.S,c=S.cam;v.begin();
    v.solid.STK=S;const view={yaw:Math.atan2(c.tgt.z-c.pos.z,c.tgt.x-c.pos.x),cam:{x:c.pos.x,y:c.pos.z,z:c.pos.y},w:W,h:H,groundZ:(x,y)=>ghAt(x,y),project:()=>({x:0,y:0,scale:1})};
    const on=t>=this.t0&&t<this.t0+(o.dur||o.life);const j=on?v.add(this.kind,o,t-this.t0,view):null;this.root.visible=!!j;if(!j)return;v.upload();v.use(j,o.tint||this.tint,t+5);if(o.a!=null){v.mat.uniforms.uA.value*=o.a;}}
}
class Debris{ // 弧を描いて飛ぶ岩
  constructor(S,n,o){this.S=S;this.o=Object.assign({t0:0,x:0,z:0,r:60,v:500,up:700,g:900,size:10,color:0x6a5a48,seed:3,rough:.95,life:4},o);
    const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=V().fromBufferAttribute(p,i),k=.72+.5*h1(Math.round(v.x*9)+Math.round(v.y*9)*13+Math.round(v.z*9)*71);p.setXYZ(i,v.x*k,v.y*k*.8,v.z*k);}
    g.computeVertexNormals();this.m=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial(Object.assign({color:this.o.color,roughness:this.o.rough,flatShading:true},o.mat||{})),n);
    this.m.castShadow=this.m.receiveShadow=true;this.m.frustumCulled=false;this.n=n;S.root.add(this.m);this.d=new THREE.Object3D();}
  to(t){const o=this.o,S=this.S,u=t-o.t0,d=this.d;this.m.visible=u>0&&u<o.life;if(!this.m.visible)return;
    for(let i=0;i<this.n;i++){const a=h1(i*3.1+o.seed),b=h1(i*7.7+o.seed),c=h1(i*1.9+o.seed),e=h1(i*5.3+o.seed);const th=o.dir!=null?o.dir+(a-.5)*(o.spread||1.6):a*6.283;
      const sp=o.v*(.25+.95*b),dr=(1-Math.exp(-u*.9))/.9;const x=o.x+Math.cos(th)*(o.r*c+sp*dr),z=o.z+Math.sin(th)*(o.r*c+sp*dr);const vy=o.up*(.25+.9*e)*(1.2-.6*b);let y=vy*u-o.g*.5*u*u;
      const s=o.size*(.25+1.6*Math.pow(c,3));const gy=S.gy(x,z)-S.oy;let yy=gy+y;if(yy<gy+s*.3)yy=gy+s*.3;const rr=yy<=gy+s*.31?2*vy/o.g:u;
      d.position.set(S.ox+x,S.oy+yy,S.oz+z);d.rotation.set(rr*(3+9*a),rr*(2+8*b),rr*4*c);d.scale.setScalar(s);d.updateMatrix();this.m.setMatrixAt(i,d.matrix);}
    this.m.instanceMatrix.needsUpdate=true;}
}
async function init(id){
  shot=SHOTS[id];if(!shot)throw new Error('no shot '+id);cur.id=id;window.__sh=shot.sh||700;window.__sa=shot.sa??300;
  buildWorld(shot.map,shot.weather,shot.seed||20260813,W,H);
  window.__aramonRenderScale=1;
  const R=window.__aramonReal3D;if(!R.setActive(true))throw new Error('webgl');R.resize();
  S={ox:shot.at[0],oz:shot.at[1],actors:[],fx:[],deb:[],lights:[],cam:{pos:V(),tgt:V(),fov:35,roll:0},V,THREE,h1,clamp,lerp,ss,noise1,W,H};
  S.oy=ghAt(S.ox,S.oz);S.gy=(x,z)=>ghAt(S.ox+x,S.oz+z);S.root=new THREE.Group();
  S.actor=async(k,o)=>{guardMon(k);const g=await loader.loadAsync(`/models/${k}.glb`);const a=new Actor(S,g.scene.getObjectByName('monster')||g.scene,o);S.actors.push(a);return a;};
  S.mon=async(k,o={})=>{guardMon(k);const a=new Mon(S,await loadModel(k),k,o);S.actors.push(a);return a;};
  S.fxo=(k,t,o,t0)=>{const f=new Fx(S,k,t,o,t0);S.fx.push(f);return f;};S.debris=(n,o)=>{const d=new Debris(S,n,o);S.deb.push(d);return d;};
  S.point=(c,E,d,x,y,z)=>{const l=new THREE.PointLight(c,E*d*d,0,2);l.E=E*d*d;l.at=[x,y,z];l.position.set(S.ox+x,S.oy+y,S.oz+z);S.root.add(l);S.lights.push(l);return l;};
  S.dir=(c,I,x,y,z)=>{const l=new THREE.DirectionalLight(c,I);l.position.set(S.ox+x*1000,S.oy+y*1000,S.oz+z*1000);l.target.position.set(S.ox,S.oy,S.oz);S.root.add(l,l.target);return l;};
  S.logo=async o=>{const J=await(await fetch('/film/logo.json')).json();const G=new THREE.Group();S.root.add(G);const pm=new THREE.PMREMGenerator(window.__R3R());const es=new THREE.Scene();es.background=new THREE.Color(0x05060a);
    const pan=(c,k,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m);};pan(0xffb070,9,0,9,3,16,1.6);pan(0x7fb8ff,5,-9,1,4,1.2,12);pan(0xff7a30,7,9,-1,3,1.6,12);pan(0xfff2e4,1.5,0,4,12,22,5);pan(0xffffff,6,0,1.2,12,22,.5);pan(0xff5a10,3,0,-9,4,20,3);
    const env=pm.fromScene(es,.03).texture;const L=[];J.forEach((x,i)=>{const sh=new THREE.Shape(x.o.map(p=>new THREE.Vector2(...p)));sh.holes=x.h.map(q=>new THREE.Path(q.map(p=>new THREE.Vector2(...p))));
      const g=new THREE.ExtrudeGeometry(sh,{depth:26,bevelEnabled:true,bevelThickness:4.5,bevelSize:2.6,bevelOffset:-2.4,bevelSegments:4,curveSegments:2});
      const mk=(c,ro)=>{const m=new THREE.MeshStandardMaterial({color:c,metalness:1,roughness:ro,envMap:env,envMapIntensity:x.gold?1.25:1.45});detail(m,x.gold?'metal':'rock',1);const f=m.onBeforeCompile;m.onBeforeCompile=q=>{f(q);q.uniforms.uDk.value.set(x.gold?.5:.16,x.gold?.10:.32,x.gold?3:2);q.fragmentShader=q.fragmentShader.replace(/n3\(vRest\*9\.\)/,'n3(vRest*.12)').replace('n3(vRest*5.)','n3(vRest*.05)').replace('n3(vRest*23.)','n3(vRest*.35)');};m.customProgramCacheKey=()=>'lg'+x.gold;return m;};
      const m=new THREE.Mesh(g,x.gold?[mk(0xffb92e,.20),mk(0xd98a18,.26)]:[mk(0xb4a9ae,.34),mk(0xe0a078,.28)]);m.castShadow=m.receiveShadow=true;G.add(m);const cx=x.o.reduce((a,p)=>a+p[0],0)/x.o.length;L.push({m,cx,gold:x.gold});});
    S.LG=G;S.LL=L;return G;};
  S.abs=(x,y,z)=>V(S.ox+x,S.oy+y,S.oz+z);
  if(shot.clear){const r=rocks;for(let i=r.length-1;i>=0;i--)if(Math.hypot(r[i].x-S.ox,r[i].y-S.oz)<shot.clear)r.splice(i,1);const c=crystalObstacles;for(let i=c.length-1;i>=0;i--)if(Math.hypot(c[i].x-S.ox,c[i].y-S.oz)<shot.clear)c.splice(i,1);}
  await shot.setup(S);
  window.__hook=c=>hook(c);
}
function mkRT(t,d){const r=new THREE.WebGLRenderTarget(W,H,{type:t,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:!!d});if(d){r.depthTexture=new THREE.DepthTexture(W,H,THREE.FloatType);}return r;}
let first=true,sub=null;
function hook(c){ctx=c;if(!S.root.parent)c.scene.add(S.root);
  if(!rtS){rtS=mkRT(THREE.HalfFloatType,true);rtA=mkRT(THREE.FloatType);qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    qs=new THREE.ShaderMaterial({uniforms:{t:{value:rtS.texture},d:{value:rtS.depthTexture},w:{value:1/N},nf:{value:new THREE.Vector2()}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 v;uniform sampler2D t,d;uniform float w;uniform vec2 nf;void main(){vec3 c=min(texture2D(t,v).rgb,vec3(30.));if(!(c.r>=0.&&c.g>=0.&&c.b>=0.))c=vec3(0.);float z=texture2D(d,v).r;float l=nf.x*nf.y/(nf.y-z*(nf.y-nf.x));gl_FragColor=vec4(c*w,min(l,9000.)*w);}',
      blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,depthTest:false,depthWrite:false,toneMapped:false});
    quad=new THREE.Scene();quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),qs));}
  const {renderer:r,scene:s,camera:cam}=c,C=S.cam;
  if(first){first=false;const f=s.fog;S.fog0={near:f.near,far:f.far,density:f.density,color:f.color.clone()};S.sunI=c.sun.intensity;}
  s.fog.near=C.fogN??S.fog0.near;s.fog.far=C.fogF??S.fog0.far;if(C.fogC!=null)s.fog.color.set(C.fogC);c.sun.intensity=S.sunI*(C.sunK??1);if(C.sunCol!=null)c.sun.color.set(C.sunCol);
  s.environmentIntensity=1;if(c.pano&&C.sky!=null&&c.pano.material.uniforms.uK)c.pano.material.uniforms.uK.value=C.sky;
  if(C.sunDir){const T=C.sunTgt||C.tgt;c.sun.target.position.copy(T);c.sun.position.copy(T).addScaledVector(V(...C.sunDir).normalize(),2200);c.sun.target.updateMatrixWorld();}
  cam.near=C.near||6;cam.far=12000;cam.fov=C.fov;cam.aspect=W/H;cam.up.set(0,1,0);cam.position.copy(C.pos);cam.lookAt(C.tgt);cam.rotateZ(C.roll||0);cam.updateMatrixWorld();
  // レンズのぼけ(ピント面を固定してカメラを少しずらす)+画素より細かいずらし=なめらかな縁
  const k=sub.i,jx=((k*.7548776662)%1)-.5,jy=((k*.5698402909)%1)-.5;cam.clearViewOffset();cam.updateProjectionMatrix();
  if(C.ap){const fd=C.fd||C.pos.distanceTo(C.tgt),a=k*2.399963+cur.f*1.1,q=Math.sqrt((k+.5)/N)*C.ap,ex=Math.cos(a)*q*.75,ey=Math.sin(a)*q*1.15;
    const right=V(1,0,0).applyQuaternion(cam.quaternion),up=V(0,1,0).applyQuaternion(cam.quaternion);cam.position.addScaledVector(right,ex).addScaledVector(up,ey);cam.updateMatrixWorld();
    const P=cam.projectionMatrix.elements;P[8]-=ex/fd*P[0];P[9]-=ey/fd*P[5];}
  cam.projectionMatrix.elements[8]+=jx*2/W;cam.projectionMatrix.elements[9]+=jy*2/H;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  r.shadowMap.autoUpdate=true;r.setScissorTest(false);
  if(shot.pre)shot.pre(S,c);
  r.setRenderTarget(rtS);r.setViewport(0,0,W,H);r.clear();r.render(s,cam);
  qs.uniforms.nf.value.set(cam.near,cam.far);
  r.setRenderTarget(rtA);r.autoClear=false;if(sub.i===0){r.setClearColor(0,0);r.clear();}r.render(quad,qc);r.autoClear=true;r.setClearColor(0,1);r.setRenderTarget(null);
  // 画面の中の位置(光源・衝撃波の中心)
  if(sub.i===(N>>1)){const pr=p=>{const q=p.clone().project(cam);return [q.x*.5+.5,q.y*.5+.5,q.z];};cur.marks={};for(const m in (S.marks||{}))cur.marks[m]=pr(S.marks[m]);}
}
function step(f,i,n){const sh=S.cam.shut??SHUT;const t=(f+(n>1?(i/n-.5)*sh:0))/FPS;const wt=shot.warp?shot.warp(t):t;cur.f=f;sub={i};
  S.t=t;S.wt=wt;VT=wt+20;for(const a of S.actors)a.to(wt);shot.frame(S,t,wt);
  const C=S.cam;camPos.x=C.pos.x;camPos.y=C.pos.z;camPos.z=C.pos.y;const d=C.tgt.clone().sub(C.pos);camState.yaw=Math.atan2(d.z,d.x);camState.pitch=-Math.atan2(d.y,Math.hypot(d.x,d.z));
  {const m=new THREE.Matrix4().lookAt(C.pos,C.tgt,V(0,1,0));m.multiply(new THREE.Matrix4().makeRotationZ(C.roll||0));m.setPosition(C.pos);
    if(i>0||!S.CM){const pm=S.pm||m;S.CM=m.clone().multiply(pm.clone().invert());}S.LE=null;if(C.ap){const an=i*2.399963+cur.f*1.1,q=Math.sqrt((i+.5)/N)*C.ap,R=V(),U=V(),Z=V();m.extractBasis(R,U,Z);S.LE=R.multiplyScalar(Math.cos(an)*q*.75).addScaledVector(U,Math.sin(an)*q*1.15);S.LZ=Z.negate();S.LF=C.fd||C.pos.distanceTo(C.tgt);}S.pm=m;const d=wt-(S.pw??wt);if(i>0||S.dt==null)S.dt=Math.max(0,Math.min(.03,d));S.pw=wt;}
  for(const x of S.fx)x.to(wt);for(const x of S.deb)x.to(wt);
  window.__aramonReal3D.render(W3().rocks,W3().world);}
window.film={init:async id=>{await init(id);return {frames:shot.n};},
  /* 光の情報を持ったままの1コマを dir へ置く。rate=ゆっくり見せるカット(コマの重複を出さず、時間のほうを細かく刻む) */
  async hdr(f,dir){const q=f*(shot.rate||1);for(let i=0;i<N;i++)step(q,i,N);const r=ctx.renderer;const b=new Float32Array(W*H*4);r.readRenderTargetPixels(rtA,0,0,W,H,b);const h=new Uint16Array(b.length);for(let i=0;i<b.length;i++)h[i]=THREE.DataUtils.toHalfFloat(Math.min(b[i],60000));
    const p=dir+'/'+String(f).padStart(4,'0');await fetch(p+'.bin',{method:'POST',body:h});await fetch(p+'.json',{method:'POST',body:JSON.stringify({...cur.marks,_:[W,H]})});return p;}};
const spec=Q.get('film');if(spec)addTemplates((await import('/spec/'+spec+'.js')).default,W<H);
window.ready=true;
