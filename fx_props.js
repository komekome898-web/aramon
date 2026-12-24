/* =====================================================================
   技で飛ばす・出す「物」の形(こぶし・手のひら・ハート・いちご・貝がら・7・新幹線・門)

   three の基本の形を寄せ集めて1つの形にまとめる。画像もモデルファイルも読まない。
   向きの決まり: +X=進む向き、+Y=横、+Z=上。大きさは「半径1」が目安(使う側が拡大する)。
   頂点の色 aC は (r, g, b, 技の色に染まる割合0〜1)。染まる部分の rgb は明るさとして使う。
   陰影と描画は fx_solid.js、どの技に使うかは fx_vol.js の BUILD。
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

const V3 = THREE.Vector3, M4 = THREE.Matrix4;
const at = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0)=> new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
const FACE_X = new M4().makeBasis(new V3(0, 1, 0), new V3(0, 0, 1), new V3(1, 0, 0));      // 絵(横,縦,厚み)を +X 向きに立てる
const UP_Z = new M4().makeBasis(new V3(1, 0, 0), new V3(0, 0, 1), new V3(0, -1, 0));       // three の Y 上の形を Z 上へ

/* [形, 置き方, 色, 染まる割合, 頂点ごとの明るさ(省略可)] の一覧を1つの形にまとめる */
function build(list){
  const P = [], N = [], C = [], c = new THREE.Color();
  for(const [g0, m, col, tint = 0, shade] of list){
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); if(m) g.applyMatrix4(m);
    c.set(col).convertLinearToSRGB(); const p = g.attributes.position, n = g.attributes.normal;
    for(let i = 0; i < p.count; i++){ P.push(p.getX(i), p.getZ(i), p.getY(i)); N.push(n.getX(i), n.getZ(i), n.getY(i)); const k = shade ? shade[i % shade.length] : 1; C.push(c.r*k, c.g*k, c.b*k, tint); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); return g;
}
const ball = (w = 14, h = 10)=> new THREE.SphereGeometry(1, w, h), box = (x, y, z)=> new THREE.BoxGeometry(x, y, z), tube = (r0, r1, h, n = 14)=> new THREE.CylinderGeometry(r1, r0, h, n);
const extrude = (shape, depth, bevel, seg = 10)=>{ const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled:bevel > 0, bevelSize:bevel, bevelThickness:bevel, bevelSegments:4, curveSegments:seg }); g.translate(0, 0, -depth/2); return g; };

