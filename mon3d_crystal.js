/* =====================================================================
   強化個体(結晶)の見た目。mon3d_boss.js から使う。

   体の一部が色の違う結晶に覆われ、目と息が同じ色に光る。
   ・1体ごとの表は CRYSTAL(色と、生える5か所)。表に無いボスにも自動で生える。
   ・表の場所にいちばん近い体の網の点へ生やす。その点と同じ骨に付くので、どんな動きでも体から離れない。
   ・部位破壊で欠ける所の中には生やさない(欠けたあとに宙へ残らない)。
   ・当たり判定は変えない。
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

/* ボスごとの結晶の色。体の色と反対の色を選ぶ(遠くからでも強化個体と分かるように) */
export const CRYSTAL = {
  // color=色 / at=結晶の中心 [x, y, z, 覆う半径](モデルの元の形。x=本人の左、y=上、z=正面)。1つ目がいちばん大きい。左右をそろえない
  metag_ssr:     { color:'#00b8ff', at:[[.40, 1.62, -.02, .36], [-.12, 1.42, -.34, .26], [-.34, .78, .12, .22], [.10, .70, -.52, .24], [.30, .60, .16, .16]] },
  garurumon_ssr: { color:'#ff8a00', at:[[.34, 1.24, .34, .38], [-.12, 1.52, -.22, .28], [-.30, 1.24, -.62, .26], [.26, .70, .46, .22], [-.26, 1.36, .40, .24]] },
  ganon_ssr:     { color:'#00e08a', at:[[.40, 1.24, -.04, .32], [-.06, 1.10, -.24, .24], [-.42, 1.26, -.04, .20], [.16, .62, .10, .17], [0, .76, .20, .15]] },
  zod_ssr:       { color:'#ff1438', at:[[.40, 1.56, -.04, .36], [-.10, 1.50, -.32, .26], [-.34, .82, .10, .24], [.46, 1.16, .16, .20], [.18, .60, .16, .17]] },
  uneb:          { color:'#00c8c0', at:[[.20, 1.46, .02, .32], [-.24, 1.02, -.06, .26], [.26, .50, -1.42, .24], [-.22, .44, -1.86, .18], [.30, .74, .0, .18]] },
  yukizna:       { color:'#b414ff', at:[[.40, 1.44, .02, .34], [-.20, 1.04, .30, .24], [-.62, 1.46, -.12, .22], [.10, .66, -.36, .22], [.22, .60, .10, .16]] },
  doromag:       { color:'#0a9cff', at:[[.62, 1.18, .30, .42], [-.66, 1.02, .16, .32], [.30, 1.30, -.70, .30], [.76, .42, .62, .22], [-.12, .92, .96, .20]] },
  shidara:       { color:'#8a3cff', at:[[.44, 1.46, .70, .26], [-.14, 1.50, .22, .24], [.16, 1.22, -.92, .30], [-.42, 1.18, -.38, .18], [-.18, 1.02, -.60, .22]] },
};
const ANY = { color:'#a040ff' }, SPOTS = 5;      // 表に無いボスは、上向きの所を互いに離して自動で選ぶ
export const CRYSTAL_SPOTS = SPOTS;
export const crystalColor = (key)=> (CRYSTAL[key] || ANY).color;

const rng = (s)=> ()=>{ s = (s*1664525 + 1013904223) >>> 0; return s/4294967296; };
const v = ()=> new THREE.Vector3();

