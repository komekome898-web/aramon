let entities = [];
let rocks = [];
let volcanoObstacles = [];
let lavaZones = [];
let crystalObstacles = [];
let riverZones = [];
let seaZones = [];
let oasisZones = [];
let currentMap = MAPS.wild;
let projectiles = [];
let areaEffects = [];
let pendingAoeCasts = []; // AoE技(aoeShape)でburst>1のときの2発目以降の発射待ちキュー(ピクシー「ライトニング」等)
let lootItems = [];
let particles = [];
let terrainDecor = [];
let nextId = 1;
let player = null;
let matchTime = 0;
let zoneState = null;
let game = { started:false, over:false, tipTimer:7, selectedElement:null, selectedMap:'random', realMapMode:false, autoRun:false, trainingRange:false, raid:false,
             teamSize:1,     // 1=個人戦(従来どおり)。2以上でチーム戦。書くのは teamResetState()/assignTeams()(combat.js)だけ
             arena:false,    // バトルアリーナ(3v3・1本勝負)中か。書くのは arenaResetState()(combat.js)と試合開始の各入口だけ
             challenge:null,       // 毎週の挑戦の週('2026-12-28')。null=挑戦ではない(challenge.js)
             tutorialMatch:false }; // チュートリアルの練習試合中か。書くのは startGame() だけ(体数・マップ・安置・botの強さがここで変わる)

/* 視点操作の設定(視野角・左右/上下の感度)。射撃訓練場の「視点設定」から変更でき、
   バトルにもそのまま反映される。値の保存はui.js(localStorage)、視野角はreal3d.jsが
   window.__aramonLook から読んで3D側のカメラにも同じ角度を設定する。          */
/* fireDragAim: FIREボタンを押した指をそのまま滑らせて視点を動かす(既定ON)。
   右親指1本で「撃つ+狙う」が完結する。読むのは input.js だけ、UIはui.jsの視点設定。 */
const LOOK_DEFAULTS = { fovDeg:64, sensX:0.0045, sensY:0.0018, fireDragAim:true };
/* LOOK_LIMITSは「数値の範囲表」。真偽値の設定(fireDragAim)はここに入れない
   ── ui.jsのloadLookSettings/スライダーが範囲を引ける数値だけを対象にしているため。 */
const LOOK_LIMITS   = { fovDeg:[45,85], sensX:[0.0015,0.0090], sensY:[0.0006,0.0045] };
let lookSettings = { ...LOOK_DEFAULTS };
let FOV_V = LOOK_DEFAULTS.fovDeg*Math.PI/180;
let FOCAL = 600;
/* 【視野の倍率(狙撃スコープのズーム)の入口はここ1か所】setViewZoom(倍率)。
   ・実際に使う視野角は effectiveFovDeg() だけが作る = tan(設定の半分)÷倍率(三角関数で正しく狭める)。
   ・2Dの project() は FOV_V→FOCAL を、3D(real3d.js / real3d_zone.js)は window.__aramonLook.fovDeg を、
     技のWebGL層(fx_gl.js)は window.FOV_V を読む。**3つとも下の同じ値を返す**ので絵が食い違わない。
   ・ユーザーの設定値(lookSettings.fovDeg)は書き換えない=保存もされない。
   ・呼ぶのは sniper.js だけ(描画1フレームの間だけ掛け、描き終わったら1へ戻す)。倍率1なら従来と同じ。 */
let viewZoom = 1;
function effectiveFovDeg(){
  const half = lookSettings.fovDeg*Math.PI/360;
  return (viewZoom > 1 ? 2*Math.atan(Math.tan(half)/viewZoom) : half*2) * 180/Math.PI;
}
function setViewZoom(m){
  const v = (isFinite(m) && m > 1) ? m : 1;
  if(v === viewZoom) return;
  viewZoom = v;
  applyLookSettings();
}
/* 3D側が読む「視点設定」。**lookSettings の読み取り専用の窓**で、fovDeg だけ倍率込みの実効値を返す。
   (以前は lookSettings そのものを渡していた。値の書き込みは ui.js が lookSettings へ直接行うので変わらない) */
window.__aramonLook = Object.create(null);
Object.defineProperty(window.__aramonLook, 'fovDeg', { get(){ return effectiveFovDeg(); } });
Object.defineProperty(window.__aramonLook, 'zoom',   { get(){ return viewZoom; } });   // 霞の調整用(real3d.js)
for(const k of Object.keys(LOOK_DEFAULTS)){
  if(k !== 'fovDeg') Object.defineProperty(window.__aramonLook, k, { get(){ return lookSettings[k]; } });
}
// fx_gl.js(ESモジュール)は window.FOV_V を読む。let は window に載らないので窓を作る
Object.defineProperty(window, 'FOV_V', { get(){ return FOV_V; }, configurable:true });
// 設定を変えたら必ず呼ぶ(視野角→FOCAL。3D側は毎フレームwindow.__aramonLookを見る)
function applyLookSettings(){
  FOV_V = effectiveFovDeg()*Math.PI/180;
  recomputeFocal();
}
// TPS視点のカメラ配置。distBehindを小さくすると自分のモンスターが大きく見える。
// heightを下げると画面内で上に動くので、寄せたぶんを打ち消して自分のモンスターの
// 画面上の位置(足元Y)と地平線の高さを従来どおりに保っている(見た目だけ約1.35倍)。
// 数値を変えたら、足元が下の技フィールドに隠れないかを確認すること。
const CAM_DIST_BEHIND = 145; // 以前は190
const CAM_HEIGHT      = 90;  // 以前は120
let camState = { yaw:0, pitch:0.27, height:CAM_HEIGHT, distBehind:CAM_DIST_BEHIND };
// 視点の上下の可動範囲。pitchが大きいほど下を向く(0.05でほぼ水平)。
// リアルマップは弾が視線方向へ飛ぶので、遠くや丘の上をねらえるよう空側(マイナス)まで振れる。
// 通常マップは従来どおりの範囲を維持する(弾道も水平のまま変わらない)。
const CAM_PITCH_MIN        = 0.05;
const CAM_PITCH_MIN_REAL3D = -0.42;
const CAM_PITCH_MAX        = 0.55;
function camPitchMin(){ return (currentMap && currentMap.real3d) ? CAM_PITCH_MIN_REAL3D : CAM_PITCH_MIN; }
// 試合開始時の視点角度。リアルマップは弾が視線方向へ飛ぶため、既定では遠くをねらえる角度から始める
const CAM_PITCH_START        = 0.27;
const CAM_PITCH_START_REAL3D = 0.15;
function applyStartPitchForMap(){
  camState.pitch = (currentMap && currentMap.real3d) ? CAM_PITCH_START_REAL3D : CAM_PITCH_START;
}
let camPos = { x:0, y:0, z:0 };
// real3d.js(ESモジュール)からカメラを読むための橋渡し。参照を渡すので中身は常に最新
window.camPos = camPos; window.camState = camState;
let camSnap = { active:false, fromYaw:0, toYaw:0, t:0, duration:0.28 };
// 召喚演出(試合開始時の5秒カウントダウン)。この間は視点操作のみ可能で、
// matchTime・状態変化クールタイム・ゾーン等は一切進行しない(演出後に本戦開始)。
const SUMMON_INTRO_DURATION = 5;
let introState = { active:false, timer:0, duration:SUMMON_INTRO_DURATION, chupiinPlayed:false, shuwaaPlayed:false, impactDone:false };
let monsterScreenPos = new Map();
function recomputeFocal(){ FOCAL = (viewH/2) / Math.tan(FOV_V/2); }

function getEntity(id){ return entities.find(e=>e.id===id); }

/* =====================================================================
   CANVAS SETUP
===================================================================== */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const miniCanvas = document.getElementById('minimapCanvas');
const miniCtx = miniCanvas.getContext('2d');
/* 描画解像度。端末の実解像度(最大2倍)を上限に、重いときだけ自動で下げる。
   ・上限を変えないので、余裕のある端末の見た目は今までと同じ
   ・フレーム時間を見て render.js の updateRenderScale() が renderScale を動かす */
const DPR_MAX = Math.min(window.devicePixelRatio||1, 2);
const DPR_MIN = Math.max(1, DPR_MAX*0.55);   // これ以上は下げない(文字がにじむため)
let renderScale = DPR_MAX;
let dpr = renderScale;
window.__aramonRenderScale = renderScale;
// 描画解像度を変える(レイアウトは変えないのでキャンバスの実ピクセル数だけが変わる)
function setRenderScale(s){
  const v = Math.max(DPR_MIN, Math.min(DPR_MAX, s));
  if(Math.abs(v - renderScale) < 0.02) return false;
  renderScale = v; dpr = v;
  window.__aramonRenderScale = v;
  resize();
  return true;
}
let viewW=window.innerWidth, viewH=window.innerHeight;

// ===== 強制横向き表示(向きロック中でも横向きでプレイできるようにするCSS回転トリック) =====
// スマホ・小型タブレットが縦長(portrait)のときは、#appRootをCSSで90度回転させて
// 横向きの画面として描画する。実際のブラウザviewportは縦長のままなので、
// キャンバスサイズや各種ポインタ座標は「回転後の論理座標」に変換して使う必要がある。
const FORCE_LANDSCAPE_MAX_SIDE = 1000; // このサイズ以下の小画面のみ対象(PC・タブレットの縦長は対象外)
const appRootEl = document.getElementById('appRoot');
// 向きの判定はメディアクエリで行う。実測pxは起動直後に確定していないことがあり、
// その値で判定すると「縦持ちで起動したのに強制横向きが効かない」状態のまま固定されてしまう。
const _mqPortrait = window.matchMedia ? window.matchMedia('(orientation: portrait)') : null;
/* ソフトキーボードで縮んだ visualViewport を「画面の大きさ」として採らないための下限。
   iOSはキーボードを出すと visualViewport だけが縮み、レイアウトviewport(innerHeight)は
   変わらない。アドレスバーぶんの差は1割程度、キーボードは横向きで画面の4〜6割を占めるので
   3/4を境にすれば取り違えない。 */
const VV_KEYBOARD_RATIO = 0.75;
function getRealViewportSize(){
  const vv = window.visualViewport;
  const iw = window.innerWidth || 0, ih = window.innerHeight || 0;
  let w = vv ? vv.width : 0, h = vv ? vv.height : 0;
  /* 【キーボードで縮んだ値をレイアウトに使わない】これを採ると --vh が小さいまま
     焼き付き、キーボードを閉じても戻らない(「マスモンの名前を変えたあとキャラが
     小さくなり、モンスター選択のポップアップが途切れる」として2度報告された)。
     ポップアップを開いている間 resize() を素通りさせる対策だけでは足りなかった:
     閉じた瞬間に呼び直す resize() が、まだ閉じ切っていないキーボードの寸法を拾っていた。
     **ここで採らないようにすれば、いつ resize() が走っても縮んだ値は入らない。** */
  if(h > 0 && ih > 0 && h < ih*VV_KEYBOARD_RATIO) h = ih;
  if(w > 0 && iw > 0 && w < iw*VV_KEYBOARD_RATIO) w = iw;
  // 起動直後は visualViewport が 0 や未確定値を返すことがあるので順にフォールバックする
  if(!(w > 0) || !(h > 0)){ w = iw; h = ih; }
  if(!(w > 0) || !(h > 0)){ w = document.documentElement.clientWidth; h = document.documentElement.clientHeight; }
  return { w: w || 1, h: h || 1 };
}
/* ===== セーフエリア(ノッチ・ホームインジケーター) =====
   env(safe-area-inset-*) はCSSからしか読めないので、隠しの計測用要素にpaddingとして当てて
   計算値をpxで読み取る。env()を知らない環境ではpaddingが0になり、これまでと同じ見た目のまま。
   計測用要素は回転の外(body直下)に置く ── env()が返すのは常に「実画面」の向きの値なので、
   #appRootの中(回転後)へ入れても意味は変わらないが、混同しないよう外に置いている。 */
let _safeProbeEl = null;
function readScreenSafeInsets(){
  try{
    if(!_safeProbeEl || !_safeProbeEl.isConnected){
      _safeProbeEl = document.createElement('div');
      _safeProbeEl.id = 'safeAreaProbe';
      _safeProbeEl.style.cssText =
        'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;'
        + 'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) '
        + 'env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
      (document.body || document.documentElement).appendChild(_safeProbeEl);
    }
    const cs = getComputedStyle(_safeProbeEl);
    const px = (v)=>{ const n = parseFloat(v); return (isFinite(n) && n > 0) ? n : 0; };
    return { t:px(cs.paddingTop), r:px(cs.paddingRight), b:px(cs.paddingBottom), l:px(cs.paddingLeft) };
  }catch(err){ return { t:0, r:0, b:0, l:0 }; }
}
/* 実画面の上下左右のセーフエリアを、**アプリ側の上下左右**へ入れ替えて --safe-t/r/b/l に入れる。
   #appRootは transform-origin:0 0 で rotate(90deg) するので、強制横向きでは
     アプリの左端=実画面の上端(ノッチ) / 右端=下端(ホームバー) / 上端=右端 / 下端=左端
   になる。**向きの分岐はこの1か所だけ**(CSS側は変数を読むだけで@mediaも向き判定も書かない)。 */
function applySafeAreaVars(forced){
  const s = readScreenSafeInsets();
  const st = document.documentElement.style;
  st.setProperty('--safe-t', (forced ? s.r : s.t) + 'px');
  st.setProperty('--safe-r', (forced ? s.b : s.r) + 'px');
  st.setProperty('--safe-b', (forced ? s.l : s.b) + 'px');
  st.setProperty('--safe-l', (forced ? s.t : s.l) + 'px');
}
// #appRootの回転前サイズ・位置をpx実測値で直接指定する。
// vw/vhだとモバイルブラウザのアドレスバー表示/非表示等で実際のviewportとズレて
// 画面の両端が見切れることがあるため、必ずgetRealViewportSize()と同じ値を使う。
function applyAppRootTransform(forced, real){
  if(!appRootEl) return;
  if(forced){
    appRootEl.style.width = real.h + 'px';
    appRootEl.style.height = real.w + 'px';
    appRootEl.style.left = real.w + 'px';
    appRootEl.style.top = '0px';
  } else {
    appRootEl.style.width = '';
    appRootEl.style.height = '';
    appRootEl.style.left = '';
    appRootEl.style.top = '';
  }
  // レイアウトで使う--vw/--vhも、回転後の論理サイズに合わせて更新する
  // (生のvw/vh単位は常に実際の縦向きviewport基準になってしまい、
  //  マスモン画面などの min(94vw,900px) 系レイアウトがズレる原因になるため)
  const logicalW = forced ? real.h : real.w;
  const logicalH = forced ? real.w : real.h;
  document.documentElement.style.setProperty('--vw', (logicalW/100)+'px');
  document.documentElement.style.setProperty('--vh', (logicalH/100)+'px');
  // 旧 @media (max-width:520px) の代わり。判定は「実画面の幅」で、旧メディアクエリと
  // 同じ条件をそのまま再現している(HUDの寸法はこの条件で調整済みなので変えない)。
  // クラスにしておけば、強制横向きで --vw/--vh とメディアクエリの基準が食い違う問題に
  // 巻き込まれず、JS側から意図した基準で切り替えられる。
  document.documentElement.classList.toggle('narrow-screen', real.w <= 520);
  // セーフエリアも--vw/--vhと同じ経路で更新する(向きが変わるたびに入れ替わるため)
  applySafeAreaVars(forced);
}
/* ===== 「横向きにしてください」の案内(#rotateOverlay) =====
   小さい画面は縦持ちでも #appRoot を90度回して横向きで遊べるので案内は要らない。
   だが長辺が FORCE_LANDSCAPE_MAX_SIDE を超える端末(iPadの768×1024など)は回転の対象外で、
   **縦長のまま試合が始まってしまい、横にしてほしいとも伝えていなかった。**
   そこで「回せない端末が縦持ちのときだけ」この案内を出す。

   #rotateOverlay は style.css で `#rotateOverlay{ display:none; }` と固定されている。
   CSSは他の担当のファイルなので触らず、**JSのインラインstyleで上書き**する。
   インラインstyleはセレクタより優先度が高いので !important を足さなくても必ず勝つ。
   見た目の指定もCSS側に無い(display:none以外は空)ので、ここで全部当てる。 */
