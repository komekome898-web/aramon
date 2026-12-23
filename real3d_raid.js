/* =====================================================================
   リアルマップ: レイドの闘技場(ボスの巣の割れ目の光 / 闘技場を囲む氷柱・岩柱)

   ・**見た目だけで、当たり判定は無い。** 割れ目は地面に貼りついた光、柱は動ける範囲(WORLD)の外に立てる
     (歩ける所に「すり抜ける岩」を置かない)
   ・色は版の舞台の glow(data.js の RAID_EDITIONS[].map.glow)。雪の舞台なら氷柱、それ以外は岩柱
   ・怒り・咆哮・討伐に合わせた明るさは window.__aramonRaidArena(raid_cine.js が毎コマ書く)を読むだけ
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { R3, heightAt, hash2 } from './real3d_common.js';

const NEST_R = 1700;              // 割れ目の光が届く半径(ボスの巣の中心から)
const PILLARS = 46;
const U = { uTime:{ value:0 }, uRage:{ value:0 }, uRoar:{ value:0 }, uOff:{ value:0 }, uGlow:{ value:new THREE.Color() }, uHaze:{ value:new THREE.Color() } };

/* ひび割れの模様。毎コマ計算すると重いので、始めに1回だけ絵にしておく。
   R=ひびの線までの距離(ボロノイの辺。0.25で頭打ち) / G=途切れ具合 / B=光の流れのむら */
