/* =====================================================================
   探検とレイドのボスを立体で見せるときの、ボスだけの見せ方(mon3d.js から使う)

   ・姿勢: 溜め・ひるみ・咆哮・眠り・足を引きずる・討伐で横倒し。
     何をしているか(b)は、探検は explore.js の exploreBoss3d()、レイドは raid_cine.js の raidBoss3d() が決める。ここは「どう見せるか」だけ。
   ・体の色: 弱点に当たった光・怒りの目と縁の光・溜めの脈打つ光・討伐で色が抜ける・部位破壊の欠け。
     絵のときは画面の上に重ねていたが、立体では体そのもの(シェーダー)で光らせるので、動いてもずれない。
   ・座標はすべてモデルの元の形(骨を動かす前)での位置。y=上、z=正面、+x=本人の左。
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { growCrystal, tickCrystal, crystalColor, CRYSTAL_SPOTS } from './mon3d_crystal.js';

/* ボスごとの表。1体足すときはここへ1行。
   top = 頭(角・耳)の先の高さ。体の背(当たりの背)をこの高さに合わせる
   eye = 片目の中心(左右対称) / eyeR = 光らせる半径
   lid = 眠ったときに閉じるまぶたの色
   doze = うずくまって眠る姿勢(骨へ足す角度)。**頭が当たりの背の0.62〜1倍に入るように決める**(弱点の高さ。data.js の EXPLORE_BOSS_WEAK_POINT)
   cut = 部位破壊で欠ける所。中心c・半径rの球の中で、点oより向きnの側を消す */
const DOZE_BIPED = { root:[0, -.48, 0], hips:[8, 0, 0], spine:[6, 0, 0], neck:[8, 8, 0], head:[14, 0, 8], arm:[-30, 0, 8], wingA:[0, 10, -26] };
export const BOSS3D = {
  metag_ssr:     { top:2.12, eye:[.142, 1.815, .385], eyeR:.055, lid:[.52, .22, .03], doze:DOZE_BIPED, cut:{ c:[0, 2.10, .46],   r:.24, o:[0, 1.985, .47],   n:[0, 1, .25] } },
  garurumon_ssr: { top:2.05, eye:[.130, 1.570, .815], eyeR:.060, lid:[.42, .50, .68], doze:{ root:[0, -.48, 0], hips:[0, 0, 8], neck:[12, 8, 0], head:[14, 0, 6], tail1:[-20, 0, 0] }, cut:{ c:[.36, 2.03, .54], r:.165, o:[.31, 1.91, .55], n:[.40, .92, 0] } },
  ganon_ssr:     { top:1.80, eye:[.080, 1.282, .310], eyeR:.045, lid:[.10, .06, .05], doze:{ root:[0, -.42, 0], hips:[4, 0, 0], neck:[12, 8, 0], head:[14, 0, 8], wingA:[0, 10, -34], wingB:[0, 10, -20] }, cut:{ c:[0, 1.70, .02],   r:.26, o:[0, 1.56, .02],    n:[0, 1, -.1] } },
  zod_ssr:       { top:2.04, eye:[.071, 1.790, .312], eyeR:.055, lid:[.030, .028, .034], doze:DOZE_BIPED, cut:{ c:[-.42, 1.94, .30], r:.37, o:[-.24, 1.96, .09],  n:[-1, 0, 0] } },   // 大きい角は本人の右だけ
  glacies_ssr:   { top:2.15, eye:[.100, 1.845, .315], eyeR:.050, lid:[.24, .35, .55], doze:DOZE_BIPED, cut:{ c:[0, 9, 0], r:.01, o:[0, 9, 0], n:[0, 1, 0] } },   // レイドだけのボス(部位破壊は無い)
};
/* ---- 探検の2段目の大型 ---- */
Object.assign(BOSS3D, {
  uneb:    { top:2.05, eye:[.200, 1.718, .875], eyeR:.080, lid:[.20, .10, .09], doze:{ root:[0, -.06, 0], spine:[24, 0, 0], chest:[34, 0, 0], neck:[10, 10, 0], head:[-14, 0, 6], tail1:[0, 16, 0], tail2:[0, 14, 0] }, cut:{ c:[0, .74, -.36], r:.56, o:[0, .60, -.36], n:[0, .95, -.25] } },
  yukizna: { top:2.30, eye:[.150, 1.700, .370], eyeR:.095, lid:[.62, .70, .86], doze:{ root:[0, -.30, 0], hips:[-4, 0, 0], neck:[16, 0, 0], head:[16, 0, 8], wingA:[0, 16, -44], wingB:[0, 20, -30], wing1:[0, 10, -20], crest1:[-24, 0, -8], crest2:[-20, 0, -4] }, cut:{ c:[-.30, 2.16, .0], r:.42, o:[-.02, 2.02, .06], n:[-.35, .90, 0] } },
  doromag: { top:1.92, eye:[.170, .985, 1.300], eyeR:.060, lid:[.14, .10, .10], doze:{ root:[0, -.30, 0], neck:[22, 8, 0], head:[4, 0, 6], tail1:[-8, 14, 0] }, cut:{ c:[0, 1.86, -.02], r:.44, o:[0, 1.66, .10], n:[.12, 1, .22] } },
  shidara: { top:2.10, eye:[.215, 1.935, .550], eyeR:.115, lid:[.06, .16, .10], doze:{ root:[0, -.42, 0], chest:[28, 6, 0], neck:[14, 0, 0], head:[10, 0, 6], arm:[-20, 0, 6], fore:[20, 0, 0], hand:[34, 0, 0] }, cut:{ c:[-.48, 1.12, 1.36], r:.52, o:[-.48, 1.42, 1.40], n:[0, -1, .10] } },
});
/* 技ごとの体の使い方(キーは data.js の技の id。末尾の2は怒りの版で同じ)。
     wind(c, f) = 予告の間の姿勢。c=溜め0〜1、f=放つ直前の振り0〜1 / act = 放った瞬間に始める動作(mon3d_motion.js) */
