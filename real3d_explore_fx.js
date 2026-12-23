/* =====================================================================
   探検モード: 戦いで地形に残る物と、地域の空気に舞う物

   ・技の跡(穴・焦げ・えぐれ・爪痕・足跡) … exploreState.scars を読んで地面へ焼く
   ・飛び散る岩の破片                      … exploreState.debris を読んで1つの InstancedMesh で描く
   ・雪・花粉                              … カメラのまわりの箱の中を回る点

   何を・いつ・どこへ出すかを決めるのは explore.js(exploreScar / exploreDebris)。
   ここは描くだけで、当たり判定は持たない。描画命令は全部で4つに収める。
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { meshHeightAt } from './real3d_zone.js';
import { ENV_INTENSITY, hash2, exploreWeights, exploreMixColor, exploreRegionColors } from './real3d_common.js';

/* ---- 技の跡 ----
   枠(SCAR_SLOTS)ごとに地形へ沿わせた格子を1枚。絵は R=土を掘り返した強さ(地面を暗くし、土の色を足す) / G=赤熱。
   塗りは「下地×a + 光」(blendFunc ONE, SRC_ALPHA)の1回で済ませる */
const SCAR_SLOTS = 28;          // explore.js の EXPLORE_SCAR_MAX と同じ値(枠が足りないと描かれない)
const SCAR_GRID = 13, SCAR_LIFT = 1.5;
const SCAR_PULL = 0.03;         // 深度だけカメラへ寄せる割合(real3d_zone.js の EX_MARK_PULL と同じ考え方。雪面が跡を突き抜けるのを防ぐ)
const SCAR_KINDS = ['crater', 'scorch', 'trench', 'claw', 'print'];
let scarTex = null;
function getScarTex(){
  if(scarTex) return scarTex;
  const C = 256, cv = document.createElement('canvas');
  cv.width = C*4; cv.height = C*2;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'lighter';
  const R = (i, j)=> hash2(i*1.71 + 3.3, j*2.37 + 1.9);
  const cell = (k, draw)=>{
    g.save(); g.translate((k%4)*C, Math.floor(k/4)*C);
    g.beginPath(); g.rect(0, 0, C, C); g.clip();
    draw(); g.restore();
  };
  const blob = (x, y, r, a, ch)=>{
    const gr = g.createRadialGradient(x, y, 0, x, y, r), c = ch || '255,0,0';
    gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(0.55, `rgba(${c},${a*0.6})`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  };
  const crack = (x, y, a, len, w, col, seed)=>{
    g.strokeStyle = col; g.lineCap = 'round';
    for(let i=0;i<8;i++){
      const l = len/8, na = a + (R(seed, i) - 0.5)*0.9;
      const nx = x + Math.cos(na)*l, ny = y + Math.sin(na)*l;
      g.lineWidth = Math.max(0.8, w*(1 - i/8.5));
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      if(i === 3 && len > 60) crack(nx, ny, na + (R(seed, 40) > 0.5 ? 0.8 : -0.8), len*0.35, w*0.5, col, seed + 17);
      x = nx; y = ny;
    }
  };
  // 穴: 中央のくぼみと、外へ走るひび
  cell(0, ()=>{
    for(let i=0;i<46;i++){ const a = R(i, 1)*6.283, r = Math.sqrt(R(i, 2))*62; blob(128 + Math.cos(a)*r, 128 + Math.sin(a)*r, 16 + R(i, 3)*26, 0.13); }
    blob(128, 128, 78, 0.62);
    for(let i=0;i<13;i++){ const a = i/13*6.283 + R(i, 5)*0.4; crack(128 + Math.cos(a)*22, 128 + Math.sin(a)*22, a, 62 + R(i, 6)*36, 4.6, 'rgba(255,0,0,0.75)', i*3); }
    for(let i=0;i<9;i++){ const a = i/9*6.283 + 0.3; crack(128, 128, a, 40 + R(i, 7)*26, 3.4, 'rgba(0,255,0,0.8)', i*5 + 90); }
    blob(128, 128, 40, 0.34, '0,255,0');
  });
  // 焦げ: 左の付け根から右へ広がる扇
  cell(1, ()=>{
    for(let i=0;i<230;i++){
      const u = Math.pow(R(i, 1), 0.8), v = (R(i, 2)*2 - 1)*0.86;
      blob(10 + u*226, 128 + v*(16 + u*92), 10 + u*22, 0.24*(1.12 - u*0.72));
    }
    for(let i=0;i<34;i++){ const u = R(i, 4)*0.7, v = (R(i, 5)*2 - 1)*0.5; blob(14 + u*220, 128 + v*(12 + u*84), 5 + R(i, 6)*10, 0.4*(1 - u), '0,255,0'); }
  });
  // えぐれ: 突進した向きに走る溝
  cell(2, ()=>{
    for(let k=0;k<7;k++){
      const y0 = 128 + (k - 3)*21 + (R(k, 1) - 0.5)*10, w = 7 + R(k, 2)*9, s = R(k, 3)*30, e = 256 - R(k, 4)*40;
      for(let x=s; x<e; x+=5){ const end = Math.min(1, (x - s)/40, (e - x)/40); blob(x, y0 + Math.sin(x*0.05 + k)*3 + (R(k, x) - 0.5)*4, w, 0.24*end); }
    }
    for(let i=0;i<50;i++) blob(20 + R(i, 7)*216, 128 + (R(i, 8) - 0.5)*150, 8 + R(i, 9)*14, 0.13);
  });
  // 爪痕: 横へ払った4本の弧
  cell(3, ()=>{
    for(let k=0;k<4;k++){
      const rr = 92 + k*30;
      for(let i=0;i<=60;i++){
        const t = i/60, a = -0.86 + t*1.72, w = 8.5*Math.sin(Math.PI*Math.min(1, t*1.08)) + 1;
        blob(-22 + Math.cos(a)*rr*1.25, 128 + Math.sin(a)*rr*1.05, w + R(i, k)*2.5, 0.34);
      }
    }
  });
  // 足跡: 足裏と3本の指
  cell(4, ()=>{
    blob(104, 128, 52, 0.55); blob(104, 128, 34, 0.35);
    for(const a of [-0.62, 0, 0.62]) for(let i=0;i<5;i++) blob(140 + Math.cos(a)*i*16, 128 + Math.sin(a)*(20 + i*16), 21 - i*3.4, 0.34);
  });
  scarTex = new THREE.CanvasTexture(cv);
  scarTex.colorSpace = THREE.NoColorSpace;
  scarTex.anisotropy = 4;
  return scarTex;
}
function buildScars(){
  const n = SCAR_SLOTS*SCAR_GRID*SCAR_GRID;
  const g = new THREE.BufferGeometry();
  const attr = (name, size)=>{ const a = new THREE.BufferAttribute(new Float32Array(n*size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
  attr('position', 3); attr('uv', 2); attr('aScar', 2);   // aScar = 濃さ / 赤熱
  const idx = [];
  for(let s=0;s<SCAR_SLOTS;s++){
    const o = s*SCAR_GRID*SCAR_GRID;
    for(let i=0;i<SCAR_GRID-1;i++) for(let j=0;j<SCAR_GRID-1;j++){
      const a = o + i*SCAR_GRID + j, b = a + SCAR_GRID;
      idx.push(a, b, a+1, a+1, b, b+1);
    }
  }
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms:{ uTex:{ value:getScarTex() }, uFog:{ value:0 }, uHot:{ value:new THREE.Color(1.0, 0.34, 0.06) } },
    vertexShader:'attribute vec2 aScar; varying vec2 vUv; varying vec2 vS; varying float vD;\n'
      + 'void main(){ vUv = uv; vS = aScar; vec4 mv = modelViewMatrix*vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix*mv;\n'
      + `  vec4 n = projectionMatrix*vec4(mv.xyz*${(1 - SCAR_PULL).toFixed(3)}, 1.0); if(n.w > 0.0) gl_Position.z = n.z/n.w*gl_Position.w; }`,
    fragmentShader:'uniform sampler2D uTex; uniform float uFog; uniform vec3 uHot; varying vec2 vUv; varying vec2 vS; varying float vD;\n'
      + 'void main(){\n'
      + '  if(vS.x <= 0.002) discard;\n'
      + '  vec2 t = texture2D(uTex, vUv).rg; float f = exp(-uFog*uFog*vD*vD);\n'
      + '  float dark = min(0.80, t.r*0.95)*vS.x*f;\n'
      + '  gl_FragColor = vec4(uHot*t.g*t.g*vS.y*f + vec3(0.19, 0.115, 0.055)*dark, 1.0 - dark); }',
    transparent:true, depthWrite:false, side:THREE.DoubleSide,
    polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-8,
    blending:THREE.CustomBlending, blendEquation:THREE.AddEquation, blendSrc:THREE.OneFactor, blendDst:THREE.SrcAlphaFactor,
  });
  m.toneMapped = false;
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.visible = false;
  mesh.userData.slots = new Array(SCAR_SLOTS).fill(null);
  return mesh;
}
function layScar(mesh, slot, s){
  const cache = new Map();
  const g = mesh.geometry, P = g.attributes.position, U = g.attributes.uv, N = SCAR_GRID;
  const k = Math.max(0, SCAR_KINDS.indexOf(s.kind)), cu = (k%4)/4, cv = 1 - (Math.floor(k/4) + 1)/2;
  const c = Math.cos(s.ang), n = Math.sin(s.ang), o = slot*N*N;
  for(let i=0;i<N;i++) for(let j=0;j<N;j++){
    const u = i/(N-1), v = j/(N-1), a = (u*2 - 1)*s.hl, b = (v*2 - 1)*s.hw, q = o + i*N + j;
    const x = s.x + c*a - n*b, y = s.y + n*a + c*b;
    P.setXYZ(q, x, meshHeightAt(x, y, cache).h + SCAR_LIFT, y);
    U.setXY(q, cu + (0.004 + u*0.992)/4, cv + (0.004 + (1 - v)*0.992)/2);
  }
  P.needsUpdate = U.needsUpdate = true;
}
function updateScars(mesh, list, now, fogD){
  const slots = mesh.userData.slots, A = mesh.geometry.attributes.aScar, N2 = SCAR_GRID*SCAR_GRID;
  let any = false, dirty = false;
  for(let i=0;i<slots.length;i++) if(slots[i] && !list.includes(slots[i].s)) slots[i].s = null;
  for(const s of list){
    let i = slots.findIndex(q=> q && q.s === s);
    if(i < 0){
      i = slots.findIndex(q=> !q || !q.s);
      if(i < 0) continue;
      slots[i] = { s, a:-1, h:-1 };
      layScar(mesh, i, s);
    }
    any = true;
  }
  for(let i=0;i<slots.length;i++){
    const q = slots[i];
    if(!q) continue;
    const s = q.s, age = s ? now - s.t0 : 0;
    const a = s ? s.k*Math.min(1, age/0.08)*Math.min(1, Math.max(0, (s.life - age)/(s.life*0.3))) : 0;
    const h = s ? s.hot*Math.max(0, 1 - age/3.2)*Math.max(0, 1 - age/3.2) : 0;
    if(Math.abs(a - q.a) < 0.004 && Math.abs(h - q.h) < 0.004) continue;
    q.a = a; q.h = h; dirty = true;
    for(let v=0;v<N2;v++) A.setXY(i*N2 + v, a, h);
  }
  if(dirty) A.needsUpdate = true;
  mesh.material.uniforms.uFog.value = fogD;
  mesh.visible = any;
}

/* ---- 岩の破片 ---- */
const DEBRIS_MAX = 72;          // explore.js の EXPLORE_DEBRIS_MAX と同じ値
function buildDebris(){
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position;
  for(let i=0;i<p.count;i++){
    // 同じ位置の頂点は同じだけずらす(面が離れない)
    const h = hash2(Math.round(p.getX(i)*50)*0.31 + 7, Math.round(p.getY(i)*50)*0.17 + Math.round(p.getZ(i)*50)*0.41);
    const k = 0.72 + h*0.5;
    p.setXYZ(i, p.getX(i)*k*1.15, p.getY(i)*k*0.80, p.getZ(i)*k);
  }
  g.computeVertexNormals();
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness:0.95, metalness:0, flatShading:true, envMapIntensity:ENV_INTENSITY }), DEBRIS_MAX);
  im.setColorAt(0, new THREE.Color(1, 1, 1));
  im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true;
  return im;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
