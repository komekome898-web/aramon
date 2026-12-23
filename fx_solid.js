/* =====================================================================
   技の立体エフェクトの部品(形のある物)

   fx_vol.js の「煙や炎のかたまり」と組み合わせて使う、3種類の部品。
   ・殻(shell)  … 筒・じょうご・球・ドーム・弧の壁。ふちが光り、表面をノイズの筋が流れる
   ・かけら(shard)… 結晶・岩・花びら。面ごとに陰影が付き、互いに重なりを隠し合う
   ・光の筋(ray)  … 稲妻・光の芯・光の玉。始点と終点が同じなら丸い光になる
   どの技に何を置くかは fx_vol.js の BUILD が決める。ここは置き方を知らない。
   座標はゲームの座標(x, y, 高さz)で受け取り、three の座標(x, z, y)へ直して渡す。
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

const MAX_SHARD = 260, MAX_RAY = 900, MAX_SHELL = 14;   // 1コマに置ける数

/* 色: 技の色から作った4段(沈んだ色→技の色→明るい色→白)を h=0〜1.4 で引く。全部品で共通 */
const RAMP = `
uniform vec3 cDeep, cMid, cHot;
vec3 ramp(float h){
  vec3 c = mix(cDeep, cMid, smoothstep(.05, .45, h)); c = mix(c, cHot, smoothstep(.45, .85, h));
  return mix(c, vec3(1.0, .995, .97), smoothstep(.90, 1.25, h));
}`;

/* ---------- 殻 ---------- */
const SHELL_VS = `
uniform vec3 uO, uX, uY, uZ; uniform vec4 uR; uniform vec4 uS; uniform vec2 uPhi; uniform float uT;
varying vec3 vN, vW; varying vec2 vUv;
void main(){
  float u = position.x, v = position.y, a = uPhi.x + u*uPhi.y, ca = cos(a), sa = sin(a); vUv = vec2(a/6.2831853, v);
  vec3 d = uX*ca + uY*sa, p, n;
  if(uS.x > .5){ float th = v*uR.z; p = uO + d*sin(th)*uR.x + uZ*cos(th)*uR.y; n = d*sin(th) + normalize(uZ)*cos(th); }   // 球: 頂上から uR.z まで
  else {                                                                                                                   // 筒・じょうご: 半径 uR.x→uR.y を v^uR.w で。uS.w で両端を細らせると三日月になる
    float e = uS.w*pow(abs(2.0*u - 1.0), 2.0), r = mix(mix(uR.x, uR.y, e), uR.y, pow(v, uR.w)), s = uS.y*v; vec3 sway = (uX*sin(v*4.2 + uT*3.1 + uS.z) + uY*cos(v*3.6 + uT*2.6 + uS.z))*s;
    p = uO + uZ*v*uR.z + d*r + sway*length(uX); n = d;
  }
  vN = normalize(n); vec4 w = vec4(p, 1.0); vW = p; gl_Position = projectionMatrix*viewMatrix*w;
}`;
const SHELL_FS = `
precision highp float;
uniform sampler2D tNoise; uniform vec4 uN, uL; uniform vec4 uE; uniform vec2 uCut; uniform float uT, uA; ${RAMP}
varying vec3 vN, vW; varying vec2 vUv;
void main(){
  vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
  float f = 1.0 - abs(dot(normalize(vN), V)), rim = pow(f, uL.z);
  vec2 q = vec2(vUv.x*uN.x + uT*uN.z + vUv.y*uE.z, vUv.y*uN.y - uT*uN.w);
  float n = texture2D(tNoise, q).r*.65 + texture2D(tNoise, q*vec2(2.0, 2.3) + vec2(.37, uT*uN.w*-.6)).g*.35;
  float cut = smoothstep(uCut.x, uCut.x + uCut.y, n);
  float ends = smoothstep(0.0, uE.x + 1e-4, vUv.y)*smoothstep(0.0, uE.y + 1e-4, 1.0 - vUv.y);
  float a = clamp((uL.x + uL.y*rim)*cut*ends, 0.0, 1.0)*uA*smoothstep(uE.w*.35, uE.w, dist);
  if(a < .004) discard;
  vec3 c = ramp(uL.w*(.35 + .75*n) + rim*.55);
  gl_FragColor = vec4(c*a, a);
}`;