const ROTATE_HINT_Z = 100000;        // 既存の最大 z-index(9999)より確実に上
const ROTATE_HINT_FONT_PX = 17;      // 持ち方で文字サイズを変えないので固定px
const rotateOverlayEl = document.getElementById('rotateOverlay');
let rotateHintDismissed = false;     // 一度閉じたら、次に横へ戻すまで出し直さない
function updateRotateHint(isPortrait, isSmallScreen){
  if(!rotateOverlayEl) return;
  // 指で持って回せる機器だけが対象。マウスのPCで縦長の窓にしただけの人には出さない
  const isTouch = (navigator.maxTouchPoints || 0) > 0 || ('ontouchstart' in window);
  if(!isPortrait) rotateHintDismissed = false;   // 横に戻したら次の縦持ちでまた出す
  const want = isPortrait && !isSmallScreen && isTouch && !rotateHintDismissed;
  if(!want){ rotateOverlayEl.style.display = 'none'; return; }
  const s = readScreenSafeInsets();
  rotateOverlayEl.style.cssText =
    'position:fixed;top:0;left:0;right:0;bottom:0;z-index:' + ROTATE_HINT_Z + ';'
    + 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;'
    + 'background:rgba(4,6,10,0.94);color:#fff;text-align:center;'
    + 'padding:' + s.t + 'px ' + s.r + 'px ' + s.b + 'px ' + s.l + 'px;'
    + 'font-size:' + ROTATE_HINT_FONT_PX + 'px;letter-spacing:1px;line-height:1.6;';
  // 台に固定していて回せない人が詰まないよう、触れば閉じられるようにしておく
  if(!rotateOverlayEl.dataset.tapClose){
    rotateOverlayEl.dataset.tapClose = '1';
    rotateOverlayEl.addEventListener('click', ()=>{
      rotateHintDismissed = true;
      rotateOverlayEl.style.display = 'none';
    });
  }
}
function updateForceLandscapeMode(){
  const real = getRealViewportSize();
  // 向きはメディアクエリを優先(実測pxはアドレスバーやキーボードで揺れる)
  const isPortrait = _mqPortrait ? _mqPortrait.matches : (real.h > real.w);
  // 画面の長辺は screen も見る。実測が未確定でも端末サイズで判定できるようにする
  const sw = (window.screen && window.screen.width) || 0;
  const sh = (window.screen && window.screen.height) || 0;
  const longSide = Math.max(sw, sh, real.w, real.h);
  const isSmallScreen = longSide <= FORCE_LANDSCAPE_MAX_SIDE;
  const shouldForce = isPortrait && isSmallScreen;
  document.documentElement.classList.toggle('force-landscape', shouldForce);
  applyAppRootTransform(shouldForce, real);
  // 回せない端末が縦持ちのときだけ案内を出す(判定はこの1か所から渡す)
  updateRotateHint(isPortrait, isSmallScreen);
  return shouldForce;
}
function isForcedLandscape(){
  return document.documentElement.classList.contains('force-landscape');
}
// 実際のポインタ座標(縦向きの実画面上の座標)を、回転補正した論理(横向き)座標へ変換
function toLogicalPoint(clientX, clientY){
  if(!isForcedLandscape()) return { x:clientX, y:clientY };
  const real = getRealViewportSize();
  return { x: clientY, y: real.w - clientX };
}
// 実際のポインタ移動量(縦向きの実画面上のdx,dy)を、回転補正した論理(横向き)の移動量へ変換
function toLogicalDelta(dx, dy){
  if(!isForcedLandscape()) return { x:dx, y:dy };
  return { x: dy, y: -dx };
}

function getViewportSize(){
  const forced = updateForceLandscapeMode();
  const real = getRealViewportSize();
  if(forced) return { w: real.h, h: real.w };
  return real;
}
function resize(){
  /* 文字入力ポップアップ(#textInputOverlay)を開いている間はレイアウトを作り直さない。
     iOSはソフトキーボードの開閉でvisualViewportが縮む/戻るたびにresizeイベントが飛び、
     特に横向きでは縮み幅が大きいため、そのままレイアウトへ反映すると画面全体が縮んで
     見える不具合になる(マスモン編集で名前を変えると画面が崩れる、として報告があった)。
     ポップアップはどのみち画面を覆うので、開いている間は前の寸法のまま固定してよい。
     閉じた瞬間(input.jsのcloseTextInputPopup)に必ずresize()を呼び直して復元する
     ("キーボードを閉じたのにvisualViewport.resizeが来ない"iOSの取りこぼしにも頼らない)。 */
  const kbOverlay = document.getElementById('textInputOverlay');
  if(kbOverlay && !kbOverlay.classList.contains('hidden')) return;
  const vp = getViewportSize();   // ここで向きの判定と html.force-landscape の付け外しも行われる
  viewW = vp.w; viewH = vp.h;
  // キャンバス側で失敗しても、向きの判定だけは必ず済んでいる状態にする
  try{
    canvas.width = viewW*dpr; canvas.height = viewH*dpr;
    canvas.style.width = viewW+'px'; canvas.style.height = viewH+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    recomputeFocal();
    // ESモジュール(real3d.js)からはトップレベルのletが見えないのでwindowに出す
    window.viewW = viewW; window.viewH = viewH;
    if(window.__aramonReal3D) window.__aramonReal3D.resize();
    if(window.__aramonFxGl) window.__aramonFxGl.resize();
    // HUD配置(割合保存)を新しいサイズへ再反映。ただし編集中は触らない。
    if(typeof applyHudLayout==='function' && !document.documentElement.classList.contains('hud-editing')) applyHudLayout();
    // リザルトを開いたまま向きが変わると縦幅が変わるので、収まり具合を測り直す
    if(typeof fitResultScreen==='function') fitResultScreen();
    // ロビーの左メニューは「画面に入る行数」で組んでいるので、高さが変わったら組み直す
    if(typeof updateLobbyMenuRows==='function') updateLobbyMenuRows();
  }catch(err){ console.error('[aramon] resize失敗', err); }
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', ()=>{
  resize();
  setTimeout(resize, 60);
  setTimeout(resize, 250);
  setTimeout(resize, 500);
});
if(window.visualViewport){
  window.visualViewport.addEventListener('resize', resize);
}
// 向きの変化をメディアクエリでも拾う(iOSのorientationchangeは取りこぼすことがある)
if(_mqPortrait){
  if(_mqPortrait.addEventListener) _mqPortrait.addEventListener('change', resize);
  else if(_mqPortrait.addListener) _mqPortrait.addListener(resize);
}
// 起動直後はviewportが確定していないことがあるため、読み込み完了と数回のタイマーで必ず再判定する
// (これが無いと「縦持ちで起動したときだけ強制横向きが効かない」状態が残る)
['DOMContentLoaded','load','pageshow'].forEach(ev=> window.addEventListener(ev, resize));
[50, 150, 400, 900, 2000].forEach(ms=> setTimeout(resize, ms));
resize();

/* =====================================================================
   スクロールロックの除外リスト(正はここだけ)

   画面全体はスクロール・ダブルタップ拡大を止めてある(試合中に画面がずれるのを防ぐため)。
   その「止めない場所」の指定は3か所で必要になる:
     ・render.js の touchmove    … 指でなぞってスクロールできる場所
     ・input.js  の touchend     … 素早い連続タップを潰さない場所
     ・input.js  の dblclick     … ダブルタップ拡大を止めない場所
   以前はこの3か所に**52個のIDを並べた同じ1行**がそのまま書いてあり、画面を1つ足すたびに
   3か所へ手で書き足す必要があった(1か所でも漏れると、その画面はスクロールもタップも効かない)。
   同じ意味のものを2か所に書かないというCLAUDE.mdの決まりどおり、正をこの配列1つにして、
   3か所は scrollLockExempt() を呼ぶだけにする。

   world.js に置く理由: 読み込み順が data.js → audio.js → world.js → combat.js → render.js →
   input.js なので、使う2ファイルより必ず先に読まれる。かつ画面の向き・寸法という
   「全画面に効く決まり」を持っているのがこのファイルなので、置き場所として自然。

   ★新しい画面/オーバーレイを足したら、**この配列へIDを1行足すだけ**でよい。
===================================================================== */
const SCROLL_LOCK_EXEMPT_IDS = [
  "titleScreen", "startScreen", "settingsOverlay", "myPageOverlay",
  "monsterPickOverlay", "mapPickOverlay",
  "modePickOverlay", "lobbyBgmOverlay", "accountOverlay",
  "bagOverlay", "galleryOverlay", "missionOverlay", "expeditionOverlay",
  "expeditionPickOverlay", "loginBonusPopup", "season1PreviewOverlay", "gachaOverlay",
  "ssrPromoteOverlay", "skinPromoOverlay", "rockSsrPromoOverlay", "metagGaruruPromoOverlay",
  "ganonPromoOverlay",
  "skinPreviewOverlay", "shopOverlay", "changelogOverlay", "rankingScreen",
  "myStatsScreen", "howToPlayScreen", "mastermonScreen", "resultScreen",
  "monsterListScreen", "adminPassScreen", "adminScreen", "lobbyScreen",
  "roomListScreen", "spectateBar", "trainCardBar", "rangeBar",
  "textInputOverlay", "rebirthOverlay", "awakenOverlay",
  "hidenOverlay", "rebirthAnimOverlay", "awakenAnimOverlay", "hidenAnimOverlay", "raidOverlay",
  "raidRankOverlay", "shareOverlay", "mastermonDeleteConfirm", "tutorialLayer",
  "ghostNewsOverlay", "rankInfoOverlay", "challengeOverlay", "challengeResult", "comebackPopup", "rankUpStage", "rankCarryPopup",
  "exploreResultOverlay",   // 探検モードの結果(持ち帰った素材の一覧がスクロールする)
  "exploreHuntOverlay",     // 探検の受付(★の列・依頼の一覧・説明・交換・図鑑がスクロールする)
  "exploreForgeOverlay",    // 探検モードの工房(装備の一覧と詳細の本文がスクロールする)
  "expRunPanel",            // 探検の連戦の札(試合中に「帰る/続けて狩る」を押す)
  "expMapOverlay",          // 探検モードの全体地図(試合中に開く。押すと閉じる)
];
/* 1本のセレクタにまとめておく(呼ばれるたびに組み直さない)。
   closest は「,区切りのどれかに当たる最も近い祖先」を返すので、
   以前の `closest('#a') || closest('#b') || …` と結果は完全に同じ。 */
const SCROLL_LOCK_EXEMPT_SELECTOR = SCROLL_LOCK_EXEMPT_IDS.map((id)=>'#'+id).join(',');
// 押された物が「スクロールを止めない場所」の中かどうか。
// closest を持たない対象(テキストノード等)は素通しではなく false を返す(以前は例外で落ちていた)。
function scrollLockExempt(target){
  return !!(target && target.closest && target.closest(SCROLL_LOCK_EXEMPT_SELECTOR));
}

/* =====================================================================
   ZONE
===================================================================== */
/* レイドの安置。闘技場そのものが狭いので、外周ぎりぎりから始めて制限時間いっぱいで
   中心近くまでゆっくり縮める。逃げ場が減っていくぶん、後半ほど被弾しやすくなる。 */
function initRaidZone(){
  const cx = WORLD.w/2, cy = WORLD.h/2;
  const r0 = Math.min(WORLD.w, WORLD.h)/2 - RAID_ARENA_MARGIN;
  zoneState = {
    phaseIndex:0, timer:0, shrinking:true, hasNext:false,
    center:{x:cx,y:cy}, radius:r0,
    fromCenter:{x:cx,y:cy}, fromRadius:r0,
    toCenter:{x:cx,y:cy}, toRadius:r0*0.42,
  };
}
// レイドの安置の進み具合。時間に対して線形に縮めるだけ(フェーズを持たない)
function updateRaidZone(dt){
  zoneState.timer += dt;
  const t = clamp(matchTime/RAID_TIME_LIMIT, 0, 1);
  zoneState.radius = lerp(zoneState.fromRadius, zoneState.toRadius, t);
}
/* バトルアリーナの安置。既存マップの中央に最初から小さく固定し、
   開始 ARENA_ZONE_HOLD_SEC 秒後から1段階だけゆっくり決着圏へ縮める。中心は動かさない。
   縮小先(toCenter/toRadius)を最初から入れておくので、安置予測の点線が開始直後から出る。
   マルチではホストのzoneStateがそのまま同期されるので、ゲスト側の追加処理は要らない。 */
