/* =====================================================================
   3Dモンスターの質感(毛・髪・布・うろこ・金属)

   どの画素がどの質感かは、モデルの2枚目の材質の絵に焼いてある(tools/mon3d/surface.py の表)。
     R = やわらかさ(0=布 / 0.5=ふつう / 1=毛)  G = ざらつき  B = 金属
   ここはそれを読んで光の当たり方を変えるだけで、色の絵は触らない。
   ・毛と布: 光と影の境目をぼかし、縁に毛羽の明るさをのせる
   ・髪: 毛の流れを横切る光の輪
   ・金属・うろこ・角: 空・地面・明かりの映り込み(絵は使わず式で作るので、読み込みも画像メモリも増えない)
   ・毛足: 体の表面を少しずつふくらませた層を重ね、毛の形に抜く。大きく映るときだけ
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

const FUR_MAX = .08;                     // tools/mon3d/build.py と同じ値
/* 怒りの色(設計図の EXTRA の rage)。青い所だけを、明るさはそのままにその色へ寄せる。強さは mat.userData.rage.value */
const RAGE = /* glsl */`
vec3 rageTint(vec3 c){ float l = dot(c, vec3(.35, .45, .20)); return mix(c, uRageC*(.06 + 1.25*l) + vec3(.08*l*l), uRage*smoothstep(.02, .22, c.b - c.r)); }
`;
const GET = ['getX', 'getY', 'getZ', 'getW'];
const LAYERS = 7;                        // 毛足の層の数
const STRAND = .0115;                    // 毛の間隔(モデル単位)

const LIT = /* glsl */`
{
  float mSoft = texelSoft*2. - 1., mHair = clamp(mSoft, 0., 1.), mCloth = clamp(-mSoft, 0., 1.);
  float mGloss = 1. - roughnessFactor, mFuzz = mHair*smoothstep(.2, .6, roughnessFactor), mStrand = mHair*smoothstep(.62, .48, roughnessFactor);
  vec3 N = normal, V = normalize(vViewPosition), up = normalize((viewMatrix*vec4(0., 1., 0., 0.)).xyz);
  float nv = clamp(dot(N, V), 0., 1.), edge = 1. - nv;
  vec3 base = diffuseColor.rgb;
#if NUM_DIR_LIGHTS > 0
  vec3 L = directionalLights[0].direction, Lc = directionalLights[0].color;
  float nl = dot(N, L), soft = max(mHair, mCloth*.8);
  // 影の境目をやわらかく。毛や布の中で光が回り、陰は濃くならずに色づく
  float wrap = pow(clamp((nl + .55)/1.55, 0., 1.), 1.5) - clamp(nl, 0., 1.);
  reflectedLight.directDiffuse += max(wrap, 0.)*soft*.85*Lc*RECIPROCAL_PI*base*mix(vec3(1.), normalize(base + .05)*1.5, .35);
  // 髪の光の輪。毛の流れは「上から下」とみなす
  vec3 T = normalize(up - N*dot(up, N) + 1e-4), H = normalize(L + V);
  float ruffle = (dot(base, vec3(.33)) - .3)*.35;
  float t1 = dot(normalize(T + N*(ruffle - .08)), H), t2 = dot(normalize(T + N*(ruffle + .16)), H);
  float s1 = pow(max(0., 1. - t1*t1), 70.), s2 = pow(max(0., 1. - t2*t2), 18.), face = smoothstep(-.25, .5, nl);
  reflectedLight.directSpecular += mStrand*face*Lc*(s1*.075*mix(vec3(1.), base, .35) + s2*.16*base);
#endif
  // 縁の毛羽。布は薄く広く、毛は明るく
  vec3 pale = mix(base, vec3(dot(base, vec3(.33))), .25) + .05;
  reflectedLight.indirectDiffuse += pale*(mFuzz*1.15*pow(edge, 2.2) + mCloth*(.35 + .65*roughnessFactor)*.95*pow(edge, 2.8))*(.55 + .45*clamp(dot(N, up)*.5 + .7, 0., 1.));
  // 映り込み
  vec3 R = normalize((vec4(reflect(-V, N), 0.)*viewMatrix).xyz);
  float blur = .06 + roughnessFactor*.75, y = R.y;
  vec3 room = mix(vec3(.20, .16, .12), vec3(.36, .46, .60), smoothstep(-blur, blur, y));
  room += vec3(.95, .92, .84)*exp(-pow((y - .10)/(.10 + blur*.5), 2.))*.75;                                         // 地平の明るさ
  float az = dot(normalize(R.xz + 1e-4), vec2(-.55, .83));
  room += vec3(2.6, 2.45, 2.2)*smoothstep(.62 - blur*.6, .72 + blur*.5, az)*smoothstep(.12 - blur*.4, .30 + blur*.4, y)*(1. - .55*smoothstep(.65, .95, y));   // 斜め上の大きな窓
  room += vec3(1.1, 1.2, 1.4)*smoothstep(.55 - blur*.5, .8 + blur*.4, -az)*smoothstep(.0, .5, y)*.6;
  float fr = pow(edge, 5.), g2 = mGloss*mGloss;
  vec3 mir = mix(vec3(.045 + .30*fr*g2)*(1. + 2.2*g2), base*1.15 + .06 + .35*fr, metalnessFactor);
  reflectedLight.indirectSpecular += room*mir*mix(g2, .55 + .45*mGloss, metalnessFactor)*(1. - .8*max(mHair, mCloth*.7));
  // 自分から光る分(元絵の塗りに寄せる明るさ)は、金属では抑えて映り込みに場所をゆずる
  totalEmissiveRadiance *= 1. - .62*metalnessFactor;
}
`;

