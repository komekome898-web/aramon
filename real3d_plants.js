/* =====================================================================
   リアルマップ: 木(広葉樹・針葉樹・ヤシ・枯れ木)の形と、葉の絵

   【作り方】葉は「葉の絵を貼った小さな板」をたくさん重ねる。立体の面だけで葉を作ると
   どうしても折り紙・三角形の積み木に見えるため(草・低木と同じ考え方)。
   ・板の法線は面の向きではなく「木の中心から外向き」にする。こうすると板の1枚1枚ではなく
     樹冠全体が1つの丸い塊として陰影を持つ
   ・板のすき間から向こうが抜けすぎないよう、内側に暗い芯を1つ入れてある。
     2Dのくり抜き(OBST_SHAPES)は中身の詰まった形なので、芯が無いと食い違う
   ・板は両面ぶんの三角形を持たせる(DoubleSideは裏で法線が反転して黒くなる)

   【幹と葉を1つの材質で描く】葉の絵の左下の角を「真っ白で抜けの無い所」にしてあり、
   幹・枝・芯のUVは全部そこを指す(solidUv)。描画命令は木の種類あたり今までと同じ。
   寸法の正は data.js の OBST_SHAPES。
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { hash2, mergeGeos } from './real3d_common.js';

const TEX = 512;
const SOLID = 0.10;          // 絵の左下の、抜けの無い角の広さ(0〜1)
const CARD_U0 = 0.14;        // 葉の絵が始まるu(左端は抜けの無い角と混ざらないよう空ける)

/* ---- 葉の絵(白〜灰の明暗だけ。色は頂点カラーで付ける) ---- */
const texCache = {};
export function foliageTexture(kind){
  if(texCache[kind]) return texCache[kind];
  const cv = document.createElement('canvas');
  cv.width = cv.height = TEX;
  const g = cv.getContext('2d');
  const W = TEX*(1 - CARD_U0), X0 = TEX*CARD_U0;
  const rnd = (i, j)=> hash2(i*1.73 + 5.1, j*2.31 - 3.7);
  const gray = (v)=>{ const k = Math.round(Math.max(0, Math.min(255, v))); return 'rgb('+k+','+k+','+k+')'; };
  // 先のとがった葉。中心の筋を境に片側を少し暗くする
  const leaf = (x, y, len, wid, rot, v)=>{
    g.save(); g.translate(x, y); g.rotate(rot);
    for(const s of [-1, 1]){
      g.fillStyle = gray(s < 0 ? v*0.84 : v);
      g.beginPath(); g.moveTo(0, 0);
      g.quadraticCurveTo(len*0.42, s*wid, len, 0);
      g.closePath(); g.fill();
    }
    g.restore();
  };
  if(kind === 'tree'){
    /* 小枝の先に葉が集まった房。奥の葉ほど暗く先に描き、手前ほど明るくする */
    const cx = X0 + W*0.5, cy = TEX*0.5, R = W*0.40;
    for(let i=0;i<150;i++){
      const t = i/150;
      const a = rnd(i,1)*Math.PI*2, r = R*Math.sqrt(rnd(i,2))*(1 - t*0.12);
      const x = cx + Math.cos(a)*r, y = cy + Math.sin(a)*r*0.92;
      leaf(x, y, TEX*(0.066 + rnd(i,3)*0.040), TEX*(0.020 + rnd(i,4)*0.010),
           a + (rnd(i,5)-0.5)*1.5, 140 + t*85 + rnd(i,6)*34);
    }
  }else if(kind === 'pine'){
    /* 針葉樹の枝(下端が幹側、上端が枝先)。細い葉が枝の両側へ斜めに生える */
    const cx = X0 + W*0.5;
    const twig = (x0, y0, x1, y1, n, len, seed)=>{
      g.strokeStyle = gray(120); g.lineWidth = TEX*0.010;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      const ba = Math.atan2(y1-y0, x1-x0);
      g.lineWidth = TEX*0.0085; g.lineCap = 'round';
      for(let i=0;i<n;i++){
        const t = i/n, x = x0+(x1-x0)*t, y = y0+(y1-y0)*t;
        for(const s of [-1,1]){
          const a = ba + s*(0.62 + rnd(i,seed)*0.42);
          const l = len*(1 - t*0.45)*(0.75 + rnd(i, seed+3)*0.45);
          g.strokeStyle = gray(135 + rnd(i, seed+s)*85 + t*32);
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a)*l, y + Math.sin(a)*l); g.stroke();
        }
      }
    };
    for(let k=0;k<6;k++){
      const y = TEX*(0.90 - k*0.135), l = W*(0.40 - k*0.045);
      for(const s of [-1,1]) twig(cx, y, cx + s*l, y - l*0.62, 26, TEX*0.066, k*7 + (s>0?1:2));
    }
    twig(cx, TEX*0.99, cx, TEX*0.05, 60, TEX*0.074, 91);
  }else{
    /* ヤシの葉(下端が付け根)。中軸の左右に細長い小葉が並ぶ */
    const cx = X0 + W*0.5;
    for(let i=0;i<54;i++){
      const t = i/54, y = TEX*(0.95 - t*0.89);
      const l = W*0.47*Math.pow(Math.sin(Math.PI*(0.13 + t*0.80)), 0.65);
      for(const s of [-1,1]){
        const rot = -Math.PI/2 + s*(1.12 - t*0.55 + (rnd(i,s+4)-0.5)*0.12);
        leaf(cx, y, l*(0.88 + rnd(i,s+8)*0.24), TEX*0.0115, rot, 168 + rnd(i,s+11)*80);
      }
    }
    g.strokeStyle = gray(225); g.lineWidth = TEX*0.014;
    g.beginPath(); g.moveTo(cx, TEX); g.lineTo(cx, TEX*0.05); g.stroke();
  }
  // 抜けの無い角。隣の葉がにじまないよう一度消してから塗る
  g.clearRect(0, TEX*(1-SOLID), X0*0.98, TEX*SOLID);
  g.fillStyle = '#fff';
  g.fillRect(0, TEX*(1-SOLID), TEX*SOLID, TEX*SOLID);
  // 透明な所のRGBが黒いままだと、縮小したとき葉の縁が黒くにじむ
  const img = g.getImageData(0, 0, TEX, TEX), d = img.data;
  for(let i=0;i<d.length;i+=4) if(d[i+3] === 0){ d[i] = d[i+1] = d[i+2] = 190; }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return (texCache[kind] = tex);
}

