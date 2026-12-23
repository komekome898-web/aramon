/* =====================================================================
   探検フィールドの村と人(real3d_explore.js から使う)

   ・家(石の腰壁+漆喰と木組み+板ぶきの屋根・灯りのともる窓・戸口)、井戸・屋台・荷車・鍛冶場などの置き物、
     そこで暮らす人。**見た目だけ**で、話しかけたり倒したりはできない。
   ・どこに何を置くかは data.js の EXPLORE_FIELD_LAYOUT.villages が正(world.js が同じ表から当たり判定の円を置く。
     座標への直し方は world.js の exploreVillagePlaces 1か所)。人には当たりを持たせない(道をふさがない)。
   ・家と置き物は bakeStatic で他の人工物といっしょに焼き込む。人は体の部品ごとの InstancedMesh で、
     何人いても描画は部品の数だけ。村から離れたら丸ごと隠し、動きの計算もしない。
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { ENV_INTENSITY, heightAt, hash2, mergeGeos } from './real3d_common.js';
import { paintGeo, cavityShade, patchTint, chipBox, tintTop } from './real3d_props.js';

const C = (h)=> new THREE.Color(h);
const FOLK_FAR = 3000;         // カメラからこれより遠い村の人は描かない
const FOLK_NEAR = 180;         // カメラの目の前(自分とカメラのあいだ)に来た人は、画面をふさぐので消す
const LOOK_R = 620;            // 近づいた人の方へ顔を向ける距離
let live = null;               // { groups:[…], smoke, glow }

/* 色を1色で塗る(わずかに上下で濃淡) */
function solid(g, hex, mottle){
  const p = g.attributes.position; let lo = Infinity, hi = -Infinity;
  for(let i=0;i<p.count;i++){ const y = p.getY(i); if(y < lo) lo = y; if(y > hi) hi = y; }
  const c = C(hex); return paintGeo(g, c.clone().multiplyScalar(0.84), c.clone().multiplyScalar(1.10), lo, hi, mottle == null ? 0.16 : mottle);
}
const box = (w, h, d, x, y, z, rx, ry, rz)=>{ const g = new THREE.BoxGeometry(w, h, d); if(rx) g.rotateX(rx); if(rz) g.rotateZ(rz); if(ry) g.rotateY(ry); return g.translate(x, y, z); };
const cyl = (r0, r1, h, x, y, z, n, rx, rz)=>{ const g = new THREE.CylinderGeometry(r0, r1, h, n || 10); if(rx) g.rotateX(rx); if(rz) g.rotateZ(rz); return g.translate(x, y, z); };
const ball = (r, x, y, z, sx, sy, sz)=> new THREE.SphereGeometry(r, r < 6 ? 6 : 11, r < 6 ? 4 : 8)   // 小さい玉(花・果物・目)は粗くてよい
  .scale(sx || 1, sy || 1, sz || 1).translate(x, y, z);

/* 灯りのともる窓。昼でも部屋の明かりが見える強さ */
let paneMat = null;
function windowMat(){
  if(paneMat) return paneMat;
  paneMat = new THREE.MeshStandardMaterial({ vertexColors:true, color:0x6b4a22, emissive:0xffa53c, emissiveIntensity:0.85, roughness:0.35, metalness:0, envMapIntensity:ENV_INTENSITY });
  paneMat.userData.shared = true; return paneMat;
}

/* ---------------------------------------------------------------------
   家。床は w×d(world.js の当たりと同じ)、軒の高さ h。正面は +z
   --------------------------------------------------------------------- */
