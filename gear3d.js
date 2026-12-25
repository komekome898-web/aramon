/* =====================================================================
   探検の装備を、モンスターの立体の体に着せる(mon3d.js から使う)

   ・兜・鎧・籠手は**体の網そのものを少しふくらませた殻**(shell)に金属や革を塗って作る。
     体と同じ骨で動くので、どのモンスターでも体に沿い、走っても技を出してもずれない。
     どこを覆うかは「その点がどの骨に付いているか」と高さで決める(regionsOf)。
   ・角・肩当て・宝石・背中の武器は硬い部品で、骨へ直接くくり付ける(hardParts)。
   ・セットごとの色と質感・模様は SETS。装備の名前や効果は data.js の EXPLORE_GEAR が正で、ここは見た目だけ。
   ・モンスターごとの合わせ(兜の下の縁の高さなど)は FIT。書いていないモンスターは体の形から自動で決まる。
   座標はモデルの素の形(骨を動かす前)。y=上、z=正面、+x=本人の左。モデルの1は背の半分くらい
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

/* base=地の色 / trim=縁と金具 / deep=溝 / glow=光る所 / m,r=地の金属らしさと粗さ / pat=模様(0革の縫い目 1骨の節 2氷の割れ 3鱗 4彫金 5岩板 6羽 7冷えた溶岩 8葉脈) */
export const SETS = {
  scout: { base:0x8a5a30, trim:0xd9a441, deep:0x3a2413, glow:0xffd48a, gl:0,   m:0,   r:.72, pat:0 },
  horn:  { base:0xd3bd8c, trim:0x4a3524, deep:0x4a3826, glow:0xffd9a0, gl:0,   m:.05, r:.50, pat:1 },
  frost: { base:0x9fc9e6, trim:0xf2fbff, deep:0x2c5c86, glow:0x6fe6ff, gl:1.3, m:.55, r:.26, pat:2 },
  blaze: { base:0x5a1e1a, trim:0xc8862f, deep:0x120405, glow:0xff4a12, gl:1.5, m:.55, r:.38, pat:3 },
  apex:  { base:0xf1ead8, trim:0xf0b93a, deep:0x7a5310, glow:0xb48cff, gl:1.7, m:.55, r:.24, pat:4 },
  quake:   { base:0x8d8474, trim:0xa8582a, deep:0x2c2622, glow:0xffc04a, gl:.55, m:.05, r:.86, pat:5 },   // ウネビ: 岩板と大あご
  hush:    { base:0xf2f7ff, trim:0x5f82c4, deep:0x93add6, glow:0x9fe6ff, gl:.35, m:.0, r:.74, pat:6 },    // ユキズナ: 白い羽と氷の冠羽
  magma:   { base:0x37302f, trim:0xd8c6a4, deep:0x160a08, glow:0xff5a10, gl:2.3, m:.10, r:.78, pat:7 },   // ドロマグ: 冷えた溶岩と角
  verdant: { base:0x2f6b3a, trim:0xe6dcb4, deep:0x9ccf5a, glow:0xff5fae, gl:.10, m:.0, r:.46, pat:8 },    // シダラ: 葉の重ねと鎌
};
/* モンスターごとの合わせ。brow=兜の前の縁の高さ(頭の下端0〜上端1) / nape=後ろの縁 / waist=鎧の下の縁(腰0〜首1)
   head・body・arms=覆う骨の名前を差し替える / bodyBone=胸飾りと武器を付ける骨 / gunBone=武器だけ別の骨 / top=武器を背の上に寝かせる / hat=飾りの置き場所の足し引き[y, z, 大きさの倍率] */
const FIT = {
  mocchi: { body:/^(chest|spine|hips)$/, waist:.42, gemY:.72 },
  mocchi_ssr: { body:/^(chest|spine|hips)$/, waist:.42, gemY:.72 },
  suezo: { gunBone:'head', backY:.45 },
  suezo_ssr: { gunBone:'head', backY:.45, hat:[-.06, 0, .74] },
  warm: { top:true, brow:.74, hat:[-.17, -.03, 1], topY:-.02, topZ:-.74 },
  warm_ssr: { top:true, brow:.74, hat:[-.13, -.02, .84] },
  satsuki_ssr: { hat:[-.10, 0, .80] },
  satsuki_ssr_awake: { hat:[-.10, 0, .80] },
  dullahan: { arms:/^(fore|hand)R$/ },   // 左腕は盾。殻をかけると盾まで包んでしまう
  centaur: { body:/^(waist|bust|clav[LR])$/, bodyBone:'bust', gemZ:.035, gemY:.66 },
  mordrea_ssr: { body:/^cape[12]$/, bodyBone:'hips', gunBone:'hips' },   // 幹が顔なので、鎧は背の苔のマントにかける(口をふさがない)
  oki_ssr: { body:/^(waist|bust|clav[LR])$/, bodyBone:'bust' },
};
const HEAD = /^head$/, BODY = /^(chest|spine|clav[LR])$/, ARMS = /^(fore|hand)[LR]$/;
const clamp01 = (x)=> x < 0 ? 0 : x > 1 ? 1 : x;
const smooth = (a, b, x)=>{ x = clamp01((x - a)/(b - a)); return x*x*(3 - 2*x); };
const pct = (arr, q)=>{ if(!arr.length) return 0; const s = arr.slice().sort((a, b)=> a - b); return s[Math.min(s.length - 1, Math.floor(q*s.length))]; };