const MOVES3D = {
  burrow:{ act:'sp' },
  sweep:{ act:'melee', wind:(c, f)=> ({ spine:[4*c, 26*c - 40*f, 0], chest:[2*c, 30*c - 48*f, 0], neck:[0, 12*c - 20*f, 0], claw:[0, 26*c, 0], tail1:[0, -16*c + 26*f, 0], tail2:[0, -12*c + 18*f, 0] }) },
  quake:{ act:'sp', wind:(c, f)=> ({ spine:[-12*c + 26*f, 0, 0], chest:[-18*c + 36*f, 0, 0], neck:[-8*c, 0, 0], claw:[0, 30*c, 0], jaw:[24*c, 0, 0] }) },
  glide:{ act:'dash', wind:(c, f)=> ({ root:[0, .34*c - .10*f, -.16*c], hips:[-10*c + 40*f, 0, 0], neck:[4*c - 20*f, 0, 0], thigh:[-30*c, 0, 0], shin:[-10*c, 0, 0], wingA:[0, 20*c - 6*f, 26*c - 20*f], wingB:[0, 14*c, 10*c], crest1:[-20*f, 0, 8*c], crest2:[-16*f, 0, 10*c] }) },
  plume:{ act:'sp', wind:(c, f)=> ({ root:[0, .44*c, -.10*c], hips:[-18*c + 20*f, 0, 0], wingA:[0, 26*c - 50*f, 36*c - 40*f], wingB:[0, 16*c - 26*f, 18*c - 16*f], crest1:[12*c, 0, 14*c], crest2:[10*c, 0, 18*c] }) },
  gust:{ act:'burst', wind:(c, f)=> ({ root:[0, .14*c, -.14*c], hips:[-12*c + 16*f, 0, 0], wingA:[0, 34*c - 66*f, 10*c - 12*f], wingB:[0, 20*c - 34*f, 6*c] }) },
  whiteout:{ act:'sp', wind:(c, f)=> ({ root:[0, .54*c, 0], hips:[-8*c, 0, 0], neck:[-14*c, 0, 0], head:[-10*c, 0, 0], jaw:[26*c, 0, 0], wingA:[0, -10*c, 40*c - 50*f], wingB:[0, 0, 20*c - 20*f], crest1:[14*c, 0, 18*c], crest2:[12*c, 0, 22*c] }) },
  erupt:{ act:'sp', wind:(c, f)=> ({ root:[0, -.10*c, .06*c], hips:[14*c - 6*f, 0, 0], neck:[-16*c, 0, 0], head:[-6*c, 0, 0], jaw:[10*c + 24*f, 0, 0] }) },
  scythe:{ act:'melee', wind:(c, f)=> ({ chest:[-10*c, -16*c, 0], armR:[-24*c, 0, -12*c], foreR:[-26*c, 0, 0], handR:[-50*c + 20*f, 0, 0], armL:[-10*c, 0, 6*c], handL:[-20*c, 0, 0], head:[4*c, 12*c, 0] }) },
  reap:{ act:'sp', wind:(c, f)=> ({ root:[0, .05*c, -.10*c], hips:[-6*c, 0, 0], chest:[-20*c, 0, 0], arm:[-34*c, 0, 40*c], fore:[-26*c, 0, 14*c], hand:[-60*c, 0, 0], jaw:[24*c, 0, 0], wingA:[0, 0, 30*c], tail1:[16*c, 0, 0] }) },
  leap:{ act:'dash', wind:(c, f)=> ({ root:[0, -.30*c + .20*f, -.12*c], hips:[8*c - 12*f, 0, 0], chest:[6*c, 0, 0], arm:[-16*c, 0, 10*c], hand:[-30*c, 0, 0], wingA:[0, 0, 24*c] }) },
  spores:{ act:'roar', wind:(c, f)=> ({ root:[0, -.06*c, 0], chest:[10*c - 14*f, 0, 0], tail1:[26*c, 0, 0], tail2:[14*c, 0, 0], wingA:[0, 0, 34*c], arm:[0, 0, 12*c] }) },
};
const move3d = (m)=> m ? MOVES3D[m] || MOVES3D[m.replace(/2$/, '')] : null;
const isRoll = (m)=> m === 'roll' || m === 'roll2';
// 骨の名前が違う体(きのこの冠・根の足)の、弱った姿。crest=冠のきのこ、ear=横の大きいきのこ
BOSS3D.mordrea_ssr = { top:2.02, eye:[.128, .785, .318], eyeR:.075, lid:[.085, .050, .030],
  doze:{ root:[0, -.10, 0], spine:[12, 0, 0], crest1:[10, 0, 8], ear1:[14, 0, -10], arm:[-26, 0, -20], fore:[-10, 0, 0] },
  // 弱ると(体力が残り少ない): うなだれ、きのこの冠がしおれ、腕が垂れ、息が荒くなる
  wear:(t)=>{ const s = Math.sin(t*3.2); return { spine:[15 + 4*s, 0, 3*Math.sin(t*1.3)], jaw:[13 + 7*s, 0, 0], crest1:[11 + 2*s, 0, 9], crest2:[6, 0, 5], ear1:[10, 0, -20 - 3*s], arm:[-12, 0, -17 + 3*s], fore:[-14, 0, 0] }; },
  raidCut:true, cut:{ c:[-.50, 1.46, .05], r:.36, o:[-.47, 1.40, .05], n:[-.80, .45, .40] } };   // レイドでも怒りの2段目で、本人の右のきのこが割れる