export function buildHouse(hs, kit){
  const { w, d, h, seed:sd } = hs, stone = [], plaster = [], timber = [], roof = [], pane = [], plank = [], leaf = [];
  const baseH = h*0.34, rise = d*0.62, over = 26;
  // 石の腰壁(2段・目地のずれた石)
  for(let r=0;r<3;r++) for(let side=0;side<4;side++){
    const len = side % 2 ? d : w, n = Math.max(3, Math.round(len/34)), rh = baseH/3;
    for(let i=0;i<n;i++){
      const t = (i + 0.5 + (r % 2 ? 0.22 : -0.1))/n - 0.5;
      if(side === 0 && r < 3 && Math.abs(t*w - w*0.06) < 25) continue;        // 戸口
      const b = chipBox(len/n*(0.9 + hash2(i + r*7, side + sd)*0.14), rh*0.95, 17 + hash2(i, r + sd)*5, sd + r*3.1 + i*1.7 + side, 0.12);
      if(side % 2){ b.rotateY(Math.PI/2); b.translate((side === 1 ? 1 : -1)*w/2, rh*(r + 0.5), t*d); }
      else b.translate(t*w, rh*(r + 0.5), (side ? -1 : 1)*d/2);
      stone.push(b);
    }
  }
  // 漆喰の壁と三角の妻壁
  plaster.push(box(w - 6, h - baseH + 4, d - 6, 0, baseH + (h - baseH)/2, 0));
  for(const s of [-1, 1]){ const f = new THREE.Shape(); f.moveTo(-d/2, 0); f.lineTo(d/2, 0); f.lineTo(0, rise); f.closePath(); plaster.push(new THREE.ShapeGeometry(f).rotateY(s*Math.PI/2).translate(s*(w/2 - 3), h, 0)); }
  // 木組み: 柱・横木・筋交い(正面と裏)、妻側の真束
  const post = (x, z)=> timber.push(chipBox(12, h, 12, x + z + sd, 0.05).translate(x, h/2, z));
  for(const x of [-w/2, w/2]) for(const z of [-d/2, d/2]) post(x, z);
  for(const z of [-1, 1]){
    for(const y of [baseH, h - 5]) timber.push(box(w + 12, 10, 9, 0, y, z*(d/2 + 1)));
    for(const x of [-w*0.17, w*0.19]) timber.push(box(9, h - baseH, 8, x, baseH + (h - baseH)/2, z*(d/2 + 1)));
    for(const s of [-1, 1]) timber.push(box(7, (h - baseH)*1.05, 6, s*w*0.42, baseH + (h - baseH)/2, z*(d/2 + 1), 0, 0, s*0.42));
  }
  for(const x of [-1, 1]){
    for(const y of [baseH, h]) timber.push(box(9, 10, d + 12, x*(w/2 + 1), y, 0));
    timber.push(box(9, rise - 6, 9, x*(w/2 + 1), h + rise/2 - 4, 0)); timber.push(box(8, 8, d*0.52, x*(w/2 + 1), h + rise*0.45, 0));
    for(const s of [-1, 1]) timber.push(box(7, h - baseH, 7, x*(w/2 + 1), baseH + (h - baseH)/2, s*d*0.26, s*0.45));
  }
  // 屋根: 板を下から重ねて葺く(段ごとに色と長さが少し違う)
  const slope = Math.hypot(d/2 + over, rise*(d/2 + over)/(d/2)), ang = Math.atan2(rise, d/2), rows = 7, topY = h + rise;
  for(const s of [-1, 1]) for(let r=0;r<rows;r++){
    const n = 6;
    for(let i=0;i<n;i++){
      const len = (w + over*2)/n, k = (r + 0.5)/rows*slope, b = chipBox(len*0.985, 6, slope/rows*1.28, sd + r*2.3 + i*1.1 + s, 0.06);
      b.rotateX(s*(ang - 0.07)); b.translate((i + 0.5)/n*(w + over*2) - w/2 - over, topY + 5 - Math.sin(ang)*k + hash2(i + r*5, sd)*1.6, s*Math.cos(ang)*k); roof.push(b);
    }
  }
  timber.push(cyl(6, 6, w + over*2 + 8, 0, topY + 9, 0, 7, 0, Math.PI/2));
  for(const x of [-1, 1]) for(const s of [-1, 1]) timber.push(box(6, 9, slope, x*(w/2 + over), topY - Math.sin(ang)*slope/2 - 2, s*Math.cos(ang)*slope/2, s*ang));
  // 窓: 枠・十字の桟・張り出した棚と花・鎧戸
  const win = (x, y, z, ww, hh, f)=>{
    const o = f > 0 ? 1 : -1; pane.push(box(ww, hh, 3, x, y, z + o*2));
    for(const e of [-1, 1]){ timber.push(box(5, hh + 10, 7, x + e*(ww/2 + 2), y, z + o*3)); timber.push(box(ww + 14, 5, 8, x, y + e*(hh/2 + 2), z + o*3)); plank.push(box(ww*0.5, hh + 4, 3, x + e*(ww*0.78 + 4), y, z + o*3)); }
    timber.push(box(2.6, hh, 5, x, y, z + o*3)); timber.push(box(ww, 2.6, 5, x, y, z + o*3));
    if(!hs.snowy){ timber.push(box(ww + 12, 8, 11, x, y - hh/2 - 7, z + o*8)); for(let i=0;i<5;i++) leaf.push({ g:ball(4.4, x + (i - 2)*ww*0.22, y - hh/2 - 1, z + o*9), c:i % 2 ? 0x5c8a3a : [0xe05a5a, 0xf0c04a, 0xd88ad0][(i + (sd*3 | 0)) % 3] }); }
  };
  const wy = baseH + (h - baseH)*0.50;
  win(-w*0.33, wy, d/2 - 2, 30, 32, 1); win(w*0.34, wy, d/2 - 2, 30, 32, 1); win(-w*0.05, wy, -d/2 + 2, 30, 30, -1); win(w*0.32, wy, -d/2 + 2, 26, 30, -1);
  // 戸口: 扉・枠・ひさし・踏み石・脇の灯り
  const dx = w*0.06, dh = Math.min(92, h*0.64), fz = d/2 + 3;
  for(let i=0;i<4;i++) plank.push(box(9.4, dh, 4, dx - 15 + i*10, dh/2, fz)); for(const y of [dh*0.25, dh*0.72]) timber.push(box(38, 5, 3, dx, y, fz + 3)); timber.push(ball(2.6, dx + 13, dh*0.48, fz + 4));
  for(const e of [-1, 1]) timber.push(box(7, dh + 6, 9, dx + e*24, dh/2, fz)); timber.push(box(58, 8, 11, dx, dh + 5, fz));
  for(const e of [-1, 0, 1]) roof.push(chipBox(26, 4, 40, sd + e, 0.05).rotateX(0.42).translate(dx + e*25, dh + 22, fz + 18)); for(const e of [-1, 1]) timber.push(box(5, 30, 5, dx + e*32, dh + 6, fz + 14, -0.85));
  stone.push(chipBox(62, 9, 30, sd, 0.12).translate(dx, 3, fz + 16));
  timber.push(box(3, 3, 16, dx + 40, dh - 6, fz + 6)); pane.push(box(8, 12, 8, dx + 40, dh - 15, fz + 13)); timber.push(box(11, 3, 11, dx + 40, dh - 8, fz + 13));
  // 煙突
  const cx = w*0.28, cz = -d*0.14, ch = rise + 44; for(let i=0;i<5;i++) stone.push(chipBox(28 - i*0.8, ch/5*0.97, 28 - i*0.8, sd*2.1 + i, 0.10).translate(cx, h + ch*(i + 0.5)/5, cz)); stone.push(chipBox(36, 8, 36, sd, 0.08).translate(cx, h + ch, cz));

  const out = new THREE.Group(), put = (g, m)=>{ const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; out.add(o); return g; };
  const sg = put(mergeGeos(stone), kit.rockMat()); paintGeo(sg, C(0x6a6256), C(0x9c9382), 0, h, 0.35); cavityShade(sg, 0.3, 0.2); patchTint(sg, C(0x56703a), 0.35, sd, 0.03);
  const pg = put(mergeGeos(plaster), kit.wallPlaster()); paintGeo(pg, C([0xb9a581, 0xb8b09a, 0xc0a27c][(sd*7 | 0) % 3]), C([0xe6d6b2, 0xe2dccb, 0xe8cfa8][(sd*7 | 0) % 3]), baseH, h + rise, 0.22);
  const tg = put(mergeGeos(timber), kit.woodMat()); paintGeo(tg, C(0x3c2a1c), C(0x6a4a30), 0, h + rise, 0.3);
  const kg = put(mergeGeos(plank), kit.woodMat()); solid(kg, [0x3f6a5c, 0x7a3b30, 0x46587e, 0x8a6430][(sd*11 | 0) % 4], 0.25);
  const tone = [[0x6b3426, 0xa8583a], [0x4a4a52, 0x7c7c86], [0x5c4326, 0x94703f]][(sd*5 | 0) % 3], rg = mergeGeos(roof); put(rg, kit.woodMat()); paintGeo(rg, C(tone[0]), C(tone[1]), h - 20, topY, 0.4); if(hs.snowy) tintTop(rg, C(0xf1f6ff), h - 30, topY - 10, 1.6);
  const wg = put(mergeGeos(pane), windowMat()); solid(wg, 0xffd9a0, 0.1);
  if(leaf.length) put(mergeGeos(leaf.map(l=> solid(l.g, l.c, 0.2))), kit.clothMat());
  out.userData.chimney = new THREE.Vector3(cx, h + ch + 8, cz); out.userData.lamp = new THREE.Vector3(dx + 40, dh - 15, fz + 13);
  return out;
}

