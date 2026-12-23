/* =====================================================================
   技の立体エフェクト(炎のかたまり)

   煙や炎を「ノイズで崩れていく小さな球」の集まりとして立体の位置に置き、温度で色を塗る。
   描く先は mon3d.js の裏キャンバスで、render.js が技の奥行きの順番のところへ貼る。
   だから撃った本人や手前のモンスターは、ちゃんと炎の手前に見える
   (fx_gl.js の光の粒は画面のいちばん上に重なる別の層で、そのまま併用する)。

   ・どの技に使うかは volKindFor() の1か所だけで決める
   ・位置は「技が始まってからの時間」だけで決まる式で作る。覚えておく状態が無いので、
     マルチのゲストでも途中から見えても同じ形になる
   ・広がりは当たり判定と同じ range / fillSpeed を使う。見栄えで伸び縮みさせない
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

const MAX = 640;                       // 1コマに置ける球の総数
const clamp = (v, a, b)=> v < a ? a : v > b ? b : v;
const h1 = (n)=>{ const s = Math.sin(n*127.1 + 311.7)*43758.5453; return s - Math.floor(s); };

// 濃さ。広い技は向こうの相手が見えるように薄める
const OPACITY = { breath:.80, wall:.82, boom:.88, fireball:1 };
const FIRE_ELEMENTS = new Set(['fire', 'phoenix']);
/* 立体エフェクトを使う技なら種類を、使わないなら null を返す(null なら従来の描き方) */
export function volKindFor(o, ownerElement){
  if(o.vx !== undefined || o.lobbed) return (!o.projStyle && !o.shape && !o.lobbed && o.icon === '🔥') ? 'fireball' : null;
  if(o.kind === 'fan' && (o.style === 'inferno' || !o.style) && FIRE_ELEMENTS.has(ownerElement)) return 'breath';
  if(o.kind === 'rect' && o.style === 'lava') return 'wall';
  if(o.kind === 'circle' && !o.style && FIRE_ELEMENTS.has(ownerElement)) return 'boom';
  return null;
}

/* 球を1つ置く関数 put(x, y, z, 大きさ, 種, 温度0-1, 濃さ0-1, 崩れ0-1) を受け取って並べる */
const BUILD = {
  // 吐息: 口から出て扇いっぱいに広がり、地面をなめて燃え残る
  breath(o, t, put){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const sp = o.fillSpeed || 900, half = (o.fanAngleDeg || 45)*Math.PI/360, T = o.range/sp, N = 120, g = o.z || 0;
    for(let i = 0; i < N; i++){
      const a = h1(i*3.1 + 1), b = h1(i*5.7 + 2), c = h1(i*9.3 + 3);
      const D = o.range*Math.sqrt((i + .5)/N), at = c*Math.max(0, T*.9 - D/sp), age = run - at; if(age <= 0) continue;
      const fly = D/sp, d = Math.min(D, age*sp), rest = Math.max(0, age - fly)/.42; if(rest >= 1) continue;
      const ang = o.angle + (a*2 - 1)*half*.94, k = d/o.range, sz = (12 + d*.098)*(1 + .5*rest)*(.8 + .5*b);
      const drop = clamp(d/250, 0, 1), z = g + 44*(1 - drop*drop) + sz*.42*drop + rest*46*(.6 + b);
      put(o.x + Math.cos(ang)*(26 + d), o.y + Math.sin(ang)*(26 + d), z, sz, i*.37 + 1, 1 - .30*k*b - .85*rest*rest, clamp(age/.04, 0, 1)*(1 - rest*rest), rest*.9);
    }
    // 口元からの噴き出し。撃っている間ずっと、口と炎のかたまりをつないで見せる
    for(let i = 0; i < 34; i++){
      const a = h1(i*4.1 + 11), b = h1(i*8.3 + 12), cyc = .30, age = run - (i/34)*T*.92; if(age <= 0 || age > cyc) continue;
      const u = age/cyc, d = u*sp*.42, ang = o.angle + (a*2 - 1)*half*.55*u;
      put(o.x + Math.cos(ang)*(24 + d), o.y + Math.sin(ang)*(24 + d), g + 46 - 22*u + (b - .5)*8, 9 + 30*u, i*.47 + 20, 1.7 - .8*u, clamp(u*8, 0, 1)*(1 - u*u), u*.35);
    }
  },
  // 炎の壁: 帯に沿って次々に噴き上がる
  wall(o, t, put){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const sp = o.fillSpeed || 900, N = 110, w = (o.width || 200)/2, ca = Math.cos(o.angle), sa = Math.sin(o.angle), g = o.z || 0;
    for(let i = 0; i < N; i++){
      const a = h1(i*3.3 + 5), b = h1(i*6.1 + 6), D = o.range*(i + a)/N, age = run - D/sp; if(age <= 0) continue;
      const u = age/(.38 + .22*b); if(u >= 1) continue;
      const s = (b*2 - 1)*w*.92, sz = w*(.30 + .26*a)*(.75 + .7*u);
      put(o.x + ca*D - sa*s, o.y + sa*D + ca*s, g + sz*.35 + u*(70 + 60*a), sz, i*.41 + 3, 1 - u*u*.95, clamp(u*9, 0, 1)*(1 - u*u*u), u*.9);
    }
  },
  // 爆発: 半球に膨らみ、煙になって崩れる
  boom(o, t, put, groundZ){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const ex = o.range/(o.fillSpeed || 500), end = Math.max(.1, (o.life || 1) - (o.telegraphTime || 0)), u = run/ex, v = clamp((run - ex*.6)/(end - ex*.6), 0, 1);
    const R = o.range*(1 - Math.pow(1 - clamp(u, 0, 1), 2.4)), g = groundZ, N = 38;
    for(let i = 0; i < N; i++){
      const a = h1(i*2.9 + 7), b = h1(i*7.7 + 8), th = i*2.39996, up = Math.pow(a, .8), rr = R*(.30 + .52*b);
      const sz = o.range*(.20 + .15*a)*(.45 + .7*clamp(u, 0, 1) + .35*v);
      put(o.x + Math.cos(th)*rr*Math.sqrt(1 - up*up*.8), o.y + Math.sin(th)*rr*Math.sqrt(1 - up*up*.8), g + sz*.35 + rr*up*.85 + v*26, sz, i*.53 + 9,
          1 - 1.05*v*(.6 + .6*b), clamp(run/.03, 0, 1)*(1 - v*v), v*.95);
    }
  },
  // 火の玉: 芯と、後ろへちぎれていく尾
  fireball(o, t, put){
    if(o.delay > 0) return;
    const v = Math.hypot(o.vx, o.vy, o.vz || 0) || 1, dx = o.vx/v, dy = o.vy/v, dz = (o.vz || 0)/v, r = Math.max(9, (o.hitR || 10)*1.25), z = (o.z || 0) + 20, s0 = (o.id || 0)*.71;
    const far = Math.min(1, (o.traveled || 0)/70);
    for(let i = 12; i >= 1; i--){
      const k = i/12, w = Math.sin(t*23 + i*1.7 + s0)*r*.32*k, b = h1(i*4.7 + s0);
      put(o.x - dx*r*4.6*k*far - dy*w, o.y - dy*r*4.6*k*far + dx*w, z - dz*r*4.6*k + r*.7*k*b, r*(1.25 - .75*k)*(.85 + .4*b), i*.61 + s0, 1 - .75*k, .95*(1 - k*.75), k*.75);
    }
    put(o.x, o.y, z, r*1.45, s0, 1.5, 1, 0); put(o.x + dx*r*.3, o.y + dy*r*.3, z, r*1.15, s0 + 4, 2, 1, 0);
  },
};