const TEX = 512;
let crackTex = null;
function crackTexture(){
  if(crackTex) return crackTex;
  const h = (x, y)=> hash2(x, y), noise = (x, y)=>{ const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f*f*(3 - 2*f); g = g*g*(3 - 2*g);
    return (h(i, j)*(1 - f) + h(i + 1, j)*f)*(1 - g) + (h(i, j + 1)*(1 - f) + h(i + 1, j + 1)*f)*g; };
  const cells = 16, off = 8, px = new Float32Array(cells*cells), py = new Float32Array(cells*cells);      // 母点は先に作っておく
  for(let j=0;j<cells;j++) for(let i=0;i<cells;i++){ px[j*cells+i] = i + h(i, j + 31); py[j*cells+i] = j + h(i + 57, j); }
  const d = new Uint8Array(TEX*TEX*4), ss = (a, b, x)=>{ x = Math.max(0, Math.min(1, (x - a)/(b - a))); return x*x*(3 - 2*x); };
  for(let v=0;v<TEX;v++) for(let u=0;u<TEX;u++){
    const wx = (u/(TEX - 1)*2 - 1)*NEST_R, wy = (v/(TEX - 1)*2 - 1)*NEST_R, r = Math.hypot(wx, wy); if(r > NEST_R) continue;
    const x = (wx + (noise(wx*.011 + 50, wy*.011 + 50) - .5)*70)*.0042 + off, y = (wy + (noise(wx*.011 + 90, wy*.011 + 90) - .5)*70)*.0042 + off, ci = Math.floor(x), cj = Math.floor(y);
    let m = 9, mx = 0, my = 0; const near = [];
    for(let b=-2;b<=2;b++) for(let a=-2;a<=2;a++){ const i = ci + a, j = cj + b; if(i < 0 || j < 0 || i >= cells || j >= cells) continue; const X = px[j*cells+i] - x, Y = py[j*cells+i] - y, q = X*X + Y*Y; near.push(X, Y); if(q < m){ m = q; mx = X; my = Y; } }
    let e = 9; for(let n=0;n<near.length;n+=2){ const X = near[n], Y = near[n+1], dx = X - mx, dy = Y - my, l = Math.hypot(dx, dy); if(l > .001) e = Math.min(e, (.5*(mx + X)*dx + .5*(my + Y)*dy)/l); }
    const k = (v*TEX + u)*4; d[k] = Math.min(255, e/.25*255); d[k+1] = 255*ss(.22, .62, noise(wx*.0036 + 20, wy*.0036 + 20) + .42*(1 - r/NEST_R)); d[k+2] = 255*noise(wx*.006 + 70, wy*.006 + 70); d[k+3] = 255;
  }
  crackTex = new THREE.DataTexture(d, TEX, TEX); crackTex.magFilter = THREE.LinearFilter; crackTex.minFilter = THREE.LinearMipmapLinearFilter; crackTex.generateMipmaps = true; crackTex.anisotropy = 4; crackTex.needsUpdate = true;
  return crackTex;
}
/* 地面に沿う円盤。中心ほど細かく刻む */
function nestMesh(cx, cy){
  const RN = 40, SN = 96, pos = new Float32Array((RN + 1)*(SN + 1)*3), uv = new Float32Array((RN + 1)*(SN + 1)*2), idx = [];
  for(let i=0;i<=RN;i++) for(let j=0;j<=SN;j++){
    const r = NEST_R*Math.pow(i/RN, 1.15), a = j/SN*Math.PI*2, x = Math.cos(a)*r, y = Math.sin(a)*r, k = i*(SN + 1) + j;
    pos[k*3] = cx + x; pos[k*3+1] = heightAt(cx + x, cy + y) + 1.2; pos[k*3+2] = cy + y; uv[k*2] = x; uv[k*2+1] = y;
    if(i < RN && j < SN) idx.push(k, k + 1, k + SN + 1, k + 1, k + SN + 2, k + SN + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ uniforms:{ ...U, uCrack:{ value:crackTexture() } }, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3,
    vertexShader:'varying vec2 vP; varying float vD; void main(){ vP = uv; vec4 v = viewMatrix*vec4(position, 1.); vD = -v.z; gl_Position = projectionMatrix*v; }',
    fragmentShader:`varying vec2 vP; varying float vD; uniform float uTime, uRage, uRoar, uOff; uniform vec3 uGlow;
uniform sampler2D uCrack;
void main(){
  float r = length(vP), R = r/${NEST_R.toFixed(1)}; if(R > .99) discard;
  vec3 k = texture2D(uCrack, vP/(${NEST_R.toFixed(1)}*2.) + .5).rgb; float e = k.r*.25;
  float w = mix(.050, .010, smoothstep(.1, .95, R));
  float aa = fwidth(e)*1.2, core = 1. - smoothstep(w*.35, w*.35 + aa + .012, e), halo = exp(-e*13.);
  float keep = k.g;                                                                    // ところどころ途切れる
  float run = .55 + .45*sin(r*.012 - uTime*(1.4 + 2.2*uRage) + k.b*5.);        // 中心から外へ光が走る
  float wave = exp(-pow((R - (1. - uRoar)*1.25)*9., 2.))*uRoar*1.6;                     // 咆哮で外へ広がる波
  float fade = (1. - smoothstep(.55, 1., R))*(1. - smoothstep(1900., 3000., vD))*(1. - uOff);
  float a = (core*(.22 + .55*run) + halo*(.06 + .16*run))*keep*(.60 + .55*uRage) + (core + halo*.6)*wave + exp(-R*7.)*.20;
  vec3 c = mix(uGlow, vec3(1., .20, .07), uRage*.75);
  gl_FragColor = vec4((c + core*run*.20)*a*fade, 1.);
}` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3; mesh.frustumCulled = false;
  return mesh;
}

/* 闘技場を囲む柱。根元が光り、上は空の霞に溶ける */
function pillarMesh(bounds, volcanoes, ice){
  const geo = new THREE.CylinderGeometry(ice ? .02 : .22, 1, 1, ice ? 6 : 7, ice ? 3 : 5); geo.translate(0, .5, 0);
  const p = geo.attributes.position;
  for(let i=0;i<p.count;i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (ice ? .16 : .34)*(hash2(Math.round(x*7) + Math.round(y*5)*3, Math.round(z*7)) - .5)*2*(y < .98 ? 1 : .3); p.setXYZ(i, x*k, y, z*k); }
  geo.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: ice ? 0x5f8fc4 : 0x1d1714, roughness: ice ? .22 : .95, metalness: 0, envMapIntensity: ice ? 1.1 : .35, flatShading:true, fog:false });
  m.onBeforeCompile = (s)=>{
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp, vFar;').replace('#include <project_vertex>', '#include <project_vertex>\nvUp = position.y; vFar = -mvPosition.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp, vFar; uniform vec3 uGlow, uHaze; uniform float uRage, uRoar, uTime;')
      .replace('#include <opaque_fragment>', `float rm = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.);
vec3 gl = mix(uGlow, vec3(1., .20, .07), uRage*.75);
outgoingLight += gl*(exp(-vUp*5.)*(.30 + .25*uRage + .8*uRoar) + rm*${ice ? '.30' : '.10'});
outgoingLight = mix(outgoingLight, uHaze, .62*smoothstep(900., 4600., vFar));
#include <opaque_fragment>`);
  };
  const cx = bounds.w/2, cy = bounds.h/2, base = Math.min(bounds.w, bounds.h)/2, list = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  for(let i=0;i<PILLARS;i++) for(let k=0;k<3;k++){
    const a = (i + .6*hash2(i, k + 1))/PILLARS*6.283, c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const r = base/c*1.03 + 90 + 420*hash2(i + 3, k) + k*60, x = cx + Math.cos(a)*r, y = cy + Math.sin(a)*r;      // 四角い世界の外側に沿わせる
    if((volcanoes || []).some((v)=> Math.hypot(v.x - x, v.y - y) < v.radius*1.05)) continue;
    const H = (k ? 200 : 460) + (k ? 320 : 760)*Math.pow(hash2(i + 9, k + 5), 1.5), w = H*(ice ? .13 : .19)*(.8 + .5*hash2(i, k + 8));
    const lean = .10 + .28*hash2(i + 5, k + 2);                                        // 外から内へ倒れかかる
    E.set(-Math.sin(a)*lean, hash2(i, k)*6.28, Math.cos(a)*lean, 'YXZ'); Q.setFromEuler(new THREE.Euler(-Math.sin(a)*lean, 0, Math.cos(a)*lean)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), E.y));
    list.push(M.compose(new THREE.Vector3(x, heightAt(x, y) - 30, y), Q, new THREE.Vector3(w, H, w)).clone());
  }
  const mesh = new THREE.InstancedMesh(geo, m, list.length); list.forEach((t, i)=> mesh.setMatrixAt(i, t)); mesh.frustumCulled = false;
  return mesh;
}

/* raid={ x, y, glow, ice }(render.js が渡す)。real3d.js の buildWorldObjects から呼ぶ */
export function buildRaidArena(raid, bounds, volcanoes){
  const g = new THREE.Group();
  U.uGlow.value.set(raid.glow); U.uHaze.value.setHex(R3.theme.haze);
  g.add(nestMesh(raid.x, raid.y), pillarMesh(bounds, volcanoes, raid.ice));
  return g;
}
export function animateRaidArena(t){
  const s = window.__aramonRaidArena || {}, near = (u, v, k)=>{ u.value += ((v || 0) - u.value)*k; };
  U.uTime.value = t%1000; near(U.uRage, s.rage, .05); U.uRoar.value = s.roar || 0; near(U.uOff, s.off, .2);
}