function updateDebris(im, list){
  const n = Math.min(DEBRIS_MAX, list.length);
  im.count = n; im.visible = n > 0;
  if(!n) return;
  for(let i=0;i<n;i++){
    const d = list[i];
    if(!d.col){
      const w = exploreWeights(d.x, d.y);
      d.col = exploreMixColor(exploreRegionColors('steep'), w, new THREE.Color()).multiplyScalar(1.25 + hash2(i, d.s)*0.5);
      // 雪原の岩は青が強いので灰色へ寄せる
      const lum = d.col.r*0.3 + d.col.g*0.6 + d.col.b*0.1;
      d.col.lerp(_c.setRGB(lum, lum, lum), 0.55*w[1]);
    }
    const sink = Math.max(0, Math.min(1, (d.life - d.t)/0.8));
    _e.set(d.r1, d.r2, d.r1*0.6); _q.setFromEuler(_e);
    _v.set(d.x, d.z - (1 - sink)*d.s*1.4, d.y); _s.setScalar(d.s);
    im.setMatrixAt(i, _m.compose(_v, _q, _s));
    im.setColorAt(i, _c.copy(d.col));
  }
  im.instanceMatrix.needsUpdate = true;
  im.instanceColor.needsUpdate = true;
}

/* ---- 空気に舞う物(雪・花粉)。位置は頂点シェーダーで回す(CPUは流れの積み上げだけ) ---- */
const MOTES = {
  snow:   { n:1100, box:1000, h:760, size:7.5, color:0xffffff, region:1, op:0.95, vel:[46, -130, 30], sway:22 },
  pollen: { n:190, box:800,  h:420, size:3.6, color:0xfff6c0, region:-1, op:0.70, vel:[16, -5, 9],   sway:30 },
};
export function buildMotes(o, maxPx){   // 天気の粒(real3d_weather.js)も使う
  const p = new Float32Array(o.n*3), a = new Float32Array(o.n);
  for(let i=0;i<o.n;i++){ p[i*3] = hash2(i, 1.7); p[i*3+1] = hash2(i, 3.1); p[i*3+2] = hash2(i, 5.3); a[i] = 0.5 + hash2(i, 7.9)*0.9; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(a, 1));
  const m = new THREE.ShaderMaterial({
    uniforms:{ uCam:{ value:new THREE.Vector3() }, uOff:{ value:new THREE.Vector3() }, uBox:{ value:new THREE.Vector3(o.box*2, o.h, o.box*2) },
               uT:{ value:0 }, uSize:{ value:o.size }, uSway:{ value:o.sway }, uPx:{ value:600 }, uCol:{ value:new THREE.Color(o.color) }, uOp:{ value:0 } },
    vertexShader:'attribute float aSize; uniform vec3 uCam, uOff, uBox; uniform float uT, uSize, uSway, uPx; varying float vA;\n'
      + 'void main(){ vec3 w = position*uBox + uOff*(0.7 + aSize*0.4); w.x += sin(uT*0.9 + position.y*40.0)*uSway; w.z += cos(uT*0.7 + position.x*40.0)*uSway;\n'
      + '  vec3 lo = uCam - uBox*0.5; w = lo + mod(w - lo, uBox); vec3 e = abs(w - uCam)/(uBox*0.5);\n'
      + '  vec4 mv = viewMatrix*vec4(w, 1.0); float d = max(1.0, -mv.z);\n'
      + '  vA = (1.0 - smoothstep(0.75, 1.0, max(e.x, max(e.y, e.z))))*smoothstep(25.0, 90.0, d);\n'
      + '  gl_PointSize = clamp(uSize*aSize*uPx/d, 1.0, ' + (maxPx || 26).toFixed(1) + '); gl_Position = projectionMatrix*mv; }',
    fragmentShader:'uniform vec3 uCol; uniform float uOp; varying float vA;\n'
      + 'void main(){ float r = length(gl_PointCoord - 0.5)*2.0; float a = (1.0 - smoothstep(0.35, 1.0, r))*vA*uOp; if(a < 0.01) discard; gl_FragColor = vec4(uCol, a); }',
    transparent:true, depthWrite:false,
  });
  m.toneMapped = false;
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 3;
  pts.userData.conf = o;
  return pts;
}
function updateMotes(pts, t, dt, cp, w, storm, px){
  const o = pts.userData.conf;
  // 花粉は草原・密林・キャンプ。雪は凍った高地だけ
  const k = o.region >= 0 ? w[o.region] : (w[0] + w[3]*0.9 + w[4]*0.4);
  pts.visible = k > 0.03;
  if(pts.visible) stepMotes(pts, t, dt, cp, k, storm, px);
}
// 粒の流れを1コマ進める(k=濃さ 0〜1)
export function stepMotes(pts, t, dt, cp, k, storm, px){
  const o = pts.userData.conf, u = pts.material.uniforms;
  const sp = 1 + storm*3.2;
  u.uOff.value.x += o.vel[0]*sp*dt; u.uOff.value.y += o.vel[1]*(1 + storm*0.6)*dt; u.uOff.value.z += o.vel[2]*sp*dt;
  u.uCam.value.set(cp.x, cp.z, cp.y); u.uT.value = t % 1000; u.uPx.value = px;
  u.uOp.value = Math.min(1, k*1.2)*o.op;
}