const VS = `
attribute vec2 corner; attribute vec4 a0; attribute vec4 a1;   // a0=中心+大きさ / a1=種,温度,濃さ,崩れ
varying vec2 vP; varying vec4 vA; varying float vNear;
void main(){
  vec4 mv = modelViewMatrix*vec4(a0.xyz, 1.0);
  float an = a1.x*6.2831, c = cos(an), s = sin(an);
  vP = corner; vA = a1;
  vNear = smoothstep(34.0, 105.0, -mv.z);                       // カメラの目の前の球は消す(画面が塗りつぶされる)
  mv.xy += mat2(c, s, -s, c)*corner*a0.w*1.25;
  gl_Position = projectionMatrix*mv;
}`;
const FS = `
precision highp float;
uniform sampler2D tNoise; uniform float uT, uA; uniform vec3 cDeep, cMid, cHot, cSmoke;
varying vec2 vP; varying vec4 vA; varying float vNear;
void main(){
  float r = length(vP); if(r > 1.0) discard;
  vec2 o = vec2(fract(vA.x*7.13), fract(vA.x*3.71));
  float n = texture2D(tNoise, vP*.21 + o + vec2(uT*.10, -uT*.17)).r*.62 + texture2D(tNoise, vP*.52 - o + vec2(-uT*.23, -uT*.31)).g*.38;
  float d = (1.0 - r)*1.55 + (n - .5)*2.1 - vA.w*.85 - .12;
  float a = smoothstep(0.0, .42, d)*smoothstep(1.0, .72, r)*vA.z*vNear;
  if(a < .004) discard;
  float heat = clamp(vA.y, 0.0, 2.0), T = clamp(d, 0.0, 1.5)*heat;
  vec3 col = mix(cDeep, cMid, smoothstep(.10, .48, T));
  col = mix(col, cHot, smoothstep(.45, .95, T));
  col = mix(col, vec3(1.0, .985, .92), smoothstep(.98, 1.45, T));
  col = mix(cSmoke*(.55 + .8*n), col, smoothstep(.06, .34, heat*(.55 + .6*n)));
  a *= uA*mix(.50, 1.0, smoothstep(.05, .5, heat));
  gl_FragColor = vec4(col*a, a);                                // 色は透明度を掛けた値
}`;

