/* =====================================================================
   探検の補給箱の立体(mon3d.js から使う)

   ・大きさ・向き・ふたの開き具合は explore_loot.js の exploreCrate3d() が渡す。ここは形と材質だけ。
   ・白・青は鋼の箱、紫・金はその色の金属の角と縁。光る所(紋章・ふたの継ぎ目・中の光)はレア度の色で共通。
   ・同じレア度の箱は1つの形を使い回し、1つずつ姿勢を変えて描く(箱が何個あっても形は4つ)。
   形の寸法は data.js の EXPLORE_CRATE_SIZE と同じ(幅66・奥行46・高さ36・ふた13)。x=幅、y=上、z=奥行(+zが開く側、ちょうつがいは-z)
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { gearEnv } from './gear3d.js';

const W = 33, D = 23, H = 36, L = 13;
const COLOR = { common:0xdfe8f2, rare:0x4aa3ff, epic:0xb35cff, legendary:0xffb62e };
/* 角を落とした箱 */
function chamfer(w, h, d, c, x = 0, y = 0, z = 0){
  const s = new THREE.Shape(), a = w/2 - c, b = d/2 - c;
  s.moveTo(-a - c, -b); s.lineTo(-a, -b - c); s.lineTo(a, -b - c); s.lineTo(a + c, -b); s.lineTo(a + c, b); s.lineTo(a, b + c); s.lineTo(-a, b + c); s.lineTo(-a - c, b); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth:h - c*1.2, bevelEnabled:true, bevelThickness:c*.6, bevelSize:c*.6, bevelOffset:-c*.6, bevelSegments:1 });
  g.translate(0, 0, c*.6); g.rotateX(-Math.PI/2); g.translate(x, y, z); return g;
}
const box = (w, h, d, x, y, z)=> new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r, h, x, y, z, ax = 'y', n = 12)=>{ const g = new THREE.CylinderGeometry(r, r, h, n); if(ax === 'x') g.rotateZ(Math.PI/2); if(ax === 'z') g.rotateX(Math.PI/2); return g.translate(x, y, z); };
/* 菱形の紋章(正面を向いた薄い板) */
const gem = (r, t, x, y, z, up)=>{ const g = new THREE.CylinderGeometry(r, r*1.12, t, 4); g.scale(1, 1, 1.3); if(!up) g.rotateX(Math.PI/2); return g.translate(x, y, z); };
function merge(list){
  const P = [], N = []; for(const g0 of list){ const g = g0.index ? g0.toNonIndexed() : g0; P.push(g.attributes.position.array); N.push(g.attributes.normal.array); }
  const cat = (A)=>{ const o = new Float32Array(A.reduce((s, a)=> s + a.length, 0)); let i = 0; for(const a of A){ o.set(a, i); i += a.length; } return o; };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(cat(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cat(N), 3)); return g;
}
const made = {};
function crate(rarity, R){
  if(made[rarity]) return made[rarity];
  const col = new THREE.Color(COLOR[rarity] || COLOR.common), rich = rarity === 'epic' || rarity === 'legendary', env = gearEnv(R);
  const mat = (c, m, r, o)=> new THREE.MeshStandardMaterial({ color:c, metalness:m, roughness:r, envMap:env, envMapIntensity:.9, ...o });
  const steel = new THREE.Color(0x515c6b).lerp(col, rich ? .10 : .16);
  const M = { body:mat(steel, .72, .42), trim:mat(rich ? col.clone().multiplyScalar(rarity === 'epic' ? .62 : .82) : new THREE.Color(0x2b3340), .92, .30), dark:mat(0x14181e, .5, .6), rivet:mat(0xc9d2dc, .95, .25),
              glow:new THREE.MeshBasicMaterial({ color:col }), beam:new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.5, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide }) };
  const b = { body:[], trim:[], dark:[], rivet:[], glow:[] }, l = { body:[], trim:[], dark:[], rivet:[], glow:[] };
  // 胴(壁4枚と底。中は空)
  b.body.push(chamfer(W*2 - 3, H - 5, 4, 1.2, 0, 4, D - 2.5), chamfer(W*2 - 3, H - 5, 4, 1.2, 0, 4, -D + 2.5), chamfer(4, H - 5, D*2 - 3, 1.2, W - 2.5, 4, 0), chamfer(4, H - 5, D*2 - 3, 1.2, -W + 2.5, 4, 0));
  b.dark.push(chamfer(W*2 + 1, 6, D*2 + 1, 1.6, 0, 0, 0), box(W*2 - 8, 1.5, D*2 - 8, 0, 6, 0));
  for(const s of [-1, 1]) for(const t of [-1, 1]){ b.trim.push(chamfer(10, H - 3, 10, 2.4, s*(W - 4), 2.5, t*(D - 4)));
    for(const y of [8, H - 6]) b.rivet.push(cyl(1.25, 1, s*(W - 4.5), y, t*(D + 1.2), 'z', 8), cyl(1.25, 1, s*(W + 1.2), y, t*(D - 4.5), 'x', 8)); }
  for(const t of [-1, 1]){      // 前後の面: 板の帯・紋章
    for(const s of [-1, 1]) b.body.push(chamfer(11, H - 12, 2.6, .9, s*17, 7, t*(D + .2)));
    b.dark.push(box(19, 23, 1.4, 0, 20, t*(D + .1))); b.trim.push(gem(9.4, 2.2, 0, 20, t*(D + .8))); b.glow.push(gem(6.6, 2.6, 0, 20, t*(D + .9))); b.dark.push(gem(3.5, 3, 0, 20, t*(D + 1)));
    b.glow.push(box(W*2 - 22, 1.1, 1, 0, 8.6, t*(D + .9)));
  }
  for(const s of [-1, 1]){      // 横の取っ手
    b.dark.push(box(1.6, 14, 24, s*(W + .1), 21, 0)); b.trim.push(cyl(1.7, 19, s*(W + 4.2), 23, 0, 'z'), cyl(1.4, 5, s*(W + 2), 23, 8.4, 'x'), cyl(1.4, 5, s*(W + 2), 23, -8.4, 'x')); }
  b.glow.push(box(W*2 - 9, .9, D*2 - 9, 0, H - 1.6, 0));                       // ふたの下からもれる光(開いたら中を照らす面)
  const seam = b.glow.pop();
  // ふた(原点=ちょうつがい)
  const ly = -H, lz = D, S = (g)=> g.translate(0, ly, lz);
  l.body.push(chamfer(W*2 + 4, L - 2, D*2 + 4, 2.6, 0, H + .4, 0), chamfer(W*2 - 16, 3.2, D*2 - 13, 1.2, 0, H + L - 2.6, 0));
  l.dark.push(box(W*2 - 8, 1.2, D*2 - 8, 0, H + .2, 0));
  for(const s of [-1, 1]){ for(const t of [-1, 1]){ l.trim.push(chamfer(13, L, 13, 2.8, s*(W - 3.4), H, t*(D - 3.4))); l.rivet.push(cyl(1.6, 1.2, s*(W - 3.6), H + L + .3, t*(D - 3.6), 'y', 8)); }
    l.trim.push(chamfer(5, L + 1.4, D*2 + 5.2, 1.2, s*15, H + .1, 0)); l.trim.push(chamfer(8, 11, 3.6, 1, s*15, H - 5, D + 2.6)); l.rivet.push(cyl(1.5, 1, s*15, H - 1.5, D + 4.6, 'z', 8)); }
  for(const t of [-1, 1]) l.glow.push(box(18, 1.5, 1, 0, H + 5.5, t*(D + 2.1)));
  l.trim.push(gem(9, 1.8, 0, H + L + .6, 0, true)); l.glow.push(gem(6.3, 2.2, 0, H + L + .8, 0, true)); l.dark.push(gem(3.2, 2.6, 0, H + L + .9, 0, true));
  l.dark.push(gem(8, .9, 0, H - .7, 0, true)); l.glow.push(gem(5.6, 1.2, 0, H - .8, 0, true));      // ふたの裏の紋章
  const root = new THREE.Group(), lid = new THREE.Group();
  for(const k in b) if(b[k].length) root.add(new THREE.Mesh(merge(b[k]), M[k]));
  for(const k in l) if(l[k].length) lid.add(new THREE.Mesh(merge(l[k].map(S)), M[k]));
  const inner = new THREE.Mesh(seam, M.beam), ray = new THREE.Mesh(new THREE.CylinderGeometry(46, 26, 60, 4, 1, true).rotateY(Math.PI/4).translate(0, H + 28, 0), M.beam.clone());
  ray.scale.z = .7; ray.material.opacity = 0; lid.position.set(0, H, -D); root.add(lid, inner, ray); root.visible = false;
  return made[rarity] = { root, lid, inner, ray, M, col };
}
/* p={ rarity, x, y, z, angle, scale, open(ふたの角度), glow(光の強さ 0〜1), burst(開いた直後の光 0〜1) }。姿勢を付けた立体を返す */
export function poseCrate(p, scene, R){
  const C = crate(p.rarity, R); if(!C.root.parent) scene.add(C.root);
  C.root.position.set(p.x, p.z, p.y); C.root.rotation.y = -p.angle; C.root.scale.setScalar(p.scale); C.lid.rotation.x = -p.open;
  C.M.glow.color.copy(C.col).multiplyScalar(.55 + .75*p.glow);
  C.M.beam.opacity = p.open > .05 ? .25 + .6*p.burst : .3; C.ray.material.opacity = .34*p.burst; C.ray.visible = p.burst > .01;
  return C.root;
}