/* ---------------------------------------------------------------------
   置き物。kind → { rock/wood/cloth/pane:[色つきの形] }。正面は +z、原点は足元
   --------------------------------------------------------------------- */
const barrel = (x, z, s)=>{ const P = [[0, 0], [15, 0], [19, 18], [15, 38], [13, 38], [13, 35], [0, 35]].map(p=> new THREE.Vector2(p[0], p[1])), g = [solid(new THREE.LatheGeometry(P, 12), 0x7a5230)]; for(const y of [7, 30]) g.push(solid(new THREE.TorusGeometry(17.2, 1.3, 5, 16).rotateX(Math.PI/2).translate(0, y, 0), 0x3a3d42)); return g.map(q=> q.scale(s, s, s).translate(x, 0, z)); };
const crateBox = (x, y, z, s, r)=> [solid(box(s, s, s, 0, s/2, 0), 0x8a6238), ...[-1, 1].flatMap(e=> [solid(box(s*1.06, s*0.13, s*1.06, 0, s/2 + e*s*0.46, 0), 0x5a3c22), solid(box(s*0.13, s, s*1.06, e*s*0.47, s/2, 0), 0x5a3c22)])].map(g=> g.rotateY(r).translate(x, y, z));
const PROPS = {
  well(){ const rock = [], wood = []; for(let r=0;r<3;r++) for(let i=0;i<11;i++){ const a = (i + (r % 2)*0.5)/11*6.283; rock.push(chipBox(23, 14, 14, i*1.3 + r*2.1, 0.13).rotateY(Math.PI/2 - a).translate(Math.cos(a)*38, 7 + r*14, Math.sin(a)*38)); }
    const st = mergeGeos(rock); paintGeo(st, C(0x625b50), C(0xa29a8a), 0, 46, 0.4); cavityShade(st, 0.3, 0.2);
    for(const s of [-1, 1]) wood.push(solid(box(8, 104, 8, s*40, 52, 0), 0x5a3f28)); wood.push(solid(cyl(5, 5, 78, 0, 84, 0, 8, 0, Math.PI/2), 0x4a3422), solid(cyl(1, 1, 34, 0, 64, 0, 5), 0xb9a680), solid(cyl(8, 6.5, 14, 0, 42, 0, 10), 0x6a4a2c));
    for(const s of [-1, 1]) for(let r=0;r<3;r++) wood.push(solid(chipBox(104, 4, 20, r + s, 0.05).rotateX(s*0.66).translate(0, 126 - r*11, s*(8 + r*14)), r % 2 ? 0x8a4a32 : 0x9c5a3c));
    return { rock:[st], wood, pane:[], cloth:[solid(new THREE.CircleGeometry(33, 18).rotateX(-Math.PI/2).translate(0, 26, 0), 0x2f6a86)] }; },
  stall(){ const wood = [], cloth = []; wood.push(solid(box(120, 8, 44, 0, 44, 0), 0x8a6238), solid(box(116, 34, 4, 0, 23, 20), 0x6a4a2c), solid(box(112, 6, 26, 0, 58, -16), 0x7a5632)); for(const x of [-1, 1]) for(const z of [-1, 1]) wood.push(solid(box(6, z > 0 ? 108 : 124, 6, x*58, z > 0 ? 54 : 62, z*26), 0x5a3f28));
    for(let i=0;i<8;i++){ const c = i % 2 ? 0xf0e6cc : 0xb8382e; cloth.push(solid(box(17, 2.4, 78, -59.5 + i*17, 118, 6, 0.22), c, 0.1), solid(box(17, 14, 2, -59.5 + i*17, 103, 44), c, 0.1)); }
    const fruit = [0xd8452e, 0xe89a2a, 0x7fae3a, 0xc83a5a]; for(let b=0;b<4;b++){ wood.push(solid(box(26, 7, 26, -44 + b*29, 51, 4), 0xa07a48)); for(let i=0;i<9;i++) cloth.push(solid(ball(5, -52 + b*29 + (i % 3)*8, 57 + (i > 5 ? 3 : 0), -4 + ((i/3) | 0)*8), fruit[b], 0.2)); }
    for(let i=0;i<4;i++) cloth.push(solid(cyl(5, 7, 16, -40 + i*26, 69, -16, 9), [0x3f7fa8, 0xb98a3a, 0x7a4a9a, 0x3f9a6a][i])); return { wood, cloth }; },
  cart(){ const wood = [], wheel = (z)=>{ wood.push(solid(new THREE.TorusGeometry(24, 3.4, 6, 18).translate(0, 26, z), 0x4a3422)); for(let i=0;i<4;i++) wood.push(solid(new THREE.BoxGeometry(46, 3.4, 3.4).rotateZ(i*Math.PI/4).translate(0, 26, z), 0x6a4a2c)); }; wheel(30); wheel(-30);
    wood.push(solid(box(104, 6, 50, 0, 40, 0), 0x8a6238)); for(const s of [-1, 1]) wood.push(solid(box(104, 18, 4, 0, 52, s*25), 0x7a5632), solid(box(70, 4, 4, 80, 34, s*18, 0, 0, -0.12), 0x5a3f28)); wood.push(...crateBox(-26, 43, 0, 32, 0.2)); return { wood, cloth:[solid(ball(17, 14, 54, -6, 1, 0.85, 1), 0xb7a27a), solid(ball(15, 34, 53, 8, 1, 0.85, 1), 0xa8946c)] }; },
  hay(){ const cloth = [], b = (x, y, z, r)=> cloth.push(solid(cyl(24, 24, 44, 0, 0, 0, 16, Math.PI/2), 0xd0a83e, 0.45).rotateY(r).translate(x, y, z), solid(new THREE.TorusGeometry(24.4, 1.2, 4, 18), 0x8a6a2a).rotateY(r).translate(x, y, z)); b(-22, 24, 0, 0.1); b(28, 24, 6, -0.2); b(4, 65, 2, 0.05); return { cloth }; },
  barrels(){ return { wood:[...barrel(-16, 0, 1), ...barrel(20, 6, 0.9), ...crateBox(2, 0, -26, 30, 0.3)] }; },
  woodpile(){ const wood = []; for(let r=0;r<4;r++) for(let i=0;i<7 - r;i++) wood.push(solid(cyl(8, 8, 46 + hash2(i, r)*8, (i - (6 - r)/2)*16.5, 8 + r*14, 0, 8, Math.PI/2), hash2(r, i) > 0.5 ? 0x7a5834 : 0x5e4228), solid(new THREE.CircleGeometry(6.6, 8).translate((i - (6 - r)/2)*16.5, 8 + r*14, 27.5), 0xcaa570)); return { wood }; },
  lantern(){ return { wood:[solid(cyl(3.4, 4.6, 128, 0, 64, 0, 7), 0x4a3422), solid(box(34, 4, 4, 12, 122, 0), 0x4a3422), solid(box(14, 3, 14, 24, 113, 0), 0x2e3136), solid(box(12, 3, 12, 24, 95, 0), 0x2e3136)], pane:[solid(box(9.5, 15, 9.5, 24, 104, 0), 0xffd9a0)] }; },
  smithy(){ const rock = [], wood = []; for(let r=0;r<4;r++) for(let i=0;i<8;i++){ const a = (i + (r % 2)*0.5)/8*6.283; rock.push(chipBox(27 - r*2, 13, 15, i + r*3, 0.14).rotateY(Math.PI/2 - a).translate(-34 + Math.cos(a)*(30 - r*2), 7 + r*13, -10 + Math.sin(a)*(30 - r*2))); } const st = mergeGeos(rock); paintGeo(st, C(0x4a453e), C(0x8a8274), 0, 56, 0.4);
    wood.push(solid(cyl(15, 17, 26, 34, 13, 8, 12), 0x6a4a2c), solid(box(16, 8, 14, 34, 30, 8), 0x3d434c), solid(box(11, 8, 9, 34, 38, 8), 0x3d434c), solid(box(36, 11, 15, 34, 47, 8), 0x565e69), solid(new THREE.ConeGeometry(6.5, 18, 8).rotateZ(Math.PI/2).translate(8, 47, 8), 0x565e69)); for(const [x, z] of [[-76, -44], [76, -44], [-76, 48], [76, 48]]) wood.push(solid(box(8, z > 0 ? 112 : 130, 8, x, z > 0 ? 56 : 65, z), 0x5a3f28)); for(let i=0;i<7;i++) wood.push(solid(chipBox(25, 5, 118, i, 0.05).rotateX(0.19).translate(-75 + i*25, 126, 2), i % 2 ? 0x6e4a34 : 0x7e563c)); for(let i=0;i<3;i++) wood.push(solid(box(3, 40, 2, 50 + i*9, 86, -44), 0x9aa2ac));
    return { rock:[st], wood, pane:[solid(new THREE.CircleGeometry(24, 14).rotateX(-Math.PI/2).translate(-34, 50, -10), 0xff9a40)] }; },
  laundry(){ const wood = [], cloth = []; for(const s of [-1, 1]) wood.push(solid(box(5, 92, 5, s*52, 46, 0), 0x5a3f28)); wood.push(solid(box(106, 1.4, 1.4, 0, 88, 0), 0xc9b98a)); [[-34, 0xe8e0cc, 24, 38], [-6, 0x6a90b8, 22, 30], [20, 0xc85a4a, 20, 34], [40, 0xe8e0cc, 14, 24]].forEach(([x, c, w, h])=>{ const g = new THREE.PlaneGeometry(w, h, 5, 5), p = g.attributes.position; for(let i=0;i<p.count;i++) p.setZ(i, Math.sin(p.getX(i)*0.3 + x)*3*(0.5 - p.getY(i)/h)); g.computeVertexNormals(); cloth.push(solid(g.translate(x, 88 - h/2, 0), c, 0.08)); }); return { wood, cloth }; },
  bench(){ return { wood:[solid(box(74, 6, 20, 0, 24, 0), 0x8a6238), ...[-1, 1].map(s=> solid(box(8, 22, 18, s*28, 11, 0), 0x5a3f28))] }; },
  sign(){ return { wood:[solid(cyl(4, 5, 96, 0, 48, 0, 7), 0x5a3f28), solid(box(58, 17, 5, 10, 82, 3, 0, 0.12), 0xa07a48), solid(box(48, 15, 5, -8, 61, 3, 0, -0.16), 0x94703f)] }; },
};
/* 家と置き物を group へ足す(このあと bakeStatic がまとめる)。煙突・灯り・たき火の場所を覚えて返す */
export function buildVillage(group, world, kit){
  const chimneys = [], lamps = [], v0 = new THREE.Vector3();
  for(const v of (world.volcanoes || [])){
    const hs = v.house; if(!hs) continue;
    const g = buildHouse(hs, kit); g.position.set(hs.x, heightAt(hs.x, hs.y) - 8, hs.y);
    g.rotation.y = -hs.ang + (hs.face > 0 ? Math.PI : 0); group.add(g); g.updateMatrix();      // 長手を並びの向きへ、正面を通りへ
    chimneys.push(v0.copy(g.userData.chimney).applyMatrix4(g.matrix).clone()); lamps.push(v0.copy(g.userData.lamp).applyMatrix4(g.matrix).clone());
  }
  const mats = { rock:kit.rockMat, wood:kit.woodMat, cloth:kit.clothMat, pane:windowMat };
  for(const vl of exploreVillagePlaces()) for(const p of vl.props){
    if(p.kind === 'fire'){ kit.fire(p.x, p.y); continue; }
    const parts = PROPS[p.kind] && PROPS[p.kind](), g = new THREE.Group(); if(!parts) continue;
    for(const k in parts) if(parts[k].length){ const m = new THREE.Mesh(mergeGeos(parts[k]), mats[k]()); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.position.set(p.x, heightAt(p.x, p.y) - 3, p.y); g.rotation.y = -p.rot; group.add(g); g.updateMatrix();
    if(p.kind === 'lantern') lamps.push(new THREE.Vector3(24, 104, 0).applyMatrix4(g.matrix)); if(p.kind === 'smithy') lamps.push(new THREE.Vector3(-34, 62, -10).applyMatrix4(g.matrix));
  }
  return { chimneys, lamps };
}

/* ---------------------------------------------------------------------
   人。ずんぐりした頭巾の村人。部品の形は1つずつで、色は人ごとの服の色(tint=1 の頂点だけ染まる)
   --------------------------------------------------------------------- */
const SKIN = 0xe8b48c;
function tag(g, hex, tint, mottle){ solid(g, hex, mottle == null ? 0.08 : mottle); const n = g.attributes.position.count; g.setAttribute('aTint', new THREE.Float32BufferAttribute(new Float32Array(n).fill(tint ? 1 : 0), 1)); return g; }
function joinTagged(list){ const flat = list.map(g=> g.index ? g.toNonIndexed() : g), m = mergeGeos(flat), T = new Float32Array(m.attributes.position.count); let i = 0; for(const g of flat){ T.set(g.attributes.aTint.array, i); i += g.attributes.aTint.count; } m.setAttribute('aTint', new THREE.BufferAttribute(T, 1)); return m; }
const latheOf = (pts, n)=> new THREE.LatheGeometry(pts.map(p=> new THREE.Vector2(p[0], p[1])), n || 14);
const face = ()=> [tag(ball(13, 0, 12, 0, 1, 0.98, 0.95), SKIN), tag(ball(2.1, -4.8, 13, 11.4, 1, 1.35, 0.6), 0x2a1c14), tag(ball(2.1, 4.8, 13, 11.4, 1, 1.35, 0.6), 0x2a1c14), tag(ball(2.4, 0, 9.4, 12.8), 0xd8936c), tag(ball(2.2, -8.6, 8.6, 9.6, 1.2, 0.8, 0.5), 0xe88a78), tag(ball(2.2, 8.6, 8.6, 9.6, 1.2, 0.8, 0.5), 0xe88a78)];
const FOLK_GEO = {
  body:()=> joinTagged([tag(latheOf([[0, 5], [17, 5], [18, 8], [15.5, 22], [12.5, 36], [8.5, 46], [0, 48]]), 0xffffff, 1), tag(new THREE.TorusGeometry(15.2, 2, 6, 18).rotateX(Math.PI/2).translate(0, 24, 0), 0x4a2f1c), tag(box(5, 5, 3, 0, 24, 15.6), 0xb09048), tag(latheOf([[18.4, 7], [18.8, 10], [17.4, 12]]), 0x9c7a4c), tag(box(9, 8, 13, -7, 3, 3), 0x4a3020), tag(box(9, 8, 13, 7, 3, 3), 0x4a3020), tag(new THREE.TorusGeometry(9, 3.6, 7, 16).rotateX(Math.PI/2).translate(0, 45, 1), 0x9c7a4c)]),
  hood:()=> joinTagged([...face(), tag(new THREE.SphereGeometry(16, 14, 10, 0, Math.PI*2, 0, Math.PI*0.62).rotateX(-0.72).translate(0, 12.5, -1.5), 0xffffff, 1), tag(new THREE.ConeGeometry(7, 15, 9).rotateX(-1.25).translate(0, 21, -15), 0xffffff, 1)]),
  hat:()=> joinTagged([...face(), tag(new THREE.SphereGeometry(14, 14, 9, 0, Math.PI*2, 0, Math.PI*0.60).rotateX(-0.5).translate(0, 12, -1.2), 0x6a4426), tag(latheOf([[0, 27], [9, 26], [11, 20], [25, 17], [25.5, 18.4], [11, 22], [10, 28], [0, 30]], 18), 0xe0bd6c), tag(new THREE.TorusGeometry(11.2, 1.7, 5, 18).rotateX(Math.PI/2).translate(0, 21.4, 0), 0xffffff, 1)]),
  beard:()=> joinTagged([...face(), tag(new THREE.SphereGeometry(14.2, 14, 9, 0, Math.PI*2, 0, Math.PI*0.50).rotateX(-0.55).translate(0, 12.4, -1), 0xd9d4c8), tag(ball(9.5, 0, 1.6, 8, 1.05, 1.15, 0.7), 0xe4dfd2), tag(new THREE.TorusGeometry(13.4, 2, 5, 18).rotateX(Math.PI/2 - 0.12).translate(0, 18, 0), 0xffffff, 1)]),
  arm:()=> joinTagged([tag(latheOf([[0, 2], [5, 1], [6.4, -14], [6, -17], [0, -17]], 9), 0xffffff, 1), tag(ball(4.8, 0, -19.5, 0), SKIN)]),
  hammer:()=> joinTagged([tag(cyl(1.6, 1.8, 28, 0, -19.5, 10, 7, Math.PI/2), 0x7a5230), tag(box(9, 16, 9, 0, -19.5, 25), 0x6a727c)]),
  broom:()=> joinTagged([tag(cyl(1.5, 1.7, 62, 0, -26, 9, 7, 0.35), 0x9a7448), tag(new THREE.ConeGeometry(8, 20, 9).rotateX(0.35).translate(0, -58, -2), 0xd0a83e)]),
  spear:()=> joinTagged([tag(cyl(1.7, 1.7, 100, 0, -10, 7, 7), 0x6a4a2c), tag(new THREE.ConeGeometry(4.4, 17, 5).translate(0, 48, 7), 0xc3cbd4)]),
  basket:()=> joinTagged([tag(latheOf([[0, 0], [11, 0], [15, 19], [13, 19], [10, 3]], 12), 0xb98a4a, 0, 0.3), ...[0, 1, 2, 3, 4].map(i=> tag(ball(5.4, Math.cos(i*1.26)*7, 19, Math.sin(i*1.26)*7), [0xd8452e, 0x7fae3a, 0xe89a2a][i % 3]))]),
};
let folkMat = null;
function folkMaterial(){
  if(folkMat) return folkMat;
  folkMat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.86, metalness:0, envMapIntensity:ENV_INTENSITY*0.9, side:THREE.DoubleSide });
  folkMat.onBeforeCompile = (s)=>{ s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTint;')
    .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.xyz = mix(color.xyz, vColor.xyz, aTint);\n#endif'); };
  folkMat.userData.shared = true; return folkMat;
}
const HEAD_OF = { smith:'beard', guard:'hood', merchant:'hat', elder:'beard', farmer:'hat', child:'hood', villager:'hood', sweeper:'hat' };
const TOOL_OF = { smith:'hammer', guard:'spear', sweeper:'broom', farmer:'basket' };
const CLOTH = [0x4f7fae, 0xb4513e, 0x5f8f4e, 0xc08a34, 0x7d5a9c, 0x3f8f8a, 0xa8606c];