function initArenaZone(){
  resetZoneWarning();   // 前の試合の予告済み印を持ち越さない
  const c = { x: ZONE_CENTER0.x, y: ZONE_CENTER0.y };
  zoneState = {
    phaseIndex:0, timer:0, shrinking:false, hasNext:true,
    center:{...c}, radius: ARENA_ZONE_RADIUS,
    fromCenter:{...c}, fromRadius: ARENA_ZONE_RADIUS,
    toCenter:{...c}, toRadius: ARENA_ZONE_END_RADIUS,
  };
}
// アリーナの安置の進み具合。待機→1段階の縮小→安定(それ以降は動かない)
function updateArenaZone(dt){
  zoneState.timer += dt;
  if(zoneState.shrinking){
    const t = clamp(zoneState.timer/ARENA_ZONE_SHRINK_SEC, 0, 1);
    const e = 1-Math.pow(1-t,2);
    zoneState.radius = lerp(zoneState.fromRadius, zoneState.toRadius, e);
    if(t>=1){ zoneState.shrinking=false; zoneState.hasNext=false; zoneState.timer=0; }
  } else if(zoneState.hasNext && zoneState.timer >= ARENA_ZONE_HOLD_SEC){
    zoneState.fromRadius = zoneState.radius;
    zoneState.shrinking = true;
    zoneState.timer = 0;
    pushToast('安全圏が縮小を開始した！');
  }
}
function initZone(){
  resetZoneWarning();   // 前の試合の予告済み印を持ち越さない
  zoneState = {
    phaseIndex:0, timer:0, shrinking:false, hasNext:false,
    center:{...ZONE_CENTER0}, radius: ZONE_PHASES[0].holdRadius,
    fromCenter:{...ZONE_CENTER0}, fromRadius: ZONE_PHASES[0].holdRadius,
    toCenter:{...ZONE_CENTER0}, toRadius: ZONE_PHASES[0].holdRadius,
  };
  prepareNextZoneTarget();
}
// 安定フェーズに入った時点で次の縮小先を先に決めておく。
// これにより安定中から次回の安置予測(toCenter/toRadius)を点線で表示でき、
// 縮小開始時(advanceZonePhase)はこの事前決定値をそのまま使う。
function prepareNextZoneTarget(){
  const nextIndex = zoneState.phaseIndex+1;
  if(nextIndex >= ZONE_PHASES.length){ zoneState.hasNext = false; return; }
  zoneState.toCenter = pickZoneTarget(zoneState.center, zoneState.radius, ZONE_PHASES[nextIndex].holdRadius);
  zoneState.toRadius = ZONE_PHASES[nextIndex].holdRadius;
  zoneState.hasNext = true;
}
function pickZoneTarget(prevCenter, prevRadius, nextRadius){
  const maxOff = Math.max(0, prevRadius - nextRadius);
  for(let tries=0; tries<20; tries++){
    const a = rand(0, Math.PI*2), d = rand(0, maxOff*0.75);
    let x = prevCenter.x + Math.cos(a)*d;
    let y = prevCenter.y + Math.sin(a)*d;
    x = clamp(x, nextRadius+40, WORLD.w-nextRadius-40);
    y = clamp(y, nextRadius+40, WORLD.h-nextRadius-40);
    if(currentMap.hasVolcano){
      let insideAny = false;
      for(const v of volcanoObstacles){
        if(!v.isMain) continue;
        if(Math.hypot(x-v.x, y-v.y) < mountainGroundRadius(v) + nextRadius*0.5 + 300){ insideAny = true; break; }
      }
      if(insideAny) continue;
    }
    if(currentMap.hasSea && isInSea(x, y, nextRadius*0.4)) continue;
    return {x,y};
  }
  // 回避に失敗した場合はそのまま返す(無限ループ防止)
  const a = rand(0, Math.PI*2), d = rand(0, maxOff*0.75);
  let x = clamp(prevCenter.x + Math.cos(a)*d, nextRadius+40, WORLD.w-nextRadius-40);
  let y = clamp(prevCenter.y + Math.sin(a)*d, nextRadius+40, WORLD.h-nextRadius-40);
  return {x,y};
}
function advanceZonePhase(){
  const newIndex = zoneState.phaseIndex+1;
  if(newIndex >= ZONE_PHASES.length) return false;
  zoneState.fromCenter = {...zoneState.center};
  zoneState.fromRadius = zoneState.radius;
  // 縮小先は安定フェーズ開始時に事前決定済み(prepareNextZoneTarget)。未決定なら念のためここで決める
  if(!zoneState.hasNext){
    zoneState.toCenter = pickZoneTarget(zoneState.center, zoneState.radius, ZONE_PHASES[newIndex].holdRadius);
    zoneState.toRadius = ZONE_PHASES[newIndex].holdRadius;
  }
  zoneState.phaseIndex = newIndex;
  zoneState.timer = 0;
  zoneState.shrinking = true;
  const beforeCount = lootItems.length;
  spawnLoot(Math.round(30 * mutSpawnMultSafe()), zoneState.toCenter, zoneState.toRadius*0.8);
  // マルチプレイではこの関数はホストでしか呼ばれないため、新規に生成したアイテムを
  // ゲスト側にも見えるよう明示的に配信する(ゲストはロビー開始時の初期アイテムしか
  // 自前生成しておらず、以降host側だけで増える分は届けないと見えないままになる)
  if(netState.mode==='multi' && netState.isHost){
    for(let i=beforeCount;i<lootItems.length;i++){
      const it = lootItems[i];
      window.__aramonPushLootEvent(netState.roomId, {
        evtType:'spawn', id:it.id, kind:it.kind, itemType:it.type, x:Math.round(it.x), y:Math.round(it.y), bob:it.bob,
      });
    }
  }
  pushToast('安全圏が縮小を開始した！');
  return true;
}
function updateZone(dt){
  zoneState.timer += dt;
  const ph = ZONE_PHASES[zoneState.phaseIndex];
  if(zoneState.phaseIndex===0){
    if(zoneState.timer >= ph.holdTime) advanceZonePhase();
    return;
  }
  if(zoneState.shrinking){
    const t = clamp(zoneState.timer/ph.shrinkTime, 0, 1);
    const e = 1-Math.pow(1-t,2);
    zoneState.center.x = lerp(zoneState.fromCenter.x, zoneState.toCenter.x, e);
    zoneState.center.y = lerp(zoneState.fromCenter.y, zoneState.toCenter.y, e);
    zoneState.radius = lerp(zoneState.fromRadius, zoneState.toRadius, e);
    if(t>=1){ zoneState.shrinking=false; zoneState.timer=0; prepareNextZoneTarget(); }
  } else {
    if(zoneState.timer >= ph.holdTime){ advanceZonePhase(); }
  }
}
// アリーナはフェーズ表を使わず常に一定の圏外ダメージ(通常の序盤より高め=逃げ回り防止)
function currentDps(){
  if(game.arena) return ARENA_ZONE_DPS;
  return ZONE_PHASES[zoneState.phaseIndex].dps;
}
function zoneLabel(){
  // アリーナはフェーズを持たないので、shrinking/hasNextだけで状態を言う
  // (どちらもマルチのauthStateで同期済みなのでゲストでも正しく出る)
  // アリーナはBRの語彙を使わない(「安全圏:待機中」は1本勝負では冗長で誤解を生む=批評指摘)
  if(game.arena) return zoneState.shrinking ? '決着圏へ縮小中' : (zoneState.hasNext ? '決着圏まで' : '決着圏');
  if(zoneState.phaseIndex===0) return '安全圏：待機中';
  return zoneState.shrinking ? '安全圏：縮小中' : '安全圏：安定';
}
/* =====================================================================
   安全圏の縮小予告
   縮小開始のトーストは「始まってから」しか出ず、右上13pxのカウントダウンは交戦中に
   見に行けない。気付いたら圏外でHPが溶けている、という事故を減らすため、
   縮小の ZONE_WARN_LEAD_SEC 秒前に予告のトーストとSEを1回だけ出す。
   【マルチ】判定材料の zoneState(timer含む)はホストからゲストへ同期済みなので、
   ホスト専用の updateZone の中ではなく「残り秒を読むだけ」のこの関数にしてある。
   呼び出しは combat.js の updateMatchSignals(ホスト/ソロ/ゲストのすべてが毎フレーム通る)。
===================================================================== */
const ZONE_WARN_LEAD_SEC = 10;      // 縮小の何秒前に予告するか
const ZONE_WARN_TOAST_SEC = 2.6;    // 予告トーストの表示秒数(通常より少し長く残す)
let zoneWarnedPhase = -1;           // 予告済みのフェーズ番号(1回の縮小につき1回だけ鳴らす)
function resetZoneWarning(){ zoneWarnedPhase = -1; }
function updateZoneShrinkWarning(){
  if(!zoneState) return;
  if(game.trainingRange) return;              // 訓練場は縮まない
  if(game.raid) return;                       // レイドは最初から最後までゆっくり縮み続けるので予告の意味がない
  if(zoneState.shrinking) return;             // 縮小中は開始トーストが既に出ている
  const left = zoneCountdownSeconds();
  if(left == null || left > ZONE_WARN_LEAD_SEC) return;   // nullはこれ以上縮まないフェーズ
  if(zoneWarnedPhase === zoneState.phaseIndex) return;
  zoneWarnedPhase = zoneState.phaseIndex;
  pushToast(`まもなく安全圏が縮小（あと${ZONE_WARN_LEAD_SEC}秒）`, { dur: ZONE_WARN_TOAST_SEC });
  playSe('zoneWarn');
}
// 次の収縮(または現在の収縮が終わるまで)の残り秒数。もう収縮しない最終フェーズでは null を返す
function zoneCountdownSeconds(){
  if(game.arena){
    if(zoneState.shrinking) return Math.max(0, ARENA_ZONE_SHRINK_SEC - zoneState.timer);
    if(zoneState.hasNext) return Math.max(0, ARENA_ZONE_HOLD_SEC - zoneState.timer);
    return null;   // 縮小済み。以後は動かない
  }
  const ph = ZONE_PHASES[zoneState.phaseIndex];
  if(zoneState.shrinking){
    return Math.max(0, ph.shrinkTime - zoneState.timer);
  }
  if(zoneState.phaseIndex >= ZONE_PHASES.length-1) return null;
  return Math.max(0, ph.holdTime - zoneState.timer);
}

/* =====================================================================
   ENTITY FACTORY
===================================================================== */
// 「地面そのもの」の高さ。リアルマップでは起伏を返す。
// 岩・水晶の当たり判定が「登っているか」を見るときの基準にもなる
function baseTerrainHeightAt(x,y){
  return (currentMap && currentMap.real3d && typeof real3dHeightAt==='function') ? real3dHeightAt(x,y) : 0;
}
function getTerrainHeightAt(x,y){
  return baseTerrainHeightAt(x,y);
}
/* 動かない物(岩・山・水晶)の足元の地面の高さ。物は試合ごとに作り直し、動かないので、一度求めたら物に覚えさせる。
   【なぜ】探検の地面の高さ(real3dHeightAt)は尾根・峡谷まで足すので重い。弾1発ごとに全部の岩(約1400)・
   山(約570)の足元を求め直していて、火山の撃ち合いで1フレーム2万回を超えていた(2026-09-24 実測)。
   マップが変わったときだけ求め直す(同じ物を別のマップで使っても古い高さを返さない)。 */
function staticGroundZ(o){
  if(o._gzMap !== currentMap){ o._gzMap = currentMap; o._gz = baseTerrainHeightAt(o.x, o.y); }
  return o._gz;
}
/* 2点の縦か横の差が R 以上か(=距離が R 以上なのが確実)。円の当たり判定の前に安く外れを除くためのもの。
   Math.hypot(dx,dy) は |dx|・|dy| より小さくならないので、これが true のとき「距離 < R」は必ず false
   (結果を変えずに hypot と後ろの処理を省ける)。R が NaN のときは false(=省かず元の判定に任せる)。 */
function outsideBox(ax, ay, bx, by, R){
  return Math.abs(ax - bx) >= R || Math.abs(ay - by) >= R;
}
function blockedByHeight(m,x,y){
  return getTerrainHeightAt(x,y) > m.z + CLIMB_TOLERANCE;
}
function blockedByRock(m,x,y){
  // 建物の上に登っているときだけ岩をすり抜ける。起伏で z が上がっても効くよう地面基準で見る
  if(m.z > baseTerrainHeightAt(m.x,m.y) + 25) return false;
  for(const r of rocks){
    const R = r.radius+m.radius;
    if(outsideBox(x, y, r.x, r.y, R)) continue;
    if(Math.hypot(x-r.x, y-r.y) < R) return true;
  }
  return false;
}
function blockedByVolcano(m,x,y){
  /* 火山(雪山/森/ピラミッド含む)は高さに関係なく(飛び越え不可)常にブロックする。
     広さは mountainGroundRadius() を使う。v.radius をそのまま使うと、裾を地面へ
     埋めてあるぶん見えている山肌より外側で止まり「見えない壁」になる。
     (先に v.radius で外れを除くのは速さのためだけ。mountainGroundRadius は v.radius を超えない) */
  for(const v of volcanoObstacles){
    if(outsideBox(x, y, v.x, v.y, v.radius+m.radius)) continue;
    if(Math.hypot(x-v.x, y-v.y) < mountainGroundRadius(v)+m.radius) return true;
  }
  return false;
}
function blockedByCrystal(m,x,y){
  if(m.z > baseTerrainHeightAt(m.x,m.y) + 25) return false;
  for(const c of crystalObstacles){
    const R = c.radius+m.radius;
    if(outsideBox(x, y, c.x, c.y, R)) continue;
    if(Math.hypot(x-c.x, y-c.y) < R) return true;
  }
  return false;
}
function blockedAt(m,x,y){
  return blockedByHeight(m,x,y) || blockedByRock(m,x,y) || blockedByVolcano(m,x,y) || blockedByCrystal(m,x,y);
}
// 目標地点(tx,ty)でmをブロックする円形障害物について、現在位置から見た外向きの合成法線を返す。
// (法線を現在位置基準で取ることで、接線すべり後も円の外側に留まりやすくする)
function obstacleNormalAt(m,tx,ty){
  let nx=0, ny=0;
  const add=(cx,cy,r)=>{ if(Math.hypot(tx-cx,ty-cy) < r+m.radius){ const ox=m.x-cx, oy=m.y-cy; const d=Math.hypot(ox,oy)||0.0001; nx+=ox/d; ny+=oy/d; } };
  // outsideBox で先に除くのは速さのためだけ(除いた物は add の中の判定も必ず外れる)
  if(m.z<=25){ for(const rk of rocks){ if(!outsideBox(tx, ty, rk.x, rk.y, rk.radius+m.radius)) add(rk.x,rk.y,rk.radius); } }
  for(const v of volcanoObstacles){ if(!outsideBox(tx, ty, v.x, v.y, v.radius+m.radius)) add(v.x,v.y,mountainGroundRadius(v)); }
  if(m.z<=25){ for(const c of crystalObstacles){ if(!outsideBox(tx, ty, c.x, c.y, c.radius+m.radius)) add(c.x,c.y,c.radius); } }
  const nl=Math.hypot(nx,ny);
  if(nl<0.0001) return null;
  return {x:nx/nl, y:ny/nl};
}
// 円形障害物にめり込んでいたら境界の外へ少しずつ押し出す(ノックバックや押し合いでのハマり防止)
function depenetrateObstacles(m){
  let ox=0, oy=0, depth=0;
  const consider=(cx,cy,r)=>{ const ddx=m.x-cx, ddy=m.y-cy; const d=Math.hypot(ddx,ddy)||0.0001; const pen=(r+m.radius)-d; if(pen>depth){ depth=pen; ox=ddx/d; oy=ddy/d; } };
  /* めり込み(pen>0)が無い物は consider の中で何もしないので、outsideBox で先に除く(結果は同じ)。
     毎フレーム全員×全部の岩・山(探検は約2100個)を回るので、ここを安くするのが効く */
  const mx = m.x, my = m.y;
  if(m.z<=25){ for(const rk of rocks){ if(!outsideBox(mx, my, rk.x, rk.y, rk.radius+m.radius)) consider(rk.x,rk.y,rk.radius); } }
  for(const v of volcanoObstacles){ if(!outsideBox(mx, my, v.x, v.y, v.radius+m.radius)) consider(v.x,v.y,mountainGroundRadius(v)); }
  if(m.z<=25){ for(const c of crystalObstacles){ if(!outsideBox(mx, my, c.x, c.y, c.radius+m.radius)) consider(c.x,c.y,c.radius); } }
  if(depth>0.5){
    const step = Math.min(depth, Math.max(6, m.radius)); // 一気にワープさせない
    m.x = clamp(m.x + ox*step, m.radius, WORLD.w-m.radius);
    m.y = clamp(m.y + oy*step, m.radius, WORLD.h-m.radius);
  }
}
/* 【最後の安全弁】このフレームで「めり込みの解消をまだ通していない」エンティティを押し出す。
   めり込みを直しているのは tryMoveAxis の冒頭1か所だけなので、**動かなかった者は永久に
   埋まったまま**になる。実際に起きていたのは次の2つ:
     ・botは射程内の相手を撃っている間 mustMove=false で tryMoveAxis を呼ばない
       (岩の中に立ったまま撃ち続ける=「障害物の中で動かない敵」)
     ・separateEntities() は座標を直接足し引きするので、押し合いで岩の中へ入れてしまう
   毎フレーム全員を走査すると岩(最大800個)の総当たりが1回増えるので、
   **必要な者だけ**(tryMoveAxisを通らなかった/押し合いで動かされた)に絞る。
   レイドボスは除く: 予告中に動くと予告の輪と実際の攻撃位置がずれる。 */
function depenetrateStuckEntities(){
  for(const e of entities){
    if(!e.alive || !e.needsDepenetrate) continue;
    e.needsDepenetrate = false;
    if(e.isRaidBoss) continue;
    const px = e.x, py = e.y;
    depenetrateObstacles(e);
    if(e.x!==px || e.y!==py) e.z = getTerrainHeightAt(e.x, e.y);
  }
}
function tryMoveAxis(m, dx, dy){
  // まず現在位置のめり込みを解消(高さブロックには影響しない)
  depenetrateObstacles(m);
  m.needsDepenetrate = false;   // ここを通った者は解消済み(depenetrateStuckEntitiesが二度手間をしない)
  const fullX = clamp(m.x+dx, m.radius, WORLD.w-m.radius);
  const fullY = clamp(m.y+dy, m.radius, WORLD.h-m.radius);
  if(!blockedAt(m,fullX,fullY)){
    m.x = fullX; m.y = fullY;
    m.z = getTerrainHeightAt(m.x, m.y);
    return;
  }
  // 円形障害物への接触時は、法線方向(内向き)成分を除いた「接線すべり」でなめらかに回り込む。
  // 斜めに突っ込むと縦横スライドの両方が塞がれて動けなくなる=スタックの主因を解消する。
  const n = obstacleNormalAt(m, fullX, fullY);
  if(n){
    const dot = dx*n.x + dy*n.y;
    const sx = dx - dot*n.x, sy = dy - dot*n.y; // 接線成分だけ残す
    if(sx!==0 || sy!==0){
      const sfx = clamp(m.x+sx, m.radius, WORLD.w-m.radius);
      const sfy = clamp(m.y+sy, m.radius, WORLD.h-m.radius);
      if(!blockedAt(m,sfx,sfy)){ m.x=sfx; m.y=sfy; m.z=getTerrainHeightAt(m.x,m.y); return; }
    }
  }
  // フォールバック: 従来の縦横スライド
  const onlyX = clamp(m.x+dx, m.radius, WORLD.w-m.radius);
  if(!blockedAt(m,onlyX,m.y)) m.x = onlyX;
  const onlyY = clamp(m.y+dy, m.radius, WORLD.h-m.radius);
  if(!blockedAt(m,m.x,onlyY)) m.y = onlyY;
  m.z = getTerrainHeightAt(m.x, m.y);
}
const MIN_SPAWN_SEPARATION = 500;
/* ソロの自分のまわりだけは広く空ける。bot は900以内の敵を見つけて撃つので、500だと
   始まって1秒で撃たれ、2〜7秒で終わる試合があった(8〜9月の記録でも30秒未満が13%)。 */