/* ---------- かけら ---------- */
const SHARD_VS = `
attribute vec3 aP; attribute vec3 aD; attribute vec4 aS; attribute vec2 aH;   // 根元 / 向き / 太さ,長さ,ひねり,平たさ / 熱さ,濃さ
varying vec3 vW; varying vec2 vH; varying float vV;
void main(){
  vec3 d = normalize(aD), s = normalize(abs(d.y) > .9 ? cross(d, vec3(1.0, 0.0, 0.0)) : cross(d, vec3(0.0, 1.0, 0.0))), t = cross(d, s);
  float c = cos(aS.z), k = sin(aS.z); vec2 q = vec2(position.x, position.z*aS.w); q = vec2(q.x*c - q.y*k, q.x*k + q.y*c);
  vec3 p = aP + s*q.x*aS.x + t*q.y*aS.x + d*position.y*aS.y; vW = p; vH = aH; vV = position.y;
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
}`;
const SHARD_FS = `
precision highp float;
uniform float uMat, uA; ${RAMP}
varying vec3 vW; varying vec2 vH; varying float vV;
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), V = normalize(cameraPosition - vW); if(dot(N, V) < 0.0) N = -N;
  float l = clamp(dot(N, normalize(vec3(.45, .85, .3)))*.5 + .5, 0.0, 1.0), f = pow(1.0 - abs(dot(N, V)), 2.0), sp = pow(max(dot(reflect(-V, N), normalize(vec3(.45, .85, .3))), 0.0), 24.0);
  vec3 ice = ramp(.18 + l*.62 + f*.45 + vV*.18 + vH.x*.5) + sp*.8;                 // 結晶: 面とふちが光る
  vec3 rock = mix(cDeep*.55, cMid*1.15, l) + sp*.08;                              // 岩・葉: 光らない
  vec3 c = clamp(mix(ice, rock, uMat), 0.0, 1.0); float a = vH.y*uA*mix(.80 + .20*f, 1.0, uMat);
  gl_FragColor = vec4(c*a, a);
}`;

/* ---------- 光の筋 ---------- */
const RAY_VS = `
attribute vec2 corner; attribute vec3 aP; attribute vec3 aQ; attribute vec3 aW;   // 始点 / 終点 / 太さ,濃さ,熱さ
varying vec2 vQ; varying float vLen; varying vec3 vW3;
void main(){
  vec3 a = (viewMatrix*vec4(aP, 1.0)).xyz, b = (viewMatrix*vec4(aQ, 1.0)).xyz;
  float nz = -8.0; if(a.z > nz && b.z < nz) a = mix(b, a, (nz - b.z)/(a.z - b.z)); else if(b.z > nz && a.z < nz) b = mix(a, b, (nz - a.z)/(b.z - a.z));   // カメラの後ろへ抜ける筋は手前で切る
  vec2 d = b.xy/-b.z - a.xy/-a.z; float L = length(d); d = L > 1e-5 ? d/L : vec2(1.0, 0.0); vec2 s = vec2(-d.y, d.x);
  float w = aW.x*2.6; vec3 c = corner.x < 0.0 ? a : b; c.xy += d*corner.x*w + s*corner.y*w;
  float px = L*-c.z; vQ = vec2(corner.x < 0.0 ? -w : px + w, corner.y*w)/aW.x; vLen = px/aW.x; vW3 = aW;
  if(a.z > nz && b.z > nz) c.z = 10.0;
  gl_Position = projectionMatrix*vec4(c, 1.0);
}`;
const RAY_FS = `
precision highp float;
uniform float uA; ${RAMP}
varying vec2 vQ; varying float vLen; varying vec3 vW3;
void main(){
  float r = length(vec2(vQ.x - clamp(vQ.x, 0.0, vLen), vQ.y));
  float core = smoothstep(.42, .12, r), glow = pow(clamp(1.0 - r/2.6, 0.0, 1.0), 2.6);
  float a = clamp(core + glow*.62, 0.0, 1.0)*vW3.y*uA; if(a < .004) discard;
  gl_FragColor = vec4(ramp(core*vW3.z + glow*.75)*a, a);
}`;

const blend = { transparent:true, toneMapped:false, side:THREE.DoubleSide, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor };
const sw = (v)=> new THREE.Vector3(v[0], v[2], v[1]);

