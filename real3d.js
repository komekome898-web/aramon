/* =====================================================================
   リアルマップのWebGL描画レイヤー(Three.js)— 全体のとりまとめ

   ・地面だけをWebGLで立体的に描く。モンスター・弾・技エフェクト・HUDは
     従来どおり2Dキャンバス(render.js)が上に重ねて描く。
     この分担なら既存の描画コードを一切書き換えずに済む。
   ・2Dの project() とカメラを完全に一致させてあるので、2D側が描く物の
     画面位置は3Dの地形とズレない(縦画角64°・カメラ位置・yaw/pitchを共有)。
     ただし丘の裏に隠れる遮蔽は2D側には無い(テストマップの割り切り)。
   ・地形の高さは data.js の real3dHeightAt(x,y)。当たり判定(world.jsの
     getTerrainHeightAt)と同じ関数なので、見た目と当たり判定が必ず一致する。
   ・ESモジュールなので、他のファイルからは window.__aramonReal3D 経由で呼ぶ
     (firebase.js と同じ橋渡しの形)。

   【ファイル分担】このファイルは「シーンの土台と毎フレームの進行」だけを持つ。
     real3d_common.js  ノイズ/テクスチャ生成の共通部品・テーマの箱(R3)
     real3d_sky.js     空・遠景の山並み・環境光(PMREM)
     real3d_pano.js    焼き込みの全天景(立体の雲・起伏のある山)。探検以外の空はこちら
     real3d_terrain.js 地面パッチとPBRテクスチャ
     real3d_water.js   海・川・オアシス・溶岩
     real3d_props.js   山と障害物(岩・木・水晶)
     real3d_explore.js 探検フィールドのランドマークと地域の空気(R3.theme.explore のときだけ)
     real3d_weather.js 天気の粒(雨・雪・砂・灰)と稲光
     real3d_explore_fx.js 探検の技の跡・岩の破片・雪と花粉
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { R3, DEFAULT_THEME, SUN_DIR, heightAt } from './real3d_common.js';
import { buildSky, applySkyTheme, buildDistantRidge, buildEnvironment, animateSky } from './real3d_sky.js';
import { buildPano, applyPanoTheme, animatePano, bakeExploreClouds } from './real3d_pano.js';
import { buildTerrain, updateTerrain, applyTerrainTheme, terrainStats, resetPatch } from './real3d_terrain.js';
import { buildZoneMesh, zoneMaterial, buildSeaMesh, buildLavaDress, buildExploreRiverMesh, splitRivers,
         animateWater, lavaMats, resetDynamicLists, ZONE_LIFT } from './real3d_water.js';
import { buildMountainMesh, updateObstacles, obstacleCullDist, obstacleDrawn, resetObstacles, obstacleFadeAt } from './real3d_props.js';
import { buildZoneLayer, updateZoneLayer, resetZoneLayer } from './real3d_zone.js';
import { buildRaidArena, animateRaidArena } from './real3d_raid.js';
import { buildExploreWorld, updateExplore, resetExplore, lakeFrozen } from './real3d_explore.js';
import { villageFolk } from './real3d_village.js';
import { setWeather, updateWeather } from './real3d_weather.js';

// フォグはパッチの半分(3600)より手前で完全に霞ませる。こうしないとパッチの切れ目が見える
const FOG_NEAR = 700;
const FOG_FAR  = 3200;
/* 狙撃スコープのズーム中(探検モードだけ。window.__aramonLook.zoom>1)は霞を奥へ押す。
   素のままだと250m先(2500)の的が7割霞に溶けてスコープの中が灰色一色になる。
   **FAR はパッチの半分(3600)より手前に保つ**(切れ目を見せない決まりは同じ)。倍率1では何も変えない */
