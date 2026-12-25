/* =====================================================================
   3Dモンスターの描画(three.js)

   models/<属性>.glb があるモンスターを、2Dの絵の代わりに立体で描く。
   ・ゲームと**同じカメラ**で、そのモンスターが写る四角だけを裏の小さなWebGLキャンバスへ描き、
     render.js の drawMonster が画面の同じ場所へ貼る。だから奥行きの並び・影・HPバー・
     岩の後ろに隠れる仕組みは2Dのときのまま動く。当たり判定にも関わらない。
   ・モデルが無い / 読み込み中 / WebGLが使えない / スキン専用の絵を着ている ときは
     drawTile() が false を返し、今までの絵がそのまま出る。
   ・動きは mon3d_motion.js。技を撃った瞬間は、弾と範囲技に付いている ownerId から知る
     (ホスト・ゲスト・ソロのどれでも同じ配列に積まれるので、通信の処理に手を入れなくてよい)。
   ・座標: ゲームの (x, y, 高さz) は three.js の (x, z, y)。real3d.js と同じ。
   モデルの作り方は tools/mon3d/README.md
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { clone as cloneSkinned } from './vendor/SkeletonUtils.js';
import { MonsterRig } from './mon3d_motion.js';
import { SUN_DIR } from './real3d_common.js';
import { FxVolume, volKindFor } from './fx_vol.js';
import { bossDefOf, dressBoss, poseBoss } from './mon3d_boss.js';
import { dressSurface, growFur, splitClear } from './mon3d_surface.js';
import { dressFace } from './mon3d_face.js';
import { dressGear, tickGear, undress } from './gear3d.js';
import { poseCrate } from './crate3d.js';

/* モデルのあるモンスター(属性)と、専用モデルのあるSSRスキン(スキンid)。models/<名前>.glb を作ったらここへ足す。
   scale は見た目の大きさの微調整。ここに無いSSRスキンは従来の絵で出る */
export const MODELS = {
  fire: { scale: 1.06 },
  rock: { scale: 1 },
  mocchi: { scale: 1 },
  suezo: { scale: 1 },
  warm: { scale: 1 },
  leaf: { scale: 1.05 },
  ark: { scale: 1.05 },
  zan: { scale: 1.05 },
  narga: { scale: 1.05 },
  dullahan: { scale: 1.08 },
  joker: { scale: 1.08 },
  god: { scale: 1.05 },
  centaur: { scale: 1.12 },
  aqua: { scale: 1.12 },
  illumine: { scale: 1.12 },
  fox: { scale: 1.12 },
  pixie: { scale: 1.12 },
  ogre: { scale: 1.14 },
  phoenix: { scale: 1.05 },
  spark: { scale: 1.1 },
  hum: { scale: 1.15 },   // 耳のぶん体が小さく見えるので大きめ
  jelly: { scale: 1 },
  gorota: { scale: 1 },
  // ---- 探検の大型(試合には出ない) ----
  uneb: { scale: 1 },
  yukizna: { scale: 1 },
  doromag: { scale: 1 },
  shidara: { scale: 1 },
  // ---- SSRスキン ----
  kintsugi_ssr: { scale: 1 },
  hum_ssr: { scale: 1 },
  vitra_ssr: { scale: 1 },
  mordrea_ssr: { scale: 1 },
  phoenix_ssr: { scale: 1.05 },
  glacies_ssr: { scale: 1.06 },
  zeus_ssr: { scale: 1.08 },
  mocchi_ssr: { scale: 1 },
  iblees_ssr: { scale: 1 },
  tamamo_ssr: { scale: 1.12 },
  choco_ssr: { scale: 1.12 },
  persephone_ssr: { scale: 1.12 },
  rock_ssr: { scale: 1.05 },
  oki_ssr: { scale: 1.12 },
  leaf_ssr: { scale: 1 },
  narga_ssr: { scale: 1 },
  suezo_ssr: { scale: 1.05 },
  zan_ssr: { scale: 1.05 },
  warm_ssr: { scale: 1 },
  ganon_ssr: { scale: 1.05 },
  aqua_ssr: { scale: 1.12 },
  satsuki_ssr: { scale: 1.12 },
  satsuki_ssr_awake: { scale: 1.14 },
  tsukasa_ssr: { scale: 1.12 },
  guts_ssr: { scale: 1.1 },
  guts_ssr_awake: { scale: 1.1 },
  zod_ssr: { scale: 1.1 },
  garurumon_ssr: { scale: 1 },
  metag_ssr: { scale: 1.08 },
  joker_ssr: { scale: 1.08 },
};
const ATLAS_W = 1024;                   // 1コマぶんのモンスターを並べる裏キャンバス
let ATLAS_H = 1024;                     // 探検の大型ボスが居る間だけ縦に広げる(growAtlas)
const LOD_PX = 150;                     // 体の高さがこれ(実ピクセル)より小さければ軽い網を使う
const FUR_PX = 170;                     // 毛足を生やす大きさ(実ピクセル)。これより小さいと1本ずつが見えない
const MIN_PX = 12;                      // これより小さく映るときは立体にする意味がないので従来の絵
const BOUND = { r: 1.75, y: 1.12 };     // 翼と尻尾まで入る球(モデル単位)。もっと大きいものは設計図の EXTRA の bound で決める
const FADE_FORGET_MS = 4000;            // しばらく画面に出ていない個体の骨は片付ける