// 幹・枝・芯は絵の「抜けの無い角」を指す
export function solidUv(geo){
  const n = geo.attributes.position.count, uv = new Float32Array(n*2).fill(SOLID*0.4);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

/* 同じ場所の頂点の法線をそろえる。円柱の継ぎ目や、別々に作った面の境目の線を消す。 */
export function weldNormals(geo){
  const p = geo.attributes.position, n = geo.attributes.normal, map = new Map();
  const key = (i)=> Math.round(p.getX(i)*2000)+','+Math.round(p.getY(i)*2000)+','+Math.round(p.getZ(i)*2000);
  for(let i=0;i<p.count;i++){
    const k = key(i), v = map.get(k) || [0,0,0];
    v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i);
    map.set(k, v);
  }
  for(let i=0;i<p.count;i++){
    const v = map.get(key(i)), L = Math.hypot(v[0], v[1], v[2]) || 1;
    n.setXYZ(i, v[0]/L, v[1]/L, v[2]/L);
  }
  return geo;
}

/* 曲がった枝を1本の管で作る。pts=[[x,y,z],…] を通り、太さは r0→r1。 */
export function limbGeo(pts, r0, r1, seg){
  const curve = new THREE.CatmullRomCurve3(pts.map(p=> new THREE.Vector3(p[0], p[1], p[2])));
  const rows = Math.max(2, (pts.length-1)*2), sg = seg || 6;
  const g = new THREE.TubeGeometry(curve, rows, 1, sg, false);
  const p = g.attributes.position, c = new THREE.Vector3();
  for(let i=0;i<=rows;i++){
    curve.getPointAt(i/rows, c);
    const r = r0 + (r1 - r0)*(i/rows);
    for(let j=0;j<=sg;j++){
      const k = i*(sg+1) + j;
      p.setXYZ(k, c.x + (p.getX(k)-c.x)*r, c.y + (p.getY(k)-c.y)*r, c.z + (p.getZ(k)-c.z)*r);
    }
  }
  return g;
}