/* 結晶が生える中心を選ぶ。上向きで、頭より後ろ、互いに離れた点 */
function pickSpots(geo, D, r, at){
  const P = geo.attributes.position, N = geo.attributes.normal, W = geo.attributes.skinWeight, spots = [], c = v().fromArray(D.cut.c), eye = v().fromArray(D.eye);
  geo.computeBoundingBox(); const bb = geo.boundingBox, H = bb.max.y - bb.min.y;
  const pool = [];
  for(let i = 0; i < P.count; i++){
    const p = v().fromBufferAttribute(P, i), n = v().fromBufferAttribute(N, i);
    if(at ? n.y < -.35 : n.y < .25 || Math.abs(n.x) > .92 || p.y < bb.min.y + H*.22 || Math.abs(p.x) > 1.05 || W.getX(i) < .45) continue;
    if(p.distanceTo(c) < D.cut.r + .10 || Math.hypot(Math.abs(p.x) - eye.x, p.y - eye.y, p.z - eye.z) < .22) continue;
    pool.push({ i, p, n, j:r() });
  }
  if(!pool.length) return spots;
  if(at) return at.map(([x, y, z, rr])=>{ const c0 = v().set(x, y, z); return { ...pool.reduce((a, b)=> b.p.distanceToSquared(c0) < a.p.distanceToSquared(c0) ? b : a), pool, r:rr }; });
  spots.push(pool.reduce((a, b)=> b.p.y*.6 + b.p.x*.35 + b.j*.25 > a.p.y*.6 + a.p.x*.35 + a.j*.25 ? b : a));      // 1つ目は左肩から背の高い所。左右をそろえない
  while(spots.length < SPOTS){
    let best = null, bs = -1;
    for(const q of pool){ let d = 9; for(const s of spots) d = Math.min(d, q.p.distanceTo(s.p)); const w = Math.min(d, .75) + q.n.y*.14 + q.j*.22; if(w > bs){ bs = w; best = q; } }
    spots.push(best);
  }
  return spots.map((s, k)=> ({ ...s, pool, r:(k ? .19 + .10*r() : .36) }));
}

/* 六角柱の結晶を1本、配列へ足す */
function shard(out, base, dir, len, rad, si, sw, r){
  const s = v().crossVectors(dir, Math.abs(dir.y) < .9 ? v().set(0, 1, 0) : v().set(1, 0, 0)).normalize(), t = v().crossVectors(dir, s), ring = (h, k)=> Array.from({ length:6 }, (_, i)=>{ const a = i*Math.PI/3, w = rad*k*w6[i]; return v().copy(base).addScaledVector(dir, h).addScaledVector(s, Math.cos(a)*w).addScaledVector(t, Math.sin(a)*w); });
  const w6 = Array.from({ length:6 }, ()=> .78 + .40*r()), A = ring(-.05, .72), B = ring(len*(.52 + .16*r()), 1), top = v().copy(base).addScaledVector(dir, len).addScaledVector(s, rad*.25*(r() - .5));
  const tri = (a, b, c, ha, hb, hc)=>{ const n = v().subVectors(b, a).cross(v().subVectors(c, a)).normalize(); for(const [p, h] of [[a, ha], [b, hb], [c, hc]]){ out.p.push(p.x, p.y, p.z); out.n.push(n.x, n.y, n.z); out.h.push(h); out.si.push(...si); out.sw.push(...sw); } };
  for(let i = 0; i < 6; i++){ const j = (i + 1)%6; tri(A[i], A[j], B[j], 0, 0, .6); tri(A[i], B[j], B[i], 0, .6, .6); tri(B[i], B[j], top, .6, .6, 1); }
}

