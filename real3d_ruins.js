/* =====================================================================
   リアルマップの遮蔽物のうち、人が作った物(崩れた石壁・遺跡の柱・丸太小屋)の形

   ・real3d_props.js の obstacleGeo() から呼ばれる。**半径1・高さh の枠に収める**
     (はみ出すと、その部分だけ奥のモンスターが透けて見える。最後に fitBounds() で合わせる)
   ・石や丸太を1つずつ積み、1つずつ色を変える。遠目に「箱」「棒」に見えないための一番の手
   ・s は形の作り分けの種(1種類につき4通り)。kit は real3d_props.js の部品と、その場の色
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { hash2, mergeGeos } from './real3d_common.js';

const C = (h)=> new THREE.Color(h);
const rnd = (s)=> (i, j)=> hash2(i*1.37 + s*3.1, (j || 0)*2.11 + s*1.7);
// 1つの部品を1色で塗る(kは明るさ)
function tint(g, col, k){
  const n = g.attributes.position.count, a = new Float32Array(n*3);
  for(let i=0;i<n;i++) a.set([col.r*k, col.g*k, col.b*k], i*3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/* 崩れた石壁: かどで折れたL字の壁。長いほうに窓が1つ、上は波打って崩れている */
function ruinwall(s, h, kit){
  const R = rnd(s), P = [], stone = kit.stone, T = 0.34;
  const flip = R(1, 1) > 0.5 ? -1 : 1;
  // 壁の上端の高さ。かど(0)がいちばん高く、先(1)へ向かって崩れる
  const topMain = (t)=> h*(1.0 - 0.52*Math.pow(t, 1.25) + 0.13*Math.sin(t*9 + s*2)*t);
  const topSide = (t)=> h*(0.98 - 0.62*t);
  const rows = 9, rh = h/rows;
  const wall = (len, per, top, put, win)=>{
    for(let c=0;c<rows;c++){
      const y = c*rh, off = (c%2) ? 0.5 : 0;
      for(let i=-1;i<per;i++){
        let a = (i + off)/per, b = a + 1/per; a = Math.max(0, a); b = Math.min(1, b);
        if(b - a < 0.03) continue;
        const m = (a + b)/2;
        if(y + rh*0.6 > top(m)) continue;
        if(win && m > 0.42 && m < 0.70 && c >= 3 && c <= 5) continue;          // 窓
        const w = (b - a)*len, g = kit.chipBox(w*0.965, rh*0.95, T*(0.90 + R(i, c)*0.22), s + c*3.1 + i*1.7, 0.055);
        g.rotateY((R(i + 9, c) - 0.5)*0.05); g.translate(m*len - len/2, y + rh/2, (R(i, c + 20) - 0.5)*0.04);
        P.push(put(tint(g, stone, 0.80 + R(i + 5, c)*0.42)));
      }
      // 目地の奥(すきまから向こうが透けないように)
      let e = 0; while(e < 1 && y + rh*0.6 <= top(e)) e += 0.05;
      if(e > 0.1){
        const seg = win && c >= 3 && c <= 5 ? [[0, 0.40], [0.72, e]] : [[0, e]];
        for(const [p, q] of seg) if(q - p > 0.05){ const g = new THREE.BoxGeometry((q - p)*len*0.98, rh, T*0.72); g.translate((p + q)/2*len - len/2, y + rh/2, 0); P.push(put(tint(g, stone, 0.42))); }
      }
    }
  };
  const L = 1.80, S = 0.98, zMain = -0.30;
  wall(L, 6, topMain, (g)=>{ g.translate(0, 0, zMain); return g; }, true);
  wall(S, 3, topSide, (g)=>{ g.rotateY(-Math.PI/2); g.translate(-L/2 + T/2, 0, zMain + T/2 + S/2 - 0.02); return g; }, false);
  // 窓のまぐさ・敷居・抱き石(明るい切り石)
  const wx = 0.56*L - L/2;
  for(const [w, hh, y] of [[0.74, rh*0.9, rh*6.45], [0.66, rh*0.42, rh*3.1]]){ if(y > topMain(0.56) + 0.05) continue; const g = kit.chipBox(w, hh, T*1.22, s*1.9 + y, 0.04); g.translate(wx, y, zMain); P.push(tint(g, stone, 1.32)); }
  // かどの大きな隅石
  for(let c=0;c<5;c++){ const g = kit.chipBox(T*(c%2 ? 1.28 : 1.06), h/5*0.96, T*(c%2 ? 1.06 : 1.28), s + c*5.1, 0.05); g.translate(-L/2 + T/2, h/5*(c + 0.5), zMain); P.push(tint(g, stone, 1.10 + R(c, 40)*0.22)); }
  // 折れた梁が1本、窓の上から斜めに落ちている
  const bm = kit.chipBox(1.15, 0.09, 0.10, s*7.7, 0.06); bm.rotateZ(-0.62); bm.translate(0.28, 0.52, zMain + T*0.5 + 0.22); P.push(tint(bm, kit.wood, 0.85));
  // ふもとに落ちた石
  for(let i=0;i<9;i++){ const a = R(i, 60)*3.1 + 0.05, r = 0.34 + R(i, 61)*0.52, k = 0.12 + R(i, 62)*0.15, g = kit.chipBox(k*1.5, k, k*1.2, s + i*4.1, 0.24); g.rotateY(R(i, 63)*3); g.rotateZ((R(i, 64) - 0.5)*0.6); g.translate(Math.cos(a)*r*0.9, k*0.42, zMain + 0.25 + Math.sin(a)*r); P.push(tint(g, stone, 0.78 + R(i, 65)*0.45)); }
  const g = mergeGeos(P);
  if(flip < 0) g.rotateY(Math.PI);
  return g;
}

