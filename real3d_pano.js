/* =====================================================================
   リアルマップ: 焼き込みの全天景(立体の雲・起伏のある遠景の山)

   ・試合の開始時に1回だけ、GPUで「雲の中を光が進む計算」と「起伏のある山地を
     遠くまで見通す計算」をして、ぐるり一周ぶんの絵2枚に焼く。
       cloudRT  雲        2048×640  天球の上半分
       ridgeRT  遠景の山  4096×320  地平線の上下の帯だけ(PANO_EL0〜PANO_EL1)
     毎フレームはその2枚を引くだけなので、重い計算をしながら従来の空
     (雲3層+頂点5千の山)より軽い。
   ・色は地面と同じ道(リニア → ACESトーンマッピング → sRGB)を通す。ただし three の霧だけは
     その道を通らず theme.haze がそのまま画面に出るので、地平線の色は「通したあとに
     theme.haze になる値」を逆算して使う(hazeForAces)。これで地面の果てと空がつながる。
   ・【探検フィールド】地域ごとに空気が変わるので、雲だけを「色を付ける前の形」で焼き
     (bakeExploreClouds)、real3d_sky.js の空が地域の色で塗る。遠景の山は使わない。
     切り替えは real3d.js の applyTheme() 1か所。
   ・雲と山は同じ太陽(SUN_DIR)で照らす。雲はゆっくり回して流す。
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { SUN_DIR, DEFAULT_THEME } from './real3d_common.js';
import { buildPalette, densityField, lattice } from './real3d_sky.js';

const PANO_R = 9000;
const CLOUD_W = 2048, CLOUD_H = 640;
const RIDGE_W = 4096, RIDGE_H = 320;
const PANO_EL0 = -0.05, PANO_EL1 = 0.36;   // 山の帯の高さの範囲(ラジアン)。山はこの中に収める
const CLOUD_TURN = 0.0005;                 // 雲の流れ(ラジアン/秒)。速いと早送りに見える
const ENC_MAX = 3.0;                       // 焼いた絵に入れられる明るさの上限(平方根で8bitへ詰める)

/* ---------------------------------------------------------------------
   材料: 立体ノイズ(雲)と山地の高さ。テーマに依存しないので1回だけ作る
   --------------------------------------------------------------------- */
const VOL_S = 48;
let volTex = null, heightTex = null;

