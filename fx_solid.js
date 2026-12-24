/* =====================================================================
   技の立体エフェクトの部品(形のある物)

   fx_vol.js の「煙や炎のかたまり」と組み合わせて使う、5種類の部品。
   ・殻(shell)  … 筒・じょうご・球・ドーム・弧の壁。ふちが光り、表面をノイズの筋が流れる
   ・かけら(shard)… 結晶・岩・花びら。面ごとに陰影が付き、互いに重なりを隠し合う
   ・物(prop)    … こぶし・いちご・門など、光らない素材の形(形は fx_props.js)
   ・敷く光(floor)… 地面の起伏に沿う満月・ガラス・氷の道など(絵は fx_ground.js)
   ・光の筋(ray)  … 稲妻・光の芯・光の玉。始点と終点が同じなら丸い光になる
   どの技に何を置くかは fx_vol.js の BUILD が決める。ここは置き方を知らない。
   座標はゲームの座標(x, y, 高さz)で受け取り、three の座標(x, z, y)へ直して渡す。
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { propGeometry } from './fx_props.js';
import { FxGround } from './fx_ground.js';

const MAX_SHARD = 260, MAX_RAY = 900, MAX_SHELL = 26, MAX_PROP = 7;   // 1コマに置ける数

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
  vec3 c = clamp(mix(ice, rock, uMat), 0.0, 1.0); float a = vH.y*uA*mix(.80 + .20*f, 1.0, uMat)*smoothstep(45.0, 120.0, distance(cameraPosition, vW));   // 目の前を通る物は薄くして、前を見えるようにする
  gl_FragColor = vec4(c*a, a);
}`;

/* ---------- 物 ---------- */
const PROP_VS = `
attribute vec4 aC; uniform vec3 uB[4]; uniform float uBend;   // uBend>0 なら、X方向を uB の4点の曲線に沿わせる(値は太さ)
varying vec3 vN, vW; varying vec4 vC;
void main(){
  vec3 p, n; vC = aC;
  if(uBend > 0.0){
    float t = position.x, s = 1.0 - t; p = uB[0]*s*s*s + 3.0*uB[1]*s*s*t + 3.0*uB[2]*s*t*t + uB[3]*t*t*t;
    vec3 T = normalize((uB[1] - uB[0])*s*s + 2.0*(uB[2] - uB[1])*s*t + (uB[3] - uB[2])*t*t + vec3(1e-4, 0.0, 0.0)), S = normalize(cross(T, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.0, 1e-4)), U = cross(S, T);
    p += (S*position.z + U*position.y)*uBend; n = T*normal.x + S*normal.z + U*normal.y;
  } else { p = (modelMatrix*vec4(position, 1.0)).xyz; n = mat3(modelMatrix)*normal; vec3 sc = vec3(dot(modelMatrix[0].xyz, modelMatrix[0].xyz), dot(modelMatrix[1].xyz, modelMatrix[1].xyz), dot(modelMatrix[2].xyz, modelMatrix[2].xyz)); n = mat3(modelMatrix)*(normal/sc); }
  vN = normalize(n); vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
}`;
const PROP_FS = `
precision highp float;
uniform vec3 uTint, uEdge, uCutO, uCutD; uniform vec4 uM; uniform float uA;   // uM = つや, ふちの光, 自分で光る強さ, 溝の濃さ
varying vec3 vN, vW; varying vec4 vC;
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(vec3(.45, .85, .3)); float cd = dot(vW - uCutO, uCutD); if(cd < 0.0) discard;
  bool back = dot(N, V) < 0.0; if(back) N = -N;
  float l = clamp(dot(N, L)*.5 + .5, 0.0, 1.0), up = N.y*.5 + .5, f = pow(1.0 - abs(dot(N, V)), 2.5), sp = pow(max(dot(reflect(-V, N), L), 0.0), 28.0);
  vec3 b = mix(vC.rgb, vC.rgb*uTint, vC.a), c = b*mix(.34 + .30*up + .62*l*l, 1.12, uM.z);
  c *= 1.0 - uM.w*smoothstep(.25, .9, f); c += uEdge*f*uM.y + sp*uM.x;
  if(dot(uCutD, uCutD) > 0.0){ if(back) c = mix(uEdge, vec3(1.0), .25); c += uEdge*exp(-cd*.16); }     // 切り口は光でふさぐ(中の空洞を見せない)
  float a = uA*smoothstep(35.0, 95.0, distance(cameraPosition, vW)); if(a < .01) discard;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0)*a, a);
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
    this.cu = cu;
    // 殻は形ごとに値が違うので、使い回す入れ物を並べておく
    const grid = gridGeometry(40, 18);
    this.shells = Array.from({ length:MAX_SHELL }, ()=>{
      const V = ()=> ({ value:new THREE.Vector3() }), W = ()=> ({ value:new THREE.Vector4() });
      const m = new THREE.Mesh(grid, new THREE.ShaderMaterial({ vertexShader:SHELL_VS, fragmentShader:SHELL_FS, ...blend, depthWrite:false, depthTest:true,
        uniforms:{ uO:V(), uX:V(), uY:V(), uZ:V(), uR:W(), uS:W(), uN:W(), uL:W(), uE:W(), uPhi:{ value:new THREE.Vector2() }, uCut:{ value:new THREE.Vector2() }, uA:{ value:1 }, uT:ut, tNoise:{ value:noise }, ...cu } }));
      m.frustumCulled = false; m.visible = false; this.group.add(m); return m;
    });
    this.props = Array.from({ length:MAX_PROP }, ()=>{
      const m = new THREE.Mesh(grid, new THREE.ShaderMaterial({ vertexShader:PROP_VS, fragmentShader:PROP_FS, ...blend, depthWrite:true, depthTest:true,
        uniforms:{ uTint:{ value:new THREE.Color() }, uEdge:{ value:new THREE.Color() }, uM:{ value:new THREE.Vector4() }, uCutO:{ value:new THREE.Vector3() }, uCutD:{ value:new THREE.Vector3() }, uA:{ value:1 }, uBend:{ value:0 }, uB:{ value:[0, 1, 2, 3].map(()=> new THREE.Vector3()) } } }));
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; this.group.add(m); return m;
    });
    this.ground = new FxGround(noise, cu, ut, blend, RAMP); this.group.add(...this.ground.meshes);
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
  /* 技1つぶんの置き場を作る。返した物の shell / shard / prop / ray を BUILD が呼ぶ */
  open(groundZ){
    const J = this.job = { floors:[], shells:[], props:[], s0:this.nS, r0:this.nR, mat:0, pts:[] }, self = this;
    J.pen = {
      /* o=中心や根元, x/y=半径の向き(長さで縦横比), z=軸の向き。kind 'tube'|'ball'。残りは下の既定値を参照 */
      shell(s){ if(J.shells.length < MAX_SHELL) J.shells.push(s); },
      /* 形 name を o に置く。x/y/z=前・横・上の向き(長さは無視)、size=大きさ(数か [前,横,上])、tint=染まる部分の色(省けば技の色)、
         gloss=つや、edge=ふちの光、glow=自分で光る強さ、groove=ふちを暗く沈める強さ。bend=[4点] と r で触手のように曲げる。cut=[点, 向き] でその手前を切り落とす */
      prop(name, s){ if(J.props.length < MAX_PROP){ J.props.push({ name, ...s }); if(s.bend) for(const p of s.bend) J.pts.push([p[0], p[1], p[2], s.r*2]); else { const k = s.reach || Math.max(...[].concat(s.size)); J.pts.push([s.o[0], s.o[1], s.o[2], k*1.6]); } } },
      /* 地面に敷く光。o=中心[x,y]、x/y=中心から端までの向きと長さ、look=絵の種類(fx_ground.js の FLOOR)、r=広がり0〜1、key=技ごとに違う名前 */
      floor(s){
        if(J.floors.length >= self.ground.meshes.length) return; s.h = self.ground.heightsOf(s, groundZ); J.floors.push(s);
        const n = Math.sqrt(s.h.length), z = (u, v)=> s.h[Math.round((v*.5 + .5)*(n - 1))*n + Math.round((u*.5 + .5)*(n - 1))]; for(const u of [-1, -.5, 0, .5, 1]) for(const v of [-1, 0, 1]) J.pts.push([s.o[0] + s.x[0]*u + s.y[0]*v, s.o[1] + s.x[1]*u + s.y[1]*v, z(u, v) + (s.up ? s.o[2] + s.y[2]*v : 0), 6]);
      },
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
    this.ground.use(J.floors, alpha);
    this.shells.forEach((m, i)=>{
      const s = J.shells[i]; m.visible = !!s; if(!s) return; const u = m.material.uniforms, x = s.x || [1, 0, 0], y = s.y || [0, 1, 0], z = s.z || [0, 0, 1];
      u.uO.value.copy(sw(s.o)); u.uX.value.copy(sw(x)); u.uY.value.copy(sw(y)); u.uZ.value.copy(sw(z));
      if(s.kind === 'ball') u.uR.value.set(s.r, s.h || s.r, s.arc || Math.PI, 1); else u.uR.value.set(s.r0, s.r1, s.len, s.pow || 1);
      u.uS.value.set(s.kind === 'ball' ? 1 : 0, s.sway || 0, s.seed || 0, s.taper || 0); u.uPhi.value.set(s.phi0 || 0, s.phi || Math.PI*2);
      const [nx, ny] = s.tile || [2, 1], [sp, fl] = s.flow || [0, .5]; u.uN.value.set(nx, ny, sp, fl);
      u.uL.value.set(s.base == null ? .2 : s.base, s.rim == null ? .8 : s.rim, s.rimPow || 2, s.heat == null ? .7 : s.heat);
      const [e0, e1] = s.ends || [0, 0]; u.uE.value.set(e0, e1, s.twist || 0, s.near || 60); u.uCut.value.set(...(s.cut || [-.1, .1])); u.uA.value = (s.a == null ? 1 : s.a)*alpha; m.renderOrder = s.order == null ? 3 : s.order;
    });
    this.props.forEach((m, i)=>{
      const s = J.props[i]; m.visible = !!s; if(!s) return; const u = m.material.uniforms, hex = (k, c, d)=> c ? u[k].value.set(c).convertLinearToSRGB() : u[k].value.copy(d);
      m.geometry = propGeometry(s.name); hex('uTint', s.tint, this.cu.cMid.value); hex('uEdge', s.edgeCol, this.cu.cHot.value);
      u.uM.value.set(s.gloss == null ? .25 : s.gloss, s.edge == null ? .35 : s.edge, s.glow || 0, s.groove || 0); u.uA.value = (s.a == null ? 1 : s.a)*alpha; m.renderOrder = s.order == null ? 2.3 : s.order;
      if(s.cut){ u.uCutO.value.copy(sw(s.cut[0])); u.uCutD.value.copy(sw(s.cut[1])); } else u.uCutD.value.set(0, 0, 0);
      u.uBend.value = s.bend ? s.r : 0;
      if(s.bend) s.bend.forEach((p, k)=> u.uB.value[k].copy(sw(p)));
      else { const z = [].concat(s.size), q = z.length > 1 ? z : [z[0], z[0], z[0]], ax = (v, k)=> sw(v).normalize().multiplyScalar(k); m.matrix.makeBasis(ax(s.x || [1, 0, 0], q[0]), ax(s.z || [0, 0, 1], q[2]), ax(s.y || [0, 1, 0], q[1])).setPosition(sw(s.o)); }
      m.matrixWorldNeedsUpdate = true;
    });
    this.shard.visible = J.s1 > J.s0; this.shard.geometry.setDrawRange(J.s0*this.sv, (J.s1 - J.s0)*this.sv); this.shard.material.uniforms.uMat.value = J.mat; this.shard.material.uniforms.uA.value = alpha;
    this.ray.visible = J.r1 > J.r0; this.ray.geometry.setDrawRange(J.r0*6, (J.r1 - J.r0)*6); this.ray.material.uniforms.uA.value = alpha;
  }
}
