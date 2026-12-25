/* 段位の紋章の立体(tools/rank_bake.mjs が焼く。ゲームには読み込まない)。
   1段位 = EMBLEMS の1行。中心が原点、半径 1.0 までに収める(まわりに飾り枠 FRAMES が入る)。
   格の見せ方は「素材 → 翼の枚数 → 冠」の順に増やす。小さく出しても輪郭だけで段位が分かるように、段位ごとに外形を変える。
   区分の札 divPlate と飾り枠は**同じ画角の別の絵**に焼き、画面で重ねる(8段位×3区分×シーズンの枚数を持たない)。 */
import * as THREE from '../vendor/three.module.min.js';

let ENV = null;
export const setEnv = e=>{ ENV = e; };
const std = (color, o)=> new THREE.MeshPhysicalMaterial({ color, roughness:.5, metalness:0, envMap:ENV, envMapIntensity:1.15, side:THREE.DoubleSide, flatShading:true, ...o });
const metal = (color, rough = .28, o)=> std(color, { metalness:1, roughness:rough, ...o });
const gem = (color, o)=> std(color, { roughness:.04, metalness:.15, clearcoat:1, clearcoatRoughness:.03, envMapIntensity:1.0, emissive:color, emissiveIntensity:.16, ...o });
const G = (...o)=>{ const g = new THREE.Group(); o.flat(9).forEach(x=> x && g.add(x)); return g; };
const at = (o, x = 0, y = 0, z = 0, rz = 0, k = 1)=>{ o.position.set(x, y, z); o.rotation.z = rz; o.scale.multiplyScalar(k); return o; };
const tri = (pos, m)=>{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, m); };
const mirror = f=> G(f(1), f(-1));