/* ---- 体の形を調べる(モデルごとに1回) ---- */
const surveys = new Map();   // モデルの名前 -> { shells:[網, 軽い網], m:寸法 }
function survey(it, mk){
  let S = surveys.get(mk); if(S) return S;
  const fit = FIT[mk] || {}, bones = it.lod[0].skeleton.bones.map(b=> b.name), has = (n)=> bones.includes(n);
  const re = {
    head: fit.head || (has('head') ? HEAD : /^spine$/),
    body: fit.body || (has('chest') ? BODY : has('head') ? /^(spine|hips)$/ : /^hips$/),
    arms: fit.arms || (has('foreL') ? ARMS : has('fshinL') ? /^(fshin|ffoot)[LR]$/ : has('clawL') ? /^claw[LR]$/ : has('shinL') ? /^shin[LR]$/ : /^$/),
  };
  const pick = bones.map(n=> [re.head.test(n), re.body.test(n), re.arms.test(n)]);
  const P = it.lod[0].geometry.attributes.position, I = it.lod[0].geometry.attributes.skinIndex, W = it.lod[0].geometry.attributes.skinWeight;
  const get = (A, i, k)=> k === 0 ? A.getX(i) : k === 1 ? A.getY(i) : k === 2 ? A.getZ(i) : A.getW(i);
  const own = (i, r, Ii, Wi)=>{ let s = 0; for(let k=0;k<4;k++) if(pick[get(Ii, i, k)][r]) s += get(Wi, i, k); return s; };
  // 部位ごとの広がり
  const box = [0, 1, 2].map(()=> ({ x:[], y:[], z:[] }));
  for(let i=0;i<P.count;i++) for(let r=0;r<3;r++) if(own(i, r, I, W) > .6){ box[r].x.push(P.getX(i)); box[r].y.push(P.getY(i)); box[r].z.push(P.getZ(i)); }
  const m = box.map(b=> ({ x0:pct(b.x, .02), x1:pct(b.x, .98), y0:pct(b.y, .01), y1:pct(b.y, .99), z0:pct(b.z, .02), z1:pct(b.z, .98), n:b.x.length }));
  const H = m[0], B = m[1];
  // 頭の丸み(角や鼻先を除く): 真ん中寄りの点だけで測る
  const cx = (B.x0 + B.x1)/2, mid = [], midZ = [];
  for(let i=0;i<P.count;i++) if(own(i, 0, I, W) > .6 && Math.abs(P.getX(i) - cx) < (H.x1 - H.x0)*.22){ mid.push(P.getY(i)); midZ.push(P.getZ(i)); }
  H.top = pct(mid, .985); H.zm = (pct(midZ, .05) + pct(midZ, .7))/2; H.h = H.top - H.y0; H.w = H.x1 - H.x0;
  const brow = H.y0 + H.h*(fit.brow != null ? fit.brow : .66), nape = H.y0 + H.h*(fit.nape != null ? fit.nape : .30), hz0 = H.z0, hz1 = Math.max(hz0 + .05, H.z1);
  const waist = B.y0 + (B.y1 - B.y0)*(fit.waist != null ? fit.waist : .10);
  /* 覆い具合(0〜1、.5が縁)を頂点ごとに書き込んだ殻 */
  const shellOf = (mesh)=>{
    const g = mesh.geometry, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = p.count;
    const a = new Float32Array(n*3);
    for(let i=0;i<n;i++){
      const y = p.getY(i), z = p.getZ(i), h = own(i, 0, si, sw), b = own(i, 1, si, sw), r = own(i, 2, si, sw);
      const edge = nape + (brow - nape)*clamp01((z - hz0)/(hz1 - hz0)*1.25);
      a[i*3]     = Math.min(smooth(.15, .85, h), .5 + (y - edge)/(H.h*.36));
      a[i*3 + 1] = Math.min(b*1.02, .5 + (y - waist)/((B.y1 - B.y0)*.30), .5 + (.5 - h)*1.2);
      a[i*3 + 2] = Math.min(r*1.05, .5 + (r - .5));
    }
    const src = g.index ? g.index.array : null, idx = [], N = src ? src.length : n;
    for(let i=0;i<N;i+=3){ const A = src ? src[i] : i, C = src ? src[i+1] : i+1, D = src ? src[i+2] : i+2;
      let on = false; for(let k=0;k<3;k++) if(Math.max(a[A*3+k], a[C*3+k], a[D*3+k]) > .48) on = true; if(on) idx.push(A, C, D); }
    const o = new THREE.BufferGeometry();
    for(const k of ['position', 'normal', 'skinIndex', 'skinWeight']) o.setAttribute(k, g.attributes[k]);
    o.setAttribute('gearMask', new THREE.BufferAttribute(a, 3)); o.setIndex(idx); o.boundingSphere = g.boundingSphere; return o;
  };
  // 腕(籠手)の太さと、肩の場所
  const armR = (name)=>{ const v = new THREE.Vector3(), c = it.rig.bones[name]; if(!c) return null; const j = it.rig.absRest(name), d = [];
    for(let i=0;i<P.count;i++){ let w = 0; for(let k=0;k<4;k++) if(bones[get(I, i, k)] === name) w += get(W, i, k); if(w > .6){ v.set(P.getX(i), P.getY(i), P.getZ(i)); d.push(v.distanceTo(j)); } }
    return { j, r:pct(d, .35) }; };
  /* 籠手の飾りの置き場所。腕の向き(ひじ→手)に沿わせ、腕の太さの表面に根元を埋める。
     元絵に合わせて腕を曲げて構える体があるので、「腕は真下に下がっている」と決めつけない */
  const cuffR = (name, side)=>{ const a = armR(name); if(!a || !a.r) return a;
    const v = new THREE.Vector3(), c = new THREE.Vector3(), Q = []; let n = 0;
    for(let i=0;i<P.count;i++){ let w = 0; for(let k=0;k<4;k++) if(bones[get(I, i, k)] === name) w += get(W, i, k); if(w > .6){ v.set(P.getX(i), P.getY(i), P.getZ(i)).sub(a.j); Q.push(v.clone()); c.add(v); n++; } }
    const len = c.divideScalar(n).length(), ax = c.clone().normalize(), out = new THREE.Vector3(side, .3, 0); out.addScaledVector(ax, -out.dot(ax)).normalize();
    a.t = pct(Q.map(q=> q.dot(out)), .9);                                        // 外側の表面までの距離
    const x = out.clone().multiplyScalar(side), y = ax.clone().negate(), z = new THREE.Vector3().crossVectors(x, y);
    a.q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    a.at = a.j.clone().addScaledVector(ax, len*.6).addScaledVector(out, a.t*.9 - a.r*.8); return a; };
  S = { shells:it.lod.map(l=> l && shellOf(l)), H, B, re, fit,
        shoulder:['armL', 'armR'].map(armR), wrist:[cuffR('foreL', 1), cuffR('foreR', -1)] };
  surveys.set(mk, S); return S;
}

/* ---- 映り込み(金属が黒く沈まないための、明るい空と細長い明かりの部屋)。WebGLごとに1枚 ---- */
const envs = new WeakMap();
export function gearEnv(R){
  let t = envs.get(R); if(t) return t;
  const s = new THREE.Scene(), box = (c, k, x, y, z, w, h, d)=>{ const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color:new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color:0x55657c, side:THREE.BackSide })));
  box(0xffffff, 3, 0, 12, 2, 12, .3, 8); box(0xfff0d8, 3.4, -12, 4, 6, .3, 9, 3); box(0xbfd8ff, 3.6, 12, 3, 4, .3, 9, 2); box(0x6a543a, 1, 0, -10, 0, 30, .3, 30);
  const g = new THREE.PMREMGenerator(R); t = g.fromScene(s, .03).texture; g.dispose();
  s.traverse(o=>{ if(o.isMesh){ o.geometry.dispose(); o.material.dispose(); } });
  envs.set(R, t); return t;
}

