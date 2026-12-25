/* 探検の素材・拾い物・装備の「立体の絵」を焼くための形(ゲームには読み込まない)。
   使うのは tools/explore_bake.mjs だけ。焼いた絵は images/explore/ に入り、ゲームはその絵を貼る。
   ・素材と拾い物は ITEMS(キーは data.js の EXPLORE_MATERIALS / EXPLORE_FIELD_ITEMS)。1つ足すときはここへ1行足して焼き直す
   ・装備は、体を消したマネキン(models/ の人型)に gear3d.js の装備だけを着せて撮る。だから体に着けた姿と必ず同じ形になる */
import * as THREE from '../vendor/three.module.min.js';
import { weaponParts, cuffParts, kit } from '../gear3d.js';
import { MODELS as LOOT } from '../loot3d.js';

const V2 = (a)=> a.map(p=> new THREE.Vector2(p[0], p[1]));
const mesh = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0)=>{ const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const lathe = (pts, n = 40)=> new THREE.LatheGeometry(V2(pts), n);
let seed = 7; const rnd = ()=> (seed = (seed*16807)%2147483647)/2147483647, jit = (a)=> (rnd() - .5)*2*a;
let ENV = null;
const std = (color, o)=> new THREE.MeshStandardMaterial({ color, roughness:.5, metalness:0, envMap:ENV, envMapIntensity:1, side:THREE.DoubleSide, ...o });
const glass = (color, o)=> new THREE.MeshPhysicalMaterial({ color, roughness:.06, metalness:0, envMap:ENV, envMapIntensity:1.5, transparent:true, opacity:.82, clearcoat:1, ...o });
const gold = ()=> std(0xf0bb48, { metalness:.95, roughness:.26 });
/* 曲線に沿った先細りの筒 */
function tube(pts, seg = 24, rad = 10, wob = 0){
  const c = new THREE.CatmullRomCurve3(pts.map(p=> new THREE.Vector3(p[0], p[1], p[2]))), F = c.computeFrenetFrames(seg, false), pos = [], idx = [];
  for(let i=0;i<=seg;i++){ const t = i/seg, o = c.getPointAt(t), f = t*(pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)); let r = pts[k][3] + (pts[k+1][3] - pts[k][3])*(f - k); r *= 1 + wob*Math.sin(i*2.2);
    for(let j=0;j<rad;j++){ const a = j/rad*Math.PI*2, x = Math.cos(a)*r, y = Math.sin(a)*r, N = F.normals[i], B = F.binormals[i]; pos.push(o.x + N.x*x + B.x*y, o.y + N.y*x + B.y*y, o.z + N.z*x + B.z*y); } }
  for(let i=0;i<seg;i++) for(let j=0;j<rad;j++){ const a = i*rad + j, b = i*rad + (j + 1)%rad; idx.push(a, b, a + rad, b, b + rad, a + rad); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* でこぼこの岩(面をはっきり出す) */
function rock(r, k, det = 1, sx = 1, sy = 1, sz = 1){ const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position, m = {}; for(let i=0;i<p.count;i++){ const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v=> v.toFixed(3)).join(); const f = m[key] || (m[key] = 1 + jit(k)); p.setXYZ(i, p.getX(i)*f*sx, p.getY(i)*f*sy, p.getZ(i)*f*sz); } g.computeVertexNormals(); return g; }
function crystal(h, r, n = 6){ const g = lathe([[0, 0], [r*.72, 0], [r, h*.3], [r*.82, h*.72], [0, h]], n).toNonIndexed(); g.computeVertexNormals(); return g; }
function leaf(l, w, bend = .3){ const g = new THREE.PlaneGeometry(w, l, 6, 12), p = g.attributes.position; g.translate(0, l/2, 0); for(let i=0;i<p.count;i++){ const y = p.getY(i)/l, x = p.getX(i)*Math.sin(Math.PI*Math.min(1, y*.92 + .05))*1.05; p.setX(i, x); p.setZ(i, bend*l*y*y + Math.abs(x)*.45); } g.computeVertexNormals(); return g; }
function tex(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const G = (...o)=>{ const g = new THREE.Group(); if(o.length) g.add(...o); return g; };
const tilt = (g, x, y, z)=>{ g.rotation.set(x, y, z); return G(g); };
const lava = ()=> std(0xff5a10, { emissive:0xff3200, emissiveIntensity:.9, roughness:.4 });

export const ITEMS = {
  meadow_fiber: ()=>{ const g = G(), cs = [0xd8b45a, 0xc9a044, 0xe6cb7c, 0xa9b24e];      // 束ねた穂
    for(let i=0;i<26;i++){ const a = rnd()*Math.PI*2, r = .05 + rnd()*.16, s = .55 + rnd()*.35, x = Math.cos(a), z = Math.sin(a), m = std(cs[i%4], { roughness:.85 });
      g.add(mesh(tube([[x*r*2.6, -1, z*r*2.6, .022], [x*r, -.15, z*r, .022], [x*r*2.4*s, .45, z*r*2.4*s, .016], [x*r*4.4*s, .8 + jit(.1), z*r*4.4*s, .01]], 10, 5), m));
      for(let k=0;k<7;k++){ const t = k/6, e = new THREE.SphereGeometry(.050, 6, 5); e.scale(.75, 1.7, .75); g.add(mesh(e, m, x*r*(2.6 + 2*t)*s + jit(.03), .48 + t*.40, z*r*(2.6 + 2*t)*s + jit(.03), jit(.3), 0, -x*.5)); } }
    for(const y of [-.2, -.12, -.04]) g.add(mesh(new THREE.TorusGeometry(.225, .045, 8, 26), std(0x7b3f22, { roughness:.8 }), 0, y, 0, Math.PI/2 + .06)); return tilt(g, 0, 0, -.22); },
  meadow_honey: ()=>{ const g = G(mesh(lathe([[0, -.85], [.52, -.85], [.72, -.62], [.80, -.15], [.68, .30], [.46, .46], [.46, .54]]), glass(0xffa51c, { emissive:0xff8a00, emissiveIntensity:.35, opacity:.93 })), mesh(new THREE.TorusGeometry(.50, .06, 10, 34), std(0xb98246, { roughness:.8 }), 0, .50, 0, Math.PI/2),
      mesh(lathe([[0, .82], [.36, .80], [.56, .66], [.60, .52], [.50, .50]]), std(0xe9d7ac, { roughness:.95 })), mesh(new THREE.TorusGeometry(.48, .035, 8, 34), std(0xa0522d), 0, .55, 0, Math.PI/2));
    const hx = std(0xffc84a, { roughness:.3, emissive:0xcc7a00, emissiveIntensity:.3 }); for(const [x, y] of [[0, 0], [.27, 0], [-.27, 0], [.135, .235], [-.135, .235], [.135, -.235], [-.135, -.235]]){ const z = Math.sqrt(Math.max(0, .64 - x*x))*1.0; g.add(mesh(new THREE.TorusGeometry(.13, .028, 6, 6), hx, x, y - .22, z, 0, x*1.3, Math.PI/6)); }
    g.add(mesh(tube([[.38, .52, .38, .10], [.50, .30, .46, .085], [.55, .05, .52, .10], [.55, -.05, .53, .02]], 12, 10), glass(0xffb52e, { emissive:0xff9a10, emissiveIntensity:.4 }))); return g; },
  meadow_plume: ()=>{ const g = G(mesh(tube([[0, -1.05, 0, .035], [.03, -.3, .02, .032], [.05, .4, .10, .02], [.0, 1.0, .25, .006]], 18, 7), std(0xf2ead4)));      // 風切り羽
    const m = [std(0xe9f3ea, { roughness:.65 }), std(0x7fc6a0, { roughness:.6 }), std(0x2f8f86, { roughness:.5, metalness:.2 })];
    for(let i=0;i<42;i++) for(const s of [-1, 1]){ const t = i/41, y = -.55 + t*1.5, l = (s > 0 ? .30 : .46)*Math.sin(Math.PI*Math.min(1, .18 + t*.80))**.6; g.add(mesh(tube([[.03, y, .04 + t*t*.18, .024], [s*l*.6 + .03, y + .14, .05 + t*t*.18 + .05, .022], [s*l + .03, y + .34, .02 + t*t*.2, .004]], 6, 5), m[t > .74 ? 2 : t > .5 ? 1 : 0])); }
    return tilt(g, 0, .25, -.42); },
  frost_shard: ()=>{ const g = G(), m = glass(0x7fd4ff, { emissive:0x1a8fe0, emissiveIntensity:.45, opacity:.9 }); for(const [x, z, h, r, a, b] of [[0, 0, 1.75, .30, .05, -.05], [.32, .1, 1.15, .21, .1, -.55], [-.32, .05, 1.25, .22, 0, .5], [.05, .34, .85, .18, .6, 0], [-.12, -.3, 1.0, .19, -.55, .1], [.45, -.2, .7, .14, -.3, -.8]]) g.add(mesh(crystal(h, r), m, x*.5, -.92, z*.5, a, x*3, b)); g.add(mesh(rock(.42, .16, 1, 1.35, .42, 1.2), std(0xdff2fb, { roughness:.6 }), 0, -.88, 0)); return g; },
  frost_dew: ()=>{ const t = tex(256, 256, (c, w, h)=>{ const g = c.createLinearGradient(0, 0, w*.4, h); g.addColorStop(0, '#d7fff4'); g.addColorStop(.3, '#58f0c8'); g.addColorStop(.55, '#4aa8ff'); g.addColorStop(.8, '#a56bff'); g.addColorStop(1, '#ff8ad8'); c.fillStyle = g; c.fillRect(0, 0, w, h); for(let i=0;i<9;i++){ c.strokeStyle = `rgba(255,255,255,${.10 + rnd()*.2})`; c.lineWidth = 4 + rnd()*12; c.beginPath(); c.moveTo(0, rnd()*h); c.bezierCurveTo(w*.3, rnd()*h, w*.6, rnd()*h, w, rnd()*h); c.stroke(); } });
    const d = lathe([[0, -.85], [.34, -.80], [.60, -.58], [.70, -.28], [.62, .04], [.42, .38], [.20, .74], [.06, 1.0], [0, 1.08]], 44); return tilt(G(mesh(d, new THREE.MeshPhysicalMaterial({ map:t, emissive:0xffffff, emissiveMap:t, emissiveIntensity:.25, roughness:.05, clearcoat:1, envMap:ENV, envMapIntensity:1.6 })), mesh(new THREE.SphereGeometry(.11, 12, 10), std(0xffffff, { emissive:0xffffff, emissiveIntensity:1 }), -.26, .02, .55), mesh(new THREE.SphereGeometry(.05, 12, 10), std(0xffffff, { emissive:0xffffff, emissiveIntensity:1 }), -.14, .26, .48)), 0, 0, -.12); },
  frost_hide: ()=>{ const g = G(), f = std(0xeef6fb, { roughness:1 }), f2 = std(0xbcd3e4, { roughness:1 });       // 丸めた毛皮
    for(let r=0;r<13;r++) for(let i=0;i<30;i++){ const a = i/30*Math.PI*2 + r*.1, x = -.95 + r/12*1.9, R = .46 + jit(.03); const e = new THREE.ConeGeometry(.085, .30, 5); e.translate(0, .1, 0); g.add(mesh(e, (i + r)%5 ? f : f2, x + jit(.05), Math.cos(a)*R, Math.sin(a)*R, a + 0.7 + jit(.3), 0, jit(.5))); }
    for(const s of [-1, 1]){ g.add(mesh(new THREE.TorusGeometry(.40, .045, 8, 30), std(0x9fb6c7, { roughness:.9 }), s*1.0, 0, 0, 0, Math.PI/2), mesh(new THREE.TorusGeometry(.22, .045, 8, 26), std(0x9fb6c7, { roughness:.9 }), s*1.0, 0, 0, 0, Math.PI/2), mesh(new THREE.CircleGeometry(.44, 26), std(0xd9c6ae, { roughness:.9 }), s*.99, 0, 0, 0, Math.PI/2)); }
    for(const x of [-.42, .42]) g.add(mesh(new THREE.TorusGeometry(.60, .055, 8, 34), std(0x6d4022, { roughness:.7 }), x, 0, 0, 0, Math.PI/2), mesh(new THREE.BoxGeometry(.16, .16, .07), gold(), x, .12, .62)); return tilt(g, .1, -.5, .22); },
  volcano_ore: ()=>{ const g = G(), m = std(0x37302f, { roughness:.85, flatShading:true }), L = lava(); for(const [x, y, z, r] of [[0, -.1, 0, .72], [.52, -.42, .18, .40], [-.50, -.44, .22, .36], [.06, -.5, .52, .34], [-.2, .42, -.05, .38]]) g.add(mesh(rock(r, .20, 1), m, x, y, z)); 
    for(let i=0;i<13;i++){ const a = i*.5, y = -.6 + rnd()*1.1, p = [], n = 5; for(let k=0;k<n;k++) p.push([Math.sin(a + k*.13 + jit(.08))*(.80 - Math.abs(y + k*.1)*.10), y + k*.13 + jit(.05), Math.cos(a + k*.13)*(.80 - Math.abs(y + k*.1)*.10), .045*(1 - k/n) + .008]); g.add(mesh(tube(p, 10, 5), L)); }
    for(const [x, y, z, s] of [[.3, .32, .42, .17], [-.36, .1, .56, .14], [.55, -.05, .42, .12]]) g.add(mesh(crystal(s*2, s*.6, 5), L, x, y, z, .7, 0, -x)); return g; },
  volcano_heart: ()=>{ const g = G(mesh(new THREE.SphereGeometry(.46, 32, 22), std(0xffb52a, { emissive:0xff6a00, emissiveIntensity:1.0, roughness:.2 }))), s = std(0x2b2020, { roughness:.6, metalness:.4 });
    for(const [ry, rz] of [[0, .5], [1.05, -.4], [2.1, .3]]) g.add(mesh(new THREE.TorusGeometry(.62, .060, 8, 40, Math.PI*1.45), s, 0, 0, 0, Math.PI/2 + rz, ry, 0));
    const f = [std(0xff5a14, { emissive:0xff2a00, emissiveIntensity:.6 }), std(0xff9a1e, { emissive:0xff6a00, emissiveIntensity:.6 })]; for(let i=0;i<13;i++){ const a = i/13*Math.PI*2, r = .42 + (i%2)*.10, h = .75 + (i%3)*.28; g.add(mesh(tube([[Math.cos(a)*r, -.34, Math.sin(a)*r, .10], [Math.cos(a)*r*1.35, .10, Math.sin(a)*r*1.35, .12], [Math.cos(a + .5)*r*.95, .35 + h*.35, Math.sin(a + .5)*r*.95, .07], [Math.cos(a + .9)*r*.5, .4 + h*.6, Math.sin(a + .9)*r*.5, .003]], 14, 7), f[i%2])); } g.position.y = -.18; return G(g); },
  jungle_vine: ()=>{ const g = G(), m = std(0x55732c, { roughness:.75 }), m2 = std(0x6f8d3a, { roughness:.75 }), L = [std(0x3f9440, { roughness:.5 }), std(0x74bd49, { roughness:.5 })];
    for(let k=0;k<5;k++){ const p = [], R = .62 + jit(.07), ph = k*1.3; for(let i=0;i<=16;i++){ const a = ph + i/16*Math.PI*2.1; p.push([Math.cos(a)*(R + jit(.04)), Math.sin(a)*(R + jit(.04)), jit(.16) + (k - 2)*.05, .072]); } g.add(mesh(tube(p, 70, 8, .06), k%2 ? m : m2)); }
    for(let i=0;i<15;i++){ const a = i/15*Math.PI*2 + jit(.2), l = leaf(.46 + rnd()*.16, .30, .25); g.add(mesh(l, L[i%2], Math.cos(a)*.66, Math.sin(a)*.66, .14, .5 + jit(.4), 0, a - Math.PI/2 + jit(.7))); }
    g.add(mesh(tube([[.55, -.3, .2, .05], [.85, -.7, .25, .045], [.6, -1.0, .3, .035], [.35, -.85, .35, .03], [.45, -.68, .36, .015]], 26, 7), m2)); return g; },
  jungle_relic: ()=>{ const st = std(0x8c9080, { roughness:.92, flatShading:true }), dk = std(0x555a4c, { roughness:1 }), GL = std(0x5dffc0, { emissive:0x2ff0a0, emissiveIntensity:1.5 }), g = G();       // 石の顔のかけら
    const b = new THREE.BoxGeometry(1.15, 1.55, .62, 5, 7, 3), p = b.attributes.position, m = {}; for(let i=0;i<p.count;i++){ const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v=> v.toFixed(2)).join(), f = m[k] || (m[k] = [jit(.035), jit(.035), jit(.03)]); let x = p.getX(i) + f[0], y = p.getY(i) + f[1]; const z = p.getZ(i) + f[2]; if(y > .35 && x > .1) y -= (x - .1)*.9; x *= y < -.4 ? .86 : 1; p.setXYZ(i, x, y, z); } b.computeVertexNormals(); g.add(mesh(b, st));
    for(const s of [-1, 1]){ g.add(mesh(new THREE.BoxGeometry(.40, .12, .16), st, s*.27, .30, .34, .2, 0, -s*.12), mesh(new THREE.BoxGeometry(.24, .10, .05), GL, s*.27, .15, .325)); g.add(mesh(new THREE.BoxGeometry(.16, .5, .4), st, s*.62, .05, .02)); }
    g.add(mesh(new THREE.BoxGeometry(.20, .55, .26), st, 0, .06, .40, -.12), mesh(new THREE.BoxGeometry(.56, .13, .06), dk, 0, -.42, .315), mesh(new THREE.BoxGeometry(.60, .08, .14), st, 0, -.32, .34), mesh(new THREE.BoxGeometry(.60, .08, .14), st, 0, -.53, .33));
    for(const [x, y] of [[-.35, .60], [-.1, .62]]) g.add(mesh(new THREE.TorusGeometry(.075, .02, 6, 5), GL, x, y, .32)); for(let i=0;i<14;i++){ const s = new THREE.SphereGeometry(.10 + rnd()*.07, 7, 5); s.scale(1, .45, 1); g.add(mesh(s, std(0x55803a, { roughness:1 }), -.5 + rnd()*.6, .78 - rnd()*.06, jit(.28))); } return tilt(g, 0, -.35, .06); },
  boss_horn: ()=>{ const g = G(mesh(tube([[-.55, -.85, 0, .40], [-.30, -.35, .02, .36], [.12, .05, .05, .27], [.42, .48, .08, .16], [.42, .92, .10, .015]], 34, 18, .055), std(0xe7d3a4, { roughness:.42 })), mesh(tube([[-.60, -.95, 0, .43], [-.50, -.76, 0, .42]], 6, 18), std(0x5a3c26, { roughness:.9 })), mesh(tube([[.33, .34, .075, .195], [.38, .42, .078, .18]], 4, 16), gold()), mesh(tube([[-.33, -.42, .01, .40], [-.27, -.33, .02, .385]], 4, 18), gold())); return G(g); },
  boss_scale: ()=>{ const g = G(), s = new THREE.Shape(); s.moveTo(0, -.62); s.quadraticCurveTo(.50, -.38, .46, .10); s.quadraticCurveTo(.40, .44, 0, .52); s.quadraticCurveTo(-.40, .44, -.46, .10); s.quadraticCurveTo(-.50, -.38, 0, -.62);
    const mk = ()=>{ const e = new THREE.ExtrudeGeometry(s, { depth:.05, bevelEnabled:true, bevelSize:.05, bevelThickness:.05, bevelSegments:3, curveSegments:14 }), p = e.attributes.position; for(let i=0;i<p.count;i++) p.setZ(i, p.getZ(i) - .35*p.getX(i)*p.getX(i)*1.6 + .10*Math.cos(p.getY(i)*2)); e.computeVertexNormals(); return e; };
    const m = [std(0xc22a1c, { metalness:.55, roughness:.25 }), std(0x8f1a18, { metalness:.6, roughness:.28 })], L = lava();
    for(const [x, y, z, r, k, c] of [[0, .42, -.22, 0, .95, 1], [-.42, .16, -.10, .34, .95, 1], [.42, .16, -.10, -.34, .95, 1], [0, -.20, .10, 0, 1.12, 0]]){ const q = G(mesh(mk(), m[c]), mesh(tube([[0, .36, .20, .012], [0, -.05, .25, .03], [0, -.44, .16, .006]], 10, 6), L)); q.position.set(x, y, z); q.rotation.set(-.12, 0, r); q.scale.setScalar(k); g.add(q); } return tilt(g, .05, -.25, .08); },
  boss_fang: ()=>{ const g = G(mesh(tube([[.10, .95, -.05, .36], [.16, .45, .02, .33], [.10, -.10, .10, .24], [-.10, -.62, .10, .12], [-.36, -1.02, .02, .006]], 34, 18), std(0xf4f8fb, { roughness:.22 })), mesh(rock(.40, .14, 1, 1.08, .52, 1), std(0x8fb3cc, { roughness:.7, flatShading:true }), .10, .92, -.05)), m = glass(0x8fe6ff, { emissive:0x32b8f5, emissiveIntensity:.5 }); for(const [x, y, z, h, rx, rz] of [[.42, .85, .1, .65, .1, -.75], [-.22, .92, .1, .55, .2, .8], [.1, .98, .30, .5, 1.0, 0], [.15, 1.0, -.1, .55, -.2, -.1]]) g.add(mesh(crystal(h, .12), m, x, y, z, rx, 0, rz)); return tilt(g, 0, 0, .10); },
  apex_core: ()=>{ const g = G(), c = std(0xb58cff, { emissive:0x7c3cff, emissiveIntensity:1.0, roughness:.08, metalness:.1 }), o = new THREE.OctahedronGeometry(.52, 0); o.scale(1, 1.45, 1); g.add(mesh(o, c), mesh(new THREE.OctahedronGeometry(.25), std(0xffffff, { emissive:0xf0d8ff, emissiveIntensity:1.8 }), 0, 0, .28));
    for(const [rx, rz, r] of [[1.35, .25, .80], [1.1, -.75, .70]]) g.add(mesh(new THREE.TorusGeometry(r, .055, 10, 60), gold(), 0, 0, 0, rx, 0, rz)); for(let i=0;i<4;i++){ const a = i*Math.PI/2 + .4; g.add(mesh(new THREE.OctahedronGeometry(.10), c, Math.cos(a)*.88, .22*Math.sin(a*2), Math.sin(a)*.80)); g.add(mesh(tube([[Math.cos(a)*.34, -.55, Math.sin(a)*.34, .05], [Math.cos(a)*.60, -.30, Math.sin(a)*.60, .07], [Math.cos(a)*.52, .16, Math.sin(a)*.52, .005]], 10, 6), gold())); } return g; },
  life_crystal: ()=>{ const g = G(), m = glass(0x4df09a, { emissive:0x05b85c, emissiveIntensity:.5, opacity:.9 }), p = glass(0xff9ed0, { emissive:0xff4aa0, emissiveIntensity:.45, opacity:.9 }); for(const [x, z, h, r, rx, rz, k] of [[0, 0, 1.9, .34, 0, 0, 0], [.4, .1, 1.25, .25, .1, -.5, 1], [-.4, .1, 1.3, .25, .1, .5, 0], [.1, .4, .9, .20, .6, -.1, 1], [-.15, -.35, 1.1, .22, -.5, .1, 0]]) g.add(mesh(crystal(h, r, 6), k ? p : m, x*.5, -.95, z*.5, rx, x*4, rz)); for(let i=0;i<5;i++){ const a = i/5*Math.PI*2; g.add(mesh(leaf(.52, .30, .5), std(0x3f9d4a), Math.cos(a)*.28, -.92, Math.sin(a)*.28, 1.05, Math.PI/2 - a, 0, 0)); } return g; },
  /* ---- 上位(_hi)・極位(_ap)・宝珠(gem_*)。元の素材と同じ仲間だと分かる形のまま、色・数・光を変える ---- */
  boss_horn_hi: ()=>{ const g = G(), m = std(0x7d8fa3, { metalness:.75, roughness:.30 }), d = std(0x3a2c26, { roughness:.85 });
    g.add(mesh(tube([[-.60, -.88, 0, .42], [-.36, -.40, .02, .40], [.08, .02, .05, .31], [.44, .42, .08, .20], [.62, .98, .10, .015]], 40, 14, .13), m), mesh(tube([[-.68, -1.0, 0, .46], [-.55, -.78, 0, .45]], 6, 18), d));
    for(const [x, y, l, r] of [[-.30, -.10, .50, -.95], [.02, .28, .42, -.70], [.30, .62, .30, -.50]]) g.add(mesh(new THREE.ConeGeometry(.11, l, 7), m, x - .10, y + .10, .05, 0, 0, -r)); g.add(mesh(tube([[.20, .14, .06, .275], [.27, .22, .065, .26]], 4, 18), gold())); return G(g); },
  boss_horn_ap: ()=>{ const g = G(), m = std(0x241a20, { metalness:.7, roughness:.22 }), hot = std(0xffb02a, { emissive:0xff7a00, emissiveIntensity:1.7 });
    for(const [k, z] of [[1, .12], [-1, -.16]]){ const P = [[-.10*k, -.90, z, .36], [-.52*k, -.30, z, .33], [-.58*k, .30, z, .22], [-.16*k, .98, z, .012]]; g.add(mesh(tube(P, 40, 14, .10), m), mesh(tube(P.map(([x, y, q, r])=> [x + .02, y, q + r*.93, r*.13 + .004]), 34, 6), hot)); }
    g.add(mesh(tube([[-.42, -.92, 0, .30], [.42, -.92, 0, .30]], 10, 14), std(0x4a3128, { roughness:.9 })), mesh(new THREE.TorusGeometry(.43, .06, 10, 40), gold(), 0, -.72, 0, Math.PI/2)); return tilt(g, .05, -.2, 0); },
  boss_fang_hi: ()=>{ const g = G(), m = glass(0x5cc4ff, { emissive:0x1a7fe0, emissiveIntensity:.5 }); g.add(mesh(tube([[.10, .92, -.05, .38], [.20, .40, .02, .35], [.12, -.16, .10, .25], [-.12, -.68, .10, .12], [-.44, -1.05, .02, .006]], 34, 18), std(0xbfe6ff, { roughness:.10, metalness:.25, emissive:0x2b78b8, emissiveIntensity:.35 })));
    for(let i=0;i<7;i++){ const a = i/7*Math.PI*2; g.add(mesh(crystal(.62 + (i%3)*.16, .13), m, .1 + Math.cos(a)*.24, .74, Math.sin(a)*.24, Math.sin(a)*.8, 0, -Math.cos(a)*.8)); } return tilt(g, 0, 0, .10); },
  boss_fang_ap: ()=>{ const g = G(), m = glass(0x9ff0ff, { emissive:0x35c8ff, emissiveIntensity:1.0 }), d = std(0x123a78, { metalness:.55, roughness:.14, emissive:0x0a2a80, emissiveIntensity:.5 });
    for(const k of [1, -1]) g.add(mesh(tube([[.26*k, .80, 0, .27], [.46*k, .28, .06, .25], [.36*k, -.34, .10, .16], [.06*k, -1.02, .06, .006]], 30, 16), d), mesh(tube([[.26*k, .74, .24, .03], [.46*k, .26, .30, .035], [.36*k, -.34, .26, .022], [.10*k, -.92, .10, .003]], 26, 6), m));
    for(const [x, h, r] of [[0, 1.0, 0], [-.30, .78, .5], [.30, .78, -.5], [-.52, .52, .95], [.52, .52, -.95]]) g.add(mesh(crystal(h, .15), m, x*.7, .62, .05, 0, 0, r)); return tilt(g, .05, -.15, .05); },
  boss_scale_hi: ()=>{ const g = refine(ITEMS.boss_scale(), 0xff7a1e, 0xb8400f), h = std(0xffd35a, { emissive:0xff8a00, emissiveIntensity:1.3 }); for(const k of [-1, 0, 1]) g.add(mesh(new THREE.ConeGeometry(.09, .62, 6), h, k*.42, .98 - Math.abs(k)*.12, -.25, 0, 0, -k*.45)); return g; },
  boss_scale_ap: ()=>{ const g = refine(ITEMS.boss_scale(), 0x2a1220, 0x1a0c16), h = std(0xff4a7a, { emissive:0xff1450, emissiveIntensity:1.6 }); for(let i=0;i<7;i++){ const a = -1.35 + i*.45; g.add(mesh(new THREE.ConeGeometry(.10, .80 - Math.abs(i - 3)*.08, 5), h, Math.sin(a)*.86, .10 + Math.cos(a)*.76, -.32, 0, 0, -a)); } return g; },
  apex_core_hi: ()=> refine(ITEMS.apex_core(), 0xff4a5a, 0xff4a5a, 0xe01030),
  apex_core_ap: ()=>{ const g = refine(ITEMS.apex_core(), 0xfff2c8, 0xfff2c8, 0xffc040), m = gold(); for(let i=0;i<8;i++){ const a = i/8*Math.PI*2; g.add(mesh(new THREE.ConeGeometry(.07, .58, 4), m, Math.cos(a)*1.02, Math.sin(a)*1.02, -.2, 0, 0, a - Math.PI/2)); } g.add(mesh(new THREE.TorusGeometry(.80, .05, 10, 60), m, 0, 0, -.2)); return g; },
  gem_gandrock: ()=> orb(0xffb02a, 0xd86a00, 0xe7d3a4),
  gem_galvark: ()=> orb(0x6fd8ff, 0x0a78e0, 0xe8f6ff),
  gem_volgreim: ()=> orb(0xff5a3a, 0xd01400, 0x7a1c14),
  gem_gidravers: ()=> orb(0xc98bff, 0x6a14e0, 0x2a1c38),
  gem_uneb: ()=> orb(0xe8b45a, 0x8a5a14, 0x9a8f7a),
  gem_yukizna: ()=> orb(0xdff2ff, 0x5f8fd8, 0xffffff),
  gem_doromag: ()=> orb(0xff7a1e, 0xb02a00, 0x2c2624),
  gem_shidara: ()=> orb(0x9cff5a, 0x1f8a2a, 0xd8c79a),
  /* ---- 依頼の大型4体の素材(素・上位・極位)。k=0/1/2 で同じ仲間のまま豪華になる ---- */
  uneb_plate: ()=> unebPlate(0), uneb_plate_hi: ()=> unebPlate(1), uneb_plate_ap: ()=> unebPlate(2),
  yuki_plume: ()=> yukiPlume(0), yuki_plume_hi: ()=> yukiPlume(1), yuki_plume_ap: ()=> yukiPlume(2),
  doro_shell: ()=> doroShell(0), doro_shell_hi: ()=> doroShell(1), doro_shell_ap: ()=> doroShell(2),
  shida_blade: ()=> shidaBlade(0), shida_blade_hi: ()=> shidaBlade(1), shida_blade_ap: ()=> shidaBlade(2),
  /* ---- 拾い物(回復のびんとガッツ飴は loot3d.js の形をそのまま使う) ---- */
  scope: (k = 2)=>{ const d = std(0x2a2f37, { metalness:.85, roughness:.32 }), R = .30 + k*.035, l = 1.25 + k*.07, g = G(mesh(new THREE.CylinderGeometry(.22, .22, l, 28), d, 0, 0, 0, 0, 0, Math.PI/2), mesh(new THREE.CylinderGeometry(R, .22, .34, 32), d, l/2, 0, 0, 0, 0, -Math.PI/2), mesh(new THREE.CylinderGeometry(R, R, .30, 32), d, l/2 + .3, 0, 0, 0, 0, Math.PI/2), mesh(new THREE.CylinderGeometry(.30, .30, .36, 32), d, -l/2 - .1, 0, 0, 0, 0, Math.PI/2),
      mesh(new THREE.CylinderGeometry(R*.88, R*.88, .02, 32), std(0x5cc8ff, { emissive:0x2a86ff, emissiveIntensity:.7, roughness:.05, metalness:.4 }), l/2 + .46, 0, 0, 0, 0, Math.PI/2), mesh(new THREE.TorusGeometry(R, .03, 8, 36), gold(), l/2 + .44, 0, 0, 0, Math.PI/2), mesh(new THREE.CylinderGeometry(.13, .13, .18, 18), d, 0, .28, 0), mesh(new THREE.CylinderGeometry(.13, .13, .18, 18), d, 0, 0, .28, Math.PI/2)); for(const x of [-.35, .35]) g.add(mesh(new THREE.BoxGeometry(.14, .34, .26), d, x, -.30, 0)); return tilt(g, .18, -.85, .12); },
};
export function weaponItem(kind, set, env){ ENV = env; const g = new THREE.Group(), w = weaponParts(kind, kit(set, env)); w.scale.setScalar(2.05); w.rotation.set(0, .55, -.75); g.add(w); return g; }
/* 素材の色替え(金と光る筋はそのまま)。em を渡すと光っている部分もその色にする */
function refine(g, c1, c2, em){ let i = 0; g.traverse(o=>{ const m = o.material; if(!m || m.metalness > .9) return; const lit = m.emissive && m.emissive.getHex() && m.emissiveIntensity > .4; if(lit && em == null) return;
  const n = m.clone(); if(lit){ if(m.color.getHex() !== 0xffffff) n.color.setHex(c1); n.emissive.setHex(em); } else n.color.setHex(i++ % 2 ? c2 : c1); o.material = n; }); return g; }
/* 角ばった板。外形 pts(時計回り)を厚み d で起こし、bend で手前へ反らせる */
function slab(pts, d, bend = .3, bev = .06){ const s = new THREE.Shape(V2(pts)), e = new THREE.ExtrudeGeometry(s, { depth:d, bevelEnabled:true, bevelSize:bev, bevelThickness:bev, bevelSegments:2, steps:1 }), p = e.attributes.position;
  for(let i=0;i<p.count;i++) p.setZ(i, p.getZ(i) - bend*p.getX(i)*p.getX(i)); e.computeVertexNormals(); return e; }
/* ウネビの背の岩板: 苔むした岩を段に重ねる。上位=水晶の棘、極位=黒い岩に金の地脈 */
function unebPlate(k){ const g = G(), st = std([0xa39a86, 0x8d8a86, 0x35302e][k], { roughness:.92, flatShading:true }), s2 = std([0x857b66, 0x6f6c6c, 0x4a4038][k], { roughness:.95, flatShading:true }), moss = std(0x6f9440, { roughness:1 }), lit = std(0xffc24a, { emissive:0xff9a10, emissiveIntensity:1.5 });
  const P = [[-.78, -.42], [-.52, -.66], [.50, -.66], [.80, -.38], [.66, .20], [.30, .44], [-.34, .42], [-.70, .16]];
  for(let i=0;i<3;i++){ const m = mesh(slab(P.map(([x, y])=> [x*(1 - i*.13) + jit(.04), y*(1 - i*.10) + jit(.04)]), .13, .28), i % 2 ? s2 : st, 0, -.36 + i*.40, .26 - i*.22, -.38); g.add(m); }
  if(k < 2) for(let i=0;i<34;i++){ const x = jit(.62), r = i % 3, e = new THREE.SphereGeometry(.07 + rnd()*.07, 7, 5); e.scale(1.2, .5, 1); g.add(mesh(e, moss, x, -.02 + r*.40 + jit(.05), .32 - r*.22 - .24*x*x)); }
  for(const [x, h, r] of [[0, .62, 0], [-.36, .46, .3], [.36, .46, -.3]]) g.add(mesh(k ? crystal(h*(k > 1 ? 1.5 : 1.2), .13, 5) : new THREE.ConeGeometry(.12, h, 5).translate(0, h/2, 0), k > 1 ? lit : k ? glass(0xd8f0e4, { emissive:0x6fc0a0, emissiveIntensity:.35 }) : s2, x, .70, -.20, -.3, 0, r));
  if(k > 1) for(const [y, z] of [[-.30, .50], [.10, .28]]) for(const q of [-1, 1]) g.add(mesh(tube([[q*.04, y - .22, z + .02, .028], [q*.20, y - .06, z - .01, .034], [q*.36, y - .12, z - .03, .026], [q*.60, y + .06, z - .10, .004]], 16, 6), lit));
  return tilt(g, .10, -.42, .06); }
/* ユキズナの羽: 上位=2枚、極位=夜の色の羽に光る縁 */
function yukiPlume(k){ const g = G(), one = (dark, sc)=>{ const q = G(mesh(tube([[0, -1.15, 0, .04], [.03, -.3, .03, .034], [.05, .5, .12, .02], [0, 1.08, .26, .005]], 20, 8), std(dark ? 0xbfd4ff : 0xf2f6ff, dark ? { emissive:0x7fa8ff, emissiveIntensity:.9 } : { roughness:.4 }))), c = dark ? [0x1c2658, 0x2f438f, 0x86b4ff] : [0xffffff, 0xe6effb, 0x7d93cf];
    const W = c.map((v, i)=> std(v, dark && i > 1 ? { emissive:0x4f86ff, emissiveIntensity:.8 } : { roughness:.7 }));
    for(let i=0;i<48;i++) for(const s of [-1, 1]){ const t = i/47, y = -.62 + t*1.62, l = (s > 0 ? .34 : .50)*Math.sin(Math.PI*Math.min(1, .16 + t*.82))**.55; q.add(mesh(tube([[0, y, .04 + t*.18, .030], [s*l*.55, y + .10, .07 + t*.18, .032], [s*l, y + .30, .02 + t*.18, .004]], 6, 5), W[t > .86 ? 2 : i % 8 < 2 ? 2 : i % 2])); }
    q.scale.setScalar(sc); return q; };
  const a = one(k > 1, 1); g.add(a); if(k){ const b = one(false, .82); b.rotation.z = .62; b.position.set(-.18, -.12, -.16); g.add(b); if(k > 1){ const c = one(false, .82); c.rotation.z = -.62; c.position.set(.18, -.12, -.16); g.add(c); } }
  if(k){ g.add(mesh(new THREE.TorusGeometry(.12, .045, 8, 24), gold(), 0, -.80, .02, Math.PI/2)); for(const [x, y, h] of [[-.16, -.86, .42], [.16, -.86, .36], [0, -.90, .50]]) g.add(mesh(crystal(h, .09), glass(0x9fe4ff, { emissive:0x2fa8f0, emissiveIntensity:.5 }), x, y, .08, .5, 0, -x*4)); }
  return tilt(g, 0, .2, k > 1 ? 0 : -.38); }
/* ドロマグの甲羅: 六角の厚い板の割れ目に溶岩。上位=火が多い、極位=芯が白く燃える火口 */
function doroShell(k){ const g = G(), st = std([0x4a4340, 0x38302e, 0x1e1a20][k], { roughness:.88, flatShading:true }), L = k > 1 ? std(0xffd070, { emissive:0xff6a10, emissiveIntensity:1.8 }) : lava(), hexa = (r)=> Array.from({ length:6 }, (_, i)=>{ const a = i/6*Math.PI*2 + .5; return [Math.cos(a)*r*(1 + jit(.07)), Math.sin(a)*r*(1 + jit(.07))]; });
  g.add(mesh(slab(hexa(.98), .10, .22, .05), L, 0, 0, -.12)); const n = 6;
  for(let i=0;i<n;i++){ const a = i/n*Math.PI*2 + .5 + Math.PI/n, x = Math.cos(a)*.62, y = Math.sin(a)*.62, q = mesh(slab([[-.30, -.24], [-.10, -.36], [.24, -.33], [.40, -.10], [.38, .20], [.12, .36], [-.22, .28]].map(([u, v])=> [u*(k ? .88 : .94) + jit(.03), v*(k ? .88 : .94) + jit(.03)]), .20 + rnd()*.10, .12, .05), i % 2 ? st : std([0x5d544f, 0x4a403c, 0x2a2430][k], { roughness:.9, flatShading:true }), x, y, .02 - .1*(x*x)); q.rotation.set(-.22*Math.sin(a), .22*Math.cos(a), a); g.add(q); }
  for(let i=0;i<3;i++){ const r = [.46, .36, .26][i]; g.add(mesh(new THREE.CylinderGeometry(r*.82, r, .20, 7), i % 2 ? std(0x5a4f48, { roughness:.9, flatShading:true }) : st, 0, 0, .16 + i*.17, Math.PI/2, i*.5, 0)); }
  g.add(mesh(new THREE.CylinderGeometry(.17, .17, .06, 14), L, 0, 0, .60, Math.PI/2)); if(k) for(let i=0;i<(k > 1 ? 7 : 5);i++){ const a = i*1.26 + .3; g.add(mesh(tube([[Math.cos(a)*.15, Math.sin(a)*.15, .60, .05], [Math.cos(a)*.34, Math.sin(a)*.34, .40, .045], [Math.cos(a)*.52, Math.sin(a)*.52, .20, .03]], 10, 6), L)); }
  if(k > 1) for(let i=0;i<6;i++){ const a = i/6*Math.PI*2 + .5; g.add(mesh(new THREE.ConeGeometry(.11, .50, 5), L, Math.cos(a)*1.10, Math.sin(a)*1.10, -.05, 0, 0, a - Math.PI/2)); }
  return tilt(g, -.42, -.42, 0); }
/* シダラの鎌: 蔦の巻いた刃。上位=2枚、極位=緑に光る刃 */
function shidaBlade(k){ const g = G(), one = ()=>{ const q = G(), out = [], inn = []; for(let i=0;i<=16;i++){ const t = i/16, a = 2.5 - t*2.15; out.push([Math.cos(a)*.92, Math.sin(a)*1.02 - .1]); const w = .42*Math.sin(Math.PI*(.18 + t*.82))**.8; inn.push([Math.cos(a)*(.92 - w), Math.sin(a)*(1.02 - w) - .1]); }
    const ap = k > 1, blade = std(ap ? 0x2f6b3a : 0xe4d3a8, { roughness:.28, metalness:ap ? .5 : .15 }), edge = std(ap ? 0xb8ff6a : 0xfff6dc, ap ? { emissive:0x6aff2a, emissiveIntensity:1.4 } : { roughness:.2 }), grn = std(0x3f8a3a, { roughness:.6 }), vine = std(0x6d5130, { roughness:.9 });
    q.add(mesh(slab([...out, ...inn.reverse()], .05, .05, .035), blade), mesh(tube(inn.reverse().map(([x, y], i)=> [x, y, .03, .032*Math.sin(Math.PI*Math.min(1, .12 + i/16*.88)) + .003]), 40, 6), edge));
    for(let i=2;i<9;i++) q.add(mesh(new THREE.ConeGeometry(.045, .20, 5), blade, out[i][0]*1.07, (out[i][1] + .1)*1.07 - .1, .03, 0, 0, 2.5 - i/16*2.15 - Math.PI/2));
    q.add(mesh(tube([[-.72, .55, .03, .20], [-.80, .15, .03, .19], [-.72, -.40, .03, .15], [-.56, -.92, .03, .10]], 20, 12, .02), grn), mesh(tube(Array.from({ length:12 }, (_, i)=> [-.74 + Math.cos(i*1.3)*.21 + i*.012, .5 - i*.12, .03 + Math.sin(i*1.3)*.21, .035]), 60, 6), vine));
    for(const [x, y, r] of [[-.95, .10, 1.2], [-.52, -.20, -1.1], [-.86, -.55, 1.5]]) q.add(mesh(leaf(.42, .24, .5), std(0x6fb84a), x, y, .20, .2, 0, r)); return q; };
  const a = one(); g.add(a); if(k){ const b = one(); b.scale.x = -1; a.position.set(.62, 0, .06); b.position.set(-.62, 0, -.20); a.rotation.z = -.16; b.rotation.z = .16; g.add(b); const pk = std(0xff7ac0, k > 1 ? { emissive:0xff3aa0, emissiveIntensity:.7 } : {}); for(let i=0;i<5;i++){ const t = i/5*Math.PI*2; g.add(mesh(leaf(.42, .28, .4), pk, 0, -.55, .28, .7*Math.cos(t), 0, t)); } g.add(mesh(new THREE.SphereGeometry(.11, 12, 8), gold(), 0, -.55, .34)); }
  return tilt(g, .05, -.2, k ? 0 : -.12); }
/* 宿し珠10種と曇り珠。24px でも見分けがつくよう、石の輪郭そのものを1つずつ変える(色は data.js の EXPLORE_JEWELS と同じ) */
const ring = (n, f, a0 = Math.PI/2)=> Array.from({ length:n }, (_, i)=>{ const a = a0 + i/n*Math.PI*2, r = f(i, a); return [Math.cos(a)*r, Math.sin(a)*r]; });
const JEWEL_SHAPES = {
  life:  [0x58d68d, ()=> Array.from({ length:40 }, (_, i)=>{ const t = i/40*Math.PI*2; return [.056*16*Math.sin(t)**3, .056*(13*Math.cos(t) - 5*Math.cos(2*t) - 2*Math.cos(3*t) - Math.cos(4*t)) + .12]; })],                 // ハート
  guard: [0xb08d57, ()=> [[-.74, .74], [0, .92], [.74, .74], [.72, -.10], [.44, -.62], [0, -.96], [-.44, -.62], [-.72, -.10]]],                                                     // 盾
  power: [0xff4a4a, ()=> [[0, 1.0], [.28, .46], [.52, .66], [.74, -.10], [.50, -.74], [0, -.94], [-.50, -.74], [-.74, -.10], [-.44, .20], [-.30, .56]]],                             // 炎
  aim:   [0xffa24a, ()=> ring(8, i=> i % 2 ? .34 : 1.0)],                                                                                                                          // 四方の光
  wind:  [0x5cc8ff, ()=> ring(60, (i, a)=>{ const t = ((a - Math.PI/2)/(Math.PI*2/3)) % 1; return .42 + .56*(1 - t)**1.3; })],                                                      // 三枚の風車
  guts:  [0xffd84a, ()=> [[.18, 1.0], [-.62, -.10], [-.12, -.10], [-.34, -1.0], [.62, .22], [.10, .22], [.52, 1.0]]],                                                              // 稲妻
  crack: [0xc0c8d0, null],                                                                                                                                                         // 真ん中で割れた石
  eye:   [0xb86bff, ()=> Array.from({ length:36 }, (_, i)=>{ const x = i < 18 ? -1 + i/9 : 1 - (i - 18)/9; return [x*1.02, (i < 18 ? 1 : -1)*.60*(1 - x*x)**.85]; })],              // 目
  luck:  [0xffffff, ()=> ring(64, (i, a)=> .36 + .60*Math.abs(Math.cos(a*2))**.7, Math.PI/4)],                                                                                     // 四つ葉
  roar:  [0x5a6472, ()=> [...Array.from({ length:25 }, (_, i)=>{ const a = 1.05 + i/24*4.18; return [Math.cos(a)*.94 + .16, Math.sin(a)*.94]; }), ...Array.from({ length:19 }, (_, i)=>{ const a = 4.60 - i/18*2.92; return [Math.cos(a)*.70 + .56, Math.sin(a)*.80]; })]],   // 三日月
};
function jewel(id){ const g = G(); if(id === 'cloudy'){ const r = std(0x7a7486, { roughness:.95 }); g.add(mesh(rock(.86, .05, 2), r), mesh(crystal(.8, .20), glass(0xbfa8ff, { emissive:0x8a5cff, emissiveIntensity:.5 }), .30, .10, .55, .9, 0, -.5)); return g; }
  const [c, f] = JEWEL_SHAPES[id], m = std(c, { roughness:.10, metalness:.05, emissive:c, emissiveIntensity:id === 'luck' ? .15 : .30, flatShading:true }), au = gold(), one = (P)=>{ const A = P.reduce((s, p, i)=>{ const q = P[(i + 1) % P.length]; return s + p[0]*q[1] - q[0]*p[1]; }, 0); if(A < 0) P = P.reverse(); return G(mesh(slab(P, .16, 0, .16), au, 0, 0, -.26), mesh(slab(P, .20, 0, .05), m, 0, 0, -.02)); };
  if(id === 'crack'){ const L = [[-.10, .96], [-.80, .56], [-.88, -.40], [-.34, -.94], [-.06, -.50], [-.34, -.12], [-.04, .34]], R = [[.26, .92], [.84, .46], [.86, -.48], [.10, -.98], [.36, -.48], [.06, -.06], [.36, .38]]; const a = one(L), b = one(R); a.rotation.z = .10; b.rotation.z = -.10; a.position.x = -.12; b.position.x = .12; g.add(a, b); }
  else g.add(one(f()));
  if(id === 'eye') g.add(mesh(new THREE.SphereGeometry(.30, 24, 16), std(0x2a0a4a, { roughness:.1 }), 0, 0, .18), mesh(new THREE.SphereGeometry(.10, 12, 8), std(0xffffff, { emissive:0xffffff, emissiveIntensity:.8 }), .10, .12, .42));
  if(id === 'aim') g.add(mesh(new THREE.TorusGeometry(.62, .075, 10, 44), au, 0, 0, .12)); if(id === 'guard') g.add(mesh(new THREE.BoxGeometry(.13, 1.25, .10), au, 0, -.05, .24), mesh(new THREE.BoxGeometry(1.05, .13, .10), au, 0, .16, .24));
  if(id === 'wind' || id === 'luck') g.add(mesh(new THREE.SphereGeometry(.17, 16, 12), au, 0, 0, .22)); if(id === 'power') g.add(mesh(new THREE.SphereGeometry(.26, 16, 12).scale(.8, 1.3, .5), std(0xffc04a, { emissive:0xff8a00, emissiveIntensity:1.0 }), 0, -.36, .22));
  return tilt(g, 0, .10, 0); }
export const JEWELS = [...Object.keys(JEWEL_SHAPES), 'cloudy'].map(k=> 'jewel_' + k);
/* 宝珠: 中が渦巻いて光る珠を、主の爪がつかんでいる */
function orb(c, em, claw){ const g = G(), m = std(claw, { roughness:.35, metalness:.2 });
  g.add(mesh(new THREE.SphereGeometry(.70, 48, 32), glass(em, { emissive:c, emissiveIntensity:.32, opacity:.80, envMapIntensity:.55 }), 0, .16, 0), mesh(new THREE.SphereGeometry(.26, 24, 16), std(0xffffff, { emissive:c, emissiveIntensity:1.5 }), 0, .16, 0));
  for(let k=0;k<3;k++) g.add(mesh(tube(Array.from({ length:9 }, (_, i)=>{ const a = i*.62 + k*2.09, r = .16 + i*.05; return [Math.cos(a)*r, .16 + (i - 4)*.055, Math.sin(a)*r, .035*Math.sin((i + .6)/9*Math.PI)]; }), 40, 6), std(c, { emissive:c, emissiveIntensity:1.2 })));
  for(let k=0;k<4;k++){ const a = k/4*Math.PI*2 + .5, x = Math.cos(a), z = Math.sin(a); g.add(mesh(tube([[x*.20, -.98, z*.20, .15], [x*.66, -.68, z*.66, .14], [x*.86, -.10, z*.86, .10], [x*.60, .50, z*.60, .006]], 24, 10, .05), m)); }
  g.add(mesh(new THREE.TorusGeometry(.34, .08, 10, 36), gold(), 0, -.86, 0, Math.PI/2)); return g; }
export function itemOf(key, arg, env){ ENV = env; seed = 7; return key.startsWith('jewel_') ? jewel(key.slice(6)) : ITEMS[key](arg); }
// loot3d.js の形(回復のびん・ガッツ飴)。大きさの基準がそろっているのでそのまま使える
export function lootItem(key){ return LOOT[key](); }

/* 籠手(手のひらを下にした片腕)。体に着けたときと同じ色と飾りで、指まで作る */
export function gauntletItem(set, env){
  ENV = env; const K = kit(set, env), g = new THREE.Group(), cap = (r, l)=> new THREE.CapsuleGeometry(r, l, 6, 14);
  g.add(mesh(lathe([[.30, -.55], [.33, -.35], [.42, .15], [.54, .55], [.60, .66], [.55, .66], [.44, .30]], 40), K.base), mesh(new THREE.TorusGeometry(.585, .055, 10, 44), K.trim, 0, .64, 0, Math.PI/2), mesh(new THREE.TorusGeometry(.335, .05, 10, 40), K.trim, 0, -.50, 0, Math.PI/2));
  for(const [y, r] of [[-.18, .385], [.10, .435], [.36, .505]]){ const b = lathe([[r - .02, -.12], [r + .045, -.10], [r + .05, .06], [r, .13]], 40); b.scale(1, 1, 1); const m = mesh(b, K.base, 0, y, 0); g.add(m, mesh(new THREE.TorusGeometry(r + .045, .014, 6, 44), K.C.gl ? K.glow : K.deep, 0, y - .11, 0, Math.PI/2)); }
  const palm = new THREE.SphereGeometry(.34, 24, 18); palm.scale(1.08, .95, .72); g.add(mesh(palm, K.base, 0, -.78, 0));
  for(let i=0;i<4;i++){ const x = -.255 + i*.17, l = [.15, .20, .18, .12][i]; g.add(mesh(cap(.088, l), K.base, x, -1.06, .10, .35, 0, (i - 1.5)*.05), mesh(cap(.080, l*.8), K.base, x*1.02, -1.10 - l, .30, 1.1, 0, 0), mesh(new THREE.SphereGeometry(.10, 14, 10), K.trim, x, -.98, .17)); }
  g.add(mesh(cap(.095, .22), K.base, .36, -.86, .14, .5, 0, .75), mesh(new THREE.OctahedronGeometry(.13), K.C.gl ? K.glow : K.trim, 0, -.72, .26));
  const c = cuffParts(set, K); c.scale.setScalar(.48); c.position.set(.02, .30, 0); g.add(c); g.rotation.set(-.25, .55, -.55); const o = new THREE.Group(); o.add(g); return o;
}

/* 工房の背景。石の炉・金床・武具の棚を1枚の絵に焼く(images/explore/forge_bg.webp)。棚の武具はゲームの装備そのもの */
export function forgeScene(env, armor){
  ENV = env; seed = 11; const g = new THREE.Group(), add = (o, x, y, z, rx, ry, rz)=>{ o.position.set(x, y, z); if(rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0); o.traverse(q=>{ if(q.isMesh) q.castShadow = q.receiveShadow = true; }); g.add(o); return o; };
  const M = (geo, m)=> new THREE.Mesh(geo, m), st = [0x5d5850, 0x6b655b, 0x514c46, 0x736b5e].map(c=> std(c, { roughness:.95, envMapIntensity:.25 })), wood = [0x4b3220, 0x5a3c26, 0x3d291b].map(c=> std(c, { roughness:.85, envMapIntensity:.25 })), iron = std(0x3b4048, { metalness:.85, roughness:.42, envMapIntensity:.5 }), fire = std(0xff8a20, { emissive:0xff5a04, emissiveIntensity:.8 });
  const brick = (w, h, d)=>{ const b = new THREE.BoxGeometry(w - .04, h - .04, d, 2, 2, 2), p = b.attributes.position; for(let i=0;i<p.count;i++) p.setXYZ(i, p.getX(i) + jit(.018), p.getY(i) + jit(.018), p.getZ(i) + jit(.03)); b.computeVertexNormals(); return b; };
  // 床の石畳と奥の壁
  for(let x=-9;x<9;x++) for(let z=-2;z<7;z++) add(M(brick(1.05, .3, 1.05), st[(rnd()*4) | 0]), x*1.05 + (z%2)*.5, -.17 + jit(.02), z*1.05);
  for(let y=0;y<10;y++) for(let x=-9;x<10;x++) add(M(brick(1.15, .55, .4), st[(rnd()*4) | 0]), x*1.15 + (y%2)*.57, y*.55 + .27, -2.6 + jit(.03));
  for(const x of [-7.2, -2.4, 2.7, 7.4]) add(M(new THREE.BoxGeometry(.42, 6, .42), wood[0]), x, 3, -2.2); add(M(new THREE.BoxGeometry(20, .5, .6), wood[1]), 0, 4.75, -2.1); for(let i=-6;i<7;i++) add(M(new THREE.BoxGeometry(.3, .35, 7), wood[i&1]), i*1.6, 5.2, .6);
  // 炉
  const fx = -4.6; for(let y=0;y<9;y++) for(let i=0;i<7;i++){ const x = -1.5 + i*.5 + (y%2)*.12; if(y > 1 && y < 5 && Math.abs(x) < 1.05 - (y === 4 ? .35 : 0)) continue; const k = y > 5 ? 1 - (y - 5)*.17 : 1; add(M(brick(.52, .42, 1.5), st[(rnd()*4) | 0]), fx + x*k, y*.42 + .2, -1.5); }
  add(M(new THREE.BoxGeometry(2.1, 1.4, .1), std(0x140a06)), fx, 1.45, -2.1); add(M(new THREE.CylinderGeometry(.55, .95, 3.2, 8), st[2]), fx, 5.0, -1.6);
  for(let i=0;i<46;i++) add(M(rock(.10 + rnd()*.08, .2, 0), rnd() > .45 ? fire : std(0x1c1614, { roughness:1 })), fx + jit(.85), .90 + rnd()*.12, -1.25 + jit(.42));
  for(let i=0;i<9;i++){ const x = fx + jit(.65), h = .55 + rnd()*.75; add(M(tube([[0, 0, 0, .14], [jit(.1), h*.4, 0, .13], [jit(.16), h*.75, 0, .06], [jit(.2), h, 0, .003]], 12, 7), new THREE.MeshBasicMaterial({ color:i%2 ? 0xffa21a : 0xff5a08 })), x, .95, -1.35 + jit(.25)); }
  add(M(new THREE.BoxGeometry(2.5, .16, .5), iron), fx, .86, -.62);
  // 金床と丸太、赤く焼けた刃、槌
  const ax = -1.35, az = 1.5; add(M(new THREE.CylinderGeometry(.62, .70, .95, 18), wood[1]), ax, .47, az); for(const y of [.2, .75]) add(M(new THREE.TorusGeometry(.67, .035, 8, 30), iron), ax, y, az, Math.PI/2);
  add(M(new THREE.BoxGeometry(.80, .16, .50), iron), ax, 1.03, az); add(M(new THREE.BoxGeometry(.42, .26, .34), iron), ax, 1.22, az); add(M(new THREE.BoxGeometry(1.15, .24, .50), iron), ax, 1.45, az); const hn = new THREE.ConeGeometry(.23, .85, 18); hn.rotateZ(Math.PI/2); hn.scale(1, .75, 1); add(M(hn, iron), ax - .95, 1.47, az);
  add(M(new THREE.BoxGeometry(1.5, .05, .15), std(0xff8a30, { emissive:0xff3a00, emissiveIntensity:.6 })), ax + .15, 1.60, az + .02, 0, .18, 0); const hm = new THREE.Group(); hm.add(mesh(new THREE.CylinderGeometry(.045, .05, 1.1, 10), wood[2]), mesh(new THREE.BoxGeometry(.48, .24, .24), iron, 0, .55, 0)); add(hm, ax + .62, 1.75, az + .10, 1.35, 0, -1.0);
  // 水桶・樽・薪
  add(M(lathe([[.0, 0], [.46, 0], [.56, .7], [.50, .7], [.44, .1]], 24), wood[1]), -2.9, 0, .5); add(M(new THREE.CircleGeometry(.5, 24), std(0x2a6a8a, { metalness:.3, roughness:.05 })), -2.9, .58, .5, -Math.PI/2);
  for(const [x, z] of [[6.5, .3], [7.5, .9]]){ add(M(lathe([[0, 0], [.48, 0], [.60, .5], [.48, 1.1], [0, 1.1]], 24), wood[(x | 0)%3]), x, 0, z); for(const y of [.2, .9]) add(M(new THREE.TorusGeometry(.54, .03, 8, 30), iron), x, y, z, Math.PI/2); } for(let i=0;i<9;i++) add(M(new THREE.CylinderGeometry(.13, .15, 1.3, 9), wood[i%3]), -7.3 + (i%4)*.30 + (i > 3 ? .15 : 0), .15 + ((i/4) | 0)*.25, .6 + jit(.05), Math.PI/2);
  // 武具の棚
  add(M(new THREE.BoxGeometry(5.4, .14, .7), wood[0]), 5.0, 1.55, -1.9); add(M(new THREE.BoxGeometry(5.4, .14, .7), wood[0]), 5.0, 3.05, -1.9); armor.forEach(([o, x, y, s])=>{ o.scale.multiplyScalar(s); add(o, x, y, -1.75); });
  [['longbow', 'scout'], ['hornbow', 'horn'], ['glacier', 'frost'], ['apexbow', 'apex']].forEach(([k, s], i)=>{ const w = weaponParts(k, kit(s, env)); w.scale.setScalar(1.75); add(w, .1 + i*.75, 2.75, -2.15, 0, 0, i%2 ? .10 : -.10); });
  const L = (c, k, x, y, z, d, sh)=>{ const l = new THREE.PointLight(c, k, d, 1.6); l.position.set(x, y, z); if(sh){ l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.004; } g.add(l); };
  L(0xff7a22, 60, fx + .1, 1.6, -.3, 16, true); L(0xffa040, 22, ax + .1, 2.3, az + .7, 7); L(0xffb870, 30, 4.8, 4.3, .6, 10, true); L(0x5a86c8, 26, 1.5, 4.6, 5, 16); g.add(new THREE.HemisphereLight(0x3a4660, 0x2a1408, .55));
  return g;
}

/* 結果画面の背景。日暮れの野営地を1枚の絵に焼く(images/explore/camp_bg.webp)。左1/3はモンスターが立つ場所なので物を置かない */
export function campScene(env){
  ENV = env; seed = 23; const g = new THREE.Group(), M = (geo, m)=> new THREE.Mesh(geo, m);
  const add = (o, x, y, z, rx, ry, rz)=>{ o.position.set(x, y, z); if(rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0); o.traverse(q=>{ if(q.isMesh) q.castShadow = q.receiveShadow = true; }); g.add(o); return o; };
  const wood = [0x4b3220, 0x5a3c26, 0x3d291b].map(c=> std(c, { roughness:.9, envMapIntensity:.2 })), cloth = std(0xb9a27c, { roughness:.95, envMapIntensity:.2 }), red = std(0x9c2a26, { roughness:.9, envMapIntensity:.2 }), stone = std(0x57544f, { roughness:.95, envMapIntensity:.2 }), leaf = std(0x1d3328, { roughness:1, envMapIntensity:.15, flatShading:true });
  // 空(夕焼けから夜へ)と星
  const sky = document.createElement('canvas'); sky.width = 1024; sky.height = 512; const c = sky.getContext('2d'), gr = c.createLinearGradient(0, 0, 0, 512); [[0, '#0b1430'], [.35, '#26305c'], [.56, '#7a4a68'], [.68, '#e07a4a'], [.76, '#ffc070'], [1, '#ffd9a0']].forEach(([t, k])=> gr.addColorStop(t, k)); c.fillStyle = gr; c.fillRect(0, 0, 1024, 512);
  for(let i=0;i<260;i++){ c.fillStyle = `rgba(255,255,255,${rnd()*.7})`; const r = rnd()*1.1 + .3; c.fillRect(rnd()*1024, rnd()*rnd()*250, r, r); }
  for(let i=0;i<26;i++){ const x = rnd()*1024, y = 250 + rnd()*110, w = 80 + rnd()*190; const q = c.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(255,${150 + rnd()*60 | 0},120,.30)`); q.addColorStop(1, 'rgba(255,150,110,0)'); c.save(); c.translate(x, y); c.scale(w, 7 + rnd()*9); c.fillStyle = q; c.fillRect(-1, -1, 2, 2); c.restore(); }
  const st = new THREE.CanvasTexture(sky); st.colorSpace = THREE.SRGBColorSpace; const sm = M(new THREE.PlaneGeometry(130, 65), new THREE.MeshBasicMaterial({ map:st, toneMapped:false, fog:false })); sm.position.set(0, 15, -60); g.add(sm);
  // 遠くの山(重ねて薄く)
  [[-52, 0x8a5a6e, 9, 5], [-44, 0x4f4260, 7, 9], [-36, 0x2b2c44, 4.6, 14]].forEach(([z, col, h, n])=>{ const s = new THREE.Shape(); s.moveTo(-60, -6); for(let i=0;i<=n*6;i++){ const x = -60 + i/(n*6)*120; s.lineTo(x, h*(.25 + .75*Math.abs(Math.sin(i*1.7 + z)*Math.cos(i*.53)))*(i%2 ? .72 : 1)); } s.lineTo(60, -6); const m = M(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color:col, toneMapped:false })); m.position.z = z; g.add(m); });
  // 地面
  const gg = new THREE.PlaneGeometry(90, 60, 150, 100); gg.rotateX(-Math.PI/2); const p = gg.attributes.position, col = []; for(let i=0;i<p.count;i++){ const x = p.getX(i), z = p.getZ(i), k = Math.sin(x*.7)*Math.cos(z*.9)*.5 + .5, path = Math.exp(-Math.pow((x + z*.12 - .5)/3.6, 2)); p.setY(i, jit(.035) + (z < -14 ? (-14 - z)*.05 : 0)); const a = new THREE.Color(0x2f3d22).lerp(new THREE.Color(0x44502a), k).lerp(new THREE.Color(0x5d4833), path*.85); a.multiplyScalar(.85 + rnd()*.3); col.push(a.r, a.g, a.b); }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); gg.computeVertexNormals(); const gm = M(gg, new THREE.MeshStandardMaterial({ vertexColors:true, roughness:1 })); gm.receiveShadow = true; gm.position.z = -14; g.add(gm);
  // 草
  const blade = new THREE.ConeGeometry(.022, .42, 3); blade.translate(0, .2, 0); const N = 5200, gi = new THREE.InstancedMesh(blade, std(0x5b7034, { roughness:1, envMapIntensity:.2 }), N), o = new THREE.Object3D(); let n = 0; for(let i=0;i<N;i++){ const x = jit(16), z = 5 - rnd()*24; if(Math.abs(x + z*.12 - .5) < 2.4 + rnd()*1.8 && z > -12) continue; o.position.set(x, 0, z); o.rotation.set(jit(.35), rnd()*6, jit(.35)); o.scale.setScalar(.55 + rnd()*.8); o.updateMatrix(); gi.setMatrixAt(n, o.matrix); gi.setColorAt(n++, new THREE.Color().setHSL(.20 + rnd()*.06, .35, .16 + rnd()*.16)); } gi.count = n; gi.receiveShadow = true; g.add(gi);
  // 森の影
  for(let i=0;i<70;i++){ const s = i%2 ? 1 : -1, x = s*(9 + rnd()*22), z = -11 - rnd()*17, h = 3.2 + rnd()*3.4, t = new THREE.Group(); t.add(mesh(new THREE.CylinderGeometry(.10, .18, h*.4, 6), wood[2], 0, h*.2, 0)); for(let k=0;k<4;k++) t.add(mesh(new THREE.ConeGeometry(h*(.26 - k*.05), h*.34, 9), leaf, 0, h*(.32 + k*.19), 0, 0, k, 0)); add(t, x, 0, z); }
  // 天幕
  const tent = (s)=>{ const t = new THREE.Group(), w = 1.9*s, h = 2.2*s, d = 2.2*s; const side = (q)=>{ const G = new THREE.PlaneGeometry(1, 1, 8, 8), P = G.attributes.position; for(let i=0;i<P.count;i++){ const u = P.getX(i) + .5, v = P.getY(i) + .5; P.setXYZ(i, q*w*(1 - v)*(1 - .10*Math.sin(v*3.14)), h*v, (u - .5)*2*d); } G.computeVertexNormals(); return new THREE.Mesh(G, cloth); };
    t.add(side(1), side(-1)); const inn = new THREE.Shape(V2([[-w*.98, 0], [w*.98, 0], [0, h*.98]])); t.add(mesh(new THREE.ShapeGeometry(inn), std(0x2a1d14), 0, 0, -d*.9)); const fl = (q)=> mesh(new THREE.ShapeGeometry(new THREE.Shape(V2([[q*w, 0], [q*w*.42, 0], [0, h]]))), cloth, 0, 0, d*.98); t.add(fl(1), fl(-1));
    t.add(mesh(new THREE.CylinderGeometry(.05*s, .05*s, d*2.5, 8), wood[0], 0, h, 0, Math.PI/2)); for(const q of [-1, 1]) for(const z of [-1, 1]) t.add(mesh(new THREE.CylinderGeometry(.045*s, .05*s, h*1.22, 8), wood[1], q*w*.42, h*.52, z*d*1.02, 0, 0, q*.72)); return t; };
  add(tent(1), 4.6, 0, -3.2, 0, -.5, 0); add(tent(.9), 9.0, 0, -5.4, 0, -.9, 0); add(tent(.85), -8.3, 0, -6.4, 0, .7, 0);
  // 旗
  for(const [x, z, s] of [[2.2, -5.4, 1.25], [-5.0, -7.4, 1.2], [7.2, -1.4, 1.1]]){ const b = new THREE.Group(); b.add(mesh(new THREE.CylinderGeometry(.05, .07, 4.3, 8), wood[0], 0, 2.15, 0), mesh(new THREE.CylinderGeometry(.04, .04, 1.3, 8), wood[0], .45, 4.05, 0, 0, 0, Math.PI/2)); const F = new THREE.PlaneGeometry(1.0, 2.1, 8, 12), P = F.attributes.position; for(let i=0;i<P.count;i++) P.setZ(i, Math.sin(P.getY(i)*2.6 + P.getX(i))*.10); F.computeVertexNormals(); b.add(mesh(F, red, .56, 2.95, 0), mesh(new THREE.CircleGeometry(.26, 4), std(0xf0c870, { emissive:0x5a3a10 }), .56, 3.15, .14)); b.scale.setScalar(s); add(b, x, 0, z, 0, jit(.4), 0); }
  // たき火
  const fx = 1.7, fz = -.6; for(let i=0;i<11;i++){ const a = i/11*6.28; add(M(rock(.21 + rnd()*.07, .25, 0), stone), fx + Math.cos(a)*.75, .1, fz + Math.sin(a)*.75, rnd()*3, rnd()*3, 0); }
  for(let i=0;i<6;i++){ const a = i/6*6.28; add(M(new THREE.CylinderGeometry(.075, .09, 1.05, 8), wood[2]), fx + Math.cos(a)*.24, .36, fz + Math.sin(a)*.24, Math.sin(a)*-.6, 0, Math.cos(a)*.6); }
  for(let i=0;i<12;i++){ const a = rnd()*6.28, r = rnd()*.28, h = .55 + rnd()*.8; const f = M(tube([[0, 0, 0, .15], [jit(.1), h*.4, 0, .14], [jit(.16), h*.75, 0, .06], [jit(.2), h, 0, .003]], 12, 7), new THREE.MeshBasicMaterial({ color:[0xff5a08, 0xff8a14, 0xffc040][i%3] })); f.position.set(fx + Math.cos(a)*r, .16, fz + Math.sin(a)*r); g.add(f); }
  for(let i=0;i<40;i++){ const s = M(new THREE.SphereGeometry(.016 + rnd()*.014, 5, 4), new THREE.MeshBasicMaterial({ color:0xffa040 })); s.position.set(fx + jit(1.1), 1 + rnd()*3.4, fz + jit(.8)); g.add(s); }
  // 丸太のいす・木箱・樽・灯り
  add(M(new THREE.CylinderGeometry(.25, .27, 1.9, 14), wood[1]), fx + 1.7, .24, fz + .5, Math.PI/2, 0, .5); add(M(new THREE.CylinderGeometry(.24, .26, 1.7, 14), wood[0]), fx - 1.0, .23, fz - 1.7, 0, .4, Math.PI/2);
  for(const [x, y, z, r, s] of [[6.6, .4, -.2, .3, .8], [7.5, .4, -.5, -.2, .8], [7.0, 1.15, -.35, .1, .66]]){ const b = new THREE.Group(); b.add(mesh(new THREE.BoxGeometry(1, 1, 1), wood[1])); for(const q of [-1, 1]) for(const t of [-1, 1]) b.add(mesh(new THREE.BoxGeometry(.13, 1.06, .13), wood[2], q*.48, 0, t*.48), mesh(new THREE.BoxGeometry(1.06, .13, .13), wood[2], 0, q*.48, t*.48)); b.scale.setScalar(s); add(b, x, y, z, 0, r, 0); }
  add(M(lathe([[0, 0], [.40, 0], [.50, .45], [.40, .95], [0, .95]], 22), wood[0]), 8.4, 0, .3);
  for(const [x, z] of [[3.4, -1.5], [-6.3, -4.6]]){ add(M(new THREE.CylinderGeometry(.045, .06, 2.1, 8), wood[0]), x, 1.05, z); const l = M(new THREE.CylinderGeometry(.12, .12, .26, 8), new THREE.MeshBasicMaterial({ color:0xffd080 })); l.position.set(x, 2.1, z + .16); g.add(l); L(0xffa850, 7, x, 2.1, z + .4, 7); }
  function L(c, k, x, y, z, d, sh){ const l = new THREE.PointLight(c, k, d, 1.6); l.position.set(x, y, z); if(sh){ l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.004; } g.add(l); }
  L(0xff8a34, 46, fx, 1.1, fz + .1, 17, true); L(0xffb070, 16, -4.2, 3.0, 2.6, 9);
  const sun = new THREE.DirectionalLight(0xff9a5a, 1.5); sun.position.set(-8, 5, -14); g.add(sun, new THREE.HemisphereLight(0x5a6aa8, 0x3a2414, 1.0));
  return g;
}