const FOG_ZOOM_NEAR = 2300, FOG_ZOOM_FAR = 3550, FOG_ZOOM_FULL = 4;   // この倍率で押し切る
let fogBase = null;
/* ---- 描画の入口の守り ----
   カメラ・霞・日差しに非有限の値(NaN/Infinity)やワールドから桁外れに離れた値が入ると、
   その1フレームだけでなく以後ずっと画面が霞の色一色になる(三角形が全部カリングされる・
   影のカメラが壊れる)。2026-09-24: 画面揺れの残り時間が時計の巻き戻りで増え続け、
   カメラが高さ8万まで飛んだまま戻らなかった。原因側は直したうえで、ここでも受け止める。
   正常なフレームの値を覚えておき、壊れた値はその場で直前の正常な値へ戻す(正常なら何もしない)。 */
const VIEW_SANE_XY = 60000;   // ワールド(最大18100)の外へこれ以上離れたカメラは壊れた値とみなす
const VIEW_SANE_Z  = 30000;   // 同じく高さ(山の最高点は3000未満)
const viewGuard = { cam:null, quat:null, sunI:null, sunC:null, warned:false };
const finite = (v)=> typeof v === 'number' && isFinite(v);
const finiteV3 = (v)=> finite(v.x) && finite(v.y) && finite(v.z);
function guardWarn(what){
  if(viewGuard.warned) return;
  viewGuard.warned = true;
  console.warn('[aramon] real3d: 壊れた値を直前の正常な値へ戻しました', what);
}
// camPos / camState(ゲーム側の値)。壊れていたらその場で直す
function guardCamera(cp, cs){
  const ok = finite(cp.x) && finite(cp.y) && finite(cp.z) && finite(cs.yaw) && finite(cs.pitch)
          && Math.abs(cp.x) < VIEW_SANE_XY && Math.abs(cp.y) < VIEW_SANE_XY && Math.abs(cp.z) < VIEW_SANE_Z;
  if(ok){
    const g = viewGuard.cam || (viewGuard.cam = {});
    g.x = cp.x; g.y = cp.y; g.z = cp.z; g.yaw = cs.yaw; g.pitch = cs.pitch;
    return;
  }
  guardWarn({ x:cp.x, y:cp.y, z:cp.z, yaw:cs.yaw, pitch:cs.pitch });
  const g = viewGuard.cam || { x:0, y:0, z:200, yaw:0, pitch:0.1 };
  cp.x = g.x; cp.y = g.y; cp.z = g.z;
  if(!finite(cs.yaw)) cs.yaw = g.yaw;
  if(!finite(cs.pitch)) cs.pitch = g.pitch;
}
// 霞(線形 Fog / 探検の FogExp2)・日差し・カメラの向き。描く直前に見る
function guardScene(){
  const f = scene.fog;
  if(f){
    if(f.isFogExp2){ if(!finite(f.density) || f.density < 0){ guardWarn('fog.density'); f.density = 0.0002; } }
    else if(!finite(f.near) || !finite(f.far)){ guardWarn('fog.near/far'); f.near = FOG_NEAR; f.far = FOG_FAR; fogBase = null; }
    if(!(finite(f.color.r) && finite(f.color.g) && finite(f.color.b))){ guardWarn('fog.color'); f.color.setHex(R3.theme.haze); }
  }
  if(sun){
    if(finite(sun.intensity) && finite(sun.color.r) && finite(sun.color.g) && finite(sun.color.b)){
      viewGuard.sunI = sun.intensity;
      (viewGuard.sunC || (viewGuard.sunC = new THREE.Color())).copy(sun.color);
    } else {
      guardWarn('sun');
      sun.intensity = viewGuard.sunI != null ? viewGuard.sunI : 1;
      if(viewGuard.sunC) sun.color.copy(viewGuard.sunC); else sun.color.setRGB(1, 1, 1);
    }
    if(!finiteV3(sun.position) || !finiteV3(sun.target.position)){
      guardWarn('sun.position');
      sun.target.position.copy(camera.position);
      sun.position.set(camera.position.x + SUN_DIR.x*2200, camera.position.y + SUN_DIR.y*2200, camera.position.z + SUN_DIR.z*2200);
    }
  }
  const q = camera.quaternion;
  if(finite(q.x) && finite(q.y) && finite(q.z) && finite(q.w)) (viewGuard.quat || (viewGuard.quat = new THREE.Quaternion())).copy(q);
  else { guardWarn('camera.quaternion'); if(viewGuard.quat) q.copy(viewGuard.quat); else q.identity(); }
}
const CAM_FAR  = 12000;
/* ---- PBR(物理ベース描画)の調整値 ----
   環境光は「空をそのままPMREMに通した環境マップ」(=HDRIの代わり。画像ファイルは増やさない)。
   ポストプロセス(SSAO/Bloom)は入れない。フルスクリーンのバッファを何枚も持つと
   iPhoneではメモリと帯域を大きく使うわりに、開けた地形では見た目がほとんど変わらないため。 */