/* 遺跡の柱: 3段の土台・縦溝の太い柱・柱頭と折れた梁。となりに折れた柱と転がった輪切り */
function ruinpillar(s, h, kit){
  const R = rnd(s), P = [], st = kit.stone;
  for(let k=0;k<3;k++){ const w = 1.62 - k*0.26, g = kit.chipBox(w, 0.13, w, s*1.7 + k*2.9, 0.025); g.rotateY((R(k, 2) - 0.5)*0.05); g.translate(0, 0.065 + k*0.13, 0); P.push(tint(g, st, 0.86 + k*0.10)); }
  const column = (r, H, x, z, y0, broken, tilt)=>{
    const drums = Math.max(2, Math.round(H/0.36)), dh = H/drums;
    for(let i=0;i<drums;i++){
      const t = i/drums, r0 = r*(1 - 0.13*t), last = broken && i === drums - 1;
      const g = kit.ribbed(new THREE.CylinderGeometry(r*(1 - 0.13*(t + 1/drums)), r0, dh*0.985, 28, 1), 14, 0.075), p = g.attributes.position;
      if(last) for(let k=0;k<p.count;k++) if(p.getY(k) > 0) p.setY(k, p.getY(k) - (p.getX(k)/r*0.5 + 0.5)*dh*0.9 - R(Math.round(p.getX(k)*20), 7)*0.06);
      g.computeVertexNormals(); g.rotateY((R(i, 3) - 0.5)*0.22); g.translate((R(i, 4) - 0.5)*0.02, y0 + dh*(i + 0.5), (R(i, 5) - 0.5)*0.02);
      if(tilt) g.rotateZ(tilt);
      g.translate(x, 0, z); P.push(tint(g, st, 0.84 + R(i, 6)*0.32));
    }
  };
  const y0 = 0.39, H = h - y0 - 0.42;
  const foot = new THREE.CylinderGeometry(0.37, 0.41, 0.10, 24); foot.translate(0, y0 + 0.05, 0); P.push(tint(foot, st, 1.12));
  column(0.33, H, 0, 0, y0 + 0.10, false);
  // 柱頭(受け皿 + 四角い板)と、その上に残った梁の切れはし
  const cap = new THREE.CylinderGeometry(0.44, 0.29, 0.13, 24); cap.translate(0, y0 + H + 0.14, 0); P.push(tint(cap, st, 1.14));
  const ab = kit.chipBox(0.94, 0.09, 0.94, s*3.3, 0.03); ab.translate(0, y0 + H + 0.24, 0); P.push(tint(ab, st, 1.06));
  const lin = kit.chipBox(0.98, 0.20, 0.52, s*4.9, 0.09); lin.rotateY(0.10); lin.rotateZ(0.05); lin.translate(0.04, h - 0.10, 0); P.push(tint(lin, st, 0.92));
  // 折れた柱(となり)。土台の外に自分の台を持つ
  const a = R(3, 3)*6.28, x = Math.cos(a)*0.70, z = Math.sin(a)*0.70, pb = kit.chipBox(0.50, 0.14, 0.50, s*6.1, 0.05); pb.translate(x, 0.07, z); P.push(tint(pb, st, 0.92));
  column(0.20, 0.62 + R(4, 4)*0.35, x, z, 0.14, true, 0);
  // 転がった輪切りとかけら
  for(let i=0;i<3;i++){ const b = a + 1.7 + i*1.35, g = kit.ribbed(new THREE.CylinderGeometry(0.17, 0.18, 0.26, 24, 1), 12, 0.07); g.rotateZ(Math.PI/2 + (R(i, 8) - 0.5)*0.35); g.rotateY(R(i, 9)*3); g.translate(Math.cos(b)*0.80, 0.16, Math.sin(b)*0.80); P.push(tint(g, st, 0.86 + R(i, 10)*0.25)); }
  // 柱に巻きつく蔓の葉(密林だけ。その場の草の色)
  if(kit.vines) for(let i=0;i<90;i++){
    const t = R(i, 11), w = 7*t + s + (R(i, 14) - 0.5)*1.1, r = 0.34*(1 - 0.10*t), k = 0.045 + R(i, 12)*0.05, g = new THREE.CircleGeometry(k, 5);
    g.scale(1, 1.35, 1); g.rotateX(-0.55 - R(i, 15)*0.5); g.rotateY(-w + Math.PI/2); g.translate(Math.cos(w)*r, y0 + 0.08 + t*H*0.92 + (R(i, 16) - 0.5)*0.16, Math.sin(w)*r); P.push(tint(g, kit.leaf, 0.7 + R(i, 13)*0.7));
  }
  return mergeGeos(P);
}