/* 葉の板をためて1つの形にする。 */
export class LeafCards {
  constructor(){ this.p = []; this.n = []; this.c = []; this.uv = []; }
  /* 帯を1本足す。pts=中心線の点(根元→先) side=横の向き(単位ベクトル) half=半幅
     nor(i)→法線 col(i)→THREE.Color。両面ぶんの三角形を作る。 */
  strip(pts, side, half, nor, col){
    const s = pts.length - 1;
    const vert = (i, sg)=>{
      const q = pts[i], N = nor(i), C = col(i);
      this.p.push(q[0] + side[0]*half*sg, q[1] + side[1]*half*sg, q[2] + side[2]*half*sg);
      this.n.push(N[0], N[1], N[2]);
      this.c.push(C.r, C.g, C.b);
      this.uv.push(CARD_U0 + (1 - CARD_U0)*(sg*0.5 + 0.5), i/s);
    };
    for(let i=0;i<s;i++){
      vert(i,-1); vert(i,1); vert(i+1,1);    vert(i,-1); vert(i+1,1); vert(i+1,-1);
      vert(i+1,1); vert(i,1); vert(i,-1);    vert(i+1,-1); vert(i+1,1); vert(i,-1);
    }
  }
  geo(){
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal',   new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color',    new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv',       new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}

const unit = (x, y, z)=>{ const L = Math.hypot(x, y, z) || 1; return [x/L, y/L, z/L]; };
const cross = (a, b)=> unit(a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]);

/* 広葉樹の樹冠。中心(0,cy,0)・横rx・縦ry の楕円の中に、葉の房を集めた塊をいくつか作る。
   1つの大きな丸にせず塊に分けると、塊のあいだに影が落ちて茂みの奥行きが出る。 */
export function crownGeo(seed, cy, rx, ry, clumps, lo, hi){
  const cards = new LeafCards(), cores = [];
  const cA = new THREE.Color();
  for(let b=0;b<clumps;b++){
    const a = seed*1.7 + b*2.399963, rr = Math.sqrt((b + 0.4)/clumps);
    const h = hash2(seed + b*1.3, b*2.7);
    const bx = Math.cos(a)*rx*rr*0.60, bz = Math.sin(a)*rx*rr*0.60;
    // 真ん中の塊ほど高く、外の塊ほど低い(傘の形)
    const by = cy + ry*(0.34 - rr*rr*0.52 + (h - 0.5)*0.40);
    const br = rx*(0.36 + h*0.12);
    const core = new THREE.IcosahedronGeometry(br*0.80, 1);
    core.scale(1, 0.80, 1); core.translate(bx, by, bz);
    solidUv(core);
    const cc = new Float32Array(core.attributes.position.count*3);
    for(let i=0;i<cc.length;i+=3){ cc[i] = lo.r*0.42; cc[i+1] = lo.g*0.42; cc[i+2] = lo.b*0.42; }
    core.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
    cores.push(core);
    const n = 13;
    for(let i=0;i<n;i++){
      // 塊の表面へ均等に散らす。真下はほとんど見えないので少なめ
      const y = 1 - (i + 0.5)/n*1.72, q = Math.sqrt(Math.max(0, 1 - y*y)), t = i*2.399963 + b*1.3 + seed;
      const d = [Math.cos(t)*q, y, Math.sin(t)*q];
      const px = bx + d[0]*br*0.86, py = by + d[1]*br*0.70, pz = bz + d[2]*br*0.86;
      const sz = br*(0.60 + hash2(i*3.1+b, seed)*0.26);
      // 板は表面に寝かせず、少し起こして重ねる(葉が外へ張り出す)
      const j = [hash2(i,b+seed)-0.5, hash2(i+7,b+seed)-0.5, hash2(i+13,b+seed)-0.5];
      const face = unit(d[0] + j[0]*1.1, d[1] + j[1]*1.1 + 0.25, d[2] + j[2]*1.1);
      const side = cross(face, [j[1]+0.01, 1, j[0]]), up = cross(side, face);
      const o = unit(px*0.9, (py - cy)/ry*rx*1.1 + 0.22*rx, pz*0.9);
      const nn = unit(o[0]*0.55 + d[0]*0.45, o[1]*0.55 + d[1]*0.45, o[2]*0.55 + d[2]*0.45);
      const k = 0.80 + hash2(i*1.9, b*3.1 + seed)*0.40;
      const top = Math.max(0, Math.min(1, (py - (cy - ry))/(ry*1.9)));
      cA.copy(lo).lerp(hi, top*0.75 + Math.max(0, d[1])*0.25).multiplyScalar(k);
      const c = cA.clone();
      cards.strip([[px-up[0]*sz, py-up[1]*sz, pz-up[2]*sz], [px+up[0]*sz, py+up[1]*sz, pz+up[2]*sz]],
                  side, sz, ()=>nn, ()=>c);
    }
  }
  return mergeGeos([...cores, cards.geo()]);
}

/* 針葉樹の1段。円錐(下の半径r・高さh・下端y0)の表面に沿って枝を垂らし、上の面に雪を乗せる。 */
export function pineTierGeo(seed, y0, r, h, lo, hi, snow, snowK){
  const cards = new LeafCards();
  const core = new THREE.ConeGeometry(r*0.50, h*0.96, 9, 1, true);
  core.translate(0, y0 + h*0.50, 0);
  solidUv(core);
  const n = core.attributes.position.count, cc = new Float32Array(n*3);
  for(let i=0;i<n;i++){ cc[i*3] = lo.r*0.36; cc[i*3+1] = lo.g*0.36; cc[i*3+2] = lo.b*0.36; }
  core.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
  const rings = [[0.00, 12], [0.17, 11], [0.35, 9], [0.54, 7]];
  rings.forEach(([f, cnt], ri)=>{
    for(let i=0;i<cnt;i++){
      const j = hash2(seed + i*1.9, ri*3.3 + y0), j2 = hash2(seed*2.1 + i*2.7, ri*1.7 + y0);
      const a = (i + (ri%2)*0.5 + (j-0.5)*0.5)/cnt*Math.PI*2 + seed;
      const ca = Math.cos(a), sa = Math.sin(a);
      const R = r*(1 - f)*(0.86 + j2*0.16);           // 輪郭(円錐)より外へは出さない
      const yb = y0 + h*f, y1 = yb + h*0.34;
      // 付け根は幹の近くの高い所。先へ向かって垂れ、先端だけ少し反る
      const pts = [[ca*R*0.08, y1, sa*R*0.08],
                   [ca*R*0.58, yb + h*0.15, sa*R*0.58],
                   [ca*R, yb + h*(j - 0.5)*0.05, sa*R]];
      const nn = unit(ca*0.72, 0.72, sa*0.72);
      const k = 0.78 + j2*0.44, sn = snowK*(j > 0.42 ? 0.45 + j*0.55 : 0.12);   // 雪の乗った枝と乗っていない枝を混ぜる
      const cR = lo.clone().multiplyScalar(k*0.75);
      const cM = lo.clone().lerp(hi, 0.6).multiplyScalar(k).lerp(snow, Math.min(0.92, sn));
      const cT = hi.clone().multiplyScalar(k).lerp(snow, Math.min(0.80, sn*0.62));
      cards.strip(pts, [-sa, 0, ca], R*(0.44 + f*0.24), ()=>nn, (q)=> q===0 ? cR : (q===1 ? cM : cT));
    }
  });
  return mergeGeos([core, cards.geo()]);
}

/* ヤシの葉の冠。付け根(tx,ty)から弧を描いて伸び、先が垂れる。上の葉ほど立ち、下の葉ほど垂れて枯れる。 */
export function palmCrownGeo(seed, tx, ty, count, reach, top, lo, hi, dead){
  const cards = new LeafCards();
  for(let i=0;i<count;i++){
    const f = i/count, a = seed + i*2.399963;
    const ca = Math.cos(a), sa = Math.sin(a);
    const len = reach*(0.84 + hash2(i*2.3, seed*1.9)*0.22);
    const rise = (top - ty)*(1.0 - f*1.05), fall = 0.16 + f*0.62;
    const pts = [], S = 5;
    for(let k=0;k<=S;k++){
      const t = k/S, d = len*(1 - Math.pow(1-t, 1.25)*1.0)*(1 - f*0.18);
      const y = ty + rise*Math.sin(Math.min(1, t*1.7)*Math.PI*0.5) - fall*t*t*len*0.95;
      pts.push([tx + ca*d, y, sa*d]);
    }
    const old = f > 0.80 ? 0.55 : 0;
    const k0 = 0.84 + hash2(i*3.7, seed)*0.32;
    // 葉は少しひねる。全部が水平だと横から見たとき線になって消える
    const tw = (hash2(i*5.1, seed+2) - 0.5)*0.9 + (i%2 ? 0.45 : -0.45);
    const side = unit(-sa*Math.cos(tw), Math.sin(tw), ca*Math.cos(tw));
    cards.strip(pts, side, len*0.25,
      (q)=> unit(ca*0.45*(q/S), 1 - 0.35*(q/S), sa*0.45*(q/S)),
      (q)=> lo.clone().lerp(hi, 0.25 + 0.75*(q/S)).multiplyScalar(k0*(1 - f*0.22)).lerp(dead, old));
  }
  return cards.geo();
}