// 太陽光。PBRなので従来のPhongより大きい値になる。
// 環境光(real3d_common.jsのENV_INTENSITY)を下げたぶんここで明るさを取り戻す。
// この2つの比が「日向と日陰の差」そのものなので、必ず対で調整すること。
const SUN_INTENSITY = 4.6;
const EXPOSURE      = 1.15;  // ACESフィルミックトーンマッピングの露出
const SHADOW_MAP    = 1024;  // 影の解像度。上げるとくっきりするがiPhoneでは重い
const SHADOW_HALF   = 900;   // 影を計算する範囲(この四角の中だけ影が落ちる)
const SHADOW_AHEAD  = 420;   // 影の範囲の中心をカメラの前方へずらす量

const COL_SKY_BOT = DEFAULT_THEME.skyBot;   // 初期化時のクリア色にだけ使う
const COL_HAZE    = DEFAULT_THEME.haze;

let renderer = null, scene = null, camera = null;
let terrain = null, sky = null, ridge = null, sun = null;
let pano = null;                         // 焼き込みの全天景(探検フィールド以外で sky・ridge の代わりに出す)
let envRT = null;                        // 空から作った環境マップ(PMREM)
let active = false, failed = false;

function ensureScene(){
  if(scene || failed) return !!scene;
  try{
    const cv = document.getElementById('glCanvas');
    if(!cv) { failed = true; return false; }
    renderer = new THREE.WebGLRenderer({ canvas:cv, antialias:true, alpha:false });
    renderer.setClearColor(COL_SKY_BOT, 1);
    // 色管理: テクスチャはsRGB、計算はリニア、出力はsRGB。ポストプロセスを挟まないので
    // MSAA(antialias:true)がそのまま効き、トーンマッピングもrenderer側で完結する
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = EXPOSURE;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // GPUの記憶が失われて戻ったとき(iPhoneで裏に回したあとなど)、焼いた空と環境光は消えているので焼き直す
    cv.addEventListener('webglcontextrestored', ()=>{ appliedTheme = null; if(active) applyTheme(); });
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(COL_HAZE, FOG_NEAR, FOG_FAR);
    camera = new THREE.PerspectiveCamera(64, 1, 8, CAM_FAR);
    // 空 → 遠景の山 → 地形 の順で必ず塗る。空も山も深度を書かないため、
    // 描画順が入れ替わると遠くの山が空に消される(renderOrderで固定する)
    sky = buildSky();   sky.renderOrder = -2;   scene.add(sky);
    // 遠景の山(探検用)と焼き込みの全天景は、使うマップに入ったとき applyTheme() が作る
    terrain = buildTerrain();
    scene.add(terrain);
    /* 安置線と技の地面円。2Dで描くと3Dの上に重なって深度判定を受けず、
       丘や大きな物の向こうにあっても手前に見えてしまうため3Dで描く。 */
    buildZoneLayer(scene);
    // 環境光は空そのもの(HDRIの代わり)。半球ライトは環境マップが担うので置かない
    applyEnvironment();
    sun = new THREE.DirectionalLight(0xfff1d6, SUN_INTENSITY);
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    sun.shadow.camera.left = -SHADOW_HALF; sun.shadow.camera.right = SHADOW_HALF;
    sun.shadow.camera.top  =  SHADOW_HALF; sun.shadow.camera.bottom = -SHADOW_HALF;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 4200;
    /* 影のにじみ・自己影(縞)対策。
       【重要】normalBias を大きくしすぎると影が「消える」。3 にしていた頃は
       影を完全に切っても画の平均差が0.16/255しか出ない = 事実上影が無い状態だった
       (地形は起伏が緩く自己影がほとんど出ないので、地形に合わせて大きく取る必要が無い)。
       草や小石のような小さい物の接地影はこの値で決まるので、小さめにする。 */
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.6;
    scene.add(sun);
    scene.add(sun.target);
    return true;
  }catch(err){
    console.error('[aramon] WebGLの初期化に失敗しました。従来の描画にフォールバックします', err);
    failed = true; scene = null;
    return false;
  }
}