/* 丸太小屋: 丸太を組んだ壁・板戸・明かりの窓・厚い雪(その場の高地の色)をのせた切妻屋根・石の煙突 */
function hut(s, h, kit){
  const R = rnd(s), P = [], wood = kit.wood, W = 0.78, D = 0.58, wallH = 0.82, n = 7, r = wallH/n/2;
  const log = (len, x, y, z, alongZ, k)=>{ const g = new THREE.CylinderGeometry(r*1.04, r*1.08, len, 9); g.rotateZ(Math.PI/2); if(alongZ) g.rotateY(Math.PI/2); g.translate(x, y, z); P.push(tint(g, wood, k));
    for(const e of [-1, 1]){ const c = new THREE.CircleGeometry(r*0.92, 9); c.rotateY(e*Math.PI/2); c.translate(e*(len/2 + 0.004), 0, 0); if(alongZ) c.rotateY(Math.PI/2); c.translate(x, y, z); P.push(tint(c, C(0xc9a46c), 0.8)); } };
  for(let i=0;i<n;i++){ const y = r + i*r*2; for(const e of [-1, 1]){ log(W*2 + 0.20, 0, y, e*D, false, 0.82 + R(i, e + 3)*0.4); log(D*2 + 0.20, e*W, y + r*0.9 > wallH ? y : y + r*0.35, 0, true, 0.78 + R(i, e + 7)*0.4); } }
  const core = new THREE.BoxGeometry(W*2, wallH, D*2); core.translate(0, wallH/2, 0); P.push(tint(core, wood, 0.32));
  // 妻壁(三角)は板を縦に並べる
  const peak = h - 0.16, slope = (x)=> wallH + (peak - wallH)*(1 - Math.abs(x)/(W + 0.12));
  for(const e of [-1, 1]) for(let i=0;i<9;i++){ const x = (i - 4)/4.5*W, y = slope(x) - 0.03; if(y - wallH < 0.04) continue; const g = kit.chipBox(W*2/9*0.94, y - wallH + 0.04, 0.05, s + i*2.3 + e, 0.03); g.translate(x, (y + wallH)/2, e*D); P.push(tint(g, wood, 0.72 + R(i, 30 + e)*0.4)); }
  // 戸と窓。窓は灯りの色、桟は十字
  const front = D + r + 0.03, dx = -0.30, bx = (w, hh, d, x, y, z, c, k)=>{ const g = kit.chipBox(w, hh, d, s*2.2 + x*9 + y*5, 0.02); g.translate(x, y, z); P.push(tint(g, c, k)); };
  for(let i=0;i<4;i++) bx(0.085, 0.62, 0.04, dx - 0.135 + i*0.09, 0.33, front, wood, 0.55 + R(i, 50)*0.2);
  bx(0.45, 0.07, 0.07, dx, 0.68, front, wood, 1.15); for(const e of [-1, 1]) bx(0.06, 0.68, 0.07, dx + e*0.21, 0.34, front, wood, 1.10);
  bx(0.03, 0.03, 0.05, dx + 0.12, 0.34, front + 0.03, C(0xd8b060), 1);
  for(const [x, z, ry] of [[0.36, front, 0], [W + r + 0.03, 0, Math.PI/2]]){
    const put = (g, c, k)=>{ g.rotateY(ry); g.translate(x, 0.47, z); P.push(tint(g, c, k)); };
    put(new THREE.BoxGeometry(0.30, 0.27, 0.03), C(0xffc45e), 1.35);
    for(const e of [-1, 1]){ put(new THREE.BoxGeometry(0.38, 0.045, 0.06).translate(0, e*0.15, 0), wood, 1.1); put(new THREE.BoxGeometry(0.045, 0.32, 0.06).translate(e*0.17, 0, 0), wood, 1.1); }
    put(new THREE.BoxGeometry(0.30, 0.024, 0.045), wood, 0.9); put(new THREE.BoxGeometry(0.024, 0.27, 0.045), wood, 0.9);
  }
  // 屋根: 板の上に、ふちが丸くたれた厚い雪
  const ang = Math.atan2(peak - wallH, W + 0.12), len = Math.hypot(peak - wallH, W + 0.12) + 0.10;
  for(const e of [-1, 1]){
    const side = (g, c, k)=>{ g.rotateZ(-e*ang); g.translate(e*(W + 0.16)/2, (peak + wallH)/2 - 0.03, 0); P.push(tint(g, c, k)); };
    for(let i=0;i<8;i++) side(kit.chipBox(len, 0.045, D*2.36/8*0.93, s + i*3 + e, 0.02).translate(0, 0, (i - 3.5)*D*2.36/8), wood, 0.62 + R(i, 70 + e)*0.35);
    const sn = new THREE.BoxGeometry(len*0.97, 0.10, D*2.28, 10, 2, 12), p = sn.attributes.position;
    for(let i=0;i<p.count;i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ex = Math.max(Math.abs(x)/(len*0.485), Math.abs(z)/(D*1.14)); p.setY(i, y > 0.01 ? 0.075 - 0.075*Math.pow(ex, 8) + (hash2(Math.round(x*9) + s, Math.round(z*9)) - 0.5)*0.030 : y*0.5); }
    sn.computeVertexNormals(); side(sn.translate(0, 0.05, 0), kit.cover, 1.0);
    // 軒先のつらら
    if(kit.snowy) for(let i=0;i<9;i++){ const L = 0.07 + R(i, 80 + e)*0.13, g = new THREE.ConeGeometry(0.018, L, 5); g.rotateX(Math.PI); g.translate(e*(W + 0.17), wallH - 0.07 - L/2, (i - 4)*D*0.26 + (R(i, 82) - 0.5)*0.06); P.push(tint(g, C(0xbfe2f5), 1.05)); }
  }
  // 石の煙突
  for(let c=0;c<5;c++) for(let i=0;i<2;i++){ const g = kit.chipBox(c%2 ? 0.13 : 0.26, 0.115, c%2 ? 0.26 : 0.13, s + c*2.7 + i, 0.05); g.translate(0.42 + (c%2 ? (i - 0.5)*0.13 : 0), h - 0.62 + c*0.12, -0.22 + (c%2 ? 0 : (i - 0.5)*0.13)); P.push(tint(g, kit.stone, 0.8 + R(c, i + 90)*0.4)); }
  const cs = new THREE.CylinderGeometry(0.16, 0.19, 0.05, 10); cs.translate(0.42, h - 0.025, -0.22); P.push(tint(cs, kit.cover, 1));
  // 土台の石と、足元の薪・吹きだまり
  for(let i=0;i<16;i++){ const a = i/16*6.283, k = 0.10 + R(i, 95)*0.05, g = kit.chipBox(k*1.7, k, k*1.3, s + i*1.9, 0.18), q = Math.max(Math.abs(Math.cos(a))/(W + 0.05), Math.abs(Math.sin(a))/(D + 0.07)); g.rotateY(-a); g.translate(Math.cos(a)/q, k*0.3, Math.sin(a)/q); P.push(tint(g, kit.stone, 0.8 + R(i, 96)*0.35)); }
  for(let i=0;i<6;i++){ const g = new THREE.CylinderGeometry(0.042, 0.045, 0.34, 7); g.rotateX(Math.PI/2); g.translate(-W - 0.13 + (i%3)*0.0 - (i < 3 ? 0 : 0.0), 0.05 + (i%3)*0.085, -0.24 + (i < 3 ? 0 : 0.36)); P.push(tint(g, wood, 0.9 + R(i, 97)*0.4)); }
  return mergeGeos(P);
}

const BUILD = { ruinwall, ruinpillar, hut };
export const isRuin = (flavor)=> !!BUILD[flavor];
/* kit: chipBox / ribbed / fitBounds / shade / moss(real3d_props.js の部品) と stone / wood / leaf / cover の色 */
export function ruinGeo(flavor, s, h, kit){
  const g = BUILD[flavor](s, h, kit);
  kit.fitBounds(g, 1.00, 0, h);
  return g;
}