export function buildFolk(group, spots){
  clearFolk(); live = { sets:[], t:0 };
  for(const vl of exploreVillagePlaces()){
    if(!vl.folk.length) continue;
    const count = { body:vl.folk.length, arm:vl.folk.length*2 }, F = vl.folk.map((f, i)=>{ const head = HEAD_OF[f.role] || 'hood', tool = TOOL_OF[f.role] || null; count[head] = (count[head] || 0) + 1; if(tool) count[tool] = (count[tool] || 0) + 1; return { ...f, head, tool, i, s:(f.role === 'child' ? 0.74 : 1.06)*(0.95 + hash2(i, vl.x)*0.1), ph:hash2(i, 3.3)*9, yaw:f.rot, look:0 }; }); for(const f of F) f.now = { x:f.x, y:f.y, s:f.s };
    const g = new THREE.Group(), M = {}; for(const k in count){ const m = new THREE.InstancedMesh(FOLK_GEO[k](), folkMaterial(), count[k]); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.userData.n = 0; g.add(m); M[k] = m; }
    group.add(g); live.sets.push({ vl, F, M, g });
    // 色は変わらないので最初に1回だけ
    const tint = new THREE.Color(), at = {}; const paint = (k, c)=>{ at[k] = at[k] || 0; M[k].setColorAt(at[k]++, c); };
    F.forEach((f, i)=>{ tint.set(CLOTH[(i*3 + (vl.x | 0)) % CLOTH.length]); if(f.role === 'guard') tint.set(0x35557f); if(f.role === 'smith') tint.set(0x6a4a34); f.slot = {}; for(const k of ['body', f.head, f.tool].filter(Boolean)){ f.slot[k] = at[k] || 0; paint(k, tint); } f.slot.arm = at.arm || 0; paint('arm', tint); paint('arm', tint); });
  }
  // 煙突の煙と灯りのにじみ(どちらも点の集まり1つ=描画は1回ずつ)
  const N = spots.chimneys.length*7, sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N*3), 3)); sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N*4), 4));
  live.smoke = new THREE.Points(sg, new THREE.PointsMaterial({ size:95, map:softTex(), transparent:true, depthWrite:false, vertexColors:true })); live.smoke.frustumCulled = false; group.add(live.smoke);
  const lg = new THREE.BufferGeometry().setFromPoints(spots.lamps); live.glow = new THREE.Points(lg, new THREE.PointsMaterial({ size:110, map:softTex(), color:0xff9a3c, transparent:true, opacity:0.42, depthWrite:false, blending:THREE.AdditiveBlending, fog:false })); live.glow.frustumCulled = false; group.add(live.glow);
  live.chimneys = spots.chimneys;
}
let dotTex = null;
function softTex(){ if(dotTex) return dotTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.4, 'rgba(255,255,255,0.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); dotTex = new THREE.CanvasTexture(c); return dotTex; }

const _b = new THREE.Matrix4(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _o = new THREE.Matrix4();
const local = (x, y, z, rx, ry, rz)=> _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)), _s.set(1, 1, 1));
const turnTo = (a, b, k)=>{ let d = (b - a) % (Math.PI*2); if(d > Math.PI) d -= Math.PI*2; if(d < -Math.PI) d += Math.PI*2; return a + d*k; };
/* 毎コマ。cp=カメラの場所(x,y=地面 z=高さ)。yaw は地面の向き(+x が 0) */
export function updateFolk(t, cp){
  if(!live) return; const dt = Math.min(0.1, Math.max(0, t - live.t)); live.t = t; let near = false;
  for(const S of live.sets){
    const on = Math.hypot(S.vl.x - cp.x, S.vl.y - cp.y) < FOLK_FAR; S.g.visible = on; if(!on) continue; near = true;
    for(const f of S.F){
      let x = f.x, y = f.y, yaw = f.rot, step = 0; const w = t*1.0 + f.ph;
      if(f.to){      // 2点のあいだを行き来する(端で少し立ち止まる)
        const L = Math.hypot(f.to.x - f.x, f.to.y - f.y), v = f.role === 'child' ? 95 : 46, T = L/v + 3, u = (w % (T*2)), back = u > T, k = Math.min(1, Math.max(0, ((back ? u - T : u) - 1.5)*v/L)); step = k > 0 && k < 1 ? 1 : 0;
        const q = back ? 1 - k : k; x += (f.to.x - f.x)*q; y += (f.to.y - f.y)*q; yaw = Math.atan2(f.to.y - f.y, f.to.x - f.x) + (back ? Math.PI : 0);
      }else if(f.ring){ const a = w*1.25; x += Math.cos(a)*f.ring; y += Math.sin(a)*f.ring; yaw = a + Math.PI/2; step = 1; }
      f.now.x = x; f.now.y = y;
      f.yaw = turnTo(f.yaw, yaw, Math.min(1, dt*6)); yaw = f.yaw;
      const dx = cp.x - x, dy = cp.y - y, d = Math.hypot(dx, dy), see = d < LOOK_R; f.shown = d >= FOLK_NEAR; let look = see ? turnTo(0, Math.atan2(dy, dx) - yaw, 1) : Math.sin(w*0.5)*0.35; look = Math.max(-1.1, Math.min(1.1, look)); f.look += (look - f.look)*Math.min(1, dt*5);
      const run = f.role === 'child' ? 13 : 7.5, sw = Math.sin(w*run)*step, bob = step ? Math.abs(Math.cos(w*run))*3 : Math.sin(w*1.9)*0.5;
      // 腕の角度(左, 右)と体の傾き
      let aL = sw*0.75, aR = -sw*0.75, oL = 0.16, oR = -0.16, lean = step*0.06, nod = 0;
      if(f.role === 'smith'){ const u = (w*1.15) % 1, k = u < 0.55 ? u/0.55 : 1 - Math.min(1, (u - 0.55)/0.12); aR = -0.55 - 1.75*k*k; aL = -0.7; lean = 0.20 - 0.12*k; nod = 0.25; }
      else if(f.role === 'sweeper'){ aR = -0.75 + Math.sin(w*2.6)*0.28; aL = -0.95 + Math.sin(w*2.6)*0.28; oR = 0.1; oL = -0.25; lean = 0.10; nod = 0.2; }
      else if(f.role === 'guard' && !step){ aR = -0.35; oR = -0.30; }
      else if(f.role === 'merchant'){ const c = see ? 1 : 0; aR = -2.5*c - 0.4 + Math.sin(w*7)*0.22*c; oR = -0.25 - 0.25*c; aL = -0.5; }
      else if(!step){ const g = Math.max(0, Math.sin(w*0.9)); aR = -0.15 - g*(0.75 + Math.sin(w*6)*0.18); aL = -0.12 - Math.max(0, Math.sin(w*0.9 + 2.4))*0.6; nod = Math.sin(w*2.2)*0.05; }
      _b.compose(_p.set(x, heightAt(x, y) - 2 + bob*f.s, y), _q.setFromEuler(_e.set(0, Math.PI/2 - yaw, 0)), _s.setScalar(d < FOLK_NEAR ? 0.001 : f.s)); _b.multiply(local(0, 0, 0, lean, 0, sw*0.05));
      const put = (k, i)=> S.M[k].setMatrixAt(i, _o.multiplyMatrices(_b, _m));
      local(0, 0, 0); put('body', f.slot.body); local(0, 46, 1, nod, -f.look, 0); put(f.head, f.slot[f.head]);
      local(-11.5, 42, 0, aR, 0, oR); put('arm', f.slot.arm); if(f.tool && f.tool !== 'basket') put(f.tool, f.slot[f.tool]);
      local(11.5, 42, 0, aL, 0, oL); put('arm', f.slot.arm + 1); if(f.tool === 'basket'){ local(0, 22, -19, -0.08, 0, 0); put('basket', f.slot.basket); }
    }
    for(const k in S.M) S.M[k].instanceMatrix.needsUpdate = true;
  }
  live.smoke.visible = live.chimneys.some(c=> Math.hypot(c.x - cp.x, c.z - cp.y) < FOLK_FAR*2);
  if(live.smoke.visible){ const P = live.smoke.geometry.attributes.position, K = live.smoke.geometry.attributes.color; live.chimneys.forEach((c, i)=>{ for(let j=0;j<7;j++){ const u = (t*0.13 + j/7 + i*0.31) % 1, n = i*7 + j; P.setXYZ(n, c.x + u*90 + Math.sin(u*7 + i)*12*u, c.y + u*230, c.z + u*38 + Math.cos(u*6 + j)*10*u); const v = 0.86; K.setXYZW(n, v, v, v*1.02, 0.42*Math.min(1, u*6)*(1 - u)); } }); P.needsUpdate = K.needsUpdate = true; }
  live.glow.visible = near || live.smoke.visible; if(near) live.glow.material.opacity = 0.36 + 0.06*Math.sin(t*7.3) + 0.03*Math.sin(t*17.1);
}
export function clearFolk(){ live = null; }
/* 近くの村の人が今いる場所と大きさ(render.js が、人の向こうにいるモンスターや箱を隠すのに使う) */
export function villageFolk(){ return live ? live.sets.filter(S=> S.g.visible).flatMap(S=> S.F.filter(f=> f.shown).map(f=> f.now)) : []; }