function applyEnvironment(){
  if(!renderer || !scene) return;
  envRT = buildEnvironment(renderer, envRT);
  scene.environment = envRT.texture;
}

/* ---- 大きな物(火山・雪山・森・ピラミッド)と地面のしみ(溶岩・海・川・オアシス) ----
   これらは2Dで描くと「起伏のある地面に平らな楕円が貼り付く」形になって浮くので、
   リアルマップでは3D側で地形に沿わせて描く(2D側は描画をやめる)。              */
let worldGroup = null, worldSig = '';

// 中身が変わったときだけ作り直すための署名(試合ごとに1回)
function worldSignature(w){
  if(!w) return '';
  const part = (arr)=>{
    if(!arr || !arr.length) return '0';
    const f = arr[0], l = arr[arr.length-1];
    return arr.length+':'+Math.round(f.x)+','+Math.round(f.y)+','+Math.round(l.x)+','+Math.round(l.y);
  };
  return [part(w.volcanoes), part(w.lava), part(w.sea), part(w.river), part(w.oasis), w.seaEdge?'s':'-', w.raid?'r'+w.raid.glow:'-'].join('|');
}

function buildWorldObjects(w){
  if(worldGroup){
    // 材質は種類ごとに共有しているものがあるので、共有印の無いものだけ捨てる
    worldGroup.traverse(o=>{
      if(!o.isMesh && !o.isPoints) return;
      o.geometry.dispose();
      if(!o.material.userData.shared) o.material.dispose();
    });
    scene.remove(worldGroup);
  }
  worldGroup = new THREE.Group();
  resetDynamicLists();   // 溶岩の材質・水面シェーダーの登録をやり直す
  // noMesh の山は「当たり判定だけ」の印(探検フィールドのランドマークの足元)。形は描かない
  (w.volcanoes||[]).forEach(v=>{ if(!v.noMesh) worldGroup.add(buildMountainMesh(v)); });
  // オアシスは濡れた砂の縁を先に敷いてから水面を重ねる(2Dと同じ見せ方)
  (w.oasis||[]).forEach(z=>{
    if(R3.theme.explore && lakeFrozen(z)) return;
    worldGroup.add(buildZoneMesh(z, zoneMaterial('sand'), z.radius*1.12, ZONE_LIFT*0.6));
    worldGroup.add(buildZoneMesh(z, zoneMaterial('oasis'), z.radius, ZONE_LIFT));
  });
  // 海と川は円を並べず、1枚のつながった水面として張る
  if(w.seaEdge && (w.sea||[]).length) worldGroup.add(buildSeaMesh(w.seaEdge, (w.bounds && w.bounds.h) || 18100));
  if((w.river||[]).length) splitRivers(w.river).forEach(ch=> worldGroup.add(buildExploreRiverMesh(ch, w.oasis)));
  if((w.lava||[]).length){
    const lavaMat = zoneMaterial('lava');   // 材質は全部の溶岩で共有(脈動もまとめて効く)
    lavaMats.push(lavaMat);
    // noMesh の溶岩(探検フィールドの溶岩の川)は当たりだけ。帯は real3d_explore.js が描く
    w.lava.forEach(z=>{ if(!z.noMesh) worldGroup.add(buildZoneMesh(z, lavaMat, z.radius, ZONE_LIFT)); });
    worldGroup.add(buildLavaDress(w.lava.filter(z=> !z.noMesh)));   // 岸の岩と火の粉
  }
  if(w.raid) worldGroup.add(buildRaidArena(w.raid, w.bounds, w.volcanoes));   // レイドの闘技場(real3d_raid.js)
  // 探検フィールドだけ: 山を種類ごとにまとめ、ランドマークを足す(real3d_explore.js)
  if(R3.theme.explore) buildExploreWorld(worldGroup, w);
  scene.add(worldGroup);
}

