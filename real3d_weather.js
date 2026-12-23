/* =====================================================================
   天気の粒(雨・雪・砂・灰)と稲光。空・日差し・地面の色は data.js の themeWithWeather() が
   テーマの色として作るので、ここは「空中に舞う物」だけを描く。

   ・カメラのまわりの箱の中を回る点と線。位置は頂点シェーダーで回す(CPUは流れの積み上げだけ)
   ・見た目だけ。足の速さ・視界の広さ・弾道には触らない
   ・点の材質は探検の雪・花粉と同じ(real3d_explore_fx.js の buildMotes)
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { R3, heightAt } from './real3d_common.js';
import { buildMotes, stepMotes } from './real3d_explore_fx.js';

const MOTES = {   // vel=流れる向き(x, 上下, 奥)
  snow: [{ n:2400, box:900, h:620, size:6.5, color:0xffffff, op:0.95, vel:[90, -120, 50], sway:20 }],
  sand: [{ n:900, box:760, h:300, size:4.6, color:0xf0d29a, op:0.60, vel:[620, -16, 210], sway:14 },
         { n:60, box:900, h:200, size:150, color:0xd9b27a, op:0.10, vel:[380, 0, 130], sway:20 }],   // 流れる砂けむり
  ash:  [{ n:620, box:820, h:560, size:5.6, color:0x6d625c, op:0.85, vel:[34, -52, 18], sway:30 },
         { n:170, box:760, h:420, size:4.2, color:0xff9440, op:0.95, vel:[40, 46, 16], sway:34 }],   // 舞い上がる火の粉
  mist: [{ n:46, box:1300, h:130, size:360, color:0xe6efe8, op:0.12, vel:[26, 0, 10], sway:20 }],
};
const RAIN = { n:1700, box:640, h:480, len:46, vel:[70, -1500, 30] };
const SPLASH_N = 90, SPLASH_R = 460, SPLASH_T = 0.34;

function buildRain(){
  const n = R3.lite ? RAIN.n*0.55 | 0 : RAIN.n, p = new Float32Array(n*6), e = new Float32Array(n*2);
  for(let i=0;i<n;i++){
    const a = [Math.random(), Math.random(), Math.random()];
    p.set(a, i*6); p.set(a, i*6 + 3); e[i*2 + 1] = 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aEnd', new THREE.BufferAttribute(e, 1));
  const v = new THREE.Vector3(...RAIN.vel).normalize().multiplyScalar(RAIN.len);
  const m = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, toneMapped:false,
    uniforms:{ uCam:{ value:new THREE.Vector3() }, uOff:{ value:new THREE.Vector3() }, uBox:{ value:new THREE.Vector3(RAIN.box*2, RAIN.h, RAIN.box*2) }, uDir:{ value:v } },
    vertexShader:'attribute float aEnd; uniform vec3 uCam, uOff, uBox, uDir; varying float vA;\n'
      + 'void main(){ vec3 lo = uCam - uBox*0.5, w = lo + mod(position*uBox + uOff - lo, uBox); float d = distance(w, uCam);\n'
      + '  vA = smoothstep(40.0, 130.0, d)*(1.0 - smoothstep(uBox.x*0.32, uBox.x*0.5, d))*(0.35 + 0.65*aEnd);\n'
      + '  gl_Position = projectionMatrix*viewMatrix*vec4(w + uDir*aEnd, 1.0); }',
    fragmentShader:'varying float vA; void main(){ gl_FragColor = vec4(0.80, 0.87, 0.95, vA*0.62); }' });
  const o = new THREE.LineSegments(g, m);
  o.frustumCulled = false; o.renderOrder = 3;
  return o;
}
// 地面ではじける雨粒。小さな輪が広がって消える
function buildSplash(){
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPLASH_N*3), 3));
  g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(SPLASH_N), 1));
  const m = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, toneMapped:false, uniforms:{ uPx:{ value:600 } },
    vertexShader:'attribute float aT; uniform float uPx; varying float vT; void main(){ vT = aT; vec4 mv = modelViewMatrix*vec4(position, 1.0);\n'
      + '  gl_PointSize = clamp((5.0 + 15.0*aT)*uPx/max(1.0, -mv.z), 1.0, 60.0); gl_Position = projectionMatrix*mv; }',
    fragmentShader:'varying float vT; void main(){ vec2 q = (gl_PointCoord - 0.5)*2.0; q.y *= 2.6; float r = length(q);\n'
      + '  float a = smoothstep(0.55, 0.80, r)*(1.0 - smoothstep(0.80, 1.0, r))*(1.0 - vT)*0.55; if(a < 0.01) discard; gl_FragColor = vec4(0.88, 0.94, 1.0, a); }' });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false; o.renderOrder = 2; o.userData.life = new Float32Array(SPLASH_N).map(()=> Math.random());
  return o;
}

let kind = null, parts = [], lastT = 0, flashAt = 0, rolled = false;   // rolled=今の稲光の雷鳴を頼んだか
export function setWeather(scene, fx){
  for(const o of parts){ scene.remove(o); o.geometry.dispose(); o.material.dispose(); }
  parts = []; kind = fx || null; lastT = 0;
  if(!kind) return;
  if(kind === 'rain') parts = [buildRain(), buildSplash()];
  else parts = (MOTES[kind] || []).map(o=> { const m = buildMotes(R3.lite && o.n > 200 ? { ...o, n:o.n*0.55 | 0 } : o, o.size > 60 ? o.size*3 : 26); m.visible = true; return m; });
  for(const o of parts) scene.add(o);
  flashAt = performance.now()*0.001 + 6 + Math.random()*10;
}
/* 毎フレーム。戻り値=稲光の明るさ(0〜1。雨のときだけ、たまに光る) */
export function updateWeather(t, cp, px){
  if(!kind) return 0;
  const dt = lastT ? Math.max(0, Math.min(0.1, t - lastT)) : 0;
  lastT = t;
  if(kind !== 'rain'){ for(const p of parts) stepMotes(p, t, dt, cp, 1, 0, px); return 0; }
  const [rain, splash] = parts, u = rain.material.uniforms;
  u.uCam.value.set(cp.x, cp.z, cp.y);
  u.uOff.value.x = (u.uOff.value.x + RAIN.vel[0]*dt) % 1e5; u.uOff.value.y = (u.uOff.value.y + RAIN.vel[1]*dt) % (RAIN.h*400); u.uOff.value.z = (u.uOff.value.z + RAIN.vel[2]*dt) % 1e5;
  const L = splash.userData.life, pos = splash.geometry.attributes.position, at = splash.geometry.attributes.aT;
  for(let i=0;i<SPLASH_N;i++){
    L[i] += dt/SPLASH_T;
    if(L[i] >= 1 || !pos.array[i*3]){
      if(L[i] >= 1) L[i] -= Math.floor(L[i]);
      const a = Math.random()*6.283, r = 40 + Math.sqrt(Math.random())*SPLASH_R, x = cp.x + Math.cos(a)*r, y = cp.y + Math.sin(a)*r;
      pos.setXYZ(i, x, heightAt(x, y) + 2.5, y);
    }
    at.array[i] = L[i];
  }
  pos.needsUpdate = at.needsUpdate = true; splash.material.uniforms.uPx.value = px;
  // 稲光: 2回またたく
  const d = t - flashAt;
  if(d > 0.5){ flashAt = t + 11 + Math.random()*16; rolled = false; return 0; }
  if(d >= 0 && !rolled){ rolled = true; if(window.__aramonThunder) window.__aramonThunder(); }
  return d < 0 ? 0 : Math.max(0, 1 - Math.abs(d - 0.05)/0.05, (1 - Math.abs(d - 0.24)/0.16)*0.7);
}