const PLAYER_SPAWN_CLEAR = 1600;
// ===== 海/川(水域) =====
// 海はワールド左端に沿った波打つ境界線として、川は右側から海へ流れる帯状の円チェーンとして表現する。
// 座標(x,y)から境界線を求める部分は純粋な数式なので、シード無しでもホスト/ゲスト間で常に一致する。
function seaEdgeX(y){
  if(!currentMap.hasSea) return -Infinity;
  const base = WORLD.w*(currentMap.seaWidthRatio||0.14);
  // マップの丸い外周に沿うように弧を描く湾。上下端ほど深く、縦方向の中央ほど浅くなる
  // (以前は中央が深い向きだったが、逆向きにして中央付近の可動域を広く保つ)
  const R = WORLD.h/2;
  const dy = clamp(y - R, -R, R);
  const bulge = 1 - Math.sqrt(Math.max(0, R*R - dy*dy)) / R; // 0(中央)〜1(上下端)
  return base + bulge*(WORLD.w*0.22) + Math.sin(y*0.0025+1.3)*40;
}
function isInSea(x,y,margin){
  if(!currentMap.hasSea) return false;
  return x < seaEdgeX(y) + (margin||0);
}
function isInRiverZones(x,y,margin){
  for(const rz of riverZones){ if(Math.hypot(x-rz.x,y-rz.y) < rz.radius+(margin||0)) return true; }
  return false;
}
function isInWater(x,y,margin){
  if(isInSea(x,y,margin)) return true;
  if(currentMap.hasRiver && isInRiverZones(x,y,margin)) return true;
  return false;
}
function isInOasisZone(x,y){
  if(!currentMap.hasOasis) return false;
  for(const oz of oasisZones){ if(Math.hypot(x-oz.x,y-oz.y) < oz.radius) return true; }
  return false;
}
// 地形による移動速度倍率(海/川/オアシスの中では移動が遅くなる)
function terrainSpeedMult(x,y,m){
  if(m && ELEMENTS[m.element].floats) return 1;   // 特性「浮遊」
  if(isInWater(x,y)) return WATER_SPEED_MULT;
  if(isInOasisZone(x,y)) return OASIS_SPEED_MULT;
  return 1;
}
function isOnHazard(x,y,margin){
  for(const v of volcanoObstacles){ if(Math.hypot(x-v.x,y-v.y) < mountainGroundRadius(v)+margin) return true; }
  for(const lz of lavaZones){ if(Math.hypot(x-lz.x,y-lz.y) < lz.radius+margin) return true; }
  if(isInWater(x,y,margin)) return true;
  return false;
}
function pickSpawnPoint(){
  const R = ZONE_PHASES[0].holdRadius*0.85;
  for(let tries=0; tries<60; tries++){
    // r=R*sqrt(u) にすることで円内に均等な密度で分布させる(単純なrand(0,R)は中心に偏る)
    const a = rand(0,Math.PI*2), r = R*Math.sqrt(rand(0,1));
    const x = ZONE_CENTER0.x+Math.cos(a)*r, y = ZONE_CENTER0.y+Math.sin(a)*r;
    if(isOnHazard(x,y,60)) continue;
    let onRock=false;
    for(const rk of rocks){ if(Math.hypot(x-rk.x,y-rk.y) < rk.radius+40){ onRock=true; break; } }
    if(onRock) continue;
    let tooCloseToOther=false;
    for(const e of entities){
      if(Math.hypot(x-e.x,y-e.y) < MIN_SPAWN_SEPARATION){ tooCloseToOther=true; break; }
    }
    if(tooCloseToOther) continue;
    return {x,y};
  }
  const a = rand(0,Math.PI*2), r = R*Math.sqrt(rand(0,1));
  return {x: ZONE_CENTER0.x+Math.cos(a)*r, y: ZONE_CENTER0.y+Math.sin(a)*r};
}
// n体分のスポーン地点を、安置内で角度方向にできるだけ均等に割り振って生成する。
// (1体ずつ完全ランダムに決めると、距離が近くなったり中心付近に偏ったりしやすいため、
//  まず円周をn等分した担当角度を割り当ててから、その範囲内でランダム性を持たせる)
// firstClear: 最初の1か所(=自分)から他の全員を離す距離
function pickSpawnPointsBatch(n, firstClear){
  const R = ZONE_PHASES[0].holdRadius*0.85;
  const angleStep = (Math.PI*2)/n;
  const angleOffset = rand(0, angleStep); // 毎回同じ並びにならないよう全体をランダム回転
  const points = [];
  for(let i=0;i<n;i++){
    const baseAngle = angleOffset + angleStep*i;
    let placed = null;
    for(let tries=0; tries<40 && !placed; tries++){
      const a = baseAngle + rand(-angleStep*0.4, angleStep*0.4);
      const r = R*Math.sqrt(rand(0,1));
      const x = ZONE_CENTER0.x+Math.cos(a)*r, y = ZONE_CENTER0.y+Math.sin(a)*r;
      if(isOnHazard(x,y,60)) continue;
      let onRock=false;
      for(const rk of rocks){ if(Math.hypot(x-rk.x,y-rk.y) < rk.radius+40){ onRock=true; break; } }
      if(onRock) continue;
      let tooClose=false;
      for(const p of points){ if(Math.hypot(x-p.x,y-p.y) < (p===points[0] && firstClear || MIN_SPAWN_SEPARATION)){ tooClose=true; break; } }
      if(tooClose) continue;
      placed = {x,y};
    }
    if(!placed){
      // 分離条件を満たす場所が見つからない場合は、担当角度の中心付近に妥協して配置する
      const r = R*0.6;
      placed = {x: ZONE_CENTER0.x+Math.cos(baseAngle)*r, y: ZONE_CENTER0.y+Math.sin(baseAngle)*r};
    }
    points.push(placed);
  }
  return points;
}
/* ===== チーム戦用スポーン =====
   チームごとに1つのアンカーを従来のバッチ関数で均等配置し、同チームのメンバーを
   アンカーの周りに隣接して並べる。返り値は「チーム0のメンバー…チーム1のメンバー…」の
   平坦な配列(エンティティ生成順=チーム割当順と同じ並び)。
   **ソロ用(pickTeamSpawnPointsBatch)とシード付き(seededPickTeamSpawnPointsBatch)は対。
   直すときは必ず両方直す**(spawnLoot/seededSpawnLootと同じ決まり)。 */
function teamPointsAroundAnchors(anchors, teamSize, rnd){
  const points = [];
  for(const an of anchors){
    for(let j=0;j<teamSize;j++){
      let placed = null;
      for(let tries=0; tries<24 && !placed; tries++){
        const a = (j/teamSize)*Math.PI*2 + rnd()*0.8;
        const d = TEAM_SPAWN_SPREAD*(0.6+rnd()*0.8);
        const x = an.x+Math.cos(a)*d, y = an.y+Math.sin(a)*d;
        // **岩・水晶も必ず見る。** isOnHazard が見るのは火山・溶岩・水だけなので、
        // ここだけ抜けていて**チーム戦のメンバーが岩の中に湧いていた**(個人戦の
        // pickSpawnPoint / pickSpawnPointsBatch は同じ +40 の余白で岩を避けている)
        if(isOnHazard(x,y,40) || isNearRock(x,y,40) || isNearCrystal(x,y,40)) continue;
        placed = {x,y};
      }
      // 置き場が見つからなければアンカーのすぐ横に妥協して置く(重なりはseparateEntitiesが直す)
      points.push(placed || { x:an.x + j*30, y:an.y });
    }
  }
  return points;
}
function pickTeamSpawnPointsBatch(teamCount, teamSize){
  return teamPointsAroundAnchors(pickSpawnPointsBatch(teamCount), teamSize, Math.random);
}
function seededPickTeamSpawnPointsBatch(rng, teamCount, teamSize){
  return teamPointsAroundAnchors(seededPickSpawnPointsBatch(rng, teamCount), teamSize, rng);
}
/* ===== バトルアリーナ用スポーン =====
   2チームのアンカーを安置中心を挟んで対面(距離ARENA_SPAWN_GAP)に置き、チーム内は
   既存のteamPointsAroundAnchorsで隣接させる。対面の軸は試合ごとにランダム
   (シード付きなら両側で一致する)。返り値は「チーム0の3体→チーム1の3体」の平坦な配列。
   **ソロ用(pickArenaSpawnPointsBatch)とシード付き(seededPickArenaSpawnPointsBatch)は対。
   直すときは必ず両方直す**(pickTeamSpawnPointsBatchと同じ決まり)。 */
function arenaTeamAnchors(rnd){
  /* 対面の軸を選ぶ。**両側とも障害物から離れている軸を選ぶ**まで振り直す
     (アンカーそのものが岩や火山の中だと、その周りに並べる3体が丸ごと埋まる)。
     余白はメンバーの散らばり(TEAM_SPAWN_SPREAD)ぶんを見込んで広めに取る。 */
  const clearance = TEAM_SPAWN_SPREAD + 60;
  const anchorsAt = (a)=>{
    const dx = Math.cos(a)*ARENA_SPAWN_GAP/2, dy = Math.sin(a)*ARENA_SPAWN_GAP/2;
    return [
      { x: ZONE_CENTER0.x+dx, y: ZONE_CENTER0.y+dy },
      { x: ZONE_CENTER0.x-dx, y: ZONE_CENTER0.y-dy },
    ];
  };
  const clear = (p)=> !isOnHazard(p.x,p.y,clearance) && !isNearRock(p.x,p.y,clearance) && !isNearCrystal(p.x,p.y,clearance);
  let last = null;
  for(let tries=0; tries<24; tries++){
    last = anchorsAt(rnd()*Math.PI*2);
    if(last.every(clear)) return last;
  }
  return last;   // どこも空いていなければ最後の候補で妥協する(埋まりはdepenetrateStuckEntitiesが外す)
}
function pickArenaSpawnPointsBatch(teamSize){
  return teamPointsAroundAnchors(arenaTeamAnchors(Math.random), teamSize, Math.random);
}
function seededPickArenaSpawnPointsBatch(rng, teamSize){
  return teamPointsAroundAnchors(arenaTeamAnchors(rng), teamSize, rng);
}
function createMonster(elementKey, isPlayer, name, overrides){
  const el = ELEMENTS[elementKey];
  const sp = (overrides && overrides.spawnPoint) ? overrides.spawnPoint : pickSpawnPoint();
  const useId = (overrides && overrides.id!=null) ? overrides.id : nextId++;
  return {
    id: useId, isPlayer, element: elementKey, name,
    // リアルマップ(テスト)では生成時点から地形の高さに乗せる(最初の移動計算まで埋まる/浮くのを防ぐ)
    x: sp.x, y: sp.y, z: baseTerrainHeightAt(sp.x, sp.y),
    radius: elementKey==='rock'?25:(elementKey==='spark'?19:(elementKey==='phoenix'?21:22)),
    speed: el.speed * (el.speedMod||1), hp: el.hp, maxHp: el.hp,
    guts:100, maxGuts:100, moveTierUnlocked:1, moveTierSelected:1,
    destination:null, attackTargetId:null,
    fireCooldown:0, dashCooldown:0, dashTimer:0, dashDirX:0, dashDirY:-1,
    facingAngle:-Math.PI/2, hitFlash:0,
    alive:true, placement:null, kills:0, deathAt:0, damageDealt:0,
    aiState:'WANDER', aiTimer:rand(0,0.3), aiTargetPoint:null,
    lastMoveX:0, lastMoveY:-1, inputMoveX:0, inputMoveY:0,
    burnUntil:0, slowUntil:0, graceUntil:0, freezeUntil:0, poisonUntil:0, poisonTickAt:0, poisonSourceId:null,
    pulledUntil:0, pulledX:0, pulledY:0, pulledSpeed:0, // 「羅生門」等に吸い込まれている間の強制移動先(combat.jsのresolveMovement)
    trainCooldownMult:1, trainGutsCostReduction:0, trainProjSpeedMult:1, trainDmgMult:1, trainDmgTakenMult:1, trainSpeedMult:1, trainMaxHpBonus:0,
    /* マスモンの倍率。**マスモンを連れていないbotでも必ず持たせる。**
       未定義のまま authState のフル配信に載ると、Realtime Database が
       undefined を理由に**配信まるごと**を拒否していた(2026-08-15に修正)。
       値の意味は applyMastermonStatsToEntity が入れ直す倍率と同じで、1=補正なし。 */
    mastermonDmgDealtMult:1, mastermonDmgTakenMult:1, mastermonGutsRegenMult:1, mastermonCooldownMult:1,
    mastermonKillExpBonus:0,
    matchTrainLog:[],   // デス円盤石: 試合中に確定したトレーニングカードの履歴(エンティティは試合ごとに作り直すのでここで必ず空になる)
    stateUntil:0, stateCooldownUntil: (STATE_CHANGES[elementKey] ? STATE_CHANGES[elementKey].cooldown/2 : 0),
    stuckCheckPos:{x:sp.x,y:sp.y}, stuckTimer:0, stuckLevel:0, avoidDirSign:1,
    recentAttackers:{},
    // チーム戦(combat.jsのassignTeamsが割り当てる)。null=個人戦=従来どおり
    teamId:null, downed:false, downedUntil:0, reviveProgress:0,
    downedByKillerId:null,   // チーム戦: 自分をダウンさせた相手のid(killEntityがキル数・キルボーナスの帰属に使う)
    downedInvulnUntil:0,     // チーム戦: ダウン直後はこの時刻までとどめを刺せない(TEAM_DOWN_INVULN_SEC)
    needsDepenetrate:false,   // このフレームにめり込みの点検が要るか(depenetrateStuckEntities)
  };
}
function activeMove(m){
  return SIGNATURE_MOVES[m.element][m.moveTierSelected-1];
}
function pickBestAffordableTier(m){
  for(let t=m.moveTierUnlocked; t>=1; t--){
    // 消費ガッツの計算は effectiveGutsCost 1か所(スキンの専用技・状態変化・訓練ぶんが全部乗る)
    const cost = effectiveGutsCost(m, SIGNATURE_MOVES[m.element][t-1]);
    if(m.guts >= cost) return t;
  }
  return 1;
}