let renderer = null, failed = false, scene = null, cam = null, amb = null, sun = null, rim = null;
let sheet = null, sheetCtx = null;      // WebGLの結果を1回だけ写す2Dキャンバス(貼るたびにGPUを待たせない)
const loader = new GLTFLoader();
const models = {};                      // 属性 -> { state, base, info, tex:{色:Texture} }
const live = new Map();                 // エンティティ -> { rig, root, … }
const tiles = new Map();                // このコマで描けたモンスター・技 -> 四角
let vol = null;                         // 技の立体エフェクト(fx_vol.js)
const EMPTY = { dw:0 };                 // 立体で描く技だが、このコマには何も出ない(撃つ前の待ち・出始め)。従来の絵にも戻さない
const FX_RES = 0.6;                     // 炎は輪郭がやわらかいので、粗く描いて軽くする
const seenShots = new WeakSet(), headV = new THREE.Vector3();
let lastMs = 0, lastT = 0, lastSweep = 0;

function ensure(){
  if(renderer || failed) return !failed;
  try{
    const c = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({ canvas:c, antialias:true, alpha:true, premultipliedAlpha:true, preserveDrawingBuffer:true });
    renderer.setSize(ATLAS_W, ATLAS_H, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setScissorTest(true);
    c.addEventListener('webglcontextlost', (ev)=>{ ev.preventDefault(); failed = true; live.clear(); tiles.clear(); });
    scene = makeScene();
    cam = new THREE.PerspectiveCamera(64, 1, 4, 12000);
    sheet = document.createElement('canvas'); sheet.width = ATLAS_W; sheet.height = ATLAS_H;
    sheetCtx = sheet.getContext('2d');
  }catch(e){ failed = true; console.warn('[aramon] 3Dモンスターを使えません(従来の絵で続けます)', e); }
  return !failed;
}
const BOSS_ATLAS_H = 1536;
function growAtlas(h){
  if(ATLAS_H === h) return;
  ATLAS_H = h; renderer.setSize(ATLAS_W, ATLAS_H, false); sheet.height = ATLAS_H;
}
function makeScene(){
  const s = new THREE.Scene();
  amb = new THREE.HemisphereLight(0xd6e6ff, 0x7a6248, 1.55); s.add(amb);
  sun = new THREE.DirectionalLight(0xfff0d8, 3.3); sun.position.copy(SUN_DIR).multiplyScalar(100); s.add(sun, sun.target);
  rim = new THREE.DirectionalLight(0xffc79a, 1.6); s.add(rim, rim.target);   // カメラの向こうから縁を光らせ、地面から浮き立たせる
  return s;
}

/* ---- モデルの読み込み。最初に必要になったときに1回だけ ---- */
function modelFor(element){
  if(!MODELS[element]) return null;
  let m = models[element];
  if(!m){
    m = models[element] = { state:'loading', tex:{} };
    loader.load(`models/${element}.glb`, (g)=>{
      const base = g.scene.getObjectByName('monster') || g.scene;
      base.traverse(o=>{ if(o.isSkinnedMesh){ o.frustumCulled = false; m.mat = o.material; } });
      m.mat.envMapIntensity = 0;
      m.base = base; m.info = base.userData; m.state = 'ready';
    }, undefined, (e)=>{ m.state = 'failed'; console.warn('[aramon] モデルを読めません', element, e); });
  }
  return m.state === 'ready' ? m : null;
}
/* どのモデルで出すか。SSRスキン(idに「:」が無い)は専用モデル、無ければ null = 従来の絵 */
const skinOf = (e)=> (typeof window._entityDisplaySkinId === 'function' ? window._entityDisplaySkinId(e) : e.skinId) || null;
const modelKey = (element, skin)=> skin && skin.indexOf(':') < 0 ? (MODELS[skin] ? skin : null) : (MODELS[element] ? element : null);
/* 着せ替え: 色スキンは絵と同じ塗り替え(recolorToCanvas)をテクスチャに掛ける */
function lookOf(element, skin, model){
  const at = skin ? skin.indexOf(':') : -1;
  if(at < 0) return { key:'', map:model.mat.map };
  const key = skin.slice(at + 1);
  if(!model.tex[key]){
    if(typeof window.recolorToCanvas !== 'function') return null;
    try{
      const t = new THREE.CanvasTexture(window.recolorToCanvas(model.mat.map.image, element, key, 512));
      t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      model.tex[key] = t;
    }catch(err){ return null; }
  }
  return { key, map:model.tex[key] };
}
export function makeInstance(model, seed){
  const root = cloneSkinned(model.base), mat = model.mat.clone(), lod = [];
  root.traverse(o=>{ if(o.isSkinnedMesh){ o.material = mat; o.frustumCulled = false; lod[+o.name.slice(3) || 0] = o; } });
  if(model.info.dim) mat.color.setScalar(model.info.dim);      // 影を浅くして絵の塗りに寄せる(glow と組で使う)
  dressSurface(mat, model.info);
  const clear = splitClear(lod, mat, model.info), fur = growFur(lod[0], mat, model.info);
  const rig = new MonsterRig(root, model.info.motion, seed); rig.face = dressFace(mat, model.info);
  const holder = new THREE.Group(); holder.add(root); holder.visible = false;
  return { root:holder, mat, fur, clear, lod, glow: model.info.glow || 0, bound: model.info.bound || BOUND.r, rig };
}
/* 色の画像を着せる。glow(設計図の EXTRA)のあるモンスターは、同じ画像で自分から光る */
function wear(it, map, light){
  for(const m of [it.mat, it.fur && it.fur.material, it.clear]) if(m){ m.map = map; m.emissive.setScalar(light); if(it.glow && m.emissiveMap !== map){ m.emissiveMap = map; m.needsUpdate = true; } }
}
/* 怒りの色の強さを材質へ渡す(ユラギ) */
function glowRage(it){ if(it.rig.heat != null) for(const m of [it.mat, it.clear]) if(m && m.userData.rage) m.userData.rage.value = it.rig.heat; }
/* 種類が多い試合で画像のメモリが積み上がらないよう、しばらく出ていないモデルの画像を下ろす(次に出るとき自動で載せ直される) */
const TEX_KEEP = 14;
function trimTextures(now){
  const on = new Set(); for(const it of live.values()) on.add(it.mk);
  const up = [];
  for(const k in models){ const m = models[k]; if(m.state !== 'ready') continue; if(on.has(k)){ m.used = now; m.up = true; } else if(m.up) up.push(m); }
  up.sort((a, b)=> a.used - b.used);
  for(let n = on.size + up.length - TEX_KEEP; n > 0 && up.length; n--){ const m = up.shift(); m.up = false; for(const t of [m.mat.map, m.mat.normalMap, m.mat.roughnessMap, m.mat.aoMap, m.mat.emissiveMap, ...Object.values(m.tex)]) if(t) t.dispose(); }
}
function dispose(it){ undress(it); if(it.cry) it.cry.free(); it.root.removeFromParent(); it.mat.dispose(); if(it.fur) it.fur.material.dispose(); if(it.clear) it.clear.dispose(); it.lod.forEach(m=> m && m.skeleton.dispose()); }

/* ---- 撃った・当たった・走った を動きへ ---- */
/* 見た目(style)ごとに体の動きが決まっている技。[動き, 続ける秒数の上限]。null=体は動かさない(通った跡など) */
const STYLE_ACT = { iceShot:['shot', 9], shockBubble:['shot', 9], tentacleRain:['burst', 1.4], abyssLight:['sp', 1.3], iceRoad:null };
const hintOf = (o)=> o.projStyle in STYLE_ACT ? STYLE_ACT[o.projStyle][0] : (o.projStyle || o.shape || o.blast) ? 'sp' : 'shot';
function readShots(projectiles, areaEffects){
  const fresh = new Map();
  for(const p of projectiles){
    if(seenShots.has(p)) continue; seenShots.add(p);
    if(p.ownerId == null) continue;
    const f = fresh.get(p.ownerId) || { kind:hintOf(p), hold:0, n:0 };
    f.n++; f.hold = Math.max(f.hold, p.delay || 0); fresh.set(p.ownerId, f);
  }
  for(const a of areaEffects){
    if(seenShots.has(a)) continue; seenShots.add(a);
    const act = STYLE_ACT[a.style]; if(a.ownerId == null || act === null || a.style === 'shockBubble' || (!act && a.kind === 'circle')) continue;     // circle は着弾の爆風
    if(act) fresh.set(a.ownerId, { kind:act[0], hold:Math.min(a.life || 1, act[1]), n:act[0] === 'shot' ? 1 : 9 });
    else fresh.set(a.ownerId, { kind:'sp', hold:a.life || 1, n:9 });
  }
  return fresh;
}
const turnTo = (a, b)=> Math.atan2(Math.sin(b - a), Math.cos(b - a));

function step(it, e, dt, unit, shot, now){
  const dx = e.x - (it.x ?? e.x), dy = e.y - (it.y ?? e.y); it.x = e.x; it.y = e.y;
  // 配信の間が空いて一気に飛んだぶんは速さに数えない
  const raw = dt > 0 ? Math.hypot(dx, dy)/dt : 0, sp = raw > 1600 ? it.speed || 0 : raw;
  it.speed = (it.speed || 0) + (sp - (it.speed || 0))*Math.min(1, dt*12);
  if(raw > 12 && raw < 1600) it.moveA = Math.atan2(dy, dx);
  if(shot && !(it.actLock > now)){
    it.rig.play(shot.kind === 'sp' ? 'sp' : shot.n > 1 ? 'burst' : 'shot', shot.kind === 'sp' && !shot.n ? 0 : shot.hold + (shot.n > 1 && shot.kind !== 'sp' ? .35 : 0));
  }
  if((e.hitFlash || 0) > (it.flash || 0) + .02) it.rig.play('hurt'); it.flash = e.hitFlash || 0;
  if((e.dashTimer || 0) > (it.dash || 0) + .02) it.rig.play('dash'); it.dash = e.dashTimer || 0;
  // 体の向き: 技の間は撃つ方、走っている間は進む方、止まれば本人の向き
  const moving = it.speed > 24;
  const want = (typeof e.moveFacingUntil === 'number' && now < e.moveFacingUntil && typeof e.moveFacingAngle === 'number') ? e.moveFacingAngle
             : moving && it.moveA != null ? it.moveA : (e.facingAngle || 0);
  if(it.yaw == null) it.yaw = want;
  const d = turnTo(it.yaw, want)*(1 - Math.exp(-dt*14)); it.yaw += d;
  it.turn = (it.turn || 0) + ((dt > 0 ? d/dt : 0) - (it.turn || 0))*Math.min(1, dt*10);
  const downed = typeof window.entityDowned === 'function' && window.entityDowned(e);
  it.rig.update(dt, { speed: it.speed/unit, dir: it.moveA != null ? -turnTo(it.yaw, it.moveA) : 0, turn: -it.turn, downed });
}

/* 1コマの始めに render.js から呼ぶ。list=[{ e, scale(画面上の倍率) }]、view=カメラと、弾・範囲技の一覧 */
function frame(list, view){
  tiles.clear();
  if(failed) return;
  const now = performance.now();
  // 試合の時計が進んでいればそれに合わせる(技と動きがずれない)。演出中など止まっている間は実時間
  const dt = clampDt(view.time > lastT && view.time - lastT < .5 ? view.time - lastT : (now - lastMs)/1000); lastMs = now; lastT = view.time;
  const shots = readShots(view.projectiles, view.areaEffects);
  // 描く相手と大きさを決める(近い順。裏キャンバスに入るだけ)
  const jobs = [];
  let anyBoss = false;
  for(const { e, scale, boss } of list){
    const skin = skinOf(e), mk = modelKey(e.element, skin), m = mk && modelFor(mk); if(!m) continue;
    const look = lookOf(e.element, skin, m); if(!look) continue;
    // 探検のボスは、頭の高さが当たりの背とちょうど合う大きさにする(ねらう所と見た目をずらさない)
    const unit = boss && boss.height ? boss.height/bossDefOf(mk).top : 2*e.radius*view.bodyRatio*view.drawScale(e)*(MODELS[mk].scale || 1)/2;   // モデルの1が画面のどれだけか(体高は約2)
    const px = unit*2*scale*view.dpr;
    if(px < MIN_PX) continue;
    if(boss) anyBoss = true;
    jobs.push({ e, mk, m, look, unit, px, scale, boss });
  }
  const fxList = [];
  for(const o of view.projectiles) if(!o.sniper){ const k = volKindFor(o); if(k) fxList.push({ o, k }); }
  for(const o of view.areaEffects){ const w = view.entity(o.ownerId), k = volKindFor(o, w && !w.isRaidBoss ? w.element : null); if(k) fxList.push({ o, k }); }
  const props = view.props || [];             // 探検の補給箱
  if((!jobs.length && !fxList.length && !props.length) || !ensure()) return;
  growAtlas(anyBoss ? BOSS_ATLAS_H : 1024);
  jobs.sort((a, b)=> b.scale - a.scale);
  cam.fov = view.fovDeg; cam.aspect = view.w/view.h;
  cam.position.set(view.cam.x, view.cam.z, view.cam.y);
  const cp = Math.cos(view.pitch), fx = Math.cos(view.yaw)*cp, fy = -Math.sin(view.pitch), fz = Math.sin(view.yaw)*cp;
  cam.up.set(0, 1, 0); cam.lookAt(cam.position.x + fx, cam.position.y + fy, cam.position.z + fz);
  rim.position.set(fx*80, 55, fz*80);
  cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  sheetCtx.clearRect(0, 0, ATLAS_W, ATLAS_H);

  let sx = 0, sy = 0, rowH = 0, used = 0;
  /* 画面の四角 x0..y1 を写す場所を裏キャンバスに取り、カメラをそこだけに絞る。入らなければ false */
  const place = (key, x0, y0, x1, y1, q, must)=>{
    x0 = Math.floor(Math.max(-8, x0)); y0 = Math.floor(Math.max(-8, y0)); x1 = Math.ceil(Math.min(view.w + 8, x1)); y1 = Math.ceil(Math.min(view.h + 8, y1));
    const dw = x1 - x0, dh = y1 - y0; if(dw < 2 || dh < 2) return false;
    q = Math.min(q, ATLAS_W/dw, ATLAS_H/dh);
    if(must){      // ボスだけは絵へ戻さない(大きさの違う絵と入れ替わってちらつく)。残りの場所に入る細かさまで落とす
      const right = (ATLAS_H - sy - 2)/dh, below = (ATLAS_H - sy - rowH - 3)/dh, here = Math.min(right, (ATLAS_W - sx - 1)/dw);
      q = Math.min(q, Math.max(here, below))*.998;
    }
    const w = Math.ceil(dw*q), h = Math.ceil(dh*q);
    if(sx + w > ATLAS_W){ sx = 0; sy += rowH + 1; rowH = 0; }
    if(sy + h > ATLAS_H) return false;                   // 入りきらない遠くの物は従来の絵
    const gy = ATLAS_H - sy - h;
    cam.setViewOffset(view.w, view.h, x0, y0, dw, dh);
    renderer.setViewport(sx, gy, w, h); renderer.setScissor(sx, gy, w, h);
    tiles.set(key, { sx, sy, w, h, x:x0, y:y0, dw, dh });
    sx += w + 1; rowH = Math.max(rowH, h); used = sy + rowH;
    return true;
  };
  for(const J of jobs){
    const { e } = J;
    let it = live.get(e);
    if(it && it.mk !== J.mk){ dispose(it); live.delete(e); it = null; }
    if(!it){ it = makeInstance(J.m, e.id || 0); it.mk = J.mk; if(J.boss) dressBoss(it, J.mk); scene.add(it.root); live.set(e, it); }
    it.seen = now; it.boss = it.bossU ? J.boss : null;
    dressGear(it, J.mk, view.gearOf ? view.gearOf(e) : null, renderer); tickGear(it, view.time, J.unit, e.hitFlash > 0 ? .5 : 0);   // 探検の装備
    if(it.boss) poseBoss(it, it.boss, it.boss.clock != null ? it.boss.clock : view.time)   // clock=試合の時計が止まっている演出の間の時刻;
    step(it, e, dt, J.unit, shots.get(e.id), view.time);
    // 翼と尻尾まで入る球を写した範囲。カメラに近すぎてはみ出すときは画面の中だけ
    const r = (J.m.info.bound || BOUND.r)*J.unit*J.scale*(J.boss && J.boss.state === 'dying' ? 1.6 : 1.04), c = view.project(e.x, e.y, (e.z || 0) + BOUND.y*J.unit);
    if(!c || !place(e, c.x - r, c.y - r, c.x + r, c.y + r, view.dpr*(view.heavy ? .8 : 1), !!it.boss)) continue;
    const useLow = J.px < (view.heavy ? LOD_PX*1.8 : LOD_PX) && it.lod[1];
    if(it.lod[1]) it.lod[1].visible = !!useLow; it.lod[0].visible = !useLow;
    if(it.fur) it.fur.visible = !useLow && !view.heavy && !it.boss && J.px > FUR_PX;
    const fl = e.hitFlash > 0 ? Math.min(1, e.hitFlash/.12)*(it.boss ? it.boss.flash : .75) : 0; wear(it, J.look.map, it.glow + (it.glow ? fl*2.5 : fl) + (view.summonGlow || 0)*1.6);   // 召喚の間は光の中の白い影
    it.root.position.set(e.x, e.z || 0, e.y); it.root.rotation.y = Math.PI/2 - it.yaw; it.root.scale.setScalar(J.unit);
    glowRage(it);
    it.root.visible = true;
    renderer.render(scene, cam);
    if(it.boss){      // 頭の場所(ワールド)。狙撃の「弱点」の印と、当たりの高さの検査が読む
      const hn = it.rig.bones.head ? 'head' : 'spine', h = it.rig.bones[hn], tip = J.m.info.tips[hn],   // 首のない体(木の体など)は胴に顔がある
            T = tiles.get(e), a = h.getWorldPosition(new THREE.Vector3());
      h.localToWorld(headV.fromArray(tip).sub(it.headRest || (it.headRest = it.rig.absRest(hn)))); a.add(headV).multiplyScalar(.5);
      T.head = { x:a.x, y:a.z, z:a.y };
    }
    it.root.visible = false;
  }
  for(const q of props){
    if(!place(q.o, q.x0, q.y0, q.x1, q.y1, view.dpr*(view.heavy ? .8 : 1))) continue;
    const m = poseCrate(q, scene, renderer); m.visible = true; renderer.render(scene, cam); m.visible = false;
  }
  if(fxList.length){
    if(!vol) vol = new FxVolume();
    vol.begin();
    const ready = [];
    for(const { o, k } of fxList){ const j = vol.add(k, o, view.time, view); if(j) ready.push([o, j]); else tiles.set(o, EMPTY); }
    vol.upload();
    for(const [o, j] of ready){
      if(!place(o, j.x0, j.y0, j.x1, j.y1, view.dpr*FX_RES)) continue;
      vol.use(j, o.auraTint || o.color || '#ff6b35', view.time);
      renderer.render(vol.scene, cam);
    }
  }
  if(used) sheetCtx.drawImage(renderer.domElement, 0, 0, ATLAS_W, used, 0, 0, ATLAS_W, used);
  if(now - lastSweep > 1500){ lastSweep = now; for(const [e, it] of live) if(now - it.seen > FADE_FORGET_MS){ dispose(it); live.delete(e); } trimTextures(now); }
}
const clampDt = (d)=> d > 0 ? Math.min(d, .1) : 0;

/* ---- 画面(ロビー等)で1体だけを見せる舞台 ---- */
const STAGE_HEAD = 1.25;   // 舞台の上に足した余白(style.css の #lobbyMonster3d の height と同じ値)
// 立ち姿の背の高さ(モデル単位)。横に長い剣を持つ子を、剣の長さぶん小さく見せないために使う
function topOf(it){
  const g = it.lod[0].geometry; if(!g.boundingBox) g.computeBoundingBox();
  return g.boundingBox.max.y;
}
// 描いた1体のまわりの余白を落とした絵(data URL)。翼の広い子も丸い子も、並べたときに同じくらいの大きさに見える
function trimShot(src){
  const w = src.width, h = src.height, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently:true });
  c.width = w; c.height = h; g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for(let y=0;y<h;y+=2) for(let x=0;x<w;x+=2) if(d[(y*w + x)*4 + 3] > 24){ if(x<x0) x0 = x; if(x>x1) x1 = x; if(y<y0) y0 = y; if(y>y1) y1 = y; }
  if(x1 < 0) return c.toDataURL('image/png');
  x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(w, x1 + 4); y1 = Math.min(h, y1 + 4);
  const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0;
  o.getContext('2d').drawImage(c, -x0, -y0);
  return o.toDataURL('image/png');
}
class Stage {
  constructor(canvas){
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true, premultipliedAlpha:true });
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15; this.r.setClearColor(0, 0);
    this.s = new THREE.Scene();
    this.s.add(new THREE.HemisphereLight(0xdce8ff, 0x6a5240, 1.5));
    const k = new THREE.DirectionalLight(0xfff0da, 3.4); k.position.set(-2.4, 3.2, 3.2); this.s.add(k);
    const b = new THREE.DirectionalLight(0xffa566, 2.2); b.position.set(2.2, 2.2, -3); this.s.add(b);
    this.cam = new THREE.PerspectiveCamera(22, 1, .1, 50);
    this.yaw = -.42; this.spin = 0; this.fit = false; this.on = false;   // spin=ゆっくり回し続ける速さ(ラジアン毎秒) / fit=枠いっぱいに大きく(頭上の余白を取らない)
    this.tick = this.tick.bind(this);
  }
  /* element を出す。モデルが無ければ false(呼び出し側は絵のまま) */
  show(element, skinId){
    this.want = { element, skinId };
    const mk = modelKey(element, skinOf({ element, skinId })), m = mk && modelFor(mk);
    if(!m) return mk && models[mk].state === 'loading' ? 'loading' : false;
    const look = lookOf(element, skinOf({ element, skinId }), m); if(!look) return false;
    const v = this.variant && bossDefOf(mk) ? this.variant : '';          // 'crystal'=強化個体の姿(探検の大型だけ)
    if(this.mk !== mk || (this.it.variant || '') !== v){ if(this.it) dispose(this.it); this.it = makeInstance(m, 1); if(v){ dressBoss(this.it, mk); this.it.variant = v; } this.it.root.visible = true; this.it.top = topOf(this.it); if(this.it.lod[1]) this.it.lod[1].visible = false; this.s.add(this.it.root); this.mk = mk; }
    wear(this.it, look.map, this.it.glow);
    if(!this.on){ this.on = true; this.last = performance.now(); requestAnimationFrame(this.tick); }
    return true;
  }
  play(name){ if(this.it) this.it.rig.play(name); }
  gear(o){ this.gearWant = o; }         // 探検の装備を着せる(null で脱がす)。実際に着せるのは次に描くとき
  stop(){ this.on = false; }
  tick(now){
    if(!this.on) return;
    requestAnimationFrame(this.tick);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if(!w || !h) return;
    if(now - this.last < 30) return;                      // 見せるだけの画面なので毎秒30コマまで
    this.draw(w, h, Math.min(.1, (now - this.last)/1000)); this.last = now;
  }
  /* いま出している1体はそのままに、別の1体の立ち姿を1枚の絵(data URL)にして返す。読み込み中は 'loading'、モデルが無ければ false。
     描く先は同じキャンバスだが、同じ処理の中で元の1体を描き戻すので画面には出ない */
  snap(element, skinId, w, h, yaw){
    if(!MODELS[element]) return false;
    const k = { want:this.want, it:this.it, mk:this.mk, gearWant:this.gearWant, variant:this.variant, yaw:this.yaw, spin:this.spin, fit:this.fit, on:this.on };
    const cw = this.canvas.clientWidth, ch = this.canvas.clientHeight;
    this.it = null; this.mk = null; this.gearWant = null; this.variant = ''; this.on = true;      // on を立てておくと show() がループを増やさない
    if(k.it) k.it.root.visible = false;
    let out = this.show(element, skinId);
    if(out === true){
      this.yaw = yaw; this.spin = 0; this.fit = true;
      this.it.rig.update(.5, {});
      this.draw(w, h, 0);
      out = trimShot(this.canvas);
    }else out = 'loading';
    if(this.it) dispose(this.it);
    Object.assign(this, k);
    if(k.it){ k.it.root.visible = true; if(k.on && cw && ch) this.draw(cw, ch, 0); }
    return out;
  }
  draw(w, h, dt){
    const px = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(w*px), H = Math.round(h*px);
    if(this.canvas.width !== W || this.canvas.height !== H) this.r.setSize(W, H, false);
    dressGear(this.it, this.mk, this.gearWant || null, this.r); tickGear(this.it, performance.now()/1000, 1, 0);
    if(this.it.variant) poseBoss(this.it, { state:'', t:0, k:0, w:0, side:1, rage:0, weak:0, grey:0, pulse:0, variant:this.it.variant }, performance.now()/1000);
    this.yaw += this.spin*dt; this.it.rig.update(dt, {}); this.it.root.rotation.y = this.yaw;
    // 余白を除いた高さに体が収まる距離を決め、余白のぶんだけ引いて上を向く(体の大きさと足の位置は変わらない)
    const a = w/h, z = this.it.bound/BOUND.r, head = this.fit ? 1.06 : STAGE_HEAD, tall = this.fit && !this.it.rig.def.flap ? Math.min(z, Math.max(.9, (this.it.top + .30)/2.45)) : z;
    const H0 = Math.max(2.45*tall, 2.75*z/(a*head)), up = H0*(head - 1)/2, d = H0*head/2/Math.tan(11*Math.PI/180);
    this.cam.aspect = a; this.cam.position.set(0, 1.35 + up, d); this.cam.lookAt(0, 1.10 + up, 0); this.cam.updateProjectionMatrix();
    glowRage(this.it); this.r.render(this.s, this.cam);
  }
}

window.__aramonMon3D = {
  has: (element)=> !!MODELS[element],
  preload: (element)=>{ modelFor(element); },
  /* スキンの体と柄を先に読み始めておく(姿が入れ替わる演出の直前に待たせない) */
  preloadSkin: (element, skinId)=>{ const s = skinOf({ element, skinId }), mk = modelKey(element, s), m = mk && modelFor(mk); if(m) lookOf(element, s, m); },
  ready: (element)=> !!(models[element] && models[element].state === 'ready'),
  frame,
  tile: (e)=> tiles.get(e) || null,
  act: (e, name)=>{ const it = live.get(e); if(it) it.rig.play(name); },   // 試合中の1体に動きをさせる(召喚の雄叫び・勝ったときの喜び)
  sheet: ()=> sheet,
  stage: (canvas)=>{ try{ return new Stage(canvas); }catch(e){ return null; } },
  reset: ()=>{ for(const it of live.values()) dispose(it); live.clear(); tiles.clear(); },
  stats: ()=> ({ live:live.size, tiles:tiles.size, tris: renderer ? renderer.info.render.triangles : 0, failed }),
};