function chain(mat, key, fn){
  const prev = mat.onBeforeCompile, pk = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (s, r)=>{ prev.call(mat, s, r); fn(s); };
  mat.customProgramCacheKey = ()=> pk + key;
}
/* 材質に質感を足す。info=モデルに書いてある情報。古い形のモデル(surf が無い)には何もしない */
export function dressSurface(mat, info){
  if(!info || !info.surf || !mat.roughnessMap) return mat;
  mat.metalness = 1;
  if(info.rage){
    const u = mat.userData.rage = { value:0 };
    chain(mat, '|rage', (s)=>{
      s.uniforms.uRage = u; s.uniforms.uRageC = { value:new THREE.Color(...info.rage) };
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRage; uniform vec3 uRageC;' + RAGE)
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = rageTint(diffuseColor.rgb);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = rageTint(totalEmissiveRadiance)*(1. + .15*uRage);');
    });
  }
  chain(mat, '|surf', (s)=>{
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat texelSoft = texelRoughness.r;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + LIT);
  });
  return mat;
}

/* ---- 毛足 ---- */
/* 毛のある面だけを取り出し、層の数だけ重ねた網。モデルごとに1回だけ作る */
function furGeometry(g){
  if(g.userData.fur !== undefined) return g.userData.fur;
  const F = g.attributes._fur; if(!F) return g.userData.fur = null;
  const src = g.index.array, pick = [], map = new Map();
  for(let i=0;i<src.length;i+=3){
    if(!F.getX(src[i]) || !F.getX(src[i+1]) || !F.getX(src[i+2])) continue;
    for(let k=0;k<3;k++){ const v = src[i+k]; if(!map.has(v)) map.set(v, map.size); pick.push(map.get(v)); }
  }
  if(!pick.length) return g.userData.fur = null;
  const n = map.size, from = [...map.keys()], o = new THREE.BufferGeometry();
  for(const [name, type] of [['position', Float32Array], ['normal', Float32Array], ['uv', Float32Array], ['skinIndex', Uint8Array], ['skinWeight', Float32Array]]){
    const a = g.attributes[name], z = a.itemSize, d = new type(n*z*LAYERS), one = new type(n*z);
    from.forEach((v, i)=>{ for(let k=0;k<z;k++) one[i*z + k] = a[GET[k]](v); });
    for(let l=0;l<LAYERS;l++) d.set(one, l*n*z);
    o.setAttribute(name, new THREE.BufferAttribute(d, z));
  }
  const f = new Float32Array(n*2*LAYERS), idx = new (n*LAYERS > 65535 ? Uint32Array : Uint16Array)(pick.length*LAYERS);
  for(let l=0;l<LAYERS;l++){
    from.forEach((v, i)=>{ f[(l*n + i)*2] = F.getX(v)*FUR_MAX; f[(l*n + i)*2 + 1] = (l + 1)/LAYERS; });
    pick.forEach((v, i)=>{ idx[l*pick.length + i] = v + l*n; });
  }
  o.setAttribute('furAt', new THREE.BufferAttribute(f, 2)); o.setIndex(new THREE.BufferAttribute(idx, 1)); o.boundingSphere = g.boundingSphere;
  return g.userData.fur = o;
}
/* 1体に毛足を着せる。返した網の visible を、大きく映るときだけ立てる。毛の無い体は null */
export function growFur(mesh, mat, info){
  if(!info || !info.surf) return null;
  const g = furGeometry(mesh.geometry); if(!g) return null;
  const m = mat.clone(); dressSurface(m, info);
  chain(m, '|fur', (s)=>{
    s.uniforms.uCell = { value:(info.tpu || .32)*STRAND };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 furAt; varying float vFur;')
      // 根元は立ち、先は重みで下へなびく
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFur = furAt.y;\ntransformed += normalize(objectNormal + vec3(0., -.75*furAt.y, 0.))*furAt.x*furAt.y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vFur; uniform float uCell;
vec2 furHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz)*q.zy); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
{
  vec2 c = vRoughnessMapUv/uCell, id = floor(c), f = fract(c) - .5; vec2 r = furHash(id);
  float tall = .45 + .55*r.x, d = length(f - (r - .5)*.5), w = .56*(1. - vFur/tall);
  float px = fwidth(c.x) + fwidth(c.y), a = smoothstep(w + .10 + px*.35, w - .10 - px*.35, d)*smoothstep(tall + .05, tall - .10, vFur);
  a = mix(a, .75*(1. - vFur)*(1. - vFur), smoothstep(1.1, 2.6, px));      // 毛1本が画素より細いときは、ぼんやりした毛羽にする
  a *= smoothstep(.70, .86, texelRoughness.r);
  if(a < .03) discard;
  diffuseColor.a = a;
  diffuseColor.rgb *= .80 + .42*vFur + (r.y - .5)*.30;                    // 根元は暗く、先は明るく
}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= .80 + .42*vFur;');
  });
  m.transparent = true; m.depthWrite = false;
  const f = new THREE.SkinnedMesh(g, m); f.name = 'fur'; f.frustumCulled = false; f.bind(mesh.skeleton, mesh.bindMatrix); f.renderOrder = 1; mesh.parent.add(f);
  return f;
}

