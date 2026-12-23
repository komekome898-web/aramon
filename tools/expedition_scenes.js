/* 遠征の6つの行き先の景色(ゲームには読み込まない)。
   焼くのは tools/explore_bake.mjs --only expedition。出力は images/expedition/<EXPEDITIONS の id>.webp。
   行き先を1つ足すときは、data.js の EXPEDITIONS と、下の SCENES へ1つずつ足して焼き直す。
   横長(2.5:1)の1枚で、遠征中の札では進み具合に合わせて左から右へ送る。手前の下はマスモンが歩くので大きな物を置かない。 */
import * as THREE from '../vendor/three.module.min.js';
import { begin, rnd, jit, std, M, G, box, cyl, tor, lathe, slab, rock, smoothRock, tex } from './training_items.js';
const PI = Math.PI, C = (c)=> new THREE.Color(c);
const matte = (c, o)=> std(c, { roughness:.95, envMapIntensity:.22, ...o });
const glow = (c)=> new THREE.MeshBasicMaterial({ color:c, toneMapped:false, side:THREE.DoubleSide });
const wave = (x, z)=> Math.sin(x*.31 + 1.3)*Math.cos(z*.27) + .5*Math.sin(x*.83 - z*.6) + .25*Math.sin(x*1.9 + z*1.4) + .12*Math.sin(x*4.1 - z*3.3);

function stage(){
  const g = G();
  g.put = (o, x = 0, y = 0, z = 0, ry = 0, s = 1)=>{ const h = G(o); h.position.set(x, y, z); h.rotation.y = ry; h.scale.setScalar(s); h.traverse(q=>{ if(q.isMesh && !q.material.isMeshBasicMaterial) q.castShadow = q.receiveShadow = true; }); g.add(h); return h; };
  return g;
}
/* 空。stops=[位置, 色] を上から、cloud=雲の色と数 */
function sky(g, stops, cloud, draw){
  g.add(M(new THREE.PlaneGeometry(150, 60), new THREE.MeshBasicMaterial({ toneMapped:false, fog:false, map:tex(2048, 820, (c, w, h)=>{
    const q = c.createLinearGradient(0, 0, 0, h); stops.forEach(([t, k])=> q.addColorStop(t, k)); c.fillStyle = q; c.fillRect(0, 0, w, h);
    if(draw) draw(c, w, h);
    if(cloud) for(let i=0;i<cloud.n;i++){ const x = rnd()*w, y = h*(cloud.y + rnd()*cloud.h), n = 16 + rnd()*22; for(let k=0;k<n;k++){ const X = x + (k - n/2)*17 + jit(12), Y = y - Math.sin(k/n*PI)*(14 + rnd()*30), r = 16 + rnd()*30, e = c.createRadialGradient(X, Y - r*.2, 0, X, Y, r); e.addColorStop(0, `rgba(${cloud.c},${cloud.a})`); e.addColorStop(1, `rgba(${cloud.c},0)`); c.fillStyle = e; c.fillRect(X - r, Y - r, r*2, r*2); } }
  }) }), 0, 14, -62));
}
/* 起伏のある面。height(x,z) と color(x,z,y) で作る */
function land(g, w, d, cx, cz, nx, nz, height, color, o){
  const p = new THREE.PlaneGeometry(w, d, nx, nz); p.rotateX(-PI/2); p.translate(cx, 0, cz); const a = p.attributes.position, col = [];
  for(let i=0;i<a.count;i++){ const x = a.getX(i), z = a.getZ(i), y = height(x, z); a.setY(i, y); const c = color(x, z, y); col.push(c.r, c.g, c.b); }
  p.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); p.computeVertexNormals(); const m = M(p, matte(0xffffff, { vertexColors:true, ...o })); m.receiveShadow = m.castShadow = true; g.add(m); return m;
}
/* とがった尾根(遠くの山) */
const crag = (x, z, k = 1)=> { let y = 0, a = 1, f = .085*k; for(let i=0;i<6;i++){ y += a*(1 - Math.abs(Math.sin(x*f + i*2.1 + Math.sin(z*f*1.3 + i)*1.4)))*(.6 + .4*Math.cos(z*f + i)); a *= .52; f *= 2.05; } return y; };
function peaks(g, z, h, low, high, snow){
  land(g, 130, 16, 0, z, 260, 34, (x, Z)=>{ const t = 1 - Math.min(1, Math.abs(Z - z)/8); return crag(x, Z)*h*t*.62 - .6; },
    (x, Z, y)=> C(low).lerp(C(high), Math.min(1, Math.max(0, y/h))).lerp(C(snow || high), snow && y > h*.62 + wave(x*2, Z)*.25 ? .85 : 0).multiplyScalar(.9 + rnd()*.16));
}
function tufts(g, n, w, z0, z1, pick, cols, lean = 0, tall = .4, ground = ()=> 0){
  const b = new THREE.ConeGeometry(.02, tall, 3); b.translate(0, tall/2, 0); const I = new THREE.InstancedMesh(b, matte(0xffffff), n), o = new THREE.Object3D(); let k = 0;
  for(let i=0;i<n;i++){ const x = jit(w), z = z0 + rnd()*(z1 - z0); if(pick && !pick(x, z)) continue; o.position.set(x, ground(x, z), z); o.rotation.set(jit(.3), rnd()*6, lean + jit(.25), 'ZYX'); o.scale.setScalar(.6 + rnd()*.8); o.updateMatrix(); I.setMatrixAt(k, o.matrix); I.setColorAt(k++, C(cols[(rnd()*cols.length) | 0]).multiplyScalar(.8 + rnd()*.35)); }
  I.count = k; I.receiveShadow = true; g.add(I);
}
function sun(g, c, k, x, y, z, up, down, amb){
  const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left:-20, right:20, top:16, bottom:-12, near:1, far:70 }); l.shadow.bias = -.0006; l.shadow.normalBias = .04; g.add(l, new THREE.HemisphereLight(up, down, amb));
}
const lamp = (g, c, k, x, y, z, d, sh)=>{ const l = new THREE.PointLight(c, k, d, 1.6); l.position.set(x, y, z); if(sh){ l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.004; } g.add(l); };
/* 光のにじみ(加算の丸)。w,h で縦横を変えると光の帯にもなる */
const halo = (g, c, x, y, z, w, h = w, a = 1, rz = 0)=>{ const m = M(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color:c, transparent:true, opacity:a, blending:THREE.AdditiveBlending, depthWrite:false, fog:false, toneMapped:false, map:tex(128, 128, (q)=>{ const e = q.createRadialGradient(64, 64, 0, 64, 64, 64); e.addColorStop(0, '#fff'); e.addColorStop(.35, 'rgba(255,255,255,.35)'); e.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = e; q.fillRect(0, 0, 128, 128); }) }), x, y, z, 0, 0, rz); g.add(m); };
const beam = (a, b, r, m, n = 8)=>{ const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = M(cyl(r, r, A.distanceTo(B), n), m); o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return o; };
const line = (pts, r, m)=> M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=> new THREE.Vector3(...p))), 40, r, 6), m);
const boulder = (r, c)=>{ const q = smoothRock(r, .11), p = q.attributes.position, col = []; for(let i=0;i<p.count;i++){ const k = C(c).multiplyScalar(.82 + .16*wave(p.getX(i)*5/r, p.getY(i)*6/r) + (p.getY(i) > r*.35 ? .14 : 0)); col.push(k.r, k.g, k.b); } q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return M(q, matte(0xffffff, { vertexColors:true }), 0, 0, 0, 0, rnd()*6, 0); };

