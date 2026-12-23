/* 育てる画面と試合中のトレーニングカードで使う絵の形(ゲームには読み込まない)。
   焼くのは tools/explore_bake.mjs --only training。出力は images/training/(<TRAINING_MENU のキー>.webp と bg.webp)。
   トレーニングを1つ足すときは、data.js の TRAINING_MENU と、下の TRAINING へ1つずつ足して焼き直す。 */
import * as THREE from '../vendor/three.module.min.js';
import { MODELS as LOOT } from '../loot3d.js';

let ENV = null, seed = 5;
const rnd = ()=> (seed = (seed*16807)%2147483647)/2147483647, jit = (a)=> (rnd() - .5)*2*a, PI = Math.PI;
const std = (color, o)=> new THREE.MeshStandardMaterial({ color, roughness:.6, metalness:0, envMap:ENV, envMapIntensity:.8, side:THREE.DoubleSide, ...o });
const M = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0)=>{ const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const G = (...o)=>{ const g = new THREE.Group(); if(o.length) g.add(...o); return g; };
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0)=>{ o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const box = (w, h, d)=> new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 28)=> new THREE.CylinderGeometry(a, b, h, n);
const tor = (r, t, arc = PI*2)=> new THREE.TorusGeometry(r, t, 12, 48, arc);
const lathe = (p, n = 40)=> new THREE.LatheGeometry(p.map(q=> new THREE.Vector2(q[0], q[1])), n);
/* 角を丸めた箱 */
function slab(w, h, d, r = .06){
  const s = new THREE.Shape(), x = w/2 - r, y = h/2 - r;
  s.absarc(x, y, r, 0, PI/2); s.absarc(-x, y, r, PI/2, PI); s.absarc(-x, -y, r, PI, PI*1.5); s.absarc(x, -y, r, PI*1.5, PI*2);
  const g = new THREE.ExtrudeGeometry(s, { depth:d - r, bevelEnabled:true, bevelSize:r*.5, bevelThickness:r*.5, bevelSegments:3, curveSegments:6 });
  g.translate(0, 0, -(d - r)/2); return g;
}
/* でこぼこの岩。同じ場所の点は同じだけ動かして、面の割れを防ぐ */
function rock(r, k, det = 2){
  const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position, seen = {};
  for(let i=0;i<p.count;i++){
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v=> v.toFixed(3)).join(), f = seen[key] || (seen[key] = 1 + jit(k));
    p.setXYZ(i, p.getX(i)*f, p.getY(i)*f, p.getZ(i)*f);
  }
  g.computeVertexNormals(); return g;
}
/* 面の境目が見えない岩(近くで大きく見せる物) */
function smoothRock(r, k){
  const g = rock(r, 0, 5), p = g.attributes.position, n = new THREE.Vector3(), f = (v)=> 1 + k*(Math.sin(v.x*2.3 + 1)*Math.cos(v.y*2.9) + .55*Math.sin(v.z*5.1 + v.x*3.3) + .30*Math.sin(v.y*11 + v.z*8) + .22*Math.sin(v.x*17 - v.y*9));
  for(let i=0;i<p.count;i++){ n.fromBufferAttribute(p, i).divideScalar(r); const q = f(n); p.setXYZ(i, n.x*q*r, n.y*q*r, n.z*q*r); }
  g.computeVertexNormals(); return g;
}
function tex(w, h, draw){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const steel = ()=> std(0x8f99a8, { metalness:.9, roughness:.3 }), iron = ()=> std(0x343a44, { metalness:.8, roughness:.38 });
const rope = ()=> std(0xc9a56a, { roughness:.95 }), wood = (c = 0x8a5a32)=> std(c, { roughness:.8 });
/* 木口に年輪のある丸太(横向き) */
function log(r, l){
  const ring = tex(256, 256, (c, w)=>{ c.fillStyle = '#d9ad72'; c.fillRect(0, 0, w, w); for(let i=0;i<13;i++){ c.strokeStyle = i%2 ? '#b07c43' : '#96642f'; c.lineWidth = 3; c.beginPath(); c.ellipse(w/2 + i*.6, w/2, 9*i + 4, 8.6*i + 4, 0, 0, 7); c.stroke(); } });
  const bark = tex(256, 256, (c, w)=>{ c.fillStyle = '#6b4527'; c.fillRect(0, 0, w, w); for(let i=0;i<240;i++){ c.fillStyle = ['#4c2f19', '#83582f', '#593820'][i%3]; c.fillRect(rnd()*w, rnd()*w, 2 + rnd()*5, 20 + rnd()*70); } });
  const o = new THREE.Mesh(cyl(r, r, l, 34), [std(0xffffff, { map:bark, roughness:.95 }), std(0xffffff, { map:ring, roughness:.85 }), std(0xffffff, { map:ring, roughness:.85 })]);
  o.rotation.z = PI/2; return G(o);
}
function flag(color, h = 1.1){
  const f = new THREE.PlaneGeometry(.62, .40, 12, 4), p = f.attributes.position;
  for(let i=0;i<p.count;i++) p.setZ(i, Math.sin(p.getX(i)*9)*.05);
  f.computeVertexNormals(); return G(M(cyl(.025, .025, h, 10), steel(), 0, h/2, 0), M(f, std(color, { roughness:.8 }), .32, h - .22, 0));
}
/* 的(まと)。正面は +Z */
function target(){
  const g = G(), c = [0xf4efe2, 0xd6382f, 0xf4efe2, 0xd6382f, 0xffcf3a];
  [.92, .72, .52, .33, .15].forEach((r, i)=> g.add(M(cyl(r, r, .16 + i*.03, 44), std(c[i], { roughness:.7 }), 0, 0, 0, PI/2)));
  g.add(M(tor(.93, .06), wood(0x6b4527))); return g;
}
function arrow(){
  const g = G(M(cyl(.024, .024, 1.1, 10), wood(0xd8b47a), 0, 0, .62, PI/2), M(new THREE.ConeGeometry(.05, .14, 10), steel(), 0, 0, .06, -PI/2));
  for(let i=0;i<3;i++) g.add(M(new THREE.PlaneGeometry(.13, .28), std(0x3aa0ff), Math.cos(i*2.1)*.07, Math.sin(i*2.1)*.07, 1.05, PI/2, i*2.1 + PI/2, 0));
  return g;
}

export const TRAINING = {
  ticket: ()=> at(G(LOOT.ticket()), 0, 0, 0, 0, -.35, .12),   // 修行チケット(遊び方ガイドで使う)
  // ドミノ倒し: 大きな石のドミノが次々に倒れる
  domino: ()=>{
    const g = G(), body = std(0xf3ecdc, { roughness:.35 }), pip = std(0x2a2f3a, { roughness:.4 }), red = std(0xd9412f, { roughness:.4 });
    [[-.86, 1.12], [-.42, .80], [.06, .48], [.56, .16], [1.02, 0]].forEach(([x, a], i)=>{
      const d = G(M(slab(.86, 1.42, .20, .08), i%2 ? body : std(0xffc23d, { roughness:.35 }), 0, .71, 0), M(box(.70, .035, .02), pip, 0, .71, .115));
      for(const [px, py] of [[-.2, .25], [.2, .47], [0, .36], [-.2, .95], [.2, 1.17], [-.2, 1.17], [.2, .95]]) d.add(M(new THREE.SphereGeometry(.068, 14, 10), i%2 ? red : pip, px, py, .105));
      d.rotation.y = PI/2; g.add(at(G(d), x, 0, 0, 0, 0, a));
    });
    return at(G(g), 0, 0, 0, .06, -.55, 0);
  },
  // しゃてき: 的に矢が刺さっている
  shateki: ()=>{
    const g = G(at(target(), 0, .25, 0)), leg = wood();
    for(const s of [-1, 1]) g.add(M(cyl(.055, .065, 2.0, 12), leg, s*.52, -.38, -.22, .12, 0, s*.20));
    g.add(M(cyl(.05, .05, 1.9, 12), leg, 0, -.35, -.58, -.38), at(arrow(), .03, .28, .16, -.10, .30, 0), at(arrow(), -.28, .52, .12, .06, .42, 0), at(arrow(), .30, -.06, .12, -.16, .16, 0));
    return at(G(g), 0, 0, 0, 0, -.35, 0);
  },
  // 猛勉強: 積んだ本と開いた本、ろうそく
  study: ()=>{
    const g = G(), page = std(0xf7f0dc, { roughness:.9 }), col = [0x2f7d5b, 0xb03a34, 0x34548f];
    col.forEach((c, i)=>{ const b = G(M(box(1.62, .05, 1.12), std(c), 0, .13, 0), M(box(1.62, .05, 1.12), std(c), 0, -.13, 0), M(box(.06, .31, 1.12), std(c), -.80, 0, 0), M(box(1.52, .22, 1.02), page, .02, 0, 0)); g.add(at(b, jit(.06), -.72 + i*.31, 0, 0, jit(.28), 0)); });
    for(const s of [-1, 1]){
      const p = new THREE.PlaneGeometry(.92, 1.16, 18, 1), v = p.attributes.position; p.rotateX(-PI/2);
      for(let i=0;i<v.count;i++){ const t = (v.getX(i) + .46)/.92; v.setY(i, Math.sin((s > 0 ? t : 1 - t)*PI*.9)*.17 + .03); }
      p.computeVertexNormals();
      const ink = tex(256, 320, (c, w, h)=>{ c.fillStyle = '#fbf5e4'; c.fillRect(0, 0, w, h); c.fillStyle = '#5b5348'; for(let i=0;i<11;i++) c.fillRect(26, 34 + i*24, (i%4 === 3 ? 110 : 200), 7); if(s > 0){ c.fillStyle = '#c94a3a'; c.beginPath(); c.arc(170, 90, 44, 0, 7); c.fill(); } });
      g.add(M(p, std(0xffffff, { map:ink, roughness:.9 }), s*.47, .17, 0), M(box(.98, .05, 1.24), std(0x6a3fa0), s*.49, .13, 0, 0, 0, s*.02));
    }
    g.add(M(cyl(.11, .12, .62, 18), std(0xfff3d6, { emissive:0x6a4a1a, emissiveIntensity:.5 }), 1.12, -.50, .30), M(cyl(.26, .20, .08, 24), std(0xc89b3a, { metalness:.9, roughness:.3 }), 1.12, -.84, .30));
    const fl = lathe([[0, 0], [.085, .09], [.07, .20], [0, .38]], 18); g.add(M(fl, new THREE.MeshBasicMaterial({ color:0xffb52e }), 1.12, -.17, .30)); fl.scale(1, 1, 1);
    g.add(M(lathe([[0, .02], [.045, .08], [.03, .16], [0, .24]], 14), new THREE.MeshBasicMaterial({ color:0xfff2b8 }), 1.12, -.17, .36));
    return at(G(g), 0, 0, 0, .42, .28, 0);
  },
  // 巨石よけ: 坂を転がる大岩
  boulder: ()=>{
    const g = G(M(rock(.86, .085, 3), std(0x9a8f80, { roughness:.95, flatShading:true }), .14, .42, 0)), s = new THREE.Shape(); s.moveTo(-1.2, -1); s.lineTo(1.2, -1); s.lineTo(1.2, .02); s.lineTo(-1.2, -.80);
    const w = new THREE.ExtrudeGeometry(s, { depth:1.1, bevelEnabled:true, bevelSize:.03, bevelThickness:.03, bevelSegments:2 }); w.translate(0, 0, -.55); g.add(M(w, std(0x8d6a42, { roughness:1 }), 0, -.02, 0));
    g.add(M(box(2.53, .05, 1.16), std(0x6d9a3e, { roughness:1 }), 0, -.375, 0, 0, 0, Math.atan2(.82, 2.4)));
    for(let i=0;i<9;i++) g.add(M(rock(.07 + rnd()*.09, .2, 0), std(0x857a6c, { flatShading:true, roughness:1 }), .95 + jit(.22), .10 + rnd()*.75, .35 + jit(.35)));
    for(let i=0;i<3;i++) g.add(M(tor(1.02 + i*.13, .022, .62 - i*.10), std(0xffd66a, { emissive:0xffa820, emissiveIntensity:.8 }), .14, .42, .1, 0, 0, .25 + i*.05));
    return at(G(g), 0, 0, 0, .14, -.36, 0);
  },
  // 走り込み: 旗の立ったトラック
  run: ()=>{
    const lane = tex(512, 512, (c, w)=>{ c.clearRect(0, 0, w, w); const p = (r, l)=>{ c.beginPath(); c.moveTo(w/2 - l, w/2 - r); c.arc(w/2 + l, w/2, r, -PI/2, PI/2); c.arc(w/2 - l, w/2, r, PI/2, PI*1.5); c.closePath(); };
      c.fillStyle = '#c8452f'; p(166, 82); c.fill(); c.strokeStyle = '#fff6e8'; c.lineWidth = 6; for(const r of [160, 128, 96, 64]){ p(r, 82); c.stroke(); } c.globalCompositeOperation = 'source-over'; c.fillStyle = '#4f9a3f'; p(60, 82); c.fill();
      for(let i=0;i<4;i++) for(let j=0;j<16;j++){ c.fillStyle = (i + j)%2 ? '#fff' : '#1b1b1b'; c.fillRect(248 + i*8, 352 + j*6, 8, 6); } });
    const top = M(new THREE.PlaneGeometry(3, 3), std(0xffffff, { map:lane, transparent:true, roughness:.85 }), 0, .101, 0, -PI/2), s = new THREE.Shape(); s.absarc(.48, 0, .975, -PI/2, PI/2); s.absarc(-.48, 0, .975, PI/2, PI*1.5);
    const e = new THREE.ExtrudeGeometry(s, { depth:.2, bevelEnabled:false, curveSegments:40 }); e.rotateX(-PI/2); e.translate(0, -.105, 0);
    const g = G(top, M(e, std(0x7a3022, { roughness:.9 })), at(flag(0xffc62e, 1.25), .05, .1, .28), at(flag(0x35a4ff, 1.0), -.55, .1, -.12));
    for(const [x, z] of [[1.02, .56], [1.22, .05]]) g.add(M(new THREE.ConeGeometry(.10, .30, 18), std(0xff7a1c), x, .24, z), M(cyl(.066, .078, .06, 18), std(0xffffff), x, .24, z));
    return at(G(g), 0, 0, 0, .62, -.30, 0);
  },
  // 丸太うけ: 門から綱でつるした丸太がぶつかってくる
  log: (quiet)=>{
    const g = G(), w = wood(0x7a4c2a), r = rope();
    for(const s of [-1, 1]) g.add(M(cyl(.10, .12, 2.1, 16), w, s*.98, 0, -.25)); g.add(M(cyl(.10, .10, 2.35, 16), w, 0, 1.0, -.25, 0, 0, PI/2));
    const l = at(log(.36, 1.85), 0, -.22, .12, 0, .34, .05); g.add(l);
    for(const s of [-.52, .52]){ g.add(M(cyl(.032, .032, 1.10, 10), r, s, .52, -.06 - s*.16, .22), M(tor(.375, .042), r, s*.95, -.22 + s*.05, .12 - s*.33, 0, PI/2 + .34, 0)); }
    const m = std(0xffe08a, { emissive:0xffb020, emissiveIntensity:1.0 }); for(let i=0;i<5 && !quiet;i++){ const a = -.9 + i*.45; g.add(M(new THREE.ConeGeometry(.055, .38, 8), m, -1.22 - Math.cos(a)*.22, -.26 + Math.sin(a)*.52, .50, 0, 0, PI/2 - a)); }
    return at(G(g), 0, 0, 0, .08, .12, 0);
  },
  // 重り引き: 鉄の重りを積んだそり
  weight: ()=>{
    const g = G(), w = wood(0x8c5b31), i = iron(), s = steel();
    for(const z of [-.42, .42]) g.add(M(box(1.9, .12, .14), w, .1, -.74, z), M(tor(.24, .062, PI/2), w, 1.05, -.50, z, 0, 0, -PI/2)); for(let k=0;k<5;k++) g.add(M(box(.30, .08, 1.12), w, -.68 + k*.36, -.64, 0));
    [[.60, .30], [.50, .26], [.38, .22]].reduce((y, [r, h])=>{ g.add(M(lathe([[0, 0], [r - .04, 0], [r, .04], [r, h - .04], [r - .05, h], [0, h]], 44), i, 0, y, 0), M(tor(r - .10, .022), s, 0, y + h, 0, PI/2)); return y + h + .01; }, -.60);
    g.add(M(tor(.19, .055, PI), s, 0, .20, 0), M(tor(.05, .04), s, 0, .19, .0));
    const c = std(0xffd24a, { metalness:.9, roughness:.25 }); for(let k=0;k<6;k++) g.add(M(tor(.085, .030), c, 1.18 + k*.125, -.58 + k*k*.022, .0, k%2 ? PI/2 : 0, k%2 ? .2 : 0, .1));
    return at(G(g), 0, 0, 0, .22, -.50, 0);
  },
  // 変動ゆか: 高さの違う足場が光って動く
  floor: ()=>{
    const g = G(), h = [.25, .85, .40, 1.10, .15, .65, .50, .95, .30], c = [0x3bd1ff, 0x8a6bff, 0xffc23d];
    h.forEach((y, i)=>{ const x = (i%3 - 1)*.72, z = ((i/3 | 0) - 1)*.72, e = std(c[i%3], { emissive:c[i%3], emissiveIntensity:.85 });
      g.add(M(box(.64, y + .3, .64), std(0x565f70, { metalness:.45, roughness:.45 }), x, (y - .3)/2 - .35, z), M(slab(.66, .66, .12, .06), std(0xdfe6f0, { roughness:.35, metalness:.2 }), x, y - .28, z, PI/2), M(box(.40, .02, .40), e, x, y - .21, z), M(box(.655, .05, .655), e, x, y - .46, z)); });
    return at(G(g), 0, 0, 0, .52, .72, 0);
  },
  // めいそう: 蓮の台に浮かぶ光の玉
  medit: ()=>{
    const g = G(), a = std(0xff9fc6, { roughness:.45, emissive:0x7a2050, emissiveIntensity:.25 }), b = std(0xffd3e4, { roughness:.45, emissive:0x7a3050, emissiveIntensity:.2 });
    const petal = (l, w)=>{ const p = new THREE.SphereGeometry(1, 16, 12); p.scale(w, l, .05); p.translate(0, l*.95, 0); const v = p.attributes.position; for(let i=0;i<v.count;i++) v.setZ(i, v.getZ(i) - Math.pow(v.getY(i)/(l*1.9), 2)*.34); p.computeVertexNormals(); return p; };
    for(const [n, l, w, t, m, o] of [[11, .50, .20, 1.18, a, 0], [10, .42, .18, .82, b, .3], [8, .32, .15, .46, a, .1]]) for(let i=0;i<n;i++) g.add(at(G(M(petal(l, w), m, 0, 0, .10, t)), 0, -.72, 0, 0, i/n*PI*2 + o, 0));
    g.add(M(new THREE.SphereGeometry(.36, 34, 24), std(0xb79bff, { emissive:0x7a4cff, emissiveIntensity:1.0, roughness:.12 }), 0, .52, 0), M(new THREE.SphereGeometry(.17, 20, 16), std(0xffffff, { emissive:0xe0d0ff, emissiveIntensity:1 }), -.10, .64, .24));
    const gold = std(0xffd564, { metalness:.9, roughness:.22, emissive:0x5a3a00 }); g.add(M(tor(.60, .026), gold, 0, .52, 0, 1.25, .25, 0), M(tor(.74, .020), gold, 0, .52, 0, 1.75, -.35, 0));
    for(let i=0;i<6;i++){ const t = i/6*PI*2; g.add(M(rock(.075 + rnd()*.03, .2, 0), std(0x9fb0c8, { flatShading:true }), Math.cos(t)*1.0, .05 + Math.sin(i*2.1)*.22, Math.sin(t)*.9)); }
    return at(G(g), 0, 0, 0, .22, 0, 0);
  },
  // プール: 水しぶきの上がる丸い水場と浮き輪
  pool: ()=>{
    const water = tex(512, 512, (c, w)=>{ const q = c.createRadialGradient(w/2, w/2, 20, w/2, w/2, w/2); q.addColorStop(0, '#8ff0ff'); q.addColorStop(1, '#1b86d8'); c.fillStyle = q; c.fillRect(0, 0, w, w); c.strokeStyle = 'rgba(255,255,255,.55)'; for(let i=0;i<70;i++){ c.lineWidth = 1 + rnd()*3; c.beginPath(); const x = rnd()*w, y = rnd()*w; c.moveTo(x, y); c.quadraticCurveTo(x + 22, y - 12, x + 46, y); c.stroke(); } });
    const g = G(M(lathe([[1.0, -.42], [1.22, -.42], [1.26, -.05], [1.20, .06], [1.06, .06], [1.0, -.08]], 60), std(0xe8eef6, { roughness:.4 })), M(new THREE.CircleGeometry(1.03, 60), std(0xffffff, { map:water, roughness:.06, metalness:.15 }), 0, -.06, 0, -PI/2));
    for(let i=0;i<20;i++) g.add(M(box(.36, .18, .03), std(i%2 ? 0x2d8fe0 : 0xffffff, { roughness:.4 }), Math.cos(i/20*PI*2)*1.245, -.24, Math.sin(i/20*PI*2)*1.245, 0, PI/2 - i/20*PI*2, 0));
    for(let i=0;i<10;i++) g.add(M(new THREE.TorusGeometry(.40, .135, 18, 10, PI/5), std(i%2 ? 0xffffff : 0xff4f3c, { roughness:.35 }), .22, .06, .28, PI/2 - .12, 0, i*PI/5));
    const d = new THREE.MeshPhysicalMaterial({ color:0xbdf2ff, roughness:.03, transparent:true, opacity:.88, envMap:ENV, emissive:0x3fb0e8, emissiveIntensity:.35 });
    for(let i=0;i<26;i++){ const a = rnd()*PI*2, r = .12 + rnd()*.42, h = rnd(), s = new THREE.SphereGeometry(.035 + rnd()*.05, 12, 10); s.scale(1, 1.5, 1); g.add(M(s, d, -.42 + Math.cos(a)*r*(.5 + h), .05 + h*.80, -.30 + Math.sin(a)*r*(.5 + h)*.7)); }
    g.add(M(lathe([[.30, 0], [.20, .16], [.17, .34], [.26, .55]], 24), d, -.42, -.05, -.30));
    return at(G(g), 0, 0, 0, .52, .2, 0);
  },
};
export function trainingItem(key, env){ ENV = env; seed = 5; return TRAINING[key](); }

/* 育てる画面の背景。朝の訓練場(柵・的・つるした丸太・小屋・遠くの山)。中央から左はモンスターが立つので物を置かない */
export function trainingScene(env){
  ENV = env; seed = 31;
  const g = G(), add = (o, x, y, z, ry = 0, s = 1)=>{ const h = G(o); h.position.set(x, y, z); h.rotation.y = ry; h.scale.setScalar(s); h.traverse(q=>{ if(q.isMesh) q.castShadow = q.receiveShadow = true; }); g.add(h); return h; };
  const w0 = std(0x6e4728, { roughness:.9, envMapIntensity:.25 }), w1 = std(0x865a34, { roughness:.9, envMapIntensity:.25 }), roof = std(0x9b3b2c, { roughness:.85, envMapIntensity:.25 });
  // 空と雲
  const sky = tex(1024, 512, (c)=>{
    const q = c.createLinearGradient(0, 0, 0, 512); [[0, '#2b5b98'], [.42, '#7fa6c8'], [.64, '#f0cf9c'], [.76, '#ffd894'], [1, '#ffe2ac']].forEach(([t, k])=> q.addColorStop(t, k)); c.fillStyle = q; c.fillRect(0, 0, 1024, 512);
    for(let i=0;i<17;i++){ const x = rnd()*1024, y = 120 + rnd()*200, n = 9 + rnd()*9; for(let k=0;k<n;k++){ const X = x + (k - n/2)*15 + jit(10), Y = y - Math.sin(k/n*PI)*(12 + rnd()*20), r = 14 + rnd()*20, e = c.createRadialGradient(X, Y, 0, X, Y, r); e.addColorStop(0, 'rgba(255,236,206,.34)'); e.addColorStop(1, 'rgba(255,236,206,0)'); c.fillStyle = e; c.fillRect(X - r, Y - r, r*2, r*2); } }
  });
  const sm = M(new THREE.PlaneGeometry(130, 65), new THREE.MeshBasicMaterial({ map:sky, toneMapped:false, fog:false }), 0, 15, -60); g.add(sm);
  [[-54, 0xb9a89c, 10, 5], [-46, 0x8f9a8e, 7, 8], [-38, 0x6f8558, 4.2, 12]].forEach(([z, col, h, n])=>{
    const s = new THREE.Shape(); s.moveTo(-62, -6); const N = n*14;
    for(let i=0;i<=N;i++){ const x = -62 + i/N*124; s.lineTo(x, h*(.30 + .55*Math.abs(Math.sin(x*n*.022 + z)) + .15*Math.sin(x*.9 + z)*Math.cos(x*.37))); }
    s.lineTo(62, -6); g.add(M(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color:col, toneMapped:false }), 0, 0, z));
  });
  // 地面(真ん中は踏み固めた土、まわりは草)
  const gg = new THREE.PlaneGeometry(90, 60, 180, 120), p = gg.attributes.position, col = []; gg.rotateX(-PI/2);
  for(let i=0;i<p.count;i++){
    const x = p.getX(i), z = p.getZ(i) - 14, d = Math.hypot((x + .5)/8.6, (z + .5)/5.2), k = Math.min(1, Math.max(0, (d - .86)*4 + Math.sin(x*1.7)*Math.cos(z*2.1)*.35));
    const a = new THREE.Color(0xb58c58).lerp(new THREE.Color(0x6a9440), k); a.multiplyScalar(.86 + rnd()*.24); col.push(a.r, a.g, a.b); p.setY(i, jit(.02) + (z < -16 ? (-16 - z)*.05 : 0));
  }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); gg.computeVertexNormals(); const gm = M(gg, new THREE.MeshStandardMaterial({ vertexColors:true, roughness:1 }), 0, 0, -14); gm.receiveShadow = true; g.add(gm);
  // 草
  const bl = new THREE.ConeGeometry(.022, .40, 3); bl.translate(0, .2, 0); const N = 6500, gi = new THREE.InstancedMesh(bl, std(0xffffff, { roughness:1, envMapIntensity:.2 }), N), o = new THREE.Object3D(); let n = 0;
  for(let i=0;i<N;i++){ const x = jit(18), z = 6 - rnd()*24; if(Math.hypot((x + .5)/8.6, (z + .5)/5.2) < .98 + rnd()*.16) continue; o.position.set(x, 0, z); o.rotation.set(jit(.35), rnd()*6, jit(.35)); o.scale.setScalar(.6 + rnd()*.8); o.updateMatrix(); gi.setMatrixAt(n, o.matrix); gi.setColorAt(n++, new THREE.Color().setHSL(.23 + rnd()*.05, .50, .24 + rnd()*.16)); }
  gi.count = n; gi.receiveShadow = true; g.add(gi);
  // 柵
  for(let i=0;i<=26;i++){ const a = PI + i/26*PI, x = -.5 + Math.cos(a)*10, z = -1.2 + Math.sin(a)*6.4, q = G(M(cyl(.09, .11, 1.25, 10), w0, 0, .62, 0)); if(i < 26){ const b = PI + (i + 1)/26*PI, X = -.5 + Math.cos(b)*10 - x, Z = -1.2 + Math.sin(b)*6.4 - z, L = Math.hypot(X, Z); for(const y of [.50, .95]) q.add(M(box(L, .11, .06), w1, X/2, y, Z/2, 0, -Math.atan2(Z, X), 0)); } add(q, x, 0, z); }
  // 木立
  const lg = new THREE.CircleGeometry(.10, 5), LN = 58*1500, li = new THREE.InstancedMesh(lg, std(0xffffff, { roughness:.9, envMapIntensity:.25 }), LN), lo = new THREE.Object3D(); let ln = 0;
  for(let i=0;i<58;i++){
    const s = i%2 ? 1 : -1, x = s*(6 + rnd()*30), z = -13 - rnd()*17, h = 3.0 + rnd()*2.6, t = G(M(cyl(.10, .20, h*.6, 8), w0, 0, h*.3, 0)), hue = .20 + rnd()*.07;
    const puff = []; for(let k=0;k<7;k++) puff.push([jit(h*.26), h*(.55 + rnd()*.36), jit(h*.26), h*(.17 + rnd()*.09)]);
    puff.forEach(q=> t.add(M(new THREE.IcosahedronGeometry(q[3]*.86, 2), std(0x3c6a26, { roughness:1, envMapIntensity:.1 }), q[0], q[1], q[2])));
    for(let k=0;k<1500;k++){ const q = puff[k%7], a = rnd()*PI*2, u = rnd()*2 - 1, c = Math.sqrt(1 - u*u), R = q[3]*(.86 + rnd()*.24); lo.position.set(x + q[0] + Math.cos(a)*c*R, q[1] + u*R, z + q[2] + Math.sin(a)*c*R); lo.rotation.set(jit(1.2), a, jit(1.2)); lo.scale.set(.6 + rnd()*.5, 1 + rnd()*.7, 1); lo.updateMatrix(); li.setMatrixAt(ln, lo.matrix); li.setColorAt(ln++, new THREE.Color().setHSL(hue + jit(.02), .62, .20 + rnd()*.11 + u*.07)); }
    add(t, x, 0, z);
  }
  li.castShadow = li.receiveShadow = true; g.add(li);
  // 小屋
  const barn = G(M(box(4.4, 2.3, 3), w1, 0, 1.15, 0)); for(let i=0;i<12;i++) barn.add(M(box(.05, 2.3, .06), w0, -2.1 + i*.38, 1.15, 1.51)); const gs = new THREE.Shape(); gs.moveTo(-2.2, 2.3); gs.lineTo(2.2, 2.3); gs.lineTo(0, 3.9); const ge = new THREE.ExtrudeGeometry(gs, { depth:3, bevelEnabled:false }); barn.add(M(ge, w1, 0, 0, -1.5));
  for(const s of [-1, 1]) barn.add(M(box(3.05, .14, 3.7), roof, s*1.24, 3.10, 0, 0, 0, -s*.63)); barn.add(M(box(1.5, 1.7, .08), std(0x3a2415), 0, .85, 1.54), M(cyl(.36, .36, .08, 24), std(0xf2d9a0), 0, 2.85, 1.52, PI/2)); add(barn, 8.8, 0, -9.6, -.34);
  // 訓練の道具(焼いた絵と同じ形)
  const big = (k)=> TRAINING[k](true);
  add(big('log'), 3.6, 1.15, -4.2, -.35, 1.12); add(big('shateki'), 6.5, 1.12, -4.4, -.10, .92); add(big('weight'), 6.9, .72, -.9, .25, .85); add(M(smoothRock(.95, .09), std(0x9a8f80, { roughness:.95 })), -7.6, .8, -4.8);
  add(M(smoothRock(.55, .10), std(0x8b8172, { roughness:.95 })), -6.2, .45, -5.2); for(const [x, z, r] of [[-8.0, -1.7, .3], [-7.4, -1.4, .3], [-7.7, -1.55, .3]]) add(log(r, 1.7), x, x === -7.7 ? .78 : .28, z, 1.2);
  for(const [x, z, c] of [[1.4, -6.6, 0xd6382f], [-3.6, -6.9, 0x2f7fd6], [8.7, -3.0, 0xffb52e]]) add(flag(c, 1.25), x, 0, z, .1, 2.6);
  const sun = new THREE.DirectionalLight(0xffcb86, 3.6); sun.position.set(-12, 7.5, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left:-16, right:16, top:14, bottom:-10, near:1, far:50 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
  g.add(sun, new THREE.HemisphereLight(0x9fb8e0, 0x7a5a34, .85)); return g;
}

/* 遠征の景色(expedition_scenes.js)でも同じ部品を使う。使う前に begin(env, 種) で光の元と乱数をそろえる */
export const begin = (env, s)=>{ ENV = env; seed = s; };
export { rnd, jit, std, M, G, box, cyl, tor, lathe, slab, rock, smoothRock, tex };