// R=大きな塊の濃さ / G=もこもこ(細胞状のノイズ)。どちらも端がつながる
function ensureVolTex(){
  if(volTex) return volTex;
  const S = VOL_S, N = S*S*S;
  const val = new Float32Array(N), cel = new Float32Array(N);
  [[4, 0.55, 5], [8, 0.29, 17], [16, 0.16, 31]].forEach(([n, amp, seed])=>{
    const L = lattice(n*n, n, seed);
    const at = (x,y,z)=> L[(z%n)*n*n + (y%n)*n + (x%n)];
    let o = 0;
    for(let z=0;z<S;z++) for(let y=0;y<S;y++) for(let x=0;x<S;x++){
      const u = x*n/S, v = y*n/S, w = z*n/S;
      const xi = u|0, yi = v|0, zi = w|0;
      let a = u-xi, b = v-yi, c = w-zi;
      a = a*a*(3-2*a); b = b*b*(3-2*b); c = c*c*(3-2*c);
      const m = (p,q,t)=> p + (q-p)*t;
      val[o++] += amp * m(
        m(m(at(xi,yi,zi),   at(xi+1,yi,zi),   a), m(at(xi,yi+1,zi),   at(xi+1,yi+1,zi),   a), b),
        m(m(at(xi,yi,zi+1), at(xi+1,yi,zi+1), a), m(at(xi,yi+1,zi+1), at(xi+1,yi+1,zi+1), a), b), c);
    }
  });
  [[4, 0.62, 71], [8, 0.38, 83]].forEach(([n, amp, seed])=>{
    const P = lattice(n*n*3, n, seed);
    let o = 0;
    for(let z=0;z<S;z++) for(let y=0;y<S;y++) for(let x=0;x<S;x++){
      const u = x*n/S, v = y*n/S, w = z*n/S;
      const xi = u|0, yi = v|0, zi = w|0;
      let best = 9;
      for(let k=-1;k<=1;k++) for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++){
        const q = (((zi+k+n)%n)*n*n + ((yi+j+n)%n)*n + ((xi+i+n)%n))*3;
        const dx = xi+i+P[q]-u, dy = yi+j+P[q+1]-v, dz = zi+k+P[q+2]-w;
        const d = dx*dx + dy*dy + dz*dz;
        if(d < best) best = d;
      }
      cel[o++] += amp * Math.max(0, 1 - Math.sqrt(best));
    }
  });
  const px = new Uint8Array(N*4);
  const stretch = (f)=>{ let lo=1e9, hi=-1e9; for(const v of f){ if(v<lo) lo=v; if(v>hi) hi=v; } return (v)=> (v-lo)/(hi-lo)*255; };
  const fv = stretch(val), fc = stretch(cel);
  for(let i=0;i<N;i++){ px[i*4] = fv(val[i]); px[i*4+1] = fc(cel[i]); px[i*4+3] = 255; }
  volTex = new THREE.Data3DTexture(px, S, S, S);
  volTex.format = THREE.RGBAFormat;
  volTex.minFilter = volTex.magFilter = THREE.LinearFilter;
  volTex.wrapS = volTex.wrapT = volTex.wrapR = THREE.RepeatWrapping;
  volTex.needsUpdate = true;
  return volTex;
}

/* 山地の高さ(端がつながる1枚)。尾根の筋のノイズを、急な所ほど細かい起伏を弱めて足す
   (=谷は均され、尾根は鋭く残る。水に削られた山の形になる)。8bitだと段になるので半精度で持つ。 */
function ensureHeightTex(){
  if(heightTex) return heightTex;
  const S = 512;
  const base = densityField(S, [ {nx:4,ny:4,amp:0.52}, {nx:8,ny:8,amp:0.30}, {nx:16,ny:16,amp:0.18} ], 211, 0.10, true);
  const fine = densityField(S, [ {nx:32,ny:32,amp:0.50}, {nx:64,ny:64,amp:0.30}, {nx:128,ny:128,amp:0.20} ], 223, 0.03, true);
  const data = new Uint16Array(S*S*4);
  const one = THREE.DataUtils.toHalfFloat(1);
  for(let i=0;i<S*S;i++){
    const b = base[i];
    data[i*4] = THREE.DataUtils.toHalfFloat(b + (fine[i]-0.4)*0.16*(0.25 + b));
    data[i*4+3] = one;
  }
  heightTex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat, THREE.HalfFloatType);
  heightTex.wrapS = heightTex.wrapT = THREE.RepeatWrapping;
  heightTex.minFilter = heightTex.magFilter = THREE.LinearFilter;
  heightTex.needsUpdate = true;
  return heightTex;
}

/* ---------------------------------------------------------------------
   シェーダー
   --------------------------------------------------------------------- */
const QUAD_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// 空の下地。焼くときも毎フレームも同じ式を使う(継ぎ目を作らない)
const GLSL_SKY = `
  uniform vec3 uZenith, uLowSky, uHaze, uSunCol, uSunDir;
  uniform float uGlow;
  vec3 skyBase(vec3 d){
    float u = max(d.y, 0.0);
    vec3 c = mix(uLowSky, uZenith, 1.0 - exp(-u * 2.6));
    c = mix(c, uHaze, exp(-u * 9.0));               // 地平線は地面の霞と同じ色
    float s = max(dot(d, uSunDir), 0.0);
    c += uSunCol * (pow(s, 5.0) * 0.08 + pow(s, 40.0) * 0.14 + pow(s, 260.0) * 0.35 + pow(s, 1800.0) * 1.2) * uGlow;
    return c;
  }`;