function gridGeometry(nu, nv){
  const p = [], ix = [];
  for(let j = 0; j <= nv; j++) for(let i = 0; i <= nu; i++) p.push(i/nu, j/nv, 0);
  for(let j = 0; j < nv; j++) for(let i = 0; i < nu; i++){ const a = j*(nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
/* 先のとがった六角の柱(根元0〜先1、半径1)。面ごとに頂点を分ける */
function shardTemplate(){
  const rows = [[0, .55], [.18, 1], [.68, .82], [1, 0]], N = 5, out = [], at = (j, i)=>{ const a = i/N*Math.PI*2, r = rows[j][1]; return [Math.cos(a)*r, rows[j][0], Math.sin(a)*r]; };
  for(let j = 0; j < 3; j++) for(let i = 0; i < N; i++){ const a = at(j, i), b = at(j, i + 1), c = at(j + 1, i), d = at(j + 1, i + 1); out.push(...a, ...c, ...b); if(j < 2) out.push(...b, ...c, ...d); }
  return out;
}

export class FxSolid {
  constructor(noise, colors, ut){
    this.group = new THREE.Group();
    const cu = { cDeep:colors.cDeep, cMid:colors.cMid, cHot:colors.cHot }, tpl = shardTemplate(), SV = this.sv = tpl.length/3;
    // 殻は形ごとに値が違うので、使い回す入れ物を並べておく
    const grid = gridGeometry(40, 18);
    this.shells = Array.from({ length:MAX_SHELL }, ()=>{
      const V = ()=> ({ value:new THREE.Vector3() }), W = ()=> ({ value:new THREE.Vector4() });
      const m = new THREE.Mesh(grid, new THREE.ShaderMaterial({ vertexShader:SHELL_VS, fragmentShader:SHELL_FS, ...blend, depthWrite:false, depthTest:true,
        uniforms:{ uO:V(), uX:V(), uY:V(), uZ:V(), uR:W(), uS:W(), uN:W(), uL:W(), uE:W(), uPhi:{ value:new THREE.Vector2() }, uCut:{ value:new THREE.Vector2() }, uA:{ value:1 }, uT:ut, tNoise:{ value:noise }, ...cu } }));
      m.frustumCulled = false; m.visible = false; this.group.add(m); return m;
    });
    const attr = (g, name, n, size)=>{ const a = new THREE.BufferAttribute(new Float32Array(n*size), size).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    let g = new THREE.BufferGeometry(); const pos = new Float32Array(MAX_SHARD*SV*3); for(let i = 0; i < MAX_SHARD; i++) pos.set(tpl, i*SV*3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const n = MAX_SHARD*SV;
    this.sA = [attr(g, 'aP', n, 3), attr(g, 'aD', n, 3), attr(g, 'aS', n, 4), attr(g, 'aH', n, 2)];
    this.shard = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader:SHARD_VS, fragmentShader:SHARD_FS, ...blend, depthWrite:true, depthTest:true, uniforms:{ uMat:{ value:0 }, uA:{ value:1 }, ...cu } }));
    g = new THREE.BufferGeometry(); const co = new Float32Array(MAX_RAY*8), ix = new Uint16Array(MAX_RAY*6);
    for(let i = 0; i < MAX_RAY; i++){ co.set([-1, -1, 1, -1, 1, 1, -1, 1], i*8); ix.set([0, 1, 2, 0, 2, 3].map(k=> k + i*4), i*6); }
    this.rA = [attr(g, 'aP', MAX_RAY*4, 3), attr(g, 'aQ', MAX_RAY*4, 3), attr(g, 'aW', MAX_RAY*4, 3)]; g.setAttribute('position', this.rA[0]); g.setAttribute('corner', new THREE.BufferAttribute(co, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    this.ray = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader:RAY_VS, fragmentShader:RAY_FS, ...blend, depthWrite:false, depthTest:true, uniforms:{ uA:{ value:1 }, ...cu } }));
    for(const m of [this.shard, this.ray]){ m.frustumCulled = false; this.group.add(m); }
    this.shard.renderOrder = 1; this.ray.renderOrder = 4;                  // かたまり(fx_vol.js)は2。殻は1つずつ指定する
  }
  begin(){ this.nS = 0; this.nR = 0; }
  /* 技1つぶんの置き場を作る。返した物の shell / shard / ray を BUILD が呼ぶ */
  open(){
    const J = this.job = { shells:[], s0:this.nS, r0:this.nR, mat:0, pts:[] }, self = this;
    J.pen = {
      /* o=中心や根元, x/y=半径の向き(長さで縦横比), z=軸の向き。kind 'tube'|'ball'。残りは下の既定値を参照 */
      shell(s){ if(J.shells.length < MAX_SHELL) J.shells.push(s); },
      shard(p, d, w, len, spin = 0, flat = 1, heat = 0, alpha = 1){
        if(self.nS >= MAX_SHARD || alpha < .02 || len < .5) return; const k = self.nS++*self.sv, [P, D, S, H] = self.sA;
        for(let i = k; i < k + self.sv; i++){ P.array.set([p[0], p[2], p[1]], i*3); D.array.set([d[0], d[2], d[1]], i*3); S.array.set([w, len, spin, flat], i*4); H.array.set([heat, alpha], i*2); }
        J.pts.push([p[0] + d[0]*len*.5, p[1] + d[1]*len*.5, p[2] + d[2]*len*.5, len*.7 + w]);
      },
      ray(p, q, w, alpha = 1, heat = 1.3){
        if(self.nR >= MAX_RAY || alpha < .02) return; const k = self.nR++*4, [P, Q, W] = self.rA;
        for(let i = k; i < k + 4; i++){ P.array.set([p[0], p[2], p[1]], i*3); Q.array.set([q[0], q[2], q[1]], i*3); W.array.set([w, alpha, heat], i*3); }
        J.pts.push([p[0], p[1], p[2], w*2.6]); if(q !== p) J.pts.push([q[0], q[1], q[2], w*2.6]);
      },
      matte(){ J.mat = 1; },                                                // かけらを光らない素材(岩・葉)にする
      bound(x, y, z, r){ J.pts.push([x, y, z, r]); },                       // 殻のぶんの、画面での広がり
    };
    return J;
  }
  close(){ const J = this.job; J.s1 = this.nS; J.r1 = this.nR; return J; }
  upload(){
    const up = (a, n)=>{ a.clearUpdateRanges(); if(n){ a.addUpdateRange(0, n*a.itemSize); a.needsUpdate = true; } };
    for(const a of this.sA) up(a, this.nS*this.sv); for(const a of this.rA) up(a, this.nR*4);
  }
  use(J, alpha){
    this.shells.forEach((m, i)=>{
      const s = J.shells[i]; m.visible = !!s; if(!s) return; const u = m.material.uniforms, x = s.x || [1, 0, 0], y = s.y || [0, 1, 0], z = s.z || [0, 0, 1];
      u.uO.value.copy(sw(s.o)); u.uX.value.copy(sw(x)); u.uY.value.copy(sw(y)); u.uZ.value.copy(sw(z));
      if(s.kind === 'ball') u.uR.value.set(s.r, s.h || s.r, s.arc || Math.PI, 1); else u.uR.value.set(s.r0, s.r1, s.len, s.pow || 1);
      u.uS.value.set(s.kind === 'ball' ? 1 : 0, s.sway || 0, s.seed || 0, s.taper || 0); u.uPhi.value.set(s.phi0 || 0, s.phi || Math.PI*2);
      const [nx, ny] = s.tile || [2, 1], [sp, fl] = s.flow || [0, .5]; u.uN.value.set(nx, ny, sp, fl);
      u.uL.value.set(s.base == null ? .2 : s.base, s.rim == null ? .8 : s.rim, s.rimPow || 2, s.heat == null ? .7 : s.heat);
      const [e0, e1] = s.ends || [0, 0]; u.uE.value.set(e0, e1, s.twist || 0, s.near || 60); u.uCut.value.set(...(s.cut || [-.1, .1])); u.uA.value = (s.a == null ? 1 : s.a)*alpha; m.renderOrder = s.order == null ? 3 : s.order;
    });
    this.shard.visible = J.s1 > J.s0; this.shard.geometry.setDrawRange(J.s0*this.sv, (J.s1 - J.s0)*this.sv); this.shard.material.uniforms.uMat.value = J.mat; this.shard.material.uniforms.uA.value = alpha;
    this.ray.visible = J.r1 > J.r0; this.ray.geometry.setDrawRange(J.r0*6, (J.r1 - J.r0)*6); this.ray.material.uniforms.uA.value = alpha;
  }
}