/* 表に無いボス(レイドの新しい版など)。目の光・まぶた・欠けは出ないが、姿勢と縁の光は同じに動く */
const BOSS_ANY = { top:2, eye:[0, 9, 0], eyeR:.001, lid:[.3, .3, .3], doze:DOZE_BIPED, cut:{ c:[0, 9, 0], r:.01, o:[0, 9, 0], n:[0, 1, 0] } };
export const bossDefOf = (key)=> BOSS3D[key] || BOSS_ANY;
const v = (a)=> new THREE.Vector3(...a);

/* 材質へボスの光り方を足す(個体ごとの材質。ほかのモンスターには影響しない) */
export function dressBoss(it, key){
  const D = bossDefOf(key);
  const u = it.bossU = {
    uEye:{ value:v(D.eye) }, uEyeR:{ value:D.eyeR }, uRage:{ value:0 }, uWeak:{ value:0 }, uGrey:{ value:0 },
    uPulse:{ value:new THREE.Color(0) }, uTime:{ value:0 }, uFloor:{ value:-1e6 }, uCut:{ value:0 }, uShut:{ value:0 }, uLid:{ value:v(D.lid) },
    uCutC:{ value:v(D.cut.c) }, uCutR:{ value:D.cut.r }, uCutO:{ value:v(D.cut.o) }, uCutN:{ value:v(D.cut.n).normalize() },
  };
  Object.assign(u, { uCry:{ value:0 }, uCryC:{ value:new THREE.Color(crystalColor(key)) }, uCryAt:{ value:Array.from({ length:CRYSTAL_SPOTS }, ()=> new THREE.Vector4(0, 9, 0, .01)) } });      // 強化個体
  it.bossDoze = D.doze; it.bossDef = D; it.bossKey = key;
  const m = it.mat;
  m.side = THREE.DoubleSide;                        // 欠けた断面から中が抜けて見えないように、裏の面も描く
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey();      // 質感(mon3d_surface.js)の上に重ねる
  m.customProgramCacheKey = ()=> prevKey + 'aramon-boss';
  m.onBeforeCompile = (s, r)=>{
    prev.call(m, s, r);
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBind; varying float vWorldY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvBind = position; vWorldY = (modelMatrix*vec4(transformed, 1.)).y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vBind; varying float vWorldY;
uniform vec3 uEye, uCutC, uCutO, uCutN, uPulse;
uniform float uEyeR, uRage, uWeak, uGrey, uTime, uFloor, uCut, uCutR, uShut, uCry; uniform vec3 uLid, uCryC; uniform vec4 uCryAt[${CRYSTAL_SPOTS}];
float cryH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if(vWorldY < uFloor) discard;                       // 倒れたとき、地面の下になった翼を描かない
float bCut = 9.;
if(uCut > .5 && distance(vBind, uCutC) < uCutR){
  bCut = -dot(vBind - uCutO, uCutN) + .016*sin(vBind.x*95. + vBind.z*61.) + .011*sin(vBind.z*170. - vBind.x*47.);   // 割れ口はぎざぎざ
  if(bCut < 0.) discard;
}`)
      .replace('#include <opaque_fragment>', `
vec3 bV = normalize(vViewPosition);
float bRim = pow(1. - abs(dot(normal, bV)), 2.4);
outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.3, .59, .11)))*.72, uGrey);
outgoingLight += uPulse*(.10 + 1.1*bRim);
outgoingLight += uRage*bRim*vec3(1.15, .10, .03);
if(uCry > 0.){      // 結晶に覆われた肌。面ごとに明るさが違い、境目が光る
  float cm = 0.; for(int i = 0; i < ${CRYSTAL_SPOTS}; i++) cm = max(cm, 1. - distance(vBind, uCryAt[i].xyz)/(uCryAt[i].w*1.55));
  cm *= smoothstep(.16, .34, distance(vec3(abs(vBind.x), vBind.yz), uEye));      // 顔は覆わない
  vec3 q = vBind*13.; q += .35*sin(q.yzx*1.7); vec3 c0 = floor(q); float d1 = 9., d2 = 9., id = 0.;
  if(cm > 0.) for(int x = -1; x < 2; x++) for(int y = -1; y < 2; y++) for(int z = -1; z < 2; z++){ vec3 c = c0 + vec3(x, y, z); float h = cryH(c), d = distance(q, c + vec3(h, fract(h*17.), fract(h*57.))); if(d < d1){ d2 = d1; d1 = d; id = h; } else if(d < d2) d2 = d; }
  float cIn = smoothstep(.16, .20, cm + .85*(id - .5)*(1. - cm)), cEdge = 1. - smoothstep(.0, .16, d2 - d1);
  vec3 cC = uCryC*(.10 + .45*fract(id*7.)) + mix(uCryC, vec3(1.), .5)*.35*step(.88, fract(id*7.)) + uCryC*(.75*cEdge*(.7 + .3*sin(uTime*2.2)) + .5*bRim);
  outgoingLight = mix(outgoingLight, cC, .94*cIn*uCry);
}
vec3 bE = vec3(abs(vBind.x), vBind.yz) - uEye;
float bEye = 1. - smoothstep(uEyeR*.45, uEyeR, length(bE));
if(uShut > .5) outgoingLight = mix(outgoingLight, uLid*(abs(bE.y + .010 + bE.x*.3) < .006 ? .12 : 1.), smoothstep(0., .35, bEye));   // 眠ると、まぶたを閉じる
outgoingLight += uRage*bEye*vec3(3.4, .35, .10);
outgoingLight += uCry*(1. - uShut)*bEye*(uCryC*2.6 + .35);
float bHead = 1. - smoothstep(.10, .46, length(vec3(vBind.x, vBind.yz - uEye.yz)));
outgoingLight += uWeak*bHead*(.05 + .75*bRim)*vec3(1.25, .72, .20);
if(uCut > .5){
  if(!gl_FrontFacing && bCut < 1.) outgoingLight = vec3(.16, .035, .012) + vec3(.9, .28, .05)*smoothstep(.09, 0., bCut);   // 断面の内側
  float bHot = 1. - smoothstep(0., .030, bCut);
  outgoingLight = mix(outgoingLight, vec3(1.7, .62, .14)*(.8 + .2*sin(uTime*6.)), bHot);
}
#include <opaque_fragment>`);
  };
  m.needsUpdate = true;
}