/* 点を x について折り返して閉じた輪郭にする(上の中央 → 右まわり) */
const sym = pts=> [...pts, ...pts.slice().reverse().filter(p=> Math.abs(p[0]) > 1e-6).map(p=> [-p[0], p[1]])];
const grow = (o, k, cy = 0)=> o.map(([x, y])=> [x*k, (y - cy)*k + cy]);
/* 厚みのある板(面取りつき) */
function slab(o, m, d = .1, b = .035, hole){
  const s = new THREE.Shape(o.map(p=> new THREE.Vector2(...p))); if(hole) s.holes.push(new THREE.Path(hole.map(p=> new THREE.Vector2(...p))));
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth:d, bevelEnabled:true, bevelThickness:b, bevelSize:b, bevelOffset:-b, bevelSegments:2, curveSegments:32 }), m);
}
/* 鎧のように面で折れた盾: 縁 → 内側の輪 → 稜線の頂点 */
function facet(o, m, h = .16, k = .62, top = [0, 0], z0 = 0){
  const a = [], n = o.length, q = o.map(([x, y])=> [top[0] + (x - top[0])*k, top[1] + (y - top[1])*k]);
  for(let i=0;i<n;i++){ const j = (i + 1)%n, A = [...o[i], z0], B = [...o[j], z0], C = [...q[i], z0 + h*.72], D = [...q[j], z0 + h*.72], T = [...top, z0 + h]; a.push(...A, ...C, ...B, ...B, ...C, ...D, ...C, ...T, ...D); }
  return tri(a, m);
}
/* 羽(刃)1枚: 付け根が原点、+y へ伸びる。まん中に稜線 */
function blade(l, w, m, bend = 0, t = .07){
  const L = [[0, 0], [w*.62, l*.16], [w*.5 + bend*.35, l*.62], [bend, l]], R = [[0, 0], [-w*.38, l*.2], [-w*.26 + bend*.45, l*.62], [bend, l]], M = [[0, 0, t*.4], [0, l*.18, t], [bend*.38, l*.62, t*.8], [bend, l, 0]], a = [];
  for(const S of [L, R]) for(let i=0;i<3;i++){ const A = [...S[i], 0], B = [...S[i+1], 0], C = M[i], D = M[i+1]; a.push(...A, ...B, ...C, ...B, ...D, ...C); }
  for(let i=0;i<3;i++) a.push(...L[i], -.02, ...R[i], -.02, ...L[i+1], -.02, ...R[i], -.02, ...R[i+1], -.02, ...L[i+1], -.02);
  return tri(a, m);
}
/* 翼: 付け根(x,y)から扇に開く。spec=[[角度, 長さ, 幅],…] 前の羽ほど手前 */
const wings = (x, y, z, spec, m, bend = .06)=> mirror(s=>{ const g = G(spec.map(([a, l, w, mm], i)=> at(blade(l, w, mm || m, -bend), x, y - i*.05, z + i*.022, -a*Math.PI/180))); g.scale.x = s; return g; });
/* 曲がった角・牙: 点と太さ */
function horn(pts, m, rad = 8){
  const c = new THREE.CatmullRomCurve3(pts.map(p=> new THREE.Vector3(p[0], p[1], p[2]))), N = 18, F = c.computeFrenetFrames(N, false), P = [], a = [];
  for(let i=0;i<=N;i++){ const t = i/N, o = c.getPointAt(t), f = t*(pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), r = pts[k][3] + (pts[k+1][3] - pts[k][3])*(f - k); P.push(Array.from({ length:rad }, (_, j)=>{ const q = j/rad*Math.PI*2, A = F.normals[i], B = F.binormals[i], x = Math.cos(q)*r, y = Math.sin(q)*r; return [o.x + A.x*x + B.x*y, o.y + A.y*x + B.y*y, o.z + A.z*x + B.z*y]; })); }
  for(let i=0;i<N;i++) for(let j=0;j<rad;j++){ const k = (j + 1)%rad; a.push(...P[i][j], ...P[i][k], ...P[i+1][j], ...P[i][k], ...P[i+1][k], ...P[i+1][j]); }
  return tri(a, m);
}
/* カットした宝石(正面から見た面の並び) */
function cut(o, m, h = .2){ const n = o.length, table = grow(o, .5), a = []; for(let i=0;i<n;i++){ const j = (i + 1)%n, md = [(o[i][0] + o[j][0])/2*.8, (o[i][1] + o[j][1])/2*.8, h*.62], A = [...o[i], 0], B = [...o[j], 0], C = [...table[i], h], D = [...table[j], h]; a.push(...A, ...md, ...B, ...A, ...C, ...md, ...C, ...D, ...md, ...D, ...B, ...md, ...C, 0, 0, h*1.02, ...D); } return tri(a, m); }
const poly = (n, r, a0 = 90, sx = 1, sy = 1)=> Array.from({ length:n }, (_, i)=>{ const a = (a0 - i*360/n)*Math.PI/180; return [Math.cos(a)*r*sx, Math.sin(a)*r*sy]; });
const kite = (w, t, b)=> [[0, t], [w*.62, t*.42], [w, 0], [w*.62, -b*.45], [0, -b], [-w*.62, -b*.45], [-w, 0], [-w*.62, t*.42]];
const setGem = (o, m, rim, h, y = 0, z = 0)=> at(G(slab(grow(o, 1.22), rim, .06, .03), at(cut(o, m, h), 0, 0, .07)), 0, y, z);
const rivet = (x, y, z, r, m)=>{ const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); o.material.flatShading = false; o.position.set(x, y, z); o.scale.z = .7; return o; };
function canvasTex(w, h, f){ const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
let seed = 11; const rnd = ()=> (seed = (seed*16807)%2147483647)/2147483647;

const HEATER = sym([[0, .74], [.30, .66], [.60, .70], [.62, .10], [.44, -.38], [0, -.80]]);
const KNIGHT = sym([[0, .84], [.24, .60], [.58, .72], [.60, .12], [.46, -.36], [.18, -.70], [0, -.90]]);
const ROYAL  = sym([[0, .70], [.26, .58], [.54, .66], [.66, .24], [.52, -.30], [.24, -.62], [0, -.92]]);
const shield = (o, rim, face, inner)=> G(slab(o, rim, .12, .045), slab(grow(o, .86), inner, .16, .02), at(facet(grow(o, .78), face, .15, .5, [0, .02]), 0, 0, .185));

export const EMBLEMS = {
  /* 見習い: 木の丸盾。鉄の輪と鋲だけ */
  novice(){
    const wood = canvasTex(256, 256, (g, w, h)=>{ for(let i=0;i<5;i++){ g.fillStyle = ['#9a6a3c', '#a87646', '#8c5f36', '#b0804e', '#946438'][i]; g.fillRect(i*w/5, 0, w/5, h); g.fillStyle = 'rgba(40,20,8,.75)'; g.fillRect(i*w/5 - 2, 0, 4, h); } g.globalAlpha = .28; for(let i=0;i<260;i++){ g.fillStyle = rnd() > .5 ? '#5a3718' : '#d0a06a'; g.fillRect(rnd()*w, rnd()*h, 1.5, 20 + rnd()*60); } });
    wood.repeat.set(.72, .72); wood.offset.set(.5, .5);
    const iron = metal(0x8f9aa8, .42), c = poly(40, .74);
    return G(slab(c, std(0xffffff, { map:wood, roughness:.72 }), .12, .03), slab(poly(40, .80), iron, .17, .035, poly(40, .66)), at(slab(sym([[0, .74], [.075, .74], [.075, -.74], [0, -.74]]), iron, .05, .02), 0, 0, .13),
      at(new THREE.Mesh(new THREE.SphereGeometry(.24, 32, 20), metal(0xa8b2bf, .34, { flatShading:false })), 0, 0, .10), slab(poly(32, .31), iron, .20, .03, poly(32, .20)),
      Array.from({ length:8 }, (_, i)=> rivet(Math.cos(i*Math.PI/4 + .39)*.73, Math.sin(i*Math.PI/4 + .39)*.73, .2, .045, metal(0xc4ccd6, .3))));
  },
  /* 石: 欠けた六角の石板に、爪あとを彫る */
  stone(){
    const o = [[0, .84], [.40, .66], [.74, .44], [.78, -.02], [.68, -.44], [.34, -.60], [.02, -.84], [-.42, -.64], [-.72, -.40], [-.70, .06], [-.78, .42], [-.36, .62]], r = std(0x8f897e, { roughness:.92, envMapIntensity:.6 }), d = std(0x6b665e, { roughness:.95, envMapIntensity:.5 }), l = std(0xb6afa2, { roughness:.88, envMapIntensity:.7 });
    const crack = [[-.30, .34, 0], [0, .40, 0], [.30, .34, 0]].map(([x, y])=>{ const b = blade(.86, .20, std(0x2b2826, { roughness:1 }), .06, .012); return at(b, x + .10, y, .305, Math.PI - .16); });
    const edge = [[-.30, .34], [0, .40], [.30, .34]].map(([x, y])=> at(blade(.90, .27, l, .06, .012), x + .115, y + .02, .292, Math.PI - .16));
    return G(slab(o, d, .14, .06), at(facet(grow(o, .96), r, .15, .74, [0, 0]), 0, 0, .13), edge, crack, [[.56, .40, .3], [-.58, -.24, 1.2], [.20, -.62, 2]].map(([x, y, a])=> at(new THREE.Mesh(new THREE.IcosahedronGeometry(.13, 0), l), x, y, .15, a)));
  },
  /* 銅: 銅の盾と、横に張り出す牙 */
  bronze(){
    const m = metal(0xc77a3e, .32), d = metal(0x7a4322, .45), l = metal(0xf0a868, .24);
    return G(mirror(s=>{ const g = G(horn([[.42, -.10, .02, .13], [.80, -.02, .06, .115], [.93, .34, .08, .07], [.84, .66, .06, .008]], l)); g.scale.x = s; return g; }), shield(HEATER, l, m, d),
      at(slab(sym([[0, .30], [.36, .05], [.36, -.12], [0, .10]]), l, .05, .025), 0, .10, .30), at(slab(sym([[0, .30], [.30, .08], [.30, -.08], [0, .12]]), l, .05, .025), 0, -.22, .28), [[-.47, .55], [.47, .55]].map(([x, y])=> rivet(x, y, .19, .05, l)));
  },
  /* 銀: 盾に短い翼3枚ずつ、青い宝石 */
  silver(){
    const m = metal(0xc6d0de, .22), d = metal(0x66738a, .36), l = metal(0xf4f8ff, .16);
    return G(wings(.34, .06, -.04, [[34, .80, .30], [62, .74, .27], [90, .60, .24]], m), shield(HEATER, l, m, d), setGem(kite(.21, .30, .30), gem(0x1258f0), l, .15, .0, .30), at(slab(sym([[0, .16], [.10, .05], [0, -.05]]), l, .06, .02), 0, .60, .17));
  },
  /* 金: 翼4枚ずつ、三つ山の冠、赤い宝石 */
  gold(){
    const m = metal(0xffa81c, .2), d = metal(0x7a3c08, .4), l = metal(0xffd766, .14);
    return G(wings(.30, .02, -.06, [[22, .96, .30], [46, .92, .28], [70, .80, .26], [95, .62, .22]], m), at(crownOf(.40, .34, m, gem(0xff2a3c), 3), 0, .66, .04), shield(KNIGHT, l, m, d), setGem(poly(8, .25, 112.5), gem(0xe0061e), l, .18, -.02, .30), mirror(s=>{ const g = G(at(blade(.44, .15, l, .05), .15, -.34, .27, -2.5)); g.scale.x = s; return g; }));
  },
  /* 白金: 二重の翼、青緑の六角の宝石、上へ伸びる刃 */
  plat(){
    const m = metal(0xdff3f1, .13), d = metal(0x1f6f72, .3), l = metal(0xffffff, .08), t = metal(0x4fd6c8, .2);
    return G(wings(.26, .0, -.12, [[12, 1.02, .26, t], [34, 1.04, .26, t], [57, .98, .25, t], [80, .84, .23, t], [104, .64, .2, t]], t), wings(.30, -.02, .0, [[24, .82, .27], [48, .80, .26], [72, .68, .24], [98, .52, .2]], m), at(blade(.52, .30, l, 0), .02, .50, .1), shield(ROYAL, l, m, d), setGem(poly(6, .30, 90, .9, 1.12), gem(0x00b8a4), l, .22, 0, .30),
      mirror(s=>{ const g = G(at(blade(.50, .16, l, .06), .20, -.26, .28, -2.55)); g.scale.x = s; return g; }));
  },
  /* ダイヤ: 盾をやめ、大きな結晶そのもの。氷の刃が放射状に出る */
  dia(){
    const ice = std(0x8fd0ff, { roughness:.08, metalness:.45, clearcoat:1, envMapIntensity:1.2, emissive:0x1f6fd0, emissiveIntensity:.18 }), deep = std(0x2a6ff0, { roughness:.1, metalness:.5, clearcoat:1, envMapIntensity:1.2, emissive:0x1038c0, emissiveIntensity:.3 }), l = metal(0xf2f7ff, .1);
    const core = sym([[0, .74], [.36, .52], [.56, .20], [.34, -.38], [0, -.88]]);
    return G(wings(.20, -.04, -.14, [[8, 1.04, .22, deep], [30, 1.06, .24, deep], [53, 1.04, .24, deep], [77, .94, .22, deep], [102, .76, .2, deep], [127, .56, .17, deep]], deep, .0), wings(.26, -.02, -.02, [[20, .84, .22], [43, .84, .22], [67, .78, .21], [92, .62, .19]], ice, .0),
      slab(grow(core, 1.10), l, .14, .045), at(cut(core, gem(0x2f8dff, { emissive:0x1a5cff, emissiveIntensity:.22 }), .34), 0, 0, .15), mirror(s=>{ const g = G(at(cut(kite(.09, .16, .16), gem(0xe8f6ff), .1), .50, -.42, .16, -.5)); g.scale.x = s; return g; }));
  },
  /* 覇王: 黒と紅の翼、大きな角、冠、燃える眼の宝石 */
  king(){
    const m = metal(0xffb43a, .16), l = metal(0xffe6a0, .1), d = metal(0x2a1016, .3), blk = metal(0x4a1822, .3), red = metal(0xf0262c, .24);
    const eye = G(slab(poly(28, .37, 90, 1, .9), l, .08, .035), at(cut(poly(12, .30, 90, 1, .9), gem(0xff5a0a, { emissive:0xff3a00, emissiveIntensity:.42 }), .2), 0, 0, .08), at(cut(kite(.055, .25, .25), std(0x160306, { roughness:.1, clearcoat:1 }), .05), 0, 0, .27));
    return G(wings(.24, -.10, -.16, [[16, 1.0, .28, blk], [38, 1.08, .29, blk], [61, 1.08, .28, blk], [84, .98, .26, blk], [108, .80, .23, blk], [133, .60, .2, blk]], blk), wings(.28, -.08, -.03, [[30, .80, .25, red], [54, .82, .25, red], [79, .72, .23, red], [105, .54, .2, red]], red),
      mirror(s=>{ const g = G(horn([[.30, .44, .10, .13], [.62, .60, .16, .115], [.74, .86, .14, .075], [.56, 1.06, .10, .008]], l)); g.scale.x = s; return g; }),
      at(crownOf(.36, .42, m, gem(0xff2a3c), 5), 0, .56, .10), shield(ROYAL, l, blk, m), at(eye, 0, .0, .29), mirror(s=>{ const g = G(at(blade(.56, .19, l, .07), .22, -.24, .28, -2.6), at(blade(.36, .14, m, .05), .36, -.10, .26, -2.3)); g.scale.x = s; return g; }));
  },
};
/* 冠: 正面から見た山を丸く並べる */
function crownOf(w, h, m, g, n){
  const o = G(slab([[-w, -.02], [w, -.02], [w*1.02, .10], [-w*1.02, .10]], m, .14, .03));
  for(let i=0;i<n;i++){ const t = n === 1 ? 0 : i/(n - 1)*2 - 1, k = 1 - Math.abs(t)*.30; o.add(at(blade(h*k, w*.62, m, 0, .09), t*w*.86, .06, .07 - Math.abs(t)*.05, -t*.34), at(new THREE.Mesh(new THREE.IcosahedronGeometry(.045, 1), g), t*w*.86 + t*.34*h*k, .06 + h*k*.97, .1)); }
  return o;
}

/* 区分の札(III・II・I)。下の中央に重ねる */
export function divPlate(n){
  const rim = metal(0xf2d48a, .16), base = std(0x101828, { roughness:.35, metalness:.3 }), bar = metal(0xffffff, .12, { emissive:0xffffff, emissiveIntensity:.25 }), w = .44, o = sym([[0, .17], [w - .10, .17], [w + .06, 0], [w - .10, -.17], [0, -.17]]);
  const g = G(slab(o, rim, .08, .035), slab(grow(o, .82), base, .15, .012)); for(let i=0;i<n;i++) g.add(at(slab([[-.045, -.115], [.045, -.115], [.045, .115], [-.045, .115]], bar, .05, .012), (i - (n - 1)/2)*.165, 0, .16));
  return at(g, 0, -.90, .42);
}
/* シーズンだけの飾り枠(金以上)。紋章の後ろに敷く輪 */
export const FRAMES = {
  /* シーズン3「金継ぎ」: 割れた白磁の輪を、金で継いである */
  s3(){
    seed = 5; const white = std(0xf4f1ea, { roughness:.16, clearcoat:1, envMapIntensity:1.0, flatShading:false }), gold = metal(0xffb52e, .16), blue = std(0x2b4c9a, { roughness:.2, clearcoat:1, flatShading:false }), g = G(), n = 9, R = 1.155, r = .955;
    const arc = (a, b, R, r, k = 14)=> [...Array.from({ length:k + 1 }, (_, i)=> [R, a + (b - a)*i/k]), ...Array.from({ length:k + 1 }, (_, i)=> [r, b + (a - b)*i/k])].map(([q, t])=> [Math.cos(t)*q, Math.sin(t)*q]);
    let a = .35; for(let i=0;i<n;i++){ const s = Math.PI*2/n*(.78 + rnd()*.44), b = i === n - 1 ? .35 + Math.PI*2 : a + s; g.add(at(slab(arc(a, b - .012, R, r), white, .10, .035), 0, 0, -.32 + rnd()*.012), at(slab(arc(a + .05, b - .062, R - .085, r + .085, 10), blue, .02, .006), 0, 0, -.19));
      const c = Math.cos(b), t = Math.sin(b), z = -.17, p = Array.from({ length:5 }, (_, j)=>{ const q = r - .02 + (R - r + .04)*j/4, w = (rnd() - .5)*.05*(j > 0 && j < 4); return [c*q - t*w, t*q + c*w, z, .017 + rnd()*.014]; }), h = horn(p, gold, 8), v = p[2]; h.scale.z = .5; h.position.z = -.085; g.add(h); const side = i%2 ? 1 : -1, br = horn([[v[0], v[1], z, .016], [v[0] - t*side*.09 + c*.02, v[1] + c*side*.09 + t*.02, z, .013], [v[0] - t*side*.15 + c*.10, v[1] + c*side*.15 + t*.10, z, .006]], gold, 8); br.scale.z = .5; br.position.z = -.085; g.add(br); a = b; }
    g.add(at(slab(arc(0, Math.PI*2, R + .022, R - .012, 80), gold, .06, .012), 0, 0, -.31)); return g;
  },
  /* シーズン4「玻璃」: 聖堂の色硝子を、暗い鉛と金の桟で組んだ輪。四方に菱形の光窓 */
  s4(){
    seed = 11; const lead = metal(0x39415a, .34), gold = metal(0xffc65a, .18), g = G(), R = 1.17, r = 1.02, n = 28, cols = [0x0a3fd0, 0x007f96, 0x4a18c8, 0xc4125c, 0xd87a00, 0x0a8fc8];
    const arc = (a, b, R, r, k = 6)=> [...Array.from({ length:k + 1 }, (_, i)=> [R, a + (b - a)*i/k]), ...Array.from({ length:k + 1 }, (_, i)=> [r, b + (a - b)*i/k])].map(([q, t])=> [Math.cos(t)*q, Math.sin(t)*q]);
    for(let i=0;i<n;i++){ const a = Math.PI*2*i/n, b = Math.PI*2*(i + 1)/n;
      g.add(at(slab(arc(a + .008, b - .008, R, r), gem(cols[(i*5 + (i/7|0))%cols.length], { emissiveIntensity:.5, envMapIntensity:.35, clearcoat:.5 }), .06, .02), 0, 0, -.30)); }
    const ring = (o, q, m, d, z)=> { const c = k=> Array.from({ length:97 }, (_, i)=> [Math.cos(i/96*Math.PI*2)*k, Math.sin(i/96*Math.PI*2)*k]); return at(slab(c(o), m, d, .012, c(q)), 0, 0, z); };
    g.add(ring(R + .035, R - .008, gold, .13, -.33), ring(r + .008, r - .03, gold, .13, -.33), ring(R, r, lead, .04, -.36));
    for(let i=0;i<4;i++){ const t = Math.PI/4 + i*Math.PI/2, x = Math.cos(t)*1.095, y = Math.sin(t)*1.095, dia = k=> [[0, .19*k], [.10*k, 0], [0, -.19*k], [-.10*k, 0]];
      g.add(at(slab(dia(1), gold, .10, .02), x, y, -.24, t - Math.PI/2), at(facet(dia(.72).reverse(), gem(i%2 ? 0xe0206c : 0x10a4e0, { emissiveIntensity:.5, envMapIntensity:.6 }), .09, .5), x, y, -.115, t - Math.PI/2)); }
    return g;
  },
};
