/* =====================================================================
   落ちているアイテムの立体(window.__aramonLoot)

   ・形はここでコードから作り、向きを少しずつ変えた姿を1枚の絵(アトラス)に焼いておく。試合中は render.js の
     drawLootItem がその絵を貼るだけなので、420個撒かれても重くならず、通常マップでもリアルマップでも同じに見える
   ・焼くのは最初の試合の前後に1種類ずつ(1コマに1つ)。焼き終わるまで・焼けない端末では従来の絵のまま
   ・WebGLは焼き終わったら捨てる(常に持つ文脈を増やさない)
   ・種類を足すときは MODELS へ1行。絵の中心はアイテムの中心、1マスの1辺は FRAME_UNITS(render.js の描画単位)
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

const FRAMES = 20, PX = 128, SWAY = 50*Math.PI/180;   // 左右へゆっくり首を振る。端から端までを FRAMES 枚に分ける
const VIEW = 2.7;                                     // 1マスに入る高さ(下の形の単位)

const std = (color, o)=> new THREE.MeshStandardMaterial({ color, roughness:.45, metalness:0, ...o });
const gold = ()=> std(0xf2c14e, { metalness:.95, roughness:.26 });
const mesh = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0)=>{ const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const lathe = (pts, n = 40)=> new THREE.LatheGeometry(pts.map(([x, y])=> new THREE.Vector2(x, y)), n);
function tex(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/* 油のびん。中の油が光を含んで見えるよう、内側だけ少し自分で光らせる */
function bottle(prof, neck, oil, k){
  const g = new THREE.Group(), inner = prof.map(([x, y], i)=> [Math.max(0, x - .09), i === 0 ? y + .06 : y]).filter(([, y])=> y < neck - .18);
  inner.push([0, inner[inner.length - 1][1]]);
  g.add(mesh(lathe(inner), std(oil, { roughness:.2, emissive:oil, emissiveIntensity:.16 })));
  g.add(mesh(lathe(prof), new THREE.MeshStandardMaterial({ color:0xfff4dc, roughness:.06, metalness:.1, transparent:true, opacity:.30, envMapIntensity:2.2, depthWrite:false })));
  const top = prof[prof.length - 1];
  g.add(mesh(new THREE.TorusGeometry(top[0] + .02, .07, 10, 28), k > 0 ? gold() : std(0x8a6a44), 0, top[1], 0, Math.PI/2));
  g.add(mesh(new THREE.CylinderGeometry(top[0]*.95, top[0]*.78, .34, 20), std(0x9a6b3f, { roughness:.9 }), 0, top[1] + .15, 0));
  return g;
}
function ticketTexture(back){
  return tex(512, 300, (g, w, h)=>{
    const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#d7efff'); bg.addColorStop(.5, '#7fc1f5'); bg.addColorStop(1, '#4b8fd6'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffe49a'; g.lineWidth = 16; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.85)'; g.strokeRect(34, 34, w - 68, h - 68);
    g.save(); g.translate(w*.5, h*.5); g.globalAlpha = .30; g.fillStyle = '#fff'; for(let i=0;i<18;i++){ g.rotate(Math.PI/9); g.beginPath(); g.moveTo(0, 0); g.lineTo(300, -16); g.lineTo(300, 16); g.fill(); } g.restore();
    g.setLineDash([12, 10]); g.strokeStyle = 'rgba(20,50,90,.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(w*.74, 40); g.lineTo(w*.74, h - 40); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#123a63'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 118px sans-serif'; if(!back) g.fillText('修行', w*.40, h*.52);
    g.save(); g.translate(w*.855, h*.5); g.fillStyle = '#ffdf7a'; g.strokeStyle = '#a8741a'; g.lineWidth = 5; g.beginPath(); for(let i=0;i<10;i++){ const r = i%2 ? 20 : 46, a = i*Math.PI/5 - Math.PI/2; g.lineTo(Math.cos(a)*r, Math.sin(a)*r); } g.closePath(); g.fill(); g.stroke(); g.restore();
  });
}
export const MODELS = {   // tools/explore_items.js も使う
  oilS: ()=> bottle([[0, -.85], [.50, -.85], [.72, -.62], [.78, -.30], [.66, .06], [.34, .30], [.24, .42], [.24, .62], [.30, .66]], .30, 0x9c5410, 0),
  oilM: ()=>{ const g = bottle([[0, -.95], [.60, -.95], [.72, -.82], [.72, .02], [.56, .32], [.30, .50], [.24, .60], [.24, .82], [.31, .86]], .60, 0xc46f0a, 1); g.add(mesh(new THREE.CylinderGeometry(.735, .735, .10, 40, 1, true), gold(), 0, -.72, 0), mesh(new THREE.CylinderGeometry(.735, .735, .07, 40, 1, true), gold(), 0, -.02, 0)); return g; },
  oilL: ()=>{ const g = bottle([[0, -.98], [.42, -.98], [.46, -.90], [.62, -.66], [.86, -.20], [.84, .14], [.58, .44], [.32, .58], [.26, .68], [.26, .90], [.35, .95]], .70, 0xe88a06, 1);
    g.add(mesh(new THREE.TorusGeometry(.865, .055, 10, 44), gold(), 0, -.06, 0, Math.PI/2), mesh(new THREE.CylinderGeometry(.50, .56, .12, 32), gold(), 0, -.98, 0));
    for(const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(.30, .055, 10, 24, Math.PI*1.15), gold(), s*.56, .50, 0, 0, 0, s > 0 ? -Math.PI*.60 : Math.PI*.45));
    g.add(mesh(new THREE.OctahedronGeometry(.17), std(0xff5a3c, { emissive:0xff3a1c, emissiveIntensity:.8, roughness:.15 }), 0, -.06, .90)); return g; },
  ticket: ()=>{ const g = new THREE.Group(), geo = new THREE.BoxGeometry(2.0, 1.17, .05, 24, 1, 1), p = geo.attributes.position; for(let i=0;i<p.count;i++) p.setZ(i, p.getZ(i) + .11*Math.sin(p.getX(i)*1.9)); geo.computeVertexNormals();
    const e = std(0xffe2a0, { metalness:.7, roughness:.35 }); g.add(new THREE.Mesh(geo, [e, e, e, e, std(0xffffff, { map:ticketTexture(false), roughness:.38, metalness:.15 }), std(0xffffff, { map:ticketTexture(true), roughness:.38 })])); g.rotation.z = .12; return g; },
  guts: ()=>{ const g = new THREE.Group(), t = tex(256, 128, (c, w, h)=>{ c.fillStyle = '#ff5f86'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffe6ee'; c.lineWidth = 15; for(let i=-4;i<12;i++){ c.beginPath(); c.moveTo(i*43, 0); c.lineTo(i*43 + 70, h); c.stroke(); } });
    const b = mesh(new THREE.SphereGeometry(.66, 36, 24), std(0xffffff, { map:t, roughness:.14, envMapIntensity:1.4 }), 0, 0, 0, 0, 0, Math.PI/2); g.add(b);
    for(const s of [-1, 1]){ const f = lathe([[.10, 0], [.16, .10], [.40, .34], [.52, .54]], 28), q = f.attributes.position; for(let i=0;i<q.count;i++){ const a = Math.atan2(q.getZ(i), q.getX(i)), r = 1 + .22*Math.sin(a*7)*(q.getY(i)/.5); q.setX(i, q.getX(i)*r); q.setZ(i, q.getZ(i)*r*.62); } f.computeVertexNormals();
      g.add(mesh(f, std(0xffb3c8, { roughness:.3, side:THREE.DoubleSide, emissive:0xff6f96, emissiveIntensity:.15 }), s*.58, 0, 0, 0, 0, -s*Math.PI/2)); }
    g.rotation.z = -.32; return g; },
  weight: ()=>{ const g = new THREE.Group(), iron = std(0x39404d, { metalness:.8, roughness:.42 }); g.add(mesh(new THREE.CylinderGeometry(.09, .09, 2.3, 18), std(0xd6dbe4, { metalness:1, roughness:.25 }), 0, 0, 0, 0, 0, Math.PI/2));
    for(const s of [-1, 1]) for(const [x, r, w] of [[.52, .78, .20], [.75, .62, .17], [.93, .44, .14]]){ g.add(mesh(new THREE.CylinderGeometry(r, r, w, 40), iron, s*x, 0, 0, 0, 0, Math.PI/2), mesh(new THREE.TorusGeometry(r*.86, .035, 8, 40), std(0xff9a3d, { metalness:.5, roughness:.3, emissive:0xff6a10, emissiveIntensity:.35 }), s*(x + w*.52), 0, 0, 0, Math.PI/2)); }
    g.rotation.z = .30; return g; },
  meditate: ()=>{ const g = new THREE.Group(), pet = new THREE.SphereGeometry(1, 16, 12); pet.scale(.20, .52, .07); pet.translate(0, .46, 0);
    for(const [n, tilt, col, sc, o] of [[10, 1.05, 0x1f8f86, 1.15, 0], [9, .66, 0x3fc2b4, 1.12, .3], [7, .30, 0xa8fff0, .92, .1]]) for(let i=0;i<n;i++){ const p = new THREE.Group(); p.rotation.y = i/n*Math.PI*2 + o; p.add(mesh(pet, std(col, { roughness:.35, emissive:col, emissiveIntensity:.12 }), 0, 0, .10, tilt)); p.scale.setScalar(sc); p.position.y = -.42; g.add(p); }
    g.add(mesh(new THREE.SphereGeometry(.27, 28, 20), std(0xffffff, { roughness:.08, emissive:0x9ffff0, emissiveIntensity:.75 }), 0, .34, 0)); return g; },
  pool: ()=>{ const g = new THREE.Group(), t = tex(512, 64, (c, w, h)=>{ for(let i=0;i<8;i++){ c.fillStyle = i%2 ? '#f7fbff' : '#ff5a4d'; c.fillRect(i*w/8, 0, w/8, h); } });
    g.add(mesh(new THREE.TorusGeometry(.72, .30, 22, 56), std(0xffffff, { map:t, roughness:.22 }), 0, 0, 0, Math.PI/2));
    g.add(mesh(new THREE.CircleGeometry(.60, 40), std(0x35b4ee, { roughness:.05, metalness:.2, emissive:0x1580c0, emissiveIntensity:.5 }), 0, .02, 0, -Math.PI/2)); 
    for(const [x, y, z, r] of [[-.2, .42, .1, .13], [.18, .66, -.1, .09], [.02, .30, .22, .07]]) g.add(mesh(new THREE.SphereGeometry(r, 18, 14), std(0xbfeaff, { roughness:.03, emissive:0x4fb8ee, emissiveIntensity:.35 }), x, y, z));
    g.rotation.x = .42; g.position.y = -.12; return g; },
  floor: ()=>{ const g = new THREE.Group(), cs = [0xff3fa6, 0x35d3ff, 0xffd23f, 0x7dff5a, 0xb36bff]; g.add(mesh(new THREE.BoxGeometry(1.66, .22, 1.66), std(0x232735, { metalness:.6, roughness:.4 }), 0, -.16, 0));
    for(let i=0;i<9;i++){ const c = cs[(i*3 + (i/3|0))%5], up = [0, .16, 0, .30, 0, .10, 0, .22, 0][i]; g.add(mesh(new THREE.BoxGeometry(.48, .16 + up, .48), std(c, { emissive:c, emissiveIntensity:.30, roughness:.25 }), (i%3 - 1)*.53, up/2, ((i/3|0) - 1)*.53)); }
    g.rotation.set(.40, .5, 0); g.position.y = -.08; return g; },
};
const DISC = 'deathDisc';
const ORDER = [...Object.keys(MODELS), DISC];

let atlas = null, actx = null, done = 0, state = 'idle', R = null, scene, cam, env;
function studio(){      // 映り込み用の簡単な部屋: 上が明るい空、左右に細長い明かり
  const s = new THREE.Scene(), box = (c, k, x, y, z, w, h, d)=>{ const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color:new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color:0x4a5568, side:THREE.BackSide })));
  box(0xffffff, 3, 0, 12, 2, 12, .3, 8); box(0xfff0d8, 3.6, -12, 4, 6, .3, 9, 3); box(0xbfd8ff, 4, 12, 3, 4, .3, 9, 2); box(0x5a4632, 1, 0, -10, 0, 30, .3, 30);
  const g = new THREE.PMREMGenerator(R), t = g.fromScene(s, .03).texture; g.dispose(); return t;
}
function start(){
  state = 'baking';
  try{
    R = new THREE.WebGLRenderer({ antialias:true, alpha:true, premultipliedAlpha:true }); R.setPixelRatio(1); R.setSize(FRAMES*PX, PX, false);
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.setScissorTest(true);
    scene = new THREE.Scene(); env = scene.environment = studio();
    const k = new THREE.DirectionalLight(0xfff0da, 1.9), b = new THREE.DirectionalLight(0x9fc4ff, 1.8); k.position.set(-2.4, 3.4, 3.4); b.position.set(2.6, 1.6, -3); scene.add(k, b);
    cam = new THREE.PerspectiveCamera(18, 1, .1, 60);
    atlas = document.createElement('canvas'); atlas.width = FRAMES*PX; atlas.height = ORDER.length*PX; actx = atlas.getContext('2d');
    requestAnimationFrame(bake);
  }catch(e){ state = 'failed'; console.warn('アイテムの立体を作れないので従来の絵で描く', e); }
}
let discMap = null;
function discModel(){   // 円盤石は召喚・ガチャと同じ絵を貼った厚みのある石(発注者決定 2026-08-14: 場面ごとに別の石に見せない)
  const C = [259/512, 245/512], r = 186/512, pf = [[0,.085],[.90,.085],[.94,.095],[.985,.08],[1,.05],[1,-.12],[.96,-.16],[0,-.16]], g = lathe(pf, 64), p = g.attributes.position, uv = g.attributes.uv;
  for(let i=0;i<p.count;i++) uv.setXY(i, C[0] + p.getX(i)*r*.985, 1 - C[1] - p.getZ(i)*r*.985);
  return new THREE.Mesh(g, std(0xd2c4b4, { map:discMap, roughness:.8, envMapIntensity:.55 }));
}
function bake(){
  if(document.hidden){ setTimeout(bake, 500); return; }
  const key = ORDER[done];
  if(key === DISC && !discMap){ new THREE.TextureLoader().load('images/summon_disk.png', (t)=>{ t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; discMap = t; bake(); }, undefined, ()=> finish()); return; }
  try{
    const disc = key === DISC, m = disc ? discModel() : MODELS[key](), hold = new THREE.Group(); hold.add(m); scene.add(hold);
    const pitch = disc ? 35.8*Math.PI/180 : 13*Math.PI/180, d = VIEW/2/Math.tan(9*Math.PI/180); cam.position.set(0, Math.sin(pitch)*d, Math.cos(pitch)*d); cam.lookAt(0, 0, 0);   // 円盤は render.js の光の輪(縦横比 DEATH_DISC_FACE_RATIO)と同じ傾き
    R.setClearColor(0, 0);
    for(let i=0;i<FRAMES;i++){ hold.rotation.y = (i/(FRAMES - 1)*2 - 1)*(disc ? Math.PI/2 : SWAY); R.setViewport(i*PX, 0, PX, PX); R.setScissor(i*PX, 0, PX, PX); R.clear(); R.render(scene, cam); }
    actx.drawImage(R.domElement, 0, done*PX); scene.remove(hold);
    hold.traverse((o)=>{ if(o.isMesh){ o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((x)=>{ if(x.map) x.map.dispose(); x.dispose(); }); } });
  }catch(e){ console.warn('アイテムの立体', key, e); }
  if(++done < ORDER.length) requestAnimationFrame(bake); else finish();
}
function finish(){ state = 'ready'; if(env) env.dispose(); R.dispose(); R.forceContextLoss(); R = scene = null; }

/* key の絵が焼けていれば true。sway(-1〜1)の向きの1マスを、中心 (x, y)・1辺 size で貼る */
function draw(ctx, key, sway, x, y, size){
  const row = ORDER.indexOf(key); if(row < 0) return false;
  if(row >= done){ if(state === 'idle') start(); return false; }
  const f = Math.max(0, Math.min(FRAMES - 1, Math.round((sway + 1)/2*(FRAMES - 1))));
  ctx.drawImage(atlas, f*PX, row*PX, PX, PX, x - size/2, y - size/2, size, size); return true;
}
window.__aramonLoot = { draw, VIEW, warm:()=>{ if(state === 'idle') start(); }, stats:()=> ({ state, done, n:ORDER.length }), atlas:()=> atlas };