let fx = null, lastT = null, storm = 0;
export function buildExploreFx(group){
  fx = { scars:buildScars(), debris:buildDebris(), motes:Object.values(MOTES).map(o=> buildMotes(o)) };
  for(const o of [fx.scars, fx.debris, ...fx.motes]){ o.userData.keep = true; group.add(o); }
  lastT = null; storm = 0;
}
export function clearExploreFx(){ fx = null; storm = 0; }
/* 毎フレーム。戻り値=嵐の強さ(0〜1。怒ったボスと戦っているあいだ、空気が荒れる。霞の濃さに使う) */
export function updateExploreFx(t, cp, w, fogD, px){
  if(!fx) return 0;
  const dt = lastT == null ? 0 : Math.max(0, Math.min(0.1, t - lastT));
  lastT = t;
  const st = (typeof exploreState !== 'undefined') ? exploreState : null;
  if(!st) return 0;
  let want = 0;
  if(st.engagedBossId != null && typeof getEntity === 'function'){
    const b = getEntity(st.engagedBossId);
    if(b && b.alive) want = b.exRage ? 1 : 0.35;
  }
  storm += (want - storm)*Math.min(1, dt*0.8);
  updateScars(fx.scars, st.scars || [], (typeof matchTime !== 'undefined') ? matchTime : 0, fogD);
  updateDebris(fx.debris, st.debris || []);
  for(const p of fx.motes) updateMotes(p, t, dt, cp, w, storm, px);
  return storm;
}