/* ---- 殻の材質。1枚で3つの部位を塗り分ける ---- */
function shellMaterial(env){
  const u = { gOn:{ value:new THREE.Vector3() }, gBase:{ value:[0, 1, 2].map(()=> new THREE.Color()) }, gTrim:{ value:[0, 1, 2].map(()=> new THREE.Color()) }, gDeep:{ value:[0, 1, 2].map(()=> new THREE.Color()) },
              gGlow:{ value:[0, 1, 2].map(()=> new THREE.Color()) }, gMR:{ value:[0, 1, 2].map(()=> new THREE.Vector3()) }, gLv:{ value:new THREE.Vector3() }, gTime:{ value:0 }, gUnit:{ value:1 }, gThick:{ value:.030 } };
  const m = new THREE.MeshStandardMaterial({ color:0xffffff, metalness:1, roughness:1, envMap:env, envMapIntensity:.95, side:THREE.DoubleSide });
  m.userData.u = u;
  m.customProgramCacheKey = ()=> 'aramon-gear';
  m.onBeforeCompile = (s)=>{
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 gearMask; uniform vec3 gOn; uniform float gThick; varying vec3 vGm, vGb;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vGm = gearMask; vGb = position;
vec3 gk = gearMask*gOn; float gt = max(gk.x, max(gk.y, gk.z));
transformed += normal*gThick*(.35 + .9*smoothstep(.45, .75, gt));`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGm, vGb; uniform vec3 gLv, gOn, gBase[3], gTrim[3], gDeep[3], gGlow[3], gMR[3]; uniform float gTime, gUnit;
float gLine(float x, float w){ float f = abs(fract(x) - .5); return smoothstep(w, w*2.2 + .02, f); }
/* 模様の高さ(1=表面、0=溝)。pat は SETS の番号 */
float gHeight(float pat, vec3 q, float part){
  float a = atan(q.x, q.z);
  if(pat < .5){ float s = gLine(q.y*7. + .3, .03); return min(s, mix(1., gLine(a*2.2, .02), .8)); }
  if(pat < 1.5){ float s = q.y*9. + abs(q.x)*2.4; return .35 + .65*pow(abs(sin(s*1.5708)), .55); }
  if(pat < 2.5){ float s = abs(fract(q.y*5. + q.x*4.) - .5), t = abs(fract(q.y*5. - q.x*4. + .3) - .5); return smoothstep(.02, .10, min(s, t)); }
  if(pat < 3.5){ vec2 g = vec2(a*3.6, q.y*13.); g.x += .5*mod(floor(g.y), 2.); vec2 f = fract(g) - vec2(.5, .0); float d = length(vec2(f.x*1.25, f.y*.8 - .1)); return 1. - smoothstep(.58, .74, d); }
  if(pat > 4.5 && pat < 5.5 || pat > 6.5 && pat < 7.5){      // 岩板・冷えた溶岩: ふぞろいな板の割れ目
    vec3 g = q*(pat < 6. ? 6.5 : 8.5); g += .3*sin(g.yzx*1.9); vec3 c0 = floor(g); float d1 = 9., d2 = 9.;
    for(int x = -1; x < 2; x++) for(int y = -1; y < 2; y++) for(int z = -1; z < 2; z++){ vec3 c = c0 + vec3(x, y, z); float h = fract(sin(dot(c, vec3(127.1, 311.7, 74.7)))*43758.5), d = distance(g, c + vec3(h, fract(h*17.), fract(h*57.))); if(d < d1){ d2 = d1; d1 = d; } else if(d < d2) d2 = d; }
    return smoothstep(.02, .16, d2 - d1)*(.82 + .18*smoothstep(.7, .2, d1));
  }
  if(pat > 5.5 && pat < 6.5){ vec2 g = vec2(a*3.2, q.y*9.); g.x += .5*mod(floor(g.y), 2.); vec2 f = fract(g) - vec2(.5, 0.); float e = 1. - abs(f.x)*1.5, k = smoothstep(.0, .10, f.y - .34 + e*.36); return min(mix(.35, 1., k), 1. - .5*(1. - smoothstep(.015, .04, abs(f.x)))*k); }      // 羽: 先のとがった重なりと軸
  if(pat > 7.5){ vec2 g = vec2(a*2.1, q.y*5.); g.x += .5*mod(floor(g.y), 2.); vec2 f = fract(g) - vec2(.5, 0.); float side = abs(fract((f.y - abs(f.x)*1.1)*4.) - .5), v = min(smoothstep(.02, .05, abs(f.x)), smoothstep(.05, .14, side)); return min(mix(.55, 1., v), smoothstep(.0, .06, .5 - abs(f.x) + .02)); }      // 葉: 主脈と側脈
  float r = gLine(q.y*4.5 + .1, .03), w = abs(q.x) - .10 - .06*sin(q.y*22.); return min(r, smoothstep(.0, .02, abs(w)));
}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
vec3 gk = vGm*gOn; int gi = gk.x > gk.y ? (gk.x > gk.z ? 0 : 2) : (gk.y > gk.z ? 1 : 2);
float gm = max(gk.x, max(gk.y, gk.z)); if(gm < .5) discard;
vec3 gB, gT, gD, gG, gP;
if(gi == 0){ gB = gBase[0]; gT = gTrim[0]; gD = gDeep[0]; gG = gGlow[0]; gP = gMR[0]; }
else if(gi == 1){ gB = gBase[1]; gT = gTrim[1]; gD = gDeep[1]; gG = gGlow[1]; gP = gMR[1]; }
else { gB = gBase[2]; gT = gTrim[2]; gD = gDeep[2]; gG = gGlow[2]; gP = gMR[2]; }
float gRim = 1. - smoothstep(.62, .65, gm);
float gGap = smoothstep(.65, .665, gm)*(1. - smoothstep(.68, .70, gm));
float gH = mix(gHeight(gP.z, vGb, float(gi)), 1., gRim);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(mix(gD, gB, .25 + .75*gH), gT, gRim)*(1. - .7*gGap);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(gP.y + .25*(1. - gH), .30, gRim);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(gP.x*gH, .85, gRim);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ // 模様と縁の高さで面を起こす
  float hh = gH*.010 + .016*smoothstep(.5, .53, gm)*(1. - .5*smoothstep(.64, .67, gm));
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1);
  vec3 nn = abs(dt)*normal - sign(dt)*(dFdx(hh)*r1 + dFdy(hh)*r2)*gUnit; if(dot(nn, nn) > 1e-20) normal = normalize(nn);
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += gG*pow(1. - gH, 4.)*(1. - gRim)*(.75 + .25*sin(gTime*2.4 + vGb.y*6.));
float gl = gi == 0 ? gLv.x : gi == 1 ? gLv.y : gLv.z;
if(gl > .5){      // 強化の段。上位(1)=縁と溝がほのかに光る / 極位(2)=縁が強く光り、光の帯が下から上へ流れる
  vec3 lc = gG/max(.4, max(gG.r, max(gG.g, gG.b)));
  float beat = .75 + .25*sin(gTime*2.6 + vGb.x*4.), band = fract(vGb.y*.7 - gTime*.45), run = smoothstep(.0, .06, band)*(1. - smoothstep(.06, .22, band)), rm = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.5);
  totalEmissiveRadiance += lc*(gRim*(gl > 1.5 ? .95 : .34)*beat + (1. - gH)*(1. - gRim)*(gl > 1.5 ? .55 : .22) + (gl > 1.5 ? 1. : 0.)*(run*(.22 + .5*(1. - gH)) + .55*rm));
}`);
  };
  return m;
}

