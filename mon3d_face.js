/* =====================================================================
   人型モンスターの表情(まばたき・視線・まゆ・口)

   顔の正面は、モデルの展開図の上にまっすぐ写した四角として置いてある(tools/mon3d/face3d.py)。
   目と口の場所はモデルに書いてあるので、絵を読む場所を少しずらすだけで
   まぶたが下り、瞳が動き、口が開く。面も骨も絵も増やさない。
     ・どの顔も、もとの絵のまつ毛・瞳・口の線がそのまま動く
     ・表情の種類は下の FACES。体の動き(MonsterRig)と同じ名前で選ばれる
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

/* 1つの表情。書かない物は 0。
   shut  目を閉じる 0〜1      wide 見開く          joy  笑った目(下まぶたが上がる)
   brow  まゆ(+上がる)       mad  怒り(目がしら側が下がる)  sad 目じり側が下がる
   open  口を開ける 0〜1      smile 口の端(+上がる) */
const FACES = {
  rest:   {},
  run:    { mad:.25, brow:-.1 },
  shot:   { mad:.75, brow:-.3, open:.45, smile:-.1 },
  burst:  { mad:.8, brow:-.3, open:.55, smile:-.1 },
  melee:  { mad:.9, brow:-.4, open:.75, smile:-.2 },
  sp:     { mad:1, brow:-.3, open:1, wide:.5, smile:.1 },
  dash:   { mad:.6, brow:-.3, open:.15, shut:.12 },
  hurt:   { shut:1, sad:.5, mad:.4, brow:-.6, open:.5, smile:-.8 },
  roar:   { mad:1, brow:-.4, open:1, wide:.4 },
  joy:    { shut:1, joy:1, brow:.6, open:.7, smile:1 },
  love:   { shut:1, joy:1, brow:.5, open:.25, smile:1 },
  sad:    { shut:.45, sad:1, brow:.3, smile:-1 },
  angry:  { mad:1, brow:-.6, open:.2, smile:-.8, shut:.1 },
  downed: { shut:1, sad:.8, brow:.1, open:.12, smile:-.5 },
};
const KEYS = ['shut', 'wide', 'joy', 'brow', 'mad', 'sad', 'open', 'smile'];
const SPEED = { shot:26, burst:26, melee:26, hurt:40, sp:16 };      // 表情の変わる速さ。書いていない物は 9
const TALK = new Set(['shot', 'burst', 'melee', 'sp', 'roar']);     // 動作が終わる前に口を閉じ始める

