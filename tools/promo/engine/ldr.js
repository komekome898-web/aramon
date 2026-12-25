// ゲーム画面(JPEG)を、映画カットと同じ光の処理へ渡せる形にする。板として傾ける・寄る・ゆらす
import * as THREE from '/vendor/three.module.min.js';
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,L=(a,b,t)=>a+(b-a)*t,h=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
const n1=(t,s)=>{const i=Math.floor(t),f=t-i,u=f*f*(3-2*f);return L(h(i+s*57.3),h(i+1+s*57.3),u)*2-1;};
export const ease=(e,k)=>e===1?1-Math.pow(1-k,3.2):e===2?k*k*k:k;
export class Ldr{constructor(r,W,H){this.r=r;this.rt=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});
  this.m=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending,uniforms:{t:{value:null},asp:{value:W/H},R:{value:new THREE.Matrix3()},o:{value:new THREE.Vector3()},c:{value:new THREE.Vector2(.5,.5)},tl:{value:0},hx:{value:3.2},mb:{value:0}},
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`precision highp float;varying vec2 v;uniform sampler2D t;uniform float asp,tl,hx,mb;uniform mat3 R;uniform vec3 o;uniform vec2 c;
    vec3 E(vec3 x){x=pow(x,vec3(2.2));float l=max(x.r,max(x.g,x.b));float k=smoothstep(.55,1.,l);return x*(1.+hx*k*k);}
    vec4 P(vec2 v,float z){vec2 q=(v-.5)*vec2(asp,1.)*2.;vec3 A=vec3(0.,0.,3.4),d=vec3(q,-3.4);vec3 n=R[2];vec3 p0=vec3(o.xy,0.);float s=dot(p0-A,n)/dot(d,n);vec3 p=(A+d*s-p0);vec2 l=vec2(dot(p,R[0]),dot(p,R[1]))/z;return vec4(l/vec2(2.*asp,2.)+c,p.z,s);}
    void main(){vec3 col=vec3(0.);float w=0.;for(int i=0;i<8;i++){float k=mb*(float(i)/8.-.5);vec4 u=P(v,o.z*(1.+k));vec2 e=smoothstep(vec2(-.0015),vec2(.0015),u.xy)*smoothstep(vec2(-.0015),vec2(.0015),1.-u.xy);float in_=tl>0.?e.x*e.y:1.;
      vec3 a=E(texture2D(t,clamp(u.xy,.001,.999),tl>0.?abs(u.z)*1.3:0.).rgb);
      if(tl>0.){vec2 b=(v-.5)*.8+.5;vec3 g=vec3(0.);for(int j=0;j<9;j++){vec2 z2=vec2(mod(float(j),3.)-1.,floor(float(j)/3.)-1.)*.022;g+=E(texture2D(t,b+z2,5.5).rgb);}g/=9.;g*=.16;vec2 f=abs(u.xy-.5)-.5;float dd=max(f.x*asp,f.y);g+=vec3(1.,.72,.38)*.9*exp(-max(dd,0.)*160.)+vec3(1.,.6,.3)*.10*exp(-max(dd,0.)*14.);a=mix(g,a,in_);}
      col+=a;}
     gl_FragColor=vec4(col/8.,1000.);}`});
  this.s=new THREE.Scene();this.s.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.m));this.s.children[0].frustumCulled=false;this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  this.t=new THREE.Texture();this.t.generateMipmaps=true;this.t.minFilter=THREE.LinearMipmapLinearFilter;this.t.magFilter=THREE.LinearFilter;this.t.anisotropy=8;this.t.flipY=false;this.t.colorSpace=THREE.NoColorSpace;}
 run(img,c,f){const u=this.m.uniforms,n=c.n,k=ease(c.e,f/Math.max(1,n-1)),kp=ease(c.e,Math.max(0,f-1)/Math.max(1,n-1)),pr=(a,d)=>a?(a.length?L(a[0],a[1],k):a):d;this.t.image=img;this.t.needsUpdate=true;u.t.value=this.t;
  let i=0;for(const [a,s] of c.hits||[])if(f>=a)i+=s*Math.exp(-(f-a)/3.2);const t=f/24;let z=pr(c.z,1);let cx=(c.c||[.5,.5])[0],cy=1-(c.c||[.5,.5])[1];
  if(c.gz){ // ガチャ: 回転へ吸い込まれ、光の柱で引く
    const S=(a,b)=>{const q=cl((f-a)/(b-a));return q*q*(3-2*q);};z=1.02+.55*S(8,70)**2-.55*S(72,76)+.05*S(76,144);i+=.35*S(20,70)*(f<72?1:0);for(let j=0;j<10;j++){const q=78+j*3;if(f>=q)i+=(j===9?1.6:j===5?1.2:.45)*Math.exp(-(f-q)/2.4);}}
  z*=1+.030*i;const e=(s,q)=>n1(t*q,s);const x0=1/z;cx=cl(cx,x0/2,1-x0/2);cy=cl(cy,x0/2,1-x0/2);const M=.5*(1-x0);
  cx+=(e(1,1.3)*.0016+e(2,17)*.0085*i);cy+=(e(3,1.5)*.002+e(4,19)*.013*i);if(!c.yaw&&!c.pit){cx=cl(cx,x0/2,1-x0/2);cy=cl(cy,x0/2,1-x0/2);}
  const E=new THREE.Euler(pr(c.pit,0)+(c.yaw?e(5,.7)*.012:0),pr(c.yaw,0)+(c.yaw?e(6,.6)*.015:0),(c.rol||0)+e(7,15)*.006*i*(c.yaw?1:.0),'YXZ'),m=new THREE.Matrix4().makeRotationFromEuler(E),X=new THREE.Vector3(),Y=new THREE.Vector3(),Z=new THREE.Vector3();m.extractBasis(X,Y,Z);
  u.R.value.set(X.x,Y.x,Z.x,X.y,Y.y,Z.y,X.z,Y.z,Z.z);u.o.value.set(c.ox||0,0,z);u.c.value.set(cx,cy);u.tl.value=(c.yaw||c.pit)?1:0;u.hx.value=c.hx??1.5;u.mb.value=f<2?.08:Math.min(.05,.02*i);
  this.r.setRenderTarget(this.rt);this.r.setViewport(0,0,this.rt.width,this.rt.height);this.r.render(this.s,this.cam);return{tex:this.rt.texture,i};}}