/* =====================================================================
   WORLD CONTENT: terrain + loot
===================================================================== */
function genTerrain(){
  terrainDecor = [];
  const count = currentMap.decorCount;
  let guard=0;
  const guardMax = count*12;
  while(terrainDecor.length<count && guard<guardMax){
    guard++;
    const x = rand(40,WORLD.w-40), y = rand(40,WORLD.h-40);
    if(isOnHazard(x,y,70)) continue;
    terrainDecor.push({ x, y, r: rand(5,16), shade: Math.random()<0.5 ? 'dark':'light' });
  }
}
// 火山ごとに一意なIDを振り、描画側でまとめて1つの塊として扱えるようにする
function genVolcanoAndLava(){
  volcanoObstacles = [];
  lavaZones = [];
  if(!currentMap.hasVolcano) return;
  const style = currentMap.mountainStyle||'volcano';
  // レイドは火口を1つだけ、ボスの真後ろに置く(見上げると必ず背後に火山が入る)
  const sites = game.raid ? [RAID_VOLCANO_SITE] : currentMap.volcanoSites;
  let complexId = 0;
  for(const site of sites){
    complexId++;
    const cx = WORLD.w*site.xr, cy = WORLD.h*site.yr;
    const radius = site.radius;
    volcanoObstacles.push({ x:cx, y:cy, radius, isMain:true, complexId, style });
    for(let i=0;i<site.peakBumps;i++){
      const a = (i/site.peakBumps)*Math.PI*2 + rand(-0.15,0.15);
      const d = radius*rand(0.55,0.85);
      volcanoObstacles.push({ x:cx+Math.cos(a)*d, y:cy+Math.sin(a)*d, radius: radius*rand(0.25,0.4), complexId, style });
    }
    for(let i=0;i<currentMap.lavaRingPerVolcano;i++){
      const a = (i/currentMap.lavaRingPerVolcano)*Math.PI*2 + rand(-0.2,0.2);
      const d = currentMap.lavaRingRadius*rand(0.85,1.15);
      lavaZones.push({ x:cx+Math.cos(a)*d, y:cy+Math.sin(a)*d, radius: rand(220,340) });
    }
  }
  for(let i=0;i<currentMap.lavaPoolCount;i++){
    const a = rand(0,Math.PI*2), d = rand(1200, WORLD.w*0.42);
    const site = currentMap.volcanoSites[Math.floor(rand(0,currentMap.volcanoSites.length))];
    const baseX = WORLD.w*site.xr, baseY = WORLD.h*site.yr;
    const x = clamp(baseX+Math.cos(a)*d, 400, WORLD.w-400);
    const y = clamp(baseY+Math.sin(a)*d, 400, WORLD.h-400);
    lavaZones.push({ x, y, radius: rand(160,260) });
  }
}
// マップごとの岩の見た目バリエーション(雪岩/木/貝殻/砂岩など)を重み付きで抽選する。
// リアルマップは3Dモデルで描くので、そのマップに合った専用の内訳(realObstacles)を使う
function rockFlavorTable(){
  if(currentMap.real3d && currentMap.realObstacles) return currentMap.realObstacles;
  return currentMap.rockFlavors || [{ type:'rock', w:1 }];
}
function pickRockFlavor(){
  const flavors = rockFlavorTable();
  const total = flavors.reduce((s,f)=>s+f.w,0);
  let r = Math.random()*total;
  for(const f of flavors){ if(r<f.w) return f.type; r-=f.w; }
  return flavors[flavors.length-1].type;
}
function seededPickRockFlavor(rng){
  const flavors = rockFlavorTable();
  const total = flavors.reduce((s,f)=>s+f.w,0);
  let r = rng()*total;
  for(const f of flavors){ if(r<f.w) return f.type; r-=f.w; }
  return flavors[flavors.length-1].type;
}
function genRocks(){
  rocks = [];
  const count = currentMap.rockCount;
  let guard=0;
  while(rocks.length<count && guard<count*50){
    guard++;
    const rr = Math.random();
    const radius = rr<0.5 ? rand(22,34) : (rr<0.85 ? rand(34,52) : rand(52,72));
    const x = rand(80,WORLD.w-80), y = rand(80,WORLD.h-80);
    if(isOnHazard(x,y,radius+220)) continue;
    rocks.push({ id:nextId++, x, y, radius, height:radius*1.3, seed:rand(0,10), flavor:pickRockFlavor() });
  }
  for(let pass=0; pass<3; pass++){
    for(let i=0;i<rocks.length;i++){
      for(let j=i+1;j<rocks.length;j++){
        const a=rocks[i], b=rocks[j];
        const minD = a.radius+b.radius+20;
        const d = Math.hypot(a.x-b.x,a.y-b.y);
        if(d>0 && d<minD){
          const push=(minD-d)/2, ang=Math.atan2(b.y-a.y,b.x-a.x);
          a.x-=Math.cos(ang)*push; a.y-=Math.sin(ang)*push;
          b.x+=Math.cos(ang)*push; b.y+=Math.sin(ang)*push;
        }
      }
    }
  }
}
/* 落ちているアイテムの中身を1個決める。乱数の出どころだけを差し替えられるようにして、
   ソロ(Math.random)とマルチ(共有シードのrng)で同じ式を使う。
   通常マップとレイドの違いは lootMix() の表だけで、ここは分岐しない。
   ※マルチでは分岐によってrngを消費する回数が変わるため、ホストとゲストで lootMix() が
     同じ表を返すこと(=撒く前に game.raid が両側で揃っていること)が前提。 */
function pickLootFrom(rnd){
  const m = lootMix();
  const r = rnd();
  if(r < m.heal){
    const r2 = rnd();
    const type = r2<0.5 ? 'oilS' : (r2<0.85 ? 'oilM' : 'oilL');
    return { kind:'heal', type };
  }
  if(r < m.ticket) return { kind:'ticket', type:'ticket' };
  if(r < m.guts) return { kind:'guts', type:'guts' };
  const type = TRAINING_TYPES[Math.floor(rnd()*TRAINING_TYPES.length)];
  return { kind:'training', type };
}
function pickLootKindAndType(){ return pickLootFrom(Math.random); }
function isNearRock(x, y, margin){
  for(const r of rocks){
    if(Math.hypot(x-r.x, y-r.y) < r.radius+margin) return true;
  }
  return false;
}
function isNearCrystal(x, y, margin){
  for(const c of crystalObstacles){
    if(Math.hypot(x-c.x, y-c.y) < c.radius+margin) return true;
  }
  return false;
}
function spawnLoot(n, center, radius){
  for(let i=0;i<n;i++){
    const pick = pickLootKindAndType();
    let x, y, guard=0;
    do{
      // r=radius*sqrt(u) にすることで円内に均等な密度で分布させる(単純なrand(0,radius)は中心に偏る)
      const a = rand(0,Math.PI*2), d = radius*Math.sqrt(rand(0,1));
      x = center.x+Math.cos(a)*d; y = center.y+Math.sin(a)*d;
      guard++;
    } while((isNearRock(x,y,45) || isNearCrystal(x,y,45) || isOnHazard(x,y,45)) && guard<20);
    lootItems.push({ id: nextId++, kind: pick.kind, type: pick.type, x, y, z: baseTerrainHeightAt(x,y), bob: rand(0,Math.PI*2) });
  }
}

// 静的な1点を円形障害物(岩/火山/水晶)の外側 margin ぶんへ寄せる(spawnLoot同様の「拾えない位置に置かない」対策)。
// depenetrateObstaclesと違い1フレームで一気に解消してよい(動いているキャラのワープ防止が要らないため)。
// 複数の障害物が重なる位置も想定し、深い方から順に数回押し出す。
function clearObstaclePoint(x, y, margin){
  for(let iter=0; iter<4; iter++){
    let ox=0, oy=0, depth=0;
    const consider=(cx,cy,r)=>{
      const rr = r + margin;
      const ddx=x-cx, ddy=y-cy; const d=Math.hypot(ddx,ddy)||0.0001;
      const pen = rr - d;
      if(pen>depth){ depth=pen; ox=ddx/d; oy=ddy/d; }
    };
    for(const rk of rocks) consider(rk.x, rk.y, rk.radius);
    for(const v of volcanoObstacles) consider(v.x, v.y, mountainGroundRadius(v));
    for(const c of crystalObstacles) consider(c.x, c.y, c.radius);
    if(depth<=0) break;
    x += ox*depth; y += oy*depth;
  }
  return { x: clamp(x, 0, WORLD.w), y: clamp(y, 0, WORLD.h) };
}
/* ===== デス円盤石(kind:'deathDisc') =====
   倒された者が試合中に確定したトレーニング強化(matchTrainLog)を石の円盤として落とす。
   **ソロもマルチのホストもこの1つを通る**(killEntityから呼ばれる。ゲストへの見た目は
   ここから既存のlootEvent(spawn)で配信する)。動的生成のみなのでシード付きの対関数は無い。 */
function spawnDeathDisc(victim){
  if(game.raid || game.trainingRange) return null;   // レイド・射撃訓練場では出さない
  const log = victim.matchTrainLog;
  if(!log || !log.length) return null;
  const keys = log.slice(-DEATH_DISC_MAX_ITEMS);     // 新しい方から最大 DEATH_DISC_MAX_ITEMS 件
  // 【スタック対策】倒れた場所が岩・火山・水晶に埋まっていると、誰も拾える距離まで
  // 近づけず円盤石が永久に取れなくなる(2026-08-19)。spawnLootの障害物除けと同じ考え方で
  // 落下地点を外側へ逃がす。マージンは拾える距離(e.radius+14)より確実に広く取る
  const drop = clearObstaclePoint(victim.x, victim.y, DEATH_DISC_DROP_CLEAR_MARGIN);
  const it = {
    id: nextId++, kind:'deathDisc', type:null, keys,
    owner: (typeof displayNameFor==='function') ? displayNameFor(victim) : victim.name,
    ownerTeamId: (victim.teamId!=null) ? victim.teamId : null,   // 敵味方の色分け用(見る側のチームと比較)
    x: drop.x, y: drop.y, z: baseTerrainHeightAt(drop.x, drop.y), bob: rand(0,Math.PI*2),
  };
  lootItems.push(it);
  if(netState.mode==='multi' && netState.isHost && window.__aramonPushLootEvent){
    window.__aramonPushLootEvent(netState.roomId, {
      evtType:'spawn', id:it.id, kind:it.kind, itemType:null, x:Math.round(it.x), y:Math.round(it.y), bob:it.bob,
      keys: it.keys, owner: it.owner || null,   // Firebaseはundefined不可。中身と持ち主名はゲストの表示用
      tid: (it.ownerTeamId!=null) ? it.ownerTeamId : null,   // 敵味方の色分け用
    });
  }
  return it;
}

// ===== マルチプレイ用: シード付き決定論的初期化 =====
function seededPickLootKindAndType(rng){ return pickLootFrom(rng); }
function seededSpawnLoot(rng, n, center, radius){
  for(let i=0;i<n;i++){
    const pick = seededPickLootKindAndType(rng);
    let x, y, guard=0;
    do{
      // r=radius*sqrt(u) にすることで円内に均等な密度で分布させる(単純なrand(0,radius)は中心に偏る)
      const a = seededRand(rng,0,Math.PI*2), d = radius*Math.sqrt(seededRand(rng,0,1));
      x = center.x+Math.cos(a)*d; y = center.y+Math.sin(a)*d;
      guard++;
    } while((isNearRock(x,y,45) || isNearCrystal(x,y,45) || isOnHazard(x,y,45)) && guard<20);
    lootItems.push({ id: nextId++, kind: pick.kind, type: pick.type, x, y, z: baseTerrainHeightAt(x,y), bob: seededRand(rng,0,Math.PI*2) });
  }
}
function seededGenVolcanoAndLava(rng){
  volcanoObstacles = [];
  lavaZones = [];
  if(!currentMap.hasVolcano) return;
  const style = currentMap.mountainStyle||'volcano';
  let complexId = 0;
  for(const site of currentMap.volcanoSites){
    complexId++;
    const cx = WORLD.w*site.xr, cy = WORLD.h*site.yr;
    const radius = site.radius;
    volcanoObstacles.push({ x:cx, y:cy, radius, isMain:true, complexId, style });
    for(let i=0;i<site.peakBumps;i++){
      const a = (i/site.peakBumps)*Math.PI*2 + seededRand(rng,-0.15,0.15);
      const d = radius*seededRand(rng,0.55,0.85);
      volcanoObstacles.push({ x:cx+Math.cos(a)*d, y:cy+Math.sin(a)*d, radius: radius*seededRand(rng,0.25,0.4), complexId, style });
    }
    for(let i=0;i<currentMap.lavaRingPerVolcano;i++){
      const a = (i/currentMap.lavaRingPerVolcano)*Math.PI*2 + seededRand(rng,-0.2,0.2);
      const d = currentMap.lavaRingRadius*seededRand(rng,0.85,1.15);
      lavaZones.push({ x:cx+Math.cos(a)*d, y:cy+Math.sin(a)*d, radius: seededRand(rng,220,340) });
    }
  }
  for(let i=0;i<currentMap.lavaPoolCount;i++){
    const a = seededRand(rng,0,Math.PI*2), d = seededRand(rng,1200, WORLD.w*0.42);
    const site = currentMap.volcanoSites[Math.floor(seededRand(rng,0,currentMap.volcanoSites.length))];
    const baseX = WORLD.w*site.xr, baseY = WORLD.h*site.yr;
    const x = clamp(baseX+Math.cos(a)*d, 400, WORLD.w-400);
    const y = clamp(baseY+Math.sin(a)*d, 400, WORLD.h-400);
    lavaZones.push({ x, y, radius: seededRand(rng,160,260) });
  }
}
function seededGenRocks(rng){
  rocks = [];
  const count = Math.round(currentMap.rockCount * (worldDensityScale||1));
  let guard=0;
  while(rocks.length<count && guard<count*50){
    guard++;
    const rr = rng();
    const radius = rr<0.5 ? seededRand(rng,22,34) : (rr<0.85 ? seededRand(rng,34,52) : seededRand(rng,52,72));
    const x = seededRand(rng,80,WORLD.w-80), y = seededRand(rng,80,WORLD.h-80);
    if(isOnHazard(x,y,radius+220)) continue;
    rocks.push({ id:nextId++, x, y, radius, height:radius*1.3, seed:seededRand(rng,0,10), flavor:seededPickRockFlavor(rng) });
  }
  for(let pass=0; pass<3; pass++){
    for(let i=0;i<rocks.length;i++){
      for(let j=i+1;j<rocks.length;j++){
        const a=rocks[i], b=rocks[j];
        const minD = a.radius+b.radius+20;
        const d = Math.hypot(a.x-b.x,a.y-b.y);
        if(d>0 && d<minD){
          const push=(minD-d)/2, ang=Math.atan2(b.y-a.y,b.x-a.x);
          a.x-=Math.cos(ang)*push; a.y-=Math.sin(ang)*push;
          b.x+=Math.cos(ang)*push; b.y+=Math.sin(ang)*push;
        }
      }
    }
  }
}
function seededGenTerrain(rng){
  terrainDecor = [];
  const count = Math.round(currentMap.decorCount * (worldDensityScale||1));
  for(let i=0;i<count;i++){
    const x = seededRand(rng,40,WORLD.w-40), y = seededRand(rng,40,WORLD.h-40);
    if(isOnHazard(x,y,70)) continue;
    terrainDecor.push({ x, y, r: seededRand(rng,5,16), shade: rng()<0.5 ? 'dark':'light' });
  }
}
// ===== 尖った水晶(雪山マップの障害物) =====
function genCrystals(){
  crystalObstacles = [];
  if(!currentMap.hasCrystals) return;
  const count = Math.round((currentMap.crystalCount||0) * (worldDensityScale||1));
  let guard=0;
  while(crystalObstacles.length<count && guard<count*50){
    guard++;
    const radius = rand(16,38);
    const x = rand(80,WORLD.w-80), y = rand(80,WORLD.h-80);
    if(isOnHazard(x,y,radius+180)) continue;
    if(isNearRock(x,y,radius+25)) continue;
    let tooClose=false;
    for(const c of crystalObstacles){ if(Math.hypot(x-c.x,y-c.y) < c.radius+radius+18){ tooClose=true; break; } }
    if(tooClose) continue;
    crystalObstacles.push({ id:nextId++, x, y, radius, height:radius*1.8, seed:rand(0,10) });
  }
}
function seededGenCrystals(rng){
  crystalObstacles = [];
  if(!currentMap.hasCrystals) return;
  const count = Math.round((currentMap.crystalCount||0) * (worldDensityScale||1));
  let guard=0;
  while(crystalObstacles.length<count && guard<count*50){
    guard++;
    const radius = seededRand(rng,16,38);
    const x = seededRand(rng,80,WORLD.w-80), y = seededRand(rng,80,WORLD.h-80);
    if(isOnHazard(x,y,radius+180)) continue;
    if(isNearRock(x,y,radius+25)) continue;
    let tooClose=false;
    for(const c of crystalObstacles){ if(Math.hypot(x-c.x,y-c.y) < c.radius+radius+18){ tooClose=true; break; } }
    if(tooClose) continue;
    crystalObstacles.push({ id:nextId++, x, y, radius, height:radius*1.8, seed:seededRand(rng,0,10) });
  }
}
// ===== 海/川(水域)の生成 =====
// 海は海岸線(seaEdgeXの純粋な数式)に沿って大きな円を並べて描画用に敷き詰める。
// 川は右側の適当な地点から、うねりながら海岸線まで流れる円の連なりとして生成する。
function genSeaZones(){
  seaZones = [];
  if(!currentMap.hasSea) return;
  const step = 260;
  const circleRadius = 520;
  for(let y=-200; y<=WORLD.h+200; y+=step){
    const edge = seaEdgeX(y);
    // 海岸線(edge)から世界の左端(x=0)より少し先まで円を敷き詰め、砂地が覗く隙間をなくす
    for(let x=edge-260; x>-circleRadius*1.4; x-=circleRadius*0.72){
      seaZones.push({ x, y, radius:circleRadius });
    }
  }
}
function genRiverZones(){
  riverZones = [];
  if(!currentMap.hasRiver) return;
  const n = Math.max(1, Math.round((currentMap.riverCount||0) * Math.sqrt(worldDensityScale||1)));
  const baseWidth = currentMap.riverWidth||220;
  // 複数の川が交差/重複しないよう、縦方向をn個の帯に分けて1本ずつ配置する
  const bandTop = WORLD.h*0.08, bandBottom = WORLD.h*0.92;
  const bandHeight = (bandBottom-bandTop)/n;
  for(let i=0;i<n;i++){
    const wobbleFreq = rand(0.0006,0.0014);
    const wobbleAmp = Math.min(420, bandHeight*0.32);
    const wobblePhase = rand(0,Math.PI*2);
    const margin = wobbleAmp + baseWidth*0.7;
    const bandLo = bandTop + bandHeight*i + margin;
    const bandHi = bandTop + bandHeight*(i+1) - margin;
    const startY = bandLo < bandHi ? rand(bandLo, bandHi) : bandTop + bandHeight*(i+0.5);
    let x = WORLD.w*0.94;
    let steps = 0;
    while(x > seaEdgeX(clamp(startY,60,WORLD.h-60))-40 && steps<400){
      const y = clamp(startY + Math.sin(x*wobbleFreq+wobblePhase)*wobbleAmp, 60, WORLD.h-60);
      const width = baseWidth*rand(0.8,1.15);
      riverZones.push({ x, y, radius: width/2 });
      x -= rand(140,220);
      steps++;
    }
  }
}
function seededGenSeaZones(){
  // 海岸線は純粋な数式のみで決まるため、シード無しの関数と共通でよい
  genSeaZones();
}
function seededGenRiverZones(rng){
  riverZones = [];
  if(!currentMap.hasRiver) return;
  const n = Math.max(1, Math.round((currentMap.riverCount||0) * Math.sqrt(worldDensityScale||1)));
  const baseWidth = currentMap.riverWidth||220;
  // 複数の川が交差/重複しないよう、縦方向をn個の帯に分けて1本ずつ配置する
  const bandTop = WORLD.h*0.08, bandBottom = WORLD.h*0.92;
  const bandHeight = (bandBottom-bandTop)/n;
  for(let i=0;i<n;i++){
    const wobbleFreq = seededRand(rng,0.0006,0.0014);
    const wobbleAmp = Math.min(420, bandHeight*0.32);
    const wobblePhase = seededRand(rng,0,Math.PI*2);
    const margin = wobbleAmp + baseWidth*0.7;
    const bandLo = bandTop + bandHeight*i + margin;
    const bandHi = bandTop + bandHeight*(i+1) - margin;
    const startY = bandLo < bandHi ? seededRand(rng,bandLo,bandHi) : bandTop + bandHeight*(i+0.5);
    let x = WORLD.w*0.94;
    let steps = 0;
    while(x > seaEdgeX(clamp(startY,60,WORLD.h-60))-40 && steps<400){
      const y = clamp(startY + Math.sin(x*wobbleFreq+wobblePhase)*wobbleAmp, 60, WORLD.h-60);
      const width = baseWidth*seededRand(rng,0.8,1.15);
      riverZones.push({ x, y, radius: width/2 });
      x -= seededRand(rng,140,220);
      steps++;
    }
  }
}
function genWater(){
  genSeaZones();
  genRiverZones();
}
function seededGenWater(rng){
  seededGenSeaZones();
  seededGenRiverZones(rng);
}
// ===== オアシス(砂漠マップの水たまり) =====
function genOasisZones(){
  oasisZones = [];
  if(!currentMap.hasOasis) return;
  const n = Math.max(1, Math.round((currentMap.oasisCount||0) * (worldDensityScale||1)));
  const radius = currentMap.oasisRadius||400;
  // マップ中心寄りに出現させる(端には出さない)
  const marginX = Math.max(radius+200, WORLD.w*0.24);
  const marginY = Math.max(radius+200, WORLD.h*0.24);
  let guard=0;
  while(oasisZones.length<n && guard<n*40){
    guard++;
    const x = rand(marginX, WORLD.w-marginX), y = rand(marginY, WORLD.h-marginY);
    let nearMountain=false;
    for(const v of volcanoObstacles){ if(v.isMain && Math.hypot(x-v.x,y-v.y) < v.radius+radius+400){ nearMountain=true; break; } }
    if(nearMountain) continue;
    let tooClose=false;
    for(const o of oasisZones){ if(Math.hypot(x-o.x,y-o.y) < (o.radius+radius)*1.3){ tooClose=true; break; } }
    if(tooClose) continue;
    oasisZones.push({ x, y, radius });
  }
}
function seededGenOasisZones(rng){
  oasisZones = [];
  if(!currentMap.hasOasis) return;
  const n = Math.max(1, Math.round((currentMap.oasisCount||0) * (worldDensityScale||1)));
  const radius = currentMap.oasisRadius||400;
  // マップ中心寄りに出現させる(端には出さない)
  const marginX = Math.max(radius+200, WORLD.w*0.24);
  const marginY = Math.max(radius+200, WORLD.h*0.24);
  let guard=0;
  while(oasisZones.length<n && guard<n*40){
    guard++;
    const x = seededRand(rng,marginX, WORLD.w-marginX), y = seededRand(rng,marginY, WORLD.h-marginY);
    let nearMountain=false;
    for(const v of volcanoObstacles){ if(v.isMain && Math.hypot(x-v.x,y-v.y) < v.radius+radius+400){ nearMountain=true; break; } }
    if(nearMountain) continue;
    let tooClose=false;
    for(const o of oasisZones){ if(Math.hypot(x-o.x,y-o.y) < (o.radius+radius)*1.3){ tooClose=true; break; } }
    if(tooClose) continue;
    oasisZones.push({ x, y, radius });
  }
}
// オアシスの周りはアイテムが湧きやすいので、通常の湧き処理の後に追加でこれを呼ぶ
function spawnOasisBonusLoot(){
  if(!currentMap.hasOasis) return;
  for(const oz of oasisZones){ spawnLoot(Math.round(7 * mutSpawnMultSafe()), oz, oz.radius*1.4); }
}
function seededSpawnOasisBonusLoot(rng){
  if(!currentMap.hasOasis) return;
  for(const oz of oasisZones){ seededSpawnLoot(rng, Math.round(7 * mutSpawnMultSafe()), oz, oz.radius*1.4); }
}
// ミューテーター「スポーンアイテム数1.5倍」の倍率(非公開中/未定義時は1)
function mutSpawnMultSafe(){ return (typeof mutatorSpawnMult==='function') ? mutatorSpawnMult() : 1; }