/* 同じ場所の頂点の面の向きを平均して、なめらかに見せる */
function smooth(g0){
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = (i)=> [p.getX(i), p.getY(i), p.getZ(i)].map(v=> Math.round(v*500)).join();
  for(let i = 0; i < p.count; i++){ const k = key(i), s = sum.get(k) || sum.set(k, new V3()).get(k); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); }
  for(let i = 0; i < p.count; i++){ const s = sum.get(key(i)); n.setXYZ(i, s.x, s.y, s.z); } n.needsUpdate = true; return g;
}
/* 輪郭を中心へ縮めながら厚みを付けた、ぷっくりした形 */
function puff(shape, depth, rings = 7){
  const o = shape.getPoints(12).slice(0, -1), N = o.length, P = [], ix = [];
  for(const s of [1, -1]){ const b = P.length/3; for(let j = 0; j <= rings; j++){ const k = Math.cos(j/rings*Math.PI/2), h = Math.sin(j/rings*Math.PI/2)*depth*s; for(const q of o) P.push(q.x*k, q.y*k + .06*(1 - k), h); } for(let j = 0; j < rings; j++) for(let i = 0; i < N; i++){ const a = b + j*N + i, c = b + j*N + (i + 1) % N; s > 0 ? ix.push(a, a + N, c, c, a + N, c + N) : ix.push(a, c, a + N, c, c + N, a + N); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals();
  const n = g.attributes.normal, p = g.attributes.position; if(n.getX(N*3)*p.getX(N*3) + n.getZ(N*3)*p.getZ(N*3) < 0) for(let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return smooth(g);
}

function heartShape(){
  const s = new THREE.Shape(); s.moveTo(0, -.92); s.bezierCurveTo(-.30, -.55, -.98, -.15, -.92, .38); s.bezierCurveTo(-.86, .86, -.24, .92, 0, .46); s.bezierCurveTo(.24, .92, .86, .86, .92, .38); s.bezierCurveTo(.98, -.15, .30, -.55, 0, -.92); return s;
}
const SHAPES = {
  // こぶし: 甲と、握り込んだ4本の指、親指、手首の輪
  fist(){
    const L = [[ball(), at(-.12, 0, .05, .72, .82, .66), '#ffffff', 1], [UPX(tube(.50, .60, .8)), at(-.95, 0, 0), '#e6e6e6', 1], [UPX(tube(.70, .70, .26)), at(-1.05, 0, 0), '#8c8c8c', 1]];
    for(let i = 0; i < 4; i++){ const y = -.60 + i*.40, q = 1 - Math.abs(i - 1.4)*.05; L.push([ball(12, 8), at(.42, y, .34*q, .36, .215, .30), '#ffffff', 1], [ball(12, 8), at(.62*q, y, -.02, .27, .205, .34), '#f2f2f2', 1], [ball(10, 8), at(.38, y, -.36, .30, .20, .20), '#d8d8d8', 1]); }
    L.push([ball(12, 8), at(.20, -.70, -.42, .34, .22, .22, 0, 0, .5), '#f4f4f4', 1], [ball(12, 8), at(.52, -.34, -.52, .26, .34, .19), '#ffffff', 1]); return L;
  },
  // 手のひら: 前へ突き出した開いた手
  palm(){
    const L = [[ball(), at(0, 0, -.12, .28, .74, .70), '#ffffff', 1], [ball(10, 8), at(.18, .30, -.36, .20, .30, .34), '#ffffff', 1], [ball(10, 8), at(.18, -.34, -.36, .22, .30, .36), '#ffffff', 1], [tube(.34, .42, .8), new M4().multiplyMatrices(at(-.18, 0, -.95, 1, 1, 1, 0, .35, 0), UP_Z), '#dcdcdc', 1]];
    for(let i = 0; i < 4; i++){ const y = -.54 + i*.36, h = [.60, .76, .74, .56][i], a = (i - 1.5)*-.13; for(let k = 0; k < 3; k++) L.push([ball(10, 7), at(.04 + k*k*.03, y + Math.sin(-a)*(.30 + k*h*.36), .46 + k*h*.38, .175 - k*.015, .175 - k*.012, h*.42), k === 2 ? '#ffffff' : '#f4f4f4', 1]); }
    for(let k = 0; k < 3; k++) L.push([ball(10, 7), at(.08 + k*.05, -.66 - k*.20, -.22 + k*.16, .19 - k*.02, .23, .20 - k*.02), '#f4f4f4', 1]); return L;
  },
  heart(){ return [[puff(heartShape(), .42), FACE_X, '#ffffff', 1]]; },
  // いちご: 先を下に向けた実・種・へた
  berry(){
    const pr = [[0, -1.18], [.16, -1.08], [.42, -.74], [.70, -.28], [.86, .14], [.84, .44], [.62, .68], [.30, .74], [0, .68]].map(p=> new THREE.Vector2(p[0], p[1])), L = [[new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(22), 20), UP_Z, '#e2203a']];
    for(let j = 0; j < 5; j++) for(let i = 0; i < 8; i++){ const z = .44 - j*.30, r = [.84, .86, .74, .56, .36][j]*.99, a = (i + (j % 2)*.5)/8*6.283; L.push([ball(6, 4), at(Math.cos(a)*r, Math.sin(a)*r, z, .045, .045, .07), '#ffd873']); }
    for(let i = 0; i < 7; i++){ const a = i/7*6.283; L.push([new THREE.ConeGeometry(.17, .62, 5), new M4().multiplyMatrices(at(Math.cos(a)*.30, Math.sin(a)*.30, .74, 1, 1, .5, 0, 0, a), at(0, 0, 0, 1, 1, 1, 0, 0, -1.75)), i % 2 ? '#3f9a35' : '#58b544']); }
    L.push([tube(.06, .05, .42, 8), new M4().multiplyMatrices(at(0, 0, .95), UP_Z), '#4a8a36']); return L;
  },
  // 貝がら: 縞の入った丸い殻に、巻いた筋
  shell(){
    const L = []; for(let i = 0; i < 20; i++) L.push([new THREE.SphereGeometry(i % 2 ? .97 : 1, 3, 18, i/20*6.283, 6.283/20), null, i % 2 ? '#d08c1c' : '#ffd23a']);
    for(let i = 0; i < 7; i++) L.push([new THREE.TorusGeometry(1.0, .045, 6, 20, Math.PI), new M4().makeRotationY(i/7*Math.PI*2).multiply(new M4().makeRotationZ(-Math.PI/2)), '#fff0a8']);
    return L;
  },
  seven(){ const s = new THREE.Shape(); [[-.62, .95], [.66, .95], [.66, .58], [.06, -.95], [-.40, -.95], [.14, .50], [-.62, .50]].forEach((p, i)=> i ? s.lineTo(...p) : s.moveTo(...p)); return [[extrude(s, .16, .07, 2), FACE_X, '#ffffff', 1]]; },
  // 中の抜けたハートの輪(ハートの門)
  heartring(){ const s = heartShape(), h = new THREE.Path(heartShape().getPoints(14).map(p=> new THREE.Vector2(p.x*.80, p.y*.80 + .012)).reverse()); s.holes.push(h); return [[smooth(extrude(s, .10, .07, 14)), FACE_X, '#ffffff', 1]]; },
  // 大剣: つばが原点で、刃は上へ長さ1
  sword(){
    const s = new THREE.Shape(), G = '#ffc21a'; [[-.075, .02], [.075, .02], [.062, .86], [0, 1.0], [-.062, .86]].forEach((p, i)=> i ? s.lineTo(...p) : s.moveTo(...p));
    return [[extrude(s, .012, .016, 2), FACE_X, '#e9eef8'], [box(.05, .024, .66), at(0, 0, .40), '#aab6c8'], [box(.075, .36, .045), null, G], [ball(10, 8), at(0, .19, 0, .042), G], [ball(10, 8), at(0, -.19, 0, .042), G], [ball(12, 10), at(0, 0, 0, .062), '#d81e2c'], [tube(.024, .024, .24, 10), at(0, 0, -.13).multiply(UP_Z), '#a01818'], [ball(10, 8), at(0, 0, -.27, .042), G]];
  },
  orb(){ return [[ball(28, 20), null, '#ffffff', 1]]; },
  // 節のある触手: X=根元0〜先1、太さ1。曲げは描くときに付ける(fx_solid.js の bend)
  limb(){ const N = 90, ring = (t)=> (t*18) % 1, pr = Array.from({ length:N + 1 }, (_, i)=>{ const t = i/N, k = ring(t); return new THREE.Vector2(Math.max(.001, Math.pow(1 - t, .8)*(.90 + .16*Math.sin(k*Math.PI))), t); });
    const g = UPX(new THREE.LatheGeometry(pr, 12)).toNonIndexed(), p = g.attributes.position, sh = []; for(let i = 0; i < p.count; i++) sh.push(.28 + .85*Math.pow(Math.sin(ring(Math.min(.999, p.getX(i) + 1e-4))*Math.PI), .6)); return [[g, null, '#ffffff', 1, sh]]; },
  /* 先に丸い玉の付いた、なめらかな触手(クラゲ)。limb と同じく X の0〜1に伸びる */
  feeler(){ const N = 60, pr = Array.from({ length:N + 1 }, (_, i)=>{ const t = i/N, b = Math.max(0, 1 - Math.pow((t - .965)/.035, 2)); return new THREE.Vector2(Math.max(.001, i === N ? 0 : .92*Math.pow(1 - t, .7) + .10 + .75*Math.sqrt(b)), t); });
    const g = new THREE.LatheGeometry(pr, 12); g.rotateZ(-Math.PI/2); return [[g, null, '#ffffff', 1]]; },
  // 新幹線: 半幅1、先頭が x=0、後ろへ 13.75
  train(){
    const L = [], RED = '#e8232a', sec = (w, h0, h1)=>{ const s = new THREE.Shape(), r = .34*w; s.moveTo(-w + r*.4, h0); s.lineTo(w - r*.4, h0); s.quadraticCurveTo(w, h0, w, h0 + r*.4); s.lineTo(w*.94, h1 - r); s.quadraticCurveTo(w*.90, h1, w*.90 - r, h1); s.lineTo(-w*.90 + r, h1); s.quadraticCurveTo(-w*.90, h1, -w*.94, h1 - r); s.lineTo(-w, h0 + r*.4); s.quadraticCurveTo(-w, h0, -w + r*.4, h0); return s; };
    for(let i = 0; i < 3; i++) L.push([extrude(sec(1, .14, 1.5), 3.75, 0, 5), at(-3.0 - 1.9 - i*3.9, 0, 0).multiply(FACE_X), RED], [box(.16, 1.7, 1.15), at(-3.0 + .02 - i*3.9, 0, .8), '#20242c']);
    // 先頭車: 半球を引き伸ばして角ばらせ、前へ行くほど低く細く絞る
    { const g = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI*2, 0, Math.PI/2); g.applyMatrix4(new M4().makeRotationZ(-Math.PI/2)); const q = g.attributes.position; for(let i = 0; i < q.count; i++){ const x = q.getX(i), y = q.getY(i), z = q.getZ(i), sq = (v)=> Math.sign(v)*Math.pow(Math.abs(v), .72); q.setXYZ(i, -3 + 3*x, sq(z)*1.0, .82 + sq(y)*(y > 0 ? .68 : .66)); } g.computeVertexNormals(); L.push([g, null, RED]); }
    for(const s of [-1, 1]){
      L.push([box(12.6, .03, .16), at(-7.6, s*.985, .62), '#ffffff'], [box(1.5, .03, .30), at(-2.0, s*.80, 1.08, 1, 1, 1, 0, .12, s*-.16), '#14181f'], [ball(8, 6), at(-.42, s*.42, .66, .14, .13, .08), '#fffbe0']);
      for(let i = 0; i < 12; i++) if(i % 4 !== 3) L.push([box(.52, .03, .28), at(-3.6 - i*.96, s*.965, 1.08), '#14181f']);
      for(let i = 0; i < 6; i++) L.push([new THREE.CylinderGeometry(.17, .17, .12, 10), at(-1.9 - i*2.1, s*.72, .15), '#30343c']);
    }
    L.push([box(.8, 1.0, .05), at(-1.55, 0, 1.38, 1, 1, 1, 0, .42, 0), '#14181f']); return L;
  },
  // 門: 通り抜ける幅の半分が1。朱の柱・貫・梁と、反った瓦屋根
  gate(){
    const L = [], RED = '#a8281c', DARK = '#1d2027', GOLD = '#d8a43a', post = (x, y, r, h, c, z = 0)=> L.push([tube(r*1.06, r, h, 12), at(x, y, z + h/2).multiply(UP_Z), c]);
    for(const s of [-1, 1]) for(const x of [-.26, .26]){ post(x, s*1.12, .10, .80, RED); post(x, s*1.12, .17, .11, '#8a857c'); post(x, s*1.12, .115, .05, GOLD, .70); }
    for(const s of [-1, 1]) L.push([box(.42, .05, .40), at(0, s*1.12, .42), '#e8dcc4'], [box(.60, .07, .06), at(0, s*1.12, .22), RED], [box(.60, .07, .06), at(0, s*1.12, .62), RED]);
    for(const x of [-.26, .26]) L.push([box(.09, 2.70, .09), at(x, 0, .64), RED], [box(.13, 2.95, .10), at(x, 0, .80), RED]);
    for(let i = 0; i < 9; i++) L.push([box(.60, .05, .07), at(0, -1.2 + i*.30, .885), '#6e1a12']);
    L.push([box(.05, .56, .20), at(-.33, 0, .76), DARK], [box(.055, .48, .13), at(-.335, 0, .76), GOLD]);
    const roof = (y0, y1, x0, z0, z1, up)=>{                                                                          // 反った屋根の面。端ほど持ち上がる
      const g = new THREE.PlaneGeometry(1, 1, 24, 10), q = g.attributes.position; for(let i = 0; i < q.count; i++){ const u = q.getX(i)*2, v = q.getY(i)*2, k = 1 - Math.abs(v); q.setXYZ(i, v*x0, u*(y0 + (y1 - y0)*k), z0 + (z1 - z0)*Math.pow(k, 1.45) + up*Math.pow(Math.abs(u), 3.2)*(1 - .4*k)); } g.computeVertexNormals(); return g; };
    L.push([roof(1.72, 1.36, .66, .93, 1.34, .16), null, DARK], [roof(1.70, 1.34, .63, .885, 1.30, .16), null, '#6e1a12']);
    for(let i = 0; i < 17; i++){ const u = (i/16 - .5)*2, z = .16*Math.pow(Math.abs(u), 3.2); for(const s of [-1, 1]) for(let k = 0; k < 4; k++){ const a = k/4, b = (k + 1)/4, f = (t)=> [s*.66*(1 - t), u*(1.72 + (1.36 - 1.72)*t), .945 + .41*Math.pow(t, 1.45) + z*(1 - .4*t)], p = new V3(...f(a)), q = new V3(...f(b)), d = q.clone().sub(p); L.push([tube(.026, .026, d.length()*1.03, 6), new M4().compose(p.clone().add(q).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()), new V3(1, 1, 1)), '#343a46']); } }
    L.push([box(.13, 2.66, .10), at(0, 0, 1.38), '#343a46']); for(const s of [-1, 1]) L.push([new THREE.ConeGeometry(.10, .34, 8), at(0, s*1.36, 1.50, 1, 1, 1, Math.PI/2 - s*.35, 0, 0), GOLD], [ball(12, 10), at(-.26, s*.62, .47, .095, .095, .12), '#ff7a3c'], [tube(.05, .05, .02, 10), at(-.26, s*.62, .585).multiply(UP_Z), DARK]);
    return L;
  },
};
function UPX(g){ return g.applyMatrix4(new M4().makeRotationZ(-Math.PI/2)); }                                           // Y 向きの筒を X 向きへ

const cache = new Map();
export function propGeometry(name){ let g = cache.get(name); if(!g) cache.set(name, g = build(SHAPES[name]())); return g; }