/* ---- 硬い部品 ---- */
const mesh = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0)=>{ const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
/* 先の細くなる曲がった角。pts=[x,y,z,太さ]… を滑らかにつなぐ */
function hornGeo(pts, seg = 14, rad = 9, ring = 0){
  const c = new THREE.CatmullRomCurve3(pts.map(p=> new THREE.Vector3(p[0], p[1], p[2]))), F = c.computeFrenetFrames(seg, false), pos = [], idx = [];
  for(let i=0;i<=seg;i++){ const t = i/seg, o = c.getPointAt(t), f = t*(pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)); let r = pts[k][3] + (pts[k+1][3] - pts[k][3])*(f - k); if(ring) r *= 1 + .10*Math.sin(i*2.4);
    for(let j=0;j<rad;j++){ const a = j/rad*Math.PI*2, x = Math.cos(a)*r, y = Math.sin(a)*r, N = F.normals[i], Bn = F.binormals[i]; pos.push(o.x + N.x*x + Bn.x*y, o.y + N.y*x + Bn.y*y, o.z + N.z*x + Bn.z*y); } }
  for(let i=0;i<seg;i++) for(let j=0;j<rad;j++){ const a = i*rad + j, b = i*rad + (j + 1)%rad; idx.push(a, b, a + rad, b, b + rad, a + rad); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* 稜のある結晶(六角柱の先をとがらせる) */
function shard(h, r, n = 6){ const g = new THREE.LatheGeometry([[0, 0], [r*.8, 0], [r, h*.35], [r*.72, h*.72], [0, h]].map(p=> new THREE.Vector2(p[0], p[1])), n).toNonIndexed(); g.computeVertexNormals(); return g; }
/* 角の丸い板を曲げた当て板(肩・手首) */
function plate(r, arc, h, n = 1){ const g = new THREE.SphereGeometry(r, 18, 10, -arc/2 + Math.PI/2, arc, Math.PI*.5 - h, h); return g; }

/* lv = 強化の段の光(0〜2。gearTier) */
export function kit(set, env, lv = 0){
  const C = SETS[set] || SETS.scout, mk = (color, m, r, o)=> new THREE.MeshStandardMaterial({ color, metalness:m, roughness:r, envMap:env, envMapIntensity:.95, side:THREE.DoubleSide, ...o });
  const lit = lv ? { emissive:C.glow, emissiveIntensity:lv > 1 ? .42 : .14 } : {};
  return { C, base:mk(C.base, C.m, C.r), trim:mk(C.trim, C.pat > 4 ? .35 : .9, C.pat > 4 ? .36 : .28, lit), leaf:mk(0x3f8a3e, 0, .5), petal:mk(0xf0559c, 0, .55, { emissive:0xf0559c, emissiveIntensity:.18 }), ivory:mk(0xeee2bc, .05, .32, lit), deep:mk(C.deep, .4, .5), glow:mk(C.glow, 0, .12, { emissive:C.glow, emissiveIntensity:(C.gl ? .9 : .15) + lv*.45 }), bone:mk(0xeadfc2, 0, .5), wood:mk(0x6b4426, 0, .7), steel:mk(0x59616d, .9, .34), cloth:mk(set === 'scout' ? 0x3f6b45 : C.deep, 0, .9) };
}
/* 強化の段(1〜10) → 光の段。4から上位、8から極位の素材を使うので、そこで見た目が変わる */
export const gearTier = (lv)=> lv >= 8 ? 2 : lv >= 4 ? 1 : 0;
/* 平たい羽・葉・刃。長さ1で+y向き、幅w、反りbend(先が+zへ)。真ん中が盛り上がる */
function leafGeo(w, bend = .2, tip = .75, n = 8){
  const pos = [], idx = [];
  for(let i = 0; i <= n; i++){ const t = i/n, k = Math.sin(Math.PI*Math.min(1, Math.pow(t, tip)))*w + .004, z = bend*t*t; pos.push(-k, t, z, 0, t, z + w*.22*(1 - t), k, t, z, 0, t, z - w*.06); }
  for(let i = 0; i < n; i++) for(let j = 0; j < 4; j++){ const a = i*4 + j, b = i*4 + (j + 1)%4; idx.push(a, a + 4, b, b, a + 4, b + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* ごつごつした岩。seed で形が変わる */
function rockGeo(w, h, d, seed = 1){
  const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), p = g.attributes.position;
  for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.sin(x*12.9 + y*78.2 + z*37.7 + seed*5.1)*43758.5, q = .84 + .30*(k - Math.floor(k)), m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)); const e = q*(.55 + .45/m); p.setXYZ(i, x*e*w, y*e*h, z*e*d); }
  g.computeVertexNormals(); return g;
}
/* 花びら5枚の花。原点=中心、+z=正面 */
function flower(K, r){ const g = new THREE.Group(); for(let i = 0; i < 5; i++) g.add(mesh(leafGeo(r*.42, .35*r, .7).scale(1, r, 1), K.petal, 0, 0, 0, .55, 0, i*Math.PI*2/5)); g.add(mesh(new THREE.SphereGeometry(r*.24, 10, 8), K.trim, 0, 0, r*.10)); return g; }
/* 兜の飾り。大きさは頭の幅を1とする。原点=頭のてっぺん、z+=正面 */
export function helmParts(set, K){
  const g = new THREE.Group();
  if(set === 'scout'){       // つばの広い帽子の羽根と革ひも
    const brim = new THREE.LatheGeometry([[.36, .02], [.50, -.03], [.66, -.05], [.80, .00], [.80, .025], [.66, -.02], [.50, .00], [.36, .06]].map(p=> new THREE.Vector2(...p)), 40), p = brim.attributes.position;
    for(let i=0;i<p.count;i++){ const x = p.getX(i), z = p.getZ(i), a = Math.abs(x); p.setY(i, p.getY(i) + a*a*.34); p.setZ(i, z*1.08); } brim.computeVertexNormals();
    const crown = new THREE.LatheGeometry([[0, .33], [.16, .35], [.30, .31], [.36, .18], [.40, -.02]].map(q=> new THREE.Vector2(...q)), 32), q = crown.attributes.position;
    for(let i=0;i<q.count;i++){ const x = q.getX(i), y = q.getY(i); if(y > .2) q.setY(i, y - .10*Math.exp(-x*x*60)); } crown.computeVertexNormals();
    g.add(mesh(brim, K.base), mesh(crown, K.base), mesh(new THREE.CylinderGeometry(.385, .405, .075, 36, 1, true), K.cloth, 0, .035, 0), mesh(new THREE.TorusGeometry(.05, .014, 8, 20), K.trim, .30, .05, .26, 0, .85, 0));
    const f = hornGeo([[.36, .05, .02, .03], [.46, .26, -.12, .055], [.42, .48, -.30, .045], [.30, .62, -.50, .004]], 14, 8); f.scale(1, 1, 1); g.add(mesh(f, K.bone));
    g.children.forEach(c=>{ c.position.y -= .10; });
  } else if(set === 'horn'){ // 左右へ張り出す太い角
    for(const s of [-1, 1]) g.add(mesh(hornGeo([[s*.34, -.16, .02, .145], [s*.62, -.08, .04, .125], [s*.82, .16, .12, .085], [s*.80, .46, .26, .045], [s*.70, .62, .38, .004]], 18, 10, 1), K.bone), mesh(new THREE.TorusGeometry(.150, .035, 8, 20), K.trim, s*.40, -.15, .02, 0, Math.PI/2 - s*.1, 0));
    g.add(mesh(hornGeo([[0, .02, .20, .055], [0, .16, .24, .035], [0, .24, .34, .003]], 8, 8), K.bone));
  } else if(set === 'frost'){ // 額から後ろへ並ぶ氷の結晶
    for(const [x, y, z, h, r, rx, rz] of [[0, -.02, .16, .50, .085, -.35, 0], [.17, -.05, .06, .38, .07, -.45, -.38], [-.17, -.05, .06, .38, .07, -.45, .38], [0, -.03, -.10, .36, .075, -.85, 0], [.28, -.13, -.06, .27, .055, -.7, -.75], [-.28, -.13, -.06, .27, .055, -.7, .75]]) g.add(mesh(shard(h, r), K.glow, x, y, z, rx, 0, rz));
    for(const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(.10, 14, 10), K.trim, s*.47, -.32, .0));
  } else if(set === 'blaze'){ // 後ろへ流れる炎のような角
    for(const s of [-1, 1]){ g.add(mesh(hornGeo([[s*.24, -.10, .16, .085], [s*.36, .12, .06, .075], [s*.44, .34, -.18, .05], [s*.40, .50, -.46, .003]], 16, 8), K.base), mesh(hornGeo([[s*.38, -.24, .08, .06], [s*.56, -.08, -.04, .05], [s*.66, .10, -.26, .003]], 12, 8), K.base)); g.add(mesh(new THREE.TorusGeometry(.085, .024, 8, 18), K.trim, s*.27, -.05, .14, -.5, s*.4, 0)); }
    g.add(mesh(hornGeo([[0, -.03, .28, .05], [0, .20, .20, .05], [0, .36, -.02, .003]], 10, 7), K.glow));
  } else if(set === 'quake'){ // 岩のとさか(中央に大きく3枚)と、前へ曲がる大あごの角
    for(const [y, z, w, h, rx, sd] of [[.02, .22, .13, .20, .30, 1], [.10, .02, .15, .30, -.10, 2], [.04, -.20, .14, .24, -.55, 3]]) g.add(mesh(rockGeo(w*.75, h, w, sd), K.base, 0, y, z, rx));
    for(const s of [-1, 1]) g.add(mesh(rockGeo(.15, .12, .18, 4), K.base, s*.30, -.12, .10, 0, 0, -s*.5), mesh(rockGeo(.12, .10, .16, 6), K.base, s*.34, -.20, -.18, 0, 0, -s*.7),
      mesh(hornGeo([[s*.44, -.30, .02, .095], [s*.62, -.26, .22, .085], [s*.60, -.24, .50, .055], [s*.38, -.26, .68, .004]], 16, 9), K.ivory), mesh(new THREE.TorusGeometry(.100, .026, 8, 18), K.trim, s*.47, -.30, .05, 0, s*.9, 0));
  } else if(set === 'hush'){  // 額から後ろへ広がる氷の冠羽と、耳をおおう羽
    for(let i = 0; i < 7; i++){ const u = (i - 3)/3, a = Math.abs(u); g.add(mesh(leafGeo(.085, -.30, .8).scale(1, .80 - .26*a, 1), i % 2 ? K.base : K.glow, u*.22, -.04 - .06*a, .12 - .10*a, -.42, 0, -u*.72)); }
    for(const s of [-1, 1]) for(let i = 0; i < 3; i++) g.add(mesh(leafGeo(.085, -.12, .8).scale(1, .46 - .07*i, 1), i === 1 ? K.trim : K.base, s*.45, -.26 - .06*i, .06 - .06*i, -1.05 + .22*i, 0, -s*(.55 + .2*i)));
    g.add(mesh(new THREE.OctahedronGeometry(.065).scale(1, 1.5, .6), K.glow, 0, -.10, .40));
  } else if(set === 'magma'){ // 小さな火口(溶岩がのぞく)と、曲がった2本の角
    for(let i = 0; i < 8; i++){ const a = i/8*Math.PI*2, h = .18 + .05*(i*3 % 4)/3; g.add(mesh(rockGeo(.105, h, .095, i), K.base, Math.sin(a)*.215, .02 + h*.35, Math.cos(a)*.215 - .02, Math.cos(a)*-.42, 0, Math.sin(a)*.42)); }
    g.add(mesh(new THREE.CylinderGeometry(.155, .19, .10, 16), K.glow, 0, .13, -.02));
    for(const s of [-1, 1]) g.add(mesh(hornGeo([[s*.36, -.20, .02, .105], [s*.58, -.10, .02, .095], [s*.72, .12, .12, .068], [s*.66, .34, .32, .004]], 16, 9, 1), K.ivory), mesh(new THREE.TorusGeometry(.115, .030, 8, 18), K.base, s*.40, -.19, .02, 0, Math.PI/2 - s*.2, 0));
  } else if(set === 'verdant'){ // 葉を重ねた頭巾、2本の触角、片側の花
    for(let i = 0; i < 7; i++){ const u = (i - 3)/3, a = Math.abs(u); g.add(mesh(leafGeo(.15, -.26, .72).scale(1, .62 - .16*a, 1), i % 2 ? K.leaf : K.base, u*.26, -.02 - .09*a*a, .20 - .12*a, -.80, 0, -u*.95)); }
    for(const s of [-1, 1]) g.add(mesh(hornGeo([[s*.12, .02, .22, .022], [s*.22, .34, .30, .018], [s*.42, .58, .16, .014], [s*.60, .66, -.12, .003]], 18, 6, 1), K.trim));
    const f = flower(K, .20); f.position.set(.40, -.06, .22); f.rotation.set(-.35, .9, 0); g.add(f);
  } else {                    // 冠: 金の輪と7本の飾り、浮かぶ宝石
    const n = 9; g.add(mesh(new THREE.CylinderGeometry(.43, .41, .10, 44, 1, true), K.trim, 0, -.06, 0), mesh(new THREE.TorusGeometry(.432, .022, 8, 44), K.trim, 0, -.01, 0, Math.PI/2), mesh(new THREE.TorusGeometry(.415, .022, 8, 44), K.trim, 0, -.11, 0, Math.PI/2));
    for(let i=0;i<n;i++){ const a = i/n*Math.PI*2, big = i === 0 ? 1.5 : i%2 ? .75 : 1, s = new THREE.ConeGeometry(.062, .30*big, 4); g.add(mesh(s, K.trim, Math.sin(a)*.44, .13*big, Math.cos(a)*.44, Math.cos(a)*.16, a, -Math.sin(a)*.16), mesh(new THREE.OctahedronGeometry(.032), K.glow, Math.sin(a)*.45, -.06, Math.cos(a)*.45)); }
    const j = mesh(new THREE.OctahedronGeometry(.10), K.glow, 0, .44, .26); j.scale.y = 1.6; j.name = 'float'; g.add(j);
  }
  return g;
}
/* 2段目の大型のシリーズの肩当て。丸い当て板の上を、岩・羽・火口・葉でおおう */
function addNewShoulder(g, set, K, dome){
  g.add(dome(1.12, .02, set === 'hush' ? K.deep : set === 'verdant' ? K.leaf : K.base));
  const row = (n, w, len, k, r, y, spread, mats, bend)=>{ for(let i = 0; i < n; i++){ const u = n > 1 ? i/(n - 1)*2 - 1 : 0, h = new THREE.Group(), a = u*spread; h.add(mesh(leafGeo(w, bend, .75).scale(1, len*(1 - .16*Math.abs(u)), 1), mats[i % mats.length], 0, 0, 0, 0, Math.PI/2, k)); h.children[0].rotation.set(0, Math.PI/2, 0); const t = new THREE.Group(); t.add(h); h.rotation.z = -k; t.position.set(r, y, 0); t.rotation.y = -a; const p = new THREE.Group(); p.add(t); g.add(p); } };
  if(set === 'quake') for(const [x, y, z, w, h, sd] of [[.10, 1.15, .35, .60, .42, 1], [.20, 1.10, -.45, .58, .44, 5], [.80, 1.05, .10, .56, .56, 2], [1.12, .55, .42, .46, .44, 3], [1.12, .50, -.42, .46, .42, 4], [1.28, -.02, 0, .36, .44, 6]]) g.add(mesh(rockGeo(w, h, w, sd), K.base, x, y, z, 0, sd, -.45));
  if(set === 'hush'){ row(7, .34, 2.1, 2.05, .10, .75, 1.25, [K.base, K.trim], -.25); row(6, .32, 1.6, 1.62, .05, 1.00, 1.15, [K.base], -.30); row(3, .22, 1.2, 1.15, .10, 1.10, .60, [K.glow], -.25); }
  if(set === 'magma'){ for(let i = 0; i < 7; i++){ const a = i/7*Math.PI*2; g.add(mesh(rockGeo(.34, .56, .32, i), K.base, .60 + Math.cos(a)*.52, 1.10 - Math.cos(a)*.30, Math.sin(a)*.58, Math.sin(a)*.35, i, -.55 - Math.cos(a)*.3)); } g.add(mesh(new THREE.SphereGeometry(.44, 14, 10), K.glow, .64, 1.12, 0)); for(const z of [.5, -.5]) g.add(mesh(rockGeo(.34, .30, .34, z*9), K.base, 1.15, .22, z)); }
  if(set === 'verdant'){ row(6, .42, 1.9, 2.05, .10, .75, 1.20, [K.base, K.leaf], -.30); row(5, .38, 1.4, 1.60, .05, 1.00, 1.05, [K.leaf, K.base], -.30); g.add(mesh(leafGeo(.24, .75, .5).scale(1, 2.0, 1), K.ivory, .45, .95, 0, 0, Math.PI/2, -.55)); }
}
/* 肩当て。原点=肩の関節、+x=外側(右は鏡写し)。大きさは肩の太さを1とする */
export function shoulderParts(set, K){
  const g = new THREE.Group(), dome = (r, y, m)=>{ const o = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI*2, 0, Math.PI*.46); o.rotateZ(-.62); return mesh(o, m, .04, y, 0); };
  if(K.C.pat > 4){ addNewShoulder(g, set, K, dome); return g; }
  g.add(dome(1.28, .02, K.base), dome(1.02, .34, K.base));
  const ring = new THREE.TorusGeometry(1.27, .075, 8, 32); ring.rotateX(Math.PI/2); ring.translate(0, .16, 0); ring.rotateZ(-.62); g.add(mesh(ring, K.trim, .04, .02, 0));
  if(set === 'horn') g.add(mesh(hornGeo([[.45, .95, 0, .34], [.95, 1.45, 0, .24], [1.05, 2.05, .1, .02]], 10, 8, 1), K.bone));
  if(set === 'frost') for(const [x, z, h, r] of [[.55, 0, 1.25, .24], [.95, .35, .85, .17], [.85, -.4, .8, .17]]) g.add(mesh(shard(h, r), K.glow, x, .75, z, 0, 0, -.55));
  if(set === 'blaze') for(const [a, h] of [[0, 1.3], [.55, .95], [-.55, .95]]) g.add(mesh(hornGeo([[.55, .85, Math.sin(a)*.6, .24], [1.05, 1.15, Math.sin(a)*.8, .17], [1.35, .8 + h, Math.sin(a)*1.1, .01]], 9, 7), K.base));
  if(set === 'apex') g.add(mesh(new THREE.OctahedronGeometry(.34), K.glow, .62, 1.12, 0), mesh(hornGeo([[.9, .55, 0, .20], [1.5, .8, -.1, .14], [2.0, 1.45, -.2, .01]], 10, 6), K.trim), mesh(hornGeo([[.7, .8, 0, .18], [1.15, 1.35, -.1, .12], [1.4, 2.1, -.2, .01]], 10, 6), K.trim));
  if(set === 'scout') g.add(mesh(new THREE.SphereGeometry(.16, 10, 8), K.trim, .75, .85, 0));
  return g;
}
/* 胸の飾り。原点=胸の前の面、大きさは胸の幅を1とする */
export function chestParts(set, K){
  const g = new THREE.Group();
  if(set === 'scout'){ g.add(mesh(new THREE.CylinderGeometry(.085, .085, .035, 24), K.trim, 0, 0, .01, Math.PI/2), mesh(new THREE.ConeGeometry(.022, .12, 4), K.cloth, 0, .0, .035)); return g; }
  if(set === 'verdant'){ const f = flower(K, .17); g.add(f); for(const s of [-1, 1]) g.add(mesh(leafGeo(.09, .10, .7).scale(1, .36, 1), K.leaf, s*.06, -.02, -.01, 0, 0, -s*1.9)); return g; }
  if(set === 'magma'){ for(let i = 0; i < 6; i++){ const a = i/6*Math.PI*2; g.add(mesh(rockGeo(.065, .065, .05, i), K.base, Math.sin(a)*.115, Math.cos(a)*.115, 0)); } g.add(mesh(new THREE.SphereGeometry(.090, 14, 10).scale(1, 1, .5), K.glow, 0, 0, 0)); return g; }
  if(set === 'quake'){ g.add(mesh(rockGeo(.12, .14, .06, 5), K.base), mesh(new THREE.SphereGeometry(.042, 12, 8), K.glow, 0, .01, .055)); for(const s of [-1, 1]) g.add(mesh(hornGeo([[s*.10, .06, .01, .034], [s*.24, .0, .03, .030], [s*.22, -.14, .05, .020], [s*.08, -.20, .06, .003]], 12, 7), K.ivory)); return g; }
  if(set === 'hush') for(const s of [-1, 1]) for(let i = 0; i < 3; i++) g.add(mesh(leafGeo(.065, .05, .8).scale(1, .40 - .07*i, 1), i === 1 ? K.trim : K.base, s*.06, .02 - .05*i, -.02, 0, 0, -s*(1.15 + .36*i)));
  g.add(mesh(new THREE.OctahedronGeometry(.11), set === 'horn' ? K.trim : K.glow, 0, 0, .01)); g.children[g.children.length - 1].scale.set(1, 1.35, .55);
  const r = new THREE.TorusGeometry(.125, .022, 8, 4); g.add(mesh(r, K.trim, 0, 0, 0)); g.children[g.children.length - 1].scale.set(1, 1.35, 1);
  if(set === 'apex' || set === 'blaze') for(const s of [-1, 1]) g.add(mesh(hornGeo([[s*.12, .02, 0, .035], [s*.26, .10, -.02, .028], [s*.40, .26, -.08, .003]], 10, 6), K.trim));
  return g;
}
/* 手首の飾り(ひれのような刃)。原点=ひじ寄り、+x=外側。大きさは腕の太さを1とする */
export function cuffParts(set, K){
  const g = new THREE.Group();
  if(set === 'horn') g.add(mesh(hornGeo([[.8, 0, 0, .30], [1.4, .35, 0, .2], [1.6, .95, 0, .01]], 8, 7, 1), K.bone));
  if(set === 'frost') g.add(mesh(shard(1.3, .22), K.glow, .85, .1, 0, 0, 0, -.35));
  if(set === 'blaze') for(const y of [0, -.55]) g.add(mesh(hornGeo([[.8, y, 0, .24], [1.35, y + .3, -.1, .15], [1.5, y + .9, -.2, .01]], 8, 6), K.base));
  if(set === 'quake') for(const [y, w] of [[.15, .40], [-.45, .34], [-1.0, .28]]) g.add(mesh(rockGeo(w, .34, w*.9, y*10), K.base, .92, y, 0, 0, 0, -.2));
  if(set === 'hush') for(let i = 0; i < 4; i++) g.add(mesh(leafGeo(.24, -.10, .8).scale(1, 1.7 - .22*i, 1), i % 2 ? K.trim : K.base, .80, -.55 + .22*i, -.12*i, -.25, Math.PI/2, -.35 - .12*i));
  if(set === 'magma'){ for(const y of [.2, -.35, -.9]) g.add(mesh(rockGeo(.36, .28, .40, y*7), K.base, .86, y, 0)); for(const y of [-.08, -.62]) g.add(mesh(new THREE.SphereGeometry(.27, 12, 8), K.glow, .80, y, 0)); g.add(mesh(hornGeo([[1.05, .15, 0, .20], [1.5, .35, 0, .14], [1.6, .85, 0, .01]], 8, 7, 1), K.ivory)); }
  if(set === 'verdant') g.add(mesh(hornGeo([[.75, -.5, 0, .10], [1.0, -.1, 0, .14], [.95, .3, 0, .08]], 8, 6), K.leaf), mesh(leafGeo(.26, .75, .55).scale(1, 2.0, 1), K.ivory, .95, -.35, 0, 0, Math.PI/2, -.12), mesh(leafGeo(.26, -.2, .7).scale(1, .9, 1), K.leaf, .85, -.4, .15, .5, Math.PI/2, -1.2));
  if(set === 'apex') g.add(mesh(new THREE.OctahedronGeometry(.26), K.glow, 1.02, -.1, 0), mesh(hornGeo([[.8, .1, 0, .2], [1.4, .5, 0, .12], [1.5, 1.2, 0, .01]], 8, 6), K.trim));
  return g;
}
/* 武器。長さ1、縦(+y)が先。背中へ斜めに背負う */
export function weaponParts(kind, K){
  const g = new THREE.Group(), M = mesh;
  if(kind === 'longbow' || kind === 'hornbow'){
    const horn = kind === 'hornbow', m = horn ? K.bone : K.wood, r = horn ? .034 : .022;
    for(const s of [-1, 1]) g.add(M(hornGeo([[0, s*.05, 0, r], [.09, s*.22, 0, r*1.05], [.07, s*.40, 0, r*.7], [-.06, s*.52, 0, r*.25]], 16, 8, horn ? 1 : 0), m), M(new THREE.TorusGeometry(r*1.15, .008, 6, 14), K.trim, .055, s*.13, 0, Math.PI/2, 0, 0));
    g.add(M(new THREE.CylinderGeometry(.027, .027, .16, 12), K.cloth, .012, 0, 0), M(new THREE.CylinderGeometry(.0035, .0035, 1.02, 5), K.trim, -.058, 0, 0));
    // 矢筒と矢
    g.add(M(new THREE.CylinderGeometry(.052, .042, .42, 16), K.wood, -.02, -.08, -.075), M(new THREE.TorusGeometry(.053, .010, 6, 18), K.trim, -.02, .12, -.075, Math.PI/2));
    for(const [x, z] of [[-.04, -.09], [0, -.06], [-.01, -.10]]) g.add(M(new THREE.CylinderGeometry(.005, .005, .20, 5), K.wood, x, .19, z), M(new THREE.ConeGeometry(.018, .06, 3), K.bone, x, .28, z));
    return g;
  }
  if(kind === 'hushbow'){       // 白い翼を広げた弓。弦を引く側に氷の矢
    for(const s of [-1, 1]){ g.add(M(hornGeo([[0, s*.05, 0, .026], [.10, s*.20, 0, .026], [.10, s*.40, 0, .018], [-.05, s*.56, 0, .004]], 16, 8), K.trim));
      for(let i = 0; i < 6; i++){ const t = i/5; g.add(M(leafGeo(.036, .02, .8).scale(1, .30 - .13*Math.abs(t - .35), 1), i % 2 ? K.base : K.glow, .055 + .045*Math.sin(t*3.1), s*(.10 + .40*t), 0, 0, Math.PI/2*0, s > 0 ? -1.15 + .85*t : -1.99 - .85*t)); } }
    g.add(M(new THREE.CylinderGeometry(.027, .027, .15, 12), K.deep, .012, 0, 0), M(new THREE.OctahedronGeometry(.036), K.glow, .05, 0, .02), M(new THREE.CylinderGeometry(.003, .003, 1.10, 5), K.glow, -.050, 0, 0)); return g;
  }
  if(kind === 'verdantbow'){    // 2本の鎌を背中合わせにした弓。つると花がからむ
    for(const s of [-1, 1]){ const b = leafGeo(.060, 0, .55, 12), p = b.attributes.position; for(let i = 0; i < p.count; i++){ const t = p.getY(i), x = p.getX(i), z = p.getZ(i); p.setXYZ(i, .02 + .17*Math.sin(t*2.6) + x*1.0 - .16*t*t, s*(.05 + .56*t), z); } b.computeVertexNormals(); g.add(M(b, K.ivory));
      g.add(M(hornGeo([[.03, s*.04, .015, .013], [.12, s*.14, .03, .012], [.13, s*.24, -.02, .010], [.19, s*.32, .02, .004]], 16, 6), K.leaf)); for(const [t, a] of [[.16, .8], [.26, 2.0]]) g.add(M(leafGeo(.030, .02, .7).scale(1, .12, 1), K.leaf, .13, s*t, .02, .5, 0, -s*a)); }
    g.add(M(new THREE.CylinderGeometry(.030, .030, .17, 10), K.wood, .015, 0, 0), M(new THREE.CylinderGeometry(.003, .003, 1.02, 5), K.trim, -.04, 0, 0)); const f = flower(K, .075); f.position.set(.05, 0, .035); g.add(f); return g;
  }
  if(kind === 'quakegun' || kind === 'magmagun'){      // 大筒。岩を積んだ胴と、大あごの照星 / 火口の砲口
    const q = kind === 'quakegun'; g.add(M(new THREE.CylinderGeometry(.045, .055, .62, 12), K.deep, 0, .16, 0), M(new THREE.BoxGeometry(.07, .24, .045), q ? K.wood : K.deep, .025, -.30, 0, 0, 0, .14), M(new THREE.BoxGeometry(.035, .12, .03), K.wood, .065, -.12, 0, 0, 0, -.35));
    for(let i = 0; i < 5; i++) for(const s of [-1, 1]) g.add(M(rockGeo(.052, .068, .058, i*2 + s), K.base, s*.030, -.12 + .125*i, (i % 2)*.012));
    if(q){ for(const s of [-1, 1]) g.add(M(hornGeo([[s*.05, .40, 0, .030], [s*.12, .50, 0, .027], [s*.11, .62, 0, .018], [s*.03, .70, 0, .002]], 14, 8), K.ivory)); g.add(M(new THREE.TorusGeometry(.058, .014, 8, 20), K.trim, 0, .42, 0, Math.PI/2), M(new THREE.SphereGeometry(.026, 10, 8), K.glow, 0, .06, .062)); }
    else { for(let i = 0; i < 7; i++){ const a = i/7*Math.PI*2; g.add(M(rockGeo(.032, .075, .030, i), K.base, Math.sin(a)*.066, .47, Math.cos(a)*.066, -Math.cos(a)*-.3, 0, -Math.sin(a)*.3)); } g.add(M(new THREE.CylinderGeometry(.050, .05, .03, 14), K.glow, 0, .485, 0)); for(let i = 0; i < 3; i++) g.add(M(new THREE.TorusGeometry(.066, .012, 8, 20), K.glow, 0, .0 + .14*i, 0, Math.PI/2)); for(const s of [-1, 1]) g.add(M(hornGeo([[s*.05, -.02, 0, .024], [s*.12, .06, 0, .020], [s*.13, .18, 0, .003]], 10, 7, 1), K.ivory)); }
    return g;
  }
  const ap = kind === 'apexbow', body = ap ? K.base : K.steel, box = (w, h, d, x, y, z, m, rz = 0)=> g.add(M(new THREE.BoxGeometry(w, h, d), m, x, y, z, 0, 0, rz));
  box(.075, .30, .040, 0, -.06, 0, body); box(.085, .20, .036, .022, -.33, 0, ap ? K.trim : K.base, .12); box(.02, .21, .042, .068, -.34, 0, K.deep, .12);
  box(.045, .14, .032, .055, -.13, 0, K.deep, -.35); box(.04, .11, .030, .055, .03, 0, K.deep);
  g.add(M(new THREE.CylinderGeometry(.018, .022, .46, 12), ap ? K.trim : K.steel, -.006, .31, 0), M(new THREE.CylinderGeometry(.030, .030, .075, 12), K.deep, -.006, .545, 0));
  g.add(M(new THREE.CylinderGeometry(.026, .026, .22, 16), K.deep, -.072, .0, 0), M(new THREE.CylinderGeometry(.036, .028, .06, 16), K.deep, -.072, .13, 0), M(new THREE.CylinderGeometry(.031, .031, .008, 16), K.glow, -.072, .162, 0));
  if(kind === 'glacier') for(const [y, h, s] of [[.12, .16, 1], [.22, .12, 1], [.12, .13, -1]]) g.add(M(shard(h, .022), K.glow, 0, y, s*.02, s*.7, 0, 0));
  if(ap){ for(const s of [-1, 1]) g.add(M(hornGeo([[0, .10, s*.02, .022], [0, .26, s*.13, .018], [0, .44, s*.11, .003]], 12, 6), K.trim)); g.add(M(new THREE.OctahedronGeometry(.034), K.glow, 0, .06, .03)); }
  return g;
}