function noiseTexture(){
  const S = 128, d = new Uint8Array(S*S*4);
  const layer = (seed)=>{
    const out = new Float32Array(S*S); let amp = 1, sum = 0;
    for(let f = 4; f <= 64; f *= 2){                            // 端がつながるノイズを重ねる
      for(let y = 0; y < S; y++) for(let x = 0; x < S; x++){
        const X = x*f/S, Y = y*f/S, i = Math.floor(X), j = Math.floor(Y); let u = X - i, v = Y - j; u = u*u*(3 - 2*u); v = v*v*(3 - 2*v);
        const g = (a, b)=> h1((a % f)*1.7 + (b % f)*57.3 + f*13.1 + seed);
        out[y*S + x] += amp*((g(i, j)*(1 - u) + g(i + 1, j)*u)*(1 - v) + (g(i, j + 1)*(1 - u) + g(i + 1, j + 1)*u)*v);
      }
      sum += amp; amp *= .55;
    }
    return out.map(v=> clamp((v/sum - .5)*1.7 + .5, 0, 1));
  };
  const A = layer(1), B = layer(77);
  for(let i = 0; i < S*S; i++){ d[i*4] = A[i]*255; d[i*4 + 1] = B[i]*255; d[i*4 + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export class FxVolume {
  constructor(){
    this.n = 0;
    const g = this.geo = new THREE.BufferGeometry(), corner = new Float32Array(MAX*8), idx = new Uint16Array(MAX*6);
    for(let i = 0; i < MAX; i++){ corner.set([-1, -1, 1, -1, 1, 1, -1, 1], i*8); idx.set([0, 1, 2, 0, 2, 3].map(k=> k + i*4), i*6); }
    this.a0 = new THREE.BufferAttribute(new Float32Array(MAX*16), 4).setUsage(THREE.DynamicDrawUsage);
    this.a1 = new THREE.BufferAttribute(new Float32Array(MAX*16), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.a0); g.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
    g.setAttribute('a0', this.a0); g.setAttribute('a1', this.a1); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const c = ()=> ({ value:new THREE.Color() });
    this.mat = new THREE.ShaderMaterial({ vertexShader:VS, fragmentShader:FS, transparent:true, depthTest:false, depthWrite:false, toneMapped:false,
      uniforms:{ tNoise:{ value:noiseTexture() }, uT:{ value:0 }, uA:{ value:1 }, cDeep:c(), cMid:c(), cHot:c(), cSmoke:c() },
      blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor, side:THREE.DoubleSide });
    this.scene = new THREE.Scene(); const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.scene.add(m);
    this.tmp = [];
  }
  begin(){ this.n = 0; }
  /* 技1つぶんの球を並べ、画面での範囲を返す。置けなければ null */
  add(kind, o, time, view){
    const list = this.tmp; list.length = 0;
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), room = MAX - this.n;
    const put = (x, y, z, size, seed, heat, alpha, wear)=>{ if(alpha > .01 && list.length < room) list.push([x, z, y, size, seed, heat, alpha, wear, (x - view.cam.x)*cy + (y - view.cam.y)*sy]); };
    const g = view.groundZ(o.x, o.y);
    BUILD[kind](kind === 'fireball' || o.z ? o : Object.assign(Object.create(o), { z:g }), kind === 'fireball' ? time : time - o.spawnAt, put, g);
    if(!list.length) return null;
    list.sort((a, b)=> b[8] - a[8]);                             // 奥から
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const s = this.n;
    for(const p of list){
      const q = view.project(p[0], p[2], p[1]); if(!q) continue;
      const r = p[3]*1.25*q.scale; x0 = Math.min(x0, q.x - r); x1 = Math.max(x1, q.x + r); y0 = Math.min(y0, q.y - r); y1 = Math.max(y1, q.y + r);
      for(let c = 0; c < 4; c++){ const i = (this.n*4 + c)*4; this.a0.array.set([p[0], p[1], p[2], p[3]], i); this.a1.array.set([p[4], p[5], p[6], p[7]], i); }
      this.n++;
    }
    return this.n > s ? { kind, start:s, count:this.n - s, x0, y0, x1, y1 } : null;
  }
  upload(){ for(const a of [this.a0, this.a1]){ a.clearUpdateRanges(); a.addUpdateRange(0, this.n*16); a.needsUpdate = true; } }
  use(job, tint, time){
    const u = this.mat.uniforms, H = {}; this.geo.setDrawRange(job.start*6, job.count*6);
    const c = new THREE.Color(tint); c.getHSL(H, THREE.SRGBColorSpace);
    // 技の色から温度の階段を作る(低温=沈んだ色 / 高温=黄みの明るい色)。色替えスキンにも付いてくる
    const warm = H.h < .14 || H.h > .94, hot = warm ? .125 : H.h, put = (n, h, s, l)=>{ const k = u[n].value.setHSL(h, s, l, THREE.SRGBColorSpace); k.convertLinearToSRGB(); };
    const sat = Math.min(1, H.s + .1);
    put('cDeep', warm ? .015 : H.h, sat*.95, .24); put('cMid', warm ? .055 : H.h, sat, .50); put('cHot', hot, sat, .66); put('cSmoke', H.h, H.s*.16, .17);
    u.uT.value = time % 100; u.uA.value = OPACITY[job.kind];
  }
}