const CLOUD_FRAG = `
  precision highp sampler3D;
  varying vec2 vUv;
  uniform sampler3D uVol;
  uniform vec3 uShade;             // 雲の影の側の色
  uniform float uCover, uCirrus, uAsh, uAurora;
  uniform vec3 uSeed;              // マップごとに違う雲の並びにするずらし
  ${GLSL_SKY}
  const float BASE = 1000.0, TOP = 2500.0, RP = 420000.0;   // 雲の底・頂上・地球の丸み(誇張)

  float shell(vec3 d, float h){    // 高さhの球殻までの距離
    float b = RP * d.y;
    return -b + sqrt(b*b + 2.0*RP*h + h*h);
  }
  float density(vec3 p, float fine){
    float alt = length(p + vec3(0.0, RP, 0.0)) - RP;
    float hf = clamp((alt - BASE) / (TOP - BASE), 0.0, 1.0);
    p += uSeed;
    // 場所ごとの雲の多さ。大きな群れと、雲の無い青空を分ける
    float reg = textureLod(uVol, vec3(p.xz / 15000.0, 0.31), 0.0).r;
    float cov = uCover + (reg - 0.5) * 0.75;
    float b = textureLod(uVol, p / vec3(5200.0, 4200.0, 5200.0), 0.0).r;
    // 底は平ら、上へ行くほど塊の中心だけが残る = もくもくと積み上がる
    float d = b - (1.0 - cov) - hf * hf * 0.42;
    d *= smoothstep(0.0, 0.07, hf);
    if(d <= 0.0) return 0.0;
    float w = textureLod(uVol, p / 1500.0, 0.0).g;
    float w2 = fine > 0.5 ? textureLod(uVol, p / 470.0, 0.0).g : 0.5;
    d -= (0.62 - w) * 0.30 + (0.5 - w2) * 0.17;
    return clamp(d * 4.5, 0.0, 1.0);
  }
  float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

  // オーロラ: 地面から見上げた光の幕。細い帯を高さ方向へ重ねると、ひだの付いた幕になる
  vec3 aurora(vec3 d){
    vec3 s = vec3(0.0);
    for(int i=0;i<40;i++){
      float k = float(i) / 39.0;
      vec2 p = d.xz * (1.0 + k * 0.85) / (d.y + 0.10);
      float w1 = textureLod(uVol, vec3(p * 0.045, 0.15), 0.0).r;
      float w2 = textureLod(uVol, vec3(p * 0.16 + 0.3, 0.6), 0.0).r;
      float x = p.x * 0.35 + p.y * 0.55 + (w1 - 0.5) * 7.0 + (w2 - 0.5) * 1.2;
      float band = pow(max(1.0 - abs(fract(x * 0.36) - 0.5) * 2.0, 0.0), 16.0);
      float ray = 0.35 + 1.1 * textureLod(uVol, vec3(p * 0.9, 0.85), 0.0).r;
      float part = smoothstep(0.32, 0.62, textureLod(uVol, vec3(p * 0.06 + 0.55, 0.4), 0.0).r);
      vec3 c = mix(vec3(0.10, 1.0, 0.45), vec3(0.45, 0.20, 0.95), smoothstep(0.15, 0.95, k));
      s += c * band * ray * part * exp(-k * 2.1) * smoothstep(0.0, 0.06, k + 0.02);
    }
    return s * 0.16;
  }

  void main(){
    float az = vUv.x * 6.2831853;
    float el = (1.0 - pow(1.0 - vUv.y, 0.6666667)) * 1.5707963;
    vec3 d = vec3(cos(az)*cos(el), sin(el), sin(az)*cos(el));
    vec3 sky = skyBase(d);
    float sd = dot(d, uSunDir);

    float t0 = shell(d, BASE), t1 = min(shell(d, TOP), t0 + 11000.0);
    const int N = 72;
    float dt = (t1 - t0) / float(N);
    float t = t0 + dt * h12(gl_FragCoord.xy);
    float T = 1.0, tHit = 0.0, wHit = 0.0;
    vec3 L = vec3(0.0);
    // 太陽を背にした側は柔らかく、太陽の方角では縁が輝く
    float ph = 0.62 + 0.55 * pow(max(sd, 0.0), 6.0) + 1.5 * pow(max(sd, 0.0), 40.0);
    for(int i=0;i<N;i++){
      vec3 p = d * t;
      float den = density(p, 1.0);
      if(den > 0.002){
        float od = 0.0, st = 70.0;
        vec3 q = p;
        for(int j=0;j<5;j++){ q += uSunDir * st; od += density(q, 0.0) * st; st *= 1.7; }
        float hf = clamp((p.y + dot(p.xz,p.xz)/(2.0*RP) - BASE) / (TOP - BASE), 0.0, 1.0);
        // 直射(多重散乱ぶんを足した2項)+ 空からの明かり。中へ入るほど暗い
        float sunT = exp(-od * 0.0075) + 0.30 * exp(-od * 0.0016);
        float powder = 1.0 - 0.55 * exp(-den * 5.0);
        vec3 c = uSunCol * sunT * ph * powder * 1.15 * (1.0 - uAsh) + uShade * (0.45 + 0.75 * hf);
        float a = 1.0 - exp(-den * dt * 0.0085);
        L += T * a * c; tHit += T * a * t; wHit += T * a;
        T *= 1.0 - a;
        if(T < 0.01) break;
      }
      t += dt;
    }
    float A = 1.0 - T;
    vec3 col = A > 0.001 ? L / A : uShade;
    // 遠い雲ほど空気に溶ける
    float dist = wHit > 0.001 ? tHit / wHit : t0;
    float air = 1.0 - exp(-max(dist - 2500.0, 0.0) / 17000.0);
    col = mix(col, sky, air);
    A *= smoothstep(0.012, 0.07, d.y);

    // 高い空の薄い筋雲。積雲の奥に敷く
    vec2 cp = d.xz / (d.y + 0.16);
    vec2 cq = vec2(cp.x*0.8 + cp.y*0.6, -cp.x*0.6 + cp.y*0.8);
    float c1 = textureLod(uVol, vec3(cq * vec2(0.10, 0.34), 0.7), 0.0).r;
    float c2 = textureLod(uVol, vec3(cq * vec2(0.45, 1.60) + c1, 0.2), 0.0).r;
    float ci = smoothstep(0.48, 1.0, c1 * 0.72 + c2 * 0.36) * uCirrus * smoothstep(0.06, 0.40, d.y);
    vec3 cc = mix(sky, uSunCol * 1.05 + uShade * 0.35, 0.8);
    float Ao = A + ci * (1.0 - A);
    col = Ao > 0.001 ? (col * A + cc * ci * (1.0 - A)) / Ao : cc;
    if(uAurora > 0.0 && d.y > 0.03){
      vec3 au = aurora(d) * uAurora * (1.0 - A) * smoothstep(0.03, 0.16, d.y);
      float aa = clamp(max(au.r, max(au.g, au.b)) * 1.4, 0.0, 0.92);
      float An = Ao + aa * (1.0 - Ao);
      col = (col * Ao + (au / max(aa, 0.001) + sky * 0.6) * aa * (1.0 - Ao)) / max(An, 0.001);
      Ao = An;
    }
    gl_FragColor = vec4(sqrt(clamp(col / ${ENC_MAX.toFixed(1)}, 0.0, 1.0)), Ao);
  }`;