const HEAD = /* glsl */`
varying float vFace;
uniform vec4 uFaceA, uFaceB; uniform vec2 uFaceC;      // 展開図 → 顔の座標
uniform vec4 uFaceE; uniform vec4 uFaceL; uniform vec4 uFaceM;  // 目(内x 内z 外x 外z) / (上の深さ 下の深さ まつ毛 まゆ) / 口(高さ 半幅 反り まぶたの色を借りる深さ)
uniform vec4 uExpA, uExpB; uniform vec4 uGaze;                  // (shut wide joy brow) (mad sad open smile) / 視線xz・左右別の顔・片目だけ
vec2 fUv; vec4 fMouth, fLid; vec3 fSkin;                         // ずらした後の読む場所 / 口の中の色と濃さ / まぶたの肌を借りる場所と濃さ
uniform vec2 uLid[9];                                            // まぶたの上と下の縁(目がしら→目じり)
vec2 lidAt(float X){
  float u = clamp(X*4. + 4., 0., 8.); int i = min(int(u), 7); float f = u - float(i);
  vec2 a = uLid[max(i - 1, 0)], b = uLid[i], c = uLid[i + 1], d = uLid[min(i + 2, 8)];
  return b + .5*f*(c - a + f*(2.*a - 5.*b + 4.*c - d + f*(3.*(b - c) + d - a)));
}
vec2 backUv(vec2 m){ return vec2(uFaceA.w*m.x - uFaceA.y*m.y, -uFaceA.z*m.x + uFaceA.x*m.y)/(uFaceA.x*uFaceA.w - uFaceA.y*uFaceA.z); }      // 顔の座標 → 展開図
vec2 faceUv(vec2 uv){
  fMouth = fLid = vec4(0.);
  if(vFace < .3) return uv;
  vec2 q = vec2(dot(uv, uFaceA.xy) + uFaceC.x, dot(uv, uFaceA.zw) + uFaceC.y), q0 = q;
  float sgn = uGaze.z > .5 ? (q.x < 0. ? -1. : 1.) : (vFace > .75 ? 1. : -1.), x = abs(q.x);
  float m = (uFaceE.x + uFaceE.z)*.5, w = (uFaceE.z - uFaceE.x)*.5, s = w/.035, X = (x - m)/w; vec2 lids = lidAt(X);
  float base = (uFaceE.y + uFaceE.w)*.5 + (uFaceE.w - uFaceE.y)*.5*X;
  float up = lids.x, dn = lids.y, H = uFaceL.x + uFaceL.y, la = uFaceL.z;
  float can = uGaze.w > .5 && q.x < 0. ? 0. : 1.;
  // まゆ。目がしら側と目じり側を別々に上げ下げする
  if(uFaceL.w != 0.){
    float d = uExpA.w*.0085*s + uExpB.x*(-.0095*smoothstep(1.1, -1.2, X) + .0030*smoothstep(-.4, 1.2, X))*s + uExpB.y*(.0080*smoothstep(1., -1.1, X) - .0060*smoothstep(-.6, 1.1, X))*s;
    float lid = base + up + la + .002*s;      // まぶたより下は動かさない
    float k = smoothstep(1.9, 1.2, abs(X))*smoothstep(.026*s, .008*s, abs(q.y - uFaceL.w - d))*smoothstep(lid, lid + .010*s, q.y);
    q.y -= d*k;
  }
  // まぶた。上は下り、下は上がって、合わせ目で出会う
  float e = smoothstep(1.55, 1.02, abs(X))*can, v = q.y - base;
  float shut = clamp(uExpA.x + uExpB.x*.30*smoothstep(.9, -1., X) + uExpB.y*.30*smoothstep(-.9, 1., X) - uExpA.y*.22, -.22, 1.)*e;
  float meet = mix(dn*.72, up*.92, uExpA.z), L = mix(up, meet, shut), lo = mix(dn, meet, max(shut, 0.)*max(shut, 0.));
  // まつ毛はそのまま運び、まつ毛の通った跡はまぶたの肌で埋める
  float past = up + la + .002*s, skin = 0., low = 0.;
  if(v > L && L < up){ if(v < L + la) v = up + v - L; else skin = smoothstep(L + la, L + la + .0010*s, v)*smoothstep(past + .003*s, past, v); }
  else if(v > L) v = up + v - L;
  else if(v < lo && lo > dn){ low = 1.; skin = smoothstep(dn - .010*s, dn - .003*s, v); }
  else if(v <= L && v >= lo && abs(X) < 1.){      // 眼球。瞳だけが動き、縁は動かない
    float r = clamp(1. - X*X, 0., 1.)*clamp(1. - pow(abs(v - (up + dn)*.5)/(H*.62), 2.), 0., 1.);
    float g = smoothstep(0., .55, r)*can;
    x -= uGaze.x*sgn*g*w; v -= uGaze.y*g*H;
  }
  q.y = v + base;
  if(skin > 0.){
    fLid.z = skin*smoothstep(1.5, 1.1, abs(X)); fLid.w = 1. - (1. - low)*.16*smoothstep(up - .004*s, past, v);
    float at = low > .5 ? clamp(X, -1., -.2) : -.4;      // 目の下の肌の色を借りる
    vec2 c = vec2((m + at*w)*(uGaze.z > .5 ? sgn : 1.), (uFaceE.y + uFaceE.w)*.5 + (uFaceE.w - uFaceE.y)*.5*at + lidAt(at).y - uFaceM.w);
    fLid.xy = backUv(c - uFaceC);
  }
  // 口。合わせ目から上下へ分かれ、間に口の中が見える
  if(uFaceM.y > 0.){
    float mw = uFaceM.y, open = uExpB.z, big = max(mw, .013*s), ww = mix(mw, big*1.12, min(open*1.5, 1.)), ax = abs(q0.x)/ww;
    float win = smoothstep(2.6, 1., ax), line = uFaceM.x + uFaceM.z*q0.x*q0.x;
    float bend = uExpB.w*.30*big*(min(ax*ax, 1.6) - .35)*win;
    float hh = open*big*.95*sqrt(max(1. - ax*ax, 0.)), hu = hh*.42, hd = hh*1.05;
    float d = q0.y - line - bend, z = d;
    float reach = .024*s;
    if(d > hu) z = mix(d - hu, d, smoothstep(hu, hu + reach, d));
    else if(d < -hd) z = mix(d + hd, d, smoothstep(-hd, -hd - reach, d));
    else {
      z = 0.;
      float h = max(hu + hd, 1e-5), y = (d + hd)/h, a = smoothstep(0., .0022*s, hh)*smoothstep(0., .0012*s, min(hu - d, d + hd));
      vec3 c = mix(vec3(.10, .012, .02), vec3(.26, .04, .05), smoothstep(.9, .1, y));
      c = mix(c, vec3(.62, .13, .15), smoothstep(.50, .34, y + ax*ax*.22)*(1. - smoothstep(.75, .95, ax)));      // 舌
      c = mix(c, vec3(.90, .87, .82), smoothstep(.76, .82, y - ax*ax*.05)*smoothstep(.94, .80, ax)*smoothstep(.2, .45, open));      // 上の歯
      fMouth = vec4(c, a);
    }
    if(d > -hd - reach && d < hu + reach && ax < 2.6){
      float keep = smoothstep(2.6, 1., ax);
      q.y = mix(q.y, line + z + bend*smoothstep(reach, reach*2., abs(d)), keep);
      if(ax > .0) x = mix(x, x*mw/ww, keep*smoothstep(reach, 0., max(d - hu, -hd - d)));
    }
  }
  vec2 mv = vec2((x - abs(q0.x))*(uGaze.z > .5 && q0.x < 0. ? -1. : 1.), q.y - q0.y);
  return uv + backUv(mv);
}
`;
const READ = (chunk, map, uv)=> THREE.ShaderChunk[chunk].replace(`texture2D( ${map}, ${uv} )`, `textureGrad( ${map}, fUv, fDx, fDy )`);

