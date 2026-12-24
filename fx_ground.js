/* =====================================================================
   技の立体エフェクトの部品(地面に敷く光)

   満月・ステンドグラス・海の灯・氷の道のように、地面の起伏に沿って広がる一枚の絵。
   範囲(円・帯)は呼ぶ側が当たり判定の range / width から渡し、ここは中を塗るだけ。
   絵はすべて式で描くので画像は要らない。色は技の色から作る(色替えにも付いてくる)。
   ・座標 q は中心から端までを -1〜1 にしたもの。円は長さ1、帯は x が進む向き・y が幅
   ・up:true なら地面に沿わせず、x と y の向き(3つの数)のとおりに宙に立てる
   ・どの技に使うかは fx_vol.js の BUILD が決める
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

const N = 16, MAX_FLOOR = 4;                       // 地面の高さを拾う細かさ(N×Nマス) / 1技で敷ける枚数
export const FLOOR = { moon:0, glass:1, sea:2, ice:3, spore:4, wave:5 };

const VS = `
attribute float aH; uniform vec3 uO, uX, uY; varying vec2 vQ; varying vec3 vW;
void main(){ vQ = position.xy; vec3 p = uO + uX*vQ.x + uY*vQ.y; vW = vec3(p.x, p.z + aH, p.y); gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.0); }`;
const FS = (RAMP)=> `
precision highp float;
uniform sampler2D tNoise; uniform float uMode, uR, uA, uT, uRun, uSeed; uniform vec2 uSize; ${RAMP}
varying vec2 vQ; varying vec3 vW;
float vein(float t, float k){ float w = fwidth(t); return smoothstep(2.2, .5, abs(t - .5)/(w*k + 1e-5))*smoothstep(.10, .03, w); }      // ノイズの等高線を、画面でほぼ同じ細さの筋にする(遠くで潰れる所は消す)
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float blob(vec2 p, vec2 c, vec2 s, float a){ p -= c; p = vec2(p.x*cos(a) + p.y*sin(a), p.y*cos(a) - p.x*sin(a))/s; return length(p); }
void main(){
  bool round_ = uMode < 2.5; vec2 q = round_ ? vQ/max(uR, .001) : vQ; float l = length(q), a, w = fwidth(l) + 1e-4; vec3 c;
  if(round_ && l > 1.0) discard;
  float edge = round_ ? smoothstep(1.0, 1.0 - max(w*1.5, .012), l) : 1.0;
  if(uMode < .5){                                                            // 満月: 餅をつく兎のかたちの海と、クレーター
    float n = texture2D(tNoise, q*.33 + uSeed).r, f = texture2D(tNoise, q*1.1 + uSeed).g; vec2 p = q + (vec2(n, f) - .5)*.07;
    float d = min(min(blob(p, vec2(.12, -.26), vec2(.25, .27), .25), blob(p, vec2(.10, .10), vec2(.17, .15), 0.0)), min(blob(p, vec2(.06, .42), vec2(.062, .24), .12), blob(p, vec2(.23, .40), vec2(.062, .23), -.30)));
    d = min(d, min(blob(p, vec2(-.10, -.04), vec2(.22, .055), -.25), blob(p, vec2(.34, -.42), vec2(.09, .09), 0.0)));
    vec2 m = p - vec2(-.44, -.36); d = min(d, max(abs(m.x)/(.15 + m.y*.35), abs(m.y)/.17)); d = min(d, blob(p, vec2(-.42, .02), vec2(.075, .20), 0.0));
    float sea = smoothstep(1.10, .86, d), cr = 0.0;
    for(int i = 0; i < 9; i++){ float k = float(i), t = k*2.4 + 1.1; vec2 o = vec2(cos(t), sin(t))*(.52 + .40*fract(k*.618)); float r = .035 + .055*fract(k*.37 + .2), e = length(q - o)/r; cr += smoothstep(.35, .0, abs(e - 1.0))*.5 - smoothstep(1.0, .4, e)*.45; }
    float v = 1.02 + .16*(n - .5) + .22*(f - .5) - .66*sea + .22*cr - .10*l*l;
    c = ramp(v); a = .92 - .06*sea; c += cHot*smoothstep(.12, .0, abs(l - .955))*.45; a += .1*smoothstep(.9, .95, l);
  } else if(uMode < 1.5){                                                    // ステンドグラス: ばら窓の形。鉛の線は技の色で光る
    float ring = l < .20 ? 0.0 : l < .46 ? 1.0 : l < .74 ? 2.0 : 3.0, k = ring < .5 ? 1.0 : ring < 1.5 ? 6.0 : ring < 2.5 ? 12.0 : 18.0, an = atan(q.y, q.x)/6.2831853 + .5, s = (an + (ring > 1.5 && ring < 2.5 ? .5/k : 0.0))*k, id = floor(s), fr = fract(s);
    float g = min(min(abs(l - .20), abs(l - .46)), min(abs(l - .74), 1.0 - l)); if(ring > .5) g = min(g, min(fr, 1.0 - fr)/k*6.2831853*l);
    vec2 pe = vec2((fr - .5)/k*6.2831853*l, l - (ring < 1.5 ? .35 : ring < 2.5 ? .60 : .87)); float pr = ring < .5 ? .11 : ring < 1.5 ? .075 : ring < 2.5 ? .085 : .07, inn = length(pe) - pr; if(ring > .5) g = min(g, abs(inn)); else g = min(g, abs(l - pr));
    float h = h2(vec2(mod(id, k) - k*step(k, id), ring*7.0) + (inn < 0.0 ? 3.0 : 0.0));
    h = ring < .5 ? .12 : mod(id + ring*2.0 + (inn < 0.0 ? 3.0 : 0.0), 6.0)/6.0; vec3 hu = h < .08 ? vec3(.78, .06, .14) : h < .25 ? vec3(.96, .62, .10) : h < .42 ? vec3(.05, .55, .34) : h < .58 ? vec3(.36, .74, .95) : h < .75 ? vec3(.08, .20, .72) : vec3(.48, .16, .66);   // 紅・琥珀・緑・空・瑠璃・紫(ヴィトラの体と同じ)
    float n = texture2D(tNoise, q*.8 + uSeed).r; vec3 gl = mix(hu, vec3(1.0), .06)*(.85 + .55*n + .25*smoothstep(1.0, .0, l)); float line = smoothstep(.014 + w, .010, g)*min(1.0, .016/w) + smoothstep(.96, .985, l); line = min(line, 1.0);
    c = mix(gl, cHot, line); a = mix(.86, .96, line);
  } else if(uMode < 2.5){                                                    // 海の灯: 水面の光のゆらめきと、外へ広がる波。長く残るので薄い
    vec2 p = q*uSize.x/330.0; float n1 = texture2D(tNoise, p*.42 + vec2(uT*.020, uT*.013)).r, n2 = texture2D(tNoise, p*.47 + vec2(-uT*.017, uT*.022) + .37).g, ca = pow(1.0 - min(1.0, abs(n1 - n2)*5.5), 3.0);
    float wv = pow(max(0.0, sin((l*2.2 - uT*.42)*6.2831853)), 12.0)*(1.0 - l), rim = smoothstep(.045, .0, abs(l - .972));
    c = ramp(.40 + .42*ca + .3*wv + .5*rim + .35*exp(-l*l*14.0)); a = .24 + .30*ca*(1.0 - .4*l) + .22*wv + .62*rim + .25*exp(-l*l*10.0);
  } else {
    float x = (vQ.x*.5 + .5)*uSize.x*2.0, y = vQ.y*uSize.y, tip = uR*uSize.x*2.0; vec2 p = vec2(x, y)/100.0 + uSeed*7.0; float n = texture2D(tNoise, p*.31).r, f = texture2D(tNoise, p*.9).g, side = (1.0 - abs(vQ.y))*uSize.y;
    if(x > tip) discard; float fr = smoothstep(0.0, 1.5, side - 3.0*f), lead = exp(-(tip - x)/40.0)*step(uR, .999), near = 1.0 + 160.0/distance(cameraPosition, vW);
    if(uMode < 3.5){                                                         // 氷の道: すべる面、ひび、霜の縁
      float cr = vein(texture2D(tNoise, p*.20 + .13).r, near) + .5*vein(texture2D(tNoise, p*.46 + .7).g, near*.7), sh = smoothstep(.55, 1.0, sin((x + y*.8)*.030 + n*5.0)), rim = exp(-side/9.0);
      c = mix(cDeep, cMid, .52 + .34*n) + cHot*(.42*cr + .20*sh + .50*rim*(.5 + .8*f) + lead); a = (.58 + .20*cr + .12*sh + .30*rim)*fr;
    } else if(uMode > 4.5){                                                  // 波: 帯の中を先へ流れる水
      float n1 = texture2D(tNoise, p*.34 - vec2(uT*.35, 0.0)).r, n2 = texture2D(tNoise, p*.38 - vec2(uT*.22, .37)).g, ca = pow(1.0 - min(1.0, abs(n1 - n2)*5.5), 3.0), rim = exp(-side/6.0);
      c = ramp(.36 + .45*ca + .45*rim + lead); a = (.22 + .34*ca + .45*rim + .4*lead)*fr;
    } else {                                                                 // 胞子の帯: 地をはう菌糸と、光る点
      float v1 = vein(texture2D(tNoise, p*.26 + .2).r, near), v2 = vein(texture2D(tNoise, p*.62).g, near*.6); vec2 g = p*3.2, gi = floor(g), gf = fract(g) - .5; float r = .10 + .22*h2(gi), dt = smoothstep(r, r*.4, length(gf - (vec2(h2(gi + 3.1), h2(gi + 7.7)) - .5)*.5))*step(.45, h2(gi + 1.7))*(.55 + .45*sin(uT*5.0 + h2(gi)*6.28)), rim = exp(-side/5.0);
      c = ramp(.28 + .35*n + .55*v1 + .30*v2 + .75*dt + .45*rim + lead); a = (.34 + .35*v1 + .18*v2 + .45*dt + .35*rim + .3*lead)*fr;
    }
  }
  a = clamp(a, 0.0, 1.0)*edge*uA*smoothstep(12.0, 70.0, distance(cameraPosition, vW)); if(a < .004) discard;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0)*a, a);
}`;

const FLAT = new Float32Array((N + 1)*(N + 1));

export class FxGround {
  constructor(noise, cu, ut, blend, RAMP){
    const p = [], ix = [], S = N + 1; for(let j = 0; j < S; j++) for(let i = 0; i < S; i++) p.push(i/N*2 - 1, j/N*2 - 1, 0);
    for(let j = 0; j < N; j++) for(let i = 0; i < N; i++){ const a = j*S + i; ix.push(a, a + S, a + 1, a + 1, a + S, a + S + 1); }
    this.heights = new Map();                      // 技ごとの地面の高さ。技は動かないので1回だけ拾う
    this.meshes = Array.from({ length:MAX_FLOOR }, ()=>{
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(S*S), 1).setUsage(THREE.DynamicDrawUsage));
      const V = ()=> ({ value:new THREE.Vector3() }), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader:VS, fragmentShader:FS(RAMP), ...blend, depthWrite:false, depthTest:true,
        uniforms:{ uO:V(), uX:V(), uY:V(), uSize:{ value:new THREE.Vector2() }, uMode:{ value:0 }, uR:{ value:1 }, uA:{ value:1 }, uRun:{ value:0 }, uSeed:{ value:0 }, uT:ut, tNoise:{ value:noise }, ...cu } }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 1.2; return m;
    });
  }
  /* 地面の高さの一覧。s.key が同じなら使い回す */
  heightsOf(s, groundZ){
    if(s.up) return FLAT;
    let h = this.heights.get(s.key); if(h) return h;
    if(this.heights.size > 60) this.heights.delete(this.heights.keys().next().value);
    h = new Float32Array((N + 1)*(N + 1)); let k = 0;
    for(let j = 0; j <= N; j++) for(let i = 0; i <= N; i++){ const u = i/N*2 - 1, v = j/N*2 - 1; h[k++] = groundZ(s.o[0] + s.x[0]*u + s.y[0]*v, s.o[1] + s.x[1]*u + s.y[1]*v) + 3; }
    this.heights.set(s.key, h); return h;
  }
  use(list, alpha){
    this.meshes.forEach((m, i)=>{
      const s = list[i]; m.visible = !!s; if(!s) return; const u = m.material.uniforms, at = m.geometry.attributes.aH;
      if(m.userData.h !== s.h){ m.userData.h = s.h; at.array.set(s.h); at.needsUpdate = true; }
      u.uO.value.set(s.o[0], s.o[1], s.o[2] || 0); u.uX.value.set(s.x[0], s.x[1], s.x[2] || 0); u.uY.value.set(s.y[0], s.y[1], s.y[2] || 0); u.uSize.value.set(Math.hypot(...s.x), Math.hypot(...s.y));
      u.uMode.value = FLOOR[s.look]; u.uR.value = s.r == null ? 1 : s.r; u.uA.value = (s.a == null ? 1 : s.a)*alpha; u.uSeed.value = s.seed || 0;
    });
  }
}