const RIDGE_FRAG = `
  varying vec2 vUv;
  uniform sampler2D uH;
  uniform vec3 uRock, uFoot, uSnow, uAmb;
  uniform float uSnowLine;
  uniform vec2 uSeed;
  ${GLSL_SKY}
  const float PEAK = 2300.0;
  // 山地の高さ。大きな山塊の上に、同じ1枚を細かい倍率で重ねて襞を足す
  float hgt(vec2 p, float fine){
    float r = length(p);
    p += uSeed;
    float big = texture2D(uH, p / 23000.0 + 0.13).r;
    float reg = texture2D(uH, p / 61000.0 + vec2(0.37, 0.71)).r;    // 高い連峰と低い丘の帯に分ける
    float env = smoothstep(3500.0, 8200.0, r) * (0.30 + 1.05 * reg);
    float h = big * 0.62 + smoothstep(0.30, 1.0, big) * 0.50 - 0.10;   // 頂を尖らせすぎない(槍の林になる)
    if(fine > 0.0) h += (texture2D(uH, p.yx / 4300.0).r - 0.42) * 0.17 * (0.3 + big) * fine;
    if(fine > 0.5) h += (texture2D(uH, p / 1150.0 + 0.41).r - 0.42) * 0.045 * (0.3 + big);
    return h * env * PEAK - 60.0;
  }
  void main(){
    float az = vUv.x * 6.2831853;
    float el = mix(${PANO_EL0.toFixed(3)}, ${PANO_EL1.toFixed(3)}, vUv.y);
    vec2 dir = vec2(cos(az), sin(az));
    vec3 d = vec3(dir.x*cos(el), sin(el), dir.y*cos(el));
    float slope = tan(el);
    const float EYE = 150.0;
    vec3 sky = skyBase(d);
    float r = 3600.0, pr = r; bool hit = false;
    for(int i=0;i<150;i++){
      float gap = EYE + slope * r - hgt(dir * r, 1.0);
      if(gap < 0.0){ hit = true; break; }
      pr = r;
      r += max(22.0, min(gap * 0.36, 420.0)) + r * 0.0016;     // 山肌に近いほど細かく刻む
      if(r > 21000.0) break;
    }
    if(!hit){ gl_FragColor = vec4(sqrt(clamp(sky / ${ENC_MAX.toFixed(1)}, 0.0, 1.0)), 0.0); return; }
    float a = pr, b = r;
    for(int i=0;i<6;i++){ float m = 0.5*(a+b); if(EYE + slope*m < hgt(dir*m, 1.0)) b = m; else a = m; }
    r = b;
    vec2 p = dir * r;
    float h = hgt(p, 1.0);
    float e = 14.0 + r * 0.0022;
    vec3 n = normalize(vec3(hgt(p - vec2(e,0.0), 1.0) - hgt(p + vec2(e,0.0), 1.0), 2.0*e,
                            hgt(p - vec2(0.0,e), 1.0) - hgt(p + vec2(0.0,e), 1.0)));
    // 山が山へ落とす影
    float sh = 1.0, s = 60.0;
    vec2 sunH = uSunDir.xz / uSunDir.y;
    for(int i=0;i<18;i++){
      float dh = (h + s) - hgt(p + sunH * s, 0.4);
      sh = min(sh, smoothstep(-20.0, 60.0 + s*0.10, dh + 14.0));
      s *= 1.22;
      if(s > 1800.0) break;
    }
    float hn = h / PEAK;
    float grain = texture2D(uH, p / 640.0).r;
    // 岩と裾の土。急な所は岩、緩い所は土が乗る
    float flat_ = smoothstep(0.55, 0.88, n.y);
    vec3 alb = mix(uRock * (0.62 + 0.55*grain), uFoot * 0.92, flat_ * (1.0 - smoothstep(0.12, 0.62, hn)));
    // 雪。高い所の緩い面から乗る
    float snow = smoothstep(uSnowLine - 0.12, uSnowLine + 0.10, hn + (grain - 0.45)*0.18)
               * smoothstep(0.42, 0.72, n.y + hn*0.12);
    alb = mix(alb, uSnow, snow);
    float ndl = max(dot(n, uSunDir), 0.0);
    float occ = 0.55 + 0.45 * smoothstep(-0.10, 0.12, h/PEAK - texture2D(uH, (p+uSeed)/23000.0 + 0.13).r*0.5);
    vec3 c = alb * (uSunCol * ndl * sh * 1.75 + uAmb * (0.30 + 0.45*n.y) * occ);
    // 空気遠近: 遠いほど空の色へ。谷ほど濃い霧が溜まり、足元は地面の霞と同じ色になる
    float air = 1.0 - exp(-(r - 3800.0) / 21000.0);
    float mist = exp(-max(h - 20.0, 0.0) / (90.0 + r * 0.012));
    c = mix(c, mix(uHaze, sky, 0.35), air);
    c = mix(c, uHaze, clamp(mist, 0.0, 1.0));
    c = mix(c, uHaze, 1.0 - smoothstep(-0.004, 0.018, el));
    gl_FragColor = vec4(sqrt(clamp(c / ${ENC_MAX.toFixed(1)}, 0.0, 1.0)), 1.0);
  }`;