/* =====================================================================
   探検モードのフィールド生成(exploreGenWorld)
   data.js の EXPLORE_FIELD_LAYOUT(設計図)から、当たり判定のある物を一式作る。
   呼ぶ前に currentMap = MAPS.explore と applyWorldScale(1) を済ませておくこと。
   ・volcanoObstacles  尾根・峡谷の壁・大きな山・世界の縁の山並み(円錐の山)。
                       ランドマークの足元の当たり判定も noMesh:true の山として入る
                       (3Dの円錐は作らず、見た目は real3d_explore.js が描く)
   ・lavaZones / riverZones / oasisZones(湖)/ seaZones(空)
   ・rocks             岩・木・遺跡・小屋・コンテナ(flavor は地域の内訳から)
   ・crystalObstacles  凍った高地の水晶 / terrainDecor は空(地面はWebGLが描く)
   **Math.random を使わない**(設計図の種から作る)ので毎回同じフィールドになり、
   マルチでもホストとゲストが同じ世界を持てる。
   ===================================================================== */
function exploreRng(seed){
  let a = seed >>> 0;
  return ()=>{
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 設計図の点([x,y] か 峠の名前)を座標にする
function explorePoint(p){
  if(typeof p === 'string'){ const q = EXPLORE_FIELD_LAYOUT.passes[p]; return { x:q[0], y:q[1] }; }
  return { x:p[0], y:p[1] };
}
/* 村の置き物の大きさ。形(real3d_village.js の PROPS)は元の寸法のまま、ここの倍率で人の背(約33)に合わせる。当たりの半径にも同じ倍率が掛かる */
const EXPLORE_PROP_SCALE = { well:0.62, stall:0.52, cart:0.62, hay:0.66, barrels:0.60, crates:0.60, woodpile:0.62, smithy:0.50, laundry:0.62, bench:0.52, lantern:0.66, sign:0.66 };
// 置き物の向こう側を隠すときの輪郭(正面から見た右半分の [横, 高さ]。render.js が読む)。向こうが透けて見える物(屋台の上・灯り・洗濯物)は入れない
const EXPLORE_PROP_SIL = {
  well:[[42,0],[42,44]], stall:[[60,0],[60,60]], cart:[[50,24],[50,66]], hay:[[48,0],[48,48],[22,88]], barrels:[[36,0],[34,38]], crates:[[34,0],[34,30]],
  woodpile:[[56,0],[18,62]], smithy:[[60,0],[58,50]],
};
/* 村の置き物と人の場所(EXPLORE_FIELD_LAYOUT.villages を座標に直す)。当たり(下の world 生成)と見た目(real3d_village.js)が両方ここを読む */
function exploreVillagePlaces(){
  return (EXPLORE_FIELD_LAYOUT.villages || []).map(v=>{
    const c = Math.cos(v.ang), s = Math.sin(v.ang), at = (a, b)=> ({ x:v.x + a*c - b*s, y:v.y + a*s + b*c });
    return { x:v.x, y:v.y,
      props: v.props.map(([kind, a, b, rot, foot])=>{ const s = EXPLORE_PROP_SCALE[kind] || 1; return { kind, s, foot:foot*s, rot:v.ang + rot, ...at(a, b) }; }),
      folk: v.folk.map(f=> ({ role:f.role, ring:f.ring || 0, rot:v.ang + (f.rot || 0), to: f.to ? at(f.to[0], f.to[1]) : null, ...at(f.at[0], f.at[1]) })) };
  });
}
// 点から折れ線までの距離
function exploreDistToPolyline(x, y, pts){
  let best = Infinity;
  for(let i=0;i<pts.length-1;i++){
    const a = pts[i], b = pts[i+1];
    const vx = b.x-a.x, vy = b.y-a.y, L2 = vx*vx + vy*vy || 1;
    const t = Math.max(0, Math.min(1, ((x-a.x)*vx + (y-a.y)*vy)/L2));
    const d = Math.hypot(x - (a.x + vx*t), y - (a.y + vy*t));
    if(d < best) best = d;
  }
  return best;
}
// 折れ線を弧長 s の位置で読む(向きも返す)
function explorePolylineAt(pts, s){
  for(let i=0;i<pts.length-1;i++){
    const a = pts[i], b = pts[i+1];
    const len = Math.hypot(b.x-a.x, b.y-a.y);
    if(s <= len || i === pts.length-2){
      const t = Math.max(0, Math.min(1, s/(len||1)));
      return { x:a.x + (b.x-a.x)*t, y:a.y + (b.y-a.y)*t, dx:(b.x-a.x)/(len||1), dy:(b.y-a.y)/(len||1) };
    }
    s -= len;
  }
  return null;
}
/* 壁の抜け(開口部)か。openings=線の長さに対する位置(0〜1)、幅は WALL_OPEN_W。
   world.js(当たり)と real3d_explore.js(見た目)が同じ関数を使う(window経由)。 */
function exploreWallOpen(st, s, total){
  const w = EXPLORE_FIELD_LAYOUT.wallOpenW;
  for(const f of (st.openings || [])){ if(Math.abs(s - f*total) < w*0.5) return true; }
  return false;
}
function explorePolylineLen(pts){
  let L = 0;
  for(let i=0;i<pts.length-1;i++) L += Math.hypot(pts[i+1].x-pts[i].x, pts[i+1].y-pts[i].y);
  return L;
}
/* 障害物の向き。real3d_props.js は「seed*1.17」をヨー角にするので、欲しい向きから
   seed を逆算する。線に沿う向き(ワールドの角度 ang)= ヨー -ang(Threeのz=ワールドのy)。
   周回ぶん(2π/1.17)ずらすと形の4通りも変わる。                            */
function exploreSeedForYaw(ang, rng){
  const TAU = Math.PI*2;
  let th = (-ang) % TAU; if(th < 0) th += TAU;
  return (th + TAU*Math.floor(rng()*3)) / 1.17;
}
// 種類ごとの大きさ(当たり判定の半径)。人工物と木は幅を狭く取る
const EXPLORE_FLAVOR_R = {
  rock:[24,70], snowrock:[24,66], basalt:[26,52], sandrock:[24,60],
  tree:[30,48], pine:[30,50], palm:[34,54], deadtree:[24,40], log:[30,50],
  ruinpillar:[42,60], ruinwall:[46,64], hut:[56,72], container:[50,62],
};
function exploreGenWorld(){
  const L = EXPLORE_FIELD_LAYOUT;
  const rng = exploreRng(L.seed);
  const rr = (a, b)=> a + (b-a)*rng();
  volcanoObstacles = []; lavaZones = []; riverZones = []; seaZones = []; oasisZones = [];
  rocks = []; crystalObstacles = []; terrainDecor = [];
  const paths = L.paths.map(p=>({ w:p.w, pts:p.pts.map(explorePoint) }));
  // 何も置かない場所(キャンプ・ボスの巣・ランドマークの周り)
  const clears = [{ x:L.camp.x, y:L.camp.y, r:L.camp.clear }];
  for(const k of EXPLORE_REGION_KEYS){ const n = L.regions[k].nest; clears.push({ x:n.x, y:n.y, r:n.r }); }
  /* 【洞窟の天井を clears に足すのはやめた】乱数を引く前に候補を減らす形の除外を増やすと、
     そのぶん後続すべての乱数の並びがずれる(2026-09-24 追加周で氷の結晶・大岩・大木が
     他所へ動いた不具合の主因)。天井の上に物を置かせないのは道(onPath、7)だけで足りる
     (峠の道は洞窟の真上を通る)ので、ここへは足さない。 */
  const onPath = (x, y, m)=>{ for(const p of paths){ if(exploreDistToPolyline(x, y, p.pts) < p.w + m) return true; } return false; };
  const inClear = (x, y, m)=>{ for(const c of clears){ if(Math.hypot(x-c.x, y-c.y) < c.r + m) return true; } return false; };
  let complexId = 0;
  /* 探検フィールドの山は全部「見えない円の判定」(noMesh)。見た目は地形(exploreRelief)が
     持っているので、円錐は描かない。extra に見た目の担当(real3d_explore.js)への情報を載せる。 */
  const block = (x, y, g, tag, extra)=>{
    complexId++;
    const v = { x, y, radius:mountainRadiusForGround(g), isMain:false, complexId, style:'crag', noMesh:true, landmark:tag };
    if(extra) Object.assign(v, extra);
    volcanoObstacles.push(v);
    return v;
  };

  /* ---- 1) 起伏を実際に測って、登れない所へ円の判定を並べる ----
     尾根・峡谷の壁・山の高さは data.js の exploreRelief(見た目と同じ面)。その面が
     「稜線(壁)の高さの RELIEF_BLOCK 倍」を越える範囲を横断方向に測り、その帯の中心へ
     帯の半幅の円を置く。=見えている急斜面のすぐ手前で止まる(見えない壁にならない)。 */
  const RELIEF_BLOCK = 0.34;
  const extent = (x, y, nx, ny, hRef, from, maxD)=>{
    // (x,y)+n*d を from から外へ進み、高さが基準を下回る直前の距離を返す
    let d = from;
    while(d < maxD && exploreRelief(x + nx*d, y + ny*d) >= hRef*RELIEF_BLOCK) d += 20;
    return d;
  };
  const R = L.relief;
  for(const rd of R.ridges){
    const pts = rd.pts.map(explorePoint);
    const total = explorePolylineLen(pts);
    for(let s = 0; s < total; ){
      const q = explorePolylineAt(pts, s);
      const h0 = exploreRelief(q.x, q.y);
      let step = 160;
      if(h0 > 140){
        const nx = -q.dy, ny = q.dx;
        const e1 = extent(q.x, q.y, nx, ny, h0, 0, rd.w[1]*1.2);
        const e2 = extent(q.x, q.y, -nx, -ny, h0, 0, rd.w[1]*1.2);
        const g = (e1 + e2)/2, off = (e1 - e2)/2;
        const cx = q.x + nx*off, cy = q.y + ny*off;
        if(g > 60 && cx > -300 && cy > -300 && cx < WORLD.w+300 && cy < WORLD.h+300 && !inClear(cx, cy, g*0.5) && !onPath(cx, cy, g - 40)) block(cx, cy, g, 'ridge');
        step = Math.max(120, g*0.62);
      }
      s += step;
    }
  }
  /* 洞窟(tunnel の峠): 細い切り通しの両側の壁に円を並べる。尾根の円は道に掛かると置かないので、
     切り通しの脇が抜け道にならないよう、壁の内側の面に沿って小さな円で塞ぐ(見た目の壁と一致) */
  for(const rd of R.ridges){
    for(const gp of rd.gaps){
      if(typeof gp === 'string' || !gp.tunnel) continue;
      const c = explorePoint(gp.p), ax = Math.cos(gp.slot[0]), ay = Math.sin(gp.slot[0]);
      const nx = -ay, ny = ax, len = gp.slot[1]/2 + gp.blend;
      for(let a = -len; a <= len; a += 100){
        // 壁の面に沿った小さな円 + その外の大きな円(尾根の円が道のせいで置かれなかった所を塞ぐ)
        for(const side of [1, -1]) for(const [off, g] of [[gp.half + 70, 70], [gp.half + 290, 150]]){
          const x = c.x + ax*a + nx*off*side, y = c.y + ay*a + ny*off*side;
          if(exploreRelief(x, y) > 90 && !inClear(x, y, 0)) block(x, y, g, 'tunnel');
        }
      }
    }
  }
  {
    const cy = R.canyon, mid = cy.pts.map(explorePoint), total = explorePolylineLen(mid);
    for(let s = 0; s < total; s += 170){
      const q = explorePolylineAt(mid, s);
      for(const side of [1, -1]){
        const nx = -q.dy*side, ny = q.dx*side;
        // 壁の上(台地)の高さを測ってから、内側の崖の縁と外側の裾を探す
        let hW = 0, dW = 0;
        for(let d = cy.narrow; d < cy.wide + cy.band; d += 40){ const h = exploreRelief(q.x + nx*d, q.y + ny*d); if(h > hW){ hW = h; dW = d; } }
        if(hW < 140) continue;
        let e1 = dW; while(e1 > 0 && exploreRelief(q.x + nx*e1, q.y + ny*e1) >= hW*RELIEF_BLOCK) e1 -= 20;
        const e2 = extent(q.x, q.y, nx, ny, hW, dW, cy.wide + cy.band + 400);
        const g = (e2 - e1)/2, c = (e1 + e2)/2;
        if(g > 60) block(q.x + nx*c, q.y + ny*c, g, 'canyon');
      }
    }
  }
  for(const pk of R.peaks){
    // 中心に最小の半径の円、方向ごとの張り出しには輪の上に小さな円を足す
    const reach = [];
    for(let i=0;i<16;i++){
      const a = i/16*Math.PI*2, nx = Math.cos(a), ny = Math.sin(a);
      let d = pk.r*1.35;
      while(d > 0 && exploreRelief(pk.x + nx*d, pk.y + ny*d) < pk.h*RELIEF_BLOCK) d -= 25;
      reach.push(d);
    }
    const gMin = Math.min(...reach);
    if(gMin > 60) block(pk.x, pk.y, gMin, 'peak', { peakId:pk.id });
    reach.forEach((d, i)=>{
      if(d < gMin*1.12) return;
      const a = i/16*Math.PI*2;
      const g = (d - gMin*0.55)/2 + 40, c = d - g;
      block(pk.x + Math.cos(a)*c, pk.y + Math.sin(a)*c, g, 'peak');
    });
  }

  /* ---- 2) ランドマーク・キャンプの当たり(形は real3d_explore.js。ここは足元の円だけ) ---- */
  const foot = (x, y, g, tag, extra)=>{ block(x, y, g, tag, extra); clears.push({ x, y, r:g + 140 }); };
  for(const lm of L.landmarks){
    if(lm.kind === 'arch'){
      // 脚は板状(アーチの向きに長い)。1本の脚を向きに沿った2つの円で覆う
      const dx = lm.b[0]-lm.a[0], dy = lm.b[1]-lm.a[1], dl = Math.hypot(dx, dy) || 1;
      for(const e of [lm.a, lm.b]) for(const k of [-0.5, 0.5]){
        foot(e[0] + dx/dl*lm.foot*k, e[1] + dy/dl*lm.foot*k, lm.foot*0.56, 'arch');
      }
      clears.push({ x:(lm.a[0]+lm.b[0])/2, y:(lm.a[1]+lm.b[1])/2, r:dl*0.5 });
    }else if(lm.kind === 'tower' || lm.kind === 'icespire'){
      foot(lm.x, lm.y, lm.foot, lm.kind);
    }else if(lm.kind === 'gate'){
      const ax = lm.toward[0]-lm.x, ay = lm.toward[1]-lm.y, al = Math.hypot(ax, ay) || 1;
      const px = -ay/al, py = ax/al;
      foot(lm.x + px*lm.half, lm.y + py*lm.half, lm.foot, 'gate');
      foot(lm.x - px*lm.half, lm.y - py*lm.half, lm.foot, 'gate');
      clears.push({ x:lm.x, y:lm.y, r:lm.half*0.8 });
    }
  }
  for(const t of (L.camp.props || [])) block(L.camp.x + t.dx, L.camp.y + t.dy, t.foot, 'camp');
  block(L.camp.beacon.x, L.camp.beacon.y, L.camp.beacon.foot, 'beacon');
  for(const v of exploreVillagePlaces()) for(const p of v.props) if(p.foot) block(p.x, p.y, p.foot, 'camp');

  /* ---- 3) 溶岩・湖・川 ---- */
  for(const z of L.lava) lavaZones.push({ x:z.x, y:z.y, radius:z.r });
  // 火山の火口の底にも溶岩(近づけないが、上から覗くと光っている)
  for(const pk of R.peaks){
    if(!pk.crater) continue;
    lavaZones.push({ x:pk.x, y:pk.y, radius:pk.r*pk.crater.r*0.55, crater:true });
  }
  const smoothPts = (pts, stepLen)=>{
    // 折れ線の角を丸める(カトマル-ロム)。直線を並べた川は用水路に見える
    const out = [];
    for(let i=0;i<pts.length-1;i++){
      const p0 = pts[Math.max(0,i-1)], p1 = pts[i], p2 = pts[i+1], p3 = pts[Math.min(pts.length-1,i+2)];
      const seg = Math.max(2, Math.round(Math.hypot(p2.x-p1.x, p2.y-p1.y)/stepLen));
      for(let k=0;k<seg;k++){
        const t = k/seg, t2 = t*t, t3 = t2*t;
        const f = (a,b,c,d)=> 0.5*((2*b) + (-a+c)*t + (2*a-5*b+4*c-d)*t2 + (-a+3*b-3*c+d)*t3);
        out.push({ x:f(p0.x,p1.x,p2.x,p3.x), y:f(p0.y,p1.y,p2.y,p3.y) });
      }
    }
    out.push(pts[pts.length-1]);
    return out;
  };
  for(const z of L.lakes) oasisZones.push({ x:z.x, y:z.y, radius:z.r });
  for(const rv of L.rivers){
    smoothPts(rv.pts.map(explorePoint), 150).forEach((p, i)=>{
      const wob = Math.sin(i*0.7 + rv.r)*0.10 + rr(-0.06, 0.06);
      riverZones.push({ x:p.x, y:p.y, radius:rv.r*(1 + wob) });
    });
  }
  // 溶岩の川: 当たり(ダメージ)は円の列。見た目は real3d_explore.js が1本の帯で描くので noMesh
  for(const lr of (L.lavaRivers || [])){
    smoothPts(lr.pts.map(explorePoint), 110).forEach(p=> lavaZones.push({ x:p.x, y:p.y, radius:lr.r, noMesh:true, lavaRiver:true }));
  }

  /* ---- 6) 人工物の並び(村・参道・回廊・野営地・前哨) ---- */
  const grid = new Map(), CELL = 220;
  const gkey = (cx, cy)=> cx*100003 + cy;
  const addObst = (o)=>{
    rocks.push(o);
    const k = gkey(Math.floor(o.x/CELL), Math.floor(o.y/CELL));
    if(!grid.has(k)) grid.set(k, []);
    grid.get(k).push(o);
  };
  const spaceOk = (x, y, r, pad)=>{
    const cx = Math.floor(x/CELL), cy = Math.floor(y/CELL);
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){
      const list = grid.get(gkey(cx+dx, cy+dy));
      if(!list) continue;
      for(const o of list){ if(Math.hypot(x-o.x, y-o.y) < r + o.radius + pad) return false; }
    }
    return true;
  };
  const place = (flavor, x, y, radius, seed, strict)=>{
    if(x < 120 || y < 120 || x > WORLD.w-120 || y > WORLD.h-120) return false;
    if(isOnHazard(x, y, radius + (strict ? 90 : 20))) return false;
    if(oasisZones.some(z=> Math.hypot(x-z.x, y-z.y) < z.radius*1.15 + radius)) return false;   // 湖の中に置かない
    if(onPath(x, y, radius + 20)) return false;
    if(!spaceOk(x, y, radius, strict ? 26 : 4)) return false;
    addObst({ id:nextId++, x, y, radius, height:radius*1.3, seed, flavor });
    return true;
  };
  for(const st of L.structures){
    if(st.kind === 'row'){
      const ax = st.a[0], ay = st.a[1], bx = st.b[0], by = st.b[1];
      const len = Math.hypot(bx-ax, by-ay), ang = Math.atan2(by-ay, bx-ax);
      const spacing = st.spacing || st.r*2.04;
      const n = Math.max(1, Math.floor(len/spacing) + 1);
      for(let i=0;i<n;i++){
        const t = n === 1 ? 0.5 : i/(n-1);
        if(st.gaps && st.gaps.some(g=> Math.abs(t - g)*len < st.r*1.9)) continue;
        if(st.skip && rng() < st.skip) continue;
        const x = ax + (bx-ax)*t, y = ay + (by-ay)*t;
        const yaw = ang + rr(-0.06, 0.06) + (rng() < 0.5 ? 0 : Math.PI);
        place(st.f, x, y, st.r*rr(0.95, 1.03), exploreSeedForYaw(yaw, rng), false);
      }
    }else if(st.kind === 'ring'){
      for(let i=0;i<st.n;i++){
        if(st.skip && rng() < st.skip) continue;
        const a = (i/st.n)*Math.PI*2 + rr(-0.08, 0.08);
        const x = st.x + Math.cos(a)*st.R, y = st.y + Math.sin(a)*st.R;
        place(st.f, x, y, st.r*rr(0.95, 1.03), exploreSeedForYaw(a + Math.PI/2, rng), false);
      }
    }else if(st.kind === 'houseRow' || st.kind === 'houseRing'){
      /* 家。見た目は real3d_explore.js(石の腰壁+木の上屋+張り出した屋根)。
         当たりは家の長手方向に並べた2つの円(床面 w×d をほぼ覆う)。 */
      const spots = [];
      if(st.kind === 'houseRow'){
        const ax = st.a[0], ay = st.a[1], bx = st.b[0], by = st.b[1];
        const len = Math.hypot(bx-ax, by-ay), ang = Math.atan2(by-ay, bx-ax);
        const n = Math.max(1, Math.floor(len/st.spacing) + 1);
        for(let i=0;i<n;i++){ const t = n === 1 ? 0.5 : i/(n-1); spots.push({ x:ax + (bx-ax)*t, y:ay + (by-ay)*t, ang, face:st.face }); }
      }else{
        for(let i=0;i<st.n;i++){ const a = (i/st.n)*Math.PI*2 + 0.4; spots.push({ x:st.x + Math.cos(a)*st.R, y:st.y + Math.sin(a)*st.R, ang:a + Math.PI/2, face:-1 }); }
      }
      for(const sp of spots){
        if(st.skip && rng() < st.skip) continue;
        const w = rr(190, 250), d = rr(140, 170), h = rr(150, 190);
        if(onPath(sp.x, sp.y, d*0.5) || isOnHazard(sp.x, sp.y, w*0.5)) continue;
        const ux = Math.cos(sp.ang), uy = Math.sin(sp.ang), cr = d*0.52 + 8;
        const house = { x:sp.x, y:sp.y, ang:sp.ang, face:sp.face, w, d, h, snowy:!!st.snowy, seed:rr(0, 10) };
        block(sp.x + ux*(w*0.5 - cr), sp.y + uy*(w*0.5 - cr), cr, 'house', { house });
        block(sp.x - ux*(w*0.5 - cr), sp.y - uy*(w*0.5 - cr), cr, 'house');
      }
    }else if(st.kind === 'wall'){
      /* 一続きの石壁。見た目は real3d_explore.js が同じ折れ線から作る(openings も同じ式)。
         当たりは壁に沿って並べた小さな円。抜け(openings)の所は円を置かない。 */
      const pts = st.pts.map(explorePoint);
      if(st.closed) pts.push(pts[0]);
      const total = explorePolylineLen(pts);
      for(let s2 = 0; s2 <= total; s2 += 64){
        if(exploreWallOpen(st, s2, total)) continue;
        const q = explorePolylineAt(pts, Math.min(s2, total - 0.01));
        block(q.x, q.y, 46, 'wall');
      }
    }
  }

  /* ---- 6.5) 峡谷の床に転がる大きな崩れ岩(一本道に見えないよう、通り道を細かく分ける目印にもなる) ---- */
  for(const b of (R.canyon.boulders || [])){
    place('basalt', b[0], b[1], b[2]*rr(0.92, 1.08), rr(0, 10), true);
  }

  /* ---- 7) 地域ごとに岩・木を散らす。木は林(かたまり)にする ---- */
  const grove = (x, y)=>{
    // 大きなうねりの値ノイズ代わり(林と草地が入れ替わる)
    return 0.5 + 0.30*Math.sin(x*0.00118 + y*0.00071 + 0.8) + 0.20*Math.sin(x*0.00043 - y*0.00137 + 2.2);
  };
  for(const k of EXPLORE_REGION_KEYS){
    const sc = L.scatter[k], reg = L.regions[k];
    const total = sc.mix.reduce((s, m)=> s + m[1], 0);
    let placed = 0, guard = 0;
    while(placed < sc.n && guard < sc.n*80){
      guard++;
      const a = rng()*Math.PI*2, d = reg.radius*1.35*Math.sqrt(rng());
      const x = reg.x + Math.cos(a)*d, y = reg.y + Math.sin(a)*d;
      if(exploreRegionKeyAt(x, y) !== k) continue;
      let pick = rng()*total, ent = sc.mix[sc.mix.length-1];
      for(const m of sc.mix){ if(pick < m[1]){ ent = m; break; } pick -= m[1]; }
      const flavor = ent[0];
      const tree = (flavor === 'tree' || flavor === 'pine');
      if(tree && rng() > grove(x, y)) continue;
      if(!tree && flavor !== 'log' && rng() > 1.15 - grove(x, y)*0.6) continue;
      const R = ent[2] || EXPLORE_FLAVOR_R[flavor] || EXPLORE_FLAVOR_R.rock;
      const u = rng();
      const radius = R[0] + (R[1]-R[0])*(u*u);
      if(inClear(x, y, radius + 60)) continue;
      // 崖や段丘の縁に置かない(浮いて見える)
      const gr = real3dHeightGrad(x, y);
      if(Math.hypot(gr.gx, gr.gy) > 0.42) continue;
      /* place()に渡す乱数(見た目の個体差)は、道の上かどうかを見る前に引く。
         ここより後で捨てると、道の上の候補だけ乱数を1つ引かずに次へ進んでしまい、
         それ以降ずっと配置がずれていく(2026-09-24 追加周で氷の結晶・大岩・大木・枯れ木が
         ほかの場所へ動いた不具合)。道の判定自体は乱数を使わないので、判定の位置を
         動かしても「乱数を引く回数」は変わらない=道でなかった候補は前とまったく同じ結果になる。 */
      const seed = rr(0, 10);
      // 道の上には置かない(歩く場所に木箱・岩・木が乗って邪魔にならないように)
      if(onPath(x, y, radius + 40)) continue;
      if(place(flavor, x, y, radius, seed, true)) placed++;
    }
  }

  /* ---- 8) 凍った高地の水晶(群生) ---- */
  {
    const cr = L.crystals, reg = L.regions[cr.region];
    let guard = 0;
    const ok = (x, y, radius)=>{
      if(exploreRegionKeyAt(x, y) !== cr.region) return false;
      if(x < 150 || y < 150 || x > WORLD.w-150 || y > WORLD.h-150) return false;
      if(isOnHazard(x, y, radius + 90) || inClear(x, y, radius + 60) || onPath(x, y, radius + 20)) return false;
      if(isNearRock(x, y, radius + 25)) return false;
      if(oasisZones.some(z=> Math.hypot(x-z.x, y-z.y) < z.radius*1.15 + radius)) return false;
      for(const c of crystalObstacles){ if(Math.hypot(x-c.x, y-c.y) < c.radius + radius + 6) return false; }
      return true;
    };
    while(crystalObstacles.length < cr.n && guard < cr.n*40){
      guard++;
      const a = rng()*Math.PI*2, d = reg.radius*1.3*Math.sqrt(rng());
      const cx = reg.x + Math.cos(a)*d, cy = reg.y + Math.sin(a)*d;
      const n = Math.round(rr(cr.cluster[0], cr.cluster[1]));
      for(let i=0;i<n && crystalObstacles.length < cr.n;i++){
        const r2 = i === 0 ? rr(30, 42) : rr(14, 30);
        const aa = rng()*Math.PI*2, dd = i === 0 ? 0 : rr(40, 110);
        const x = cx + Math.cos(aa)*dd, y = cy + Math.sin(aa)*dd;
        if(ok(x, y, r2)) crystalObstacles.push({ id:nextId++, x, y, radius:r2, height:r2*1.8, seed:rr(0, 10) });
      }
    }
  }

  /* ---- 9) 密林の巨木(幹だけ当たり判定。樹冠は頭上なので判定なし) ---- */
  {
    const G = L.giants, reg = L.regions[G.region];
    const trees = [];
    let guard = 0;
    while(trees.length < G.n && guard < G.n*80){
      guard++;
      const a = rng()*Math.PI*2, d = reg.radius*1.25*Math.sqrt(rng());
      const x = reg.x + Math.cos(a)*d, y = reg.y + Math.sin(a)*d;
      if(exploreRegionKeyAt(x, y) !== G.region) continue;
      const f = rr(G.foot[0], G.foot[1]);
      if(x < 400 || y < 400 || x > WORLD.w-400 || y > WORLD.h-400) continue;
      const cc = G.canopyClr || 0;
      if(isOnHazard(x, y, f + 80) || inClear(x, y, f + cc) || onPath(x, y, f + Math.max(60, cc*0.7))) continue;
      if(isNearRock(x, y, f + 30)) continue;
      if(oasisZones.some(z=> Math.hypot(x-z.x, y-z.y) < z.radius*1.2 + f)) continue;
      if(trees.some(t=> Math.hypot(x-t.x, y-t.y) < G.minGap)) continue;
      const gr = real3dHeightGrad(x, y);
      if(Math.hypot(gr.gx, gr.gy) > 0.35) continue;
      trees.push({ x, y });
      block(x, y, f, 'giant', { giant:{ h:rr(G.h[0], G.h[1]), foot:f, seed:rr(0, 10) } });
    }
  }
}
// ===== マルチプレイ用: ホストが生成した障害物をゲストへ配信して同一化する =====
// (シード再生成に頼るとタイムアウト時の別シードや環境差で食い違い、見えない岩に
//  ハマる/岩の上にスポーンして動けない等が起きるため、ホストの結果を正とする)
function packWorldForSync(){
  const flat = arr => { const o=[]; for(const z of arr){ o.push(Math.round(z.x),Math.round(z.y),Math.round(z.radius)); } return o; };
  const vol = []; for(const v of volcanoObstacles){ vol.push(Math.round(v.x),Math.round(v.y),Math.round(v.radius), v.isMain?1:0, v.complexId||0); }
  return {
    rk: flat(rocks), cr: flat(crystalObstacles), vo: vol,
    lv: flat(lavaZones), se: flat(seaZones), ri: flat(riverZones), oa: flat(oasisZones),
    st: currentMap.mountainStyle || 'volcano',
  };
}
// 配信された障害物を反映する。座標は配信値をそのまま使い、岩/水晶の見た目(seed/flavor)だけ
// 派生rngでローカルに決める(当たり判定に影響しない装飾差のみ許容)
function applyWorldFromSync(d, cosmeticRng){
  const unflat = a => { const o=[]; for(let i=0;i+2<a.length;i+=3){ o.push({ x:a[i], y:a[i+1], radius:a[i+2] }); } return o; };
  rocks = [];
  for(let i=0;i+2<(d.rk||[]).length;i+=3){ const radius=d.rk[i+2]; rocks.push({ id:nextId++, x:d.rk[i], y:d.rk[i+1], radius, height:radius*1.3, seed:seededRand(cosmeticRng,0,10), flavor:seededPickRockFlavor(cosmeticRng) }); }
  crystalObstacles = [];
  for(let i=0;i+2<(d.cr||[]).length;i+=3){ const radius=d.cr[i+2]; crystalObstacles.push({ id:nextId++, x:d.cr[i], y:d.cr[i+1], radius, height:radius*1.8, seed:seededRand(cosmeticRng,0,10) }); }
  volcanoObstacles = [];
  const st = d.st || 'volcano';
  for(let i=0;i+4<(d.vo||[]).length;i+=5){ volcanoObstacles.push({ x:d.vo[i], y:d.vo[i+1], radius:d.vo[i+2], isMain:!!d.vo[i+3], complexId:d.vo[i+4], style:st }); }
  lavaZones = unflat(d.lv||[]); seaZones = unflat(d.se||[]); riverZones = unflat(d.ri||[]); oasisZones = unflat(d.oa||[]);
}
// マルチプレイ用: n体分のスポーン地点を角度方向にできるだけ均等に割り振って生成する(シード付き)
function seededPickSpawnPointsBatch(rng, n){
  const R = ZONE_PHASES[0].holdRadius*0.85;
  const angleStep = (Math.PI*2)/n;
  const angleOffset = seededRand(rng,0,angleStep);
  const points = [];
  for(let i=0;i<n;i++){
    const baseAngle = angleOffset + angleStep*i;
    let placed = null;
    for(let tries=0; tries<40 && !placed; tries++){
      const a = baseAngle + seededRand(rng,-angleStep*0.4, angleStep*0.4);
      const r = R*Math.sqrt(seededRand(rng,0,1));
      const x = ZONE_CENTER0.x+Math.cos(a)*r, y = ZONE_CENTER0.y+Math.sin(a)*r;
      if(isOnHazard(x,y,60)) continue;
      let onRock=false;
      for(const rk of rocks){ if(Math.hypot(x-rk.x,y-rk.y) < rk.radius+40){ onRock=true; break; } }
      if(onRock) continue;
      let tooClose=false;
      for(const p of points){ if(Math.hypot(x-p.x,y-p.y) < MIN_SPAWN_SEPARATION){ tooClose=true; break; } }
      if(tooClose) continue;
      placed = {x,y};
    }
    if(!placed){
      const r = R*0.6;
      placed = {x: ZONE_CENTER0.x+Math.cos(baseAngle)*r, y: ZONE_CENTER0.y+Math.sin(baseAngle)*r};
    }
    points.push(placed);
  }
  return points;
}

/* =====================================================================
   PARTICLES / FX
===================================================================== */
function addParticle(p){ particles.push(Object.assign({life:1,maxLife:1,vx:0,vy:0,size:4,z:0}, p)); }
function spawnHit(x,y,z,color){ for(let i=0;i<5;i++){ const a=rand(0,Math.PI*2), sp=rand(40,140); addParticle({type:'spark',x,y,z,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:0.35,maxLife:0.35,color,size:rand(2,4)}); } }
function spawnDeath(x,y,z,color){ for(let i=0;i<14;i++){ const a=rand(0,Math.PI*2), sp=rand(60,220); addParticle({type:'spark',x,y,z,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:0.6,maxLife:0.6,color,size:rand(3,6)}); } }
/* 【数字の共有スタッカー】数字が近くに重なると全部読めなくなる(批評指摘)。
   「直前の1点」を覚える方式では別の対象・別の種類(与ダメ/GT/回復)の数字と
   衝突したままだったので、**生きている数字パーティクル全部**と突き合わせて、
   重なる間は上へ積み・ときどき左右へ逃がす。種別・対象を問わず1か所で効く。
   数字は多くても同時に数枚なので全走査でも安い。 */
function dmgTextFreeSpot(x, y, z){
  let ox = 0, oz = 0, tries = 0;
  const clash = ()=> particles.some(pt=> pt.type==='text' && pt.life > 0.12
    && Math.hypot(pt.x-(x+ox), pt.y-y) < 55 && Math.abs((pt.z||0)-(z+oz)) < 26);
  while(tries < 6 && clash()){
    tries++;
    // 上と左右を交互に使う(上ばかりに積むと画面上端で見切れる)
    if(tries % 2 === 1) ox = (ox <= 0 ? Math.abs(ox)+34 : -ox);
    else oz += 26;
  }
  return { x: x+ox, z: z+oz };
}
function spawnDmgText(x,y,z,val,color,big){
  const spot = dmgTextFreeSpot(x, y, z||0);
  addParticle({type:'text',x:spot.x,y,z:spot.z,vx:rand(-10,10),vy:-50,
    life:big?0.85:0.7,maxLife:big?0.85:0.7,color:color||'#fff',text:String(val),big:!!big});
}
/* ゲストの予測ダメージ数字(見た目専用)。ホスト確定の実数字と見分けが付くよう
   小さく半透明で描かれる(render.jsのdrawParticleがpredを見る)。値は概算でよい */
function spawnPredDmgText(x,y,z,val){
  const spot = dmgTextFreeSpot(x, y, z||0);   // 予測数字も同じスタッカーを通す
  addParticle({type:'text',x:spot.x,y,z:spot.z,vx:rand(-8,8),vy:-42,life:0.5,maxLife:0.5,color:'#ffeec8',text:String(Math.round(val)),pred:true});
}

function displayNameFor(ent){
  if(!ent) return '';
  if(netState && netState.mode==='multi' && ent.netPlayerId && ent.netPlayerId===netState.hostId){
    return `${ent.name}（ホスト）`;
  }
  return ent.name;
}

/* =====================================================================
   KILL FEED / TOAST
===================================================================== */
/* info = { killerId, victimId, how } を渡すと「顔 名前 ⚔ 名前 顔」の1行になる(how: 'kill' / 'down')。
   渡さない行(ピン・キルリーダーなど)は今までどおり文だけ。
   **文は必ず data-text に残す** ―― ゲストの死因(ui.js の deathCauseInfo)がそこを読む。 */
function pushKillFeed(text, info){
  const feed = document.getElementById('killFeed');
  const div = document.createElement('div');
  div.className='kf-item'; div.dataset.text = text;
  const killer = info && info.killerId!=null ? getEntity(info.killerId) : null;
  const victim = info && info.victimId!=null ? getEntity(info.victimId) : null;
  const me = (typeof player!=='undefined' && player) ? player : null;
  // 自分が関わった行だけ色を変える(倒した=金 / 倒された=赤)
  if(victim){
    div.classList.add('kf-duel', info.how==='down' ? 'kf-down' : 'kf-kill');
    if(me) { if(killer===me) div.classList.add('kf-mine'); else if(victim===me) div.classList.add('kf-me'); }
    const side = (ent, cls)=>{
      const s = document.createElement('span'); s.className = 'kf-side '+cls;
      const url = entityFaceUrl(ent);
      if(url){ const im = document.createElement('img'); im.alt=''; im.src=url; im.onerror=()=>im.remove(); s.appendChild(im); }
      const b = document.createElement('b'); b.textContent = displayNameFor(ent); s.appendChild(b);
      return s;
    };
    if(killer && killer!==victim) div.appendChild(side(killer, 'kf-a'));
    const how = document.createElement('i'); how.className='kf-how';
    how.innerHTML = info.how==='down' ? 'ダウン' : rsIconHtml(killer ? 'sword' : 'zone');
    div.appendChild(how);
    div.appendChild(side(victim, 'kf-v'));
  } else {
    div.textContent = text;
    const name = me ? displayNameFor(me) : '';
    if(name && text.includes(name)) div.classList.add(text.startsWith(name) ? 'kf-mine' : 'kf-me');
  }
  feed.appendChild(div);
  /* 表示は3行まで。375px高の端末では4行目がFIREボタンに被る(批評指摘)。
     古い行から落とす(荒野行動と同じく、フィードは「直近の戦況」だけを流す) */
  while(feed.children.length>3) feed.removeChild(feed.firstChild);
  setTimeout(()=>{ div.style.transition='opacity .5s'; div.style.opacity='0'; setTimeout(()=>div.remove(),520); }, 4200);
}
/* 【トーストのキュー】以前は #toast 1要素に textContent を代入して1.6秒で消す上書き式だったため、
   キルボーナス・技切替・安置縮小と、部屋の解散/参加キャンセル/内部エラーのような
   「見逃すと理由が分からなくなる通知」が同じ1枠を奪い合っていた。
   ここでは #toast の中に行(.toast-line)を最大 TOAST_MAX_ROWS 件まで積み、行ごとに寿命を持たせる。
   ・DOMは #toast の子として作るだけ(index.html / style.css は他の担当なので触らない)
   ・同じ文言が既に出ているときは行を増やさず寿命だけ延ばす(「ガッツ不足！」のような高頻度の通知が枠を埋めない)
   ・長い文ほど読むのに時間がかかるので、既定の表示秒数を文字数で伸ばす
     (内部エラーの詳細付きトーストが1.6秒で消えて読めなかった。呼び出し側の変更が要らない形にしてある)
   呼び出しは pushToast(text) のままでよく、pushToast(text, {dur:秒}) で個別に延ばせる。 */
const TOAST_DUR_BASE = 1.6;        // 表示秒数の下限(従来と同じ)
const TOAST_DUR_PER_CHAR = 0.045;  // 1文字あたり伸ばす秒数
const TOAST_DUR_MAX = 5.0;         // 文字数で伸ばす場合の上限
let toastRows = [];
function removeToastRow(row){
  clearTimeout(row.timer);
  const i = toastRows.indexOf(row);
  if(i>=0) toastRows.splice(i,1);
  if(row.el.parentNode) row.el.parentNode.removeChild(row.el);
  const el = document.getElementById('toast');
  if(el && !toastRows.length) el.style.opacity='0';   // 全部消えたら枠ごと隠す(従来と同じ見え方)
}
/* 【1枠・上書き式に戻す】一時は最大3行積む形にしたが、**覆う面積が増えて戦闘の邪魔**に
   なった(発注者判断 2026-08-23)。試合中は下地も敷かない(#toast.in-match)。 */
function pushToast(text, opts){
  const el = document.getElementById('toast');
  if(!el) return;
  const msg = String(text);
  const o = opts || {};
  const dur = 1000 * (o.dur != null ? o.dur
    : Math.min(TOAST_DUR_MAX, TOAST_DUR_BASE + msg.length*TOAST_DUR_PER_CHAR));
  // 試合中かどうかの印。見え方(下地を敷くか)は style.css の #toast.in-match が持つ
  el.classList.toggle('in-match', !!(typeof game!=='undefined' && game && game.started && !game.over));
  for(const r of toastRows) clearTimeout(r.timer);
  toastRows.length = 0;
  el.innerHTML = '';
  const div = document.createElement('div');
  div.className = 'toast-line';
  div.textContent = msg;
  if(o.icon) div.insertAdjacentHTML('afterbegin', o.icon);   // 絵(自前のHTMLだけを渡す。名前などの文字は msg へ)
  el.appendChild(div);
  const row = { el: div, text: msg, timer: null };
  row.timer = setTimeout(()=> removeToastRow(row), dur);
  toastRows.push(row);
  el.style.opacity = '1';
}
// FIREを押したがガッツ不足で技が撃てなかった時、左下のガッツゲージを一瞬強調する
function flashGutsGauge(){
  const el = document.getElementById('gutsTrack');
  if(!el) return;
  el.classList.remove('guts-warn');
  void el.offsetWidth; // 再生中に連打された時もアニメーションを最初から再生し直すためのリフロー
  el.classList.add('guts-warn');
}
// 上のトースト/ゲージ強調は連打・長押しで毎フレーム呼ばれると鬱陶しいので、一定間隔だけ許可する
let lastGutsWarnAt = -Infinity;
function warnGutsShortage(){
  if(matchTime - lastGutsWarnAt < 0.8) return;
  lastGutsWarnAt = matchTime;
  pushToast('ガッツ不足！');
  flashGutsGauge();
  playSe('noGuts');
}

/* =====================================================================
   COMBAT
===================================================================== */