const SCENES = {
  /* 石切り場: 段々に切り出した岩壁、木の起重機、石を積んだ荷車 */
  quarry(g){
    sky(g, [[0, '#4a86b8'], [.4, '#9cc3d6'], [.6, '#f1dcb0'], [1, '#f3dfb4']], { n:13, y:.18, h:.3, c:'255,246,226', a:.30 });
    peaks(g, -42, 10, 0xb39a78, 0xcbb490);
    const wall = [0xc9ad82, 0xb8996d, 0xd6bd95, 0xa88a60];
    const L = (x, z)=> Math.max(0, Math.min(5, Math.floor((-z - 5 + wave(x*.8, 0)*1.6 + Math.abs(x)*.16)/2.1)));
    for(let k=0;k<5;k++) for(let i=0;i<34;i++){ const w = 1.5 + rnd()*1.1, x = -26 + i*1.55 + jit(.2), h = 1.55, z = -7.4 - k*2.3 + wave(x*.8, k)*1.1 - Math.max(0, 3 - Math.abs(x + 1)*.4)*1.0;
      g.put(M(slab(w, h, 2.6, .07), matte(wall[(rnd()*4) | 0])), x, h*(k + .5) - .12 + jit(.04), z, jit(.05)); if(rnd() > .55) g.put(M(box(w*.96, .04, .05), matte(0x7d6440)), x, h*(k + .32) , z + 1.33); }
    land(g, 60, 26, 0, 0, 200, 90, (x, z)=> wave(x, z)*.08, (x, z)=> C(0xd2b687).lerp(C(0xb4925f), .5 + .4*wave(x*1.7, z*1.9)).multiplyScalar(.92 + rnd()*.14));
    for(const [x, z, r] of [[-11, -3.5, 1.2], [-12.8, -2.2, .8], [12.2, -4, 1.4], [14, -2, .8], [7.8, -5, .7], [-4.4, -5.2, .55]]) g.put(boulder(r, 0xc2a276), x, r*.45, z);
    for(let i=0;i<90;i++) g.put(M(rock(.06 + rnd()*.13, .3, 1), matte(wall[i%4])), jit(15), .05, -4.6 + rnd()*7);
    // 切り出した石の山
    const cut = (x, y, z, r = 0)=> g.put(M(slab(1.25, .72, .9, .05), matte(0xe0cba6)), x, y, z, r); [[0, .36, 0], [1.35, .36, .1], [2.7, .36, 0], [.7, 1.08, 0], [2.05, 1.08, .05], [1.4, 1.8, 0]].forEach(([a, b, c])=> cut(4.6 + a, b, -3.3 + c, jit(.06)));
    // 起重機
    const w = matte(0x7a5230), w2 = matte(0x94683e), rp = matte(0xcaa66c), cr = G(beam([0, 0, 0], [0, 6.4, 0], .17, w), beam([0, 1.2, 0], [4.6, 6.6, .4], .13, w2), beam([0, 6.3, 0], [4.6, 6.6, .4], .03, rp), beam([-1.4, 0, .9], [0, 3, 0], .1, w2), beam([-1.4, 0, -.9], [0, 3, 0], .1, w2), beam([1.3, 0, -1], [0, 3, 0], .1, w2), beam([4.6, 6.6, .4], [4.6, 3.3, .4], .03, rp), M(cyl(.42, .42, .8, 20), w2, 0, 1.0, .35, PI/2), M(slab(1.2, .7, .9, .05), matte(0xe0cba6), 4.6, 2.75, .4), M(tor(.24, .05), matte(0x3b4048), 4.6, 6.5, .4));
    for(const s of [-1, 1]) cr.add(beam([4.6, 3.3, .4], [4.6 + s*.6, 2.4, .4], .025, rp)); g.put(cr, -8.4, 0, -3.6, .12);
    // 荷車
    const ca = G(M(slab(2.4, .14, 1.4, .04), w2, 0, .82, 0), M(slab(2.4, .5, .1, .03), w, 0, 1.1, .68), M(slab(2.4, .5, .1, .03), w, 0, 1.1, -.68), beam([1.2, .8, .4], [2.7, .35, .3], .05, w), beam([1.2, .8, -.4], [2.7, .35, -.3], .05, w)); for(const z of [-.85, .85]){ ca.add(M(tor(.56, .07), w, -.2, .58, z)); for(let k=0;k<4;k++) ca.add(M(cyl(.035, .035, 1.1, 6), w2, -.2, .58, z, 0, 0, k*PI/4)); }
    for(let i=0;i<7;i++) ca.add(M(rock(.3, .2, 1), matte(wall[i%4]), -.9 + (i%4)*.55, 1.15 + (i > 3 ? .3 : 0), jit(.3))); g.put(ca, 10.4, 0, -1.4, -.25);
    // つるはしと足場
    for(const [x, z, r] of [[3.4, -2.3, .5], [-3.4, -3.6, -.4]]){ const p = G(beam([0, 0, 0], [0, 1.5, 0], .05, w2), M(new THREE.TorusGeometry(.75, .06, 8, 20, 1.5), std(0x68707c, { metalness:.8, roughness:.4 }), 0, .78, 0, 0, 0, PI/2 - .75)); p.rotation.z = r; g.put(p, x, 0, z, .3); }
    for(let i=0;i<4;i++){ g.put(beam([0, 0, 0], [0, 4.4, 0], .08, w), -1.4 + i*1.3, 0, -5.4); } for(const y of [1.6, 3.2]) g.put(M(box(4.6, .1, .9), w2), .55, y, -5.6);
    sun(g, 0xffe2b0, 3.7, -11, 10, 7, 0xa8c4e8, 0xb08a58, .9);
  },
  /* 風鳴りの丘: 風車の立つ草の丘。草も旗も右へなびく */
  ridge(g){
    sky(g, [[0, '#2f78c2'], [.45, '#86bfe6'], [.68, '#dff0f6'], [1, '#e4f3f4']], { n:22, y:.14, h:.42, c:'255,255,255', a:.36 });
    peaks(g, -46, 9, 0x86a5b8, 0xb2c8d4, 0xf2f8fb);
    const hill = (x, z)=> z > -2.5 ? wave(x, z)*.07 : (-2.5 - z)*.13*(1.1 + Math.sin(x*.16 + z*.1 + .6)) + wave(x, z)*.12, gc = [0x7fae4c, 0x93bd55, 0x6a9a42, 0xaec866];
    land(g, 90, 46, 0, -17, 240, 120, hill, (x, z)=> C(0x6f9c44).lerp(C(0xa7c463), .5 + .45*wave(x*.8, z*.9)).lerp(C(0xcdb98a), Math.max(0, 1 - Math.abs(z - .6 - Math.sin(x*.3)*.5)/1.0)*.8).multiplyScalar(.92 + rnd()*.14));
    tufts(g, 26000, 24, -14, 7, (x, z)=> Math.abs(z - .6 - Math.sin(x*.3)*.5) > .85, gc, -.62, .5, hill);
    const mill = (s)=>{ const q = G(M(lathe([[1.15, 0], [1.0, 1.2], [.72, 4.2], [.78, 4.3], [.70, 4.45]], 28), matte(0xf0e8d8)), M(new THREE.ConeGeometry(.95, 1.1, 28), matte(0xb5482f), 0, 4.95, 0), M(box(.6, 1.1, .1), matte(0x6a4527), 0, .55, 1.08), M(cyl(.12, .12, .8, 14), matte(0x6a4527), 0, 4.2, .95, PI/2)); for(const y of [1.9, 3.0]) q.add(M(box(.36, .5, .1), matte(0x42607a), 0, y, .90 - (y - 1.9)*.09));
      for(let k=0;k<4;k++){ const b = G(M(box(.10, 3.1, .08), matte(0x6a4527), 0, 1.55, 0), M(box(.62, 2.3, .03), matte(0xfffaf0), .36, 1.85, 0)); for(let i=0;i<6;i++) b.add(M(box(.66, .04, .06), matte(0x6a4527), .36, .75 + i*.44, .02)); b.rotation.z = k*PI/2 + s; b.position.set(0, 4.2, 1.32); q.add(b); } return q; };
    for(const [x, z, s, a] of [[-7.6, -6.5, 1.0, .5], [5.4, -10.5, .95, .2], [13.2, -7.5, .9, .8], [-15.5, -13, .9, 1.1]]) g.put(mill(a), x, hill(x, z) - .1, z, .1 - x*.012, s);
    for(const [x, z, r] of [[-3.0, -4, .6], [9.2, -3.4, .8], [10.2, -2.9, .45], [-12.8, -3.3, .9]]) g.put(boulder(r, 0x9aa09a), x, hill(x, z) + r*.35, z);
    // 吹き流しと花
    for(const [x, z, c] of [[1.2, -3.8, 0xe2564a], [-11, -5, 0xf0b63a], [8.2, -5.4, 0x3f86d8]]){ const p = G(M(cyl(.05, .06, 3.4, 10), matte(0xefe6d4), 0, 1.7, 0)), f = new THREE.PlaneGeometry(1.7, .5, 20, 3), a = f.attributes.position; for(let i=0;i<a.count;i++){ const t = (a.getX(i) + .85)/1.7; a.setXYZ(i, a.getX(i) + .87, a.getY(i)*(1 - t*.55) + Math.sin(t*7)*.10*t, Math.sin(t*9)*.16*t); } f.computeVertexNormals(); p.add(M(f, matte(c), 0, 3.05, 0)); g.put(p, x, hill(x, z), z); }
    for(let i=0;i<340;i++){ const x = jit(16), z = -6 + rnd()*8.6; if(Math.abs(z - .6 - Math.sin(x*.3)*.5) < .9) continue; g.add(M(new THREE.IcosahedronGeometry(.045 + rnd()*.03, 1), matte([0xffffff, 0xffe06a, 0xf6a6c8][i%3]), x + .22, hill(x, z) + .36, z)); }
    sun(g, 0xfff3d6, 3.6, -9, 13, 9, 0xb6d6f4, 0x6c8a48, 1.0);
  },
  /* 忘れられた書庫: 天井まで届く棚、窓の光、ろうそく、崩れた本の山 */
  library(g){
    const dk = matte(0x4a2f1f), md = matte(0x6a442b), st = matte(0x6e6678), gold = std(0xd9a94a, { metalness:.8, roughness:.35 });
    for(let x=-16;x<16;x++) for(let z=-5;z<6;z++) g.put(M(box(1.02, .2, 1.02), matte([0x5a5262, 0x665d6d, 0x4f4858][(rnd()*3) | 0], { roughness:.55 })), x*1.05 + (z&1)*.5, -.1 + jit(.012), z*1.05);
    g.put(M(box(44, 16, .5), matte(0x3c3444)), 0, 7, -7);
    const bc = [0x8a2f2f, 0x2f5a78, 0x3c6b46, 0xb08a3a, 0x5b3a78, 0x9a5a2c, 0x35405e, 0xa8a08c].map(C), bg = slab(1, 1, 1, .12), N = 3600, B = new THREE.InstancedMesh(bg, matte(0xffffff, { roughness:.7 }), N), o = new THREE.Object3D(); let n = 0;
    const book = (x, y, z, w, h, d, rz = 0, ry = 0, rx = 0)=>{ if(n >= N) return; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(w, h, d); o.updateMatrix(); B.setMatrixAt(n, o.matrix); B.setColorAt(n++, bc[(rnd()*8) | 0].clone().multiplyScalar(.7 + rnd()*.5)); };
    const shelf = (cx, w, z)=>{ g.put(M(box(w, 11, .2), matte(0x2c1c14)), cx, 5.5, z - .5); for(const s of [-1, 1]) g.put(M(slab(.36, 11, 1.2, .05), md), cx + s*w/2, 5.5, z); for(let k=0;k<9;k++){ const y = .35 + k*1.18; g.put(M(box(w, .11, 1.1), md), cx, y, z); let x = cx - w/2 + .3; while(x < cx + w/2 - .35){ const t = .10 + rnd()*.13, h = .66 + rnd()*.3; if(rnd() > .10) book(x + t/2, y + .06 + h/2, z + .05 + jit(.05), t, h, .7, rnd() > .92 ? -.2 : 0); else x += rnd()*.3; x += t + .012; } } g.put(M(slab(w + .7, .4, 1.4, .08), md), cx, 11, z); };
    for(const [x, w] of [[-14.6, 4.6], [-9.2, 4.6], [-3.8, 4.6], [6.0, 4.6], [11.4, 4.6], [16.6, 4.4]]) shelf(x, w, -5.6);
    // 中央の高い窓
    const wx = 1.1, sh = new THREE.Shape(); sh.moveTo(-1.5, 0); sh.lineTo(1.5, 0); sh.lineTo(1.5, 5.4); sh.absarc(0, 5.4, 1.5, 0, PI); sh.lineTo(-1.5, 0);
    g.add(M(new THREE.ShapeGeometry(sh, 24), new THREE.MeshBasicMaterial({ color:0xdfeaff, toneMapped:false }), wx, 2.1, -6.6)); for(let i=-1;i<2;i++) g.put(M(box(.09, 6.9, .16), dk), wx + i*.75, 5.4, -6.5); for(let i=0;i<7;i++) g.put(M(box(3, .08, .16), dk), wx, 2.2 + i*.98, -6.5); for(const s of [-1, 1]) g.put(M(cyl(.28, .32, 9, 20), st), wx + s*1.85, 4.5, -6.1); g.put(M(new THREE.TorusGeometry(1.75, .24, 10, 30, PI), st), wx, 7.5, -6.2);
    for(let i=0;i<4;i++) halo(g, 0xbcd2ff, wx - 1.0 + i*.75 - 1.8, 3.2, -3.5 + i*.3, 1.3, 13, .22, -.42); halo(g, 0xcfe0ff, wx, 5.4, -6.0, 9, 13, .35);
    // はしご
    const la = G(); for(const s of [-1, 1]) la.add(beam([s*.32, 0, 1.4], [s*.32, 8, 0], .055, md)); for(let i=1;i<15;i++) la.add(beam([-.32, i*.54, 1.4 - i*.0945], [.32, i*.54, 1.4 - i*.0945], .035, md)); g.put(la, 8.2, 0, -4.7);
    // 机と開いた本・ろうそく・本の山
    const candle = (x, y, z, h = .4)=>{ g.put(M(cyl(.07, .08, h, 14), matte(0xf4e8cc)), x, y + h/2, z); g.put(M(cyl(.15, .17, .05, 18), gold), x, y + .02, z); const f = M(new THREE.SphereGeometry(.05, 12, 10), glow(0xffe09a), x, y + h + .09, z); f.scale.y = 1.9; g.add(f); halo(g, 0xff9a3c, x, y + h + .1, z + .1, 1.5, 1.5, .75); };
    g.put(M(slab(3.6, .16, 1.5, .05), md), -6.4, 1.32, -2.6); for(const [x, z] of [[-7.9, -3.1], [-4.9, -3.1], [-7.9, -2.1], [-4.9, -2.1]]) g.put(M(lathe([[.09, 0], [.13, .2], [.08, .5], [.14, .9], [.10, 1.26]], 14), dk), x, 0, z);
    for(const s of [-1, 1]){ const p = new THREE.PlaneGeometry(.62, .8, 12, 1), a = p.attributes.position; for(let i=0;i<a.count;i++) a.setZ(i, Math.sin((a.getX(i)*s + .31)/.62*PI)*.08); p.computeVertexNormals(); g.put(M(p, matte(0xf7ecd0, { emissive:0xffd98a, emissiveIntensity:.35 }), s*.31, 0, 0, -PI/2 + .25), -6.3, 1.50, -2.4); } halo(g, 0xffe7a8, -6.3, 1.9, -2.2, 3, 2.4, .6);
    candle(-7.5, 1.40, -2.7); candle(-5.1, 1.40, -2.9, .28); for(let i=0;i<6;i++) book(-5.4 + jit(.05), 1.46 + i*.13, -2.4, .62, .12, .8, 0, jit(.4));
    const pile = (cx, cz, k, r)=>{ for(let i=0;i<k;i++){ const q = i/k, a = rnd()*PI*2, R = r*(1 - q)*Math.sqrt(rnd()); book(cx + Math.cos(a)*R, .08 + q*r*.72, cz + Math.sin(a)*R*.7, .55 + rnd()*.25, .10 + rnd()*.09, .75, jit(.32), rnd()*6, jit(.25)); } }; pile(4.0, -3.4, 90, 1.7); pile(12.4, -3.2, 120, 2.0); pile(-11.6, -3.2, 110, 1.9); pile(-1.2, -4.2, 26, .7);
    for(const [x, z, k] of [[2.0, -2.8, 7], [9.8, -2.6, 10], [-9.2, -2.4, 6], [-2.8, -3.3, 9], [14.8, -2.2, 8]]) for(let i=0;i<k;i++) book(x + jit(.07), .08 + i*.15, z + jit(.05), .62, .14, .82, 0, jit(.5));
    candle(2.0, 1.12, -2.8, .3); candle(9.8, 1.6, -2.6, .34); candle(-2.8, 1.42, -3.3, .3); B.count = n; B.castShadow = B.receiveShadow = true; g.add(B);
    for(let i=0;i<130;i++) halo(g, 0xffe6b0, -7 + jit(9) + 6, 1 + rnd()*7, -4 + rnd()*4, .10 + rnd()*.09, undefined, .8);
    lamp(g, 0xff9a48, 34, -6.2, 2.7, -1.6, 13, true); lamp(g, 0xff9a48, 24, 9.4, 2.7, -1.6, 12, true); lamp(g, 0xff9a48, 16, 2.0, 2.2, -1.9, 9); lamp(g, 0xff9a48, 14, -2.8, 2.4, -2.4, 9); lamp(g, 0xffb066, 20, -13, 4, 0, 14); lamp(g, 0xa8c4ff, 80, wx, 6.5, -3.6, 18); g.add(new THREE.HemisphereLight(0x7c88b8, 0x4a3a34, 1.15));
  },
  /* 火口の縁: 溶岩の湖と噴煙、割れ目の赤い光 */
  crater(g){
    sky(g, [[0, '#1c1220'], [.35, '#4a1f22'], [.58, '#a8401c'], [.72, '#f08a34'], [1, '#ffb45a']], { n:20, y:.06, h:.4, c:'58,30,34', a:.42 }, (c, w, h)=>{ for(let i=0;i<70;i++){ const t = i/70, x = w*.61 + Math.sin(t*5)*30 + t*150, y = h*(.52 - t*.55), r = 34 + t*130, e = c.createRadialGradient(x + jit(30), y, 0, x, y, r); e.addColorStop(0, `rgba(${160 - t*110 | 0},${74 - t*40 | 0},${48 - t*8 | 0},.42)`); e.addColorStop(1, 'rgba(40,20,24,0)'); c.fillStyle = e; c.fillRect(x - r, y - r, r*2, r*2); } });
    // 奥の火山
    land(g, 46, 24, 16, -46, 180, 80, (x, z)=>{ const r = Math.hypot(x - 16, (z + 46)*1.3); return Math.max(-1, r < 3.6 ? 11.2 - (3.6 - r)*.6 : 14.6 - r*.95) + crag(x*3, z*3)*.35; }, (x, z, y)=>{ const a = Math.atan2(z + 46, x - 16), v = Math.pow(Math.max(0, Math.sin(a*5 + y*.35 + Math.sin(y)*.4)), 26); return C(0x3a2226).lerp(C(0xff5a10), z > -46 ? v*.95 : 0).multiplyScalar(.85 + rnd()*.3); }, { emissive:0x260a06 });
    halo(g, 0xff6a1c, 16, 11.5, -44, 20, 15, .85); peaks(g, -52, 8, 0x3a1f24, 0x5a2c2a);
    // 溶岩の湖
    g.add(M(new THREE.PlaneGeometry(110, 34), new THREE.MeshBasicMaterial({ toneMapped:false, map:tex(2048, 700, (c, w, h)=>{ c.fillStyle = '#ff8a1e'; c.fillRect(0, 0, w, h); for(let i=0;i<900;i++){ const x = rnd()*w, y = rnd()*h, r = 14 + rnd()*46; c.fillStyle = ['#ffd257', '#ff6a10', '#d93a08', '#5a1608', '#36100a', '#36100a'][(rnd()*6) | 0]; c.globalAlpha = .75; c.beginPath(); for(let k=0;k<9;k++){ const a = k/9*PI*2, q = r*(.6 + rnd()*.6); c.lineTo(x + Math.cos(a)*q*1.9, y + Math.sin(a)*q*.5); } c.fill(); } }) }), 0, -.55, -24, -PI/2));
    const edge = (x)=> -5.4 + wave(x*.7, 3)*1.0, crack = (x, z)=> Math.pow(Math.max(0, 1 - Math.abs(Math.sin(x*.62 + Math.sin(z*.9 + x*.2)*1.2)*Math.cos(z*.7 - Math.sin(x*.5)))*7), 2);
    land(g, 60, 16, 0, 1.6, 420, 130, (x, z)=> z < edge(x) ? -1.4 : wave(x*1.3, z*1.4)*.09 + Math.max(0, .5 - Math.abs(z - edge(x) - .5))*.8 - crack(x, z)*.12, (x, z)=> C(0x4a3634).lerp(C(0x2c2022), .5 + .5*wave(x*2, z*2)).multiplyScalar(.85 + rnd()*.3));
    { const p = new THREE.PlaneGeometry(60, 9, 420, 90); p.rotateX(-PI/2); p.translate(0, 0, -.6); const a = p.attributes.position, col = []; for(let i=0;i<a.count;i++){ const x = a.getX(i), z = a.getZ(i), k = z < edge(x) + .6 ? 0 : crack(x, z); a.setY(i, wave(x*1.3, z*1.4)*.09 + .012); const q = C(0xff3a00).lerp(C(0xffd060), k); col.push(q.r*k, q.g*k, q.b*k); } p.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.add(M(p, new THREE.MeshBasicMaterial({ vertexColors:true, blending:THREE.AdditiveBlending, transparent:true, depthWrite:false, toneMapped:false }))); }
    // 六角の岩柱と岩
    const bas = [0x4a3b3c, 0x3c3032, 0x5a4846]; for(const [cx, n, H] of [[-12.4, 26, 4.4], [12.8, 24, 3.6], [-5.6, 12, 1.7], [6.0, 11, 1.4]]) for(let i=0;i<n;i++){ const x = cx + jit(n*.085), z = -4.4 + jit(.9), h = H*(.35 + rnd()*.65)*(1 - Math.abs(x - cx)/(n*.12)); if(h > .2) g.put(M(cyl(.34, .36, h, 6), matte(bas[i%3], { roughness:.7 })), x, h/2 - .1, z, rnd()); }
    for(const [x, z, r] of [[-8.6, -2.8, .8], [-3.4, -3.6, .5], [8.8, -2.8, .7], [3.4, -4.0, .5], [16, -2, 1.0]]) g.put(boulder(r, 0x4c3c3c), x, r*.4, z);
    // 砕いた赤い石と道具
    for(let i=0;i<20;i++){ const x = 1.2 + jit(.9), z = -3.3 + jit(.6); g.put(M(rock(.12 + rnd()*.16, .25, 1), std(i%3 ? 0x8a2a14 : 0xff6a1c, { emissive:i%3 ? 0x5a1206 : 0xff4a08, emissiveIntensity:.8, roughness:.5 })), x, .12 + (i%5)*.07, z); }
    for(let i=0;i<150;i++) halo(g, i%3 ? 0xff7a1c : 0xffd070, jit(15), rnd()*8, -7 + rnd()*7, .08 + rnd()*.16, undefined, .95); for(const x of [-16, -8, 0, 8, 16]) halo(g, 0xff4a10, x, .4, -9, 15, 6, .5);
    for(const x of [-13, -4, 5, 14]) lamp(g, 0xff5a18, 90, x, 1.6, -7.6, 15); sun(g, 0xff9a5a, 1.7, 10, 7, -9, 0xb08088, 0x5a2414, 1.0); lamp(g, 0xffb888, 40, 0, 6, 8, 24);
  },
  /* 巡礼の道: 夕日の一本道。石灯籠・道標・小さな橋・遠くの寺 */
  trail(g){
    sky(g, [[0, '#3a4a86'], [.35, '#8a6f9c'], [.55, '#f0956a'], [.68, '#ffcf83'], [1, '#ffe0a4']], { n:16, y:.16, h:.36, c:'255,206,168', a:.28 }, (c, w, h)=>{ const x = w*.36, y = h*.60, e = c.createRadialGradient(x, y, 0, x, y, 330); e.addColorStop(0, '#fffbe6'); e.addColorStop(.09, '#fff2c0'); e.addColorStop(.13, 'rgba(255,220,140,.6)'); e.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = e; c.fillRect(0, 0, w, h); });
    peaks(g, -48, 13, 0x7a5f80, 0xa87c8c, 0xffd9c0);
    const path = (x)=> .5 + Math.sin(x*.24)*.5, riv = (x)=> Math.abs(x - 7.2) < 1.7 ? (1 - Math.pow((x - 7.2)/1.7, 2))*.95 : 0, H = (x, z)=> wave(x, z)*.07 + Math.max(0, -4 - z)*.10*(1 + Math.sin(x*.2 + 2)) - riv(x + z*.12);
    land(g, 90, 44, 0, -16, 420, 150, H, (x, z)=>{ const d = Math.abs(z - path(x)), k = Math.max(0, Math.min(1, 1.5 - d)); return C(0x7c8a3e).lerp(C(0xb79a4c), .5 + .45*wave(x*.9, z)).lerp(C(0xd2ad7a), k*.9).lerp(C(0x8a7458), riv(x + z*.12)).multiplyScalar(.92 + rnd()*.15); });
    tufts(g, 22000, 24, -12, 6, (x, z)=> Math.abs(z - path(x)) > 1.2 && riv(x + z*.12) < .05, [0x8c9a42, 0xb29a48, 0x6f843a, 0xc8a854], -.12, .38, H);
    g.add(M(new THREE.PlaneGeometry(4, 34), std(0x5f86a0, { metalness:.55, roughness:.08, envMapIntensity:1.4 }), 8.6, -.52, -12, -PI/2, 0, 0));
    // 敷石
    for(let i=0;i<150;i++){ const x = -20 + i*.27; if(riv(x + path(x)*.12) > .02) continue; g.put(M(cyl(.18 + rnd()*.16, .22 + rnd()*.16, .08, 7), matte([0xb9a890, 0xa6957f, 0xc8b89e][i%3])), x + jit(.1), .05 + wave(x, path(x))*.07, path(x) + jit(.75), rnd()*6); }
    // 石灯籠
    const gs = matte(0xa79f96), lan = ()=> G(M(cyl(.42, .48, .2, 6), gs, 0, .1, 0), M(cyl(.17, .22, 1.2, 12), gs, 0, .8, 0), M(cyl(.44, .22, .22, 6), gs, 0, 1.5, 0), M(cyl(.25, .25, .42, 6), glow(0xffc268), 0, 1.82, 0), ...[0, 1, 2, 3, 4, 5].map(k=> M(box(.09, .44, .09), gs, Math.cos(k*PI/3)*.31, 1.82, Math.sin(k*PI/3)*.31)), M(new THREE.ConeGeometry(.66, .4, 6), gs, 0, 2.24, 0), M(new THREE.SphereGeometry(.1, 12, 10), gs, 0, 2.5, 0));
    for(const [x, z] of [[-13.4, -2.1], [-7.4, -1.9], [-1.4, -1.7], [4.2, -1.9], [11.6, -1.9]]){ g.put(lan(), x, H(x, z), z, .3); halo(g, 0xffa848, x, H(x, z) + 1.85, z + .5, 2.4, 2.4, .6); lamp(g, 0xffa040, 5, x, 2.0, z + .7, 5); }
    // 橋
    const w = matte(0xa8432f), wd = matte(0x8a5c38), br = G(); for(let i=0;i<15;i++){ const t = i/14, x = -2.3 + t*4.6, y = Math.sin(t*PI)*.5; br.add(M(box(.34, .1, 2.2), wd, x, y + .12, 0, 0, 0, Math.cos(t*PI)*.32)); } for(const z of [-1.1, 1.1]){ br.add(line([[-2.5, .85, z], [-1.2, 1.22, z], [0, 1.36, z], [1.2, 1.22, z], [2.5, .85, z]], .07, w)); for(let i=0;i<6;i++){ const t = i/5; br.add(M(cyl(.08, .08, 1.0, 10), w, -2.3 + t*4.6, Math.sin(t*PI)*.5 + .45, z)); } } g.put(br, 7.1, -.02, path(7.1));
    // 道標・祠・門
    const post = G(M(cyl(.08, .1, 1.9, 10), wd, 0, .95, 0), M(slab(1.2, .3, .08, .04), wd, .25, 1.55, .08), M(slab(1.0, .28, .08, .04), wd, -.2, 1.18, .08)); g.put(post, -4.4, 0, -1.8, .2);
    const gate = G(); for(const s of [-1, 1]) gate.add(M(cyl(.17, .21, 4.0, 18), w, s*1.6, 2.0, 0)); gate.add(M(box(4.9, .28, .34), w, 0, 4.05, 0), M(box(5.2, .16, .44), matte(0x2f2a30), 0, 4.26, 0), M(box(3.7, .22, .24), w, 0, 3.3, 0)); g.put(gate, -10.4, .05, -3.2, .55);
    for(const [x, z, n] of [[2.0, -2.6, 5], [-15.6, -1.4, 4], [14.4, -2.4, 5]]){ let y = H(x, z); for(let i=0;i<n;i++){ const r = .42 - i*.06, q = M(smoothRock(r, .10), gs); q.scale.y = .55; g.put(q, x + jit(.04), y + r*.45, z, rnd()*6); y += r*.95; } }
    // 遠くの寺と階段
    const te = G(); for(let k=0;k<3;k++){ const s = 1 - k*.22; te.add(M(box(3.4*s, 1.2, 2.6*s), matte(0x8c4a3c), 0, 1 + k*1.75, 0), M(new THREE.ConeGeometry(3.3*s, .9, 4), matte(0x3d3448), 0, 2.0 + k*1.75, 0, 0, PI/4)); for(let i=-1;i<2;i++) te.add(M(box(.36*s, .6*s, .1), glow(0xffc878), i*.9*s, 1 + k*1.75, 1.32*s)); } te.add(M(cyl(.05, .08, 1.6, 8), matte(0xd9a94a), 0, 6.6, 0)); g.put(te, 14.5, H(14.5, -26) - .5, -26, -.3, 1.35);
    const lf = [0xd8642e, 0xf0973a, 0xb8432a]; for(const [x, z, s] of [[-17.5, -7, 1.2], [-3.2, -8, 1.0], [3.4, -10, 1.1], [17, -6, 1.2], [10.6, -9, .9]]){ g.put(M(cyl(.12, .24, 2.4, 10), matte(0x5a3b28)), x, H(x, z) + 1.1*s, z, 0, s); const I = new THREE.InstancedMesh(new THREE.CircleGeometry(.12, 5), matte(0xffffff, { emissive:0x3a1206 }), 2600), o = new THREE.Object3D(); for(let i=0;i<2600;i++){ const q = i%9, a = rnd()*PI*2, u = rnd()*2 - 1, c = Math.sqrt(1 - u*u), R = (.62 + (q%3)*.10)*s; o.position.set(x + Math.cos(q*2.4)*q*.12*s + Math.cos(a)*c*R, H(x, z) + (2.4 + (q%4)*.42)*s + u*R, z + Math.sin(q*2.4)*q*.1*s + Math.sin(a)*c*R); o.rotation.set(rnd()*3, a, rnd()*3); o.updateMatrix(); I.setMatrixAt(i, o.matrix); I.setColorAt(i, C(lf[i%3]).multiplyScalar(.75 + rnd()*.5)); } I.castShadow = I.receiveShadow = true; g.add(I); }
    halo(g, 0xffb45a, -18, 6, -50, 44, 26, .5); sun(g, 0xffb070, 3.3, -13, 6.5, 4, 0xa89cd0, 0x8a6238, 1.05);
  },
  /* 深淵の裂け目: 青い底光り、つり橋、光る水晶と茸 */
  abyss(g){
    g.add(M(new THREE.PlaneGeometry(150, 60), new THREE.MeshBasicMaterial({ toneMapped:false, fog:false, map:tex(1024, 420, (c, w, h)=>{ const q = c.createRadialGradient(w*.52, h*.60, 10, w*.52, h*.60, w*.40); [[0, '#a8e8ff'], [.12, '#4f9fd0'], [.4, '#1c4670'], [1, '#070d1c']].forEach(([t, k])=> q.addColorStop(t, k)); c.fillStyle = q; c.fillRect(0, 0, w, h); }) }), 0, 10, -62));
    const wallC = [0x33445e, 0x283650, 0x40546e];
    // 幾重にも重なる裂け目の壁
    for(let k=0;k<5;k++) for(const s of [-1, 1]){ const z = -40 + k*7.6, X = 6.0 + k*1.7; const p = new THREE.PlaneGeometry(26, 34, 70, 90), a = p.attributes.position, col = []; for(let i=0;i<a.count;i++){ const u = a.getX(i), y = a.getY(i), e = (u + 13)/26, n = crag(y*2.2 + k*7, u*1.6 + s*3, 1.1); a.setXYZ(i, s*(X + e*26 - 2.4*n*(1 - e) + Math.sin(y*.32 + k*2)*1.2), y + 4, z + n*1.6 - e*2 + (y < 0 ? 0 : y*.05)); const c = C(wallC[k%3]).multiplyScalar(.55 + n*.42 + rnd()*.12); col.push(c.r, c.g, c.b); } p.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); p.computeVertexNormals(); g.add(M(p, matte(0xffffff, { vertexColors:true }))); halo(g, 0x3f8fc4, 0, 1, z + 3, 34, 20, .13); }
    // 手前の足場(中央が裂けている)
    const gap = (x)=> Math.max(0, 1 - Math.pow(Math.abs(x - 1.2)/3.3, 4)), G0 = (x, z)=> z < -4.2 + wave(x*.8, 1)*.7 ? -7 : wave(x*1.2, z*1.3)*.10;
    land(g, 60, 14, 0, 1.6, 380, 110, (x, z)=> z < -.9 && gap(x) > 0 ? -9 : G0(x, z), (x, z)=> C(0x4c5f78).lerp(C(0x33425a), .5 + .5*wave(x*1.9, z*2)).multiplyScalar(.85 + rnd()*.28));
    for(let i=0;i<70;i++) g.put(M(rock(.08 + rnd()*.18, .3, 1), matte(wallC[i%3])), jit(16), .06, -.6 + rnd()*3 - (i%2)*.4);
    for(const [x, z, r] of [[-7.4, -2.6, .9], [-9.0, -1.8, .55], [8.6, -2.8, 1.0], [15.4, -1.6, 1.1], [-15, -2.4, 1.2]]) g.put(boulder(r, 0x465a74), x, r*.4, z);
    // つり橋
    const wd = matte(0x8a6a48), rp = matte(0xc2a678), sag = (t)=> -Math.sin(t*PI)*.62; for(let i=0;i<30;i++){ const t = i/29; g.put(M(box(.26, .08, 1.5), wd), -2.9 + t*8.2, .12 + sag(t) + jit(.02), -2.6, jit(.04)); } for(const z of [-3.35, -1.85]){ const R = (dy)=> Array.from({ length:12 }, (_, i)=> [-3.1 + i/11*8.6, dy + sag(i/11)*(dy > .5 ? 1.2 : 1), z]); g.put(line(R(1.25), .045, rp)); g.put(line(R(.14), .04, rp)); for(let i=1;i<12;i++){ const t = i/12; g.put(beam([-3.1 + t*8.6, .14 + sag(t), z], [-3.1 + t*8.6, 1.25 + sag(t)*1.2, z], .02, rp)); } for(const x of [-3.2, 5.6]) g.put(M(cyl(.11, .14, 1.9, 10), wd), x, .9, z); }
    // 下げ灯
    for(const [x, z] of [[-3.2, -1.6], [5.6, -1.6], [-11.8, -1.8], [12.2, -1.8]]){ g.put(G(beam([0, 0, 0], [0, 2.3, 0], .06, wd), beam([0, 2.2, 0], [.55, 2.3, 0], .04, wd), M(cyl(.13, .16, .34, 10), glow(0xffc46a), .55, 1.95, 0), M(new THREE.ConeGeometry(.2, .16, 10), std(0x343a44, { metalness:.7, roughness:.4 }), .55, 2.2, 0)), x, 0, z); halo(g, 0xffa64a, x + .55, 1.95, z + .3, 2.8, 2.8, .7); lamp(g, 0xffa850, 13, x + .55, 1.9, z + .8, 7); }
    // 水晶と光る茸
    const cr = (c, n, R)=>{ const q = G(), m = std(c, { emissive:c, emissiveIntensity:.32, roughness:.12, metalness:.1, envMapIntensity:1.4 }); for(let i=0;i<n;i++){ const h = R*(.6 + rnd()*.9), a = rnd()*PI*2, k = G(M(cyl(h*.13, h*.15, h, 6), m, 0, h/2, 0), M(new THREE.ConeGeometry(h*.13, h*.32, 6), m, 0, h*1.16, 0)); k.position.set(Math.cos(a)*R*.3, -.1, Math.sin(a)*R*.3); k.rotation.set(Math.sin(a)*.5, 0, -Math.cos(a)*.5); q.add(k); } return q; };
    for(const [x, z, c, n, R] of [[-5.8, -3.0, 0x4fd0ff, 9, 1.3], [7.6, -3.4, 0x7a8cff, 9, 1.5], [-13.4, -3.2, 0x7a8cff, 10, 1.7], [10.6, -3.2, 0x4fd0ff, 7, 1.0], [16.6, -3.0, 0x4fd0ff, 9, 1.6]]){ g.put(cr(c, n, R), x, 0, z); halo(g, c, x, R*.8, z + .4, R*4.4, R*4.4, .45); lamp(g, c, 7, x, 1.6, z + 1.2, 8); }
    for(let i=0;i<26;i++){ const x = [-8.4, -6.6, 6.6, 9.6, 13.8][i%5] + jit(.8), z = -1.5 + jit(.5), h = .16 + rnd()*.34; g.put(G(M(cyl(.025, .04, h, 8), matte(0xd8ecf4), 0, h/2, 0), M(new THREE.SphereGeometry(h*.42, 16, 8, 0, PI*2, 0, PI/2), std(0x5fe6d0, { emissive:0x2fc6b4, emissiveIntensity:.9 }), 0, h, 0)), x, 0, z); }
    for(let i=0;i<110;i++) halo(g, 0x9fe4ff, jit(14), -1 + rnd()*9, -12 + rnd()*12, .07 + rnd()*.13, undefined, .9);
    sun(g, 0xb4d8ff, 1.5, 6, 14, -3, 0x6a92c8, 0x24344e, 1.35);
  },
};
export const EXPEDITION_IDS = Object.keys(SCENES);
export function expeditionScene(id, env){ begin(env, 17 + EXPEDITION_IDS.indexOf(id)*13); const g = stage(); SCENES[id](g); return g; }
export const EXPEDITION_FOG = { quarry:[0xf1dcb0, 20, 74], ridge:[0xdff0f6, 22, 84], library:[0x3a3448, 24, 60], crater:[0xb8481e, 18, 76], trail:[0xffc68a, 20, 80], abyss:[0x14304c, 14, 60] };