/* 結晶の網を作って、体と同じ骨へつなぐ */
export function growCrystal(it, key){
  if(it.cry) return it.cry;
  const mesh = it.lod ? it.lod[0] : it.mesh, D = it.bossDef, geo = mesh.geometry, r = rng(key.length*97 + key.charCodeAt(0)*13 + 5), spots = pickSpots(geo, D, r, (CRYSTAL[key] || ANY).at), col = new THREE.Color(crystalColor(key));
  const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, out = { p:[], n:[], h:[], si:[], sw:[] };
  spots.forEach((s, k)=>{
    const near = s.pool.filter(q=> q.p.distanceTo(s.p) < s.r).sort((a, b)=> a.j - b.j), n = k ? 7 : 12;
    for(let i = 0; i < n && near.length; i++){
      const q = i ? near[(i*7) % near.length] : s, far = q.p.distanceTo(s.p)/s.r, len = (k ? 1.55 : 1.95)*s.r*(i ? (1 - .55*far)*(.55 + .5*r()) : 1), lean = v().subVectors(q.p, s.p).multiplyScalar(1.5);
      const dir = v().copy(q.n).multiplyScalar(.75).add(lean).add(v().set((r() - .5)*.35, .30, (r() - .5)*.35 - .10)).normalize();
      shard(out, q.p, dir, len, len*(.13 + .05*r()) + .012, [0, 1, 2, 3].map(c=> SI.getComponent(q.i, c)), [0, 1, 2, 3].map(c=> SW.getComponent(q.i, c)), r);
    }
  });
  const g = new THREE.BufferGeometry(), f = (n, a, s)=> g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  f('position', out.p, 3); f('normal', out.n, 3); f('aH', out.h, 1); f('skinWeight', out.sw, 4); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.si, 4));
  const uT = { value:0 }, mat = new THREE.MeshStandardMaterial({ color:col, roughness:.14, metalness:.05 });
  mat.onBeforeCompile = (s)=>{
    s.uniforms.uT = uT; s.uniforms.uC = { value:col };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aH; varying float vH; varying vec3 vB;').replace('#include <project_vertex>', '#include <project_vertex>\nvH = aH; vB = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying vec3 vB; uniform float uT; uniform vec3 uC;').replace('#include <opaque_fragment>', `
vec3 cV = normalize(vViewPosition); float cR = pow(1. - abs(dot(normal, cV)), 1.6), beat = .75 + .25*sin(uT*2.2 + vB.y*5. + vB.z*3.);
float vein = smoothstep(.10, .0, abs(fract(vH*2.3 + dot(vB, vec3(3.1, 1.7, 2.3))) - .5) - .02);
outgoingLight *= mix(.30, .80, vH);
outgoingLight += uC*(.05 + .42*(1. - vH)*beat + .55*cR) + mix(uC, vec3(1.), .7)*(.34*pow(vH, 6.) + .14*vein*cR);
#include <opaque_fragment>`);
  };
  const m = new THREE.SkinnedMesh(g, mat); m.frustumCulled = false; m.name = 'crystal'; m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.scale.copy(mesh.scale); mesh.parent.add(m); m.updateMatrixWorld(true); m.bind(mesh.skeleton, mesh.bindMatrix);
  // 息: 口の先から前へ流れて消える光の粒
  const puffs = [], bones = it.rig.bones, head = bones.jaw || bones.head, pg = new THREE.IcosahedronGeometry(1, 2);
  if(head){
    const at = v().fromArray(D.eye); at.set(0, at.y - .16, at.z + .12).sub(it.rig.absRest(head.name));
    for(let i = 0; i < 5; i++){
      const pm = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{ uC:{ value:col }, uA:{ value:0 } },
        vertexShader:'varying vec3 n, w; void main(){ vec4 p = modelViewMatrix*vec4(position, 1.); w = -p.xyz; n = normalMatrix*normal; gl_Position = projectionMatrix*p; }',
        fragmentShader:'varying vec3 n, w; uniform vec3 uC; uniform float uA; void main(){ float k = pow(abs(dot(normalize(n), normalize(w))), 2.6); gl_FragColor = vec4(mix(uC, vec3(1.), .35*k)*1.1, k*uA); }' });
      const b = new THREE.Mesh(pg, pm); b.frustumCulled = false; b.userData = { at, i, x:r() - .5, y:r() - .5 }; head.add(b); puffs.push(b);
    }
  }
  return it.cry = { mesh:m, uT, puffs, spots:spots.map(s=> new THREE.Vector4(s.p.x, s.p.y, s.p.z, s.r)), color:col, free(){ m.removeFromParent(); g.dispose(); mat.dispose(); pg.dispose(); for(const b of puffs){ b.removeFromParent(); b.material.dispose(); } } };
}
/* 1コマ分。w=光の強さ(眠り・討伐で弱まる) */
export function tickCrystal(c, t, w){
  c.uT.value = t;
  for(const b of c.puffs){ const { at, i, x, y } = b.userData, u = (t*.55 + i/c.puffs.length) % 1; b.position.set(at.x + x*.16*u, at.y + (y*.10 + .05)*u, at.z + .04 + .44*u); b.scale.setScalar(.03 + .11*u); b.material.uniforms.uA.value = .62*Math.sin(Math.PI*Math.min(1, u*1.25))*(1 - u)*w; b.visible = w > .02; }
}