const PANO_VERT = `
  varying vec3 vDir;
  void main(){
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vDir = wp.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const PANO_FRAG = `
  varying vec3 vDir;
  uniform sampler2D uClouds, uRidge;
  uniform float uTurn, uStars, uDisc;
  ${GLSL_SKY}
  float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  void main(){
    vec3 d = normalize(vDir);
    if(d.y < -0.05){                    // 地平線より下は霞の色だけ
      gl_FragColor = vec4(uHaze, 1.0);
    } else {
      vec3 col = skyBase(d);
      float el = asin(clamp(d.y, -1.0, 1.0));
      float u = atan(d.z, d.x) * 0.15915494;
      if(uStars > 0.005 && d.y > 0.1){
        vec3 sp = d * 190.0, fl = floor(sp);
        float r = h13(fl);
        float dd = length(fract(sp).xy - vec2(h13(fl + 5.3), h13(fl + 11.7)));
        col += vec3(0.85, 0.90, 1.0) * smoothstep(0.30, 0.0, dd) * smoothstep(0.978, 0.998, r) * uStars * smoothstep(0.10, 0.5, d.y);
      }
      float sd = dot(d, uSunDir);
      col += uSunCol * uDisc * smoothstep(0.99955, 0.99985, sd);
      if(d.y > 0.0){
        vec4 c = texture2D(uClouds, vec2(u + uTurn, 1.0 - pow(1.0 - el / 1.5707963, 1.5)));
        col = mix(col, c.rgb * c.rgb * ${ENC_MAX.toFixed(1)}, c.a);
      }
      if(el < ${PANO_EL1.toFixed(3)}){
        vec4 m = texture2D(uRidge, vec2(u, (el - (${PANO_EL0.toFixed(3)})) / ${(PANO_EL1-PANO_EL0).toFixed(3)}));
        col = mix(col, m.rgb * m.rgb * ${ENC_MAX.toFixed(1)}, m.a);
      }
      gl_FragColor = vec4(col, 1.0);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (h13(vec3(gl_FragCoord.xy, 1.0)) - 0.5) * 0.006;   // 縞(バンディング)止め
  }`;

/* ---------------------------------------------------------------------
   焼く・貼る
   --------------------------------------------------------------------- */
const V3 = ()=> ({ value: new THREE.Color() });
// 空の下地の uniform は3つのシェーダーで同じ箱を共有する(片方だけ古い色になる事故を防ぐ)
const skyU = { uZenith:V3(), uLowSky:V3(), uHaze:V3(), uSunCol:V3(), uSunDir:{ value: SUN_DIR }, uGlow:{ value:1 } };
let cloudMat = null, ridgeMat = null, cloudRT = null, ridgeRT = null, pano = null;

function makeRT(w, h){
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer:false, magFilter:THREE.LinearFilter, minFilter:THREE.LinearFilter });
  rt.texture.wrapS = THREE.RepeatWrapping;      // 一周の継ぎ目
  rt.texture.wrapT = THREE.ClampToEdgeWrapping;
  return rt;
}

/* 縦の帯に分けて描く。1回の描画が長いと、端末によってはGPUの見張りに止められるため */
function bake(renderer, mat, rt, tiles){
  const scene = new THREE.Scene(), cam = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);
  const prev = renderer.getRenderTarget(), ac = renderer.autoClear;
  renderer.autoClear = false;
  rt.scissorTest = true;
  const w = rt.width / tiles;
  for(let i=0;i<tiles;i++){
    rt.scissor.set(i*w, 0, w, rt.height);
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
  }
  renderer.setRenderTarget(prev);
  renderer.autoClear = ac;
  quad.geometry.dispose();
}

const FLAT = { depthTest:false, depthWrite:false, blending:THREE.NoBlending, toneMapped:false };
function ensureClouds(){
  if(cloudMat) return;
  cloudRT = makeRT(CLOUD_W, CLOUD_H);
  cloudMat = new THREE.ShaderMaterial({ ...FLAT, vertexShader:QUAD_VERT, fragmentShader:CLOUD_FRAG,
    uniforms:{ ...skyU, uVol:{ value:ensureVolTex() }, uShade:V3(), uCover:{ value:0.5 }, uCirrus:{ value:0.5 }, uAsh:{ value:0 }, uAurora:{ value:0 }, uSeed:{ value:new THREE.Vector3() } } });
}
/* 探検フィールド用に雲だけを焼く。地域ごとに空の色が変わるので、色ではなく
   「R=直射の強さ G=空の明かりの強さ B=空気に溶ける量」を焼き、real3d_sky.js が毎フレーム地域の色で塗る */
export function bakeExploreClouds(renderer){
  ensureClouds();
  [skyU.uZenith, skyU.uLowSky, skyU.uHaze].forEach(u=> u.value.setRGB(0, 0, 1));
  skyU.uSunCol.value.setRGB(1, 0, 0);
  skyU.uGlow.value = 0;
  const cu = cloudMat.uniforms;
  cu.uShade.value.setRGB(0, 1, 0);
  cu.uCover.value = 0.41; cu.uCirrus.value = 0.55; cu.uAsh.value = 0; cu.uAurora.value = 0;
  cu.uSeed.value.set(4200, 0, 9100);
  bake(renderer, cloudMat, cloudRT, 8);
}
export function cloudTexture(){ return cloudRT.texture; }

/* 全天景のメッシュ。中身は applyPanoTheme() が焼く */
export function buildPano(){
  if(pano) return pano;
  ensureClouds();
  ridgeRT = makeRT(RIDGE_W, RIDGE_H);
  ridgeMat = new THREE.ShaderMaterial({ ...FLAT, vertexShader:QUAD_VERT, fragmentShader:RIDGE_FRAG,
    uniforms:{ ...skyU, uH:{ value:ensureHeightTex() }, uRock:V3(), uFoot:V3(), uSnow:V3(), uAmb:V3(), uSnowLine:{ value:0.6 }, uSeed:{ value:new THREE.Vector2() } } });
  const mat = new THREE.ShaderMaterial({ side:THREE.BackSide, depthWrite:false, fog:false,
    vertexShader:PANO_VERT, fragmentShader:PANO_FRAG,
    uniforms:{ ...skyU, uClouds:{ value:cloudRT.texture }, uRidge:{ value:ridgeRT.texture },
               uTurn:{ value:0 }, uStars:{ value:0 }, uDisc:{ value:8 } } });
  pano = new THREE.Mesh(new THREE.SphereGeometry(PANO_R, 32, 20), mat);
  pano.frustumCulled = false;
  return pano;
}

/* ACESを通すと target になる色を求める。three の ACESFilmicToneMapping と同じ式を数値で逆にたどる */
function hazeForAces(target, exposure){
  const mul = (m, v)=> m.map(r=> r[0]*v[0] + r[1]*v[1] + r[2]*v[2]);
  const A = [[0.59719,0.35458,0.04823],[0.07600,0.90834,0.01566],[0.02840,0.13383,0.83777]];
  const B = [[1.60475,-0.53108,-0.07367],[-0.10208,1.10813,-0.00605],[-0.00327,-0.07276,1.07602]];
  const fit = (x)=> (x*(x + 0.0245786) - 0.000090537) / (x*(0.983729*x + 0.4329510) + 0.238081);
  const t = [target.r, target.g, target.b], v = t.slice();
  for(let i=0;i<60;i++){
    const o = mul(B, mul(A, v.map(x=> x*exposure/0.6)).map(fit));
    for(let k=0;k<3;k++) v[k] = Math.min(6, Math.max(1e-4, v[k] * Math.pow(t[k] / Math.max(1e-4, o[k]), 0.7)));
  }
  return new THREE.Color(v[0], v[1], v[2]);
}

// 明るさを保ったまま鮮やかさだけをk倍にする
function vivid(c, k){
  const l = c.r*0.2126 + c.g*0.7152 + c.b*0.0722;
  return new THREE.Color(Math.max(0, l+(c.r-l)*k), Math.max(0, l+(c.g-l)*k), Math.max(0, l+(c.b-l)*k));
}

/* テーマの色で2枚を焼き直す(マップが変わったときに1回) */
export function applyPanoTheme(renderer, theme){
  const p = buildPalette(), m = p.m;
  const conf = theme.sky || DEFAULT_THEME.sky, seed = conf.seed || 0;
  // トーンマッピングは色を淡くするので、空の色は先に濃くしておく(地平線の色は霞と揃えるため触らない)
  skyU.uZenith.value.copy(vivid(p.zenith, conf.vivid));
  skyU.uLowSky.value.copy(vivid(p.lowSky, conf.vivid));
  skyU.uHaze.value.copy(hazeForAces(p.horizon, renderer.toneMappingExposure));
  skyU.uSunCol.value.set(theme.sun != null ? theme.sun : DEFAULT_THEME.sun).multiplyScalar(0.40 + 0.75*m.day);
  skyU.uGlow.value = 0.5 + 0.6*m.day;
  // 夜は空と光を落とす(地平線は霞の色のまま)
  const dim = 1 - (conf.night || 0);
  skyU.uZenith.value.multiplyScalar(0.4 + 0.6*dim);
  skyU.uLowSky.value.multiplyScalar(dim);
  skyU.uSunCol.value.multiplyScalar(dim);
  // 雲の影・山の日陰は「空の明かり」の色
  const amb = p.lowSky.clone().lerp(p.zenith, 0.45).multiplyScalar(0.3 + 0.7*dim);
  const cu = cloudMat.uniforms;
  cu.uShade.value.copy(amb).lerp(p.horizon, 0.30*dim).multiplyScalar(0.62);
  cu.uCover.value = conf.cover;
  cu.uCirrus.value = conf.cirrus;
  cu.uAsh.value = conf.ash || 0;
  cu.uAurora.value = conf.aurora || 0;
  cu.uSeed.value.set(seed*15000, 0, seed*9700);
  ridgeMat.uniforms.uSeed.value.set(seed*23000, seed*14100);
  const r = ridgeMat.uniforms;
  r.uRock.value.set(theme.ridgeRock); r.uFoot.value.set(theme.ridgeFoot); r.uSnow.value.set(theme.ridgeSnow);
  r.uAmb.value.copy(amb).multiplyScalar(1.1);
  r.uSnowLine.value = theme.snowLine;
  pano.material.uniforms.uStars.value = m.stars;
  pano.material.uniforms.uDisc.value = 1.5 + 8*m.day;
  bake(renderer, cloudMat, cloudRT, 8);
  bake(renderer, ridgeMat, ridgeRT, 8);
}

/* 雲を流す。real3d.js が毎フレーム呼ぶ */
export function animatePano(t){
  if(pano) pano.material.uniforms.uTurn.value = (t * CLOUD_TURN * 0.15915494) % 1;
}