/* ---- 着せる ---- */
const V = (x, y, z)=> new THREE.Vector3(x, y, z);
/* it=mon3d.js の1体、o={ equip:{head,body,arms,weapon}, sets:{部位:セット}, weapon:武器の形(sniper のキー) }。
   同じ装備のままなら何もしない。null なら脱がす */
export function dressGear(it, mk, o, R){
  const sig = o ? [o.head, o.body, o.arms, o.weapon, o.weaponSet].join('|') : '';
  const LV = (o && o.lv) || {}, tier = (k)=> gearTier(LV[k] || 1), sigLv = ['head', 'body', 'arms', 'weapon'].map(tier).join('');
  if((it.gearSig || '') === sig && (!sig || it.gearLv === sigLv)) return;
  undress(it); it.gearSig = sig; it.gearLv = sigLv;
  if(!sig || sig === '||||') return;
  const S = survey(it, mk), env = gearEnv(R), G = it.gear = { shells:[], hard:[], mats:new Set(), geos:new Set(), kits:{} };
  const kitOf = (s, k)=>{ const n = s + tier(k); return G.kits[n] || (G.kits[n] = kit(s, env, tier(k))); };
  const slots = [o.head, o.body, o.arms];
  if(slots.some(Boolean)){
    const m = shellMaterial(env), u = m.userData.u; G.mats.add(m); G.u = u;
    slots.forEach((s, i)=>{ u.gOn.value.setComponent(i, s ? 1 : 0); const C = SETS[s] || SETS.scout; u.gBase.value[i].set(C.base); u.gTrim.value[i].set(C.trim); u.gDeep.value[i].set(C.deep); u.gGlow.value[i].set(C.glow).multiplyScalar(C.gl); u.gMR.value[i].set(C.m, C.r, C.pat); u.gLv.value.setComponent(i, tier(['head', 'body', 'arms'][i])); if(tier(['head', 'body', 'arms'][i]) && !C.gl) u.gGlow.value[i].set(C.glow).multiplyScalar(.01); });
    it.lod.forEach((l, i)=>{ if(!l) return; const sm = new THREE.SkinnedMesh(S.shells[i], m); sm.frustumCulled = false; sm.bind(l.skeleton, l.bindMatrix); l.add(sm); G.shells.push(sm); });
  }
  /* 部品を骨へ。at=モデルの素の座標での位置 */
  const hang = (part, bone, at, scale, turn)=>{
    const b = it.rig.bones[bone]; if(!b) return;
    part.position.copy(at).sub(it.rig.absRest(bone)); part.scale.setScalar(scale); if(turn) part.rotation.set(...turn);
    part.traverse(q=>{ if(q.isMesh){ G.geos.add(q.geometry); } if(q.name === 'float') G.float = q; }); b.add(part); G.hard.push(part);
  };
  const H = S.H, B = S.B, fit = S.fit, hat = fit.hat || [0, 0, 1], headBone = it.rig.bones.head ? 'head' : 'spine', bodyBone = fit.bodyBone || (it.rig.bones.chest ? 'chest' : 'spine');
  if(o.head && H.n) hang(helmParts(o.head, kitOf(o.head, 'head')), headBone, V((H.x0 + H.x1)/2, H.top + (hat[0] - .06)*H.w, H.zm + hat[1]), Math.max(.16, H.w)*hat[2], [fit.tilt || 0, 0, 0]);
  if(o.body){
    if(!fit.noShoulder) S.shoulder.forEach((a, i)=>{ if(!a) return; const p = shoulderParts(o.body, kitOf(o.body, 'body')); hang(p, i ? 'armR' : 'armL', a.j, 1); p.scale.set((i ? -1 : 1)*a.r*.80, a.r*.80, a.r*.80); });
    if(B.n) hang(chestParts(o.body, kitOf(o.body, 'body')), bodyBone, V((B.x0 + B.x1)/2, B.y0 + (B.y1 - B.y0)*(fit.gemY || .60), B.z1 + .035 + (fit.gemZ || 0)), (B.x1 - B.x0)*.62, [fit.gemTilt || 0, 0, 0]);
  }
  if(o.arms) S.wrist.forEach((a, i)=>{ if(!a) return; const p = cuffParts(o.arms, kitOf(o.arms, 'arms')); hang(p, i ? 'foreR' : 'foreL', a.at || a.j, 1); p.scale.set((i ? -1 : 1)*a.r, a.r, a.r); if(a.q) p.quaternion.copy(a.q); });
  if(o.weapon){
    const w = weaponParts(o.weapon, kitOf(o.weaponSet || 'scout', 'weapon')), len = fit.gun || 1.25;
    const Q = fit.gunBone ? H : B, mid = (Q.x0 + Q.x1)/2;      // 背中の無い体は、頭の後ろか背の上に背負う
    if(fit.top) hang(w, bodyBone, V(mid, Q.y1 + (fit.topY || .06), (Q.z0 + Q.z1)/2 + (fit.topZ || 0)), len, [-Math.PI/2, 0, -.6]);
    else hang(w, fit.gunBone || bodyBone, V(mid, Q.y0 + (Q.y1 - Q.y0)*(fit.backY || .55), Q.z0 - .10 + (fit.backZ || 0)), len, [0, 0, -.72]);
  }
  for(const k in G.kits) for(const n in G.kits[k]) if(G.kits[k][n].isMaterial) G.mats.add(G.kits[k][n]);
}
export function undress(it){
  const G = it.gear; if(!G) return;
  G.shells.forEach(s=> s.removeFromParent()); G.hard.forEach(h=> h.removeFromParent());
  G.geos.forEach(g=> g.dispose()); G.mats.forEach(m=> m.dispose()); it.gear = null; it.gearSig = '';
}
/* 毎コマ: 光の脈と、浮いている宝石。unit=モデルの1がワールドのいくつか(模様の彫りの深さを大きさに合わせる) */
export function tickGear(it, t, unit, flash){
  const G = it.gear; if(!G) return;
  if(G.u){ G.u.gTime.value = t; G.u.gUnit.value = unit; }
  if(G.float){ G.float.position.y = .44 + .04*Math.sin(t*2.2); G.float.rotation.y = t*1.4; }
  G.shells.forEach(s=> s.material.emissive.setScalar(flash || 0));
}