function updateWorldObjects(w){
  if(!scene) return;
  const sig = worldSignature(w);
  if(sig === worldSig) return;
  worldSig = sig;
  if(!sig){ if(worldGroup){ scene.remove(worldGroup); worldGroup = null; } return; }
  buildWorldObjects(w);
}

/* マップが変わったときに、空・霞・地面の色・遠景の山をそのマップのテーマへ差し替える。
   地形メッシュそのものは使い回し、色(頂点カラー)とテクスチャだけ作り直す。   */
let appliedTheme = null, appliedLite = false;
function applyTheme(){
  if(!scene) return;
  // 同じ景色のまま軽い描き方だけが変わったとき(通常マップ⇔リアルマップ)は地面の材質だけ替える
  if(appliedTheme === R3.theme && appliedLite !== R3.lite){ appliedLite = R3.lite; applyTerrainTheme(); setWeather(scene, R3.theme.fx); return; }
  if(appliedTheme === R3.theme) return;
  appliedTheme = R3.theme; appliedLite = R3.lite;
  renderer.setClearColor(R3.theme.skyBot, 1);
  // 探検フィールドは霧を指数型へ差し替え、日差し・雲も毎フレーム変えるので、ここで元へ戻す
  // (先に戻してから色と距離を書く。他のマップは一度も変えないので、値を書き直すだけで見た目は変わらない)
  resetExplore({ scene, sun, ridge, sky });
  scene.fog.color.setHex(R3.theme.haze);
  scene.fog.near = FOG_NEAR; scene.fog.far = FOG_FAR;
  sun.intensity = SUN_INTENSITY * (R3.theme.sunK || 1);   // 天気と時間帯で日差しの強さが変わる
  setWeather(scene, R3.theme.fx);
  applySkyTheme(sky);
  applyTerrainTheme();
  applyEnvironment();   // 空の色が変わったので環境光も作り直す
  // 探検フィールドは地域ごとに空気が変わるので従来の空と山、それ以外は焼き込みの全天景
  const usePano = !R3.theme.explore;
  sky.visible = !usePano;
  if(usePano && !pano){ pano = buildPano(); pano.renderOrder = -2; scene.add(pano); }
  if(pano) pano.visible = usePano;
  if(ridge) ridge.visible = !usePano;
  if(usePano){
    applyPanoTheme(renderer, R3.theme);
    sun.color.setHex(R3.theme.sun != null ? R3.theme.sun : DEFAULT_THEME.sun);
  }
  // 遠景の山は色を頂点に焼き込んでいるので作り直す(三角形数は少ないので毎試合1回で十分)
  if(!usePano){
    bakeExploreClouds(renderer);
    if(ridge){ scene.remove(ridge); ridge.geometry.dispose(); }
    ridge = buildDistantRidge();
    ridge.renderOrder = -1;
    scene.add(ridge);
  }
}