const clamp01 = (x)=> x < 0 ? 0 : x > 1 ? 1 : x;
const smooth = (x)=>{ x = clamp01(x); return x*x*(3 - 2*x); };

/* 骨へ足す角度(度)。MonsterRig.extra に渡す */
function bonesFor(it, b, t){
  if(!b.state) return b.low && it.bossDef.wear ? it.bossDef.wear(t) : null;
  if(b.state === 'roar'){
    const w = smooth(b.t/.35)*smooth(b.left/.4), sh = Math.sin(t*52)*1.6;
    return { hips:[-4*w, 0, 0], spine:[-4*w, 0, 0], chest:[-8*w, 0, 0], neck:[-4*w, sh*w, 0], head:[-6*w, sh*w, 0], jaw:[34*w + sh*w, 0, 0],
             arm:[14*w, 0, 26*w], wingA:[0, -14*w, 22*w], wing1:[0, 0, 10*w], tail1:[10*w, 0, 0] };
  }
  if(b.state === 'windup'){
    const c = b.k < .75 ? b.k/.75 : 1 - (b.k - .75)/.25, f = b.k < .75 ? 0 : (b.k - .75)/.25, M = move3d(b.move);
    if(M && M.wind) return M.wind(smooth(Math.min(1, b.k/.55)), smooth(f));
    if(b.dive || isRoll(b.move)) return null;
    return { chest:[-4*c + 12*f, 0, 0], neck:[8*c + 4*f, 0, 0], head:[8*c, 0, 0], jaw:[10*c + 22*f, 0, 0], arm:[22*c - 34*f, 0, 12*c], wingA:[0, -10*c, 16*c] };
  }
  if(b.state === 'stagger'){
    const s = Math.sin(b.t*13);
    return { spine:[-8*b.w, 0, s*4*b.w], chest:[-8*b.w, s*7*b.w, 0], neck:[4*b.w, s*10*b.w, 0], head:[4*b.w, 0, s*10*b.w], jaw:[26*b.w, 0, 0], arm:[-16*b.w, 0, (30 + s*10)*b.w], wingA:[0, 0, (14 + s*16)*b.w] };
  }
  if(b.state === 'dying'){
    const w = smooth(b.t/.8);
    return { neck:[14*w, 10*w, 0], head:[6*w, 0, 12*w], jaw:[20*w, 0, 0], arm:[-18*w, 0, 10*w], fore:[-20*w, 0, 0], wingA:[0, 0, -18*w], wingB:[0, 0, -10*w], tail1:[8*w, 0, 0] };
  }
  if(b.state === 'sleep') return it.bossDoze;
  if(b.state === 'flee'){ return { neck:[14, 0, 0], head:[8, 0, 0], jaw:[14 + 6*Math.sin(t*5), 0, 0], wingA:[0, 0, -12] }; }
  return null;
}
/* 1コマぶんの姿勢と色。b=explore.js の exploreBoss3d()、unit=モデルの1がワールドのいくつか */
export function poseBoss(it, b, t){
  const g = it.root.children[0], u = it.bossU;
  it.rig.extra = bonesFor(it, b, t);
  let pitch = 0, roll = 0, up = 0, sx = 1, sy = 1, side = 0;
  if(b.state === 'windup'){
    // 沈んで後ろへ反り、放つ直前に伸び上がって前へ
    const k = b.k;
    if(k < .75){ const q = smooth(k/.75); sy = 1 - .10*q; sx = 1 + .05*q; pitch = -.16*q; }
    else { const q = smooth((k - .75)/.25); sy = .90 + .16*q; sx = 1.05 - .07*q; pitch = -.16 + .34*q; }
    side = Math.sin(t*40)*.012*k;
  } else if(b.state === 'stagger'){
    pitch = -(.26 + .06*Math.sin(b.t*7))*b.w; roll = b.side*.12*b.w; up = .06*Math.abs(Math.sin(b.t*7))*b.w; side = Math.sin(b.t*31)*.03*b.w;
  } else if(b.state === 'dying'){
    // 膝が落ちてから横へ倒れ、地面で小さく跳ねる
    const q = clamp01((b.t - .12)/.72), f = q*q, bounce = b.t > .84 ? Math.sin(Math.min(1, (b.t - .84)/.35)*Math.PI)*.07 : 0;
    roll = b.side*(1.36*f - bounce); up = .30*f;
  } else if(b.state === 'sleep'){ sy = 1 + .02*Math.sin(t*1.6); sx = 1 - .01*Math.sin(t*1.6); }
  else if(b.state === 'flee'){ const p = t*3.4; roll = .07 + .08*Math.sin(p); pitch = .08; up = .03*Math.abs(Math.sin(p)); }
  const dt = Math.min(.1, Math.max(0, t - (it.poseT == null ? t : it.poseT))); it.poseT = t;
  const go = (k, to, sp)=> (it[k] = (it[k] || 0) + (to - (it[k] || 0))*(1 - Math.exp(-dt*sp)));
  // 予告が終わった瞬間に、その技の動作を始める(弾や範囲の側から始まる共通の動きは、その間は使わない)
  if(b.state === 'windup'){ it.lastMove = b.move; }
  else { const M = b.state ? null : move3d(it.lastMove); if(M && M.act){ it.rig.play(M.act, 0); it.actLock = t + .7; } it.lastMove = null; }
  // 潜る(ウネビ): 頭から地面へもぐり、下になった所は描かない。出るときは突き上げる
  const dv = go('diveV', b.dive ? 1 : 0, b.dive ? 11 : 15);
  if(dv > .004){ const q = smooth(dv); up -= 2.5*q; pitch += (b.dive ? .75 : -.55)*Math.sin(Math.PI*Math.min(1, dv*1.02)); sx = 1; sy = 1; side += Math.sin(t*46)*.02*(1 - q); }
  // 転がる(ドロマグ): 首と脚を甲羅へしまい、甲羅の真ん中を軸に前へ回る
  const rolling = isRoll(b.move) || b.charging && it.bossKey === 'doromag', rv = go('rollV', rolling ? 1 : 0, rolling ? 9 : 7);
  if(rv > .01 || it.rolled){
    it.rolled = rv > .01; const k = Math.max(.05, 1 - rv*.95), B = it.rig.bones; for(const n of ['neck', 'thighL', 'thighR', 'fthighL', 'fthighR', 'tail1']) if(B[n]) B[n].scale.setScalar(it.rolled ? k : 1);
    if(b.charging) it.rollA = (it.rollA || 0) + dt*11; else { const full = Math.round((it.rollA || 0)/(Math.PI*2))*Math.PI*2; it.rollA = rolling ? (it.rollA || 0) - dt*.5*(b.k || 0) : (it.rollA || 0) + (full - (it.rollA || 0))*(1 - Math.exp(-dt*7)); }
    const a = it.rollA*smooth(rv), py = .95, pz = -.05; pitch += a; up += py - (py*Math.cos(a) - pz*Math.sin(a)) + (b.charging ? .06*Math.abs(Math.sin(a*2)) : -.18*rv); it.rollZ = pz - (py*Math.sin(a) + pz*Math.cos(a)); if(b.state === 'windup'){ sy = 1; sx = 1; }
  } else it.rollZ = 0;
  g.rotation.set(pitch, 0, roll, 'YXZ'); g.position.set(side, up, it.rollZ || 0); g.scale.set(sx, sy, sx);
  // 強化個体: 初めて出たときに結晶を生やす。弱って倒れると光が消える
  const cry = b.variant === 'crystal';
  if(cry){ const c = growCrystal(it, it.bossKey), w = b.state === 'sleep' ? .35 : 1 - (b.grey || 0)*1.2; c.mesh.visible = true; u.uCryAt.value = c.spots; u.uCry.value = 1 - (b.grey || 0)*.4; tickCrystal(c, t, Math.max(0, w)*(b.rage ? 1.35 : 1)); }
  else if(it.cry){ it.cry.free(); it.cry = null; u.uCry.value = 0; }
  u.uTime.value = t; u.uRage.value = b.rage*(.75 + .25*Math.sin(t*7)); u.uWeak.value = b.weak; u.uGrey.value = b.grey; u.uCut.value = b.broken || (b.raidBroken && it.bossDef.raidCut) ? 1 : 0;
  u.uPulse.value.set(b.color || '#ffffff').multiplyScalar(b.pulse);
  u.uShut.value = b.state === 'sleep' || (b.state === 'dying' && b.t > .8) ? 1 : 0;
  u.uFloor.value = b.state === 'dying' ? b.floor : dv > .004 ? it.root.position.y - .02*it.root.scale.y : -1e6;
  if(it.cry) it.cry.mesh.visible = dv < .35;
}