/* 材質に表情を足し、動かす側を返す。顔の場所が書いていないモデルは null */
export function dressFace(mat, info){
  const f = info && info.face; if(!f) return null;
  const u = f.uv, e = f.eye, m = f.mouth, V = (...a)=> ({ value:new THREE.Vector4(...a) });
  const U = {
    uFaceA:V(u[0], u[1], u[2], u[3]), uFaceC:{ value:new THREE.Vector2(u[4], u[5]) },
    uFaceE:V(e[0], e[1], e[2], e[3]), uFaceL:V(Math.max(...f.up), -Math.min(...f.dn), f.lash, f.brow || 0),
    uLid:{ value:f.up.map((v, i)=> new THREE.Vector2(v, f.dn[i])) }, uFaceM:m ? V(m[0], m[1], m[2], f.skin) : V(0, 0, 0, f.skin),
    uExpA:V(0, 0, 0, 0), uExpB:V(0, 0, 0, 0), uGaze:V(0, 0, f.one ? 1 : 0, f.eyes ? 1 : 0),
  };
  const prev = mat.onBeforeCompile, pk = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (s, r)=>{
    prev.call(mat, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _face; varying float vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = _face;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <map_fragment>', 'vec2 fDx = dFdx(vMapUv), fDy = dFdy(vMapUv); fUv = faceUv(vMapUv);\n' + READ('map_fragment', 'map', 'vMapUv').replace('#ifdef DECODE', 'if(fLid.z > 0.){ fSkin = textureLod(map, fLid.xy, 2.).rgb*fLid.w; sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, fSkin, fLid.z); }\n\t#ifdef DECODE') + '\ndiffuseColor.rgb = mix(diffuseColor.rgb, fMouth.rgb, fMouth.a);')
      .replace('#include <roughnessmap_fragment>', READ('roughnessmap_fragment', 'roughnessMap', 'vRoughnessMapUv').replace('roughnessFactor *=', 'texelRoughness = mix(texelRoughness, vec4(.41, .6, 0., 1.), fLid.z);\n\troughnessFactor *='))
      .replace('#include <normal_fragment_maps>', READ('normal_fragment_maps', 'normalMap', 'vNormalMapUv').replace('* 2.0 - 1.0;\n\tmapN', '* 2.0 - 1.0; mapN = mix(mapN, vec3(0., 0., 1.), max(fMouth.a, fLid.z*.8));\n\tmapN'))
      .replace('#include <emissivemap_fragment>', READ('emissivemap_fragment', 'emissiveMap', 'vEmissiveMapUv').replace('totalEmissive', 'emissiveColor.rgb = mix(emissiveColor.rgb, fSkin, fLid.z);\n\ttotalEmissive') + '\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, fMouth.rgb*.35, fMouth.a);');
  };
  mat.customProgramCacheKey = ()=> pk + '|face';
  return new Face(U, info.mood);
}

class Face {
  constructor(U, mood){
    this.U = U; this.mood = mood || null; this.now = {}; for(const k of KEYS) this.now[k] = 0;
    this.blink = 1 + Math.random()*3; this.gx = this.gy = 0; this.tx = this.ty = 0; this.look = 1 + Math.random()*2;
  }
  /* rig=体の動き(MonsterRig)。いま何をしているかを読んで、顔を合わせる */
  tick(rig, dt, downed){
    const a = rig.act, h = rig.hurt, name = downed ? 'downed' : h ? 'hurt' : a ? a.name : rig.run > .35 ? 'run' : 'rest';
    const f = FACES[name] || FACES.rest, late = !downed && !h && a && TALK.has(name) && a.t > a.dur*.62;
    const k = 1 - Math.exp(-dt*(SPEED[name] || 9)), n = this.now;
    for(const q of KEYS){ let v = f[q] || 0; if(late && q === 'open') v *= .15; n[q] += (v - n[q])*k; }
    // まばたき(ときどき続けて2回)と、よそ見
    this.blink -= dt; if(this.blink < -.16) this.blink = Math.random() < .18 ? .10 : 1.8 + Math.random()*3.4;
    const b = this.blink < 0 ? Math.sin(Math.PI*Math.min(1, -this.blink/.16)) : 0;
    this.look -= dt; if(this.look < 0){ const calm = name === 'rest'; this.look = calm ? .9 + Math.random()*2.6 : .5; this.tx = calm && Math.random() < .6 ? (Math.random() - .5)*.5 : 0; this.ty = calm && Math.random() < .5 ? (Math.random() - .5)*.16 : 0; }
    const g = 1 - Math.exp(-dt*22); this.gx += (this.tx - this.gx)*g; this.gy += (this.ty - this.gy)*g;
    this.U.uExpA.value.set(Math.max(n.shut, b*(1 - n.joy)), n.wide, n.joy, n.brow);
    this.U.uExpB.value.set(n.mad, n.sad, n.open, n.smile);
    this.U.uGaze.value.x = this.gx; this.U.uGaze.value.y = this.gy;
  }
}