function applySize(){
  if(!renderer) return;
  const w = window.viewW || 1, h = window.viewH || 1;
  // 2Dキャンバスと同じ描画倍率を使う(world.jsが負荷に応じて動かす)
  renderer.setPixelRatio(window.__aramonRenderScale || Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, true);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

const api = {
  // マップがリアルマップかどうかで表示を切り替える。失敗時はfalseを返し、
  // 呼び出し側(render.js)は従来の2D地面を描く
  // lite=通常マップの軽い描き方(影の計算なし・草は半分)
  setActive(on, lite){
    const cv = document.getElementById('glCanvas');
    if(on){
      R3.theme = window.__aramonRealTheme || DEFAULT_THEME;   // マップごとの見た目(data.jsのREAL3D_THEMES)
      if(!ensureScene()){ if(cv) cv.classList.add('hidden'); active = false; return false; }
      R3.lite = !!lite;
      sun.castShadow = !lite;
      applyTheme();
      if(cv) cv.classList.remove('hidden');
      resetPatch();      // 次のrenderで作り直す
      worldSig = '';     // 山としみも作り直す(マップが変わると地面の高さが変わるため)
      resetObstacles();  // 障害物も同じ理由で作り直す
      resetZoneLayer();  // 安置線と技の地面円も作り直す
      applySize();
      active = true;
      return true;
    }
    if(cv) cv.classList.add('hidden');
    active = false;
    return false;
  },
  isActive(){ return active && !!scene; },
  resize(){ if(active) applySize(); },
  // 障害物を実際に出している距離。2D側はこれより遠い障害物をくり抜かない
  obstacleCullDist,
  villageFolk,
  // 探検: 切る距離の手前で縮めている障害物の縮み(1=そのまま)。2D側のくり抜きの大きさを合わせる
  obstacleFadeAt,
  // 計測用: 直近の地形パッチ再計算(計算した頂点数と所要ms)と、その回数
  stats(){ return { ...terrainStats(), obst:obstacleDrawn() }; },
  // 毎フレーム、2Dの描画より先に呼ぶ。カメラは2Dのproject()と同じ値から作る。
  // obstacles には障害物の配列(world.jsのrocks)を渡す = 3Dモデルで描く。
  // world には山・地面のしみ・水晶({volcanoes, lava, sea, river, oasis, crystals})を渡す
  render(obstacles, world){
    if(!active || !scene) return false;
    const cp = window.camPos, cs = window.camState;
    if(!cp || !cs) return false;
    guardCamera(cp, cs);
    // 視野角は2Dのproject()(world.jsのFOV_V)と必ず同じ値にする。設定で変えられるので毎フレーム見る
    const fovRaw = window.__aramonLook && window.__aramonLook.fovDeg;
    const fovDeg = (finite(fovRaw) && fovRaw > 1 && fovRaw < 170) ? fovRaw : 64;
    if(camera.fov !== fovDeg){ camera.fov = fovDeg; camera.updateProjectionMatrix(); }
    const zoomRaw = window.__aramonLook && window.__aramonLook.zoom;
    const zoom = (finite(zoomRaw) && zoomRaw > 0) ? zoomRaw : 1;
    // 線形の霞だけ(探検の指数型の霞には near/far が無い。倍率での薄め方は real3d_explore.js)
    if(scene.fog && scene.fog.isFog && (zoom > 1 || fogBase)){
      if(!fogBase) fogBase = { near:scene.fog.near, far:scene.fog.far };
      const t = Math.min(1, (zoom - 1) / (FOG_ZOOM_FULL - 1));
      scene.fog.near = fogBase.near + (Math.max(fogBase.near, FOG_ZOOM_NEAR) - fogBase.near) * t;
      scene.fog.far  = fogBase.far  + (Math.max(fogBase.far,  FOG_ZOOM_FAR)  - fogBase.far)  * t;
      if(zoom <= 1) fogBase = null;   // 構えを解いたら元の値のまま手放す(他の誰かが霞を変えても邪魔しない)
    }
    /* 狙撃スコープ(探検モードだけ。sniper.js が描画の間だけ window.__aramonSniperScope を入れる)。
       完全に構えている間は、窓の外は黒く塗られて見えないので**窓の矩形だけ**を描き(scissor)、
       そのぶん解像度を上げる(8倍で引き伸ばされた遠景のにじみを減らす)。窓の矩形は画面の約37%なので、
       1.5倍(画素数2.25倍)にしても塗る画素は元の約0.84倍に収まる。構えていなければ何も変えない。 */
    const scope = window.__aramonSniperScope || null;
    const basePR = window.__aramonRenderScale || Math.min(window.devicePixelRatio || 1, 2);
    const wantPR = (scope && scope.full) ? Math.min(3, basePR * (scope.boost || 1)) : basePR;
    if(Math.abs(renderer.getPixelRatio() - wantPR) > 0.01) renderer.setPixelRatio(wantPR);
    if(scope && scope.full){
      renderer.setScissorTest(true);
      renderer.setScissor(scope.x0, scope.h - scope.y1, scope.x1 - scope.x0, scope.y1 - scope.y0);
    } else renderer.setScissorTest(false);
    updateTerrain(cp.x, cp.y);
    updateWorldObjects(world);
    updateObstacles(scene, obstacles, world && world.crystals, cp.x, cp.y);
    updateZoneLayer(world && world.zone, world && world.marks, cp);
    const tSec = performance.now()*0.001;
    animateWater(tSec);
    animatePano(tSec);
    // 天気の粒。稲光は画面全体の明るさを一瞬だけ上げる
    renderer.toneMappingExposure = EXPOSURE * (1 + 0.55*updateWeather(tSec, cp, (window.viewH || 400)*0.8));
    if(world && world.raid) animateRaidArena(tSec);
    animateSky(tSec);   // 雲を風で流す(空のuniformを進めるだけ)
    // 探検フィールド: いま立っている地域の空気(霞・日差し・空の地平)とランドマークの動き
    if(R3.theme.explore) updateExplore(tSec, cp, { scene, sun, sky, ridge });
    // 空と遠景はカメラに追従させる。ワールドは18100単位あるので原点固定だと視界から外れる
    if(sky) sky.position.set(cp.x, 0, cp.y);
    if(ridge) ridge.position.set(cp.x, 0, cp.y);
    if(pano) pano.position.set(cp.x, 0, cp.y);
    // ゲーム座標(x,y=地面 / z=上)→ Three(x, y=上, z)
    camera.position.set(cp.x, cp.z, cp.y);
    const cosP = Math.cos(cs.pitch), sinP = Math.sin(cs.pitch);
    camera.lookAt(
      cp.x + Math.cos(cs.yaw)*cosP*1000,
      cp.z - sinP*1000,
      cp.y + Math.sin(cs.yaw)*cosP*1000
    );
    // 影の計算範囲はカメラの少し前方に置く。ワールド全体を1枚の影で覆うと
    // 解像度が足りずガビガビになるので、プレイヤー周辺だけを高い密度で覆う
    if(sun){
      // スコープで遠くを覗いている間は、影の範囲を見ている先(距離計の距離)へ寄せる(遠くの地面にも影が落ちる)
      const ahead = (scope && scope.zoom >= 2) ? Math.max(SHADOW_AHEAD, Math.min(3000, scope.focus || SHADOW_AHEAD)) : SHADOW_AHEAD;
      const fx = cp.x + Math.cos(cs.yaw)*ahead;
      const fy = cp.y + Math.sin(cs.yaw)*ahead;
      const fz = heightAt(fx, fy);
      sun.target.position.set(fx, fz, fy);
      sun.position.set(fx + SUN_DIR.x*2200, fz + SUN_DIR.y*2200, fy + SUN_DIR.z*2200);
    }
    guardScene();
    renderer.render(scene, camera);
    return true;
  },
};
window.__aramonReal3D = api;