/* ---- 透ける部品(クラゲの傘・ガラス)。設計図の CLEAR にある部品だけを別の網に分け、後から重ねて描く ----
   濃さ1の部品は「床に落ちる光」で、絵の明るさがそのまま濃さになる。
   正面から見ると薄く、縁へ回り込むほど濃い。奥にある物(灯り・骨組み)はそのまま透けて見える。無い体は null */
export function splitClear(meshes, mat, info){
  if(!meshes[0] || !meshes[0].geometry.attributes._clear) return null;
  const m = mat.clone(); dressSurface(m, info);
  chain(m, '|clear', (s)=>{
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _clear; varying float vClear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvClear = _clear;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vClear;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if(vClear > .99){      // 床に落ちる光: 絵の明るさがそのまま濃さになる
  float l = max(max(sampledDiffuseColor.r, sampledDiffuseColor.g), sampledDiffuseColor.b); diffuseColor.rgb = vec3(0.); totalEmissiveRadiance = pow(sampledDiffuseColor.rgb/max(l, .05), vec3(1.7))*.85; diffuseColor.a = smoothstep(.02, .75, l)*.85;
} else { float edge = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.a = mix(vClear, .96, pow(edge, 1.7)); totalEmissiveRadiance *= 1. + .8*edge; }`);
  });
  m.transparent = true; m.depthWrite = false; if(info.open) m.side = THREE.DoubleSide;      // open=1枚の膜(内側からも見える)
  for(const o of meshes) if(o){
    const g = o.geometry; let c = g.userData.clear;
    if(!c){      // 三角形を、透ける物と透けない物へ分ける(モデルごとに1回)
      const F = g.attributes._clear, a = g.index.array, on = [], off = [];
      for(let i = 0; i < a.length; i += 3) (F.getX(a[i]) > 0 ? on : off).push(a[i], a[i + 1], a[i + 2]);
      c = g.userData.clear = new THREE.BufferGeometry(); for(const k in g.attributes) c.setAttribute(k, g.attributes[k]);
      c.setIndex(new THREE.BufferAttribute(new a.constructor(on), 1)); g.setIndex(new THREE.BufferAttribute(new a.constructor(off), 1));
    }
    const q = new THREE.SkinnedMesh(c, m); q.name = 'clear'; q.frustumCulled = false; q.renderOrder = 2; q.bind(o.skeleton, o.bindMatrix); o.add(q);
  }
  return m;
}
