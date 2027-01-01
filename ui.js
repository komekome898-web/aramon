const TRAIT_DESC = {
  burn:       '攻撃命中で相手をやけど状態に(10秒間 被ダメ1.5倍)',
  lifesteal:  '与えたダメージの20%分HP回復。技命中で20%の確率で相手を1秒間こおり状態に(行動不能)',
  gutsdrain:  '与えたダメージの30%分 相手のガッツを削る。ガッツ回復速度1.5倍・技の連射速度1.5倍・技の威力0.8倍',
  slow:       '技命中で相手を1秒間 移動速度半分に',
  golem:      '被ダメ0.8倍・与ダメ1.2倍',
  haste:      '技の連射速度1.5倍',
  grace:      '与えたダメージの45%分 相手のガッツを削る。天の慈悲(tier3)発動後10秒間 被ダメ0.5倍',
  poison:     '技命中で相手をどく状態に(10秒間 1秒毎に5ダメージ、どくではHPは1残る)',
  bighitbox:  '技の当たり判定が1.5倍大きい',
  soft:       '被ダメ0.8倍',
  gutsbreak:  '与えたダメージの40%分 相手のガッツを削る',
  godrange:   '全ての技の射程が長い・技の消費ガッツ-12.5%',
  nimble:     '移動速度1.2倍',
  dullahan:   '被ダメ0.8倍、相手に近いほど技ダメが上がる', /*@dullahan*/
  hum:        '技の弾速が速く、射程が短い', /*@hum*/
  ogre:       '与ダメ1.2倍、技が当たった相手を10秒間やけど状態にする', /*@ogre*/
  cent:       '技の射程が長く、弾速が速い', /*@centaur*/
  // 「技の威力が高い」の効きは SIGNATURE_MOVES.narga の数字そのもの(倍率ではない)。data.js のコメント参照
  narga:      '技の威力が高い。技命中で相手をどく状態に(10秒間1秒毎に5ダメージ、どくではHPは1残る)', /*@narga*/
  joker:      '技ダメ1.2倍、ダメージの20%ガッツダメージ', /*@joker*/
  floating:   '水や溶岩の上をそのまま渡れる(遅くならず、溶岩のダメージも受けない)', /*@jelly*/
  shellguard: '立ち止まっている間、被ダメ0.7倍', /*@gorota*/
  // <<AUTO:TRAIT_DESC>> ここから上へ tools/monster_add.py が新モンスターの行を追記する
};
function stateTriggerText(sc){
  return {
    hpBelow: `HPが${Math.round(sc.triggerValue*100)}%以下で発動`,
    gutsBelow: `ガッツが${Math.round(sc.triggerValue*100)}%以下で発動`,
    onHitChance: `技命中時${Math.round(sc.triggerValue*100)}%の確率で発動`,
    onHitTakenChance: `技を受けた時${Math.round(sc.triggerValue*100)}%の確率で発動`,
    onKill: `撃破時に発動`,
  }[sc.trigger] || '';
}
function stateDurationText(sc){
  return `効果時間${sc.duration}秒間・クールタイム${sc.cooldown}秒`;
}
game.selectedMastermonKey = null;

function buildMonsterGrid(){
  const grid = document.getElementById('monsterGrid');
  grid.innerHTML = `
    <div class="monster-card selector-card" id="mastermonSelectCard"></div>
    <div class="monster-card selector-card" id="monsterListSelectCard"></div>
  `;
  // 分岐カードを押したら、この選択オーバーレイを閉じてから目的の画面を開く
  // (閉じないと上に残り続けて選ぶ画面が操作できない)
  document.getElementById('mastermonSelectCard').addEventListener('click', ()=>{
    lobbyCloseOverlay('monsterPickOverlay');
    openMastermonScreen(false);
  });
  document.getElementById('monsterListSelectCard').addEventListener('click', ()=>{
    lobbyCloseOverlay('monsterPickOverlay');
    openMonsterListScreen();
  });
  buildMonsterListScreenGrid();
  renderSelectorCards();
}

// スキンを一切考慮しないデフォルト画像の <img>(モンスター選択画面のカードで使う。
// 装備スキンを反映すると「素のモンスターを選ぶ」画面なのに見た目と情報が食い違うため)
function defaultMonsterImgTag(element, altLabel){
  return `<img src="${imgSrcFor(`monsters/${element}`)}" data-ext-idx="0" alt="${altLabel||''}" onerror="handleMonsterImgError(this, 'monsters/${element}')">`;
}
// そのモンスターに装備中のスキンがあればスキンアイコン(dataURL)、無ければ通常画像で <img> を返す
function equippedIconImgTag(element, altLabel){
  if(typeof getEquippedSkin==='function'){
    const sk = getEquippedSkin(element);
    if(sk){ const url = skinnedIconDataUrl(sk); if(url) return `<img src="${url}" alt="${altLabel||''}">`; }
  }
  return `<img src="${imgSrcFor(`monsters/${element}`)}" data-ext-idx="0" alt="${altLabel||''}" onerror="handleMonsterImgError(this, 'monsters/${element}')">`;
}
function renderSelectorCards(){
  if(typeof updateRaidEntryButton==='function') updateRaidEntryButton(); // レイド開催中だけ入口を出す
  if(typeof updateExpeditionBadge==='function') updateExpeditionBadge(); // 遠征の受け取り待ち
  if(typeof renderLobbyMonster==='function') renderLobbyMonster();   // 中央の歩行モーションも更新
  if(typeof updateLobbyPickLabels==='function') updateLobbyPickLabels();
  const mmCard = document.getElementById('mastermonSelectCard');
  const mmData = game.selectedMastermonKey ? loadMastermons()[game.selectedMastermonKey] : null;
  if(mmData){
    const el = ELEMENTS[mmData.element];
    // 実戦力(mmEffectiveStats)と同じ式を使う。ここだけ基礎値アイテムの加算(rb)を忘れると
    // マスモン選択の表示より低いHP/速さが出てしまう(実際に食い違っていた)
    const eff = mmEffectiveStats(mmData);
    const effHp = eff.hp, effSpeed = eff.speed;
    mmCard.classList.add('selected');
    mmCard.style.setProperty('--accent', el.accent || el.color);
    mmCard.innerHTML = `
      <div class="m-swatch" style="background:radial-gradient(circle at 35% 30%, ${el.color}, ${el.dark})">
        ${equippedIconImgTag(mmData.element, el.label)}
      </div>
      <div class="m-name">${mmData.name}<span class="m-name-sub">(${el.label})</span></div>
      <div class="m-stat">Lv.${mmData.level}　HP ${effHp}<br>速さ ${effSpeed}</div>
      <div class="m-trait">マスモンから選ぶ</div>`;
  } else {
    mmCard.classList.remove('selected');
    mmCard.style.removeProperty('--accent');
    mmCard.innerHTML = `
      <div class="m-swatch mastermon-entry-swatch">★</div>
      <div class="m-name">マスモンから選ぶ</div>
      <div class="m-stat" id="mastermonEntryCount">登録数 0</div>
      <div class="m-trait">育てたマスモンで参戦できます</div>`;
    updateMastermonEntryCount();
  }

  const listCard = document.getElementById('monsterListSelectCard');
  if(game.selectedElement && !game.selectedMastermonKey){
    const el = ELEMENTS[game.selectedElement];
    listCard.classList.add('selected');
    listCard.style.setProperty('--accent', el.accent || el.color);
    listCard.innerHTML = `
      <div class="m-swatch" style="background:radial-gradient(circle at 35% 30%, ${el.color}, ${el.dark})">
        <img src="${imgSrcFor(`monsters/${game.selectedElement}`)}" data-ext-idx="0" alt="${el.label}" onerror="handleMonsterImgError(this, 'monsters/${game.selectedElement}')">
      </div>
      <div class="m-name">${el.label}</div>
      <div class="m-stat">HP ${el.hp}<br>速さ ${Math.round(el.speed*(el.speedMod||1))}</div>
      <div class="m-trait">モンスター一覧から選ぶ</div>`;
  } else {
    listCard.classList.remove('selected');
    listCard.style.removeProperty('--accent');
    listCard.innerHTML = `
      <div class="m-swatch monsterlist-entry-swatch">🐾</div>
      <div class="m-name">モンスター一覧から選ぶ</div>
      <div class="m-stat">${Object.keys(ELEMENTS).length}体から選択</div>
      <div class="m-trait">お気に入りのモンスターで参戦</div>`;
  }
}

/* =====================================================================
   モンスターを選ぶ画面の共通エンジン(モンスター選択 / マスモン選択で共用)
   左=顔の一覧 / 中央=選んでいる1体を大きく(3D) / 右=強さと技・参戦ボタン。
   ・一覧のタップ、中央の左右スワイプ、‹ › のどれでも選べる(両端は繋がっている)
   ・画面固有の中身(顔の札・右の情報・ボタンの動き)だけを cfg で渡す
   ===================================================================== */
const ROSTER_SWIPE_PX = 34;         // 中央をこれだけ払ったら隣の1体へ送る

/* 画面の中に3Dモデルを出す仕組み。描画の土台(WebGL)は1つでも重いので、ロビーの物(#lobbyMonster3d)
   ただ1つを使い回し、**いま見えているいちばん上の置き場(host)へ貸す。**
   ・stageLend(host, 属性, スキン, opts) で借り、消える画面なら stageReturn(host) で返す。
     返すと、下に見えている置き場(無ければロビー)へ自動で戻る
   ・出ている間だけ host に is-3d が付く。モデルが無い・読み込み中は付かないので、絵を出しておけばよい
   ・opts: gear=探検の装備を着せる(exploreGearLook) / act=出た直後の動き / spin=指でなぞって回せる / turn=ゆっくり回し続ける速さ(ラジアン毎秒) / yaw=初めの向き / tall=頭上に余白を取る置き場(キャンバスが枠の125%の高さ) */
const STAGE_YAW = -0.42;
// 中身の描き直しで置き場ごと文書から外れることがあるので、キャンバスは最初に見つけた物を持っておく
let stageCanvasEl = null;
const stageCanvas = ()=> stageCanvasEl || (stageCanvasEl = document.getElementById('lobbyMonster3d'));
let stageLoans = [], stageLoanWait = null, stageLoanOn = null;
const stageHostVisible = (h)=> h.isConnected && h.getClientRects().length > 0;
function stageLend(host, key, skinId, opts){
  if(!host || !key) return;
  skinId = skinId || null;
  if(stageLoanOn && stageLoanOn.shown && lobbyStage3D) stageLoanOn.yaw = lobbyStage3D.yaw;
  const old = stageLoans.filter(l=> (l.host === host || !l.host.isConnected) && l.key === key && l.skinId === skinId).pop();
  stageLoans = stageLoans.filter(l=> l.host !== host && l.host.isConnected);
  // 同じ1体の描き直しでは、指で回した向きをそのままにする
  stageLoans.push({ host, key, skinId, opts: opts || {}, tries:0, shown: !!(old && old.shown), yaw: old && old.opts.yaw === (opts || {}).yaw ? old.yaw : null });
  if(opts && opts.spin) stageSpinBind(host);
  stageApply();
}
function stageReturn(host){
  stageLoans = stageLoans.filter(l=> l.host !== host);
  stageApply();
  const home = document.getElementById('lobbyMonsterStage');
  if(!stageLoanOn && home && stageHostVisible(home)) renderLobbyMonster();
}
// 貸す先を決め直す。画面を切り替えたあとに何度呼んでもよい
function stageApply(){
  clearTimeout(stageLoanWait);
  const cv = stageCanvas(), m3 = window.__aramonMon3D;
  if(!cv) return;
  stageLoans = stageLoans.filter(l=> l.host.isConnected);
  const last = stageLoans[stageLoans.length - 1], top = stageLoans.filter(l=> stageHostVisible(l.host)).pop() || null;
  if(stageLoanOn && lobbyStage3D && stageLoanOn.shown) stageLoanOn.yaw = lobbyStage3D.yaw;
  if(stageLoanOn && stageLoanOn !== top) stageLoanOn.host.classList.remove('is-3d');
  stageLoanOn = top;
  // 借りた直後でまだ画面が開いていない(開く前に中身を作る画面)なら、少し待って出し直す
  const again = (l)=>{ if(l.tries++ < 40) stageLoanWait = setTimeout(stageApply, 150); };
  if(last && last !== top && !last.shown) again(last);
  const home = document.getElementById('lobbyMonsterStage');
  if(!top){
    if(cv.parentNode !== home){
      if(lobbyStage3D){ lobbyStage3D.stop(); lobbyStage3D.spin = 0; lobbyStage3D.fit = false; }
      cv.classList.add('hidden');
      home.insertBefore(cv, document.getElementById('lobbyMonsterEmpty'));
    }
    return;
  }
  let r = false;
  if(m3 && m3.has(top.key)){
    if(!lobbyStage3D) lobbyStage3D = m3.stage(cv);
    if(lobbyStage3D){
      if(cv.parentNode !== top.host) top.host.appendChild(cv);
      lobbyStage3D.variant = top.opts.variant || '';   // 'crystal'=探検の強化個体の姿
      r = lobbyStage3D.show(top.key, top.skinId);
    }
  }
  if(r === true){
    lobbyStage3D.yaw = top.yaw != null ? top.yaw : (top.opts.yaw != null ? top.opts.yaw : STAGE_YAW);
    lobbyStage3D.gear(top.opts.gear || null);
    lobbyStage3D.spin = top.opts.turn || 0; lobbyStage3D.fit = !top.opts.tall;
    if(!top.shown && top.opts.act) lobbyStage3D.play(top.opts.act);
    top.shown = true;
  }else{
    if(lobbyStage3D) lobbyStage3D.stop();
    if(r === 'loading') again(top);
  }
  cv.classList.toggle('hidden', r !== true);
  top.host.classList.toggle('is-3d', r === true);
}
const stageShowing = (host)=> !!(lobbyStage3D && host && host.classList.contains('is-3d'));
/* 指でなぞって向きを変える。なぞった直後のクリックは押したことにしない */
const STAGE_SPIN_PER_PX = 0.013;
function stageSpinBind(host){
  if(host._stageSpin) return;
  host._stageSpin = true; host.classList.add('stage-spin');
  let pid = null, x = 0, y = 0, moved = 0;
  host.addEventListener('pointerdown', (e)=>{ if(stageShowing(host) && !e.target.closest('button')){ pid = e.pointerId; x = e.clientX; y = e.clientY; moved = 0; } });
  window.addEventListener('pointermove', (e)=>{
    if(e.pointerId !== pid || !host.isConnected) return;
    const d = toLogicalDelta(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; moved += Math.abs(d.x) + Math.abs(d.y);
    lobbyStage3D.yaw += d.x*STAGE_SPIN_PER_PX; lobbyStage3D.spin = 0;
  });
  const end = (e)=>{ if(e.pointerId === pid) pid = null; };
  window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  host.addEventListener('click', (e)=>{ if(moved > 8){ e.stopPropagation(); moved = 0; } }, true);
}

// cfg: { root, keys:()=>[...], tileHtml:(key)=>html, tileClass:(key)=>class, accent:(key)=>'#rrggbb',
//        img:(key)=>html(3Dが無いときの絵), skinId:(key)=>id|null, nameHtml, infoHtml,
//        onDetail:(key)=>void, onUse:(key)=>void }
function createRosterSelect(cfg){
  const st = { pos:0, built:false, keys:[], tiles:[] };
  const root = document.getElementById(cfg.root);
  const q = (sel)=> root.querySelector(sel);
  const grid = q('.mp-grid'), stage = q('.mp-stage'), model = q('.mp-model');

  function centerIndex(){ const n = st.keys.length; return n ? ((st.pos % n) + n) % n : 0; }
  function centerKey(){ return st.keys[centerIndex()]; }
  function tileInner(key){ return cfg.tileHtml(key); }
  function dressTile(t, key){
    t.className = 'mp-tile' + (cfg.tileClass ? ' ' + cfg.tileClass(key) : '');
    t.style.setProperty('--mp-c', cfg.accent(key));
    t.innerHTML = tileInner(key);
  }
  function build(){
    st.keys = cfg.keys() || [];
    grid.innerHTML = '';
    st.tiles = st.keys.map((key, i)=>{
      const t = document.createElement('button');
      t.type = 'button'; t.dataset.key = key;
      dressTile(t, key);
      t.addEventListener('click', ()=>{ if(i !== centerIndex()) select(i); });
      grid.appendChild(t);
      return t;
    });
    q('.mp-count').textContent = `${st.keys.length}体`;
    root.classList.toggle('is-single', st.keys.length <= 1);
    st.built = true;
    if(st.pos >= st.keys.length) st.pos = 0;
  }
  function refreshCards(){ st.keys.forEach((key,i)=> dressTile(st.tiles[i], key)); render(); }
  function visible(){ return root.offsetParent !== null || root.getClientRects().length > 0; }
  function render(){
    if(!st.built || !st.keys.length) return;
    const ci = centerIndex(), key = st.keys[ci];
    st.tiles.forEach((t,i)=> t.classList.toggle('is-on', i === ci));
    root.style.setProperty('--mp-c', cfg.accent(key));
    root.style.setProperty('--mp-glow', caroHexToRgba(cfg.accent(key), 0.34));
    q('.mp-name').innerHTML = cfg.nameHtml(key);
    const info = q('.mp-info-body');
    info.innerHTML = cfg.infoHtml(key);
    info.scrollTop = 0;
    // 隠れている間は3Dを借りない(ロビーや詳細の裏で描き続けない)
    if(!visible()) return;
    q('.mp-img').innerHTML = cfg.img(key);
    stageLend(model, key, cfg.skinId(key), { tall:true });
    const t = st.tiles[ci];
    if(t.offsetTop < grid.scrollTop || t.offsetTop + t.offsetHeight > grid.scrollTop + grid.clientHeight)
      grid.scrollTop = Math.max(0, t.offsetTop - (grid.clientHeight - t.offsetHeight)/2);
  }
  // 選び替えたときの音はここ1か所(一覧・スワイプ・‹ ›・詳細の送りのどれも通る)
  function select(i){
    st.pos = i;
    if(typeof playSe==='function') playSe('cardSwipe');
    render();
    model.classList.remove('mp-in'); void model.offsetWidth; model.classList.add('mp-in');
  }
  function jump(dir){
    if(st.keys.length > 1) select(centerIndex() + dir);
    return centerKey();
  }
  // 指定した1体を選んだ状態で開く(音は鳴らさない)
  function reset(key){ st.pos = Math.max(0, st.keys.indexOf(key)); render(); }
  function stopAnim(){ stageReturn(model); }

  let sx = 0, sy = 0, pid = null;
  stage.addEventListener('pointerdown', (e)=>{ if(e.target.closest('button')) return; pid = e.pointerId; sx = e.clientX; sy = e.clientY; });
  stage.addEventListener('pointerup', (e)=>{
    if(e.pointerId !== pid) return;
    pid = null;
    // 強制横向き(端末が縦画面ロック)ではUI全体が回転しているので、移動量を画面の向きへ直す
    const d = (typeof toLogicalDelta==='function') ? toLogicalDelta(e.clientX - sx, e.clientY - sy) : { x:e.clientX - sx };
    if(Math.abs(d.x) > ROSTER_SWIPE_PX) jump(d.x < 0 ? 1 : -1);
  });
  stage.addEventListener('pointercancel', ()=>{ pid = null; });
  q('.mp-prev').addEventListener('click', ()=> jump(-1));
  q('.mp-next').addEventListener('click', ()=> jump(1));
  q('.mp-detail').addEventListener('click', ()=> cfg.onDetail(centerKey()));
  q('.mp-use').addEventListener('click', ()=> cfg.onUse(centerKey()));

  return { st, build, refreshCards, render, jump, stopAnim, reset, centerIndex, centerKey };
}
/* 右の情報の部品 */
// 全モンスターの中での位置を棒の長さで見せる(いちばん高い子が満タン)
function rosterBarHtml(label, value, max, cls){
  return `<div class="mp-bar"><span class="mp-bar-k">${label}</span><div class="mp-bar-t"><div class="mp-bar-f" style="width:${Math.min(100, Math.round(value/max*100))}%"></div></div><b class="mp-bar-v ${cls||''}">${value}</b></div>`;
}
function rosterMovesHtml(key, entity){
  const rows = (SIGNATURE_MOVES[key] || []).filter(m=> m.tier>=1 && m.tier<=3).map(base=>{
    const mv = (typeof skinTier3Move==='function') ? skinTier3Move(base, entity) : base;
    const name = (typeof getMoveName==='function') ? getMoveName(mv, entity) : mv.name;
    const aura = (typeof getMoveAura==='function') ? getMoveAura(mv, entity) : mv.aura;
    const icon = (aura && typeof AURA_EMOJI!=='undefined' && AURA_EMOJI[aura]) || mv.icon || '✨';
    return `<div class="mp-move"><span class="mp-move-i">${icon}</span><span class="mp-move-n">${name}</span><span class="mp-move-t">技${mv.tier}</span></div>`;
  }).join('');
  return `<div class="mp-moves">${rows}</div>`;
}
function caroHexToRgba(hex, a){
  const m = /^#?([0-9a-f]{6})$/i.exec(hex||'');
  if(!m) return `rgba(244,196,48,${a})`;
  const v = parseInt(m[1],16);
  return `rgba(${(v>>16)&255},${(v>>8)&255},${v&255},${a})`;
}

/* =====================================================================
   モンスター選択(モンスター一覧)
   この画面は「素のモンスター」を選ぶ画面なので、装備スキンを一切見ない。
   ===================================================================== */
const ML_KEYS = Object.keys(ELEMENTS);
let mlDetailKey = null;

function mlSpeedOf(key){ const el = ELEMENTS[key]; return Math.round(el.speed * (el.speedMod||1)); }
// オーラも装備スキンを見ないデフォルト値を使う
function mlAuraOf(key){ return MONSTER_AURA[key] || null; }
function mlAccentOf(key){
  const aura = mlAuraOf(key);
  return (aura && typeof auraColorHex==='function') ? auraColorHex(aura) : (ELEMENTS[key].accent || ELEMENTS[key].color);
}
// STATUSの下に置く短縮版の説明。1行に3つ×2行で収めるため、MASTERMON_STATSのdescより
// さらに短い言い回しを使う(長い文だと折り返して2行に収まらない)
const STAT_SHORT_DESC = {
  life:'HP', power:'与ダメ/被ダメ', wisdom:'与ダメ/ガッツ回復',
  accuracy:'連射速度', evasion:'移動速度', vitality:'被ダメ',
};
// 3行2列(左=ライフ/ちから/かしこさ, 右=命中/回避/丈夫さ)。CSSのgrid-auto-flow:columnで
// MASTERMON_STATSの並び順そのままがこの配置になる
function caroStatDescHtml(){
  return `<div class="ml-stat-desc">${MASTERMON_STATS.map(s=>
    `<span class="ml-stat-desc-item"><b style="color:${s.color}">${s.label}</b>=${STAT_SHORT_DESC[s.key]}</span>`
  ).join('')}</div>`;
}
// STATUSセクション。モンスター一覧とマスモン選択で同じ見た目にするため共用する
// opts.inlineDesc … 効果を各行に出し、下の説明2行を省く(トレーニング画面)
// opts.footHtml   … 説明の代わりにセクション下部へ置く中身(トレ実行ボタン)
function caroStatusSecHtml(mm, apt, preview, note, opts){
  const o = opts || {};
  return `<div class="ml-sec ml-sec-status${o.inlineDesc?' has-eff':''}">
    <div class="ml-sec-title">STATUS<span class="ml-sec-note">${note}</span></div>
    ${buildMastermonStatsColHtml(mm, apt || {}, preview, o)}
    ${o.inlineDesc ? '' : caroStatDescHtml()}
    ${o.footHtml || ''}
  </div>`;
}
// 名前の横に置くオーラのマーク(●をオーラ色で。絵文字だと色が固定なので自前で描く)
function caroAuraMarkHtml(aura){
  if(!aura) return '';
  const hex = (typeof auraColorHex==='function') ? auraColorHex(aura) : '#fff';
  const jp = (typeof AURA_JP!=='undefined') ? AURA_JP[aura] : '';
  return `<span class="ml-aura-mark" style="--am:${hex}" title="${jp}オーラ"></span>`;
}
/* 育てる画面とモンスター詳細で共通の舞台(中央に立つ1体と名札)。3Dが出るまでは絵を見せる。
   o: { key, skinId, img, name, level, stars, aura, figs:[{k,v,colorClass}], exp:{pct,label}, badge } */
function renderDetailStage(slot, o){
  const id = `${o.key}|${o.skinId||''}`;
  if(slot.dataset.shown !== id || !slot.querySelector('.tr-model')){
    slot.dataset.shown = id;
    slot.innerHTML = `<div class="tr-model">${o.img}</div><div class="tr-plate"></div>`;
  }
  slot.style.setProperty('--tr-c', o.accent);
  slot.querySelector('.tr-plate').innerHTML = `
    <div class="tr-plate-top">${o.level ? `<span class="tr-lv">Lv.${o.level}</span>` : ''}<b class="tr-name">${roomListEscape(o.name)}</b>${caroAuraMarkHtml(o.aura)}</div>
    ${o.stars || ''}
    <div class="tr-figs">${o.figs.map(f=>`<span>${f.k}<b class="${f.colorClass||''}">${f.v}</b></span>`).join('')}</div>
    ${o.exp ? `<div class="tr-exp"><i style="width:${o.exp.pct}%"></i></div><div class="tr-exp-n">${o.exp.label}</div>` : ''}
    ${o.badge || ''}`;
  stageLend(slot.querySelector('.tr-model'), o.key, o.skinId || null, { spin:true });
}
// 隣の1体へ移ったときに、中央を入れ替わったと分かるように動かす
function detailStageSlide(slot, dir){
  const m = slot.querySelector('.tr-model');
  if(m) m.classList.add(dir > 0 ? 'ml-slide-in-right' : 'ml-slide-in-left');
}

const mlMaxOf = (f)=> Math.max(...ML_KEYS.map(f));
const mlCarousel = createRosterSelect({
  root:'mlCarouselView',
  keys: ()=>ML_KEYS,
  tileHtml: (key)=>`${defaultMonsterImgTag(key, '')}<span class="mp-tile-n">${ELEMENTS[key].label}</span>`
    + ((game.selectedElement===key && !game.selectedMastermonKey) ? '<span class="mp-tile-b">選択中</span>' : ''),
  accent: mlAccentOf,
  img: (key)=> defaultMonsterImgTag(key, ELEMENTS[key].label),
  skinId: ()=> null,                        // 素の姿を選ぶ画面なので装備スキンは見ない
  nameHtml: (key)=>{
    const aura = mlAuraOf(key);
    return `${ELEMENTS[key].label}${aura && typeof AURA_JP!=='undefined' ? `<span class="mp-sub">${AURA_JP[aura]}オーラ</span>` : ''}`;
  },
  infoHtml: (key)=>{
    const el = ELEMENTS[key];
    return rosterBarHtml('HP', el.hp, mlMaxOf(k=>ELEMENTS[k].hp)) + rosterBarHtml('速さ', mlSpeedOf(key), mlMaxOf(mlSpeedOf))
      + `<div class="mp-h">特性</div><div class="mp-text">${TRAIT_DESC[el.trait] || ''}</div>`
      + `<div class="mp-h">技</div>` + rosterMovesHtml(key, { element:key, isPlayer:false, skinId:null });
  },
  onDetail: (key)=> openMonsterDetail(key),
  onUse: (key)=>{ mlDetailKey = key; mlConfirmEntry(); },
});
// 旧関数名(トップ画面の初期化から呼ばれる)を残しておく
function buildMonsterListScreenGrid(){ mlCarousel.build(); }

/* ---------------- 詳細ビュー ---------------- */
function mlDetailInfoHtml(key){
  const el = ELEMENTS[key];
  const aura = mlAuraOf(key);
  const auraName = (aura && typeof AURA_JP!=='undefined') ? `${AURA_JP[aura]}オーラ` : '';
  // 属性が持つ常時モディファイア(被ダメ0.8倍など)を読める形で並べる
  const mods = [];
  if(el.dmgTakenMod) mods.push(`被ダメ ${el.dmgTakenMod}倍`);
  if(el.dmgDealtMod) mods.push(`与ダメ ${el.dmgDealtMod}倍`);
  if(el.cooldownMod) mods.push(`連射 ${Math.round((1/el.cooldownMod)*10)/10}倍`);
  if(el.gutsRegenMod) mods.push(`ガッツ回復 ${el.gutsRegenMod}倍`);
  if(el.hitboxMult) mods.push(`当たり判定 ${el.hitboxMult}倍`);
  if(el.speedMod) mods.push(`移動 ${el.speedMod}倍`);
  const sc = STATE_CHANGES[key];
  const bonus = moveBonusEffectText(key);
  // ステータスは「マスモンに登録したときの初期値+適正(A〜E)」。表示はマスモン画面と共通の
  // buildMastermonStatsColHtml を流用する(バー・適正バッジの見た目をそろえるため)
  // ヘッダー(名前・チップ)はスクロールさせないので .ml-info-scroll の外に出す
  return `
    <div class="ml-info-head">
      <span class="tr-head-t">くわしい強さ</span>
      ${auraName ? `<span class="ml-info-chip aura">${auraName}</span>` : ''}
      ${mods.map(m=>`<span class="ml-info-chip">${m}</span>`).join('')}
    </div>
    <div class="mm-content-wrap">
    <div class="ml-info-scroll">
    <div class="ml-info-cols">
      ${caroStatusSecHtml({ stats: mastermonInitialStats(key) }, APTITUDE[key], null, '初期値 / 適正')}
      <div class="ml-info-col2">
        <div class="ml-sec">
          <div class="ml-sec-title">特性</div>
          <div class="ml-trait-text">${TRAIT_DESC[el.trait] || ''}</div>
          ${bonus ? `<div class="ml-trait-bonus">${bonus}</div>` : ''}
        </div>
        ${sc ? `
        <div class="ml-sec">
          <div class="ml-sec-title">状態変化</div>
          <div class="ml-state-name">${sc.name}</div>
          <div class="ml-state-line">${stateTriggerText(sc)}</div>
          <div class="ml-state-line">${stateDurationText(sc)}</div>
          <div class="ml-state-effect">${describeStateEffectsText(sc.effects)}</div>
        </div>` : ''}
      </div>
    </div>
    <div class="ml-sec">
      <div class="ml-sec-title">技</div>
      ${buildMastermonMovesHtml(key, { ignoreSkin:true })}
    </div>
    </div>
    <div class="mm-scrollbar hidden"><div class="mm-scrollbar-thumb"></div></div>
    </div>`;
}

// 詳細ビューの中身(カード+情報)を描く
function renderMonsterDetail(key){
  mlDetailKey = key;
  const right = document.getElementById('mlDetailRight'), el = ELEMENTS[key];
  renderDetailStage(document.getElementById('mlDetailCardSlot'), {
    key, skinId:null, img:defaultMonsterImgTag(key, el.label), name:el.label, aura:mlAuraOf(key), accent:mlAccentOf(key),
    figs:[{ k:'HP', v:el.hp }, { k:'速さ', v:mlSpeedOf(key) }],
  });
  right.innerHTML = mlDetailInfoHtml(key);
  const scrollEl = right.querySelector('.ml-info-scroll');
  if(scrollEl) scrollEl.scrollTop = 0;
  attachVisibleScrollbar(scrollEl, right.querySelector('.mm-scrollbar'));
}
// 詳細を開いたまま隣のモンスターへ移動する(送りの音は createRosterSelect 側が鳴らす)
function mlDetailStep(dir){
  const key = mlCarousel.jump(dir);
  if(!key) return;
  renderMonsterDetail(key);
  detailStageSlide(document.getElementById('mlDetailCardSlot'), dir);
}
function openMonsterDetail(key){
  document.getElementById('mlCarouselView').classList.add('hidden');
  document.getElementById('mlDetailView').classList.remove('hidden');
  renderMonsterDetail(key);          // 見えてから描く(隠れている間は3Dを出さない)
}
function closeMonsterDetail(){
  document.getElementById('mlDetailView').classList.add('hidden');
  document.getElementById('mlCarouselView').classList.remove('hidden');
  mlCarousel.render();
}
// 「この子で参戦」= 選択を確定してトップ画面へ戻る
function mlConfirmEntry(){
  const key = mlDetailKey;
  if(!key) return;
  game.selectedElement = key;
  game.selectedMastermonKey = null;
  updatePlayButtonsEnabled();
  closeMonsterListScreen();
  renderSelectorCards();
  mlCarousel.refreshCards();
  if(game.trainingRange) rangeApplyMonsterChange(); // 訓練場では即その場で乗り換える
  saveLobbyPrefs();
  if(typeof pushToast==='function') pushToast(`${ELEMENTS[key].label} で参戦します`);
}

function openMonsterListScreen(){
  if(!mlCarousel.st.built) mlCarousel.build();
  else mlCarousel.refreshCards();
  // 選択中のモンスター(あれば)を中央にして開く
  const cur = (game.selectedElement && !game.selectedMastermonKey) ? game.selectedElement : ML_KEYS[0];
  document.getElementById('mlDetailView').classList.add('hidden');
  document.getElementById('mlCarouselView').classList.remove('hidden');
  document.getElementById('monsterListScreen').classList.remove('hidden');
  document.getElementById('startScreen').classList.add('hidden');
  mlCarousel.reset(cur);          // 見えてから描く(隠れている間は中央の3Dを出さない)
}
function closeMonsterListScreen(){
  mlCarousel.stopAnim();
  document.getElementById('monsterListScreen').classList.add('hidden');
  if(game.trainingRange) return; // 射撃訓練場から開いた場合はロビーを出さずに訓練場へ戻る
  document.getElementById('startScreen').classList.remove('hidden');
  renderLobbyMonster();
}
document.getElementById('mlBackBtn').addEventListener('click', closeMonsterDetail);
document.querySelector('#mlDetailLeft .mp-prev').addEventListener('click', ()=> mlDetailStep(-1));
document.querySelector('#mlDetailLeft .mp-next').addEventListener('click', ()=> mlDetailStep(1));
document.getElementById('mlEntryBtn').addEventListener('click', mlConfirmEntry);
document.getElementById('closeMonsterListBtn').addEventListener('click', closeMonsterListScreen);
window.addEventListener('keydown', (e)=>{
  if(document.getElementById('monsterListScreen').classList.contains('hidden')) return;
  if(!document.getElementById('mlDetailView').classList.contains('hidden')){
    if(e.key==='ArrowLeft') mlDetailStep(-1);
    else if(e.key==='ArrowRight') mlDetailStep(1);
    return;
  }
  if(e.key==='ArrowLeft') mlCarousel.jump(-1);
  else if(e.key==='ArrowRight') mlCarousel.jump(1);
  else if(e.key==='Enter') openMonsterDetail(mlCarousel.centerKey());
});
function updateMastermonEntryCount(){
  const countEl = document.getElementById('mastermonEntryCount');
  if(!countEl) return;
  const n = Object.keys(loadMastermons()).length;
  countEl.textContent = `登録数 ${n}`;
}
function describeStateEffectsText(effects){
  const parts = [];
  if(effects.dmgMult) parts.push(`技ダメ${effects.dmgMult}倍`);
  if(effects.gutsRegenMult) parts.push(`ガッツ回復${effects.gutsRegenMult}倍`);
  if(effects.cooldownMult){
    const atkSpeed = Math.round((1/effects.cooldownMult)*10)/10;
    parts.push(`連射${atkSpeed}倍`);
  }
  if(effects.gutsCostMult) parts.push(`消費ガッツ${effects.gutsCostMult}倍`);
  if(effects.speedMult) parts.push(`移動${effects.speedMult}倍`);
  if(effects.dmgTakenMult!=null) parts.push(`被ダメ${effects.dmgTakenMult}倍`);
  if(effects.lifestealPct) parts.push(`与ダメの${Math.round(effects.lifestealPct*100)}%自己回復`);
  return parts.join('・');
}
/* ===== 遊び方ガイド =====
   左=章、右=中身。**章を足すときは GUIDE_CHAPTERS へ1行**(左の並びも自動で増える)。
   数字は必ず定数から組み立てる(二重に持たない)。写真は guide/(撮り直しは guide/README.md)。 */
const gdShot = (name, pos)=> `<img src="guide/${name}.jpg" alt="" loading="lazy"${pos ? ` style="object-position:${pos}"` : ''}>`;
const gdSteps = (list)=> `<div class="gd-steps">${list.map((s,i)=>`
    <div class="gd-step"><div class="gd-photo">${gdShot(s[0], s[3])}<b>${i+1}</b></div><div class="gd-t">${s[1]}</div><div class="gd-d">${s[2]}</div></div>`).join('')}</div>`;
const gdCards = (list, cls)=> `<div class="gd-cards ${cls||''}">${list.map(c=>`
    <div class="gd-card"><div class="gd-card-i">${c.img}</div><div><div class="gd-t">${c.t}</div><div class="gd-d">${c.d}</div></div></div>`).join('')}</div>`;
const gdNote = (html)=> `<div class="gd-note">${html}</div>`;
// バトル画面の写真へ置く番号。x,y は写真の中の割合(%)。写真を撮り直したら見直す
const GUIDE_BATTLE_MARKS = [
  { x:3, y:6, t:'自分のHP・ガッツ', d:'緑がHP、橙が技を撃つためのガッツ' },
  { x:38, y:14, t:'撃破と与ダメージ', d:'この試合の成績' },
  { x:70, y:9, t:'生存数と安全圏', d:'残りの数と、円が縮むまでの時間' },
  { x:85.5, y:8, t:'ミニマップ', d:'点線が次の安全圏。外にいるとダメージを受ける' },
  { x:84.5, y:39, t:'視点を回す', d:'90度ずつ回る。画面をなぞっても回せる' },
  { x:5, y:65, t:'移動', d:'スティックをなぞる。上へ2回はじくとオートラン' },
  { x:38, y:88, t:'技', d:'押すと使う技が切り替わる' },
  { x:78, y:75, t:'DASHとFIRE', d:'DASHでよけ、FIREで攻撃。長押しで連射' },
];
const GUIDE_CHAPTERS = [
  { id:'battle', icon:'🎮', label:'操作', title:'バトルの操作', html:()=>
    `<div class="gd-battle"><div class="gd-photo">${gdShot('battle')}${GUIDE_BATTLE_MARKS.map((m,i)=>`<b style="left:${m.x}%;top:${m.y}%">${i+1}</b>`).join('')}</div></div>
     <div class="gd-legend">${GUIDE_BATTLE_MARKS.map((m,i)=>`<div><b>${i+1}</b><span><em>${m.t}</em>${m.d}</span></div>`).join('')}</div>`
    + gdNote('敵を押すと、視点がその相手に合います。キーボードでは WASD=移動、F=攻撃、Space=DASH です。') },
  { id:'start', icon:'🔰', label:'はじめ方', title:'はじめての1試合', html:()=> gdSteps([
      ['lobby', 'モンスターを選ぶ', 'ロビー中央のモンスターを押すと、連れていく子を選べます', '30% 50%'],
      ['mode', 'モードとマップを決める', '右の札を押します。はじめは「シングル」がおすすめ'],
      ['battle', '生き残る', '円の中で戦い、最後の1体になれば勝ち'],
      ['result', '報酬をもらう', 'ゴールドはショップ、ダイヤはガチャで使えます'],
    ]) + `<button id="helpReplayTutorialBtn" class="tr-sub-btn gd-wide">🔰 はじめての説明をもう一度見る</button>` },
  { id:'aura', icon:'🔴', label:'オーラ', title:'オーラの相性', html:()=> `
    <div class="gd-aura">
      <svg viewBox="0 0 300 190" role="img" aria-label="赤は緑に、緑は黄に、黄は青に、青は赤に強い。白と黒はたがいに強い">
        <defs><marker id="gdArr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#fff"/></marker></defs>
        ${[['red',95,32,'green'],['green',160,95,'yellow'],['yellow',95,158,'blue'],['blue',30,95,'red']].map(([k,x,y,to],i,a)=>{ const n = a[(i+1)%4], dx = n[1]-x, dy = n[2]-y, l = Math.hypot(dx,dy);
          return `<line x1="${x+dx/l*28}" y1="${y+dy/l*28}" x2="${n[1]-dx/l*31}" y2="${n[2]-dy/l*31}" stroke="#fff" stroke-width="3" marker-end="url(#gdArr)"/><circle cx="${x}" cy="${y}" r="24" fill="${auraColorHex(k)}"/><text x="${x}" y="${y+6}">${AURA_JP[k]}</text>`; }).join('')}
        <line x1="256" y1="68" x2="256" y2="122" stroke="#fff" stroke-width="3" marker-start="url(#gdArr)" marker-end="url(#gdArr)"/>
        <circle cx="256" cy="38" r="24" fill="#eef2f8"/><text x="256" y="44">白</text><circle cx="256" cy="152" r="24" fill="#2a2d38" stroke="#8b93a6" stroke-width="2"/><text x="256" y="158" class="is-w">黒</text>
      </svg>
      <div class="gd-aura-r">
        <div><b class="is-up">1.5倍</b><span>有利な技を当てた(矢印の先の相手)</span></div>
        <div><b class="is-down">0.75倍</b><span>不利な技を当てた</span></div>
        <div><b>1.2倍</b><span>自分と同じ色の技を撃った</span></div>
      </div>
    </div>` + gdNote('ダメージの数字は、相性で増えると<em class="is-up">赤</em>、減ると<em class="is-down">青</em>で大きく出ます。<br>オーラは<em>スキン</em>でも変わります。色スキンはその色、SSRスキンは決まった色になり、tier3の技も同じオーラになります。SSRスキンはさらに技の名前と威力も変わります。') },
  { id:'items', icon:'🎒', label:'アイテム', title:'落ちているアイテム', html:()=> gdCards([
      ...HEAL_TYPES.map(k=>({ img:`<img src="images/explore/ico_heal_${k.slice(-1).toLowerCase()}.webp" alt="">`, t:HEAL_ITEMS[k].name, d:`最大HPの${healItemPctText(HEAL_ITEMS[k])}回復` })),
      { img:'<img src="images/training/ticket.webp" alt="">', t:TICKET_ITEM.name, d:'上の段階の技が使えるようになる。全部使えるようになったあとは、どれかがずっと強くなる' },
      { img:'<img src="images/explore/ico_guts.webp" alt="">', t:GUTS_ITEM.name, d:`ガッツ+${GUTS_ITEM.restore}、上限+${GUTS_ITEM.maxBoost}` },
      ...TRAINING_TYPES.map(k=>({ img:`<img src="images/training/${TRAINING_ITEMS[k].menu}.webp" alt="">`, t:TRAINING_ITEMS[k].name, d:`${TRAINING_ITEMS[k].desc}(まれに落ちている)` })),
    ]) + gdNote('近づくだけで拾えます。HPが満タンのときに回復を拾うと、代わりにHPの上限が増えます。') },
  { id:'states', icon:'🔥', label:'状態変化', title:'モンスターごとの状態変化', html:()=> gdNote('条件がそろうと自動で発動し、しばらくのあいだ強くなります。')
    + gdCards(Object.keys(ELEMENTS).filter(k=> STATE_CHANGES[k]).map(k=>{ const sc = STATE_CHANGES[k];
      return { img:monShotImgTag(k, null), t:`${ELEMENTS[k].label}<i>${sc.name}</i>`, d:`${stateTriggerText(sc)}<br>${stateDurationText(sc)}<br><em>${describeStateEffectsText(sc.effects)}</em>` }; }), 'is-mon') },
  { id:'modes', icon:'⚔️', label:'モード', title:'遊べるモード', html:()=> gdCards([
      ['single', 'シングル 30人バトロワ', '30体で最後の1体を目指す。1人ですぐに遊べる'],
      ['single', 'マルチPvP', '2〜4人のプレイヤーで対戦。空いた枠はBotとマスモンが入る'],
      ['team', '20チームバトロワ', '3人1組×20チーム。倒れても、仲間が近くにいれば蘇生できる'],
      ['team', 'バトルアリーナ', '3対3の短い決戦'],
      ['raid', 'レイドバトル', '期間限定の大きなボスに、みんなのダメージを積み上げて挑む'],
      ['explore', '探検', `広いフィールドで素材を集め、装備を作って大型ボスに挑む。最大${EXPLORE_COOP_SIZE}人`],
    ].map(([k,t,d])=>({ img:`<img src="images/mode_${k}.jpg" alt="">`, t, d })), 'is-mode') },
  { id:'grow', icon:'💪', label:'マスモン', title:'マスモンを育てる', html:()=> gdSteps([
      ['result', '登録する', '試合を1回終えると、使ったモンスターを相棒にできます。順位は関係ありません'],
      ['training', 'トレーニング', 'レベルが上がるともらえるチケットで、好きな強さを伸ばします'],
      ['dress', '着せ替え', '手に入れたスキンで見た目とオーラが変わります'],
      ['grow', '覚醒・転生', `Lv.${REBIRTH_LEVEL_REQ}で転生、SSRスキンで覚醒。何が足りないかは画面に出ます`],
    ]) },
  { id:'save', icon:'🏠', label:'保存と起動', title:'記録を守る・すぐに遊ぶ', html:()=> `
    <div class="gd-two"><div>
      <div class="gd-h">アカウントを作る</div>
      <ol class="gd-ol"><li>ロビー左上の<em>マイページ</em>を開き、<em>ログイン / アカウント作成</em>を押す</li><li>名前と4〜8けたのパスコードを入れる。はじめての名前なら新しく作られます</li><li>機種を変えても、同じ名前とパスコードで続きから遊べます</li></ol>
    </div><div>
      <div class="gd-h">ホーム画面に置く(iPhone)</div>
      <ol class="gd-ol"><li>Safariでこのページを開き、<em>共有</em>ボタン(□に↑の印)を押す</li><li>下のほうにある<em>ホーム画面に追加</em>を押す</li><li>右上の<em>追加</em>を押す。次からは全画面で開きます</li></ol>
      <div class="gd-photo gd-add">${gdShot('addhome')}</div>
    </div></div>` + gdNote('ホーム画面から開いたときは、はじめに一度だけログインしてください。') },
  { id:'words', icon:'📖', label:'用語集', title:'用語集', html:()=> GLOSSARY_CATEGORIES.map(c=> `<div class="gd-h">${c.label}</div>`
      + glossaryEntries(c.id).map(g=> `<div class="gd-word"><b>${g.icon||''} ${g.term}</b><span>${glossaryText(g)}</span></div>`).join('')).join('') },
];
let guideChapter = 'battle';
function showGuideChapter(id){
  const c = GUIDE_CHAPTERS.find(x=> x.id===id) || GUIDE_CHAPTERS[0];
  guideChapter = c.id;
  const nav = document.getElementById('guideNav'), body = document.getElementById('guideBody');
  if(!nav.childElementCount){
    nav.innerHTML = '<div class="gd-title">遊び方</div>' + GUIDE_CHAPTERS.map(x=> `<button type="button" class="mm-tab-btn" data-ch="${x.id}"><i>${x.icon}</i><span>${x.label}</span></button>`).join('');
    nav.addEventListener('click', (e)=>{ const b = e.target.closest('[data-ch]'); if(b) showGuideChapter(b.dataset.ch); });
    body.addEventListener('click', (e)=>{ if(e.target.closest('#helpReplayTutorialBtn')){ closeHowToPlayScreen(); if(typeof tutorialReplayCards==='function') tutorialReplayCards(); } });
  }
  nav.querySelectorAll('[data-ch]').forEach(b=> b.classList.toggle('active', b.dataset.ch===c.id));
  body.innerHTML = `<div class="tr-head"><span class="tr-head-t">${c.title}</span></div>
    <div class="mm-content-wrap"><div class="gd-scroll">${c.html()}</div><div class="mm-scrollbar hidden"><div class="mm-scrollbar-thumb"></div></div></div>`;
  attachVisibleScrollbar(body.querySelector('.gd-scroll'), body.querySelector('.mm-scrollbar'));
  fillMonShots();
}
/* =====================================================================
   トップ画面(ロビー)
   ・左端メニュー / 中央の選択中モンスター / 右の出撃ボタン の3カラム
   ・各種設定・マイページ・マップ・モードはオーバーレイに逃がして1画面に収める
   ===================================================================== */

// ---- 設定 / マイページ / 各選択オーバーレイの開閉 ----
function lobbyOpenOverlay(id){ document.getElementById(id).classList.remove('hidden'); }
function lobbyCloseOverlay(id){ document.getElementById(id).classList.add('hidden'); }

/* ON/OFFの行(.look-toggle-row)は**どこを押しても切り替わる**ようにする。
   スイッチ本体は46x26pxで押しやすさの下限(44px)を割っているが、大きくすると
   視点設定の箱(すでに高さの99%を使っている)に入らない。行の横幅いっぱいを
   当たり判定にすれば、字を読んでそのまま押せる。**行を増やしても自動で効く。** */
document.addEventListener('click', (e)=>{
  if(!(e.target instanceof Element)) return;
  const row = e.target.closest('.look-toggle-row');
  if(!row || e.target.closest('.toggle-switch')) return;   // スイッチ自体は各自のハンドラが処理する
  const sw = row.querySelector('.toggle-switch');
  if(sw) sw.click();
});


{
  const pairs = [
    ['headerSettingsBtn','settingsOverlay','closeSettingsBtn'],
    ['headerMyPageBtn','myPageOverlay','closeMyPageBtn'],
    ['lobbyMonsterStage','monsterPickOverlay','closeMonsterPickBtn'],
    ['openMapPickBtn','mapPickOverlay','closeMapPickBtn'],
    [null,'mapPickOverlay','mapPickOkBtn'],
    ['openModePickBtn','modePickOverlay','closeModePickBtn'],
    [null,'modePickOverlay','modePickOkBtn'],
  ];
  pairs.forEach(([openId, ovId, closeId])=>{
    if(openId) document.getElementById(openId).addEventListener('click', ()=> lobbyOpenOverlay(ovId));
    document.getElementById(closeId).addEventListener('click', ()=> lobbyCloseOverlay(ovId));
  });
  document.getElementById('headerSettingsBtn').addEventListener('click', ()=> setSettingsTab(settingsTab));
  document.getElementById('headerMyPageBtn').addEventListener('click', renderMyPage);
  document.querySelectorAll('.set-nav button').forEach(b=> b.addEventListener('click', ()=> setSettingsTab(b.dataset.set)));
  document.getElementById('headerHelpBtn').addEventListener('click', ()=> openHowToPlayScreen());
  document.getElementById('setTutorialBtn').addEventListener('click', ()=>{ lobbyCloseOverlay('settingsOverlay'); document.getElementById('openHelpFromLobbyBtn').click(); });
  /* ロビーの「🔰 はじめて」→ **チュートリアルの説明をもう一度**(C-4)。
     ❓=調べる場所 / 🔰=もう一度教わる、と役割を分ける。
     tutorial.js は ui.js より後に読み込まれるので存在を見てから呼ぶ(未読込ならヘルプへ落とす)。 */
  document.getElementById('openHelpFromLobbyBtn').addEventListener('click', ()=>{
    if(typeof tutorialReplayCards==='function') tutorialReplayCards();
    else openHowToPlayScreen();
  });
  // 🐾 マスモン(ロビーから育成へ直行。0体のときの案内は openMastermonScreen が出す)
  document.getElementById('openMastermonBtn').addEventListener('click', ()=> openMastermonScreen(false));
  // 設定・マイページの中のボタンは、押したらそのオーバーレイを閉じてから目的の画面を開く
  ['howToPlayBtn','openHudCustomizeBtn','adminEntryBtn'].forEach(id=>{
    const el = document.getElementById(id);
    if(el) el.addEventListener('click', ()=> lobbyCloseOverlay('settingsOverlay'));
  });
  // ランキングは左カラムへ移したので、閉じる対象はマイ記録だけ
  ['titleMyStatsBtn'].forEach(id=>{
    const el = document.getElementById(id);
    if(el) el.addEventListener('click', ()=> lobbyCloseOverlay('myPageOverlay'));
  });
}

/* プレイモードのサブ選択(モードごとの中身)。ロビーで選んだものの唯一の正。
   書くのは setLobbySubMode() だけ。netState へは syncNetStateToLobbyMode() が写す。
   モードごとに選べる値は LOBBY_SUB_MODES が正(レイドはサブ無し)。
   【宣言はここ】updateLobbyPickLabels が起動時のトップレベル初期化から呼ばれるため、
   netState(ui.js中盤)の近くに置くとTDZで落ちる。 */
const LOBBY_SUB_MODES = { single:['br30','pvp4'], team:['br20','arena'], raid:[], explore:[] };
let lobbySubMode = 'br30';
/* マルチPvP(2〜4人)の人数。書くのは人数タブと復元だけ。
   netState.capacity へは syncNetStateToLobbyMode() が写す(部屋に入っている間は部屋の実値が正)。 */
let lobbyCapacity = 3;

// ---- 右カラムの「マップ」「プレイモード」の表示値を更新 ----
/* マップの絵。images/map_<通常マップのキー>.jpg(ランダム・探検も同じ名前の付け方)。
   マップを足したら tools/real3d_shot.mjs で撮った絵を同じ名前で置く。無ければ絵なしの面になる。 */
function mapThumbUrl(key){ return `url("images/map_${key || 'random'}.jpg")`; }
function modeThumbUrl(mode){ return `url("images/mode_${mode}.jpg")`; }
// 画面いっぱいに出す大きいほうの絵(選んでいる1枚だけ読む)
function pickArtLarge(thumbUrl){ return thumbUrl.replace('.jpg', '_l.jpg'); }
// リザルトの背景: 戦ったマップの景色(リアル版も同じ絵)。レイドは専用の絵
function applyResultScenery(){
  const scr = document.getElementById('resultScreen');
  if(!scr) return;
  const key = String(game.activeMapKey||'').replace(new RegExp(REAL_MAP_SUFFIX+'$'), '');
  scr.style.setProperty('--rs-map', game.raid ? `url('${raidKeyImg()}')` : mapThumbUrl(isSelectableMap(key) ? key : 'random'));
}
function updateLobbyPickLabels(){
  const mapBtn = document.getElementById('openMapPickBtn');
  if(mapBtn) mapBtn.style.setProperty('--pick-img', mapThumbUrl(lobbyMode==='explore' ? 'explore' : game.selectedMap));
  const modeBtn = document.getElementById('openModePickBtn');
  if(modeBtn) modeBtn.style.setProperty('--pick-img', modeThumbUrl(lobbyMode));
  const mapEl = document.getElementById('lobbyMapValue');
  // 探検はマップ選択に関係なく専用のフィールドへ出る(表示もそれに合わせる)
  if(mapEl && lobbyMode==='explore') mapEl.textContent = `${(MAPS.explore && MAPS.explore.previewIcon) || '🧭'} 探検フィールド`;
  else if(mapEl){
    const realTag = game.realMapMode ? '⛰️リアル ' : '';
    if(game.selectedMap==='random') mapEl.textContent = realTag+'🎲 ランダム';
    else {
      const m = MAPS[game.selectedMap] || MAPS.wild;
      mapEl.textContent = `${realTag}${m.previewIcon||'🗺️'} ${m.label}`;
    }
  }
  const modeEl = document.getElementById('lobbyModeValue');
  if(modeEl){
    // 表示は「ロビーで選んだもの(lobbyMode/lobbySubMode)」が正。試合中の netState を見ない
    modeEl.textContent =
      lobbyMode==='raid' ? `レイドバトル (${RAID_CAPACITY}人チーム)`
      : lobbyMode==='explore' ? (exploreCoopOpen() ? `探検モード (1〜${EXPLORE_COOP_SIZE}人)` : '探検モード (1人)')
      : lobbyMode==='team' ? (lobbySubMode==='arena' ? 'チーム戦・アリーナ' : 'チーム戦・20チームバトロワ')
      : (lobbySubMode==='pvp4' ? `シングル・マルチPvP (${netState.capacity}人)` : 'シングル・30人バトロワ');
  }
}

/* ===== 前回の選択(マップ / プレイモード / 参戦するモンスター)を憶えておく =====
   毎回選び直す手間を無くすため、選ぶたびに保存して起動時に復元する。
   **端末ごとの操作の好みなのでアカウント同期には入れない**(視点設定と同じ扱い)。
   値は復元時に必ず存在チェックする(消したマスモン・古いマップキーが残っていても壊れないように)。 */
const LOBBY_PREFS_KEY = 'aramon_lobby_prefs_v1';
/* 【必須】復元が済むまでは保存しない。
   起動時のトップレベルで `setRealMapMode(…)` などの初期化が走り、その中から
   saveLobbyPrefs() が呼ばれる。復元より先なので、**前回の選択が既定値で上書きされて
   消えていた**(記憶しているのに毎回ランダム・ソロで始まる、という不具合の原因)。 */
let lobbyPrefsReady = false;
function saveLobbyPrefs(){
  if(!lobbyPrefsReady) return;
  try{
    localStorage.setItem(LOBBY_PREFS_KEY, JSON.stringify({
      map: game.selectedMap, real: !!game.realMapMode,
      // 保存するのは「ロビーで選んだもの」。試合中に変わる netState を見ない
      // (レイドを1回遊ぶと以降ずっと raid で保存される、という不具合の原因だった)
      mode: lobbyMode,
      sub: lobbySubMode,     // サブ選択(single='br30'/'pvp4'、team='br20'/'arena')
      cap: lobbyCapacity,
      mmKey: game.selectedMastermonKey || null,
      element: game.selectedElement || null,
    }));
  }catch(err){}
}
/* 復元は「あれば嬉しい」機能なので、中で何が起きても起動は止めない。
   丸ごとtry-catchで包み、失敗したら初期値のままロビーを開く。 */
function restoreLobbyPrefs(){
  try{ restoreLobbyPrefsInner(); }
  catch(err){ console.warn('前回の選択の復元に失敗', err); }
  finally{ lobbyPrefsReady = true; }   // ここから先の選択は保存する
}
function restoreLobbyPrefsInner(){
  let p = null;
  try{ p = JSON.parse(localStorage.getItem(LOBBY_PREFS_KEY)); }catch(err){}
  if(!p) return;
  // --- 参戦するモンスター(マスモン優先。消えていればモンスター単体で復元) ---
  const mms = (typeof loadMastermons==='function') ? loadMastermons() : {};
  if(p.mmKey && mms[p.mmKey]){
    game.selectedElement = p.mmKey;
    game.selectedMastermonKey = p.mmKey;
  } else if(p.element && ELEMENTS[p.element]){
    game.selectedElement = p.element;
    game.selectedMastermonKey = null;
  }
  // --- マップ(通常/リアルの切替も) ---
  /* 保存されているのは「通常マップのキー」か 'random' だけ。リアルかどうかは p.real が持つ。
     レイド専用マップやリアル版のキーが混ざっていたら受け付けない
     (受け付けるとマップタブのどれとも一致せず、選択と表示が食い違う)。 */
  if(p.map === 'random' || (isSelectableMap(p.map) && !MAPS[p.map].real3d)){
    game.selectedMap = p.map;
    document.querySelectorAll('.map-tab').forEach(t=> t.classList.toggle('active', t.dataset.map===p.map));
  }
  setRealMapMode(!!p.real);
  // --- 人数(プレイモードより先に。setLobbyModeが表示を作り直すため) ---
  if(typeof p.cap==='number' && p.cap>=2 && p.cap<=4){
    lobbyCapacity = p.cap;
    document.querySelectorAll('.cap-tab').forEach(t=> t.classList.toggle('active', Number(t.dataset.cap)===p.cap));
  }
  /* --- プレイモード+サブ選択 ---
     後方互換: 旧保存値の 'solo'/'multi' は「シングル」の中のサブ選択へ統合された。
     solo→シングル・30人バトロワ / multi→シングル・マルチPvP。旧'team'(スクワッド)は捨てる。 */
  let mode = p.mode, sub = p.sub;
  if(mode==='solo'){ mode = 'single'; sub = 'br30'; }
  else if(mode==='multi'){ mode = 'single'; sub = 'pvp4'; }
  if(mode!=='single' && mode!=='team' && mode!=='raid' && mode!=='explore') mode = 'single';
  // レイドは開催が終わっていることがあるのでシングルへ落とす
  if(mode==='raid' && !(typeof raidPlayable==='function' && raidPlayable(raidMyAccountName()))) mode = 'single';
  setLobbyMode(mode, { save:false });   // 復元中は保存し返さない
  setLobbySubMode(sub, { save:false }); // モードに無い値は setLobbySubMode が既定へ丸める
  updatePlayButtonsEnabled();
  if(typeof renderSelectorCards==='function') renderSelectorCards();
  updateLobbyPickLabels();
}

/* ===== エモートの再生 =====
   渡された<img>を EMOTES[key].motion に沿って transform で動かすだけ。**画像を差し替えないので、
   どのモンスター・どのスキンでもそのまま動く**(専用コマがある場合だけ EMOTE_FRAMES を使う)。

   ・transform だけを書き、レイアウトを動かす値は触らない(周りの要素がガタつかないようにする)
   ・再生中の要素にもう一度呼ばれたら**前の再生を止めてから**やり直す(二重に動かさない)
   ・要素が画面から消えても止まるよう、毎フレーム isConnected を見る(rAFの止め忘れ防止)
   ・終わったら必ず transform を元へ戻す(途中で止めた場合も同じ後始末を通す)              */
function stopEmote(el){
  if(!el || !el._emote) return;
  const st = el._emote;
  cancelAnimationFrame(st.raf);
  el.style.transform = st.baseTransform;
  el.style.transformOrigin = st.baseOrigin;
  el.style.transition = st.baseTransition;
  if(st.baseSrc!=null && el.getAttribute('src')!==st.baseSrc) el.src = st.baseSrc;  // コマ送りから戻す
  st.fxEls.forEach(w=>{ if(w && w.parentNode) w.parentNode.removeChild(w); });
  st.fxTimers.forEach(clearTimeout);
  el._emote = null;
}
function playEmote(el, key, opts){
  const def = (typeof EMOTES!=='undefined') && EMOTES[key];
  if(!el || !def) return;
  stopEmote(el);
  const o = opts || {};
  // 専用コマがあればコマ送り、無ければ共通モーション。**判定はここ1か所だけ。**
  const frames = (typeof emoteFramesFor==='function')
    ? emoteFramesFor(o.element, o.skinId, key) : null;
  // 元の transform / 軸 / src を控えて、終わったら必ずここへ戻す(別の指定があっても壊さない)
  const st = { raf:0, fxEls:[], fxTimers:[], loopIdx:-1,
               baseTransform: el.style.transform || '',
               baseOrigin: el.style.transformOrigin || '',
               baseTransition: el.style.transition || '',
               baseSrc: frames ? el.getAttribute('src') : null };
  /* 粒(✨💧…)の出どころ。**定義は EMOTES が正**で、呼ぶ側は必要なぶんだけ上書きできる
     (opts.fx)。リザルトだけ粒が文字と枠に重なるのを、仕組みを変えずに直すための口。
     渡さなければ今までどおり EMOTES の値がそのまま出る = 他の画面は1pxも変わらない。 */
  const fx = def.fx ? (o.fx ? Object.assign({}, def.fx, o.fx) : def.fx) : null;
  const loops = def.loop || 1;
  const total = def.dur * loops;
  const t0 = performance.now();
  el._emote = st;
  if(!o.fxOnly && !frames){
    /* 拡縮・回転は**足元を軸に**掛ける(中心だと宙に浮いて見える)。
       さらに transition を切る — #lobbyMonsterImg には 0.12s の transition が付いていて、
       毎フレーム書き換える動きが全部なまってしまう(これが「動きが安っぽい」原因だった)。 */
    el.style.transformOrigin = '50% 100%';
    el.style.transition = 'none';
  }
  if(def.se && !o.silent && typeof playSe==='function') playSe(def.se);
  const step = ()=>{
    if(el._emote !== st) return;                 // 別の再生に差し替わった
    if(!el.isConnected){ stopEmote(el); return; } // 画面から消えた
    const elapsed = (performance.now() - t0)/1000;
    if(elapsed >= total){ stopEmote(el); if(o.onDone) o.onDone(); return; }
    const li = Math.min(loops-1, Math.floor(elapsed / def.dur));
    // 粒は「1周ごと」に出し直す(everyが無ければ最初の1回だけ)。出続けるほうが生きて見える
    if(li !== st.loopIdx){
      if(fx && (li === 0 || fx.every)) spawnEmoteFx(el, fx, st);
      st.loopIdx = li;
    }
    const t = (elapsed % def.dur) / def.dur;
    if(o.fxOnly){
      /* 粒だけ出して絵は動かさない。CSSアニメーションが transform を持っている要素
         (リザルトの勝利アイコン)では、インラインの transform はCSSアニメーションに
         負けて効かないため、そこでは動きを既存の演出に任せる。 */
    }else if(frames){
      const i = Math.min(frames.n-1, Math.floor(t*frames.n));
      const src = imgSrcFor(`monsters/${frames.prefix}${i+1}`);
      if(el.getAttribute('src')!==src) el.src = src;
    }else{
      const m = emoteMotionAt(def, t, li);
      // yは「絵の高さに対する比」。px に直してから transform に載せる
      const h = el.offsetHeight || 100;
      el.style.transform = `${st.baseTransform} translateY(${(m.y*h).toFixed(2)}px) `
        + `rotate(${m.rot.toFixed(2)}deg) scale(${m.sx.toFixed(3)}, ${m.sy.toFixed(3)})`;
    }
    st.raf = requestAnimationFrame(step);
  };
  st.raf = requestAnimationFrame(step);
}
/* エモートの粒(✨❤️💧💢)。**波紋(.tap-ripple)と同じく document.body 直下へ置き、
   実画面座標(getBoundingClientRect)で重ねる。** 理由は2つ:
     ・ロビーの絵の親は<button>で、その中にdivを入れるとHTMLとして不正になる
     ・#appRootは縦持ちで90度回転しているので、回転の外に置いて実座標を使うとズレない
   **ただし回転の外に置くと絵文字が横倒しになる**ので、縦持ちのときは粒の側も同じだけ
   回す(style.css の html.force-landscape .emote-fx)。回さないと文字の向きも飛ぶ向きも
   90度ずれる(実機で発覚)。
   粒は1つずつ散らばり方・大きさ・傾きを変える。全部同じだと貼り付けたように見える。
   pointer-events:none で自分から消えるので、スクロールロックの除外リストへの追加は不要。 */
/* 粒は **#appRoot の中に置く**。縦持ちでは #appRoot ごと90度回っているので、
   中に入れれば向きも飛ぶ方向も自動で揃う(外に置いて自分で回すと、絵の位置が
   実画面の縦横で入れ替わってズレる。実機で発覚)。
   ・位置は「実画面の中心 → toLogicalPoint で論理座標へ」で出す。中心は回転しても動かない
   ・上下の寄せ(fx.at)と広がり(fx.spread)は **offsetWidth/offsetHeight(論理サイズ)** で計算する
     (getBoundingClientRect は回転後の外接箱なので、縦持ちだと幅と高さが入れ替わる) */
function spawnEmoteFx(el, fx, st){
  const r = el.getBoundingClientRect();
  if(!r.width && !r.height) return null;
  const host = document.getElementById('appRoot') || document.body;
  const c = (typeof toLogicalPoint==='function')
    ? toLogicalPoint(r.left + r.width/2, r.top + r.height/2)
    : { x: r.left + r.width/2, y: r.top + r.height/2 };
  const lw = el.offsetWidth || r.width, lh = el.offsetHeight || r.height;
  const wrap = document.createElement('div');
  wrap.className = `emote-fx emote-fx-${fx.mode||'rise'}`;
  wrap.style.left = `${c.x}px`;
  wrap.style.top  = `${c.y + ((fx.at==null?0.3:fx.at) - 0.5) * lh}px`;
  const w = lw * (fx.spread==null?1:fx.spread);
  const n = fx.n || 4;
  for(let i=0;i<n;i++){
    const s = document.createElement('span');
    s.textContent = fx.ch;
    // 左右に均等に散らしてから少しだけ乱す(等間隔のままだと並んで見える)
    const base = n===1 ? 0 : (i/(n-1) - 0.5) * w;
    s.style.setProperty('--i', i);
    s.style.setProperty('--dx', `${(base + (Math.random()-0.5)*w*0.22).toFixed(1)}px`);
    s.style.setProperty('--sc', (0.78 + Math.random()*0.5).toFixed(2));
    s.style.setProperty('--rot', `${((Math.random()-0.5)*46).toFixed(0)}deg`);
    wrap.appendChild(s);
  }
  host.appendChild(wrap);
  if(st){
    st.fxEls.push(wrap);
    // 出し切ったら自分で消える(再生が続いていても粒だけ先に片付ける)
    st.fxTimers.push(setTimeout(()=>{
      if(wrap.parentNode) wrap.parentNode.removeChild(wrap);
      const k = st.fxEls.indexOf(wrap); if(k>=0) st.fxEls.splice(k,1);
    }, 1400));
  }
  return wrap;
}
// 今ロビーに出ているモンスター(素体キーと装備スキン)でエモートを再生する。
// 歩行のコマ送りと同時に走ると絵が奪い合いになるので、専用コマのときだけ歩行を止める。
function playLobbyEmote(key){
  const img = document.getElementById('lobbyMonsterImg');
  const cv3 = stageCanvas();
  if(lobbyStage3D && cv3 && !cv3.classList.contains('hidden')){
    lobbyStage3D.play(key);                       // 体の動きは骨で。粒と音だけ共通のものを使う
    playEmote(cv3, key, { element: game.selectedElement, skinId: lobbySelectedSkinId(), fxOnly: true });
    return;
  }
  if(!img || img.classList.contains('hidden')) return;
  const element = game.selectedElement, skinId = lobbySelectedSkinId();
  const useFrames = (typeof emoteFramesFor==='function') && !!emoteFramesFor(element, skinId, key);
  if(useFrames) stopLobbyWalkAnim();
  // 効果音はエモートごとの専用音(playEmoteが EMOTES[key].se を鳴らす)
  playEmote(img, key, { element, skinId, onDone: useFrames ? renderLobbyMonster : null });
}
/* マスモン詳細のカードをタップしたら、その子がエモートで反応する(愛着のフック)。
   カードは開くたびに作り直される複製なので、**document への委譲で受ける**。
   動かすのはカードの中の絵だけ(カード自体はFLIP演出が transform を !important で持っている)。 */
document.addEventListener('click', (e)=>{
  const t = e.target;
  if(!t || !t.closest) return;
  const art = t.closest('#mmDetailCardSlot .tr-model'), img = art && art.querySelector('img');
  if(!img || !mastermonDetailKey) return;
  const skinId = (typeof getEquippedSkin==='function') ? getEquippedSkin(mastermonDetailKey) : null;
  const emo = pickEmoteForTap();
  if(stageShowing(art)){ lobbyStage3D.play(emo); playEmote(stageCanvas(), emo, { element: mastermonDetailKey, skinId, fxOnly: true }); return; }
  playEmote(img, emo, { element: mastermonDetailKey, skinId });
});
/* ロビーのエモートボタン。**中身は EMOTES から作るので、エモートを増やしてもここは触らない。**
   一度だけ組み立てて、モンスターの選択状態に合わせて出し入れする。 */
function buildLobbyEmoteRow(){
  const row = document.getElementById('lobbyEmoteRow');
  if(!row || row.dataset.built) return;
  row.dataset.built = '1';
  row.innerHTML = EMOTE_ORDER.filter(k=>EMOTES[k]).map(k=>
    `<button type="button" class="lobby-emote-btn" data-emote="${k}" aria-label="${EMOTES[k].label}">${EMOTES[k].icon}</button>`).join('')
    // 一番右: 正面/後ろ姿の切り替え(エモートではないので data-emote は付けない)
    + `<button type="button" id="lobbyFacingToggleBtn" class="lobby-emote-btn lobby-facing-toggle-btn" aria-label="向きを切り替え">🔄</button>`;
  row.querySelectorAll('.lobby-emote-btn[data-emote]').forEach(b=>{
    b.addEventListener('click', (e)=>{
      e.stopPropagation();          // 背後のモンスター選択ボタンへ伝えない
      playLobbyEmote(b.dataset.emote);
    });
  });
  document.getElementById('lobbyFacingToggleBtn').addEventListener('click', (e)=>{
    e.stopPropagation();
    toggleLobbyMonsterFacing();
  });
}
// ロビー中央のモンスターを正面/後ろ姿のどちらで見せるか(端末内だけの一時的な表示切り替え。保存はしない)
let lobbyMonsterFacing = 'front';
function toggleLobbyMonsterFacing(){
  lobbyMonsterFacing = (lobbyMonsterFacing==='front') ? 'back' : 'front';
  renderLobbyMonster();
}

// ---- 中央: 選択中モンスターの正面歩行モーション ----
// 選択中が「マスモン」なら装備スキン込みの姿、「モンスター一覧」なら素の姿を出す。
// 歩行コマが未対応/未ロードなら静止画にフォールバックする。
let lobbyWalkTimer = null;
let lobbyWalkRetry = 0;
function stopLobbyWalkAnim(){ if(lobbyWalkTimer){ clearInterval(lobbyWalkTimer); lobbyWalkTimer = null; } }
function lobbySelectedSkinId(){
  // マスモンで参戦するときだけ装備スキンを反映する(モンスター一覧は素のモンスターを選ぶ画面)
  if(!game.selectedMastermonKey || typeof getEquippedSkin!=='function') return null;
  return getEquippedSkin(game.selectedMastermonKey) || null;
}
/* ロビー中央を3Dモデルで出す。モデルが無い・読み込み中は false(従来の絵を出し、読めたら差し替える) */
let lobbyStage3D = null, lobbyStage3DWait = null;
function showLobbyMonster3D(key, skinId){
  const cv = stageCanvas(), m3 = window.__aramonMon3D;
  clearTimeout(lobbyStage3DWait);
  // ほかの画面へ貸している間は触らない(返ってきたときに描き直す)
  stageApply();
  if(cv && cv.parentNode && cv.parentNode.id !== 'lobbyMonsterStage') return false;
  if(!cv || !m3 || !m3.has(key)){
    if(cv) cv.classList.add('hidden');
    if(lobbyStage3D) lobbyStage3D.stop();
    // モジュールは画面の後から読み終わることがあるので、少しだけ待って出し直す
    if(cv && !m3 && document.readyState !== 'complete') lobbyStage3DWait = setTimeout(renderLobbyMonster, 400);
    return false;
  }
  if(!lobbyStage3D) lobbyStage3D = m3.stage(cv);
  if(!lobbyStage3D) return false;
  const r = lobbyStage3D.show(key, skinId);
  cv.classList.toggle('hidden', r !== true);
  lobbyStage3D.gear(null);
  if(r === true) lobbyStage3D.yaw = (lobbyMonsterFacing === 'back') ? Math.PI - 0.42 : -0.42;
  else lobbyStage3D.stop();
  if(r === 'loading') lobbyStage3DWait = setTimeout(renderLobbyMonster, 250);
  return r === true;
}
function renderLobbyMonster(){
  const img = document.getElementById('lobbyMonsterImg');
  const empty = document.getElementById('lobbyMonsterEmpty');
  const nameEl = document.getElementById('lobbyMonsterName');
  const hint = document.getElementById('lobbyMonsterTapHint');
  if(!img) return;
  /* 出しているモンスターが同じままなら、**エモート中は描き直さない。**
     歩行コマの読み込み待ちリトライ(下の setTimeout)がこの関数を何度も呼ぶので、
     素通しにするとエモートが毎回打ち消されて動かない(実際に踏んだ)。 */
  const subject = `${game.selectedElement||''}|${game.selectedMastermonKey||''}|${lobbySelectedSkinId()||''}|${lobbyMonsterFacing}`;
  if(img._emote && img.dataset.lobbySubject === subject) return;
  img.dataset.lobbySubject = subject;
  stopLobbyWalkAnim();
  stopEmote(img);                       // 別のモンスターへ描き直すので再生中のエモートは止める
  buildLobbyEmoteRow();
  const emoteRow = document.getElementById('lobbyEmoteRow');
  const key = game.selectedElement;
  if(!key || !ELEMENTS[key]){
    img.classList.add('hidden');
    showLobbyMonster3D(null, null);
    empty.classList.remove('hidden');
    if(hint) hint.classList.add('hidden');
    if(emoteRow) emoteRow.classList.add('hidden');   // 未選択のときは出さない
    nameEl.textContent = '';
    return;
  }
  empty.classList.add('hidden');
  img.classList.remove('hidden');
  if(hint) hint.classList.remove('hidden');
  if(emoteRow) emoteRow.classList.remove('hidden');

  // 名前(マスモンなら「マスモン名(種族)Lv.n」)
  const el = ELEMENTS[key];
  if(game.selectedMastermonKey){
    const mm = loadMastermons()[game.selectedMastermonKey];
    nameEl.innerHTML = mm
      ? `${mm.name}<span class="lobby-mon-sub">${el.label} / Lv.${mm.level}</span>`
      : el.label;
  } else {
    nameEl.textContent = el.label;
  }

  const skinId = lobbySelectedSkinId();
  if(showLobbyMonster3D(key, skinId)){ img.classList.add('hidden'); return; }
  // まず静止画を出しておく(歩行コマの用意ができ次第、下でコマ送りに差し替える)
  const still = skinId && typeof skinnedIconDataUrl==='function' ? skinnedIconDataUrl(skinId) : null;
  img.src = still || imgSrcFor(`monsters/${key}`);

  const frames = (typeof monsterWalkFrameDataUrls==='function')
    ? monsterWalkFrameDataUrls(key, skinId, lobbyMonsterFacing) : null;
  if(!frames || !frames.length){
    // 画像の読み込み待ちのことがあるので少しリトライする
    if(lobbyWalkRetry < 6){
      lobbyWalkRetry++;
      setTimeout(()=>{ if(!document.getElementById('startScreen').classList.contains('hidden')) renderLobbyMonster(); }, 350);
    }
    return;
  }
  lobbyWalkRetry = 0;
  let i = 0;
  img.src = frames[0];
  const dur = (typeof WALK_FRAME_DUR==='number' ? WALK_FRAME_DUR : 0.11) * 1000;
  lobbyWalkTimer = setInterval(()=>{
    i = (i + 1) % frames.length;
    img.src = frames[i];
  }, dur);
}

// ---- 左下バナー(3秒ごとに切り替えてループ) ----
let lobbyBannerTimer = null;
let lobbyBannerIdx = 0;
let lobbyBannerCount = 0;   // 実際に並べた枚数(期間外の札は出さない)
function buildLobbyBanner(){
  const track = document.getElementById('lobbyBannerTrack');
  const dots = document.getElementById('lobbyBannerDots');
  if(!track || typeof LOBBY_BANNERS==='undefined') return;
  const banners = lobbyBannersNow();
  lobbyBannerCount = banners.length;
  track.innerHTML = banners.map((b,i)=>`
    <div class="lobby-banner-card ${i===0?'active':''}" data-i="${i}" data-open="${b.open||''}">
      <div class="lobby-banner-face" style="background-image:url('${b.img}');background-size:${b.size||'cover'};background-position:${b.pos||'50% 40%'}"></div>
      <div class="lobby-banner-shade"></div>
      <div class="lobby-banner-rar">${b.rar||'SSR'}</div>
      <span class="lobby-banner-tag">${b.tag}</span>
      <div class="lobby-banner-foot">
        <span class="lobby-banner-name">${b.name}</span>
      </div>
    </div>`).join('');
  dots.innerHTML = banners.map((_,i)=>`<div class="ml-dot ${i===0?'active':''}"></div>`).join('');
  dots.classList.toggle('hidden', banners.length <= 1);
  track.querySelectorAll('.lobby-banner-card').forEach(card=>{
    card.addEventListener('click', ()=>{
      const to = card.dataset.open;
      if(to==='gacha') document.getElementById('openGachaBtn').click();
      else if(to==='season'){ document.getElementById('openMissionBtn').click(); missionShowTab('season'); }
      else if(to==='shop') document.getElementById('openShopBtn').click();
      else if(to==='raid') document.getElementById('openRaidBtn').click();
      else if(to==='gallery') document.getElementById('openGalleryBtn').click();
    });
  });
  lobbyBannerIdx = 0;
}
function showLobbyBanner(i){
  const track = document.getElementById('lobbyBannerTrack');
  const dots = document.getElementById('lobbyBannerDots');
  if(!track) return;
  const cards = track.children, dotEls = dots.children;
  for(let n=0;n<cards.length;n++) cards[n].classList.toggle('active', n===i);
  for(let n=0;n<dotEls.length;n++) dotEls[n].classList.toggle('active', n===i);
  lobbyBannerIdx = i;
}
function startLobbyBannerLoop(){
  stopLobbyBannerLoop();
  if(lobbyBannerCount<=1) return;
  const ms = (typeof LOBBY_BANNER_MS==='number') ? LOBBY_BANNER_MS : 3000;
  lobbyBannerTimer = setInterval(()=>{
    showLobbyBanner((lobbyBannerIdx + 1) % lobbyBannerCount);
  }, ms);
}
function stopLobbyBannerLoop(){ if(lobbyBannerTimer){ clearInterval(lobbyBannerTimer); lobbyBannerTimer = null; } }

/* ===== 募集中の部屋の「待っている人がいる」バッジ =====
   マルチもレイドも、部屋を立てても相手が気づかなければ成立しない。ロビーを開いている間だけ
   lobby を見に行き、ボタンへ待機人数を出す。**ロビーが隠れたら必ず止める**(試合中に通信しない)。
   数えるのは __aramonListOpenRooms が返す募集中の部屋の人数合計で、
   'br'(通常マルチ)と 'raid' は別のボタンに出す。自分が立てた部屋も入るが、
   自分がロビーに戻っている＝その部屋はもう無い(onDisconnectで消える)ので実害はない。 */
const LOBBY_ROOM_POLL_MS = 15000;
let lobbyRoomPollTimer = null;
function setWaitBadge(id, people){
  const el = document.getElementById(id);
  if(!el) return;
  // 文言は短く固定する(左メニューのボタン幅は最小104pxしかないため)
  el.textContent = people>0 ? `${people}人` : '';
  el.classList.toggle('hidden', people<=0);
}
async function updateLobbyRoomBadges(){
  if(!window.__aramonListOpenRooms) return;
  try{
    const [br, raid] = await Promise.all([
      window.__aramonListOpenRooms('br'), window.__aramonListOpenRooms('raid'),
    ]);
    const sum = (rooms)=> (rooms||[]).reduce((a,r)=> a + (r.count||0), 0);
    setWaitBadge('multiWaitBadge', sum(br));
    // レイドのバッジは、そもそもレイドボタンが出ている(=開催中)ときだけ意味がある
    const raidBtn = document.getElementById('openRaidBtn');
    const raidVisible = raidBtn && !raidBtn.classList.contains('hidden');
    setWaitBadge('raidWaitBadge', raidVisible ? sum(raid) : 0);
  }catch(err){ /* 取得できない時はバッジを触らない(前の値のまま) */ }
}
function startLobbyRoomPoll(){
  if(lobbyRoomPollTimer) return;
  updateLobbyRoomBadges();
  lobbyRoomPollTimer = setInterval(updateLobbyRoomBadges, LOBBY_ROOM_POLL_MS);
}
function stopLobbyRoomPoll(){
  if(lobbyRoomPollTimer){ clearInterval(lobbyRoomPollTimer); lobbyRoomPollTimer = null; }
}

// トップ画面を表示/非表示にするたびに、歩行アニメとバナーのタイマーを合わせて動かす。
// 画面が隠れている間にタイマーを回し続けないため、MutationObserverで .hidden を監視する。
// ヘッダーのロビーBGMチップの表示を今の選択に合わせる
function updateLobbyBgmLabel(){
  const el = document.getElementById('headerBgmName');
  if(!el || typeof getLobbyBgmLabel!=='function') return;
  el.textContent = getLobbyBgmLabel();
}
/* ロビーBGM選択。並ぶ曲は audio.js の lobbyBgmChoices() が作るので、
   曲やSSRスキンを足してもここへの追記は要らない(手書きの対応表を作らない) */
function renderLobbyBgmList(){
  const list = document.getElementById('lobbyBgmList');
  if(!list || typeof lobbyBgmChoices!=='function') return;
  const cur = getLobbyBgmMode();
  list.innerHTML = lobbyBgmChoices().map(c=>{
    const on = c.id===cur;
    const art = c.skin ? monShotImgTag(skinMeta(c.skin).element, c.skin) : '';
    return `<button class="lobby-bgm-item${on?' active':''}${c.ssr?' ssr':''}" data-bgm="${c.id}"${c.art ? ` style="background-image:url(${c.art})"` : ''}>
      ${art}<span class="lobby-bgm-text"><b>${c.label}</b><i>${c.note||''}</i></span>
      ${on ? '<span class="lobby-bgm-eq"><i></i><i></i><i></i><i></i></span>' : ''}</button>`;
  }).join('');
}
function openLobbyBgmOverlay(){
  if(typeof audioInit==='function') audioInit();   // タップ直後なのでここで音を起こしておく
  renderLobbyBgmList();
  document.getElementById('lobbyBgmOverlay').classList.remove('hidden');
  fillMonShots(0);
}
function closeLobbyBgmOverlay(){ document.getElementById('lobbyBgmOverlay').classList.add('hidden'); }
function pickLobbyBgm(id){
  if(typeof setLobbyBgmMode==='function') setLobbyBgmMode(id);
  updateLobbyBgmLabel();
  renderLobbyBgmList();   // 選択中の印を付け替える(画面は開いたままで聴き比べられる)
}
function refreshLobby(){
  updateLobbyMenuRows();
  scheduleLobbyMenuSettle();   // 出した直後の寸法は当てにならないので、少し置いて測り直す
  updateLobbyPickLabels();
  updateLobbyBgmLabel();
  renderLobbyMonster();
  startLobbyBannerLoop();
  startLobbyRoomPoll();
  refreshGhosts();   // 他の人が育てたマスモン(ソロの敵に混ぜる)を間隔を空けて取り直す
  if(typeof refreshGhostNews==='function') refreshGhostNews();   // るすばん報告の未読(吹き出し)
}
/* 左メニューの行数を「画面に入る数」に合わせる。**ロビーが縦に伸びない仕組みの要。**

   入りきらない項目は grid-auto-flow:column が次の列へ送るので、行数さえ
   画面に収まる数にしておけば、メニューが何個になっても縦にはみ出さない。

   CSSだけで済ませようと repeat(auto-fill, …) を使ったが、**flexの中では
   高さが確定せず当てにならない**(実測で2行に落ち、9個が5列へ化けて中央の幅が0になった)。
   そこでここで実測して CSS変数へ渡す。行の高さ・すき間の値はCSS側が正で、
   ここは読むだけにしてある(同じ数字を2か所に書かない)。 */
const LOBBY_MENU_COLS = 2;   // 1組の横並び数。組が入りきらなくなると右へ2列ずつ増える
const LOBBY_MENU_GAP_MIN = 2;   // 行間の下限。飾りの余白より「押せる高さ」を優先する
let lobbyMenuLastSig = '';   // 前回書いた結果(同じなら書かない。watchLobbyMenuBox の無限ループ防止)
let lobbyBannerNaturalH = 0; // バナーの素の高さ。出ているときに測って覚える(隠している間の計算用)

/* 【縦が足りないときに何を削るか】メニュー(操作) > バナー(お知らせ) > 行間 > 横へ逃がす。

   この順番が要。以前は「入る行数」だけで決めていたので、**あと数pxのために
   いきなり横へ2列増え**、左メニューが倍幅になって中央が潰れた
   (2026-08-26 実機報告「横向きのまま起動するとロビーが崩れる」。iOSはPWAを横で起動した
   直後、まだ縦持ちのセーフエリアを返すことがあり、そのぶん20〜50px低い状態で確定していた)。
   バナーを引っ込めれば60px以上まとめて空くので、**数pxの不足で崩れる崖が構造から消える。**

   もう1つの要点は**測る場所を親(#lobbyLeft)にした**こと。子(グリッド)の高さは
   バナーの有無で変わり、そのバナーの出し入れをこちらが決めるので、子を測ると堂々巡りになる
   (隠す→広くなる→戻す→狭くなる…)。親の高さは中身に左右されないので答えが揺れない。 */
function updateLobbyMenuRows(){
  const grid = document.getElementById('lobbyMenuGrid');
  if(!grid) return;
  watchLobbyMenuBox(grid);
  const cs = getComputedStyle(grid);
  const gridPad = (parseFloat(cs.paddingTop)||0) + (parseFloat(cs.paddingBottom)||0);
  const left = document.getElementById('lobbyLeft');
  const banner = document.getElementById('lobbyBanner');
  const lcs = left ? getComputedStyle(left) : null;
  // 左の列が使える高さ(padding を除く)。ここが全部の計算のもと
  const leftH = left
    ? left.clientHeight - (parseFloat(lcs.paddingTop)||0) - (parseFloat(lcs.paddingBottom)||0)
    : grid.clientHeight;
  const leftGap = lcs ? (parseFloat(lcs.rowGap)||0) : 0;
  // バナーの素の高さ。出ている間に測っておけば、隠している間も同じ値で計算できる
  if(banner && !banner.classList.contains('hidden') && banner.offsetHeight > 0) lobbyBannerNaturalH = banner.offsetHeight;
  const bannerH = banner ? lobbyBannerNaturalH : 0;
  const h = leftH;
  const vis = [...grid.children].filter(c=> getComputedStyle(c).display!=='none');
  if(!(h > 0)){
    /* 測れない(画面が隠れている・向き変更の途中で寸法が未確定)。
       **黙って諦めない。** 諦めると「いま見えているタイル」と「割り当て済みの升目」が
       食い違ったまま残り、あとから出たタイルが**存在しない行**に置かれる。
       grid は足りない行を暗黙に足して伸びるので、そのぶんが枠からはみ出し、
       DOMであとに来る #lobbyBanner の下に潜って見えなくなる
       (2026-08-23 実機報告「更新タイルが隠れる」。iPhone 11 縦持ちで実測27.2px重なり)。
       いま分かっている行数のまま升目だけ配り直して行の食い違いを消し、
       測れるようになったら測り直す。 */
    placeLobbyMenuTiles(grid, vis, lobbyMenuCurrentRows(grid, vis));
    lobbyMenuLastSig = '';   // 仮置きなので、測れるようになったら必ず組み直す
    scheduleLobbyMenuRetry();
    return;
  }
  cancelLobbyMenuRetry();
  const css = getComputedStyle(document.documentElement);
  const num = (name, def)=>{ const v = parseFloat(css.getPropertyValue(name)); return isFinite(v) ? v : def; };
  const tap = parseFloat(css.getPropertyValue('--tap-pick')) || 44;
  const vhPx = parseFloat(css.getPropertyValue('--vh')) || 0;
  const gapWant = Math.max(0, num('--menu-row-gap-share', 0.9) * vhPx);   // ふだんの行間(飾り)
  const pairs = Math.ceil(vis.length / LOBBY_MENU_COLS) || 1;             // 横並び1組=1行
  // この行数を2列(1ブロック)で置くのに最低限要る高さ。行間は下限まで詰めた値で見る
  const needFor = (n)=> n * tap + (n - 1) * LOBBY_MENU_GAP_MIN + gridPad;

  /* ① まずバナー込みで、全部を1ブロック(2列)に置けるか。
     ② 置けなければバナーを引っ込めて、もう一度置けるか。
     ③ それでも置けないときだけ、横へ逃がす(このときバナーは戻す ―― 行数が減って
        場所が空くので、隠しておく理由が無い)。 */
  let showBanner = true;
  let menuH = h - (bannerH ? bannerH + leftGap : 0);
  if(bannerH && menuH < needFor(pairs) && h >= needFor(pairs)){ showBanner = false; menuH = h; }
  let rows = pairs;
  if(menuH < needFor(pairs)){
    showBanner = true;
    menuH = h - (bannerH ? bannerH + leftGap : 0);
    rows = Math.max(1, Math.min(pairs,
      Math.floor((menuH - gridPad + LOBBY_MENU_GAP_MIN) / (tap + LOBBY_MENU_GAP_MIN))));
  }
  const cols = Math.max(1, Math.ceil(pairs / rows));
  const inner = menuH - gridPad;
  /* 行間は「余っているぶんだけ」空ける。押せる高さ(--tap-pick)を先に確保してから、
     残りを飾りの余白へ回す ―― 逆にすると余白のせいでタイルが下限を割る。 */
  const gap = rows > 1
    ? Math.max(LOBBY_MENU_GAP_MIN, Math.min(gapWant, (inner - rows * tap) / (rows - 1)))
    : gapWant;
  /* タイル1枚の高さ。**中身とは無関係に、使える高さを行数で割るだけ**で決まる。
     この値からタイルの中の帯・アイコン・文字の大きさがすべて決まる(style.css参照)ので、
     文字が長かろうが吹き出しが付こうがフォントが遅れて来ようが、はみ出しようがない。
     rows と gap の決め方から tileH >= --tap-pick が必ず成り立つ。
     上限も設ける(縦が余る画面でタイルだけ間延びして字が巨大になるのを防ぐ)。 */
  const tileH = Math.min((inner - (rows - 1) * gap) / rows, num('--tile-h-max', 64));
  /* 1列の幅。**左メニューが広がってよい上限**を決めておき、列が増えたら幅を詰める。
     こうしないと、項目が増えたぶんだけ左が太り、中央が幅0まで潰れて中の文字が壊れる
     (2026-08-15 実測: 中央が0pxになり案内文が高さ378pxに化けた)。 */
  const colGap = parseFloat(cs.columnGap) || 0;
  const layoutW = (document.getElementById('lobbyLayout') || grid).clientWidth;
  const ideal = Math.min(Math.max(layoutW * num('--menu-col-w-share', 0.12), num('--menu-col-w-min', 72)),
                         num('--menu-col-w-max', 96));
  const roomy = (layoutW * num('--menu-w-share', 0.38) - (cols - 1) * colGap) / cols;
  const colW = Math.max(28, Math.min(ideal, roomy));
  /* 【書く前に、前回と同じ結果かを見る】見張り(下の watchLobbyMenuBox)から何度も呼ばれるので、
     同じ結果なら**1バイトも書かない**。書けばまた見張りが反応して呼ばれ、無限に回る。 */
  const sig = `${vis.length}:${rows}:${tileH.toFixed(2)}:${colW.toFixed(2)}:${gap.toFixed(2)}:${showBanner?1:0}`;
  if(sig === lobbyMenuLastSig) return;
  lobbyMenuLastSig = sig;
  /* 組み直したら、**次のフレームでもう一度測る。** 画面を出したその場で測ると、
     まだセーフエリアや画面の高さが最終値になっていないことがある(実機のみ)。
     結果が同じならこの1行の上で戻るので、余計な書き込みは起きない。 */
  if(typeof requestAnimationFrame==='function') requestAnimationFrame(()=> updateLobbyMenuRows());
  grid.style.setProperty('--tile-h', tileH.toFixed(2) + 'px');
  grid.style.setProperty('--menu-col-w', colW.toFixed(2) + 'px');
  grid.style.setProperty('--menu-row-gap', gap.toFixed(2) + 'px');
  // 縦が足りないときはバナーを引っ込める(メニューを横へ広げるより先に削るのはこちら)
  if(banner) banner.classList.toggle('hidden', !showBanner);
  /* 升目を1つずつ指定する。**DOMの並び順は画面で読む順(左→右、次の行)のまま**にして、
     入る行数を超えた組は右となりの2列へ回す。こうすると
       ・縦には決して伸びない(=見切れない。ロビーはスクロールさせない決まり)
       ・並べ替えたいときはDOMを読む順に書き換えるだけでよい
     の両方が成り立つ。CSSの自動配置(grid-auto-flow)に任せると、
     列ごとに縦へ読む順でDOMを書く必要があり、次の並べ替えで必ず間違える。 */
  placeLobbyMenuTiles(grid, vis, rows);
}
/* 升目の割り当て本体。**行数と升目は必ずセットで書く**(片方だけ変えると
   存在しない行に置かれたタイルが枠の外へ落ちる)。測れないときもここだけは通す。 */
function placeLobbyMenuTiles(grid, vis, rows){
  grid.style.setProperty('--menu-rows', rows);
  vis.forEach((el, i)=>{
    const pair = Math.floor(i / LOBBY_MENU_COLS);    // 何組目か
    const inPair = i % LOBBY_MENU_COLS;              // 組の中の左右
    const block = Math.floor(pair / rows);           // 何ブロック目(2列ずつ右へ)
    el.style.gridRow = String((pair % rows) + 1);
    el.style.gridColumn = String(block * LOBBY_MENU_COLS + inPair + 1);
  });
}
/* いま割り当ててある行数。まだ一度も測れていないときの仮置きは
   **「1ブロックに全部(=行数を項目の組の数と同じにする)」**。

   【なぜ4行の決め打ちをやめたか】測れないまま4行で置くと、10個のタイルが
   右の2列へあふれる。すると左メニューが倍の幅になり、中央の列が細くなって
   タイトル・案内文が「…」で切れる(2026-08-26 実機報告「横画面で起動すると
   ロビーのタイルがはみ出て崩れる。縦にしてから横へ戻すと直る」)。
   1ブロックなら**横には決して広がらない**ので、中央を潰す壊れ方をしない。
   縦は測れた時点で必ず組み直される。 */
function lobbyMenuCurrentRows(grid, vis){
  const v = parseFloat(grid.style.getPropertyValue('--menu-rows'));
  if(isFinite(v) && v >= 1) return Math.round(v);
  const n = vis ? vis.length : 0;
  return Math.max(1, Math.ceil(n / LOBBY_MENU_COLS) || 1);
}
/* ロビーが見えた直後の測り直し。**一度きりの計測に賭けない。**
   実機では、出したその場ではまだ画面の高さ・セーフエリア・フォントが
   最終値になっていないことがある(world.js の起動時 resize が
   50/150/400/900/2000ms で測り直しているのと同じ理由)。
   同じ結果なら1バイトも書かないので、余分に呼んでも害は無い。 */
const LOBBY_MENU_SETTLE_MS = [0, 80, 250, 600, 1200];
function scheduleLobbyMenuSettle(){
  LOBBY_MENU_SETTLE_MS.forEach(ms=> setTimeout(updateLobbyMenuRows, ms));
  try{
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=> updateLobbyMenuRows()).catch(()=>{});
  }catch(err){}
}
/* 測れなかったときの測り直し。ロビーが表示されたときは refreshLobby() が呼び直すので、
   ここが要るのは「表示されたまま一時的に寸法が0になる」場合(向き変更の直後など)だけ。
   無限には回さない(隠れている間ずっと回すと電池を食う)。 */
let lobbyMenuRetryTimer = 0, lobbyMenuRetryLeft = 0;
const LOBBY_MENU_RETRY_MS = 150, LOBBY_MENU_RETRY_MAX = 8;
function scheduleLobbyMenuRetry(){
  if(lobbyMenuRetryTimer) return;
  if(lobbyMenuRetryLeft <= 0) lobbyMenuRetryLeft = LOBBY_MENU_RETRY_MAX;
  lobbyMenuRetryTimer = setTimeout(()=>{
    lobbyMenuRetryTimer = 0;
    if(--lobbyMenuRetryLeft > 0) updateLobbyMenuRows();
  }, LOBBY_MENU_RETRY_MS);
}
function cancelLobbyMenuRetry(){
  if(lobbyMenuRetryTimer) clearTimeout(lobbyMenuRetryTimer);
  lobbyMenuRetryTimer = 0; lobbyMenuRetryLeft = 0;
}
/* 【左メニューの箱を見張る】測り直しのタイマーだけでは足りなかった。
   ロビーが**隠れている間**に組もうとすると高さが0で測れず、仮の行数(4行)のまま置かれる。
   タイトル画面は最低1.9秒出るのに測り直しは1.2秒(150ms×8)で尽きるので、
   起動の仕方によっては**4行のまま確定**し、10個のタイルが右の2列へあふれる。
   すると左メニューが倍の幅になり、中央の列が細くなってタイトル・案内文が「…」で切れる
   (2026-08-24 実機報告「起動時に表示が乱れることがある」)。

   箱の大きさが変わった瞬間(ロビーが見えた・向きが変わった・セーフエリアが入った)と、
   タイルが増減した瞬間(レイドの開催が決まって出た等)に組み直せば、
   「測れないうちに決めてしまった」型の事故がまとめて消える。
   **同じ結果なら何も書かない**ので、自分の書き込みで呼び戻されて回り続けることはない。 */
let lobbyMenuBoxWatched = false;
function watchLobbyMenuBox(grid){
  if(lobbyMenuBoxWatched || !grid) return;
  lobbyMenuBoxWatched = true;
  const again = ()=> updateLobbyMenuRows();
  if(typeof ResizeObserver === 'function'){
    try{ new ResizeObserver(again).observe(grid); }catch(e){}
  }
  if(typeof MutationObserver === 'function'){
    // タイルの出し入れは class の付け外し(hidden)なので、属性と子の増減を見る
    try{
      new MutationObserver(again).observe(grid, { childList:true, subtree:true,
        attributes:true, attributeFilter:['class','hidden'] });
    }catch(e){}
  }
}


// ===== 音量設定(BGM/SE) =====
function syncAudioSliders(){
  document.getElementById('bgmVolSlider').value = Math.round(audioSettings.bgm*100);
  document.getElementById('seVolSlider').value = Math.round(audioSettings.se*100);
  document.getElementById('bgmVolVal').textContent = Math.round(audioSettings.bgm*100);
  document.getElementById('seVolVal').textContent = Math.round(audioSettings.se*100);
}
/* ===== 視点設定(視野角・左右/上下の感度) =====
   実体は world.js の lookSettings。ここでは保存/復元とスライダーの面倒を見る。
   端末ごとの操作設定なのでアカウント同期には入れない(更新履歴の既読と同じ扱い)。 */
const LOOK_LS_KEY = 'aramon_look_v1';
function loadLookSettings(){
  try{
    const raw = JSON.parse(localStorage.getItem(LOOK_LS_KEY) || '{}');
    /* **既定値(LOOK_DEFAULTS)の型を見て復元する。** 数値だけを見ていた頃は、
       ON/OFFの項目が保存はされるのに復元されず、開くたび既定へ戻っていた。
       型で分けておけば、LOOK_DEFAULTS に項目を1つ足すだけで保存も復元も付いてくる。 */
    for(const k of Object.keys(LOOK_DEFAULTS)){
      if(typeof LOOK_DEFAULTS[k]==='boolean'){
        if(typeof raw[k]==='boolean') lookSettings[k] = raw[k];
      }else{
        const lim = LOOK_LIMITS[k];
        if(typeof raw[k]==='number' && isFinite(raw[k])) lookSettings[k] = lim ? clamp(raw[k], lim[0], lim[1]) : raw[k];
      }
    }
  }catch(e){}
  applyLookSettings();
}
function saveLookSettings(){
  try{ localStorage.setItem(LOOK_LS_KEY, JSON.stringify(lookSettings)); }catch(e){}
}
// スライダーは整数で扱う(感度は 0.0001 刻み = 表示値/10000)
const LOOK_SLIDERS = [
  { key:'fovDeg', slider:'fovSlider', val:'fovVal',  minus:'fovMinus',   plus:'fovPlus',   scale:1,     step:1 },
  { key:'sensX',  slider:'sensXSlider', val:'sensXVal', minus:'sensXMinus', plus:'sensXPlus', scale:10000, step:3 },
  { key:'sensY',  slider:'sensYSlider', val:'sensYVal', minus:'sensYMinus', plus:'sensYPlus', scale:10000, step:2 },
];
function syncLookSliders(){
  syncLookPreview();
  for(const s of LOOK_SLIDERS){
    const v = Math.round(lookSettings[s.key]*s.scale);
    document.getElementById(s.slider).value = v;
    document.getElementById(s.val).textContent = v;
  }
}
function setLookValue(s, rawVal){
  const lim = LOOK_LIMITS[s.key];
  lookSettings[s.key] = clamp(rawVal/s.scale, lim[0], lim[1]);
  applyLookSettings();
  syncLookSliders();
}
LOOK_SLIDERS.forEach(s=>{
  document.getElementById(s.slider).addEventListener('input', (e)=>setLookValue(s, +e.target.value));
  document.getElementById(s.slider).addEventListener('change', saveLookSettings);
  document.getElementById(s.minus).addEventListener('click', ()=>{ setLookValue(s, Math.round(lookSettings[s.key]*s.scale)-s.step); saveLookSettings(); });
  document.getElementById(s.plus ).addEventListener('click', ()=>{ setLookValue(s, Math.round(lookSettings[s.key]*s.scale)+s.step); saveLookSettings(); });
});
/* 視点設定の中のON/OFF(上下反転・FIREドラッグ)。
   ・上下反転(invertPitchY)は昔から専用キーで保存しており、input.js がその変数を読む。
     **変数名も保存キーも変えず**、置き場所(DOM)と初期値に戻す操作だけをここへ寄せた。
   ・FIREドラッグは lookSettings.fireDragAim(既定値の正は world.js の LOOK_DEFAULTS)。
   invertPitchY はこのファイルの後ろで宣言しているので、**この関数を読み込み時に呼ばない**
   (呼ぶのは「視点設定を開いたとき」と「初期値に戻すを押したとき」だけ)。            */
function fireDragAimOn(){ return lookSettings.fireDragAim !== false; }   // 既定ON
function syncLookToggles(){
  const inv = document.getElementById('invertPitchToggle');
  if(inv) inv.setAttribute('aria-checked', invertPitchY ? 'true' : 'false');
  const fd = document.getElementById('fireDragAimToggle');
  if(fd) fd.setAttribute('aria-checked', fireDragAimOn() ? 'true' : 'false');
}
document.getElementById('fireDragAimToggle').addEventListener('click', ()=>{
  lookSettings.fireDragAim = !fireDragAimOn();
  syncLookToggles();
  saveLookSettings();
});
document.getElementById('lookResetBtn').addEventListener('click', ()=>{
  // 既定に無いキーが残っていると「初期値に戻す」で戻らない項目ができるので、先に落とす
  // (lookSettings は world.js が window.__aramonLook として持っている同じ実体なので、入れ替えずに書き換える)
  for(const k of Object.keys(lookSettings)) if(!(k in LOOK_DEFAULTS)) delete lookSettings[k];
  Object.assign(lookSettings, LOOK_DEFAULTS);
  setInvertPitch(false);   // 同じ画面に並んでいる上下反転も既定(OFF)へ戻す
  applyLookSettings(); syncLookSliders(); syncLookToggles(); saveLookSettings();
  pushToast('視点設定を初期値に戻しました');
});
/* 設定画面。中身の切り替えはここ1か所。訓練場から開いたときは、試合を抜ける物(操作の配置・その他)を出さない */
let settingsTab = 'audio';
function setSettingsTab(tab){
  settingsTab = tab;
  document.querySelectorAll('.set-nav button').forEach(b=>{ b.classList.toggle('active', b.dataset.set===tab); b.setAttribute('aria-selected', b.dataset.set===tab); });
  document.querySelectorAll('.set-pane').forEach(p=> p.classList.toggle('hidden', p.dataset.set!==tab));
  document.getElementById('settingsOverlay').classList.toggle('is-in-range', !!game.trainingRange);
  if(tab==='audio'){ syncAudioSliders(); syncMuteToggle(); }
  else if(tab==='look'){ syncLookSliders(); syncLookToggles(); }
  else if(tab==='control') syncNetHudToggle();
}
function openLookSettings(){
  setSettingsTab('look');
  lobbyOpenOverlay('settingsOverlay');
}
// 視野角の見本。試合のカメラと同じ比(tan)で景色を寄せたり引いたりする
function syncLookPreview(){
  const el = document.querySelector('#lookPreview > i');
  if(el) el.style.transform = `scale(${(Math.tan(LOOK_LIMITS.fovDeg[1]*Math.PI/360)/Math.tan(lookSettings.fovDeg*Math.PI/360)).toFixed(3)})`;
}
loadLookSettings();

/* ===== 一括ミュート(C-9) =====
   公共の場でとっさに音を消す手段が無かった。**新しい音量の概念は作らない** ――
   ミュート前のBGM/SEの値を覚えておき、解除でそのまま戻すだけ。
   「音が消えている状態」の正は audioSettings の値そのもの(両方0)なので、
   別に持ったON/OFFとスライダーが食い違うことがない。 */
const MUTE_PREV_KEY = 'aramon_mute_prev_v1';
function audioIsMuted(){ return audioSettings.bgm <= 0.0005 && audioSettings.se <= 0.0005; }
function syncMuteToggle(){
  const btn = document.getElementById('muteAllToggle');
  if(btn) btn.setAttribute('aria-checked', audioIsMuted() ? 'true' : 'false');
}
function toggleMuteAll(){
  if(audioIsMuted()){
    let prev = null;
    try{ prev = JSON.parse(localStorage.getItem(MUTE_PREV_KEY)); }catch(err){}
    // 覚えていない(初回・両方0で保存されていた)ときは既定値へ戻す。無音のままにしない
    audioSettings.bgm = (prev && typeof prev.bgm==='number' && prev.bgm > 0) ? prev.bgm : 0.5;
    audioSettings.se  = (prev && typeof prev.se ==='number' && prev.se  > 0) ? prev.se  : 0.7;
  } else {
    try{ localStorage.setItem(MUTE_PREV_KEY, JSON.stringify({ bgm:audioSettings.bgm, se:audioSettings.se })); }catch(err){}
    audioSettings.bgm = 0; audioSettings.se = 0;
  }
  applyAudioVolumes();
  saveAudioSettings();
  syncAudioSliders();
  syncMuteToggle();
}
document.getElementById('muteAllToggle').addEventListener('click', toggleMuteAll);
/* 同期で音量が入れ替わったとき用の読み直し。**保存の形は audio.js の
   AUDIO_SETTINGS_KEY が正**なので、ここでは同じ形を読んで当てるだけにする。 */
function reloadAudioSettingsFromStorage(){
  let saved = null;
  try{ saved = JSON.parse(localStorage.getItem('aramon_audio_v1')); }catch(err){}
  if(!saved || typeof saved.bgm!=='number' || typeof saved.se!=='number') return;
  audioSettings.bgm = Math.min(1, Math.max(0, saved.bgm));
  audioSettings.se  = Math.min(1, Math.max(0, saved.se));
  applyAudioVolumes();
  syncAudioSliders();
  syncMuteToggle();
}

/* ===== マルチの遅延(RTT)表示(F-10) =====
   表示そのものは render.js が持っている。ここは入口(ON/OFF)だけで、
   **保存も向こう側**(__aramonSetNetHud が localStorage へ書く)。値の正を2か所に持たない。 */
function syncNetHudToggle(){
  const btn = document.getElementById('netHudToggle');
  if(!btn) return;
  /* アカウント同期で保存値が入れ替わっていることがあるので、**保存値のほうを正として
     render.js 側へ入れ直してから**表示を合わせる(向こうは起動時に1回しか読まない)。 */
  if(typeof window.__aramonSetNetHud==='function'){
    let saved = null;
    try{ saved = localStorage.getItem('aramon_net_hud_v1'); }catch(err){}
    if(saved!=null && (saved==='1') !== !!window.__aramonGetNetHud()) window.__aramonSetNetHud(saved==='1');
  }
  const on = (typeof window.__aramonGetNetHud==='function') ? !!window.__aramonGetNetHud() : false;
  btn.setAttribute('aria-checked', on ? 'true' : 'false');
}
document.getElementById('netHudToggle').addEventListener('click', ()=>{
  if(typeof window.__aramonSetNetHud!=='function'){ pushToast('この端末では遅延表示を切り替えられません'); return; }
  window.__aramonSetNetHud(!window.__aramonGetNetHud());
  syncNetHudToggle();
});
syncNetHudToggle();

/* =====================================================================
   バトル操作画面カスタマイズ(HUD配置編集)
   - 各パーツ(ジョイスティック/各ボタン/各フィールド)を#hud基準の割合で保存し、
     次回以降のバトルに反映する。
   - 見た目とタップ判定のズレを防ぐため、判定は各DOM要素自身(=見た目そのもの)で
     行われる前提で「要素そのもの」を動かす。座標は回転(強制横向き)をtoLogicalDeltaで補正。
   ===================================================================== */
// 現在のtransformから拡縮率(scale)を取り出す
function hudElScale(el){
  const st = getComputedStyle(el);
  if(st.transform && st.transform!=='none'){ try{ return new DOMMatrixReadOnly(st.transform).m11 || 1; }catch(e){} }
  return 1;
}
// 位置(left/top)と拡縮(scale)をまとめて適用。scaleは左上基準にして位置の基準点をズラさない。
function hudApplyPosScale(el, left, top, s){
  el.style.left = left+'px'; el.style.top = top+'px';
  el.style.right='auto'; el.style.bottom='auto';
  el.style.transformOrigin = 'top left';
  el.style.transform = (s && Math.abs(s-1)>0.001) ? ('scale('+s+')') : 'none';
}
// 要素の現在の見た目(中央寄せtranslate等)を left/top へ畳み込み、拡縮scaleは保ったまま正規化する
// (ドラッグ開始時のガタつき防止。scaleは左上基準へ統一)
function hudFlattenElement(el){
  const st = getComputedStyle(el);
  let a=1, tx=0, ty=0;
  if(st.transform && st.transform!=='none'){
    try{ const m=new DOMMatrixReadOnly(st.transform); a=m.m11||1; tx=m.m41; ty=m.m42; }catch(e){}
  }
  hudApplyPosScale(el, el.offsetLeft + tx, el.offsetTop + ty, a);
}
// オートラン中ラベルはジョイスティックの真上に追従させる
function hudPositionAutoRunLabel(){
  const label = document.getElementById('autoRunLabel');
  const joy = document.getElementById('joystickBase');
  if(!label || !joy) return;
  const layout = loadHudLayout();
  if(layout.joystickBase && typeof layout.joystickBase.fx==='number'){
    const s = layout.joystickBase.s || 1;
    label.style.left = joy.style.left || (joy.offsetLeft+'px');
    label.style.width = (joy.offsetWidth*s)+'px';
    label.style.top = (joy.offsetTop - 30)+'px';
    label.style.bottom = 'auto';
  } else {
    label.style.left=''; label.style.top=''; label.style.width=''; label.style.bottom='';
  }
}
// 保存済みレイアウト(位置fx,fy＋サイズs)をHUDへ反映(未設定の要素はCSSデフォルトに戻す)
function applyHudLayout(){
  const hud = document.getElementById('hud');
  if(!hud || typeof HUD_DRAGGABLE_IDS==='undefined') return;
  const layout = loadHudLayout();
  const hudW = hud.offsetWidth || 1, hudH = hud.offsetHeight || 1;
  for(const id of HUD_DRAGGABLE_IDS){
    const el = document.getElementById(id);
    if(!el) continue;
    const pos = layout[id];
    if(pos && typeof pos.fx==='number' && typeof pos.fy==='number'){
      const maxX = Math.max(0, hudW - el.offsetWidth), maxY = Math.max(0, hudH - el.offsetHeight);
      hudApplyPosScale(el, clamp(pos.fx*hudW, 0, maxX), clamp(pos.fy*hudH, 0, maxY), pos.s || 1);
    } else {
      el.style.left=''; el.style.top=''; el.style.right=''; el.style.bottom=''; el.style.transform=''; el.style.transformOrigin='';
    }
  }
  hudPositionAutoRunLabel();
}

let hudEditDraft = null;
let hudDrag = null;
let hudSelectedId = null;
// 編集中の選択パーツを更新(枠を強調＋操作パネルに名前表示)
function hudSelect(id){
  hudSelectedId = id;
  for(const k of HUD_DRAGGABLE_IDS){ const el=document.getElementById(k); if(el) el.classList.toggle('hud-selected', k===id); }
  const selEl = document.getElementById('hudCustSel');
  if(selEl) selEl.textContent = id ? (HUD_DRAGGABLE[id]||'パーツ') : '部品を選ぶ';
}
// 選択中パーツのサイズを±調整(0.6〜2.0倍)。当たり判定もscaleで一緒に拡縮されるためズレない。
function hudResizeSelected(delta){
  if(!hudSelectedId) return;
  const el = document.getElementById(hudSelectedId);
  if(!el) return;
  const hud = document.getElementById('hud');
  const hudW = hud.offsetWidth||1, hudH = hud.offsetHeight||1;
  const ns = clamp(Math.round((hudElScale(el)+delta)*100)/100, 0.6, 2.0);
  el.style.transformOrigin='top left';
  el.style.transform = (Math.abs(ns-1)>0.001) ? ('scale('+ns+')') : 'none';
  if(hudEditDraft){
    const d = hudEditDraft[hudSelectedId] || {};
    if(typeof d.fx!=='number') d.fx = el.offsetLeft/hudW;
    if(typeof d.fy!=='number') d.fy = el.offsetTop/hudH;
    d.s = ns; hudEditDraft[hudSelectedId] = d;
  }
  if(hudSelectedId==='joystickBase') hudPositionAutoRunLabel();
}
function enterHudCustomize(){
  if(game.started) return; // バトル中は不可(トップ画面から入る)
  hudEditDraft = JSON.parse(JSON.stringify(loadHudLayout()));
  applyHudLayout();
  showTrainCardSample(true);   // 普段は隠れているカードを見本として出す(大きさ・位置を決めるため)
  document.getElementById('pingBtn').classList.remove('hidden'); // ピンも普段は非表示なので編集中だけ見本を出す
  document.getElementById('startScreen').classList.add('hidden');
  document.documentElement.classList.add('hud-editing');
  document.getElementById('hudCustomizeBar').classList.remove('hidden');
  // 各対象を left/top へ正規化(scaleは保持)し、ドラッグ可能マーク＆ラベルを付与
  for(const id of HUD_DRAGGABLE_IDS){
    const el = document.getElementById(id);
    if(!el) continue;
    hudFlattenElement(el);
    el.dataset.hudDrag = '1';
    el.dataset.hudLabel = HUD_DRAGGABLE[id] || '';
  }
  hudSelect(null);
}
function exitHudCustomize(save){
  if(save && hudEditDraft) saveHudLayout(hudEditDraft);
  showTrainCardSample(false);
  document.getElementById('pingBtn').classList.add('hidden'); // 見本を消す(実際の表示可否は次のupdateHUDが判定)
  hudEditDraft = null; hudDrag = null;
  document.documentElement.classList.remove('hud-editing');
  document.getElementById('hudCustomizeBar').classList.add('hidden');
  for(const id of HUD_DRAGGABLE_IDS){
    const el = document.getElementById(id);
    if(el){ delete el.dataset.hudDrag; delete el.dataset.hudLabel; el.classList.remove('hud-dragging'); el.classList.remove('hud-selected'); }
  }
  hudSelectedId = null;
  applyHudLayout(); // 保存後(またはキャンセルで元に戻して)反映
  document.getElementById('startScreen').classList.remove('hidden');
}
function resetHudCustomize(){
  hudEditDraft = {};
  for(const id of HUD_DRAGGABLE_IDS){
    const el = document.getElementById(id);
    if(el){ el.style.left=''; el.style.top=''; el.style.right=''; el.style.bottom=''; el.style.transform=''; el.style.transformOrigin=''; }
  }
  // 反映(CSSデフォルト)後、続けて編集できるよう再度フラット化
  for(const id of HUD_DRAGGABLE_IDS){ const el=document.getElementById(id); if(el) hudFlattenElement(el); }
  hudSelect(null);
  hudPositionAutoRunLabel();
}
// ドラッグ: captureで最初に拾い、ゲーム側のジョイスティック等のハンドラより先に処理する
document.addEventListener('pointerdown', (e)=>{
  if(!document.documentElement.classList.contains('hud-editing')) return;
  const el = e.target.closest('[data-hud-drag]');
  if(!el) return;
  e.preventDefault(); e.stopPropagation();
  hudSelect(el.id); // 触れたパーツを選択(サイズ調整の対象になる)
  const hud = document.getElementById('hud');
  const s = hudElScale(el);
  hudDrag = { el, pid:e.pointerId, sx:e.clientX, sy:e.clientY,
    startLeft:el.offsetLeft, startTop:el.offsetTop,
    hudW:hud.offsetWidth||1, hudH:hud.offsetHeight||1,
    w:el.offsetWidth*s, h:el.offsetHeight*s }; // 論理サイズ(拡縮込み)で画面内クランプ
  try{ el.setPointerCapture(e.pointerId); }catch(_){}
  el.classList.add('hud-dragging');
}, true);
window.addEventListener('pointermove', (e)=>{
  if(!hudDrag || e.pointerId!==hudDrag.pid) return;
  const ld = toLogicalDelta(e.clientX-hudDrag.sx, e.clientY-hudDrag.sy);
  const nl = clamp(hudDrag.startLeft+ld.x, 0, Math.max(0, hudDrag.hudW-hudDrag.w));
  const nt = clamp(hudDrag.startTop +ld.y, 0, Math.max(0, hudDrag.hudH-hudDrag.h));
  // 位置のみ更新(transform=scaleはそのまま維持)
  hudDrag.el.style.left=nl+'px'; hudDrag.el.style.top=nt+'px';
  hudDrag.el.style.right='auto'; hudDrag.el.style.bottom='auto';
  if(hudDrag.el.id==='joystickBase') hudPositionAutoRunLabel();
});
function hudDragEnd(e){
  if(!hudDrag || (e && e.pointerId!==hudDrag.pid)) return;
  const el = hudDrag.el;
  el.classList.remove('hud-dragging');
  if(hudEditDraft) hudEditDraft[el.id] = { fx: el.offsetLeft/hudDrag.hudW, fy: el.offsetTop/hudDrag.hudH, s: hudElScale(el) };
  hudDrag = null;
}
window.addEventListener('pointerup', hudDragEnd);
window.addEventListener('pointercancel', hudDragEnd);
document.getElementById('openHudCustomizeBtn').addEventListener('click', enterHudCustomize);
document.getElementById('hudCustSaveBtn').addEventListener('click', ()=>exitHudCustomize(true));
document.getElementById('hudCustCancelBtn').addEventListener('click', ()=>exitHudCustomize(false));
document.getElementById('hudCustResetBtn').addEventListener('click', resetHudCustomize);
document.getElementById('hudCustSizeUp').addEventListener('click', ()=>hudResizeSelected(+0.1));
document.getElementById('hudCustSizeDown').addEventListener('click', ()=>hudResizeSelected(-0.1));
applyHudLayout(); // 起動時に反映
document.getElementById('bgmVolSlider').addEventListener('input', (e)=>{
  audioSettings.bgm = (+e.target.value)/100;
  document.getElementById('bgmVolVal').textContent = e.target.value;
  applyAudioVolumes();
});
document.getElementById('bgmVolSlider').addEventListener('change', ()=>saveAudioSettings());
document.getElementById('seVolSlider').addEventListener('input', (e)=>{
  audioSettings.se = (+e.target.value)/100;
  document.getElementById('seVolVal').textContent = e.target.value;
  applyAudioVolumes();
});
document.getElementById('seVolSlider').addEventListener('change', ()=>{ saveAudioSettings(); playSe('pickup'); }); // 音量確認用に試し鳴らし
// ±ボタンで1ずつ調整
function nudgeVolume(key, delta){
  const v = Math.min(100, Math.max(0, Math.round(audioSettings[key]*100) + delta));
  audioSettings[key] = v/100;
  applyAudioVolumes();
  saveAudioSettings();
  syncAudioSliders();
}
document.getElementById('bgmVolMinus').addEventListener('click', ()=>nudgeVolume('bgm', -1));
document.getElementById('bgmVolPlus').addEventListener('click', ()=>nudgeVolume('bgm', +1));
document.getElementById('seVolMinus').addEventListener('click', ()=>nudgeVolume('se', -1));
document.getElementById('seVolPlus').addEventListener('click', ()=>nudgeVolume('se', +1));

/* ===== 共通の確認ダイアログ =====
   alert / confirm はPWAで見た目も文言も変えられず、強制横向きのときに向きも合わないので使わない。
   **枠はマスモン削除の確認(#mastermonDeleteConfirm)をそのまま使い回す。**
   新しいオーバーレイを足すとスクロールロックの除外3か所(render.jsのtouchmove /
   input.jsのtouchendとdblclick)へのID追加が要るので、すでに通っている枠を共用するほうが事故が少ない。
   ボタンのラベルと「はい」の色だけ呼び出し側から差し替える。 */
let confirmDialogOnYes = null;
let confirmDialogOnNo = null;
function showConfirmDialog(opt){
  const o = opt || {};
  const box = document.getElementById('mastermonDeleteConfirm');
  const yesBtn = document.getElementById('mastermonDeleteYesBtn');
  const noBtn  = document.getElementById('mastermonDeleteNoBtn');
  const textEl = document.getElementById('mastermonDeleteText');
  if(!box || !yesBtn || !noBtn){ if(o.onYes) o.onYes(); return; }  // 枠が無い環境では操作を止めない
  confirmDialogOnYes = o.onYes || null;
  confirmDialogOnNo  = o.onNo  || null;
  if(textEl) textEl.textContent = o.text || '';
  yesBtn.textContent = o.yes || 'はい';
  noBtn.textContent  = o.no  || 'いいえ';
  /* 取り消しのつかない操作(削除・上書き)は赤のまま。そうでないもの(更新の適用など)は
     他の主ボタンと同じ既定色へ戻す。CSSはID指定(#mastermonDeleteYesBtn)で赤なので、
     赤にしないときだけインラインで打ち消す(style.cssに新しい規則を足さないため)。 */
  const danger = (o.danger !== false);
  yesBtn.style.background = danger ? '' : 'var(--amber)';
  yesBtn.style.color      = danger ? '' : '#1a1306';
  box.classList.remove('hidden');
}
function closeConfirmDialog(){
  confirmDialogOnYes = null;
  confirmDialogOnNo = null;
  const box = document.getElementById('mastermonDeleteConfirm');
  if(box) box.classList.add('hidden');
}

/* ===== アプリの新版が出たときの扱い =====
   **画面には何も出さない。プレイヤーに何も押させない。**
   タイトル画面の読み込み中に index.html 側が黙って入れ替える(元からの設計)。
   一時はロビーに「🔄 更新」タイルを出したが、押させる手間・画面のズレ・
   更新が無いのに出る誤報を生んだので撤去した(2026-08-23)。 */

// ===== プレイヤーアカウント(名前+パスコードでログイン・サーバー同期) =====
const ACCOUNT_CRED_KEY = 'aramon_account_v1';        // 自動ログイン用の認証情報
const ACCOUNT_LOCAL_TS_KEY = 'aramon_account_ts_v1'; // ローカルデータの最終更新時刻
// サーバーに同期するlocalStorageキー(音量などの端末固有設定は同期しない)。
// ※このコードはPLAYER_NAME_KEY等の宣言より前に実行されるため、キー名は文字列で直接指定する
const ACCOUNT_SYNC_KEYS = ['aramon_mastermons_v1','aramon_local_stats_v1','aramon_player_name_v1','aramon_wallet_v1','aramon_bag_v1','aramon_skins_v1','aramon_catalogs_v1','aramon_gachacount_v1','aramon_promo_skingacha_v1','aramon_promo_rockssr_v1','aramon_titles_v1','aramon_daily_v1','aramon_season_v1','aramon_raid_v1','aramon_raidgachacount_v1','aramon_expedition_v1','aramon_rank_v1','aramon_challenge_v1',
  /* チュートリアルの無料10連を受け取り済みか。**進捗(aramon_tutorial_v1)は端末ごとなので同期しないが、
     こちらは同期する。** ホーム画面に追加するとiOSではlocalStorageが別扱いになり、チュートリアルが
     もう一度出る。そのときに無料10連まで二度もらえてしまうのを防ぐ。 */
  'aramon_tutorial_gift_v1',
  // プレイヤー累計ミッション(ミッション「累計」タブ最上部)の受け取り状況
  'aramon_acct_missions_v1',
  // 探検モードの保管(持ち帰ったボス素材など。data.js の EXPLORE_STASH_STORAGE_KEY)
  'aramon_explore_stash_v1',
  // 探検モードの装備(工房で作った物と着けている物。data.js の EXPLORE_GEAR_STORAGE_KEY)
  'aramon_explore_gear_v1',
  // 探検モードの依頼・AR・狩りの証・図鑑の記録(explore_hunt.js の EXPLORE_HUNT_KEY)
  'aramon_explore_hunt_v1',
  /* ===== ここから設定系(2026-08-23に追加) =====
     「機種変してログインしたら、感度も音量も全部やり直しになった」への対応。
     **入れる基準は「画面の大きさに関係しない好みか」**。関係しないものだけ入れる。
       ・視点設定(視野角・左右/上下の感度・FIREを滑らせて視点)…… 手の慣れの話
       ・視点上下反転 …………………………………………………… 同上
       ・バトル中の文字を大きくする ……………………………… 目の話(端末ではなく人に付く)
       ・音量 ………………………………………………………………… 好みの話
       ・マルチの遅延表示 ………………………………………………… 好みの話
       ・ロビーの前回の選択(マップ/モード/参戦モンスター) … 復元は存在チェック付きなので
         別端末の値が来ても壊れない(消したマスモンや終わったレイドは黙って既定へ落ちる)
     **入れないもの**: 画質(aramon_perf_v1=開発用)・チュートリアル進捗・更新履歴の既読・
     告知の表示済み(どれも端末ごとの状態)。HUD配置は下の LOCAL_WINS で別扱いにする。 */
    
    ];
/* 【設定はアカウントに同期しない】感度・HUD配置・音量などは**端末ごとの好み**。
   同期すると画面の大きさが違う端末どうしで黙って上書きし合い、しかも原因が分からない
   (HUDの大きさは固定pxへの倍率なので、タブレットの配置がスマホでは画面の半分を覆う)。
   機種変のやり直しより「知らないうちに壊れる」ほうが直しにくいので、同期しない。 */
const accountState = { loggedIn:false, name:null, key:null, pass:null, syncTimer:null,
  secure:false,       // 新しいルールが効いているか(firebase.js の __aramonOpenAccount が返す)
  changingPass:false, // アカウント画面が「パスコードを変更」の表示か
};

function loadAccountCreds(){ try{ return JSON.parse(localStorage.getItem(ACCOUNT_CRED_KEY)); }catch(err){ return null; } }
function saveAccountCreds(c){ try{ localStorage.setItem(ACCOUNT_CRED_KEY, JSON.stringify(c)); }catch(err){} }

function collectAccountData(){
  const out = {};
  for(const k of ACCOUNT_SYNC_KEYS){
    const v = localStorage.getItem(k);
    if(v!=null) out[k] = v;
  }
  return out;
}
function applyAccountData(d){
  if(!d) return;
  for(const k of ACCOUNT_SYNC_KEYS){
    if(d[k]!=null){ try{ localStorage.setItem(k, d[k]); }catch(err){} }
  }
  const savedName = localStorage.getItem('aramon_player_name_v1');
  if(savedName!=null) document.getElementById('playerNameInput').value = savedName;
  renderSelectorCards();
  updateAccountBar();
  // あゆみの記録遡り②ログイン等でデータが丸ごと入れ替わった直後(古いrecが入ってきても復元する)
  if(typeof backfillMastermonRecs==='function') backfillMastermonRecs();
}
// ローカルデータが更新された時に呼ばれる。ログイン中ならデバウンスしてサーバーへ送信
function accountMarkDirty(){
  try{ localStorage.setItem(ACCOUNT_LOCAL_TS_KEY, String(Date.now())); }catch(err){}
  updateAccountBar();
  if(!accountState.loggedIn) return;
  clearTimeout(accountState.syncTimer);
  accountState.syncTimer = setTimeout(accountSyncNow, 3000);
}
async function accountSyncNow(){
  if(!accountState.loggedIn || !window.__aramonUpdateAccountData) return;
  try{ await window.__aramonUpdateAccountData(accountState.key, collectAccountData()); }catch(err){}
}
function updateAccountBar(){
  const w = loadWallet();
  /* 上部ヘッダー: アカウント名・ゴールド・ダイヤ。
     【ここに項目を増やさない】横幅が決まっているので、増やすと名前が「お…」のように
     省略される(モン晶と段位を並べて実機で発生・2026-08-15)。
     ・段位 → ロビーの #lobbyRankPanel に大きく出ている
     ・モン晶 → ショップの💠交換タブとガチャ画面のヘッダーで見せる
     どちらも他に置き場があるので、ヘッダーでは持たない。 */
  document.getElementById('headerAccountName').textContent = accountState.loggedIn ? accountState.name : 'ゲスト';
  document.getElementById('headerGold').textContent = `🪙 ${w.gold}`;
  document.getElementById('headerDia').textContent = `💎 ${w.dia}`;
  // アカウントボタンはマイページの中に常設。文言だけログイン状態で切り替える
  const btn = document.getElementById('accountLoginBtn');
  const label = btn.querySelector('.lobby-menu-text b');
  if(label) label.textContent = accountState.loggedIn ? 'アカウント' : 'ログイン / アカウント作成';
  btn.classList.toggle('logged-in', accountState.loggedIn);
  // ログイン中はランキング表示名の入力欄を隠す(アカウント名を表示名として使う)
  document.getElementById('playerNameLabel').classList.toggle('hidden', accountState.loggedIn);
  document.getElementById('playerNameInput').classList.toggle('hidden', accountState.loggedIn);
  if(typeof updateHeaderTitle==='function') updateHeaderTitle();
  updateLobbyRankPanel();
}
/* マイページ。左=自分の札(いま連れている子と段位) / 右=アカウント・記録・るすばん */
function renderMyPage(){
  const card = document.getElementById('myPageCard'), p = rankView(loadRank().rp), el = game.selectedElement || 'suezo';
  const all = Object.values(loadLocalStats() || {}).filter(x=> x && typeof x === 'object'), sum = k=> all.reduce((n, x)=> n + (x[k]||0), 0);
  const me = rankMyIdentity(), unread = ghostNewsUnreadCount();
  card.style.setProperty('--myr-c', p.cur.color);
  card.innerHTML = `<div class="myp-name">${rankEscape(me ? me.name : RANK_DEFAULT_NAME)}</div>
    <div class="myp-mon">${monShotImgTag(el, getEquippedSkin(el) || null)}</div>
    <div class="myp-rank">${p.emblem(46)}<b>${p.label}</b><em>${Math.round(loadRank().rp)} RP</em><i><u style="width:${Math.round(p.pct*100)}%"></u></i></div>`;
  document.getElementById('myPageAccountNote').textContent = accountState.loggedIn
    ? `「${accountState.name}」で保存しています。パスコードの変更やログアウトもここから`
    : 'いまの記録はこの端末の中だけにあります。消えないように保存しましょう';
  document.getElementById('myPageStatsNote').textContent = sum('totalMatches') ? `${sum('totalMatches')}試合・${sum('totalWins')}勝・${sum('totalKills')}撃破` : 'まだ試合の記録はありません';
  document.getElementById('myPageGhostNote').textContent = unread ? `新しい報告が${unread}件` : accountState.loggedIn ? '留守のあいだの活躍を見る' : 'ログインすると届きます';
  fillMonShots(0);
}
/* 画面に出すための段位のまとめ(rankProgress に、名前・次までの残り・紋章を足したもの) */
function rankView(rp){
  const p = rankProgress(rp);
  return { ...p, rp:Math.round(rp||0), left:p.nextNeed, emblem:(size, o)=> rankEmblemHtml(p.cur.id, { div:p.div, size, ...(o||{}) }) };
}
/* ロビー右上の段位パネル。**RPが動く経路は updateAccountBar しかない**
   (rankOnMatchEnd が必ず呼ぶ)ので、ここへぶら下げれば更新漏れが起きない。 */
function updateLobbyRankPanel(){
  if(typeof updateChallengeEntry === 'function') updateChallengeEntry();   // 挑戦のタイルと無料ガチャの印
  const panel = document.getElementById('lobbyRankPanel');
  if(!panel || typeof rankProgress!=='function') return;
  const rp = loadRank().rp;
  const p = rankView(rp);
  panel.style.setProperty('--rank-color', p.cur.color);
  document.getElementById('lobbyRankIcon').innerHTML = p.emblem('100%', { small:false });
  document.getElementById('lobbyRankName').textContent = p.label;
  document.getElementById('lobbyRankRp').innerHTML = `${Math.round(rp)}<em>RP</em>`;
  document.getElementById('lobbyRankFill').style.width = `${Math.round(p.pct*100)}%`;
  document.getElementById('lobbyRankNext').textContent = p.nextLabel
    ? `${p.nextLabel} まで あと ${p.left} RP`
    : '最高段位に到達しています';
}
/* 新しいシーズンで最初にロビーへ来たとき、前の段位からどこへ下がって始まるかを1回だけ見せる */
const RANK_CARRY_SEEN_KEY = 'aramon_rank_carry_seen_v1';
// ロビーの札は1枚ずつ: 引き継ぎの段位 → おかえり
function showLobbyCards(){ if(!showRankCarry()) showComebackCard(); }
function showRankCarry(){
  const r = loadRank();
  if(!r.from || r.from === RANKS[0].id || (typeof tutorialBlocksPopups === 'function' && tutorialBlocksPopups())) return false;
  try{ if(localStorage.getItem(RANK_CARRY_SEEN_KEY) === SEASON_ID) return false; localStorage.setItem(RANK_CARRY_SEEN_KEY, SEASON_ID); }catch(err){ return false; }
  const from = RANKS.find(x=> x.id === r.from), v = rankView(r.rp);
  const one = (cap, id, div, name, color, frame)=> `<div class="rkc-one"><small>${cap}</small>${rankEmblemHtml(id, { div, size:'var(--rkc-emb)', small:false, frame })}<b style="color:${color}">${name}</b></div>`;
  document.getElementById('rankCarryBody').innerHTML = one('前のシーズン', from.id, 0, from.name, from.color, false) + '<i class="rkc-arrow"></i>' + one('ここから始まる', v.cur.id, v.div, v.label, v.cur.color);
  lobbyOpenOverlay('rankCarryPopup');
  return true;
}
/* 段位の説明と報酬の画面。数字はすべて data.js の表と計算から読む(ここに数字を書かない)。
   新しい規則の前(RANK_V2=false)も、参加RPと報酬は予告として出す */
function openRankInfo(){ renderRankInfo(); lobbyOpenOverlay('rankInfoOverlay'); }
function renderRankInfo(){
  const r = loadRank(), v = rankView(r.rp), shieldMax = RANK_V2 ? RANK_SHIELD_MAX : 0, d = new Date(RANK_V2_START + 'T00:00');
  const best = RANKS.find(x=> x.id === r.best) || RANKS[0], now = RANKS.indexOf(v.cur);
  document.getElementById('rankInfoNote').textContent = RANK_V2 ? '段位が落ちる試合は、守りの盾が1枚ずつ守ります。ソロはRPの増減が半分です。上の段位ほど相手の判断が速くなり、走る先を読んで撃ってきます。向きを変えるとかわせます' : `参加RPと報酬は、${d.getMonth()+1}/${d.getDate()}の新しいシーズンから始まります`;
  const me = document.getElementById('rankInfoMe'); me.style.setProperty('--rank-color', v.cur.color);
  me.innerHTML = `<div class="rki-emb">${v.emblem('100%', { small:false })}</div>
    <div class="rki-name">${v.label}</div><div class="rki-rp">${v.rp.toLocaleString()}<em>RP</em></div>
    <div class="lrp-track"><div class="lrp-fill" style="width:${Math.round(v.pct*100)}%"></div></div>
    <div class="rki-next">${v.nextLabel ? `${v.nextLabel} まで あと ${v.left} RP` : '最高段位に到達しています'}</div>
    ${shieldMax ? `<div class="rki-shield"><span>守りの盾</span>${Array.from({ length:shieldMax }, (_, i)=> `<i class="${i < r.shield ? 'on' : ''}"></i>`).join('')}</div>` : ''}
    <div class="rki-best">これまでの最高 ${rankEmblemHtml(best.id, { size:20, frame:false })}<b style="color:${best.color}">${best.name}</b></div>`;
  document.getElementById('rankInfoList').innerHTML = RANKS.map((k, i)=>{
    const rew = (k.reward || []).flatMap(rewardParts), rp = k.rp, got = r.got && r.got[k.id];
    return `<div class="rki-cell${i === now ? ' is-now' : ''}${i <= now ? ' is-got' : ''}" style="--rank-color:${k.color}">
      ${rankEmblemHtml(k.id, { size:'var(--rki-emb)', small:false })}
      <div class="rki-cell-name">${k.name}</div><div class="rki-cell-rp">${rp.toLocaleString()} RP〜</div>
      <div class="rki-cell-entry">${k.entry ? `参加 −${k.entry} RP` : '参加RPなし'}</div>
      <div class="rki-cell-rew${got ? ' is-done' : ''}">${got ? '<em>受取済</em>' : ''}${rew.map(t=> `<span>${t}</span>`).join('')}</div>${i === now ? '<em class="rki-here">いまここ</em>' : ''}</div>`;
  }).join('');
}
document.getElementById('lobbyRankPanel').addEventListener('click', openRankInfo);
document.getElementById('rankCarryOkBtn').addEventListener('click', ()=>{ lobbyCloseOverlay('rankCarryPopup'); showComebackCard(); });
document.getElementById('rankCarryInfoBtn').addEventListener('click', ()=>{ lobbyCloseOverlay('rankCarryPopup'); openRankInfo(); });
document.getElementById('closeRankInfoBtn').addEventListener('click', ()=> lobbyCloseOverlay('rankInfoOverlay'));
// アカウント名をランキング表示名として反映する(入力欄は非表示でも値は参照される)
function applyAccountNameAsDisplayName(name){
  document.getElementById('playerNameInput').value = name;
  try{ localStorage.setItem('aramon_player_name_v1', name); }catch(err){}
}
function accountShowMsg(text, ok){
  const el = document.getElementById('accountMsg');
  el.textContent = text;
  el.classList.toggle('ok', !!ok);
  el.classList.remove('hidden');
}
/* アカウント画面の2つの顔(ログイン / パスコードの変更)の切替。
   変更は secure(新しいルールが効いている)ときだけ出す。 */
function accountSetMode(changing){
  accountState.changingPass = !!changing;
  const passEl = document.getElementById('accountPassInput');
  const label = changing ? '新しいパスコード(4〜8桁の数字)' : 'パスコード(4〜8桁の数字)';
  passEl.value = '';
  passEl.placeholder = label;
  passEl.dataset.kbTitle = label;
  document.getElementById('accountNameInput').classList.toggle('hidden', accountState.changingPass);
  document.getElementById('accountNote').textContent = changing
    ? `「${accountState.name}」のパスコードを変えます。6桁以上がおすすめです。ほかの端末では、新しいパスコードでログインし直しになります。`
    : accountState.loggedIn ? `「${accountState.name}」でログイン中です。別のアカウントに入るときは、名前とパスコードを入れてください。`
    : ACCOUNT_NOTE_LOGIN;
  document.getElementById('accountSubmitBtn').textContent = changing ? '変更する' : 'ログイン / 新規作成';
  document.getElementById('accountLogoutBtn').classList.toggle('hidden', changing || !accountState.loggedIn);
  document.getElementById('accountChangePassBtn').classList.toggle('hidden', changing || !accountState.loggedIn || !accountState.secure);
  document.getElementById('accountMsg').classList.add('hidden');
}
const ACCOUNT_NOTE_LOGIN = document.getElementById('accountNote').textContent;
function openAccountOverlay(changing){
  document.getElementById('accountNameInput').value = accountState.name || document.getElementById('playerNameInput').value.trim();
  accountSetMode(changing);
  document.getElementById('accountOverlay').classList.remove('hidden');
}
document.getElementById('accountLoginBtn').addEventListener('click', ()=> openAccountOverlay(false));
document.getElementById('accountChangePassBtn').addEventListener('click', ()=> accountSetMode(true));
async function accountSubmitNewPass(pass){
  if(pass === accountState.pass){ accountShowMsg('今と同じパスコードです。別の数字にしてください'); return; }
  accountShowMsg('変更中…', true);
  try{
    await window.__aramonChangeAccountPass(accountState.key, pass);
    accountState.pass = pass;
    saveAccountCreds({ name: accountState.name, key: accountState.key, pass });
    accountSetMode(false);
    accountShowMsg('パスコードを変更しました。忘れないように控えておいてください', true);
  }catch(err){
    accountShowMsg('変更できませんでした。電波の良いところでもう一度お試しください');
  }
}
/* 以前からのパスコード(ver が無い)を使っている人へ、変更をすすめる。
   起動のたびに1回だけ。試合中やチュートリアル中には割り込まない。 */
let accountPassNoticeShown = false;
function accountSuggestNewPass(acc){
  if(accountPassNoticeShown || !accountState.secure || acc.ver) return;
  if((game.started && !game.over) || (typeof tutorialBlocksPopups==='function' && tutorialBlocksPopups())) return;
  accountPassNoticeShown = true;
  showConfirmDialog({
    text:'パスコードの守りを強くしました。安全のため、新しいパスコードに変えてください。',
    yes:'変更する', no:'あとで', danger:false,
    onYes:()=> openAccountOverlay(true),
  });
}
document.getElementById('accountCancelBtn').addEventListener('click', ()=>{
  document.getElementById('accountOverlay').classList.add('hidden');
});
function accountDoLogout(){
  accountState.loggedIn = false; accountState.name = null; accountState.key = null; accountState.pass = null;
  accountState.secure = false;
  try{ localStorage.removeItem(ACCOUNT_CRED_KEY); }catch(err){}
  document.getElementById('accountOverlay').classList.add('hidden');
  updateAccountBar();
  pushToast('ログアウトしました');
}
/* ログアウトは1タップで済ませない。**押し間違えると次のログインにパスコードが要る**
   (忘れると戻せない)ので、必ず1枚はさむ。この端末のデータ自体は消えないこともここで伝える。 */
document.getElementById('accountLogoutBtn').addEventListener('click', ()=>{
  const who = accountState.name ? `「${accountState.name}」` : 'このアカウント';
  showConfirmDialog({
    text:`${who}からログアウトします。この端末のデータはそのまま残りますが、次に入るときはパスコードが必要です。`,
    yes:'ログアウト', no:'やめる',
    onYes:accountDoLogout,
  });
});
/* この端末に残っている進行データの中身。**消える物を数字で見せるため**に使う。
   何も無い端末(新規)では null を返し、確認をはさまない。 */
function localProgressSummary(){
  let mm = 0, matches = 0;
  try{ mm = Object.keys(loadMastermons() || {}).length; }catch(err){}
  try{
    const s = loadLocalStats();
    if(s) matches = ((s.solo && s.solo.totalMatches) || 0) + ((s.multi && s.multi.totalMatches) || 0);
  }catch(err){}
  const w = (typeof loadWallet==='function') ? loadWallet() : { gold:0, dia:0 };
  if(!mm && !matches && !w.gold && !w.dia) return null;
  return `マスモン${mm}体・${matches}戦・🪙${w.gold}・💎${w.dia}`;
}
/* 既存アカウントへのログイン本体。applyAccountData が ACCOUNT_SYNC_KEYS を丸ごと
   置き換えるので、**呼ぶ前に確認を取る**(呼び出し側の accountSubmitBtn を参照)。 */
function accountFinishLogin(acc, key, pass, secure){
  accountState.secure = !!secure;
  accountState.loggedIn = true; accountState.name = acc.name; accountState.key = key; accountState.pass = pass;
  saveAccountCreds({ name: acc.name, key, pass });
  applyAccountData(acc.data);
  applyAccountNameAsDisplayName(acc.name);
  updateAccountBar();
  accountShowMsg('ログインしました！', true);
  pushToast(`おかえりなさい、${acc.name}！`);
  /* **既存アカウントへのログインはローカルのデータがサーバーの内容で置き換わる**
     (applyAccountData)。チュートリアルの途中なら、そこまでの分は消えているので終わりにする。 */
  if(typeof tutorialOnAccount==='function') tutorialOnAccount('login');
  promoOryouResetIfNeeded(acc.name);
  maybeShowLoginPromos();
  accountSuggestNewPass(acc);
}
document.getElementById('accountSubmitBtn').addEventListener('click', async ()=>{
  const name = document.getElementById('accountNameInput').value.trim();
  const pass = document.getElementById('accountPassInput').value.trim();
  if(!accountState.changingPass && !name){ accountShowMsg('プレイヤー名を入力してください'); return; }
  if(!/^\d{4,8}$/.test(pass)){ accountShowMsg('パスコードは4〜8桁の数字で入力してください'); return; }
  if(!window.__aramonOpenAccount){ accountShowMsg('通信の準備中です。少し待ってからもう一度お試しください'); return; }
  if(accountState.changingPass){ await accountSubmitNewPass(pass); return; }
  const key = window.__aramonAccountKey(name);
  accountShowMsg('確認中…', true);
  try{
    const res = await window.__aramonOpenAccount(key, pass);
    const acc = res.acc;
    if(res.status==='wait'){
      const min = Math.ceil(res.waitMs/60000);
      accountShowMsg(res.waitMs<=5000 ? '少し待ってからもう一度お試しください'
        : `パスコードの間違いが続いたため、このアカウントは一時的にログインできません。約${min}分後にもう一度お試しください`);
    } else if(res.status==='none'){
      // 新規作成: 現在のローカルデータをサーバーに保存
      // 名前入力欄もアカウント名に合わせておく(ランキング表示名と一致させる)
      document.getElementById('playerNameInput').value = name;
      try{ localStorage.setItem('aramon_player_name_v1', name); }catch(err){}
      const made = await window.__aramonCreateAccount(key, {
        name, pass, createdAt: Date.now(), updatedAt: Date.now(), data: collectAccountData(),
      });
      accountState.loggedIn = true; accountState.name = name; accountState.key = key; accountState.pass = pass;
      accountState.secure = !!(made && made.secure);
      saveAccountCreds({ name, key, pass });
      updateAccountBar();
      accountShowMsg('アカウントを作成しました！今後は自動でログインします', true);
      pushToast(`ようこそ、${name}！`);
      if(typeof tutorialOnAccount==='function') tutorialOnAccount('create');
      promoOryouResetIfNeeded(name);
      maybeShowLoginPromos();
    } else if(res.status==='ok'){
      /* ログイン: サーバーのデータを取り込む(=この端末のデータは全部置き換わる)。
         **黙って上書きしない。** ゲストで遊んだ端末から家族のアカウントに入っただけで
         マスモン・通貨・スキンが消えるので、消える中身を数字で見せて必ず確認する。 */
      const local = localProgressSummary();
      if(local){
        accountShowMsg('この端末のデータが消えます。確認してください');
        showConfirmDialog({
          text:`この端末のデータ(${local})は消えて、「${acc.name}」の内容に置き換わります。ログインしますか？`,
          yes:'ログインする', no:'やめる',
          onYes:()=>{ accountFinishLogin(acc, key, pass, res.secure); },
          onNo:()=>{ accountShowMsg('ログインをやめました。この端末のデータはそのままです'); },
        });
        return;
      }
      accountFinishLogin(acc, key, pass, res.secure);
    } else {
      // 名前の重複検知: 別人のアカウントが存在する
      accountShowMsg('この名前は既に使われています。別の名前に変えるか、心当たりがあれば正しいパスコードを入力してください');
    }
  }catch(err){
    accountShowMsg('通信に失敗しました。電波の良いところでもう一度お試しください');
  }
});
// 自動ログイン: 保存済みの認証情報でサーバーと同期(Firebase読み込み完了までリトライ)
// アプリ更新(controllerchangeでのリロード)直後はfirebase.js(module)やCDNの読み込みが
// 遅れることがあるため、リトライ回数を十分に確保する。
(function accountAutoLogin(){
  const creds = loadAccountCreds();
  if(!creds || !creds.key) return;
  // 認証情報がある時点で、通信完了前でもログイン済みとしてUIを更新しておく
  // (これをしないと、データ取得が遅い/失敗したときにログアウト状態に見えてしまう)
  accountState.loggedIn = true; accountState.name = creds.name; accountState.key = creds.key; accountState.pass = creds.pass;
  applyAccountNameAsDisplayName(creds.name);
  updateAccountBar();
  let tries = 0;
  const attempt = async ()=>{
    if(!window.__aramonOpenAccount){
      if(++tries < 240) setTimeout(attempt, 500); // 最大約2分リトライ
      return;
    }
    try{
      const res = await window.__aramonOpenAccount(creds.key, creds.pass);
      if(accountState.key !== creds.key) return;   // 待っている間にログアウト/別アカウントへ入った
      // ほかの端末の照合と重なっただけなら、少し待ってやり直す
      if(res.status==='wait' && res.waitMs<=5000 && ++tries<240){ setTimeout(attempt, res.waitMs+500); return; }
      const acc = res.acc;
      if(res.status==='ok'){
        accountState.secure = res.secure;
        accountState.name = acc.name;
        const localTs = +(localStorage.getItem(ACCOUNT_LOCAL_TS_KEY)||0);
        if((acc.updatedAt||0) >= localTs){
          try{ applyAccountData(acc.data); }catch(e){} // サーバーの方が新しい→取り込む(失敗してもログイン状態は維持)
        } else {
          accountMarkDirty(); // ローカルの方が新しい(オフラインでプレイ等)→サーバーへ送る
        }
        applyAccountNameAsDisplayName(acc.name);
        updateAccountBar();
        promoOryouResetIfNeeded(acc.name);
        maybeShowLoginPromos();   // 記念ダイヤの付与と告知(未読のものだけ・1回に1枚)
        accountSuggestNewPass(acc);
      } else if(res.status==='wrong'){
        // パスコードが変更された等でサーバーと不一致→ログイン解除
        accountState.loggedIn = false; accountState.key = null; accountState.pass = null;
        updateAccountBar();
        pushToast('パスコードが変わりました。もう一度ログインしてください');
      }
      // acc が取得できなかった(通信失敗・一時的にnull・照合の待ち時間中)場合は、端末の認証情報を信じてログイン状態を維持
    }catch(err){}
  };
  attempt();
})();

// ===== バッグ =====
let bagSelectedItem = null; // 説明フィールドに表示中のアイテムキー
/* バッグの3つの欄(アイテム・マスモン一覧・称号)に見えるスクロールバーを出す。
   attachVisibleScrollbarは2度目以降は描き直すだけなので、中身を作り直したあと毎回呼べる。
   開いた直後は幅も高さも0なので、表示にしてから呼ぶ。 */
function bagAttachScrollbars(){
  attachVisibleScrollbar(document.getElementById('bagIconGrid'),   document.getElementById('bagIconScrollbar'));
  attachVisibleScrollbar(document.getElementById('bagTargetList'), document.getElementById('bagTargetScrollbar'));
  attachVisibleScrollbar(document.getElementById('bagTitleGrid'),  document.getElementById('bagTitleScrollbar'));
}
document.getElementById('openBagBtn').addEventListener('click', ()=>{
  bagSelectedItem = null;   // renderBagで先頭アイテムを自動選択→一覧+ゲージが最初から表示
  bagPicker.targetKey = null; // 開き直したときは対象マスモン未選択から(アイテム切替では維持する)
  renderBag();
  showBagJumpBtn(null, null);  // 前回のジャンプボタンを持ち越さない
  bagShowTab('item'); // 開くたびアイテムタブから
  document.getElementById('bagOverlay').classList.remove('hidden');
  bagAttachScrollbars();
});
// バッグのタブ切替(アイテム / 称号。スキンはギャラリーへ移設済み)
function bagShowTab(tab){
  document.querySelectorAll('.bag-tab').forEach(t=>t.classList.toggle('active', t.dataset.tab===tab));
  document.getElementById('bagItemPane').classList.toggle('hidden', tab!=='item');
  document.getElementById('bagTitlePane').classList.toggle('hidden', tab!=='title');
  if(tab==='title') renderBagTitles();
  bagAttachScrollbars();
}
// 称号一覧(獲得済みを上に、未獲得は解放条件を表示。タップで装着トグル)
function renderBagTitles(){
  const grid = document.getElementById('bagTitleGrid');
  if(!grid || typeof TITLES==='undefined') return;
  if(typeof checkTitleUnlocks==='function') checkTitleUnlocks(); // 開いた時点の実績を反映(SSR所持/全属性など)
  const t = loadTitles();
  const hint = document.getElementById('bagTitleHint');
  const eqCount = (t.equipped||[]).length;
  if(hint){
    const cnt = TITLES.filter(d=>t.unlocked[d.id]).length;
    hint.textContent = `獲得 ${cnt} / ${TITLES.length}　タップで装着(もう一度で外す・最大${TITLE_EQUIP_MAX}つ ${eqCount}/${TITLE_EQUIP_MAX})。装着中はアイコンが名前の横に表示されます。`;
  }
  const list = TITLES.slice().sort((a,b)=>{
    const ua = t.unlocked[a.id]?0:1, ub = t.unlocked[b.id]?0:1;
    return ua-ub; // 獲得済みを先頭へ(同順はカタログ順維持)
  });
  grid.innerHTML = list.map(def=>{
    const owned = !!t.unlocked[def.id];
    const eq = owned && (t.equipped||[]).includes(def.id);
    return `<button class="bag-title-cell ${owned?'owned':'locked'} ${eq?'equipped':''}" data-title="${def.id}" ${owned?'':'disabled'}>
      <span class="bag-title-ico">${titleIconHtml(def)}${owned?'':'<i class="bag-title-lock">🔒</i>'}</span>
      <span class="bag-title-name">${owned?def.name:'？？？'}</span>
      <span class="bag-title-cond">${titleCondText(def)}</span>
      ${eq?'<span class="bag-title-eqbadge">装着中</span>':''}
    </button>`;
  }).join('');
  grid.querySelectorAll('.bag-title-cell.owned').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const id = btn.dataset.title;
      const tt = loadTitles();
      const arr = tt.equipped || [];
      const idx = arr.indexOf(id);
      if(idx>=0){ arr.splice(idx,1); } // 装着解除
      else if(arr.length < TITLE_EQUIP_MAX){ arr.push(id); } // 装着
      else { if(typeof pushToast==='function') pushToast(`称号は最大${TITLE_EQUIP_MAX}つまで装着できます`); return; }
      tt.equipped = arr;
      saveTitles(tt);
      renderBagTitles();
      updateHeaderTitle();
    });
  });
  bagAttachScrollbars();
}
// 装着中の称号(最大3つ)をトップヘッダーのプレイヤー名の横にアイコンのみで表示
function updateHeaderTitle(){
  const chip = document.getElementById('headerTitleChip');
  if(!chip || typeof loadTitles!=='function') return;
  const t = loadTitles();
  const ids = t.equipped || [];
  const icons = ids.map(id=> titleIconHtml(TITLES_BY_ID[id])).filter(Boolean);
  if(icons.length){ chip.innerHTML = icons.join(''); chip.classList.remove('hidden'); }
  else { chip.textContent = ''; chip.classList.add('hidden'); }
}
document.querySelectorAll('.bag-tab').forEach(tab=>{
  tab.addEventListener('click', ()=> bagShowTab(tab.dataset.tab));
});
// ===== スキンのプレビュー(正面=アイコン / 後ろ姿=試合中)を大きく表示 =====
// バッグ・ガチャ結果・カタログ・シーズン報酬など、スキンをタップしたら共通で開く
let skinPreviewSelect = null; // カタログからのプレビュー時のみ「選ぶ」ボタンのコールバックを保持
function skinPreviewSrc(skinId, view){
  const url = view==='back' ? skinnedPlayerDataUrl(skinId) : skinnedIconDataUrl(skinId);
  if(url) return url;
  // フォールバック: 画像がまだdataURL化されていない場合、SSRは元ファイルを直接読む
  if(SSR_SKINS[skinId]){ const s = SSR_SKINS[skinId]; return `monsters/${view==='back'? s.playerImg : s.iconImg}.png`; }
  return '';
}
// プレビューの歩行モーション再生。正面・後ろの2枚を同じタイマーでコマ送りする。
// 歩行コマが未用意/未ロードのスキンは静止画のままにする(数回だけロードを待って再試行)。
let skinPreviewAnimTimer = null, skinPreviewAnimRetry = null;
const SKIN_PREVIEW_FRAME_MS = (typeof WALK_FRAME_DUR==='number' ? WALK_FRAME_DUR : 0.11) * 1000;
function stopSkinPreviewAnim(){
  if(skinPreviewAnimTimer){ clearInterval(skinPreviewAnimTimer); skinPreviewAnimTimer = null; }
  if(skinPreviewAnimRetry){ clearTimeout(skinPreviewAnimRetry); skinPreviewAnimRetry = null; }
}
function startSkinPreviewAnim(skinId, tries){
  stopSkinPreviewAnim();
  if(typeof skinWalkFrameDataUrls!=='function') return;
  const frontEl = document.getElementById('skinPreviewFront');
  const backEl  = document.getElementById('skinPreviewBack');
  const front = skinWalkFrameDataUrls(skinId, 'front');
  const back  = skinWalkFrameDataUrls(skinId, 'back');
  if(!front && !back){
    // 画像の読み込み待ちの可能性があるので少し待って再試行(上限あり)
    if((tries||0) < 6){
      skinPreviewAnimRetry = setTimeout(()=>{ skinPreviewAnimRetry = null; startSkinPreviewAnim(skinId, (tries||0)+1); }, 350);
    }
    return;
  }
  let i = 0;
  const tick = ()=>{
    if(document.getElementById('skinPreviewOverlay').classList.contains('hidden')){ stopSkinPreviewAnim(); return; }
    if(front && frontEl) frontEl.src = front[i];
    if(back && backEl)   backEl.src  = back[i];
    i = (i+1) % 8;
  };
  tick();
  skinPreviewAnimTimer = setInterval(tick, SKIN_PREVIEW_FRAME_MS);
}
function showSkinPreview(skinId, opts){
  opts = opts || {};
  const m = skinMeta(skinId);
  if(!m) return;
  document.getElementById('skinPreviewName').textContent = m.name;
  const rarEl = document.getElementById('skinPreviewRar');
  rarEl.textContent = m.rarity; rarEl.className = 'skin-preview-rar rar-'+m.rarity;
  // まず静止画を入れておき(歩行コマ未対応スキンのフォールバック)、あれば歩行モーションに差し替える
  document.getElementById('skinPreviewFront').src = skinPreviewSrc(skinId, 'front');
  document.getElementById('skinPreviewBack').src = skinPreviewSrc(skinId, 'back');
  const selBtn = document.getElementById('skinPreviewSelectBtn');
  if(opts.selectable){
    selBtn.classList.remove('hidden');
    selBtn.textContent = opts.selectLabel || 'このスキンを選ぶ'; // 未指定なら従来通り
    skinPreviewSelect = opts.onSelect || null;
  }
  else { selBtn.classList.add('hidden'); skinPreviewSelect = null; }
  document.getElementById('skinPreviewOverlay').classList.remove('hidden');
  stageLend(document.getElementById('skinPreviewViews'), m.element, skinId, { spin:true, turn:0.55 });
  startSkinPreviewAnim(skinId, 0);
}
document.getElementById('skinPreviewCloseBtn').addEventListener('click', ()=>{
  document.getElementById('skinPreviewOverlay').classList.add('hidden'); skinPreviewSelect = null;
  stageReturn(document.getElementById('skinPreviewViews'));
  stopSkinPreviewAnim();
});
document.getElementById('skinPreviewSelectBtn').addEventListener('click', ()=>{
  const fn = skinPreviewSelect; skinPreviewSelect = null;
  document.getElementById('skinPreviewOverlay').classList.add('hidden');
  stageReturn(document.getElementById('skinPreviewViews'));
  stopSkinPreviewAnim();
  if(fn) fn();
});

/* スキン図鑑。ギャラリー「スキン」タブ。
   **持っていないスキンも影で並べる**(何が手に入るか・どこで手に入るかが分かる場所にする)。
   一覧は allSsrSkinIds() / allColorSkinIds() から作るので、スキンを足しても直す所は無い。 */
let gallerySkinSel = null, gallerySkinFilterKey = 'all', _gallerySkinIo = null;
const GALLERY_SKIN_FILTERS = [
  ['all', 'すべて', ()=> true],
  ['own', '所持', (m, has)=> has],
  ['ssr', 'SSR', m=> m.rarity==='SSR'],
  ['sr', 'SR', m=> m.rarity==='SR'],
];
// 入手先の一言。判定は data.js の入手経路の関数だけを使う(印を直接読む所を増やさない)
function skinSourceText(id){
  const m = skinMeta(id);
  if(m.rarity==='SR') return 'ガチャ・SRスキンカタログ';
  if(isAwakenedSkinId(id)) return `「${skinMeta(SSR_SKINS[id].awakenOf).name}」を装備したマスモンの覚醒`;
  if(gachaSsrSkinIds().includes(id)) return 'ガチャ・SSRスキンカタログ';
  if(raidGachaSsrSkinIds().includes(id)) return 'レイドガチャ';
  return SSR_SKINS[id].raidClearOnly ? 'レイド討伐の達成報酬' : 'シーズンパスの報酬';
}
function renderGallerySkins(){
  const grid = document.getElementById('gallerySkinGrid');
  // 覚醒スキンはowned(所持)ではなくマスモン側のmm.awakenで決まるので別途集めて合流する
  const owned = loadSkins().owned;
  const have = new Set([...Object.keys(owned).filter(id=>owned[id]), ...ownedAwakenedSkinIds()]);
  const all = [...allSsrSkinIds(), ...allColorSkinIds()];
  document.getElementById('gallerySkinCount').textContent = `所持 ${all.filter(id=>have.has(id)).length} / ${all.length}`;
  const filterEl = document.getElementById('gallerySkinFilter');
  filterEl.innerHTML = GALLERY_SKIN_FILTERS.map(([k, label])=>
    `<button class="gal-filter${k===gallerySkinFilterKey?' active':''}" data-f="${k}">${label}</button>`).join('');
  filterEl.querySelectorAll('.gal-filter').forEach(b=> b.addEventListener('click', ()=>{
    gallerySkinFilterKey = b.dataset.f; gallerySkinSel = null; renderGallerySkins(); grid.scrollTop = 0;
  }));
  // 並び順: 所持 → レアリティ(SSR→SR) → 種族順 → 色順
  const elemOrder = Object.keys(ELEMENTS);
  const colOrder = (typeof SKIN_COLOR_ORDER!=='undefined') ? SKIN_COLOR_ORDER : [];
  const pass = GALLERY_SKIN_FILTERS.find(f=> f[0]===gallerySkinFilterKey)[2];
  const ids = all.filter(id=> pass(skinMeta(id), have.has(id))).sort((a,b)=>{
    const ma=skinMeta(a), mb=skinMeta(b);
    return (have.has(b)?1:0)-(have.has(a)?1:0)
        || (RARITY_RANK[mb.rarity]||0)-(RARITY_RANK[ma.rarity]||0)
        || elemOrder.indexOf(ma.element)-elemOrder.indexOf(mb.element)
        || colOrder.indexOf(ma.colorId||'')-colOrder.indexOf(mb.colorId||'');
  });
  if(!ids.includes(gallerySkinSel)) gallerySkinSel = ids[0] || null;
  renderGallerySkinStage(have);
  if(ids.length===0){
    grid.innerHTML = '<div class="bag-skin-empty">まだスキンを持っていません。ガチャやシーズンパスで手に入ります</div>';
    return;
  }
  grid.innerHTML = ids.map(id=>{
    const m = skinMeta(id);
    return `<button class="bag-skin-cell gal-cell is-${m.rarity.toLowerCase()}${have.has(id)?'':' is-locked'}${id===gallerySkinSel?' selected':''}" data-skin="${id}">
      <img alt=""><span class="bag-skin-rar rar-${m.rarity}">${m.rarity}</span><span class="bag-skin-name">${m.name}</span></button>`;
  }).join('');
  /* 絵は見えた物から作る。色違いは1体ずつ塗り替えて作るので、100体ぶんを一度に作ると開くときに固まる */
  if(_gallerySkinIo) _gallerySkinIo.disconnect();
  _gallerySkinIo = new IntersectionObserver(es=> es.forEach(e=>{
    if(!e.isIntersecting) return;
    _gallerySkinIo.unobserve(e.target);
    e.target.querySelector('img').src = skinPreviewSrc(e.target.dataset.skin, 'front');
  }), { root:grid, rootMargin:'60px' });
  grid.querySelectorAll('.gal-cell').forEach(cell=>{
    _gallerySkinIo.observe(cell);
    cell.addEventListener('click', ()=>{
      gallerySkinSel = cell.dataset.skin;
      grid.querySelectorAll('.gal-cell.selected').forEach(c=> c.classList.remove('selected'));
      cell.classList.add('selected');
      renderGallerySkinStage(have);
    });
  });
}
// 図鑑の左側: 選んだスキンの大きな姿と、そこからできること
function renderGallerySkinStage(have){
  const el = document.getElementById('gallerySkinStage');
  const id = gallerySkinSel;
  if(!id){ el.innerHTML = ''; return; }
  const m = skinMeta(id), has = have.has(id);
  el.className = `gal-stage is-${m.rarity.toLowerCase()}${has?'':' is-locked'}`;
  el.innerHTML = `<div class="gal-stage-view"><img class="gal-stage-img" src="${skinPreviewSrc(id, 'front')}" alt=""></div>
    <div class="gal-stage-info">
      <div class="gal-stage-name"><span class="rar-${m.rarity}">${m.rarity}</span>${m.name}</div>
      <div class="gal-stage-src">${has ? `${ELEMENTS[m.element].label}のスキン` : `入手: ${skinSourceText(id)}`}</div>
      <div class="gal-stage-btns"><button class="gal-stage-btn" data-act="view">動きを見る</button>${has ? '<button class="gal-stage-btn main" data-act="wear">着せ替えへ</button>' : ''}</div>
    </div>`;
  stageLend(el.querySelector('.gal-stage-view'), m.element, id, { spin:true });
  el.querySelector('[data-act="view"]').addEventListener('click', ()=> showSkinPreview(id));
  const wear = el.querySelector('[data-act="wear"]');
  if(wear) wear.addEventListener('click', ()=> jumpToDressup(m.element));
}
// ギャラリーのスキンプレビューから「着せ替え画面へ」。その種族のマスモンが未作成なら
// 着せ替え自体ができないので、遷移せずトーストだけ出す
function jumpToDressup(element){
  if(!loadMastermons()[element]){
    if(typeof pushToast==='function') pushToast(`${ELEMENTS[element].label}のマスモンを育成すると着せ替えできます`);
    return;
  }
  document.getElementById('galleryOverlay').classList.add('hidden');
  openMastermonScreen();
  openMastermonDetail(element);
  mmOpenTab('dressup');
}
document.getElementById('closeBagBtn').addEventListener('click', ()=>{
  document.getElementById('bagOverlay').classList.add('hidden');
});

/* =====================================================================
   ギャラリー: スキンタブ(上のrenderGallerySkins/jumpToDressup) + ミュージアムタブ
   ・ミュージアムは所持SSRのうちSKIN_MEDIAに専用素材があるものだけを一覧し、
     ムービー(runSsrPromotionStageを共通再生に相乗り)・BGM・SEを鳴らせる
   ・「ロビーBGMにする」はsetLobbyBgmMode()を呼ぶだけ(lobbyBgmChoices()が所持スキンから
     自動で同じidを列挙しているので、ここで鳴らせる組み合わせは必ず選択肢としても有効)
   ===================================================================== */
document.getElementById('openGalleryBtn').addEventListener('click', ()=>{
  galleryShowTab('skin'); // 開くたびスキンタブから
  document.getElementById('galleryOverlay').classList.remove('hidden');
});
document.getElementById('closeGalleryBtn').addEventListener('click', ()=>{
  document.getElementById('galleryOverlay').classList.add('hidden');
  stageReturn(document.querySelector('#gallerySkinStage .gal-stage-view'));
  if(typeof updateMetaBgm==='function') updateMetaBgm(); // ミュージアムで止めていたBGMをロビーへ戻す
});
document.querySelectorAll('.gallery-tab').forEach(tab=>{
  tab.addEventListener('click', ()=> galleryShowTab(tab.dataset.tab));
});
function galleryShowTab(tab){
  document.querySelectorAll('.gallery-tab').forEach(t=>t.classList.toggle('active', t.dataset.tab===tab));
  document.getElementById('gallerySkinPane').classList.toggle('hidden', tab!=='skin');
  document.getElementById('galleryMuseumPane').classList.toggle('hidden', tab!=='museum');
  if(tab==='skin'){
    renderGallerySkins();
    if(typeof updateMetaBgm==='function') updateMetaBgm(); // ミュージアムから戻ってきたらBGMを戻す
  } else if(tab==='museum'){
    galleryMuseumSkinId = null; galleryMuseumPlayingSlot = null;
    renderGalleryMuseumList();
    renderGalleryMuseumDetail();
    if(typeof bgmSetTrack==='function') bgmSetTrack(null); // ミュージアムに入るとBGMが止まる
  }
}
// 所持していて、専用素材(ムービー/BGM/SKIN_MEDIA.se)か専用SE(下の4表。番長・轟・人喰い女
// ・ゼウス・ちょこ・ペルセポネ等、SKIN_MEDIA導入より前から手書きで専用SEだけ持つスキンがいる)
// のどちらかを持つSSRだけを一覧する
function galleryMuseumSkinIds(){
  const owned = loadSkins().owned;
  const ids = new Set([
    ...Object.keys(typeof SKIN_MEDIA!=='undefined' ? SKIN_MEDIA : {}),
    ...Object.keys(typeof SKIN_SUMMON_SE!=='undefined' ? SKIN_SUMMON_SE : {}),
    ...Object.keys(typeof SKIN_TIER3_SE!=='undefined' ? SKIN_TIER3_SE : {}),
    ...Object.keys(typeof SKIN_HIT_SE!=='undefined' ? SKIN_HIT_SE : {}),
    ...Object.keys(typeof SKIN_KILL_SE!=='undefined' ? SKIN_KILL_SE : {}),
    ...Object.keys(typeof SKIN_WIN_SE!=='undefined' ? SKIN_WIN_SE : {}),
  ]);
  const has = (id)=>{ const m = SKIN_MEDIA[id]; return Object.keys(SKIN_SE_SLOTS).some(s=> gallerySkinSeName(id, s)) || !!(m && (m.promote || m.bgm)); };
  return [...ids].filter(id=> owned[id] && skinMeta(id) && has(id));
}
let galleryMuseumSkinId = null;     // ミュージアムで選択中のSSR
let galleryMuseumPlayingSlot = null; // 直近に再生したBGMスロット。「ロビーBGMにする」の対象
function renderGalleryMuseumList(){
  const list = document.getElementById('galleryMuseumList');
  const ids = galleryMuseumSkinIds();
  if(ids.length===0){
    list.innerHTML = '<div class="bag-skin-empty">所持しているSSRスキンに専用メディアはまだありません</div>';
    return;
  }
  list.innerHTML = ids.map(id=>{
    const m = skinMeta(id);
    const url = skinnedIconDataUrl(id);
    const img = url ? `<img src="${url}" alt="">` : `<span class="gacha-cell-emoji">✨</span>`;
    return `<div class="bag-skin-cell gallery-museum-cell ${id===galleryMuseumSkinId?'selected':''}" data-skin="${id}">${img}<span class="bag-skin-name">${m.name}</span></div>`;
  }).join('');
  list.querySelectorAll('.gallery-museum-cell').forEach(cell=>{
    cell.addEventListener('click', ()=>{
      galleryMuseumSkinId = cell.dataset.skin;
      galleryMuseumPlayingSlot = null;
      renderGalleryMuseumList();
      renderGalleryMuseumDetail();
    });
  });
}
// SEスロット → 実際に鳴らす名前を持つ表(combat.js)。SKIN_MEDIA.seの専用SEもここへ
// 自動マージされているので、この表だけ見れば「専用SEが実際にあるか」が正しく分かる
// (試合中に実際に鳴る名前と完全に同じものなので、ミュージアムと実戦で音がズレない)。
// combat.jsのconstはwindowのプロパティにならないため、文字列キー経由ではなく直接参照する
function gallerySkinSeName(skinId, slot){
  const table = slot==='summon' ? SKIN_SUMMON_SE : slot==='tier3' ? SKIN_TIER3_SE
              : slot==='tier3hit' ? SKIN_TIER3_HIT_SE
              : slot==='hit' ? SKIN_HIT_SE
              : slot==='kill' ? SKIN_KILL_SE : slot==='win' ? SKIN_WIN_SE : null;
  return (table && table[skinId]) || null;
}
function renderGalleryMuseumDetail(){
  const el = document.getElementById('galleryMuseumDetail');
  const id = galleryMuseumSkinId;
  if(!id){
    el.innerHTML = '<div class="gallery-museum-empty">🎬 所持しているSSRスキンを選ぶと、専用のムービー・BGM・SEを見聞きできます</div>';
    return;
  }
  const m = skinMeta(id);
  const media = (typeof SKIN_MEDIA!=='undefined' && SKIN_MEDIA[id]) || {};
  const movieBtnHtml = media.promote ? `<button id="galleryMuseumMovieBtn" class="gallery-museum-play-btn">▶️ ムービーを見る</button>` : '';
  const bgmBtns = Object.keys(SKIN_BGM_SLOTS).filter(slot=>media.bgm && media.bgm[slot]).map(slot=>
    `<button class="gallery-museum-media-btn ${galleryMuseumPlayingSlot===slot?'playing':''}" data-kind="bgm" data-slot="${slot}">🎵 ${SKIN_BGM_SLOTS[slot]}</button>`).join('');
  const seBtns = Object.keys(SKIN_SE_SLOTS).filter(slot=>gallerySkinSeName(id, slot)).map(slot=>
    `<button class="gallery-museum-media-btn" data-kind="se" data-slot="${slot}">🔊 ${SKIN_SE_SLOTS[slot]}</button>`).join('');
  el.innerHTML = `
    <div class="gallery-museum-name">${m.name}</div>
    ${movieBtnHtml}
    <div class="gallery-museum-sec-title">BGM</div>
    <div class="gallery-museum-btn-row">${bgmBtns || '<span class="gallery-museum-none">専用BGMはありません</span>'}</div>
    <div class="gallery-museum-sec-title">SE</div>
    <div class="gallery-museum-btn-row">${seBtns || '<span class="gallery-museum-none">専用SEはありません</span>'}</div>
    <button id="galleryMuseumLobbyBgmBtn" class="gallery-museum-lobby-btn ${galleryMuseumPlayingSlot?'':'hidden'}">🏠 このBGMをロビーBGMにする</button>
  `;
  const movieBtnEl = document.getElementById('galleryMuseumMovieBtn');
  if(movieBtnEl) movieBtnEl.addEventListener('click', ()=> galleryPlayMovie(id));
  el.querySelectorAll('.gallery-museum-media-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      if(btn.dataset.kind==='bgm') galleryPlayBgm(id, btn.dataset.slot);
      else galleryPlaySe(id, btn.dataset.slot);
    });
  });
  const lobbyBtn = document.getElementById('galleryMuseumLobbyBgmBtn');
  if(lobbyBtn) lobbyBtn.addEventListener('click', ()=>{
    if(!galleryMuseumPlayingSlot || typeof setLobbyBgmMode!=='function') return;
    setLobbyBgmMode(skinBgmTrack(id, galleryMuseumPlayingSlot));
    if(typeof pushToast==='function') pushToast('ロビーBGMにしました');
  });
}
// 専用ムービーは共通の昇格演出オーバーレイに相乗りする(素材の差し替え・SE同期・
// タップ待ち・セーフティタイムアウトをすべて再利用する。共通段は挟まず専用段のみ単独再生)
function galleryPlayMovie(skinId){
  const media = (typeof ssrPromotionSkinMedia==='function') ? ssrPromotionSkinMedia(skinId) : null;
  if(!media) return;
  const ov = document.getElementById('ssrPromoteOverlay');
  ov.classList.remove('hidden');
  runSsrPromotionStage(media, skinId, ()=> ov.classList.add('hidden'));
}
function galleryPlayBgm(skinId, slot){
  if(typeof audioInit==='function') audioInit();
  if(typeof ensureSkinBgmBuffers==='function') ensureSkinBgmBuffers(skinId);
  if(typeof bgmSetTrack==='function') bgmSetTrack(skinBgmTrack(skinId, slot));
  galleryMuseumPlayingSlot = slot;
  renderGalleryMuseumDetail();
}
// 実際に鳴る名前はgallerySkinSeName()が4表(combat.js)から解決したもの。
// skinSe:id:slot形式(SKIN_MEDIA.se由来)だけ追加の読み込みが要る。手書きの専用SE
// は audioInit()のensureProvidedSeBuffers()で起動時に読み込み済み
function galleryPlaySe(skinId, slot){
  const seName = gallerySkinSeName(skinId, slot);
  if(!seName) return;
  if(typeof audioInit==='function') audioInit();
  if(seName.indexOf('skinSe:')===0 && typeof ensureSkinMediaSeBuffers==='function'){
    ensureSkinMediaSeBuffers(skinId);
  }
  if(typeof playSe==='function') playSe(seName);
}

let bagUseQty = 1;
let bagPicker = { itemKey:null, targetKey:null };
// 空きの枠。持ち物が少なくても「入れ物」に見えるように、足りないぶんを枠だけで埋める
const BAG_MIN_SLOTS = 24;
function bagEmptySlots(used){ return '<div class="bag-icon-cell is-empty" aria-hidden="true"></div>'.repeat(Math.max(0, BAG_MIN_SLOTS - used)); }
function renderBag(){
  const bag = loadBag();
  const gridEl = document.getElementById('bagIconGrid');
  const keys = Object.keys(PLAYER_ITEMS).filter(k=>bag[k]>0);
  if(keys.length===0){
    gridEl.innerHTML = '<div class="bag-empty">アイテムはありません。ガチャやショップで手に入ります</div>' + bagEmptySlots(0);
    bagSelectedItem = null;
    renderBagDesc();
    bagAttachScrollbars();
    return;
  }
  // 表示中のアイテムが無くなったら選択解除。未選択なら先頭を自動選択(最初から選択済み表示)
  if(bagSelectedItem && !(bag[bagSelectedItem]>0)) bagSelectedItem = null;
  if(!bagSelectedItem) bagSelectedItem = keys[0];
  gridEl.innerHTML = keys.map(k=>{
    const it = PLAYER_ITEMS[k];
    const active = k===bagSelectedItem;
    return `
    <button class="bag-icon-cell ${active?'active':''} ${it.rarity==='SSR'?'is-ssr':''}" data-key="${k}">
      <span class="bag-icon-emoji">${it.icon}</span>
      <span class="bag-icon-count">×${bag[k]}</span>
    </button>`;
  }).join('');
  gridEl.insertAdjacentHTML('beforeend', bagEmptySlots(keys.length));
  gridEl.querySelectorAll('button.bag-icon-cell').forEach(b=>{
    b.addEventListener('click', ()=>{
      if(bagSelectedItem===b.dataset.key) return; // 常に何か選択された状態を維持
      bagSelectedItem = b.dataset.key;
      renderBag();
    });
  });
  renderBagDesc();
  bagAttachScrollbars();
}
// 選択中アイテムの説明+個数ゲージ+対象マスモン一覧を常に表示する
// ステータスの実を選んでいるとき、選択中マスモンが上限(999)に達するまでに使える個数。
// 対象未選択やステータス以外のアイテムなら null(=所持数まで使える)。
// 0 は「もう上限なので1個も使えない」を意味する。
function bagStatUsableQty(itemKey, targetKey){
  const it = PLAYER_ITEMS[itemKey];
  if(!it || !it.stat || !targetKey) return null;
  const mm = loadMastermons()[targetKey];
  if(!mm) return null;
  const cur = mm.stats[it.stat] || 0;
  return Math.max(0, Math.ceil((mastermonStatCap(mm) - cur) / STAT_SEED_GAIN));
}
// 個数ゲージの上限を「所持数」と「上限までに必要な個数」の小さい方に合わせる
function syncBagQtyLimit(){
  const owned = loadBag()[bagSelectedItem] || 0;
  const need = bagStatUsableQty(bagSelectedItem, bagPicker.targetKey);
  const max = Math.max(1, need==null ? owned : Math.min(owned, Math.max(need, 1)));
  const slider = document.getElementById('bagQtySlider');
  slider.max = max;
  if(bagUseQty > max) bagUseQty = max;
  if(bagUseQty < 1) bagUseQty = 1;
  slider.value = bagUseQty;
  document.getElementById('bagQtyVal').textContent = bagUseQty;
  return need;
}
function renderBagDesc(){
  const empty = document.getElementById('bagDescEmpty');
  const content = document.getElementById('bagDescContent');
  const wrap = document.getElementById('bagTargetWrap');
  if(!bagSelectedItem || !PLAYER_ITEMS[bagSelectedItem]){
    empty.classList.remove('hidden');
    content.classList.add('hidden');
    wrap.classList.add('hidden');
    return;
  }
  const it = PLAYER_ITEMS[bagSelectedItem];
  empty.classList.add('hidden');
  content.classList.remove('hidden');
  // アイコンはSVGのことがあるのでHTMLとして入れる(textContentだと生タグが出る)
  document.getElementById('bagDescIcon').innerHTML = it.icon;
  const nameEl = document.getElementById('bagDescName');
  nameEl.textContent = it.name;
  nameEl.classList.toggle('is-ssr', it.rarity==='SSR');
  document.getElementById('bagDescText').textContent = playerItemDesc(bagSelectedItem);
  /* 秘伝の書は対象が「マスモンだけでなく今着ているスキンのtier3技」なので、
     バッグの2段UI(アイテム→マスモン)では選びきれない。説明だけ出す。
     **帰還のホラ貝はここから外した(2026-08-17)。** 対象は遠征に出ている本人なので、
     マスモン一覧で選べる(遠征中の子だけが選べる状態にする)。 */
  const noTarget = !!it.hiden;
  document.getElementById('bagUseConfirmBtn').classList.toggle('hidden', noTarget);
  // 個数ゲージは「1個ずつ使う」アイテムでは出さない(ホラ貝は1枠に1個)
  document.getElementById('bagQtyRow').classList.toggle('hidden', noTarget || !!it.expedition);
  if(noTarget){ wrap.classList.add('hidden'); return; }
  // 対象マスモンの選択はアイテムを切り替えても維持する(選び直しの手間を無くす)。
  // 消えたマスモンを選んだままにならないよう、存在チェックだけ行う
  const keep = bagPicker.targetKey && loadMastermons()[bagPicker.targetKey] ? bagPicker.targetKey : null;
  bagPicker = { itemKey: bagSelectedItem, targetKey: keep };
  // 個数ゲージ: 最低1。アイテムを切り替えたら1に戻し、上限は所持数と残り伸びしろで決める
  bagUseQty = 1;
  syncBagQtyLimit();
  renderBagTargetList();
  wrap.classList.remove('hidden');
}
function setBagQty(v){
  const slider = document.getElementById('bagQtySlider');
  const max = +slider.max || 1;
  bagUseQty = Math.max(1, Math.min(max, Math.round(v)||1));
  slider.value = bagUseQty;
  document.getElementById('bagQtyVal').textContent = bagUseQty;
  // 右側マスモンのプレビュー(ステータス差分・チケット枚数)を個数に合わせて更新
  const wrap = document.getElementById('bagTargetWrap');
  if(wrap && !wrap.classList.contains('hidden')) renderBagTargetList();
}
document.getElementById('bagQtyMinus').addEventListener('click', ()=>setBagQty(bagUseQty-1));
document.getElementById('bagQtyPlus').addEventListener('click', ()=>setBagQty(bagUseQty+1));
document.getElementById('bagQtySlider').addEventListener('input', (e)=>setBagQty(+e.target.value));
/* 基礎値アイテムのプレビュー。基礎値は育成倍率が乗る前に足されるので、
   生の+5ではなく「実際にどれだけHP/速さが増えるか」で見せる。
   計算は mmEffectiveStats に通す(表示と実戦力の式を分けないため)。 */
function bagBaseItemPreviewHtml(mm, baseKey, qty){
  const after = Object.assign({}, mm);
  if(baseKey==='hp') after.baseHp = safeBaseAmount(mm.baseHp) + BASE_ITEM_GAIN*qty;
  else after.baseSpd = safeBaseAmount(mm.baseSpd) + BASE_ITEM_GAIN*qty;
  const a = mmEffectiveStats(mm), b = mmEffectiveStats(after);
  const isHp = baseKey==='hp';
  const label = isHp ? '❤️ HP' : '💨 速さ';
  const from = isHp ? a.hp : a.speed, to = isHp ? b.hp : b.speed;
  return `<div class="bt-extra bt-extra-base">${label} ${from}→<b>${to}</b>（+${to-from}）</div>`;
}
/* 帰還のホラ貝の対象になる遠征枠の番号(まだ帰ってきていない枠だけ)。無ければ -1。
   **枠の状態は遠征画面と同じ expeditionSlotState で判定する**(同じ判定を2か所目に書かない)。 */
function bagRecallSlotOf(mmKey){
  if(!mmKey || typeof loadExpeditions!=='function') return -1;
  const now = Date.now();
  return loadExpeditions().slots.findIndex(s=> s && s.mmKey===mmKey && expeditionSlotState(s, now)==='running');
}
/* このアイテムをこのマスモンに使えない理由(使えるなら null)。
   **一覧の選択可否・使用ボタンの可否・押したときの拒否をこの1か所で決める。**
   別々に書くと「一覧では選べるのに押すと断られる」がすぐ起きる。 */
function bagTargetBlockReason(itemKey, mmKey){
  const it = PLAYER_ITEMS[itemKey];
  if(!it || !mmKey) return null;
  // 帰還のホラ貝: 遠征に出ていて、まだ帰っていない子だけが対象
  if(it.expedition) return bagRecallSlotOf(mmKey) >= 0 ? null : '遠征中のみ';
  if(typeof expeditionIsBusy==='function' && expeditionIsBusy(mmKey)) return '🧭遠征中';
  if(bagStatUsableQty(itemKey, mmKey) === 0) return '上限';
  return null;
}
/* 折りたたみ中(未選択)の1行サマリ。ステータスバーの代わりに「そのアイテムで
   いちばん知りたい数字」だけを出す。**選ぶまで閉じておくことで一度に見える体数を増やす。** */
function bagTargetSummaryHtml(mm, mmKey, it){
  if(it.expedition){
    const i = bagRecallSlotOf(mmKey);
    if(i < 0) return '';
    const s = loadExpeditions().slots[i];
    return `<span class="bt-sum">⏳ 残り ${expeditionTimeLabel(expeditionSecondsLeft(s))}</span>`;
  }
  if(it.stat){
    const st = MASTERMON_STATS.find(s=>s.key===it.stat);
    return `<span class="bt-sum">${st ? st.label : ''} ${mm.stats[it.stat]||0}/${mastermonStatCap(mm)}</span>`;
  }
  if(it.base){
    const e = mmEffectiveStats(mm);
    return `<span class="bt-sum">${it.base==='hp' ? `❤️ ${e.hp}` : `💨 ${e.speed}`}</span>`;
  }
  if(mmKey && it===PLAYER_ITEMS.freeTrainTicket) return `<span class="bt-sum">🎫 ${mm.tickets||0}枚</span>`;
  if(mmKey && it===PLAYER_ITEMS.moveTicket) return `<span class="bt-sum">⚔️ ${mm.nextMoveBoost||0}</span>`;
  return '';
}
function renderBagTargetList(){
  const data = loadMastermons();
  const pick = document.getElementById('bagTargetList');
  const keys = Object.keys(data);
  if(keys.length===0){
    pick.innerHTML = '<div class="bag-empty">マスモンがいません。先にマスモン登録しよう！</div>';
    document.getElementById('bagUseConfirmBtn').disabled = true;
    bagAttachScrollbars();
    return;
  }
  const it = PLAYER_ITEMS[bagPicker.itemKey];
  const qty = bagUseQty || 1;
  // 選んだままのマスモンがそのアイテムに使えないなら選択を外す(開き直し・アイテム切替の両方で効く)
  if(bagPicker.targetKey && bagTargetBlockReason(bagPicker.itemKey, bagPicker.targetKey)) bagPicker.targetKey = null;
  // ステータスの実は対象ステータスのプレビュー差分(個数分)を作り、マスモン画面と同じステータスバーで表示
  const preview = it.stat ? { [it.stat]: STAT_SEED_GAIN * qty } : null;
  /* **選択中の子を先頭へ持ってくる。** CSSで先頭に貼り付く(sticky)ので、
     左のアイテムを切り替えても一覧をスクロールしても位置が動かない
     (以前は元の並びのままで、アイテムを変えるたびに探し直しになっていた)。
     選択中以外の並びは元のまま(並べ替えると位置が飛んで選び直しになる)。 */
  const order = bagPicker.targetKey ? [bagPicker.targetKey, ...keys.filter(k=>k!==bagPicker.targetKey)] : keys;
  pick.innerHTML = order.map(k=>{
    const mm = data[k];
    const reason = bagTargetBlockReason(bagPicker.itemKey, k);
    const active = !reason && k===bagPicker.targetKey;
    // **開くのは選択中の1体だけ。** 全部開くと1画面に2体しか入らなかった
    const body = active ? buildMastermonStatsColHtml(mm, mastermonApt(mm), preview) + (
        bagPicker.itemKey==='freeTrainTicket' ? `<div class="bt-extra">🎫 トレチケ ${mm.tickets||0}→${(mm.tickets||0)+qty}枚</div>` :
        bagPicker.itemKey==='moveTicket' ? `<div class="bt-extra">⚔️ 技強化ストック ${mm.nextMoveBoost||0}→${(mm.nextMoveBoost||0)+qty}</div>` :
        it.base ? bagBaseItemPreviewHtml(mm, it.base, qty) : '')
      : '';
    // 折りたたみ中は**1行に収める**(見出しの右へ数字を置く)。行が低いほど一度に見える体数が増える
    const sum = active ? '' : bagTargetSummaryHtml(mm, k, it);
    return `
    <button class="bag-target-btn ${active?'active':''} ${reason?'away':''}" data-key="${k}" ${reason?'disabled':''}>
      <span class="bt-head">
        ${equippedIconImgTag(k, ELEMENTS[k].label)}
        <span class="bt-name">${mm.name}(${ELEMENTS[k].label}) Lv.${mm.level}</span>
        ${reason?`<span class="bt-away">${reason}</span>`:sum}
      </span>
      ${body}
    </button>`;
  }).join('');
  // 選択中は先頭に貼り付いているので、切り替えのたびに先頭へ戻して迷子にしない
  pick.scrollTop = 0;
  pick.querySelectorAll('.bag-target-btn').forEach(b=>{
    b.addEventListener('click', ()=>{
      if(b.disabled) return;   // 使えない子は選べない
      bagPicker.targetKey = (bagPicker.targetKey===b.dataset.key) ? null : b.dataset.key;
      syncBagQtyLimit();      // 対象が変わると残り伸びしろも変わるので個数上限を引き直す
      renderBagTargetList();
    });
  });
  const reason = bagTargetBlockReason(bagPicker.itemKey, bagPicker.targetKey);
  const btn = document.getElementById('bagUseConfirmBtn');
  btn.disabled = !bagPicker.targetKey || !!reason;
  btn.textContent = reason==='上限' ? '上限に到達' : '使用する';
  bagAttachScrollbars();
}
document.getElementById('bagUseConfirmBtn').addEventListener('click', ()=>{
  if(!bagPicker.itemKey || !bagPicker.targetKey) return;
  if(bagTargetBlockReason(bagPicker.itemKey, bagPicker.targetKey)) return;
  const it = PLAYER_ITEMS[bagPicker.itemKey];
  if(it && it.expedition){ bagUseRecall(bagPicker.targetKey); return; }
  useBagItem(bagPicker.itemKey, bagPicker.targetKey, bagUseQty);
});
/* 帰還のホラ貝をバッグから使う。**枠を終わらせる処理は遠征画面と同じ expeditionUseRecall。**
   受け取りは遠征画面でしかできないので、使ったらそこへ飛ぶボタンを出す。 */
function bagUseRecall(mmKey){
  const i = bagRecallSlotOf(mmKey);
  if(i < 0) return;
  expeditionUseRecall(i);
  renderBag();                       // 個数が減ったので一覧と説明を作り直す
  showBagJumpBtn('expedition', mmKey);
}
function useBagItem(itemKey, mmKey, qty){
  const bag = loadBag();
  qty = Math.max(1, Math.min(Math.round(qty)||1, bag[itemKey]||0));
  if(qty<=0) return;
  const data = loadMastermons();
  const mm = data[mmKey];
  const it = PLAYER_ITEMS[itemKey];
  if(!mm || !it) return;
  if(typeof expeditionIsBusy==='function' && expeditionIsBusy(mmKey)){
    pushToast(`${mm.name}は遠征中です。帰ってくるまでアイテムを使えません`);
    return;
  }
  let resultText;
  if(it.stat){
    const before = mm.stats[it.stat];
    const label = MASTERMON_STATS.find(s=>s.key===it.stat).label;
    // 上限(通常999・転生済みは999+100×転生回数)に必要な個数までに絞る。余分なアイテムは消費しない
    const cap = mastermonStatCap(mm);
    const need = Math.max(0, Math.ceil((cap - before) / STAT_SEED_GAIN));
    if(need<=0){ pushToast(`${mm.name}の${label}は既に上限です`); return; }
    qty = Math.min(qty, need);
    for(let i=0;i<qty;i++) mm.stats[it.stat] = mastermonClampStat(mm.stats[it.stat] + STAT_SEED_GAIN, cap);
    const gained = mm.stats[it.stat] - before;
    resultText = `${mm.name}の${label}+${gained}`;
  } else if(it.base){
    // 基礎値は上限が無い。実際にどれだけ強くなったかで結果を出す
    const before = mmEffectiveStats(mm);
    if(it.base==='hp') mm.baseHp = safeBaseAmount(mm.baseHp) + BASE_ITEM_GAIN*qty;
    else mm.baseSpd = safeBaseAmount(mm.baseSpd) + BASE_ITEM_GAIN*qty;
    const after = mmEffectiveStats(mm);
    resultText = it.base==='hp'
      ? `${mm.name}のライフの基礎値+${BASE_ITEM_GAIN*qty}(HP ${before.hp}→${after.hp})`
      : `${mm.name}の移動速度の基礎値+${BASE_ITEM_GAIN*qty}(速さ ${before.speed}→${after.speed})`;
  } else if(itemKey==='freeTrainTicket'){
    mm.tickets = (mm.tickets||0) + qty;
    resultText = `${mm.name}のトレーニングチケット+${qty}(🎫${mm.tickets}枚)`;
  } else if(itemKey==='moveTicket'){
    mm.nextMoveBoost = (mm.nextMoveBoost||0) + qty;
    resultText = `${mm.name}は次の試合を技tier2解放で開始！(${mm.nextMoveBoost}回分)`;
  }
  bag[itemKey] -= qty;
  if(bag[itemKey]<=0) delete bag[itemKey];
  saveBag(bag);
  saveMastermons(data);
  playSe('train');
  pushToast(resultText);
  renderBag(); // 消費後に再描画(残っていれば一覧+ゲージを再表示、0なら別アイテムへ)
  renderSelectorCards();
  // トレーニングチケットは「使ったらすぐ使いたい」ので、その場から training タブへ飛べるようにする
  showBagJumpBtn(itemKey==='freeTrainTicket' ? 'training' : null, mmKey);
}
/* バッグから次の画面へのジャンプボタン。**使った直後だけ出る導線。**
   kind が null なら隠す。renderBag()のあとに呼ぶこと(先に呼ぶと再描画で消える)。
     'training'   … トレチケを使った子のトレーニング画面へ
     'expedition' … ホラ貝で帰らせた子を受け取る遠征画面へ                     */
function showBagJumpBtn(kind, mmKey){
  const btn = document.getElementById('bagGoTrainBtn');
  if(!btn) return;
  const mm = mmKey && loadMastermons()[mmKey];
  btn.classList.toggle('hidden', !kind || !mm);
  if(!kind || !mm) return;
  btn.textContent = kind==='expedition' ? `🧭 遠征画面へ（${mm.name}を受け取る）`
                                        : `🎫 ${mm.name} のトレーニングへ`;
  btn.onclick = ()=>{
    btn.classList.add('hidden');
    lobbyCloseOverlay('bagOverlay');
    // 遠征画面は開くたびに renderExpedition + タイマー開始(ロビーのボタンと同じ手順)
    if(kind==='expedition'){ renderExpedition(); lobbyOpenOverlay('expeditionOverlay'); startExpeditionTick(); return; }
    // マスモン画面を開いてから、そのマスモンの詳細→トレーニングタブまで一気に進める
    mastermonDetailKey = mmKey;
    openMastermonScreen(false);
    openMastermonDetail(mmKey);
    mmOpenTab('training');
  };
}

// ===== ガチャ(スキンガチャ・全画面) =====
const RARITY_RANK = { N:0, R:1, SR:2, SSR:3 };
function updateGachaWallet(){
  const w = loadWallet();
  document.getElementById('gachaDia').textContent = `💎 ${w.dia}`;
  /* モン晶。**ロビーのヘッダーと違って0個でも出す。**
     ロビーで隠しているのは「まだ関係ない人にまで3つ目を並べると名前と段位が押し出される」から。
     ガチャは被りでモン晶が手に入るまさにその画面なので、0から増える瞬間が見えたほうがよい
     (何も無いところへいきなり湧いて出るより分かる)。
     この関数は開いたときと引いたあとの両方で呼ばれるので、増えた直後にその場で数字が動く。 */
  const shardEl = document.getElementById('gachaShard');
  if(shardEl) shardEl.textContent = `${SHARD_ICON} ${w.shard}`;
}
function rarityCssColor(rarity, now){
  if(rarity==='SSR'){ const h=((now||0)*0.12)%360; return `hsl(${h},90%,63%)`; }
  return RARITIES[rarity].color;
}
// --- ガチャカウンター(ゲージ・カタログ) ---
/* 待機中だけ出す物の出し入れ。**引くボタンとカタログは同じタイミングで消える**
   (演出中と結果表示中は隠す)。増やすたびに3か所へ足す作りにしないよう、ここ1か所にまとめる。
   display ではなく visibility を使うのは、消えた瞬間に場所が詰まって
   演出の中心がずれるのを避けるため。 */
function setGachaIdleUiVisible(on){
  gachaLiveSet(on);
  const v = on ? 'visible' : 'hidden';
  ['gachaButtons','gachaCatalogRow','gachaPickup','gachaBottom'].forEach(id=>{
    const el = document.getElementById(id);
    if(el) el.style.visibility = v;
  });
}
function updateGachaCounterUI(){
  const raid = (typeof gachaMode!=='undefined') && gachaMode==='raid';
  const max = raid ? RAID_GACHA_CATALOG_AT : GACHA_SSR_CATALOG_AT;
  const cnt = raid ? Math.min(RAID_GACHA_CATALOG_AT, loadRaidGachaCount().count) : loadGachaCount().count;
  document.getElementById('gachaCountNum').textContent = `${cnt} / ${max}`;
  document.getElementById('gachaGaugeFill').style.width = `${Math.min(100, cnt/max*100)}%`;
  // 節目はモードで中身が変わる(レイドは100連の1つだけ)
  const ms1 = document.getElementById('gachaMs1'), ms2 = document.getElementById('gachaMs2');
  ms1.dataset.at = raid ? RAID_GACHA_CATALOG_AT : GACHA_SR_CATALOG_AT;
  ms1.querySelector('.gacha-ms-label').innerHTML = raid ? `${RAID_GACHA_CATALOG_AT}<br>SSR` : `${GACHA_SR_CATALOG_AT}<br>SR`;
  ms2.classList.toggle('hidden', raid);
  document.getElementById('gachaMsNote').innerHTML = raid
    ? `${RAID_GACHA_CATALOG_AT}回でレイド特効スキンを含む<b class="rar-SSR">${CATALOG_LABEL.raidSsr}</b>を付与！(1回限り)`
    : `100回で<b class="rar-SR">${CATALOG_LABEL.sr}</b>、200回で<b class="rar-SSR">${CATALOG_LABEL.ssr}</b>を付与！`;
  // 節目の位置はゲージの最大値に対する割合で置く。
  // レイドは100連が最大なので、同じ「100」でも右端に来る(スキンガチャでは真ん中)
  document.querySelectorAll('.gacha-milestone').forEach(m=>{
    const at = +m.dataset.at;
    m.style.left = `${Math.max(0, Math.min(100, at/max*100))}%`;
    m.classList.toggle('reached', cnt>=at);
  });
  // 表示するカタログはタブごとに分ける(レイドタブに通常カタログを混ぜない)
  const cats = loadCatalogs();
  const shown = raid ? ['raidSsr'] : ['sr', 'ssr'];
  const row = document.getElementById('gachaCatalogRow');
  row.innerHTML = shown.filter(k=>cats[k]>0).map(k=>
    `<button class="gacha-catalog-btn ${k==='sr'?'sr':'ssr'}" data-cat="${k}">🎫 ${CATALOG_LABEL[k]} ×${cats[k]}</button>`
  ).join('');
  row.querySelectorAll('.gacha-catalog-btn').forEach(btn=>{
    btn.addEventListener('click', ()=> openCatalogModal(btn.dataset.cat));
  });
}
/* --- レイドガチャ ---
   スキンガチャと同じ画面をタブで切り替える。抽選そのものは共用で、違うのは
   「SSR枠の中身」と「カタログの節目(100連で1枚だけ・以降は数えない)」の2つだけ。 */
let gachaMode = 'skin';   // 'skin' | 'raid'
function setGachaMode(mode){
  gachaMode = (mode==='raid') ? 'raid' : 'skin';
  document.querySelectorAll('.gacha-tab').forEach(t=>t.classList.toggle('active', t.dataset.gacha===gachaMode));
  const raid = gachaMode==='raid';
  /* ピックアップの名前は両タブともピックアップの定数から作る(スキン側は日替わり。
     data.js の gachaPickupOfToday() / RAID_GACHA_PICKUP_IDS / RAID_GACHA_PICKUP_LABEL
     を変えればここも追従する)。
     **入れるのは名前だけ。** 「PICK UP」の札はHTML側に固定で置いてあるので、
     ここで飾りの文字を混ぜない(名前が長いときに札ごと切れてしまう)。
     どちらも2体以上並ぶことがあり、名前を連結すると札の幅で切れるので、
     キャンペーン名(label/RAID_GACHA_PICKUP_LABEL)があればそれを出す。 */
  const pickupName = (id, alt)=> SSR_SKINS[id] ? skinMeta(id).name : alt;
  const todayPickup = (typeof gachaPickupOfToday==='function') ? gachaPickupOfToday() : null;
  // 今日のピックアップが2体以上でキャンペーン名も無いときは「◯◯ほか」で複数いることが分かるようにする
  const todayTitle = ()=>{
    if(!todayPickup) return 'SSR';
    if(todayPickup.label) return todayPickup.label;
    const name = pickupName(todayPickup.ids[0], 'SSR');
    return todayPickup.ids.length > 1 ? `${name}ほか` : name;
  };
  document.getElementById('gachaTitlePickup').textContent = raid
    ? (RAID_GACHA_PICKUP_LABEL || pickupName(RAID_GACHA_PICKUP_IDS[0], 'レイド特効'))
    : todayTitle();
  /* 【日替わりの一言】「PICK UP」の札そのものへ日替わりであることを添える。
     レイドは日替わりではない(RAID_GACHA_PICKUP_IDSは版で固定)ので変えない。
     新しい要素は足さず、HTML側に既にある札(.gacha-pickup-tag)の文字を差し替えるだけ。 */
  const tagEl = document.querySelector('.gacha-pickup-tag');
  if(tagEl) tagEl.textContent = raid ? 'PICK UP' : gachaPickupUntil() ? `PICK UP ${gachaPickupUntil()}` : '本日のPICK UP';
  // 開催前は引けない。ボタンとゲージの上に「近日公開」を被せる
  const locked = raid && !raidGachaOpenNow();
  document.getElementById('gachaSoonMask').classList.toggle('hidden', !locked);
  document.getElementById('gachaSingleBtn').disabled = locked;
  document.getElementById('gachaTenBtn').disabled = locked;
  updateGachaCounterUI();
}
// レイドガチャのカウンター。100連で1回だけカタログを付与し、以降は数えない
function incrementRaidGachaCount(n){
  const c = loadRaidGachaCount(); const granted=[];
  for(let i=0;i<n;i++){
    if(c.done) break;
    c.count++;
    // 付与するのは専用の「レイドSSRスキンカタログ」(鉄塊の剣士を含む)
    if(c.count>=RAID_GACHA_CATALOG_AT){ c.done=true; addCatalog('raidSsr',1); granted.push('raidSsr'); }
  }
  saveRaidGachaCount(c);
  return granted;
}
// カウンターを進め、100/200到達でカタログ付与。200で1周してリセット
function incrementGachaCount(n){
  const c = loadGachaCount(); const granted=[];
  for(let i=0;i<n;i++){
    c.count++;
    if(!c.sr && c.count>=GACHA_SR_CATALOG_AT){ c.sr=true; addCatalog('sr',1); granted.push('sr'); }
    if(!c.ssr && c.count>=GACHA_SSR_CATALOG_AT){ addCatalog('ssr',1); granted.push('ssr'); c.count=0; c.sr=false; c.ssr=false; }
  }
  saveGachaCount(c);
  return granted;
}
// タイトル画面ではなくロビー(#startScreen)が表示されている時だけポップアップを出す。
// 未表示ならここでは何もせず、pending扱いのままにしておく(enterLobby()等から呼び直される)。
function maybeFlushPendingPromoPopups(){
  if(typeof tutorialBlocksPopups==='function' && tutorialBlocksPopups()) return; // チュートリアル中は後回し
  const startScr = document.getElementById('startScreen');
  if(!startScr || startScr.classList.contains('hidden')) return; // まだタイトル画面など→ロビーに来るまで待つ
  /* ログインボーナスが待っているならそちらが先。告知は保留のまま次にロビーへ来たときに出す
     (受け取りの画面を宣伝で覆わない)。 */
  if(pendingLoginBonusPopup) return;
  /* 【1回に1枚だけ】以前は3つとも出していたうえ、閉じると次が連鎖して出ていたので、
     起動するたびに広告を2〜3回閉じる作業から始まっていた。残りは保留のままで、
     次にロビーへ来たときに1枚だけ出る(告知そのものは閉じれば既読になるので出ない)。 */
  if(localStorage.getItem(SKIN_PROMO_PENDING_KEY)==='1'){ showSkinPromoPopup(); return; }
  if(localStorage.getItem(ROCK_SSR_PROMO_PENDING_KEY)==='1'){ showRockSsrPromoPopup(); return; }
  if(localStorage.getItem(METAG_GARURU_PROMO_PENDING_KEY)==='1'){ showMetagGaruruPromoPopup(); return; }
  if(localStorage.getItem(GANON_PROMO_PENDING_KEY)==='1'){ showGanonPromoPopup(); return; }
}
/* 告知の既読管理。更新履歴の未読判定(CHANGELOG_SEEN_KEY)と同じ作りで、
   **署名(=その告知の中身)が既読と違うときだけ出す。**
   一度閉じれば同じ告知は二度と出ず、ピックアップが変わって署名が変われば
   「新しい告知」として1回だけ出る。端末ごとの既読なのでアカウント同期には入れない。 */
function promoSeen(key, sig){ try{ return localStorage.getItem(key) === sig; }catch(err){ return false; } }
function markPromoSeen(key, sig){ try{ localStorage.setItem(key, sig); }catch(err){} }
// ログイン直後に出す告知はここへまとめる(呼び出し側で並べると足し忘れる)
function maybeShowLoginPromos(){
  maybeShowSkinGachaPromo();
  maybeShowRockSsrPromo();
  maybeShowMetagGaruruPromo();
  maybeShowGanonPromo();
}
// ===== スキンガチャ実装記念ポップアップ =====
// このバージョン以降にログインしたアカウントに一度だけ、ダイヤ500個付与+誘導ポップアップ
const SKIN_PROMO_KEY = 'aramon_promo_skingacha_v1';       // 受け取り済み(アカウント同期)
const SKIN_PROMO_PENDING_KEY = 'aramon_promo_pending_v1'; // 未確認=表示中(端末ローカル。SW自動リロードをまたいで残す)
const SKIN_PROMO_DIA = 500;
function showSkinPromoPopup(){
  const el = document.getElementById('skinPromoOverlay');
  if(el) el.classList.remove('hidden');
}
function dismissSkinPromoPopup(){
  try{ localStorage.removeItem(SKIN_PROMO_PENDING_KEY); }catch(e){}
  const el = document.getElementById('skinPromoOverlay');
  if(el) el.classList.add('hidden');
}
// 確認用: おりょうのアカウントは端末ごとに一度だけ記念フラグをリセットして再表示させる
function promoOryouResetIfNeeded(name){
  if(name !== 'おりょう') return;
  if(localStorage.getItem('aramon_promo_oryou_reset_v1')==='1') return;
  try{
    localStorage.setItem('aramon_promo_oryou_reset_v1','1');
    localStorage.removeItem(SKIN_PROMO_KEY); // 受け取り済みフラグを消す→再び付与+表示される
  }catch(e){}
}
function openGachaScreen(){
  if(typeof GACHA_FX!=='undefined' && GACHA_FX.on){ gfxTrkLoad(); gfxPicLoad(); }   // 引いてからでは間に合わない
  // レイド開催期間中はレイドガチャを最初に見せる(期間外は従来どおりスキンガチャ)
  setGachaMode(raidOpenNow() ? 'raid' : 'skin');
  updateGachaWallet();
  document.getElementById('gachaSingleCost').textContent = `💎 ${GACHA_COST_DIA_SINGLE}`;
  document.getElementById('gachaTenCost').textContent = `💎 ${GACHA_COST_DIA_TEN}`;
  document.getElementById('gachaResult').classList.add('hidden');
  document.getElementById('gachaRatesModal').classList.add('hidden');
  document.getElementById('gachaCatalogModal').classList.add('hidden');
  setGachaIdleUiVisible(true);
  updateGachaCounterUI();
  document.getElementById('gachaOverlay').classList.remove('hidden');
  gachaAnimStart('idle');
}
function maybeShowSkinGachaPromo(){
  if(!accountState.loggedIn) return;                       // ログイン中のアカウントのみ
  if(localStorage.getItem(SKIN_PROMO_KEY)==='1') return;    // 既に受け取り済みなら出さない
  try{ localStorage.setItem(SKIN_PROMO_KEY,'1'); }catch(e){}
  try{ localStorage.setItem(SKIN_PROMO_PENDING_KEY,'1'); }catch(e){} // ボタンを押すまで表示を維持
  addWallet(0, SKIN_PROMO_DIA);                             // ダイヤ500個付与(saveWalletがsync予約)
  accountMarkDirty();                                       // フラグもサーバーへ同期
  updateAccountBar();
  maybeFlushPendingPromoPopups();
  pushToast(`スキンガチャ実装記念！ 💎+${SKIN_PROMO_DIA}`);
}
document.getElementById('skinPromoCloseBtn').addEventListener('click', ()=>{
  dismissSkinPromoPopup();
});
document.getElementById('skinPromoGachaBtn').addEventListener('click', ()=>{
  dismissSkinPromoPopup();
  openGachaScreen();
});
// SW自動リロード等で消えても、未確認(保留中)ならロビー表示時に再表示する(maybeFlushPendingPromoPopups)
maybeFlushPendingPromoPopups();

/* ===== ピックアップSSR実装記念ポップアップ =====
   **一度閉じたら出さない。ピックアップが変わったときだけ新しい告知として1回出す。**
   (以前はログインのたび毎回出していたため、起動の初手が広告を閉じる作業になっていた)
   ダイヤ500個の付与は1アカウント1回のみ。
   出す画像・文言はスキンガチャのピックアップ(data.js の gachaPickupOfToday())から
   作るので、ピックアップが変わるとポップアップの絵も宣伝文も自動で入れ替わる
   (要素のIDは番長・轟のときのまま)。
   【2026-09-07】ピックアップが日替わりになったので、**署名(rockSsrPromoSignature)は
   「今のピックアップの中身」から切り離してある。** 今のピックアップそのものを署名に
   すると、日替わりのたびに「新しい告知」として毎日ポップアップが出てしまうため。 */
const ROCK_SSR_PROMO_KEY = 'aramon_promo_rockssr_v1';       // ダイヤ受け取り済み(アカウント同期)
const ROCK_SSR_PROMO_PENDING_KEY = 'aramon_promo_rockssr_pending_v1'; // 未確認=表示中(端末ローカル)
const ROCK_SSR_PROMO_SEEN_KEY = 'aramon_promo_rockssr_seen_v1';       // 既読の署名(端末ローカル)
const ROCK_SSR_PROMO_DIA = 500;
/* ポップアップに出すピックアップ。レイド開催期間中はレイドガチャのピックアップに
   切り替える(画像は SKIN_MEDIA.promoImg から引くので、ツールで差し替えれば自動で入れ替わる)。 */
function promoIsRaidPickup(){ return typeof raidOpenNow==='function' && raidOpenNow(); }
// ポップアップに出す絵。レイド期間中はレイドガチャの告知画像(RAID_GACHA_PROMO_IMG)、それ以外はキャンペーンの絵
function promoPickupImgUrl(){
  if(promoIsRaidPickup())
    return (typeof RAID_GACHA_PROMO_IMG!=='undefined' && RAID_GACHA_PROMO_IMG)
      || ((typeof skinPromoImgUrl==='function' && typeof RAID_GACHA_PICKUP_IDS!=='undefined') ? skinPromoImgUrl(RAID_GACHA_PICKUP_IDS[0]) : null);
  return (typeof gachaPickupPromoImgUrl==='function') ? gachaPickupPromoImgUrl() : null;
}
// 画像の下に出す宣伝文。レイドのピックアップには無い(キャンペーンの文言なので)。
// スキン側は今日のピックアップ(gachaPickupOfToday)の promoLines を出す(無い日は何も出さない)
function promoPickupLines(){
  if(promoIsRaidPickup()) return [];
  const today = (typeof gachaPickupOfToday==='function') ? gachaPickupOfToday() : null;
  return (today && today.promoLines) || [];
}
function gachaPickupName(){
  if(promoIsRaidPickup()){
    if(typeof RAID_GACHA_PICKUP_LABEL!=='undefined' && RAID_GACHA_PICKUP_LABEL) return RAID_GACHA_PICKUP_LABEL;
    const rid = (typeof RAID_GACHA_PICKUP_IDS!=='undefined') ? RAID_GACHA_PICKUP_IDS[0] : null;
    return (typeof SSR_SKINS!=='undefined' && rid && SSR_SKINS[rid]) ? skinMeta(rid).name : 'SSR';
  }
  const today = (typeof gachaPickupOfToday==='function') ? gachaPickupOfToday() : null;
  if(!today) return 'SSR';
  if(today.label) return today.label;
  const id = today.ids[0];
  // 2体以上のときは「◯◯ほか」で複数いることが分かるようにする(名前を並べると札で切れるため)
  const first = (typeof SSR_SKINS!=='undefined' && id && SSR_SKINS[id]) ? skinMeta(id).name : 'SSR';
  return today.ids.length > 1 ? `${first}ほか` : first;
}
function showRockSsrPromoPopup(){
  const el = document.getElementById('rockSsrPromoOverlay');
  if(!el) return;
  const img = document.getElementById('rockSsrPromoImg');
  const url = promoPickupImgUrl();
  if(img && url && img.getAttribute('src') !== url){
    img.src = url;
    img.alt = `${gachaPickupName()}ピックアップ`;
  }
  /* 宣伝文。**箱の高さは中身で決めない**ので、文が有るときだけ画像側に
     キャプション用のクラスを付けて画像の上限を下げる(メタルドラゴンの告知と同じ作り)。 */
  const cap = document.getElementById('rockSsrPromoCaption');
  const lines = promoPickupLines();
  if(cap){
    cap.innerHTML = '';
    lines.forEach(t=>{ const d=document.createElement('div'); d.textContent=t; cap.appendChild(d); });
    cap.classList.toggle('hidden', !lines.length);
  }
  if(img) img.classList.toggle('skin-promo-img-caption', !!lines.length);
  el.classList.remove('hidden');
}
/* この告知の署名。レイド側は今までどおり**今のピックアップそのもの**を署名にしてある
   ので、レイドガチャのピックアップを差し替えれば自動的に「新しい告知」として1回だけ出る
   (対応表を手で持たない。この挙動は変えない)。
   スキン側は【2026-09-07】ピックアップが日替わりになったのに合わせて、署名を今日の
   ピックアップの中身から切り離した固定値にした。中身そのものを署名にしてしまうと、
   曜日が変わるたびに「新しい告知」としてポップアップが毎日出てしまうため。
   「日替わりピックアップというローテーションが始まったこと」自体を1つの告知として扱う
   ——**中身を作り直したら署名を上げる**と、新しい告知として1回だけ出る
   (メタルドラゴン・シママライガーの固定署名と同じ考え方)。 */
const GACHA_PICKUP_ROTATION_PROMO_SIG = 'gacha:daily-rotation-v1';
function rockSsrPromoSignature(){
  if(promoIsRaidPickup()){
    const rids = (typeof RAID_GACHA_PICKUP_IDS!=='undefined' && RAID_GACHA_PICKUP_IDS) ? RAID_GACHA_PICKUP_IDS.join(',') : '';
    return 'raid:' + rids;
  }
  return GACHA_PICKUP_ROTATION_PROMO_SIG;
}
function dismissRockSsrPromoPopup(){
  markPromoSeen(ROCK_SSR_PROMO_SEEN_KEY, rockSsrPromoSignature());   // 閉じた=既読。同じ告知は二度と出さない
  try{ localStorage.removeItem(ROCK_SSR_PROMO_PENDING_KEY); }catch(e){}
  const el = document.getElementById('rockSsrPromoOverlay');
  if(el) el.classList.add('hidden');
  /* 【連鎖しない】以前はここで次の告知(メタルドラゴン・シママライガー)を続けて出していたので、
     閉じた瞬間にもう1枚出て、2枚続けて閉じさせていた。残りの告知は次にロビーへ来たときに出る。 */
}
function maybeShowRockSsrPromo(){
  if(!accountState.loggedIn) return;                            // ログイン中のアカウントのみ
  const alreadyGranted = localStorage.getItem(ROCK_SSR_PROMO_KEY)==='1';
  if(!alreadyGranted){
    // ダイヤ付与は1回のみ
    try{ localStorage.setItem(ROCK_SSR_PROMO_KEY,'1'); }catch(e){}
    addWallet(0, ROCK_SSR_PROMO_DIA);                            // ダイヤ500個付与(saveWalletがsync予約)
    accountMarkDirty();                                          // フラグもサーバーへ同期
    updateAccountBar();
    // ピックアップが2体のときは名前でなくキャンペーン名が入るので「SSR◯◯」とは書かない
    pushToast(`${gachaPickupName()}ピックアップ記念！ 💎+${ROCK_SSR_PROMO_DIA}`);
  }
  if(promoSeen(ROCK_SSR_PROMO_SEEN_KEY, rockSsrPromoSignature())) return;  // 一度閉じた告知は出さない
  try{ localStorage.setItem(ROCK_SSR_PROMO_PENDING_KEY,'1'); }catch(e){}   // ボタンを押すまで表示を維持
  maybeFlushPendingPromoPopups();
}
document.getElementById('rockSsrPromoCloseBtn').addEventListener('click', ()=>{
  dismissRockSsrPromoPopup();
});
document.getElementById('rockSsrPromoGachaBtn').addEventListener('click', ()=>{
  dismissRockSsrPromoPopup();
  openGachaScreen();
});
// SW自動リロード等で消えても、未確認(保留中)ならロビー表示時に再表示する(maybeFlushPendingPromoPopups)

/* ===== SSRメタルドラゴン・シママライガー実装記念ポップアップ =====
   ダイヤ等の付与は無い告知だけ。**一度閉じたら二度と出さない。**
   告知の中身が固定なので署名も固定の文字列にしてある。**中身を作り直したら署名を上げる**と、
   新しい告知として1回だけ出る(更新履歴の未読判定と同じ考え方)。 */
const METAG_GARURU_PROMO_PENDING_KEY = 'aramon_promo_metaggaruru_pending_v1'; // 未確認=表示中
const METAG_GARURU_PROMO_SEEN_KEY = 'aramon_promo_metaggaruru_seen_v1';       // 既読の署名
const METAG_GARURU_PROMO_SIG = 'metaggaruru_v1';                              // 告知の中身を変えたら上げる
function showMetagGaruruPromoPopup(){
  const el = document.getElementById('metagGaruruPromoOverlay');
  if(el) el.classList.remove('hidden');
}
function dismissMetagGaruruPromoPopup(){
  markPromoSeen(METAG_GARURU_PROMO_SEEN_KEY, METAG_GARURU_PROMO_SIG);   // 閉じた=既読
  try{ localStorage.removeItem(METAG_GARURU_PROMO_PENDING_KEY); }catch(e){}
  const el = document.getElementById('metagGaruruPromoOverlay');
  if(el) el.classList.add('hidden');
}
function maybeShowMetagGaruruPromo(){
  if(promoSeen(METAG_GARURU_PROMO_SEEN_KEY, METAG_GARURU_PROMO_SIG)) return;  // 一度閉じた告知は出さない
  try{ localStorage.setItem(METAG_GARURU_PROMO_PENDING_KEY,'1'); }catch(e){}  // ボタンを押すまで表示を維持
  maybeFlushPendingPromoPopups();
}
document.getElementById('metagGaruruPromoCloseBtn').addEventListener('click', ()=>{
  dismissMetagGaruruPromoPopup();
});
document.getElementById('metagGaruruPromoGachaBtn').addEventListener('click', ()=>{
  dismissMetagGaruruPromoPopup();
  openGachaScreen();
});
// SW自動リロード等で消えても、未確認(保留中)ならロビー表示時に再表示する(maybeFlushPendingPromoPopups)

/* ===== SSR怨霊の冥王鳥(シーズン2パス最終報酬)実装記念ポップアップ =====
   ダイヤ等の付与は無い告知だけ。**一度閉じたら二度と出さない。**
   ガチャではなくシーズンパスへ誘導する(ミッション画面のシーズンタブを開く)。
   告知の中身が固定なので署名も固定の文字列にしてある。**中身を作り直したら署名を上げる**と、
   新しい告知として1回だけ出る(メタルドラゴン・シママライガーの告知と同じ作り)。 */
const GANON_PROMO_PENDING_KEY = 'aramon_promo_ganon_pending_v1'; // 未確認=表示中
const GANON_PROMO_SEEN_KEY = 'aramon_promo_ganon_seen_v1';       // 既読の署名
const GANON_PROMO_SIG = 'ganon_v1';                              // 告知の中身を変えたら上げる
function showGanonPromoPopup(){
  const el = document.getElementById('ganonPromoOverlay');
  if(el) el.classList.remove('hidden');
}
function dismissGanonPromoPopup(){
  markPromoSeen(GANON_PROMO_SEEN_KEY, GANON_PROMO_SIG);   // 閉じた=既読
  try{ localStorage.removeItem(GANON_PROMO_PENDING_KEY); }catch(e){}
  const el = document.getElementById('ganonPromoOverlay');
  if(el) el.classList.add('hidden');
}
function maybeShowGanonPromo(){
  if(promoSeen(GANON_PROMO_SEEN_KEY, GANON_PROMO_SIG)) return;  // 一度閉じた告知は出さない
  try{ localStorage.setItem(GANON_PROMO_PENDING_KEY,'1'); }catch(e){}  // ボタンを押すまで表示を維持
  maybeFlushPendingPromoPopups();
}
document.getElementById('ganonPromoCloseBtn').addEventListener('click', ()=>{
  dismissGanonPromoPopup();
});
document.getElementById('ganonPromoSeasonBtn').addEventListener('click', ()=>{
  dismissGanonPromoPopup();
  document.getElementById('openMissionBtn').click();
  missionShowTab('season');
});
// SW自動リロード等で消えても、未確認(保留中)ならロビー表示時に再表示する(maybeFlushPendingPromoPopups)

document.getElementById('openGachaBtn').addEventListener('click', openGachaScreen);
document.getElementById('closeGachaBtn').addEventListener('click', ()=>{
  gachaAnimStop();
  document.getElementById('gachaOverlay').classList.add('hidden');
  gachaLiveSet(false);
});

// --- ガチャ演出(canvas): 円盤石が回り→光の柱→レアリティ色の球体 ---
const gachaAnim = { raf:null, phase:'idle', t0:0, results:[], count:1, orbs:[], onReveal:null };
// SSRのうち昇格演出対象(promoted)は、円盤/光の玉の演出だけSRとして扱う(見た目のみ。結果は変わらない)
function gachaEffRarity(r){
  if(!r) return 'N';
  return (r.rarity==='SSR' && r.promoted) ? 'SR' : r.rarity;
}
function gachaCanvasSize(){
  const cv = document.getElementById('gachaCanvas');
  const f = document.getElementById('gachaField');
  const w = f.clientWidth, h = f.clientHeight;
  const q = Math.min(2, window.devicePixelRatio || 1), W = Math.round(w*q), H = Math.round(h*q);   // 端末の細かさで描く(座標は画面のpxのまま)
  if(cv.width!==W) cv.width=W;
  if(cv.height!==H) cv.height=H;
  return { cv, w, h, q };
}
function gachaAnimStart(phase){
  gachaAnim.phase = phase; gachaAnim.done = false;
  gachaAnim.t0 = performance.now();
  if(!gachaAnim.raf) gachaAnim.raf = requestAnimationFrame(gachaAnimFrame);
}
function gachaAnimStop(){
  if(gachaAnim.raf){ cancelAnimationFrame(gachaAnim.raf); gachaAnim.raf=null; }
}
function gachaReveal(){
  if(!gachaAnim.onReveal) return;
  gachaAnim.done = true;
  const cb = gachaAnim.onReveal; gachaAnim.onReveal = null; cb();
}
/* 回す演出を立体で描く(cine3d.js の gacha)。描けたら true。
   色は下のレアリティから結果でいちばん良い物まで順に上がる。昇格するSSRは gachaEffRarity のとおりSRの色で止める */
function gachaDraw3D(g, w, h, q, elapsed, topR, now){
  const C = window.__aramonCine;
  if(!C || C.failed() || !C.ready()) return false;
  const spin = gachaAnim.phase==='spin', t = spin ? elapsed : C.gachaSpin + elapsed;
  const heat = ['N','R','SR','SSR'].slice(0, RARITY_RANK[topR] - RARITY_RANK.N + 1).map(r=> rarityCssColor(r, now));
  const orbs = spin ? [] : gachaAnim.orbs.map(o=> ({ x:o.x, y:o.y, r:o.r, color:rarityCssColor(o.rarity, now + o.seed*90), rank:RARITY_RANK[o.rarity] - RARITY_RANK.N }));
  const bg = g.createRadialGradient(w/2, h*0.45, 0, w/2, h*0.45, w*0.6);
  bg.addColorStop(0, 'rgba(10,14,26,0.55)'); bg.addColorStop(1, 'rgba(3,5,10,0.92)'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  return C.gacha(g, { w, h, q:Math.min(q, 1.5) }, t, spin ? -1 : elapsed, heat, orbs);
}
/* 演出中のタップで1段ずつ早送りする(回転 → 柱 → 結果)。鳴らし終えていない音は、進めた先で鳴らす */
function gachaSkip(){
  if(gachaAnim.phase==='spin' && typeof GACHA_FX!=='undefined' && GACHA_FX.on) gachaFxMute();
  if(gachaAnim.phase==='spin'){ gachaAnim.t0 = Math.min(gachaAnim.t0, performance.now() - 2400); if(gachaAnim.seTimer){ clearTimeout(gachaAnim.seTimer); gachaAnim.seTimer = 0; playSe('shuwaa'); } }
  else if(gachaAnim.phase==='rain') gachaReveal();
}
document.getElementById('gachaCanvas').addEventListener('click', gachaSkip);
function gachaAnimFrame(now){
  // 結果を出したあとは最後の絵のまま止める(上に結果や獲得演出が乗るので、裏で描き続けない)
  if(gachaAnim.phase==='rain' && !gachaAnim.onReveal && gachaAnim.done){ gachaAnim.raf = requestAnimationFrame(gachaAnimFrame); return; }
  // 待機中は見せるだけなので毎秒30コマまで(電池と発熱)
  if(gachaAnim.phase==='idle' && now - (gachaAnim.last || 0) < 30){ gachaAnim.raf = requestAnimationFrame(gachaAnimFrame); return; }
  gachaAnim.last = now;
  // フリーズ: 決めた時刻で描くのをやめる(最後の1コマが画面に残る)
  if(gachaAnim.phase==='spin' && gachaAnim.fx==='freeze' && (now - gachaAnim.t0)/1000 >= GFX_T.stop){ gachaAnim.raf = null; gachaReveal(); return; }
  const { cv, w, h, q } = gachaCanvasSize();
  const g = cv.getContext('2d');
  g.setTransform(q,0,0,q,0,0);
  g.clearRect(0,0,w,h);
  const cx=w/2, cy=h*0.46;
  const diskR = Math.min(w,h)*0.20;
  const elapsed = (now - gachaAnim.t0)/1000;
  const topR = gachaAnim.results.length ? gachaAnim.results.reduce((a,r)=>{ const er=gachaEffRarity(r); return RARITY_RANK[er]>RARITY_RANK[a]?er:a; },'N') : 'N';
  // 立体で描けるなら cine3d.js に任せる。下の drawDisk からは、使えない端末のための従来の絵
  if(gachaAnim.phase!=='idle' && gachaDraw3D(g, w, h, q, elapsed, topR, now)){
    if(gachaAnim.phase==='spin' && elapsed >= window.__aramonCine.gachaSpin){ buildGachaOrbs(w,h,cx,cy,diskR); gachaAnimStart('rain'); if(typeof GACHA_FX!=='undefined' && GACHA_FX.on) gachaFxOrbs(gachaAnim.orbs); }
    else if(gachaAnim.phase==='rain' && elapsed >= window.__aramonCine.gachaDropSec(gachaAnim.orbs.length)) gachaReveal();
    if(gachaAnim.raf) gachaAnim.raf = requestAnimationFrame(gachaAnimFrame);
    return;
  }
  const drawDisk = (ang, glow, glowColor)=>{
    // 厚みを焼き込んだ立体円盤石を回転描画する(厚みも一緒に回る)。顔の中心=画像中心。
    g.save(); g.translate(cx,cy);
    if(glow>0){ g.shadowBlur=40*glow; g.shadowColor=glowColor||'#fff'; }
    g.rotate(ang);
    if(imgIsReady(summonDiskThickImg)){
      const S = diskR*2.2; // 顔の直径が diskR*2 相当になるよう全体を拡縮
      g.drawImage(summonDiskThickImg, -S/2, -S/2, S, S);
    } else if(imgIsReady(summonDiskImg)){
      g.drawImage(summonDiskImg, -diskR, -diskR*0.62, diskR*2, diskR*1.24); // フォールバック(平ら)
    } else {
      g.beginPath(); g.ellipse(0,0,diskR,diskR*0.62,0,0,Math.PI*2); g.fillStyle='#c98d5a'; g.fill();
    }
    g.restore();
  };
  if(gachaAnim.phase==='idle'){
    // 表示中のタブ(スキン/レイド)のピックアップ告知画像を出す
    const promoImg = (typeof gachaPromoImgFor==='function') ? gachaPromoImgFor(gachaMode) : gachaPickupPromoImg;
    if(gachaLiveFrame(g, w, h, q, now)){ /* 立体で出せた */ }
    else if(imgIsReady(promoImg)){
      drawGachaKeyArt(g, promoImg, w, h, now);
    } else {
      // 画像未読込時の保険: 従来の白く光る円盤石+「回せ！」を出す
      const pulse = 0.4+0.3*Math.sin(now/380);
      drawDisk(0, pulse, '#ffffff');
      g.save(); g.translate(cx,cy);
      const ar = diskR*1.42, a0 = (now/600)%(Math.PI*2);
      g.strokeStyle='rgba(255,230,150,0.9)'; g.lineWidth=5; g.lineCap='round';
      g.beginPath(); g.arc(0,0,ar, a0, a0+Math.PI*1.4); g.stroke();
      const ae=a0+Math.PI*1.4, ax=Math.cos(ae)*ar, ay=Math.sin(ae)*ar;
      g.translate(ax,ay); g.rotate(ae+Math.PI/2);
      g.fillStyle='rgba(255,230,150,0.95)'; g.beginPath(); g.moveTo(0,-11); g.lineTo(9,6); g.lineTo(-9,6); g.closePath(); g.fill();
      g.restore();
      g.save(); g.textAlign='center'; g.font=`bold ${Math.round(Math.min(w,h)*0.09)}px 'Rajdhani',sans-serif`;
      g.fillStyle='#fff'; g.shadowBlur=14; g.shadowColor='rgba(255,200,80,0.9)';
      g.fillText('回せ！', cx, cy - diskR*1.9);
      g.restore();
    }
  } else if(gachaAnim.phase==='spin'){
    // 加速回転しながらレアリティ色に光る(回転時間は従来の倍)
    const p = Math.min(1, elapsed/2.4);
    const ang = (elapsed*elapsed)*7;
    drawDisk(ang, 0.5+p, rarityCssColor(topR, now));
    if(elapsed>=2.4){ buildGachaOrbs(w,h,cx,cy,diskR); gachaAnimStart('rain'); if(typeof GACHA_FX!=='undefined' && GACHA_FX.on) gachaFxOrbs(gachaAnim.orbs); }
  } else if(gachaAnim.phase==='rain'){
    // 各レアリティ色の光の柱を1本ずつ順番に落とし、消えると球体が残る
    const n = gachaAnim.orbs.length;
    const stagger = n>1 ? 0.16 : 0;
    const fallDur = 0.42, hold = 0.55;
    drawDisk(12, 0.5, rarityCssColor(topR, now));
    for(let i=0;i<n;i++){
      const o = gachaAnim.orbs[i];
      const local = elapsed - i*stagger;
      if(local < 0) continue;
      const col = rarityCssColor(o.rarity, now + o.seed*90);
      const fallP = Math.min(1, local/fallDur);
      if(fallP < 1){
        // 落ちてくる光の柱(その球体の位置へ)
        const topY = 0, lead = lerp(topY, o.y, fallP), halfW = o.r*1.5;
        g.save(); g.globalCompositeOperation='lighter';
        const grad=g.createLinearGradient(0,topY,0,lead);
        grad.addColorStop(0,'rgba(255,255,255,0)'); grad.addColorStop(0.65,col); grad.addColorStop(1,'#ffffff');
        g.fillStyle=grad; g.globalAlpha=0.9;
        g.beginPath(); g.moveTo(o.x-halfW*0.5,topY); g.lineTo(o.x+halfW*0.5,topY); g.lineTo(o.x+halfW,lead); g.lineTo(o.x-halfW,lead); g.closePath(); g.fill();
        g.restore();
      } else {
        // 柱が消えて球体が残る(出現直後は少し弾む)
        const pop = Math.min(1,(local-fallDur)/0.18);
        const rr = o.r*(0.7+0.3*pop);
        g.save(); g.shadowBlur=26; g.shadowColor=col;
        const rg=g.createRadialGradient(o.x,o.y,rr*0.1,o.x,o.y,rr);
        rg.addColorStop(0,'#ffffff'); rg.addColorStop(0.5,col); rg.addColorStop(1,'rgba(0,0,0,0)');
        g.fillStyle=rg; g.beginPath(); g.arc(o.x,o.y,rr,0,Math.PI*2); g.fill();
        g.restore();
      }
    }
    const total = (n-1)*stagger + fallDur + hold;
    if(elapsed>=total) gachaReveal();
  }
  if(gachaAnim.raf) gachaAnim.raf = requestAnimationFrame(gachaAnimFrame);
}
/* 待機中の主役を立体で見せる(スキンのタブだけ。レイドは専用の横長の絵がある)。
   ピックアップが複数いる日は順に入れ替え、名前もいま立っている1体にする(企画の名前がある日はそのまま) */
const GACHA_LIVE_SEC = 7;
let gachaLive = { on:false, i:-1, t0:0 };
function gachaLiveSet(on){
  gachaLive = { on, i:-1, t0:0 };
  const host = document.getElementById('gachaLive');
  host.classList.toggle('hidden', !on);
  if(!on) stageReturn(host);
}
function gachaLiveFrame(g, w, h, q, now){
  const host = document.getElementById('gachaLive'), pick = gachaPickupOfToday(), ids = pick.ids.filter(id=> SSR_SKINS[id]);
  if(!gachaLive.on || gachaMode !== 'skin' || !ids.length){ if(gachaLive.i >= 0){ gachaLive.i = -1; stageReturn(host); } return false; }
  const i = gachaLive.i < 0 ? 0 : (now - gachaLive.t0 > GACHA_LIVE_SEC*1000 && stageShowing(host) ? (gachaLive.i + 1)%ids.length : gachaLive.i);
  if(i !== gachaLive.i){
    gachaLive.i = i; gachaLive.t0 = now;
    const m = skinMeta(ids[i]);
    stageLend(host, m.element, ids[i], { act:'roar', turn:0.25, yaw:-0.6 });
    if(!pick.label) document.getElementById('gachaTitlePickup').textContent = m.name;
  } else if(gachaLive.t0 === now || !stageShowing(host)) gachaLive.t0 = now;
  const C = window.__aramonCine;
  if(!stageShowing(host) || !C) return false;
  const bg = g.createRadialGradient(w*0.59, h*0.45, 0, w*0.59, h*0.45, w*0.62);
  bg.addColorStop(0, '#2a2448'); bg.addColorStop(0.5, '#12132a'); bg.addColorStop(1, '#070a14'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const ok = C.stand(g, { x:host.offsetLeft, y:host.offsetTop, w:host.clientWidth, h:host.clientHeight, full:{ w, h } }, Math.min(q, 1.5), lobbyStage3D.cam, (now - gachaLive.t0)/1000 + 0.3, { color:'#ffc861', rain:true, power:0.75 });
  gachaShadeText(g, w, h);
  return ok;
}
/* 待機中の主役の絵。画面いっぱいに、奥から順に「ぼかした同じ絵 → 光の筋と床の輪 → 絵 → 火の粉」を重ねる。
   左下は説明とカウンターが乗るので暗く落とす。
   横長の告知画像は縁を溶かして背景になじませ、切り抜きの絵(正方形に近い)は光の中に立たせる。 */
let _gachaBlur = null;
function drawGachaKeyArt(g, img, w, h, now){
  const iw = img.naturalWidth || 1364, ih = img.naturalHeight || 768, wide = iw/ih > 1.4;
  if(!_gachaBlur || _gachaBlur.img !== img || _gachaBlur.w !== w || _gachaBlur.h !== h){
    // ぼかしは1回だけ作る(小さく描いて引き伸ばす)。縁を溶かした絵もここで作っておく
    const s = document.createElement('canvas'); s.width = 24; s.height = 12;
    const sg = s.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(img, 0, 0, 24, 12);
    const k = wide ? h/ih : Math.min(h*0.86/ih, w*0.50/iw);
    const a = document.createElement('canvas'); a.width = Math.max(1, Math.round(iw*k)); a.height = Math.max(1, Math.round(ih*k));
    const ag = a.getContext('2d'); ag.drawImage(img, 0, 0, a.width, a.height);
    if(wide){
      ag.globalCompositeOperation = 'destination-in';
      const m = ag.createLinearGradient(0, 0, a.width, 0);
      m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.16, '#000'); m.addColorStop(0.90, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
      ag.fillStyle = m; ag.fillRect(0, 0, a.width, a.height);
    }
    _gachaBlur = { img, w, h, s, a };
  }
  const { s, a } = _gachaBlur;
  const cx = wide ? w - a.width/2 : w*0.60, cy = wide ? h/2 : h*0.47;
  g.save();
  g.globalAlpha = wide ? 0.55 : 0.30; g.imageSmoothingQuality = 'high';
  g.drawImage(s, 0, 0, w, h);
  g.globalAlpha = 1;
  if(!wide){
    // 光の筋(ゆっくり回る)と床の輪
    g.save(); g.translate(cx, cy); g.globalCompositeOperation = 'lighter';
    for(let i=0;i<14;i++){
      g.rotate(Math.PI*2/14);
      g.save(); g.rotate(now*0.00004*(i%2?1:-1));
      const r = h*(0.72 + 0.14*Math.sin(i*2.1)), hw = r*(0.045 + 0.03*Math.sin(i*1.7));
      const lg = g.createLinearGradient(0, 0, r, 0);
      lg.addColorStop(0, 'rgba(255,214,120,0.20)'); lg.addColorStop(1, 'rgba(255,214,120,0)');
      g.fillStyle = lg; g.beginPath(); g.moveTo(0, 0); g.lineTo(r, -hw); g.lineTo(r, hw); g.closePath(); g.fill();
      g.restore();
    }
    g.restore();
    g.save(); g.translate(cx, h*0.88); g.scale(1, 0.20); g.globalCompositeOperation = 'lighter';
    const fr = h*0.52, fg = g.createRadialGradient(0, 0, fr*0.2, 0, 0, fr);
    fg.addColorStop(0, 'rgba(255,208,110,0.42)'); fg.addColorStop(1, 'rgba(255,208,110,0)');
    g.fillStyle = fg; g.fillRect(-fr, -fr, fr*2, fr*2);
    g.strokeStyle = 'rgba(255,224,150,0.60)'; g.lineWidth = 2;
    [0.62, 0.78].forEach((k2, i)=>{ g.beginPath(); const a0 = now*0.0003*(i?-1:1); g.arc(0, 0, fr*k2, a0, a0+Math.PI*1.6); g.stroke(); });
    g.restore();
  }
  const bob = wide ? 0 : Math.sin(now/900)*h*0.010;
  g.drawImage(a, cx - a.width/2, cy - a.height/2 + bob);
  gachaShadeText(g, w, h);
  // 火の粉
  g.globalCompositeOperation = 'lighter';
  for(let i=0;i<26;i++){
    const q = (now*0.00006*(0.6 + (i%5)*0.22) + i*0.381) % 1;
    const x = w*(0.30 + 0.68*((i*0.618)%1)) + Math.sin(now*0.0008 + i)*10, y = h*(1.02 - q*1.05);
    g.fillStyle = `rgba(255,${190+(i%3)*20},110,${(0.75*Math.sin(q*Math.PI)).toFixed(3)})`;
    g.beginPath(); g.arc(x, y, 0.8 + (i%3)*0.6, 0, Math.PI*2); g.fill();
  }
  g.restore();
}
// 左と下を落として、上に乗る名前とカウンターを読めるようにする
function gachaShadeText(g, w, h){
  const lg = g.createLinearGradient(0, 0, w*0.62, 0);
  lg.addColorStop(0, 'rgba(6,9,16,0.90)'); lg.addColorStop(0.55, 'rgba(6,9,16,0.42)'); lg.addColorStop(1, 'rgba(6,9,16,0)');
  g.fillStyle = lg; g.fillRect(0, 0, w, h);
  const bg = g.createLinearGradient(0, h*0.58, 0, h);
  bg.addColorStop(0, 'rgba(6,9,16,0)'); bg.addColorStop(1, 'rgba(6,9,16,0.86)');
  g.fillStyle = bg; g.fillRect(0, h*0.58, w, h*0.42);
}
function buildGachaOrbs(w,h,cx,cy,diskR){
  const n = gachaAnim.count;
  gachaAnim.orbs = [];
  if(n===1){
    const r = Math.min(w,h)*0.14;
    gachaAnim.orbs.push({ x:cx, y:cy-diskR*0.1, r, rarity:gachaEffRarity(gachaAnim.results[0]), seed:0 });
  } else {
    // 10連は画面の横幅いっぱいを使い、玉体も大きくする(5列×2行)
    const cols = 5;
    const marginX = w*0.05;
    const cellW = (w - marginX*2) / cols;
    const r = Math.min(cellW*0.44, h*0.15);   // セル幅と高さから大きめの半径を決める
    const rowGap = r*2.3;
    const rows = Math.ceil(n/cols);
    const gridH = (rows-1)*rowGap;
    const y0 = cy - diskR*0.15 - gridH*0.35;
    for(let i=0;i<n;i++){
      const col=i%cols, rowi=Math.floor(i/cols);
      gachaAnim.orbs.push({ x: marginX + cellW*(col+0.5), y: y0 + rowi*rowGap, r, rarity:gachaEffRarity(gachaAnim.results[i]), seed:i });
    }
  }
}

// SSR昇格演出(SRだと思わせる演出)が発生するかどうか。
// ・未取得(初めて手に入れた)SSRなら100%発生
// ・取得済(重複)SSRなら50%発生
// ガチャ以外(カタログ交換・シーズンパス報酬)でのSSR獲得にも共通で使う
function ssrShouldPromote(alreadyOwned){
  return alreadyOwned ? (Math.random()<0.5) : true;
}
function doGacha(count, opts){
  if(gachaAnim.phase!=='idle') return; // 演出中は無効
  if(gachaMode==='raid' && !raidGachaOpenNow()){ pushToast('レイドガチャは近日公開です'); return; }
  // チュートリアルの初回10連だけ無料(この判定は1回読むと消える)
  const tutFree = (typeof tutorialGachaIsFree==='function') && tutorialGachaIsFree(count);
  const cost = tutFree || (opts && opts.free) ? 0 : (count===10 ? GACHA_COST_DIA_TEN : GACHA_COST_DIA_SINGLE);
  const w = loadWallet();
  if(w.dia < cost){ pushToast('ダイヤが足りません'); return; }
  w.dia -= cost; saveWallet(w);
  // 抽選
  const results = [];
  for(let i=0;i<count;i++){
    const guaranteed = (count===10 && i===count-1); // 10連の10個目はSR以上確定
    let roll = gachaRollOne(guaranteed);
    // チュートリアルの確定枠。**付与も演出も結果表示もこの roll しか見ない**ので差し替えだけで足りる
    if(typeof tutorialRigGachaRoll==='function') roll = tutorialRigGachaRoll(roll, i, count);
    // レイドガチャのSSR枠はレイド特効スキンのピックアップに差し替える(全体2%のうち1%)
    if(gachaMode==='raid' && roll.kind==='skin' && roll.rarity==='SSR') roll.skinId = pickRaidGachaSsrSkinId();
    let dup = false, shardGain = 0;
    if(roll.kind==='item'){
      addBagItem(roll.key,1);
    } else {
      // 被りはダイヤではなくモン晶(交換所でプレミアムなアイテムに換える)
      if(isSkinOwned(roll.skinId)){ dup=true; shardGain=(roll.rarity==='SSR'?DUP_SSR_SHARD:DUP_SKIN_SHARD); addShards(shardGain); }
      else ownSkin(roll.skinId);
    }
    results.push({ ...roll, dup, shardGain, promoted: (roll.kind==='skin' && roll.rarity==='SSR') ? ssrShouldPromote(dup) : false });
  }
  const granted = gachaMode==='raid' ? incrementRaidGachaCount(count) : incrementGachaCount(count);
  // 強い演出(gacha_fx.js)。SSRが出ているときだけ種類が返る
  gachaPlay(results, count, granted, (typeof gachaFxPick==='function') ? gachaFxPick(results) : null);
}
/* 回す演出から結果の一覧まで。抽選と付与は済んでいる前提で、ここでは何も配らない(管理者の確認からも呼ぶ)。
   クラッシュは並んだ玉をSRに見せておいてから割る */
function gachaPlay(results, count, granted, fx){
  const fxOn = typeof GACHA_FX!=='undefined' && GACHA_FX.on;
  if(fxOn) results.forEach(r=>{ if(r.rarity==='SSR') r.promoted = fx==='crash'; });
  gachaAnim.fx = fx;
  gachaAnim.results = results; gachaAnim.count = count;
  // 演出開始
  setGachaIdleUiVisible(false);
  document.getElementById('gachaResult').classList.add('hidden');
  if(fxOn) gachaFxSpin(fx, results);
  else playSe('chupiin');
  if(!fxOn) gachaAnim.seTimer = setTimeout(()=>{ gachaAnim.seTimer = 0; playSe('shuwaa'); }, 2400); // 円盤石の回転(2.4秒)後、光の柱が降り始めるタイミング
  gachaAnim.onReveal = ()=>{
    // SSRが出ていたら、結果一覧の前に虹色の獲得演出を挟む(複数なら順番に。50%は昇格演出を経由)
    const ssrResults = results.filter(r=>r.kind==='skin' && r.rarity==='SSR');
    const reveal = ()=>{ if(fxOn) ssrResults.forEach(r=>{ r.promoted = false; }); runSsrRevealsThen(ssrResults, ()=>{ if(fx) gachaFxBgmBack(); showGachaResults(results, granted); }); };
    if(ssrResults.length && fx) gachaFxRun(fx, reveal);
    else if(ssrResults.length) reveal();
    else showGachaResults(results, granted);
  };
  gachaAnimStart('spin');
  if(fx==='flash') gachaReveal();
}
// ===== SSR獲得演出(虹色の全画面リビール) =====
let ssrRevealContinue = null;
/* SSR獲得の舞台(台・虹の柱・紋様)。モンスターのキャンバスの後ろに毎コマ描く。使えない端末では従来の虹の放射のまま */
let ssrFxRaf = 0;
function ssrRevealFxStart(element){
  cancelAnimationFrame(ssrFxRaf);
  const ov = document.getElementById('ssrRevealOverlay'), cv = document.getElementById('ssrRevealFx'), art = document.getElementById('ssrRevealArt'), C = window.__aramonCine;
  ov.classList.toggle('is-cine', !!(C && C.ready() && window.__aramonMon3D && window.__aramonMon3D.has(element)));
  if(!ov.classList.contains('is-cine')) return;
  const t0 = performance.now(), q = Math.min(1.5, window.devicePixelRatio || 1), g = cv.getContext('2d');
  const frame = ()=>{
    if(ov.classList.contains('hidden')) return;
    ssrFxRaf = requestAnimationFrame(frame);
    if(!stageShowing(art)) return;
    const w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w*q), H = Math.round(h*q);
    if(cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
    g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h);
    C.stand(g, { x:art.offsetLeft, y:art.offsetTop, w:art.clientWidth, h:art.clientHeight, full:{ w, h } }, q, lobbyStage3D.cam, (performance.now() - t0)/1000, { color:'#ffc861', rain:true, power:1, burst:true });
  };
  ssrFxRaf = requestAnimationFrame(frame);
}
function showSsrReveal(skinId, onContinue){
  const ov = document.getElementById('ssrRevealOverlay');
  const m = skinMeta(skinId);
  const url = skinnedIconDataUrl(skinId);
  // 昇格演出でBGMを止めていた場合はここで元のトラックへ戻す
  if(ssrPromoteBgmResumeTrack!==null){
    if(typeof bgmSetTrack==='function') bgmSetTrack(ssrPromoteBgmResumeTrack);
    ssrPromoteBgmResumeTrack = null;
  }
  document.getElementById('ssrRevealIcon').src = url || '';
  document.getElementById('ssrRevealText').textContent = `SSR ${m.name} 獲得！`;
  setLastSkinShare(skinId);   // 画面内のシェアボタンとガチャ結果の両方がこれを見る
  ov.classList.remove('hidden');
  ssrRevealFxStart(m.element);
  stageLend(document.getElementById('ssrRevealArt'), m.element, skinId, { act:'roar', turn:0.35 });
  ov.classList.remove('play'); void ov.offsetWidth; ov.classList.add('play'); // ループアニメーションを再スタート
  // 内蔵の大当たり音声をスキップまでループ再生
  const ownJack = typeof GACHA_FX!=='undefined' && GACHA_FX.on;
  if(ownJack) gfxJackpotStart(); else if(typeof startSsrJackpotLoop==='function') startSsrJackpotLoop();
  ssrRevealContinue = ()=>{
    ssrRevealContinue = null;
    if(ownJack) gfxJackpotStop(); else if(typeof stopSsrJackpotLoop==='function') stopSsrJackpotLoop();
    ov.classList.add('hidden'); ov.classList.remove('play');
    stageReturn(document.getElementById('ssrRevealArt'));
    if(onContinue) onContinue();
  };
}
function runSsrRevealsThen(ssrResults, done){
  let i=0;
  const step=()=>{
    if(i>=ssrResults.length){ done(); return; }
    const r = ssrResults[i++];
    if(r.promoted) runSsrPromotionSequence(r.skinId, ()=> showSsrReveal(r.skinId, step), { skippable: r.dup });
    else showSsrReveal(r.skinId, step);
  };
  step();
}
// ===== SSR昇格演出(SRだと思わせておいて、動画→タップ待ち画像を経てSSRリビールへ繋ぐ) =====
let ssrPromoteContinue = null;
// 昇格演出を最後まで飛ばす関数(スキップボタンから呼ぶ)。演出中だけ入っている
let ssrPromoteSkipAll = null;
// 昇格演出中はBGMを止め、SSR獲得画面(showSsrReveal)の表示と同時に元のトラックへ戻す
let ssrPromoteBgmResumeTrack = null;
// 管理者確認ボタンで true にすると、演出中の状態を画面内の診断パネルに逐次表示する
// (通常プレイ中は false のままなので、プレイヤーに見えることはない)
let ssrPromoteDebugMode = false;
let ssrPromoteDebugLines = [];
function ssrPromoteDebugLog(line){
  if(!ssrPromoteDebugMode) return;
  console.log('[ssrPromote]', line);
  ssrPromoteDebugLines.push(line);
  const el = document.getElementById('ssrPromoteDebug');
  el.classList.remove('hidden');
  el.textContent = ssrPromoteDebugLines.join('\n');
}
/* 昇格演出は「共通(ssr_promote.*)」と「スキン専用(SKIN_MEDIA[skinId].promote)」の2種類の素材があり、
   下の関数群で1本ずつの素材(media)と、その再生順(stages)を組み立てる。
   se/ensureSeはSE本体・先読み関数を直接参照する(audio.jsのconstはwindowのプロパティにならないため、
   文字列キー+window[...]でのルックアップは常にundefinedになり無音になってしまう。直接参照で回避する)。 */
function ssrPromotionDefaultMedia(){
  return {
    label: '共通',
    videoWebm: 'video/ssr_promote.webm', videoMp4: 'video/ssr_promote.mp4',
    se: (typeof seSsrPromote!=='undefined') ? seSsrPromote : null,
    ensureSe: (typeof ensureSsrPromoteSeBuffer==='function') ? ensureSsrPromoteSeBuffer : null,
    skipTapImage: false, safetyMs: 4000,
  };
}
function ssrPromotionSkinMedia(skinId){
  const p = (typeof skinMediaOf==='function' && skinMediaOf(skinId) || {}).promote;
  if(!(p && p.video)) return null;
  return {
    label: '専用',
    videoWebm: p.video + '.webm', videoMp4: p.video + '.mp4',
    se: (typeof skinPromoteSe==='function') ? skinPromoteSe(skinId) : null,
    ensureSe: (typeof ensureSkinPromoteSe==='function') ? ()=>ensureSkinPromoteSe(skinId) : null,
    // 専用動画があるスキンは音声も付いているので、タップ待ち画像を挟まず直接リビールへ進む
    skipTapImage: p.skipTapImage !== false,
    safetyMs: p.safetyMs || 20000,   // 動画+音声が終わらないときの保険(動画より長く取る)
  };
}
/* リビール画面(showSsrReveal)で流すBGM区分をここ1か所だけで決める。
   SKIN_MEDIA[skinId].promote.bgmOnReveal で明示指定があればそれを使うが、
   指定が無くても「自分専用のlastBattle曲を持っているならそれを使う」を既定にする
   (専用動画の有無やSKIN_MEDIAの書き方に関わらず必ずここを通るので、
   新しいSSRを追記した際にbgmOnRevealを書き忘れても、前に流れていた別SSRのBGMが
   鳴り続けたままになる事故が起きない。実際にメタルドラゴンでこの書き忘れが起きた)。
   専用BGMを何も持たないSSRはnullを返し、呼び出し元がリビール前のトラックへ戻す。 */
function ssrRevealBgmTrack(skinId){
  const media = (typeof skinMediaOf==='function' && skinMediaOf(skinId)) || null;
  if(!media || typeof skinBgmTrack!=='function') return null;
  const p = media.promote || {};
  const slot = p.bgmOnReveal || (media.bgm && media.bgm.lastBattle ? 'lastBattle' : null);
  return slot ? skinBgmTrack(skinId, slot) : null;
}
/* 再生する順番。**専用の昇格演出を持つスキンは、共通(ssr_promote)を前に挟んでから専用へ進む。**
   専用を持たないSSRは共通1本だけで、従来とまったく同じ動き(タップ待ち画像→リビール)。
   段を増やしたいときはこの配列に足すだけでよい(再生側はstagesを順番に回すだけ)。 */
function ssrPromotionStages(skinId){
  const skin = ssrPromotionSkinMedia(skinId);
  return skin ? [ssrPromotionDefaultMedia(), skin] : [ssrPromotionDefaultMedia()];
}
/* 昇格演出の全体。BGMの停止/復帰とオーバーレイの開閉は「通し」で1回ずつ行い、
   動画1本ぶんの再生は runSsrPromotionStage に任せる(段が何本でも同じ流れになる)。 */
/* opts.skippable=true で右下にスキップを出す。**すでに持っているスキンのときだけ**渡すこと
   (初めて手に入れたSSRの演出は飛ばせない。そこが一番の見せ場なので)。
   持っているかどうかは呼ぶ側からもらう: 演出が始まる時点では ownSkin() 済みで
   isSkinOwned() が必ず true になっており、ここでは見分けられないため。 */
function runSsrPromotionSequence(skinId, onContinue, opts){
  const stages = ssrPromotionStages(skinId);
  const ov = document.getElementById('ssrPromoteOverlay');
  const skipBtn = document.getElementById('ssrPromoteSkip');
  skipBtn.classList.toggle('hidden', !(opts && opts.skippable));
  const debugEl = document.getElementById('ssrPromoteDebug');
  if(ssrPromoteDebugMode) debugEl.classList.remove('hidden'); else debugEl.classList.add('hidden');
  // 昇格演出中はBGMを止める。SSR獲得画面(showSsrReveal)表示時に元のトラック
  // (またはssrRevealBgmTrackが決めるそのSSR専用トラック)へ切り替える
  if(typeof bgmSetTrack==='function' && typeof bgmDesiredTrack==='function'){
    ssrPromoteBgmResumeTrack = ssrRevealBgmTrack(skinId) || bgmDesiredTrack();
    // スキン専用BGM(bgm_*.mp3)は試合開始時にしか先読みされないため、ここで切替前
    // (動画再生中の十数〜20秒)に読み込みを始めておく。先読みなしだとバッファが無い状態で
    // start()が無視され、リビール時に無音のままになる
    if(ssrPromoteBgmResumeTrack && ssrPromoteBgmResumeTrack.indexOf('skinBgm:')===0
       && typeof ensureSkinBgmBuffers==='function') ensureSkinBgmBuffers(ssrPromoteBgmResumeTrack.split(':')[1]);
    bgmSetTrack(null);
  }
  ov.classList.remove('hidden');
  let idx = 0;
  const runNext = ()=>{
    if(idx >= stages.length){
      ssrPromoteContinue = null;
      ssrPromoteSkipAll = null;
      skipBtn.classList.add('hidden');
      ov.classList.add('hidden');
      if(onContinue) onContinue();
      return;
    }
    const media = stages[idx++];
    ssrPromoteDebugLog(`--- ${idx}/${stages.length} ${media.label}の昇格演出 ---`);
    runSsrPromotionStage(media, skinId, runNext);
  };
  /* スキップ。**残りの段をまとめて飛ばす**(共通→専用の2本立てのとき、
     1本目だけ飛ばしても続きが始まって「飛ばせていない」と感じるため)。
     idx を終端まで進めてから、段ごとの後片付け(ssrPromoteContinue)へ渡す。
     こうすると終了の処理が runNext 1か所のままで、片付け漏れが起きない。 */
  ssrPromoteSkipAll = ()=>{
    ssrPromoteDebugLog('→ スキップが押された(残りの段をまとめて終了)');
    idx = stages.length;
    stages.forEach(m=>{ if(m.se && m.se.stop) m.se.stop(); });  // 鳴っている音も止める
    const video = document.getElementById('ssrPromoteVideo');
    video.pause(); video.classList.add('hidden');
    document.getElementById('ssrPromoteTapImg').classList.add('hidden');
    if(ssrPromoteContinue) ssrPromoteContinue();
    else runNext();     // まだ段が始まっていない(ありえないが)ときの保険
  };
  runNext();
}
// 昇格演出の1段(動画1本+同時に鳴らす音声)。終わったら onStageEnd を呼ぶ。
// オーバーレイの開閉とBGMは呼び出し元(runSsrPromotionSequence)が持つ。
function runSsrPromotionStage(media, skinId, onStageEnd){
  const video = document.getElementById('ssrPromoteVideo');
  const tapImg = document.getElementById('ssrPromoteTapImg');
  video.classList.remove('hidden'); tapImg.classList.add('hidden');
  // 動画ファイル自体は音無し(音声はWeb Audio側のSEを別途同時再生する)。
  // ミュートにしておくと自動再生がブロックされにくく、映像の頭切れも防げる。
  video.muted = true;
  // このスキン専用の動画ソースへ差し替える(source子要素のsrcを書き換えてload()し直す)
  // type属性で対象を選ぶ(子要素の並び順に依存すると、拡張子とtypeが食い違って再生できなくなる)
  const sourceMp4 = video.querySelector('source[type="video/mp4"]');
  const sourceWebm = video.querySelector('source[type="video/webm"]');
  if(sourceMp4) sourceMp4.src = media.videoMp4;
  if(sourceWebm) sourceWebm.src = media.videoWebm;
  video.load();
  ssrPromoteDebugLog(`skinId=${skinId} 動画src(webm)=${media.videoWebm} 動画src(mp4)=${media.videoMp4}`);
  let advanced = false;
  const finish = (reason)=>{
    if(advanced) return; advanced = true;
    ssrPromoteDebugLog(`→ この段の演出終了・次へ (${reason})`);
    clearTimeout(safetyTimer);
    video.classList.add('hidden'); video.pause();
    if(ssrPromoteContinue) ssrPromoteContinue(); // 後片付けも含めてここで実行される
  };
  const showTapImage = (reason)=>{
    if(advanced) return; advanced = true;
    ssrPromoteDebugLog(`→ タップ待ち画像を表示 (${reason})`);
    clearTimeout(safetyTimer);
    video.classList.add('hidden'); video.pause();
    tapImg.classList.remove('hidden');
  };
  // このスキンの昇格演出は「タップ待ち画像なし」の設定なら、動画終了時に直接次へ進む
  const onMediaEnd = (reason)=> media.skipTapImage ? finish(reason) : showTapImage(reason);
  // 動画が読み込み・再生に失敗しても(端末やファイル欠落等)必ず先へ進める
  video.onerror = ()=>{
    const err = video.error;
    ssrPromoteDebugLog(`❌ 動画onerror: code=${err&&err.code} message=${err&&err.message}`);
    onMediaEnd('動画エラー');
  };
  video.onended = ()=>{ ssrPromoteDebugLog('✅ 動画再生完了(ended)'); onMediaEnd('再生完了'); };
  video.onplaying = ()=> ssrPromoteDebugLog('✅ 動画再生開始(playing)');
  video.onstalled = ()=> ssrPromoteDebugLog('⚠️ 動画stalled');
  video.onwaiting = ()=> ssrPromoteDebugLog('⚠️ 動画waiting');
  // 万一どちらのイベントも発火しない場合の保険(動画の長さに応じてmedia.safetyMsを使う)
  const safetyTimer = setTimeout(()=>onMediaEnd('セーフティタイムアウト'), media.safetyMs);
  try{ video.currentTime = 0; }catch(err){ ssrPromoteDebugLog(`⚠️ currentTime設定失敗: ${err.message}`); }
  /* 動画ファイル自体は音無しで、音声はWeb Audio側から同時に鳴らす。
     音声の読み込みが間に合っていないと無音のまま演出が流れてしまうので、
     再生を始める前にデコードの完了を待つ(待てなければ映像だけで進める)。
     待ってから両方を始めるので、映像と音声がずれることもない。 */
  const startPlayback = ()=>{
    /* 【もう終わっているなら再生を始めない】音声の読み込み待ちのあいだにスキップされると、
       あとから play() が走って「消したはずの動画が裏で再生される」状態になる。
       (実際に、スキップ直後は video.paused が false のままだった) */
    if(advanced){ ssrPromoteDebugLog('→ すでに終了しているので再生しない'); return; }
    video.play().then(()=>{
      ssrPromoteDebugLog(`▶️ play()成功 currentSrc=${video.currentSrc}`);
      if(media.se && !media.se.play()){
        ssrPromoteDebugLog('⚠️ 音声を鳴らせなかった(SE音量0、または読み込み失敗)');
      }
    }).catch((err)=>{
      ssrPromoteDebugLog(`❌ play()失敗: ${err.name} ${err.message} currentSrc=${video.currentSrc||'(なし)'}`);
      onMediaEnd('play失敗');
    });
  };
  if(media.se && typeof media.se.ready==='function'){
    if(media.ensureSe) media.ensureSe();
    // 待ち時間はセーフティより十分短くする(待っている間に演出が打ち切られないように)
    media.se.ready(Math.min(6000, Math.max(1500, media.safetyMs/3))).then((ok)=>{
      ssrPromoteDebugLog(ok ? '✅ 音声の読み込み完了。動画と同時に鳴らす' : '⚠️ 音声の読み込みが間に合わないので映像だけで進める');
      startPlayback();
    });
  } else {
    if(media.ensureSe) media.ensureSe();
    startPlayback();
  }
  // タップ待ち画像のタップ(ssrPromoteOverlayのclick)からもここへ来る。
  // 次の段があればそれを始め、無ければ通し全体の後始末へ進む(onStageEnd = runNext)
  ssrPromoteContinue = ()=>{
    ssrPromoteContinue = null;
    // この段はもう終わり。**待ち合わせ中の startPlayback を動かさないための印でもある**
    advanced = true;
    clearTimeout(safetyTimer);
    video.onended = null; video.onerror = null; video.onplaying = null; video.onstalled = null; video.onwaiting = null;
    video.pause(); video.classList.add('hidden');
    if(onStageEnd) onStageEnd();
  };
}
// 開発・管理者確認用: 3つの素材(動画mp4/動画webm/画像)が実際に読み込めるかをHTTPステータスで確認する。
// (端末のHTTPキャッシュに古い404が残っていると、ファイルを正しく置いても再現し続けるため
//  cache:'no-store' で必ずサーバーへ問い合わせる)
async function checkAssetUrls(urls){
  const check = async (url)=>{
    try{
      const res = await fetch(url, { cache:'no-store' });
      const len = res.headers.get('content-length');
      return `${url}: HTTP ${res.status}${res.ok?'':'(失敗)'} / ${res.headers.get('content-type')||'?'}${len?` / ${len}bytes`:''}`;
    }catch(err){ return `${url}: 通信エラー(${err.message})`; }
  };
  return Promise.all(urls.map(check));
}
async function checkSsrPromoteAssets(){
  const [v, vw, i] = await checkAssetUrls(['video/ssr_promote.mp4', 'video/ssr_promote.webm', 'images/ssr_promote_tap.jpg']);
  console.log('[ssrPromote] asset check:', v, '|', vw, '|', i);
  return { video: v, videoWebm: vw, img: i };
}
// スキンごとの昇格演出の素材確認は adminRunPromoteCheck が SKIN_MEDIA から直接URLを作る
document.getElementById('ssrPromoteTapImg').addEventListener('load', ()=>{
  ssrPromoteDebugLog('✅ タップ待ち画像 読み込み成功');
});
document.getElementById('ssrPromoteTapImg').addEventListener('error', ()=>{
  console.warn('[ssrPromote] images/ssr_promote_tap.jpg の読み込みに失敗しました(ファイルが配置されているか確認してください)。画面タップでは先へ進めます。');
  ssrPromoteDebugLog('❌ タップ待ち画像 読み込み失敗(404等)。画面タップでは先へ進めます');
});
document.getElementById('ssrPromoteOverlay').addEventListener('click', ()=>{
  // 動画再生中はタップを無効化する(誤タップでスキップされないように)。
  // 動画が隠れた後(タップ待ち画像の表示中)だけタップに反応して先へ進む。
  const video = document.getElementById('ssrPromoteVideo');
  if(!video.classList.contains('hidden')) return;
  if(ssrPromoteContinue) ssrPromoteContinue();
});
/* 昇格演出のスキップ。オーバーレイ自身のクリック(タップで先へ)より先に止める。
   止めないと「スキップ→さらにタップ扱い」で2段ぶん進んでしまう。 */
document.getElementById('ssrPromoteSkip').addEventListener('click', (e)=>{
  e.stopPropagation();
  if(ssrPromoteSkipAll) ssrPromoteSkipAll();
});
document.getElementById('ssrRevealSkip').addEventListener('click', (e)=>{ e.stopPropagation(); if(ssrRevealContinue) ssrRevealContinue(); });
document.getElementById('ssrRevealOverlay').addEventListener('click', ()=>{ if(ssrRevealContinue) ssrRevealContinue(); });
function skinCellInner(skinId){
  const url = skinnedIconDataUrl(skinId);
  if(url) return `<img src="${url}" alt="">`;
  const m = skinMeta(skinId);
  return `<span class="gacha-cell-emoji">✨</span>`;
}
function showGachaResults(results, granted){
  const cells = results.map((r, i)=>{
    let inner, rarCls, name, dup='';
    if(r.kind==='item'){
      const it=PLAYER_ITEMS[r.key];
      inner=`<span class="gacha-cell-emoji">${it.icon}</span>`;
      rarCls=r.rarity.toLowerCase(); name=it.name;
    } else {
      const m=skinMeta(r.skinId);
      inner=skinCellInner(r.skinId);
      rarCls=r.rarity.toLowerCase(); name=m.name;
      if(r.dup) dup=`<span class="gacha-dup-dia">${SHARD_ICON}${r.shardGain}</span>`;
    }
    const skinAttr = r.kind==='skin' ? ` data-skin="${r.skinId}"` : '';
    return `<div class="gacha-cell ${rarCls}"${skinAttr} style="--i:${i}">
      <span class="gacha-rar-tag rar-${r.rarity}">${r.rarity}</span>${dup}
      ${inner}<span class="gacha-cell-name">${name}</span></div>`;
  }).join('');
  const cols = results.length>1 ? 5 : 1;
  let grantMsg='';
  for(const k of CATALOG_KINDS){
    if(!granted.includes(k)) continue;
    grantMsg += `<div class="rar-${k==='sr'?'SR':'SSR'}" style="font-weight:700;">${CATALOG_LABEL[k]}を獲得！</div>`;
  }
  /* シェアは「一番いいものが出たとき」だけ出す。SSR > SR の順で1つ選ぶ
     (すべての行にボタンを付けると10連の結果が読めなくなる) */
  const brag = results.find(r=>r.kind==='skin' && r.rarity==='SSR' && !r.dup)
            || results.find(r=>r.kind==='skin' && r.rarity==='SR'  && !r.dup);
  if(brag) setLastSkinShare(brag.skinId);
  const shareBtn = brag ? '<button id="shareGachaBtn" class="share-label-btn gacha-share-btn"><span class="share-ico"></span> SNSでシェア</button>' : '';
  const res = document.getElementById('gachaResult');
  res.innerHTML = `<div class="gacha-result-grid${cols===1?' is-single':''}" style="grid-template-columns:repeat(${cols},1fr)">${cells}</div>
    ${grantMsg}${shareBtn}<div class="gacha-result-tap">タップで閉じる</div>`;
  res.classList.remove('hidden');
  playSe('jakiin');
  updateGachaWallet(); updateAccountBar(); updateGachaCounterUI();
  // スキンのセルをタップしたら正面/後ろ姿のプレビューを開く(結果を閉じない)
  res.querySelectorAll('.gacha-cell[data-skin]').forEach(cell=>{
    cell.addEventListener('click', (e)=>{ e.stopPropagation(); showSkinPreview(cell.dataset.skin); });
  });
  // 結果はどこを触っても閉じるので、シェアだけは伝播を止める
  const gShare = document.getElementById('shareGachaBtn');
  if(gShare) gShare.addEventListener('click', (e)=>{
    e.stopPropagation();
    if(_lastSkinShare) openShareOverlay(_lastSkinShare.spec, _lastSkinShare.text);
  });
  res.onclick = ()=>{
    res.classList.add('hidden'); res.onclick=null;
    setGachaIdleUiVisible(true);
    gachaAnim.results=[]; gachaAnim.orbs=[];
    gachaAnimStart('idle');
  };
}
document.querySelectorAll('.gacha-tab').forEach(t=>{
  t.addEventListener('click', ()=> setGachaMode(t.dataset.gacha));
});
document.getElementById('gachaSingleBtn').addEventListener('click', ()=>doGacha(1));
document.getElementById('gachaTenBtn').addEventListener('click', ()=>doGacha(10));

// --- 提供割合モーダル ---
document.getElementById('gachaRatesBtn').addEventListener('click', ()=>{
  const rows = (typeof gachaMode!=='undefined' && gachaMode==='raid') ? raidGachaRateTable() : gachaRateTable();
  const fmt = p=>{ const r=Math.round(p); if(Math.abs(p-r)<0.005) return r+'%'; return (p>=1? p.toFixed(1): p.toFixed(2))+'%'; };
  const html = rows.map(row=>{
    const R = RARITIES[row.rarity];
    const items = row.items.map(it=>`<div class="gacha-rate-item"><span>${it.label}</span><span class="pct">${fmt(it.pct)}</span></div>`).join('');
    return `<div class="gacha-rate-rar"><span class="rar-${row.rarity}">${R.label}</span><span style="font-size:11px;color:var(--ink-dim)">${R.jp}</span><span class="pct">${R.rate}%</span></div>${items}`;
  }).join('');
  const note = `<div class="gacha-rate-note">10連ガチャの10連目はSR以上確定(SR ${GUARANTEED_SLOT_RATES.SR}% / SSR ${GUARANTEED_SLOT_RATES.SSR}%)</div>`;
  document.getElementById('gachaRatesBody').innerHTML = html + note;
  document.getElementById('gachaRatesModal').classList.remove('hidden');
});
document.getElementById('gachaRatesCloseBtn').addEventListener('click', ()=>{
  document.getElementById('gachaRatesModal').classList.add('hidden');
});

// --- スキンカタログ選択モーダル ---
let catalogPick = null, catalogKind = null;
function openCatalogModal(kind){
  catalogKind = kind; catalogPick = null;
  document.getElementById('gachaCatalogTitle').textContent = catalogTitle(kind);
  // 中身の決定は data.js の catalogSkinIds に寄せる(種類が増えてもここは変えない)
  const ids = catalogSkinIds(kind);
  const grid = document.getElementById('gachaCatalogGrid');
  grid.innerHTML = ids.map(id=>{
    const m = skinMeta(id); const owned = isSkinOwned(id);
    const url = skinnedIconDataUrl(id);
    const img = url ? `<img src="${url}" alt="">` : `<span class="gacha-cell-emoji">✨</span>`;
    return `<div class="gacha-cat-cell ${owned?'owned':''}" data-id="${id}">
      ${img}<span class="cat-name">${m.name}</span>${owned?'<span class="cat-owned-tag">所持</span>':''}</div>`;
  }).join('');
  grid.querySelectorAll('.gacha-cat-cell').forEach(cell=>{
    const id = cell.dataset.id;
    const owned = cell.classList.contains('owned');
    cell.addEventListener('click', ()=>{
      // タップで正面/後ろ姿のプレビューを表示。未所持なら「このスキンを選ぶ」ボタンで選択できる
      showSkinPreview(id, owned ? {} : { selectable:true, onSelect:()=>{
        grid.querySelectorAll('.gacha-cat-cell').forEach(c=>c.classList.remove('selected'));
        cell.classList.add('selected'); catalogPick = id;
        document.getElementById('gachaCatalogConfirmBtn').disabled = false;
      }});
    });
  });
  document.getElementById('gachaCatalogConfirmBtn').disabled = true;
  document.getElementById('gachaCatalogModal').classList.remove('hidden');
}
document.getElementById('gachaCatalogCancelBtn').addEventListener('click', ()=>{
  document.getElementById('gachaCatalogModal').classList.add('hidden');
});
document.getElementById('gachaCatalogConfirmBtn').addEventListener('click', ()=>{
  if(!catalogPick || !catalogKind) return;
  const cats = loadCatalogs();
  if((cats[catalogKind]||0) <= 0){ pushToast('カタログがありません'); return; }
  const pickedId = catalogPick;
  const meta = skinMeta(pickedId);
  ownSkin(pickedId);
  cats[catalogKind] -= 1; saveCatalogs(cats);
  document.getElementById('gachaCatalogModal').classList.add('hidden');
  updateGachaCounterUI();
  if(meta.rarity==='SSR'){
    // SSRを選んだ時も虹色の獲得演出を出す(カタログは常に未取得スキンのみ選べるため昇格演出は100%)
    const got = ()=> pushToast(`${meta.name} を獲得！`);
    if(!(typeof gachaFxAward==='function' && gachaFxAward(pickedId, got))) runSsrPromotionSequence(pickedId, ()=> showSsrReveal(pickedId, got));
  } else {
    playSe('pickup');
    pushToast(`${meta.name} を獲得！`);
  }
});

// ===== ショップ(ゴールドでアイテム購入) =====
// ショップ店主「ラガゼウスモチ」の会話。購入回数に応じてセリフが変化する。
// 購入回数はショップを開く度にリセット(今回開いてからの回数)。
let shopBuysThisOpen = 0;
const SHOP_NPC_DEFAULT = '神界のアイテムを分けてやろう\n金はいただくがの';
function shopNpcBuyLine(count){
  if(count>=10) return '金じゃ金じゃうひょひょひょひょ！';
  if(count>=5) return '欲しがりじゃのう';
  return '上手く使うが良い';
}
function setShopDialogue(text){ const el=document.getElementById('shopNpcText'); if(el) el.textContent = text; }
// ショップで開いているタブ('gold' = ゴールドの棚 / 'shard' = モン晶の交換所)
let shopTab = 'gold';
function renderShop(){
  const w = loadWallet();
  // 所持は両方いつも出す(交換所にいるときもゴールドが見えていてよい)
  document.getElementById('shopGold').innerHTML = `<span class="gacha-chip">🪙 ${w.gold}</span><span class="gacha-chip">${SHARD_ICON} ${w.shard}</span>`;
  const bag = loadBag();
  document.querySelectorAll('.shop-tab').forEach(t=>t.classList.toggle('active', t.dataset.shoptab===shopTab));
  document.getElementById('shopList').classList.toggle('hidden', shopTab!=='gold');
  document.getElementById('shopShardList').classList.toggle('hidden', shopTab!=='shard');
  renderShardExchange(w, bag);
  const listEl = document.getElementById('shopList');
  listEl.innerHTML = SHOP_ITEMS.map(([k, price])=>{
    const it = PLAYER_ITEMS[k];
    const owned = bag[k] || 0;
    return `
    <div class="bag-item">
      <div class="shop-item-top">
        <span class="bag-item-icon">${it.icon}</span>
        <span class="bag-item-text">
          <span class="bag-item-name">${it.name}</span>
          <span class="bag-item-desc">${playerItemDesc(k)}</span>
          <span class="shop-item-owned">所持数 ${owned}</span>
        </span>
      </div>
      <button class="bag-use-btn shop-buy-btn${w.gold<price?' is-blocked-btn':''}" data-key="${k}" data-price="${price}">🪙${price}</button>
    </div>`;
  }).join('');
  listEl.querySelectorAll('.shop-buy-btn').forEach(b=>{
    b.addEventListener('click', ()=>buyShopItem(b.dataset.key, +b.dataset.price));
  });
}
/* モン晶の交換所。**品揃えは SHARD_EXCHANGE の表から作る**(画面側に一覧を持たない)。
   受け取りは grantReward() 1本なので、品を1行足すだけで付与まで通る。 */
function renderShardExchange(w, bag){
  const el = document.getElementById('shopShardList');
  if(!el) return;
  el.innerHTML = SHARD_EXCHANGE.map((e,i)=>{
    const owned = e.reward.item ? (bag[e.reward.item] || 0) : null;
    const short = w.shard < e.cost;
    return `
    <div class="bag-item">
      <div class="shop-item-top">
        <span class="bag-item-icon">${e.reward.item ? PLAYER_ITEMS[e.reward.item].icon : '🎫'}</span>
        <span class="bag-item-text">
          <span class="bag-item-name">${shardExchangeLabel(e)}</span>
          <span class="bag-item-desc">${e.note}</span>
          ${owned!=null ? `<span class="shop-item-owned">所持数 ${owned}</span>` : ''}
        </span>
      </div>
      <button class="bag-use-btn shop-buy-btn shard-buy-btn${short?' is-blocked-btn':''}" data-idx="${i}">${SHARD_ICON}${e.cost}</button>
    </div>`;
  }).join('');
  el.querySelectorAll('.shard-buy-btn').forEach(b=>{
    b.addEventListener('click', ()=>exchangeShard(+b.dataset.idx));
  });
}
function exchangeShard(idx){
  const e = SHARD_EXCHANGE[idx];
  if(!e) return;
  // **払えたときだけ渡す。** spendShards は足りなければ何も引かずに false を返す
  const wNow = loadWallet();
  if(wNow.shard < e.cost){
    pushToast(`${SHARD_ICON} ${SHARD_NAME}があと${e.cost - wNow.shard}個足りません（ガチャで持っているスキンが出たとき（被り）にもらえます）`);
    return;
  }
  // **払えたときだけ渡す。** spendShards は足りなければ何も引かずに false を返す
  if(!spendShards(e.cost)){ pushToast(`${SHARD_NAME}が足りません`); return; }
  grantReward(e.reward);
  playSe('pickup');
  pushToast(`${shardExchangeLabel(e)} を受け取りました`);
  renderShop();
  if(typeof updateAccountBar==='function') updateAccountBar();
}
/* 【押せない理由は必ず言う】買えない品は disabled にせず見た目だけ沈めてある(is-blocked-btn)ので、
   押されたらここで**足りない分と入手先**を返す。文言の手本は遠征の帰還のホラ貝
   (「📯 帰還のホラ貝がありません（ショップで買えます）」)。 */
function buyShopItem(itemKey, price){
  const w = loadWallet();
  if(w.gold < price){ pushToast(`🪙 ゴールドがあと${price - w.gold}足りません（バトルの報酬・ミッション・遠征でたまります）`); return; }
  w.gold -= price;
  saveWallet(w);
  addBagItem(itemKey, 1);
  playSe('buy');
  pushToast(`${PLAYER_ITEMS[itemKey].name} を購入した！`);
  // 今回開いてからの購入回数を増やし、店主のセリフを回数帯に応じて変化させる
  shopBuysThisOpen++;
  setShopDialogue(shopNpcBuyLine(shopBuysThisOpen));
  renderShop();
  updateAccountBar();
}
// 管理者画面: 動作確認用のダイヤ付与(この端末のウォレットに加算→ログイン中なら自動同期)
/* パフォーマンス表示のON/OFF。端末ごとの開発用設定なのでアカウント同期には入れない。
   実体は render.js の perfEnabled()(OFFのときは計測処理そのものが走らない)。 */
const PERF_KEY = 'aramon_perf_v1';
function loadPerfPref(){ try{ return localStorage.getItem(PERF_KEY)==='1'; }catch(e){ return false; } }
function applyPerfPref(on){
  try{ localStorage.setItem(PERF_KEY, on?'1':'0'); }catch(e){}
  if(typeof perfEnabled==='function') perfEnabled(on);
  const btn = document.getElementById('adminPerfToggle');
  if(btn) btn.textContent = `📊 パフォーマンス表示: ${on?'ON':'OFF'}`;
}
document.getElementById('adminPerfToggle').addEventListener('click', ()=>{
  applyPerfPref(!loadPerfPref());
});
applyPerfPref(loadPerfPref());
document.getElementById('adminGrantDiaBtn').addEventListener('click', ()=>{
  addWallet(0, 500);
  updateAccountBar();
  pushToast('💎 ダイヤを500個付与しました');
});

/* 管理者画面の「機能」タブ: スキンをこの端末のアカウントへ付与/取り消しする。
   シーズンパス報酬のように通常は手に入らないスキンを、実機で確認・調整するため。
   saveSkins() が accountMarkDirty() を呼ぶのでサーバーにも同期される。          */
let adminSkinPick = null;
function adminSkinLabel(skinId){
  const m = skinMeta(skinId);
  if(m.kind === 'ssr'){
    const el = ELEMENTS[m.element] ? ELEMENTS[m.element].label : m.element;
    return `${el} / ${m.name}`;
  }
  return m.name;
}
function buildAdminSkinMenu(){
  const wrap = document.getElementById('adminSkinWrap');
  const menu = document.getElementById('adminSkinMenu');
  const btn  = document.getElementById('adminSkinBtn');
  if(!wrap || !menu || !btn) return;
  if(wrap.dataset.built){ adminSkinMarkOwned(); return; }
  wrap.dataset.built = '1';
  const rows = ['<div class="custom-select-group">SSRスキン</div>'];
  for(const id of allSsrSkinIds())
    rows.push(`<div class="custom-select-item" data-skin="${id}">${adminSkinLabel(id)}` +
              `${seasonExclusiveNow(id) ? '(シーズン限定)' : ''}</div>`);
  rows.push('<div class="custom-select-group">色スキン</div>');
  for(const el of Object.keys(ELEMENTS))
    for(const c of monsterSkinColors(el)){
      const id = colorSkinId(el, c);
      rows.push(`<div class="custom-select-item" data-skin="${id}">${adminSkinLabel(id)}</div>`);
    }
  menu.innerHTML = rows.join('');
  btn.addEventListener('click', (e)=>{
    e.stopPropagation();
    adminSkinMarkOwned();               // 開くたびに所持の印を付け直す
    menu.classList.toggle('hidden');
  });
  menu.addEventListener('click', (e)=>{
    const item = e.target.closest('.custom-select-item');
    if(!item) return;
    e.stopPropagation();
    menu.querySelectorAll('.custom-select-item').forEach(i=>i.classList.remove('active'));
    item.classList.add('active');
    adminSkinPick = item.dataset.skin;
    btn.textContent = item.textContent;
    menu.classList.add('hidden');
    updateAdminSkinBtn();
  });
  document.addEventListener('click', ()=> menu.classList.add('hidden'));
  adminSkinMarkOwned();
}
function adminSkinMarkOwned(){
  const menu = document.getElementById('adminSkinMenu');
  if(!menu) return;
  menu.querySelectorAll('.custom-select-item').forEach(i=>{
    i.classList.toggle('owned', isSkinOwned(i.dataset.skin));
  });
}
function updateAdminSkinBtn(){
  const b = document.getElementById('adminGrantSkinBtn');
  if(!b) return;
  if(!adminSkinPick){ b.disabled = true; b.textContent = '✨ スキンを選んでください'; return; }
  b.disabled = false;
  b.textContent = isSkinOwned(adminSkinPick)
    ? '🗑 このスキンの所持を取り消す' : '✨ このスキンを付与する';
}
document.getElementById('adminGrantSkinBtn').addEventListener('click', ()=>{
  if(!adminSkinPick) return;
  const name = adminSkinLabel(adminSkinPick);
  if(isSkinOwned(adminSkinPick)){
    disownSkin(adminSkinPick);
    pushToast(`${name} の所持を取り消しました`);
  }else{
    ownSkin(adminSkinPick);
    pushToast(`✨ ${name} を付与しました`);
  }
  updateAdminSkinBtn();
  adminSkinMarkOwned();
});
document.querySelectorAll('.shop-tab').forEach(t=>{
  t.addEventListener('click', ()=>{ shopTab = t.dataset.shoptab; renderShop(); });
});
document.getElementById('openShopBtn').addEventListener('click', ()=>{
  shopBuysThisOpen = 0;               // 開く度に購入回数をリセット
  shopTab = 'gold';                   // 開き直したらいつもゴールドの棚から
  renderShop();
  setShopDialogue(SHOP_NPC_DEFAULT);  // 開いた直後はデフォルトセリフ
  document.getElementById('shopOverlay').classList.remove('hidden');
  // ショップ専用BGMに切替(音源はここで初回ロード。未ロード時はタイトル曲のまま代替)
  if(typeof bgmSetTrack==='function') bgmSetTrack('shop');
});
document.getElementById('closeShopBtn').addEventListener('click', ()=>{
  document.getElementById('shopOverlay').classList.add('hidden');
  if(typeof bgmSetTrack==='function') bgmSetTrack('title'); // トップ画面のBGMに戻す
});
document.getElementById('shopGoBagBtn').addEventListener('click', ()=>{
  document.getElementById('shopOverlay').classList.add('hidden'); // ショップは閉じてからバッグへ
  document.getElementById('openBagBtn').click(); // 既存のバッグを開く処理をそのまま使う
});
document.getElementById('shopGoMastermonBtn').addEventListener('click', ()=>{
  document.getElementById('shopOverlay').classList.add('hidden'); // ショップは閉じてからマスモンへ
  openMastermonScreen(false); // false=ロビーへ戻る(結果画面からの遷移ではないため)
});
// 更新履歴の未読管理: まだ開いて確認していない項目があるとボタンに「new」を出す。
// 署名は「最新日付#全項目数」なので、同じ日付に項目を足した場合も未読扱いになる。
// 端末ごとの既読状態なのでアカウント同期はしない(localStorageのみ)。
const CHANGELOG_SEEN_KEY = 'aramon_changelog_seen_v1';
function changelogSignature(){
  if(typeof UPDATE_HISTORY==='undefined' || !UPDATE_HISTORY.length) return '';
  const newest = UPDATE_HISTORY.map(e=>e.date).sort().pop();
  const total = UPDATE_HISTORY.reduce((n,e)=>n + ((e.items && e.items.length) || 0), 0);
  return `${newest}#${total}`;
}
function changelogHasUnread(){
  const sig = changelogSignature();
  if(!sig) return false;
  try{ return localStorage.getItem(CHANGELOG_SEEN_KEY) !== sig; }catch(err){ return false; }
}
function updateChangelogBadge(){
  const pop = document.getElementById('changelogNewPop');
  if(pop) pop.classList.toggle('hidden', !changelogHasUnread());
}
function markChangelogSeen(){
  try{ localStorage.setItem(CHANGELOG_SEEN_KEY, changelogSignature()); }catch(err){}
  updateChangelogBadge();
}
// 更新履歴: 日付降順で「プレイに関わる大きな変更」を表示する
// 選択中のタグ(nullで全件表示)
let changelogFilterTag = null;
function changelogItemText(it){ return (typeof it==='string') ? it : (it.t||''); }
function changelogItemTags(it){ return (typeof it==='string') ? [] : (it.g||[]); }
// color-mix()は古いiOSで使えないので、透過色はここで作ってCSS変数として渡す
function changelogTagVars(hex){
  return `--tg:${hex};--tgb:${caroHexToRgba(hex,0.15)};--tgl:${caroHexToRgba(hex,0.45)}`;
}
function changelogTagMeta(id){
  return (typeof CHANGELOG_TAGS!=='undefined' ? CHANGELOG_TAGS : []).find(t=>t.id===id) || null;
}
// タイトル横のタグ一覧。押すとそのタグを含む項目だけに絞り込む(もう一度押すと解除)
function renderChangelogTags(){
  const el = document.getElementById('changelogTags');
  if(!el || typeof CHANGELOG_TAGS==='undefined') return;
  // 1件も無いタグは出さない
  const count = id => UPDATE_HISTORY.reduce((n,e)=>
    n + (e.items||[]).filter(it=>changelogItemTags(it).includes(id)).length, 0);
  el.innerHTML = [
    `<button class="changelog-tag all ${changelogFilterTag===null?'active':''}" data-tag="">すべて</button>`,
    ...CHANGELOG_TAGS.map(t=>{
      const n = count(t.id);
      if(!n) return '';
      return `<button class="changelog-tag ${changelogFilterTag===t.id?'active':''}" data-tag="${t.id}" style="${changelogTagVars(t.color)}">${t.label}</button>`;
    }),
  ].join('');
  el.querySelectorAll('.changelog-tag').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const id = btn.dataset.tag || null;
      changelogFilterTag = (id && changelogFilterTag===id) ? null : id;
      renderChangelogTags();
      renderChangelogList();
    });
  });
}
function renderChangelogList(){
  const listEl = document.getElementById('changelogList');
  if(!listEl || typeof UPDATE_HISTORY==='undefined') return;
  const entries = [...UPDATE_HISTORY].sort((a,b)=> (a.date<b.date?1:a.date>b.date?-1:0)); // 日付降順
  const tagChips = it => changelogItemTags(it).map(id=>{
    const m = changelogTagMeta(id);
    return m ? `<span class="changelog-item-tag" style="${changelogTagVars(m.color)}">${m.label}</span>` : '';
  }).join('');
  const days = entries.map(e=> ({ date:e.date, items:(e.items||[]).filter(it=> !changelogFilterTag || changelogItemTags(it).includes(changelogFilterTag)) }))
    .filter(e=> e.items.length);       // その日に該当が無ければ日付ごと出さない
  // 本文の頭の絵文字は、左の印として大きく出す
  const split = t=>{ const m = /^(\p{Extended_Pictographic}[\u{FE0F}\u{200D}\p{Extended_Pictographic}\p{Emoji_Modifier}]*)\s*/u.exec(t); return m ? [m[1], t.slice(m[0].length)] : ['・', t]; };
  const day = d=> { const [y, m, dd] = d.split('-').map(Number); return { md:`${m}/${dd}`, y, w:'日月火水木金土'[new Date(y, m-1, dd).getDay()] }; };
  listEl.innerHTML = days.length ? days.map((e, i)=>{ const D = day(e.date); return `
    <section class="changelog-entry" data-date="${e.date}">
      <div class="changelog-date"><b>${D.md}</b>${D.y}年 ${D.w}曜日${i===0 && !changelogFilterTag ? '<i>最新</i>' : ''}</div>
      ${e.items.map(it=>{ const [ico, body] = split(changelogItemText(it)); return `<div class="clg-item"><span class="clg-ico">${ico}</span><p>${body}<span class="changelog-item-tags">${tagChips(it)}</span></p></div>`; }).join('')}
    </section>`; }).join('') : '<div class="changelog-empty">該当する更新はありません</div>';
  listEl.scrollTop = 0;
  // 左の日付。押すとその日へ送り、指で送ったときは今の日付に印を付ける
  const dates = document.getElementById('changelogDates');
  dates.innerHTML = days.map((e, i)=>{ const D = day(e.date); return `<button data-i="${i}" class="${i===0?'active':''}"><b>${D.md}</b>${e.items.length}件</button>`; }).join('');
  const secs = [...listEl.querySelectorAll('.changelog-entry')], btns = [...dates.children];
  let cur = 0;
  const mark = n=>{ if(n===cur || !btns[n]) return; btns[cur].classList.remove('active'); btns[n].classList.add('active'); cur = n;
    const b = btns[n]; if(b.offsetTop < dates.scrollTop || b.offsetTop + b.offsetHeight > dates.scrollTop + dates.clientHeight) dates.scrollTop = b.offsetTop - dates.clientHeight/2; };
  btns.forEach((b, i)=> b.addEventListener('click', ()=>{ listEl.scrollTop = secs[i].offsetTop - secs[0].offsetTop; mark(i); }));
  listEl.onscroll = ()=>{ const y = listEl.scrollTop + secs[0].offsetTop + 20; let n = 0; while(n + 1 < secs.length && secs[n + 1].offsetTop <= y) n++; mark(n); };
}
function renderChangelog(){
  renderChangelogTags();
  renderChangelogList();
}
document.getElementById('changelogBtn').addEventListener('click', ()=>{
  renderChangelog();
  document.getElementById('changelogOverlay').classList.remove('hidden');
  markChangelogSeen(); // 開いたら既読にして「new」を消す
});
document.getElementById('closeChangelogBtn').addEventListener('click', ()=>{
  document.getElementById('changelogOverlay').classList.add('hidden');
});
updateAccountBar();
// ログインボーナスは付与済みでもポップアップはロビー画面が出てから出す(dailyCheckLogin/flushPendingLoginBonusPopup参照)。
// dailyCheckLogin()呼び出しより前に置くこと(varのhoistingは宣言のみで初期化式はここで実行されるため、
// 後ろに置くと「起動時に付与→popupへ控える」の値をnullで上書きしてしまう)。
var pendingLoginBonusPopup = null;
if(typeof dailyCheckLogin==='function') dailyCheckLogin(); // 起動時にログインボーナス＆ミッション更新
backfillMastermonRecs(); // あゆみの記録遡り①起動時(local→server。冪等なので毎回実行してよい)
if(typeof updateSeasonBadge==='function') updateSeasonBadge(); // シーズンの受取可能ドット
/* 「シーズン1」固定文字を現在の版(SEASON_LABEL)に差し替える。一度きりの静的DOM
   (タブ・見出し・管理者ボタン)なのでここで1回だけ入れる。毎回作り直す
   カレンダー本文(season1CalendarHtml)側はそちらの中で直接 SEASON_LABEL を読む。
   過去の更新履歴(data.js UPDATE_HISTORY)の告知文はここでは触らない(過去の事実として残す)。 */
(function applySeasonLabelStatics(){
  if(typeof SEASON_LABEL==='undefined' || !SEASON_LABEL) return;
  const setText = (id, text)=>{ const el = document.getElementById(id); if(el) el.textContent = text; };
  const missionTabBtn = document.getElementById('missionTabSeasonBtn');
  if(missionTabBtn){
    const dot = document.getElementById('missionTabSeasonDot');
    missionTabBtn.textContent = SEASON_LABEL;
    if(dot) missionTabBtn.appendChild(dot); // textContent代入で消えた子(受取可能ドット)を戻す
  }
  setText('seasonScheduleTitle', `📅 ${SEASON_LABEL}スケジュール`);
  setText('season1PreviewTitle', `🗓️ ${SEASON_LABEL} プレビュー(非公開・管理者確認用)`);
  setText('season1PreviewScheduleTitle', `📅 ${SEASON_LABEL}スケジュール`);
  setText('gachaSoonMaskSeason', SEASON_LABEL);
  setText('adminSeason1Btn', `🗓️ ${SEASON_LABEL}(準備プレビュー・非公開)`);
})();
updateChangelogBadge(); // 更新履歴の未読「new」バッジ

/* 遊び方ガイドを開く(❓・設定の「遊び方ガイド」)。章を渡せばそこから開く */
function openHowToPlayScreen(ch){
  document.getElementById('howToPlayScreen').classList.remove('hidden');
  document.getElementById('startScreen').classList.add('hidden');
  showGuideChapter(typeof ch==='string' ? ch : guideChapter);
}
function closeHowToPlayScreen(){
  document.getElementById('howToPlayScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
}
document.getElementById('howToPlayBtn').addEventListener('click', ()=> openHowToPlayScreen());
document.getElementById('closeHowToPlayBtn').addEventListener('click', closeHowToPlayScreen);

const PLAYER_NAME_KEY = 'aramon_player_name_v1';
(function restorePlayerName(){
  try{
    const saved = localStorage.getItem(PLAYER_NAME_KEY);
    if(saved) document.getElementById('playerNameInput').value = saved;
  }catch(err){}
})();
document.getElementById('playerNameInput').addEventListener('input', (e)=>{
  try{ localStorage.setItem(PLAYER_NAME_KEY, e.target.value); }catch(err){}
  accountMarkDirty();
});

const INVERT_PITCH_KEY = 'aramon_invert_pitch_v1';
let invertPitchY = false;
// 値を書くのはこの関数だけ(表示・保存もここでまとめて行う。視点設定の「初期値に戻す」からも呼ぶ)
function setInvertPitch(on){
  invertPitchY = !!on;
  document.getElementById('invertPitchToggle').setAttribute('aria-checked', invertPitchY ? 'true' : 'false');
  try{ localStorage.setItem(INVERT_PITCH_KEY, invertPitchY ? '1' : '0'); }catch(err){}
}
/* localStorage から読み直して当てる。**起動時とアカウント同期の直後の両方から呼ぶ**
   (同期でキーが入れ替わっても、読み直さなければ画面と挙動は古いまま)。 */
function restoreInvertPitchFromStorage(){
  try{ invertPitchY = localStorage.getItem(INVERT_PITCH_KEY) === '1'; }catch(err){}
  document.getElementById('invertPitchToggle').setAttribute('aria-checked', invertPitchY ? 'true' : 'false');
}
restoreInvertPitchFromStorage();
document.getElementById('invertPitchToggle').addEventListener('click', ()=> setInvertPitch(!invertPitchY));


/* =====================================================================
   MULTIPLAYER STATE
===================================================================== */
const netState = {
  mode:'solo', capacity:3, roomId:null, isHost:false, myPlayerId:null, hostId:null,
  humanPlayers:{}, lobbyPollTimer:null, matchStarting:false, cancelled:false,
  raid:false,   // レイドの部屋か(部屋のmodeと一致させる。試合の組み立てが変わる)
  teamSize:1,   // 部屋のチーム人数(1=個人戦)。部屋に入るときは部屋のmetaが正
  sub:null,     // 部屋のサブモード('br20'/'arena'/null=従来型)。部屋metaのsubへ素通しされる
};

/* =====================================================================
   プレイモードの持ち方(ここを崩すと「通常マルチのつもりがレイドになる」類の事故が起きる)

   **役割の違う2つを混ぜない。**
     lobbyMode      … ロビーでプレイヤーが選んだ最上位('single'/'team'/'raid')。
                      サブ選択は lobbySubMode(single='br30'/'pvp4'、team='br20'/'arena')。
                      この2つがタブの見た目・ロビーの表示・保存(前回の選択)の**唯一の正**。
     netState.mode  … いま組み立てている「部屋/試合」がマルチかどうか
     netState.raid  … いま組み立てている「部屋/試合」がレイドかどうか

   以前は netState.raid 1つで両方を表していたため、レイドを1回遊ぶと立ったまま残り、
   次に通常マルチの「部屋を作る」を押すとレイドの部屋ができてしまっていた(逆も同様)。

   決まり:
     ・**lobbyMode を変えるのは setLobbyMode()、lobbySubMode を変えるのは setLobbySubMode() だけ。**
       タブ・レイド入口・復元のすべてが通る。
     ・**試合/部屋を作り始める直前に必ず syncNetStateToLobbyMode() を呼ぶ**(startGame /
       createRoomFlow / openFindRoomScreen)。ロビーの選択が実際の部屋の種類になる。
     ・**他人の部屋に入るときだけは部屋の側が正**(joinRoom で部屋のmode+subを netState と
       lobbyMode/lobbySubMode の両方へ反映する)。
     ・**試合から戻ったら必ず syncNetStateToLobbyMode() で作り直す**(前の試合の持ち越しを断つ)。
   ===================================================================== */
let lobbyMode = 'single';
/* lobbyMode/lobbySubMode から netState を作り直す。これ以外の場所で netState.raid を書かない。
   チーム戦とレイドは「部屋あり」を既定にし、部屋を使わない入口(startGame・ソロレイド・
   射撃訓練場)が自分で netState.mode を 'solo' に潰す(ソロレイドと同じ扱い)。 */
// 部屋の種類(部屋metaの mode)。部屋を作る・探すはすべてここを通す
function roomModeKey(){ return netState.raid ? 'raid' : netState.explore ? 'explore' : 'br'; }
function enterRoomNetMode(){ if(netState.explore) netState.mode = 'multi'; }
/* 探検の3人協力の入口を出すか。公開前は ?coop=1 を付けて1度開いた端末にだけ出す(data.js の EXPLORE_COOP_PUBLIC) */
const EXPLORE_COOP_TEST_KEY = 'aramon_coop_test';
function exploreCoopOpen(){
  if(EXPLORE_COOP_PUBLIC) return true;
  try{
    if(new URLSearchParams(location.search).get('coop')==='1') localStorage.setItem(EXPLORE_COOP_TEST_KEY, '1');
    return localStorage.getItem(EXPLORE_COOP_TEST_KEY)==='1';
  }catch(err){ return false; }
}
function syncNetStateToLobbyMode(){
  // 探検は既定ではソロ。協力の部屋を作る/探す/入るときだけ enterRoomNetMode() がマルチにする
  netState.mode = ((lobbyMode==='single' && lobbySubMode!=='pvp4') || lobbyMode==='explore') ? 'solo' : 'multi';
  netState.raid = (lobbyMode==='raid');
  netState.explore = (lobbyMode==='explore');   // 部屋を作る/探すときだけ使う(1人の出発は exploreStart)
  // 部屋のチーム人数もロビーの選択から作り直す(チーム戦は常に3人1組。レイドは小隊なし=1)
  netState.teamSize = (lobbyMode==='team') ? TEAM_BR_SQUAD_SIZE : 1;
  // 部屋のサブモード(部屋metaのsubへ素通しされる)。チーム戦だけが持つ
  netState.sub = (lobbyMode==='team') ? lobbySubMode : null;
  // 定員: マルチPvPだけ人数タブの選択(2〜4)。チーム戦は人間1小隊=3、レイドは3人チーム
  netState.capacity = (lobbyMode==='raid') ? RAID_CAPACITY
                    : (lobbyMode==='team') ? TEAM_BR_SQUAD_SIZE
                    : (lobbyMode==='explore') ? EXPLORE_COOP_SIZE
                    : lobbyCapacity;
}
/* ロビーの最上位の選択を変える唯一の入口。タブの見た目・パネルの出し分け・ラベル・保存まで
   面倒を見る。opts.save=false のときだけ保存しない(復元中に上書きし返さないため)。 */
function setLobbyMode(mode, opts){
  lobbyMode = (mode==='team' || mode==='raid' || mode==='explore') ? mode : 'single';
  // サブ選択はモードに属する。モードを変えたら、そのモードで有効な値へ丸める(既定=先頭)
  const subs = LOBBY_SUB_MODES[lobbyMode] || [];
  if(subs.length && !subs.includes(lobbySubMode)) lobbySubMode = subs[0];
  syncNetStateToLobbyMode();
  updateModePickPanels();
  if(lobbyMode==='raid' && typeof updateRaidModePanel==='function') updateRaidModePanel();
  if(typeof updateLobbyPickLabels==='function') updateLobbyPickLabels();
  if(!(opts && opts.save===false) && typeof saveLobbyPrefs==='function') saveLobbyPrefs();
}
/* サブ選択を変える唯一の入口(setLobbyModeと同じ作法)。モードに無い値は既定へ丸める。 */
function setLobbySubMode(sub, opts){
  const subs = LOBBY_SUB_MODES[lobbyMode] || [];
  if(subs.length) lobbySubMode = subs.includes(sub) ? sub : subs[0];
  syncNetStateToLobbyMode();
  updateModePickPanels();
  if(typeof updateLobbyPickLabels==='function') updateLobbyPickLabels();
  if(!(opts && opts.save===false) && typeof saveLobbyPrefs==='function') saveLobbyPrefs();
}
/* モード選択オーバーレイと右カラムのボタンの出し分けを1か所で行う(setLobbyMode/
   setLobbySubMode の両方から呼ばれる。ここ以外でこれらの表示を切り替えない)。 */
/* 難易度(やさしい/ふつう/ハード)。**表(MATCH_DIFFICULTIES)から作る**ので、1行足せば選べる物が増える。
   出すのは「個人戦30人バトロワ」と「チーム戦20チームバトロワ」だけ ―― 出す/出さないの規則は
   data.js の matchDifficultyModeOk() 1か所(matchDifficultyApplies() と同じ関数を読む。
   条件をここへ書き足さない)。マルチPvP・アリーナ・レイドでは出さない
  (実際に効くかどうかの判定は matchDifficultyApplies が正)。 */
function renderDifficultyTabs(show){
  const row = document.getElementById('difficultyRow');
  const tabs = document.getElementById('difficultyTabs');
  const note = document.getElementById('difficultyNote');
  if(!row || !tabs) return;
  row.classList.toggle('hidden', !show);
  if(!show) return;
  const cur = (typeof matchDifficultyId==='function') ? matchDifficultyId() : 'normal';
  tabs.innerHTML = MATCH_DIFFICULTIES.map(d=>
    `<button class="sub-tab${d.id===cur?' active':''}" data-diff="${d.id}">${d.icon} ${d.label}</button>`).join('');
  tabs.querySelectorAll('.sub-tab').forEach(b=> b.addEventListener('click', ()=>{
    setMatchDifficulty(b.dataset.diff);
    updateModePickPanels();
    updateLobbyPickLabels();
  }));
  // 説明文は表(MATCH_DIFFICULTIES の note)が正。ここで書き足さない
  if(note) note.textContent = matchDifficulty().note;
}
/* 工房のタイル。探検を選んでいるときだけ出す。レイドと毎週の挑戦が両方出ている間は出さない
   (13個目になると縦に入りきらず左メニューが倍幅になり、中央のモンスターが潰れる。
   工房へは右上の装備の欄を押しても行ける) */
function updateForgeTile(){
  const shown = id=> !document.getElementById(id).classList.contains('hidden');
  const btn = document.getElementById('openForgeBtn'), on = lobbyMode === 'explore' && !(shown('openRaidBtn') && shown('openChallengeBtn'));
  if(btn.classList.contains('hidden') !== on) return;
  btn.classList.toggle('hidden', !on);
  try{ updateLobbyMenuRows(); }catch(err){}
}
function updateModePickPanels(){
  const isRaid = lobbyMode==='raid';
  const isTeam = lobbyMode==='team';
  const isExplore = lobbyMode==='explore';
  const isPvp4 = lobbyMode==='single' && lobbySubMode==='pvp4';
  document.querySelectorAll('.mode-tab').forEach(t=>{ const on = t.dataset.mode===lobbyMode; t.classList.toggle('active', on); (t.closest('.mode-tab-wrap') || t).classList.toggle('is-wide', on); });
  document.getElementById('modePickOverlay').style.setProperty('--pf-img', modeThumbUrl(lobbyMode));   // ぼかして敷くので小さいほうで足りる
  document.querySelectorAll('#singleSubTabs .sub-tab').forEach(t=> t.classList.toggle('active', !isTeam && !isRaid && !isExplore && t.dataset.sub===lobbySubMode));
  document.querySelectorAll('#teamSubTabs .sub-tab').forEach(t=> t.classList.toggle('active', isTeam && t.dataset.sub===lobbySubMode));
  document.getElementById('singleSubRow').classList.toggle('hidden', isTeam || isRaid || isExplore);
  document.getElementById('teamSubRow').classList.toggle('hidden', !isTeam);
  document.getElementById('raidModeOptions').classList.toggle('hidden', !isRaid);
  document.getElementById('exploreModeOptions').classList.toggle('hidden', !isExplore);
  document.getElementById('exploreModeHead').textContent = '広いフィールドを探検して素材を集める' + (exploreCoopOpen() ? `(1人、または部屋を作って最大${EXPLORE_COOP_SIZE}人)` : '(1人用)');
  /* ロビー左の「工房」は探検を選んでいるときだけ出す(探検を遊ばない人のロビーは今までの並びのまま)。
     タイルの数が変わるので、升目の割り当て(updateLobbyMenuRows)を組み直す。
     起動直後の初期化順で升目の側がまだ用意できていないことがあるので、失敗しても止めない */
  updateForgeTile();
  // ロビーの言葉と右列の段位の欄を探検向けへ差し替える(探検以外では元へ戻す)
  try{ applyLobbyExploreLook(isExplore); }catch(err){}
  // 人数タブ(2〜4人)はシングル>マルチPvPのときだけ
  document.getElementById('multiOptions').classList.toggle('hidden', !isPvp4);
  // 探検はサブ選択が無く lobbySubMode が前のモードの値のまま残るので、難易度の判定に通さない
  renderDifficultyTabs(!isRaid && !isExplore && (typeof matchDifficultyModeOk==='function') && matchDifficultyModeOk(isTeam, lobbySubMode));
  // 部屋のボタン: マルチPvPと、部屋でも遊べるチーム戦に出す
  document.getElementById('multiActionRow').classList.toggle('hidden', !(isPvp4 || isTeam || (isExplore && exploreCoopOpen())));
  // バトル開始(部屋を使わない入口): 30人バトロワと探検(チーム戦のソロ出撃は廃止・2026-08-19)。
  // 探検のときは同じボタンを「探検へ出発」として使う(押した先の分岐は joinBtn のハンドラ1か所)
  document.getElementById('joinBtn').classList.toggle('hidden', !((lobbyMode==='single' && lobbySubMode==='br30') || isExplore));
  { const jl = document.querySelector('#joinBtn .join-label');
    if(jl) jl.textContent = isExplore ? '探検へ出発' : 'バトル開始'; }
  // サブ選択の説明文(選んでいるものに合わせて差し替える)
  const singleNote = document.getElementById('singleSubNote');
  if(singleNote) singleNote.textContent = isPvp4
    ? '2〜4人のプレイヤーで対戦。空いた枠はBot・マスモンが補完します'
    : '総勢30体のバトルロイヤル。1人ですぐに遊べます';
  const teamNote = document.getElementById('teamSubNote');
  if(teamNote) teamNote.textContent = (isTeam && lobbySubMode==='arena')
    ? '3人1組の1チームvs1チームで決着をつける少数決戦。仲間はBot・マスモンが補完します'
    : '3人1組×20チーム=総勢60体のバトルロイヤル。倒れても仲間が近くにいれば蘇生できます';
}
let hostSpectating = false;
let matchBeginning = false; // beginMultiplayerMatchの多重起動防止フラグ

/* タブの選択は #modeTabs への委譲で受ける。
   「レイドバトル」などはポップを乗せるために .mode-tab-wrap で包んであり、
   **ボタンの外側(ラッパーの余白やポップの上)を踏むと何も起きなかった**。
   ラッパーごと拾って中のボタンへ解決することで、見えている範囲のどこを触っても選べる
   (これが「レイドを選んでもロビーの表示が切り替わらない」不具合の原因だった)。 */
document.getElementById('modeTabs').addEventListener('click', (e)=>{
  const wrap = e.target.closest('.mode-tab-wrap');
  const tab = e.target.closest('.mode-tab') || (wrap && wrap.querySelector('.mode-tab'));
  if(tab) selectModeTab(tab);
});
// タブのクリックはすべて setLobbyMode() へ流す(モードを変える処理を2か所に書かない)
function selectModeTab(tab){ setLobbyMode(tab.dataset.mode); }
// game.selectedMap が 'random' の場合は実在マップからランダムに1つ選ぶ
// リアルマップ(テスト)ならWebGLの地形レイヤーを有効化する。
// 初期化に失敗した端末では自動的に従来の2D地面に戻る(render.js側で判定)
// seed=天気を決める種(マルチは部屋の種。省略すると毎回ちがう)
function applyReal3DLayer(seed){
  if(!window.__aramonReal3D) return;
  // マップごとの見た目(空・霞・地面の色・遠景の山)をWebGL側へ渡してから有効化する
  // 練習試合と訓練場は、いつも晴れ(見やすさを優先)。レイドは会場の色を開催ごとに決めてある
  const key = currentMap && currentMap.real3dTheme;
  game.weather = (!key || game.raid || (seed == null && (game.tutorialMatch || game.trainingRange))) ? 'clear' : pickWeather(key, seed != null ? seed : (Math.random()*0xffffffff)>>>0);
  window.__aramonRealTheme = themeWithWeather(key, game.weather);
  // 通常マップは軽い描き方(影の計算なし・草は半分)。それでも重い端末は render.js の updateRenderScale() が従来の絵へ戻す
  const real = !!(currentMap && currentMap.real3d), lite = !real && !!window.__aramonRealTheme && !flat3dOff;
  window.__aramonReal3D.setActive(real || lite, lite);
}
/* 技エフェクトのWebGL層(fx_gl.js)。**マップによらず全部の試合で有効にする**
   (real3d.jsと違い、リアルマップ限定ではない)。初期化に失敗した端末では
   何も足さないだけで、技の芯は2D側がそのまま描く。                     */
function applyFxGlLayer(on){
  if(!window.__aramonFxGl) return;
  window.__aramonFxGl.setActive(!!on);
}
/* マップ選択は「通常マップのキー」+「リアル切替(game.realMapMode)」で持つ。
   実際に使うマップキーはここで組み立てる(リアル版は <キー>_real)。 */
function mapKeyForMode(baseKey){
  const k = game.realMapMode ? baseKey+REAL_MAP_SUFFIX : baseKey;
  return MAPS[k] ? k : (MAPS[baseKey] ? baseKey : 'wild');
}
/* 通常の試合で使うマップキーを決める。
   **レイド専用マップ(竜の火口)を絶対に返さない**こと。返してしまうと、試合の
   組み立て側が「マップがraid=レイドの試合」とみなして、通常マルチのつもりが
   レイドバトルとして始まる(実機で発生。原因はランダム抽選が raidOnly を
   見ていなかったこと)。出してよいマップの判定は data.js の isSelectableMap() 1か所。 */
function resolveMapKey(){
  if(game.selectedMap && game.selectedMap!=='random'){
    const k = mapKeyForMode(game.selectedMap);
    return isSelectableMap(k) ? k : 'wild';   // 壊れた保存値でレイド用マップが来ても弾く
  }
  // ランダムは、いま選んでいる側(通常/リアル)の中から選ぶ
  const wantReal = !!game.realMapMode;
  const keys = Object.keys(MAPS).filter(k=> isSelectableMap(k) && !!MAPS[k].real3d===wantReal);
  if(!keys.length) return 'wild';
  return keys[Math.floor(Math.random()*keys.length)];
}
/* 部屋一覧に出す「どのマップか」の表示用キー。**試合で使うマップは決めない** ――
   実マップは開始時のシード(resolveMapKeyの結果)が正で、ランダムのまま部屋を立てた場合は
   ここで確定させると「見たときの表示」と「実際に始まるマップ」が食い違う。
   だからランダムは 'random' のまま返し、一覧側が「🎲 ランダム」と出す。 */
function roomMapPickLabelKey(){
  if(!game.selectedMap || game.selectedMap==='random') return 'random';
  const k = mapKeyForMode(game.selectedMap);
  return isSelectableMap(k) ? k : 'random';
}
function updateMapPreview(){
  const nameEl = document.getElementById('mapPreviewName');
  const descEl = document.getElementById('mapPreviewDesc');
  if(!nameEl) return;
  document.getElementById('mapPickOverlay').style.setProperty('--pf-img', pickArtLarge(mapThumbUrl(game.selectedMap)));
  if(game.selectedMap==='random'){
    nameEl.textContent = 'ランダム';
    descEl.textContent = '出発のたびに、すべてのマップの中から1つが選ばれる';
    return;
  }
  const map = MAPS[mapKeyForMode(game.selectedMap)] || MAPS.wild;
  nameEl.textContent = (MAPS[game.selectedMap] || map).label;   // リアルか通常かは上の切替に出ているので、名前だけ
  descEl.textContent = map.desc || '';
}
// 通常/リアルの切替。選んでいるマップはそのままで、地形の種類だけ入れ替える
function setRealMapMode(on){
  game.realMapMode = !!on;
  document.querySelectorAll('#mapModeToggle .map-mode-btn').forEach(b=>{
    b.classList.toggle('active', (b.dataset.mode==='real') === game.realMapMode);
  });
  const note = document.getElementById('mapModeNote');
  if(note) note.textContent = game.realMapMode
    ? '地形が立体のマップ。獲得ゴールド・ダイヤが2倍になります'
    : '地面が平らで軽いマップ。動きが重いときはこちら';
  updateMapPreview();
  if(typeof updateLobbyPickLabels==='function') updateLobbyPickLabels();
  if(typeof saveLobbyPrefs==='function') saveLobbyPrefs();
}
document.querySelectorAll('#mapModeToggle .map-mode-btn').forEach(btn=>{
  btn.addEventListener('click', ()=> setRealMapMode(btn.dataset.mode==='real'));
});
document.querySelectorAll('.mode-tab').forEach(t=> t.style.setProperty('--thumb', pickArtLarge(modeThumbUrl(t.dataset.mode))));
document.querySelectorAll('.map-tab').forEach(tab=>{
  tab.style.setProperty('--thumb', mapThumbUrl(tab.dataset.map));
  tab.addEventListener('click', ()=>{
    document.querySelectorAll('.map-tab').forEach(t=>t.classList.remove('active'));
    tab.classList.add('active');
    const key = tab.dataset.map;
    game.selectedMap = (key==='random' || MAPS[key]) ? key : 'wild';   // 通常マップのキーで保持し、リアルかどうかはトグルで決める
    updateMapPreview();
    if(typeof updateLobbyPickLabels==='function') updateLobbyPickLabels();
    saveLobbyPrefs();
  });
});
setRealMapMode(true);   // 初めての人はリアルマップから。前に選んだことがある人は restoreLobbyPrefs がその選択へ戻す
document.querySelectorAll('.cap-tab').forEach(tab=>{
  tab.addEventListener('click', ()=>{
    document.querySelectorAll('.cap-tab').forEach(t=>t.classList.remove('active'));
    tab.classList.add('active');
    lobbyCapacity = Number(tab.dataset.cap)||3;
    /* 【触らない】ここで netState.raid を下ろさないこと。
       この人数タブはマルチPvPのときしか出ないが、以前ここで raid を false にしていたため、
       レイドの状態のまま人数を触ると**レイドの部屋なのに通常戦が始まる**事故になっていた。
       モードを決めるのは setLobbyMode()/setLobbySubMode() だけ。 */
    syncNetStateToLobbyMode();   // netState.capacity へ写す(モードは触らない)
    // 右カラムの「プレイモード」の表示にも人数を反映する(マップ側と同じ扱い)
    if(typeof updateLobbyPickLabels==='function') updateLobbyPickLabels();
    saveLobbyPrefs();
  });
});
/* サブ選択タブ。モードタブと同じく、ポップを乗せる .mode-tab-wrap の余白を踏んでも
   中のボタンへ解決する(見えている範囲のどこを触っても選べる)。 */
['singleSubTabs','teamSubTabs'].forEach(id=>{
  const el = document.getElementById(id);
  if(!el) return;
  el.addEventListener('click', (e)=>{
    const wrap = e.target.closest('.mode-tab-wrap');
    const tab = e.target.closest('.sub-tab') || (wrap && wrap.querySelector('.sub-tab'));
    if(tab) setLobbySubMode(tab.dataset.sub);
  });
});

// 部屋作成者(ホスト)が連れてくる「自分の他のマスモン」の並び順を、部屋作成時に1回だけ確定させて使い回す。
// 【発注者要望 2026-08-19】以前はロビー表示(renderLobbyPlayerList)と試合開始処理(network.jsのbeginMultiplayerMatchInner)
// がそれぞれ別々にshuffle()を呼んでいたため、待機画面のプレビューと実際に参戦するマスモンが一致しないことがあった。
// ここで確定させた並びを両方から参照することで、必ず一致させる。
let hostMastermonBotOrder = null;
function computeHostMastermonBotOrder(){
  const mmData = loadMastermons();
  const candidateKeys = Object.keys(mmData).filter(k=>k!==game.selectedMastermonKey);
  return shuffle(candidateKeys);
}
function getHostMastermonBotOrder(){
  if(!netState.isHost) return [];
  if(!hostMastermonBotOrder) hostMastermonBotOrder = computeHostMastermonBotOrder();
  return hostMastermonBotOrder;
}
/* ===== モンスターの立ち姿の絵(札・一覧用) =====
   3Dモデルを1枚だけ描いて覚えておく。動く立体(stageLend)は画面に1体しか出せないので、
   何体も並べる場所はこちらを使う。描けるまで・モデルが無いときは今までの絵のまま。 */
const MON_SHOT_W = 420, MON_SHOT_H = 420, MON_SHOT_YAW = -0.34;
const monShots = new Map();        // '属性|スキン' → data URL
let monShotTimer = 0;
function monShotImgTag(element, skinId){
  const url = monShots.get(`${element}|${skinId||''}`);
  if(url) return `<img src="${url}" alt="">`;
  return skinPreviewImgTag(element, skinId || null).replace('<img ', `<img data-shot-el="${element}" data-shot-skin="${skinId||''}" `);
}
function fillMonShots(tries){   // 1体ずつ描く(まとめて描くと画面が止まる)
  clearTimeout(monShotTimer);
  const imgs = [...document.querySelectorAll('img[data-shot-el]')], m3 = window.__aramonMon3D;
  const next = imgs.find(im=> m3 ? m3.has(im.dataset.shotEl) : true);
  if(!next || tries > 60) return;
  let url = 'loading';
  if(m3){
    const cv = stageCanvas();
    if(!lobbyStage3D && cv) lobbyStage3D = m3.stage(cv);
    if(!lobbyStage3D) return;
    const el = next.dataset.shotEl, skin = next.dataset.shotSkin || '';
    url = monShots.get(`${el}|${skin}`) || lobbyStage3D.snap(el, skin || null, MON_SHOT_W, MON_SHOT_H, MON_SHOT_YAW);
    if(url && url !== 'loading'){
      monShots.set(`${el}|${skin}`, url);
      imgs.filter(im=> im.dataset.shotEl===el && im.dataset.shotSkin===skin).forEach(im=>{
        im.removeAttribute('data-shot-el'); im.onerror = null; im.src = url;
      });
    }
  }
  monShotTimer = setTimeout(fillMonShots, url==='loading' ? 200 : 40, url==='loading' ? (tries||0)+1 : 0);
}
/* 待機画面。左に自分のモンスターを立体で立たせ、右に集まった人を札で並べる。
   札は人 → ホストが連れてくる自分のマスモン → 空き(Botで埋まる数)の順。 */
function lobbyRoomTags(){
  const kind = netState.explore ? '探検' : netState.raid ? 'レイドバトル'
    : netState.sub==='br20' ? '20チームバトロワ' : netState.sub==='arena' ? 'バトルアリーナ' : 'マルチPvP';
  const mapKey = netState.isHost ? roomMapPickLabelKey() : roomMapPicks[netState.roomId];
  const map = netState.explore ? (netState.isHost && exploreHuntPick ? exploreQuestName(exploreHuntPick) : '探検フィールド') : netState.raid ? '竜の火口'
    : mapKey==='random' ? 'マップはランダム' : (mapKey && MAPS[mapKey] ? MAPS[mapKey].label : '');
  return { tags:[kind, map].filter(Boolean),
    img: pickArtLarge(netState.explore ? mapThumbUrl('explore') : netState.raid ? modeThumbUrl('raid') : roomMapImg(mapKey)) };
}
// 部屋のマップの絵(リアル版も同じ絵。分からない部屋はランダムの絵)
function roomMapImg(mapKey){
  const k = String(mapKey||'').replace(new RegExp(REAL_MAP_SUFFIX+'$'), '');
  return mapThumbUrl(k !== 'random' && isSelectableMap(k) ? k : 'random');
}
function renderLobbyHero(){
  const host = document.getElementById('lobbyHeroStage'), scr = document.getElementById('lobbyScreen');
  if(!host || !scr) return;
  const me = (netState.humanPlayers||{})[netState.myPlayerId];
  const key = (me && me.element) || game.selectedElement;
  if(scr.classList.contains('hidden') || !key || !ELEMENTS[key]) return;
  const skin = me ? (me.skin||null) : currentEquippedSkinId() || null;
  const room = lobbyRoomTags();
  scr.style.setProperty('--wr-img', room.img);
  document.getElementById('lobbyRoomTags').innerHTML = room.tags.map(t=>`<span>${t}</span>`).join('');
  document.getElementById('lobbyHeroName').innerHTML = `<b>${roomListEscape((me && me.name) || getDisplayNameFromInput() || '名無しのモンスター')}</b><span>${ELEMENTS[key].label}</span>`;
  const subject = `${key}|${skin||''}`;
  if(host.dataset.subject === subject && stageLoans.some(l=> l.host === host)) return;   // 人が増えるたびに立ち直させない
  host.dataset.subject = subject;
  host.innerHTML = skinPreviewImgTag(key, skin);
  stageLend(host, key, skin, { spin:true, act:'roar' });
}
function lobbySlotHtml(o){
  const tag = (o.tags||[]).map(t=>`<em>${t}</em>`).join(''), rk = o.rp === undefined ? null : rankView(o.rp);
  return `<div class="wr-slot ${o.cls||''}" style="--wr-c:${o.color||'#8fa6c8'}">
    ${tag ? `<span class="wr-slot-tags">${tag}</span>` : ''}
    <span class="wr-slot-art">${o.art}</span>${rk ? `<span class="wr-slot-rank" title="${rk.label}">${rk.emblem(38)}</span>` : ''}
    <span class="wr-slot-name">${o.name}</span><span class="wr-slot-sub">${o.sub}</span></div>`;
}
function renderLobbyPlayerList(){
  const listEl = document.getElementById('lobbyPlayerList');
  const rows = [];
  const human = netState.humanPlayers || {};
  const humanIds = Object.keys(human);
  humanIds.forEach(id=>{
    const p = human[id];
    const el = ELEMENTS[p.element];
    rows.push(lobbySlotHtml({ cls: id===netState.myPlayerId ? 'is-me' : '', color: el && el.color,
      rp: id===netState.myPlayerId ? loadRank().rp : (Number.isFinite(p.rp) ? p.rp : undefined),
      tags:[id===netState.hostId && 'ホスト', id===netState.myPlayerId && 'あなた'].filter(Boolean),
      art: el ? monShotImgTag(p.element, p.skin||null) : '', name: roomListEscape(p.name||'名無しのモンスター'), sub: el ? el.label : '?' }));
  });
  const botCount = netState.explore ? 0 : Math.max(0, netState.capacity - humanIds.length);   // 探検は人だけ(Botで埋めない)
  /* 【発注者要望 2026-08-19】部屋作成者(ホスト)がbot待機枠へ連れてくる自分の他のマスモンを
     一覧に表示する。実際の割り振り(誰がどの枠に入るか)はbeginMultiplayerMatchInnerが
     試合開始時にシードで確定させるが、選ばれる候補の集合と「先頭からbotCount件が採用される」
     考え方はここと同じにしてあるので、表示と実際の結果がズレない。
     他プレイヤーが参加してbotCountが減れば、この一覧の行も自動的に減る=「弾かれる」がそのまま見た目になる。
     レイドはこの枠組みを使わない(別のあずかり方をする)ので出さない。 */
  let ownMms = [];
  if(netState.isHost && !netState.raid && typeof loadMastermons==='function'){
    const mmData = loadMastermons();
    ownMms = getHostMastermonBotOrder().filter(k=>mmData[k]).map(k=>({ key:k, name:mmData[k].name }));
  }
  /* 【名前の無いBot枠は1行にまとめる】以前は枠の数だけ行を出していたので、定員が大きいと
     「Bot 待機枠」だけで29行(約812px)になり、誰が来ているのかも人が増えたことも
     分からなくなっていた。**名前のある枠(自分のマスモン)は今までどおり1行ずつ出す**
     ―― 誰が参戦するのかが分かることに意味があるため(2026-08-19の仕様)。
     その枠も数が増えれば同じことが起きるので、出す行数には上限を設ける。 */
  const LOBBY_MM_ROW_MAX = 6;
  const mms = ownMms.slice(0, Math.min(botCount, LOBBY_MM_ROW_MAX));
  for(const m of mms){
    rows.push(lobbySlotHtml({ cls:'is-own-mm', color: ELEMENTS[m.key].color, tags:['マスモン'],
      art: monShotImgTag(m.key, getEquippedSkin(m.key) || null), name: roomListEscape(m.name), sub:'空き枠で参戦' }));
  }
  const open = netState.explore ? Math.max(0, (netState.capacity||0) - humanIds.length) : botCount - mms.length;
  if(open > 0){
    rows.push(lobbySlotHtml({ cls:'is-open', art:'<i class="wr-plus"></i>', name:`あと${open}枠`,
      sub: netState.explore ? '仲間を募集中' : '来なければBot' }));
  }
  listEl.style.setProperty('--wr-cols', rows.length > 4 ? 4 : Math.max(2, rows.length));
  listEl.classList.toggle('is-two', rows.length > 4);
  // 人が1人増えるたびに全員の絵を作り直さない(同じ中身なら触らない)
  const html = rows.join('');
  if(listEl.dataset.sig !== html || !listEl.firstChild){ listEl.innerHTML = html; listEl.dataset.sig = html; }
  fillMonShots(0);
  // 人数の行。**状態(いつ始まるのか)はここに書かない**(書くと参加者が更新されるたびに消える)
  const cap = netState.capacity || 0;
  const full = cap > 0 && humanIds.length >= cap;
  document.getElementById('lobbySubText').innerHTML =
    `<b>${humanIds.length}</b> / ${cap} 人` + (full ? '・満員' : '');
  updateLobbyWaitState();
  renderLobbyHero();
}
/* 待機画面の「状態」の行。人数の行(#lobbySubText)とは別に持つ。
   **満員でも自動では始めない**(発注者判断・下記の理由)。代わりに、
   ホストには「押していい」ことを、ゲストには「開始はホストが決める」ことを必ず出す。
   自動開始を入れない理由: 部屋を作ったあと席を外している間に試合が始まってしまうと、
   ホストは何もできないまま安置の外で倒れて記録だけが残る。人が集まる速さも読めない。 */
function setLobbyStatusText(msg, ready){
  const el = document.getElementById('lobbyStateText');
  if(!el) return;
  el.textContent = msg || '';
  el.classList.toggle('is-ready', !!ready);
}
/* 待機画面の見出し。**モードで意味が違う**ので言い換える。
   ・チーム戦 … 集めるのは味方(「対戦相手を探す」ではない)
   ・レイド … 集めるのはボスへ一緒に挑む仲間
   ・シングルのマルチPvP … 従来どおり対戦相手を探す場面
   判定は既存の lobbyMode / netState.raid だけを見る(新しい判定を作らない)。
   ゲストは joinSelectedRoom が部屋の mode/sub を lobbyMode へ写しているので、これで一致する。 */
function lobbyWaitTitle(){
  if(netState.explore) return '一緒に探検する仲間を募集中';
  if(lobbyMode==='raid' || netState.raid) return '一緒に挑む仲間を募集中';
  if(lobbyMode==='team') return 'チームメンバーを募集中';
  return '対戦相手を探しています…';
}
function updateLobbyWaitState(){
  document.getElementById('lobbyInviteBtn').classList.toggle('hidden', !(netState.explore && netState.isHost && netState.roomId));   // 探検の部屋を作った人だけ、仲間を呼べる
  const titleEl = document.getElementById('lobbyTitleText');
  if(titleEl) titleEl.textContent = lobbyWaitTitle();
  const humans = Object.keys(netState.humanPlayers||{}).length;
  const cap = netState.capacity || 0;
  const full = cap > 0 && humans >= cap;
  /* 難易度の注記(発注者決定 2026-09-07)。チーム戦(20チームバトロワ)は「部屋に自分以外の
     人間がいないときだけ」難易度が効く(data.js の matchDifficultyApplies 参照)。実際に効くか
     どうかは試合開始時の人数で決まり待機画面では変わりうるので、**新しい画面は作らず**
     ここへ一言だけ足す。人数の数え方は上の humans をそのまま使う(新しい数え方を作らない)。 */
  const diffNoteEl = document.getElementById('lobbyDifficultyNote');
  if(diffNoteEl){
    const isTeamBr20 = (netState.teamSize||1) > 1 && netState.sub==='br20';
    diffNoteEl.textContent = (isTeamBr20 && humans >= 2)
      ? '他の人がいる部屋では難易度は「ふつう」になります' : '';
  }
  // 「押していい」を光らせて伝える(自動開始の代わり)。相手が居ないうちと開始待ちの間は光らせない
  const startBtn = document.getElementById('lobbyStartBtn');
  if(startBtn) startBtn.classList.toggle('is-ready', !!(netState.isHost && humans >= 2 && !hostCountdownSnapshot));
  if(hostCountdownSnapshot){ setLobbyStatusText('まもなく試合が始まります'); return; }   // 残り秒は #lobbyCountdown が出す
  if(netState.isHost){
    setLobbyStatusText(full
      ? '全員そろいました！「スタート」を押すと始まります'
      : (humans >= 2
        ? (netState.explore ? '「スタート」を押せばいつでも出発できます（来ている人だけで探検します）' : '「スタート」を押せばいつでも始められます（空いた枠はBotが入ります）')
        : '他のプレイヤーを待っています。「スタート」を押すとBotと一緒に始まります'), full || humans >= 2);
  } else {
    setLobbyStatusText(full
      ? '満員になりました。ホストが始めるのを待っています…'
      : 'ホストが試合を開始するのを待っています…（始める時機を決めるのはホストです）', false);
  }
}

// ホストが「スタート」を押した後の3秒カウントダウンの状態。
// hostCountdownSnapshotが非nullの間は「カウント中」を意味し、この間に参加者が
// 減った場合はcancelHostCountdown()で開始を取り消す。
let hostCountdownTimer = null;
let hostCountdownSnapshot = null;
let guestCountdownTimer = null;

function showLobbyButtonsForRole(){
  document.getElementById('lobbyCancelBtn').classList.add('hidden');
  document.getElementById('lobbyHostBtnRow').classList.toggle('hidden', !netState.isHost);
  document.getElementById('lobbyGuestLeaveBtn').classList.toggle('hidden', !!netState.isHost);
}

function resetLobbyCountdownDisplay(){
  document.getElementById('lobbyCountdown').textContent='';
  if(guestCountdownTimer){ clearInterval(guestCountdownTimer); guestCountdownTimer=null; }
}

function startLobbyCountdownDisplay(startAt){
  resetLobbyCountdownDisplay();
  const tick = ()=>{
    const remain = Math.max(0, Math.ceil((startAt-Date.now())/1000));
    document.getElementById('lobbyCountdown').textContent = remain>0 ? `まもなく開始… ${remain}` : 'まもなく開始…';
  };
  tick();
  guestCountdownTimer = setInterval(tick, 250);
}

function cancelHostCountdown(reason){
  if(hostCountdownTimer){ clearTimeout(hostCountdownTimer); hostCountdownTimer=null; }
  hostCountdownSnapshot = null;
  resetLobbyCountdownDisplay();
  updateLobbyWaitState();   // 状態の行を「待っています」へ戻す(人数の行は触らない)
  if(netState.roomId) window.__aramonCancelRoomStarting(netState.roomId);
  if(reason) pushToast(reason);
}

async function handleRoomDisbanded(){
  matchBeginning = false;
  resetLobbyCountdownDisplay();
  document.getElementById('lobbyScreen').classList.add('hidden');
  pushToast('ホストが部屋を解散しました');
  joinInProgress = false;
  updatePlayButtonsEnabled();
  await openFindRoomScreen();
}

function enterLobbyForRoom(){
  document.getElementById('lobbyScreen').classList.remove('hidden');
  resetLobbyCountdownDisplay();
  document.getElementById('lobbyPlayerList').innerHTML='';
  hostCountdownTimer=null; hostCountdownSnapshot=null;
  showLobbyButtonsForRole();

  window.__aramonWatchRoomPlayers(netState.roomId, (players)=>{
    netState.humanPlayers = players||{};
    renderLobbyPlayerList();
    // ホストのスタートカウント中に参加者が抜けた場合は開始をキャンセルする
    if(netState.isHost && hostCountdownSnapshot){
      const stillHere = hostCountdownSnapshot.every(id => players && players[id]);
      if(!stillHere) cancelHostCountdown('参加者が退出したため開始をキャンセルしました');
    }
  });

  updateLobbyWaitState();   // 状態の行はホスト/ゲスト・満員かどうかから1か所で作る
  if(!netState.isHost){
    window.__aramonWatchRoomMeta(netState.roomId, (meta)=>{
      if(!meta){
        if(!game.started && !matchBeginning) handleRoomDisbanded();
        return;
      }
      if(meta.hostId){ netState.hostId = meta.hostId; renderLobbyPlayerList(); }
      if(typeof meta.capacity==='number'){ netState.capacity = meta.capacity; if(typeof updateLobbyPickLabels==='function') updateLobbyPickLabels(); }
      if(meta.status==='starting' && meta.startAt && !matchBeginning){
        startLobbyCountdownDisplay(meta.startAt);
      } else if(meta.status==='waiting'){
        resetLobbyCountdownDisplay();
        updateLobbyWaitState();
      } else if(meta.status==='playing' && !game.started && !matchBeginning){
        beginMultiplayerMatch();
      }
    });
  }
}

function getDisplayNameFromInput(){
  const rawName = (document.getElementById('playerNameInput').value||'').trim();
  return rawName ? rawName.slice(0,12) : '名無しのモンスター';
}

// マスモンで参戦する場合、そのレベルと育成ステータスを部屋の自分のプレイヤー情報に載せる。
// level = 倒した相手がレベルに応じたEXPボーナスを得るために使う。
// stats = ホスト・ゲストの双方が同じ育成補正(HP/速度/与ダメ等)を計算するために使う。
// ステータスを共有しないとホストだけが自分の育成値を知っている状態になり、
// マルチではマスモンを育てても強くならない/HPが食い違うことになる。
function currentMastermonInfo(){
  if(!game.selectedMastermonKey) return null;
  const mm = loadMastermons()[game.selectedMastermonKey];
  if(!mm) return null;
  // 写しの形は mastermonSnapshot 1つ(ゴースト・マスモンbotと同じ)
  const s = mastermonSnapshot(mm, currentEquippedSkinId());
  // 部屋へ送るのは戦力に要るぶんだけ(名前と見た目は別のフィールドで送っている)
  return { level:s.level, stats:s.stats, rebirth:s.rebirth, apt:s.apt,
           baseHp:s.baseHp, baseSpd:s.baseSpd,
           awakenBoost:s.awakenBoost, moveBoosts:s.moveBoosts };
}
// 今参戦するモンスターに装備中のスキンID(マルチプレイで相手にも見せるため送る)
function currentEquippedSkinId(){
  if(!game.selectedElement || typeof getEquippedSkin!=='function') return null;
  return getEquippedSkin(game.selectedElement) || null;
}
/* 【F-8】通信できないときに勝手にソロ戦を始めない。
   友達と遊ぶつもりで押したのに説明もなく1人用の試合が始まり、しかも戦績とRPが記録されていた。
   共通の確認ダイアログで**必ず選ばせる**。「いいえ」ならロビーへ戻すだけ。 */
function askPlaySoloInstead(text){
  joinInProgress = false;                 // 押した側で立てたガードを一旦下ろす
  updatePlayButtonsEnabled();
  /* レイドの入口から来たときに30人バトロワを始めない(「1人で挑む」と同じ試合にする)。
     どちらの試合になるかは netState.raid 1か所で決める(判定を増やさない)。 */
  const soloRaid = !!netState.raid && (typeof raidStart==='function');
  const soloExplore = !!netState.explore;
  showConfirmDialog({
    text, yes: soloRaid ? '1人で挑む' : '1人で遊ぶ', no:'やめる', danger:false,
    onYes: ()=>{
      joinInProgress = true;              // ソロ出撃と同じ扱いに戻す
      if(soloRaid) raidStart(false, false); else if(soloExplore) exploreStart(); else startGame();
    },
  });
}
async function createRoomFlow(){
  /* 【必須】部屋を作る直前に、ロビーの選択から netState を作り直す。
     こうしないと前の試合で立った netState.raid が残り、通常マルチのつもりで
     レイドの部屋ができる(逆も同様)。部屋のmodeは下で netState.raid から決まる。
     **通信できるかの判定より先に呼ぶ** ―― 下の確認ダイアログも netState.raid を見て
     「1人で遊ぶ / 1人で挑む」を出し分けるため。 */
  syncNetStateToLobbyMode();
  enterRoomNetMode();
  if(!window.__aramonCreateRoom){
    askPlaySoloInstead(netState.raid
      ? '通信できないため、仲間と挑む部屋を作れません。1人で挑みますか？'
      : netState.explore ? '通信できないため、仲間と探検する部屋を作れません。1人で探検しますか？'
      : '通信できないため、みんなと対戦する部屋を作れません。1人で遊びますか？');
    return;
  }
  netState.cancelled = false;
  matchBeginning = false;
  document.getElementById('lobbySubText').textContent='';   // 人数はまだ分からない
  updateLobbyWaitState();                    // 見出しを今のモードに合わせる(中で1か所から書く)
  setLobbyStatusText('部屋を作成中…');       // 状態だけこの場面の文言で上書きする
  document.getElementById('lobbyScreen').classList.remove('hidden');
  document.getElementById('lobbyPlayerList').innerHTML='';
  document.getElementById('lobbyCountdown').textContent='';
  document.getElementById('lobbyHostBtnRow').classList.add('hidden');
  document.getElementById('lobbyGuestLeaveBtn').classList.add('hidden');
  document.getElementById('lobbyCancelBtn').classList.remove('hidden');

  const displayName = getDisplayNameFromInput();
  let result;
  try{
    /* 最後の mapPick は部屋一覧に「どのマップか」を出すためだけの表示用。
       'random' はそのまま渡し、一覧側で「ランダム」と出す(ここで実マップに確定させると
       部屋を見た人には決まって見えるのに、実際は開始時のシードで引き直されるため嘘になる)。 */
    result = await window.__aramonCreateRoom(netState.capacity, displayName, game.selectedElement, currentMastermonInfo(), currentEquippedSkinId(), roomModeKey(), netState.teamSize||1, netState.sub||null, roomMapPickLabelKey());
  }catch(err){
    console.error(err);
    document.getElementById('lobbyScreen').classList.add('hidden');
    document.getElementById('startScreen').classList.remove('hidden');
    askPlaySoloInstead(netState.raid
      ? '部屋の作成に失敗しました。1人で挑みますか？'
      : '部屋の作成に失敗しました。1人で遊びますか？');
    return;
  }
  if(netState.cancelled) return;

  netState.roomId = result.roomId;
  netState.isHost = true;
  netState.myPlayerId = result.myPlayerId;
  netState.hostId = netState.myPlayerId;
  hostMastermonBotOrder = null;   // 新しい部屋ごとに並びを引き直す(前の部屋の並びを持ち越さない)

  enterLobbyForRoom();
}

async function openFindRoomScreen(){
  // 探す部屋の種類もロビーの選択から決める(一覧は roomModeKey() で分かれる)
  syncNetStateToLobbyMode();
  enterRoomNetMode();
  document.getElementById('roomListScreen').classList.remove('hidden');
  // レイド経由(netState.raid)ならタイトルを変えて、どちらの部屋を探しているか分かるようにする
  // 探している部屋の種類が分かる見出しにする(待機画面の見出しと同じ考え方)
  document.getElementById('roomListTitle').textContent =
    netState.raid ? '🐉 レイドの部屋を探す' : netState.explore ? '🧭 探検の部屋を探す' : (lobbyMode==='team' ? 'チーム戦の部屋を探す' : '部屋を探す');
  startRoomListAutoRefresh();      // 開いている間だけ自動で更新する(閉じたら必ず止める)
  await refreshRoomList();
}

/* =====================================================================
   部屋一覧(F-4 / F-5 / F-9)

   ・人口が少ないので「募集中の部屋はありません」を見て閉じた1秒後に部屋が立つ、が普通に起きる。
     **開いている間だけ**5秒ごとに取り直す。閉じたら必ず止める(試合中に通信しない)。
   ・自動更新はスクロール位置と押そうとしている行を飛ばさない。中身が同じなら描き直さない。
   ・通信の材料は network.js の __aramonNet*(0件と通信失敗はここで見分ける)。
     __aramonListOpenRooms は失敗しても [] を返すので、**rooms.length では区別できない。**
===================================================================== */
const ROOM_LIST_AUTO_REFRESH_MS = 5000;    // 自動更新の間隔
const ROOM_LIST_TOUCH_HOLD_MS = 1500;      // 一覧に触れた直後は入れ替えない(押した先が別の部屋に変わらないように)
const ROOM_AUTO_JOIN_TRIES = 3;            // 「空いてる部屋に入る」で試す部屋の数(満員なら次へ)
let roomListAutoTimer = null;
let roomListTouchAt = 0;                   // 最後に一覧へ触れた時刻
const roomMapPicks = {};                   // 部屋ID → 選ばれているマップ(入ったあとの待機画面でも出す)
let roomListSig = '';                      // いま出している一覧の中身。同じなら描き直さない
let roomJoinBusy = false;                  // 参加中の二重タップガード
                                           // (joinInProgress は一覧を開いた時点で既にtrueなので別に持つ)
function roomListVisible(){
  const el = document.getElementById('roomListScreen');
  return !!el && !el.classList.contains('hidden');
}
function startRoomListAutoRefresh(){
  if(roomListAutoTimer) return;
  roomListAutoTimer = setInterval(()=>{
    // 画面が閉じられていたら必ず止める(キャンセル以外の経路で隠れた場合の保険)
    if(!roomListVisible()){ stopRoomListAutoRefresh(); return; }
    if(roomJoinBusy) return;               // 参加の返事を待っている間は一覧を触らない
    refreshRoomList({ auto:true });
  }, ROOM_LIST_AUTO_REFRESH_MS);
}
function stopRoomListAutoRefresh(){
  if(roomListAutoTimer){ clearInterval(roomListAutoTimer); roomListAutoTimer = null; }
}
/* 名前は本人が入力した文字列なので、そのままHTMLへ入れると `<` で行が壊れる。
   ここは1行だけの用途なので、この場で最小限のエスケープをする。 */
function roomListEscape(s){
  return String(s==null ? '' : s).replace(/[&<>"]/g, (c)=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
}
// 一覧の代わりに1行のお知らせを出す(0件・通信失敗・通信機能なし)
function showRoomListMessage(sig, body, sub, isError){
  const listEl = document.getElementById('roomListItems');
  const subEl = document.getElementById('roomListSubText');
  roomListSig = sig;
  listEl.classList.remove('is-room-joining');
  listEl.innerHTML = `<div class="rank-empty${isError?' is-net-error':''}">${body}</div>`;
  subEl.textContent = sub;
}
async function refreshRoomList(opts){
  const auto = !!(opts && opts.auto);
  const listEl = document.getElementById('roomListItems');
  const subEl = document.getElementById('roomListSubText');
  if(!auto){
    // 自動更新のときは「検索中…」で一覧を消さない(5秒ごとに画面がちらつく)
    subEl.textContent = '募集中の部屋を検索中…';
    listEl.innerHTML = '<div class="rank-empty">検索中…</div>';
    roomListSig = '';
  }
  if(!window.__aramonListOpenRooms){
    showRoomListMessage('noNet', '通信できません。電波の届く場所でもう一度お試しください', '通信できません', true);
    return;
  }
  const rooms = await window.__aramonListOpenRooms(roomModeKey());
  if(!roomListVisible() || roomJoinBusy) return;   // 待っている間に閉じた/参加を始めていたら触らない
  /* 【F-9】圏外でも「現在募集中の部屋はありません」と出ていた。
     失敗した戻り値には印が付いているので、0件と区別して文言を変える。 */
  const failed = (typeof window.__aramonNetFailed==='function') && window.__aramonNetFailed(rooms);
  if(failed){
    const online = (typeof window.__aramonNetOnline==='function') ? window.__aramonNetOnline() : true;
    showRoomListMessage('fail:'+online,
      online ? '通信に失敗しました。もう一度お試しください' : 'オフラインです。電波の届く場所でもう一度お試しください',
      online ? '部屋を確認できませんでした' : 'オフライン', true);
    return;
  }
  if(!rooms.length){
    showRoomListMessage('empty', '現在募集中の部屋はありません<br>「部屋を作る」で待っていると誰かが来ます', '自動で探し続けています');
    return;
  }
  subEl.textContent = `${rooms.length}件（自動更新中）`;
  const sig = rooms.map(r=>`${r.roomId}:${r.count}/${r.capacity}`).join(',');
  if(sig === roomListSig) return;          // 中身が同じなら描き直さない(押す直前に行が入れ替わらない)
  // 触った直後の入れ替えは、押した先が別の部屋に変わる事故になるので見送る(次の回で入る)
  if(auto && Date.now() - roomListTouchAt < ROOM_LIST_TOUCH_HOLD_MS) return;
  const keepScroll = listEl.scrollTop;
  roomListSig = sig;
  // 部屋の種類の表示。sub が無い部屋は旧クライアント(従来のマルチPvP/スクワッド)
  /* 部屋一覧のマップ名。**対応表を手で持たない** ―― 名前は MAPS が正で、ここは引くだけ。
     mapPick が無い部屋(旧方式・古いクライアントが立てた部屋)は何も出さない(嘘を出すより無いほうがよい) */
  const roomMapLabel = (r)=>{
    if(!r.mapPick) return '';
    if(r.mapPick === 'random') return '・🎲 ランダム';
    const m = (typeof MAPS!=='undefined') && MAPS[r.mapPick];
    return m && m.label ? `・${m.label}` : '';
  };
  const roomKindLabel = (r)=> netState.explore ? '探検' : netState.raid ? 'レイドバトル'
    : r.sub==='br20' ? '20チームバトロワ'
    : r.sub==='arena' ? 'バトルアリーナ'
    : r.teamSize>1 ? `スクワッド(${r.teamSize}人1組)` : 'マルチPvP';
  const roomImg = (r)=> netState.explore ? mapThumbUrl('explore') : netState.raid ? modeThumbUrl('raid') : roomMapImg(r.mapPick);
  rooms.forEach(r=>{ roomMapPicks[r.roomId] = r.mapPick; });
  /* 行は <button>。div のままだと読み上げでは押せることが伝わらず、
     見た目でも「押せる物」に見えない(F-4)。 */
  listEl.classList.remove('is-room-joining');
  listEl.innerHTML = rooms.map(r=>`
    <button type="button" class="room-row" data-room-id="${roomListEscape(r.roomId)}" data-lobby-key="${roomListEscape(r.lobbyKey)}" style='--rm-img:${roomImg(r)}'>
      <span class="rm-main">
        <span class="rm-host">${roomListEscape(r.hostName)}の部屋</span>
        <span class="rm-sub">${roomKindLabel(r)}${roomMapLabel(r)}</span>
      </span>
      <span class="rm-seats">${r.capacity <= 8 ? Array.from({length:r.capacity}, (_,i)=>`<i class="${i<r.count?'on':''}"></i>`).join('') : ''}<b class="rm-count">${r.count} / ${r.capacity}</b></span>
    </button>
  `).join('');
  listEl.scrollTop = keepScroll;           // 自動更新でスクロール位置を飛ばさない
  listEl.querySelectorAll('.room-row').forEach(row=>{
    row.addEventListener('click', ()=>joinSelectedRoom(row.dataset.roomId, row.dataset.lobbyKey, row));
  });
}
/* 押した行を「参加中…」にする(F-5)。
   join は get→runTransaction→set の3往復で回線が悪いと数秒かかるのに、
   これが無いと画面が一切変わらず、無反応だと思って何度も押すことになる。 */
function markRoomRowJoining(rowEl, on){
  const listEl = document.getElementById('roomListItems');
  if(listEl) listEl.classList.toggle('is-room-joining', !!on);
  if(!rowEl) return;
  const subEl = rowEl.querySelector('.rm-sub');
  if(on){
    if(subEl && rowEl.dataset.subKeep == null){ rowEl.dataset.subKeep = subEl.textContent; subEl.textContent = '参加中…'; }
    rowEl.classList.add('is-joining');
  }else{
    if(subEl && rowEl.dataset.subKeep != null){ subEl.textContent = rowEl.dataset.subKeep; delete rowEl.dataset.subKeep; }
    rowEl.classList.remove('is-joining');
  }
}
/* 空いている部屋へおまかせで入る(F-4)。**人数の多い部屋から順に**試す。
   1人ずつ別の部屋に散らばると、どの部屋も人が集まらないまま終わるため。
   その部屋が満員で弾かれたら次の部屋へ回す(理由を出して止まらない)。 */
async function autoJoinOpenRoom(){
  if(roomJoinBusy) return;
  const blocked = netBlockedReason();
  if(blocked){ pushToast(blocked); return; }
  // 起動直後の猶予中は netBlockedReason() が null でも下回りがまだ無いことがある
  if(!window.__aramonListOpenRooms){ pushToast('通信の準備ができていません。しばらくしてからお試しください'); return; }
  const subEl = document.getElementById('roomListSubText');
  subEl.textContent = '空いている部屋を探しています…';
  stopRoomListAutoRefresh();
  let rooms = [];
  // 5秒前の一覧では満員になっている場合があるので、押したその場で取り直す
  try{ rooms = await window.__aramonListOpenRooms(roomModeKey()) || []; }catch(err){ rooms = []; }
  if(!roomListVisible()) return;
  if(typeof window.__aramonNetFailed==='function' && window.__aramonNetFailed(rooms)){
    pushToast('通信に失敗しました。電波の良い場所でもう一度お試しください');
    roomListSig = ''; await refreshRoomList(); startRoomListAutoRefresh();
    return;
  }
  const cands = rooms.slice().sort((a,b)=> (b.count||0) - (a.count||0)).slice(0, ROOM_AUTO_JOIN_TRIES);
  for(const r of cands){
    const row = document.querySelector(`#roomListItems .room-row[data-room-id="${r.roomId}"]`);
    if(await joinSelectedRoom(r.roomId, r.lobbyKey, row, { quiet:true })) return;   // 入れたら終わり
    if(!roomListVisible()) return;
  }
  pushToast(cands.length ? '空いている部屋に入れませんでした。もう一度お試しください' : '空いている部屋が見つかりませんでした');
  roomListSig = ''; await refreshRoomList(); startRoomListAutoRefresh();
}
/* 部屋に入る。**入れたら true**(「空いてる部屋に入る」が次の部屋を試すかの判断に使う)。
   opts.quiet = 失敗しても自分では文言を出さない(呼んだ側がまとめて出す)。 */
async function joinSelectedRoom(roomId, lobbyKey, rowEl, opts){
  const quiet = !!(opts && opts.quiet);
  if(roomJoinBusy) return false;           // 【F-5】ここだけ二重タップガードが無かった
  if(!window.__aramonJoinRoom){
    pushToast('通信できません。電波の届く場所でもう一度お試しください');
    return false;
  }
  roomJoinBusy = true;
  stopRoomListAutoRefresh();               // 参加の返事を待っている間に一覧を入れ替えない
  markRoomRowJoining(rowEl, true);
  const displayName = getDisplayNameFromInput();
  let result;
  try{
    result = await window.__aramonJoinRoom(roomId, lobbyKey, displayName, game.selectedElement, currentMastermonInfo(), currentEquippedSkinId());
  }catch(err){
    console.error(err);
    result = { ok:false, reason:'参加に失敗しました(通信エラー)' };
  }
  if(!result || !result.ok){
    markRoomRowJoining(rowEl, false);
    roomJoinBusy = false;
    if(!quiet){
      pushToast((result && result.reason) || '参加に失敗しました');
      if(roomListVisible()){ roomListSig = ''; await refreshRoomList(); startRoomListAutoRefresh(); }
    }
    return false;
  }
  roomJoinBusy = false;
  markRoomRowJoining(rowEl, false);
  netState.cancelled = false;
  matchBeginning = false;
  netState.roomId = result.roomId;
  netState.isHost = false;
  netState.myPlayerId = result.myPlayerId;
  /* 【ここだけは部屋が正】他人の部屋に入るときは、部屋のmode+subが実際に始まる試合を決める。
     ロビーの表示もそれに合わせて動かし、「レイドの部屋に入ったのに表示は別モード」を無くす。
     sub の無い部屋は旧クライアントの従来型なので「シングル>マルチPvP」として扱う。 */
  if(result.mode==='raid'){ setLobbyMode('raid'); }
  else if(result.mode==='explore'){ setLobbyMode('explore'); enterRoomNetMode(); }
  else if(result.sub==='br20' || result.sub==='arena'){ setLobbyMode('team'); setLobbySubMode(result.sub); }
  else { setLobbyMode('single'); setLobbySubMode('pvp4'); }
  /* 定員・チーム人数・サブは部屋の実値で上書きする(setLobbyModeのsyncがロビー値で
     作り直すので、必ずその後に)。試合の組み立てはシード配信の値が最終的な正。 */
  if(result.capacity) netState.capacity = result.capacity;
  netState.teamSize = result.teamSize || 1;
  netState.sub = result.sub || null;
  if(typeof updateLobbyPickLabels==='function') updateLobbyPickLabels();

  stopRoomListAutoRefresh();   // 部屋に入ったので一覧の自動更新は止める
  document.getElementById('roomListScreen').classList.add('hidden');
  document.getElementById('lobbySubText').textContent='';   // 人数は最初のスナップショットで入る
  enterLobbyForRoom();   // 状態の行は中の updateLobbyWaitState() が書く
  return true;
}


document.getElementById('lobbyStartBtn').addEventListener('click', async ()=>{
  if(hostCountdownSnapshot) return; // カウント中の多重押下防止
  hostCountdownSnapshot = Object.keys(netState.humanPlayers||{});
  updateLobbyWaitState();   // 状態の行を「まもなく始まります」へ(押した合図)
  const startAt = Date.now() + 3000;
  netState.matchStarting = false;
  await window.__aramonSetRoomStarting(netState.roomId, startAt);
  startLobbyCountdownDisplay(startAt);
  hostCountdownTimer = setTimeout(async ()=>{
    hostCountdownTimer = null;
    if(!hostCountdownSnapshot) return; // 途中でキャンセル済み
    hostCountdownSnapshot = null;
    netState.matchStarting = true;
    await window.__aramonSetRoomStatus(netState.roomId, 'playing');
    window.__aramonCleanupLobbyEntry();
    beginMultiplayerMatch();
  }, 3000);
});

document.getElementById('lobbyDisbandBtn').addEventListener('click', async ()=>{
  if(hostCountdownTimer){ clearTimeout(hostCountdownTimer); hostCountdownTimer=null; }
  hostCountdownSnapshot = null;
  resetLobbyCountdownDisplay();
  const roomId = netState.roomId;
  const lobbyEntryId = window.__aramonLobbyEntryId;
  document.getElementById('lobbyScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
  joinInProgress = false;
  updatePlayButtonsEnabled();
  netState.roomId=null; netState.isHost=false; netState.humanPlayers={}; netState.hostId=null;
  matchBeginning = false;
  if(roomId){
    await window.__aramonLeaveRoom(roomId); // 自分のリスナー解除+players登録解除
    await window.__aramonDisbandRoom(roomId, lobbyEntryId); // 部屋自体を削除
  }
});

document.getElementById('lobbyGuestLeaveBtn').addEventListener('click', async ()=>{
  netState.cancelled = true;
  resetLobbyCountdownDisplay();
  joinInProgress = false;
  updatePlayButtonsEnabled();
  if(netState.roomId) await window.__aramonLeaveRoom(netState.roomId);
  document.getElementById('lobbyScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
});

document.getElementById('lobbyCancelBtn').addEventListener('click', async ()=>{
  netState.cancelled = true;
  joinInProgress = false;
  updatePlayButtonsEnabled();
  if(netState.roomId){
    await window.__aramonLeaveRoom(netState.roomId);
    await window.__aramonCleanupLobbyEntry();
  }
  document.getElementById('lobbyScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
});

/* ロビーの「バトル開始」(部屋を使わない入口)。30人バトロワの個人戦専用
   (チーム戦のソロ出撃は2026-08-19に廃止。部屋を使うマルチのチーム戦はnetwork.jsのbeginMultiplayerMatchInner側)。
   opts.tutorial だけは今も使う(チュートリアルの練習試合の入口を兼ねる)。 */
function startGame(opts){
  resetMatchFinishAnim();       // 前の試合の決着演出(と待ちのタイマー)を持ち越さない
  game.trainingRange = false;   // 射撃訓練場の状態を持ち越さない
  /* チュートリアルの練習試合。体数・マップの広さ・安置の速さ・botの強さがこの1つで決まる。
     ロビーの「出撃」からも入るので、チュートリアル側の申告(tutorialWantsShortMatch)も見る。 */
  game.tutorialMatch = !!(opts && opts.tutorial)
                    || ((typeof tutorialWantsShortMatch==='function') && tutorialWantsShortMatch());
  raidResetState();             // レイドの状態も持ち越さない(下記コメント参照)
  exploreResetState();          // 探検モードの状態も持ち越さない(explore.js)
  teamResetState();             // 前の試合(マルチのチーム戦など)のチーム状態を持ち越さない
  arenaResetState();            // 同じくアリーナの状態も持ち越さない
  game.arena = false;           // このソロ入口はアリーナを扱わない
  // 毎週の挑戦。地形・相手・落とし物が全員同じになる(challenge.js の startChallenge から入る)
  game.challenge = (opts && opts.challenge) || null;
  const chal = game.challenge ? challengeInfo(game.challenge) : null;
  if(chal) game.tutorialMatch = false;
  // はじめての数試合の手加減(data.js の ROOKIE_MATCHES)。何試合目かは始まりに1回だけ数える
  game.rookieNo = ((loadLocalStats() || {}).solo || {}).totalMatches || 0;
  // ロビーの選択から netState を作り直す(この後ソロへ潰す)
  syncNetStateToLobbyMode();
  /* ここは部屋を使わない入口なので、netState は意図的にソロへ潰す(ソロレイド・射撃訓練場と
     同じ扱い)。lobbyMode/lobbySubMode はそのまま残るので、戻ればロビーの選択が復活する。 */
  netState.mode = 'solo';
  document.getElementById('rangeBar').classList.add('hidden');
  document.getElementById('rangeHint').classList.add('hidden');
  document.getElementById('hud').classList.remove('range-mode');
  entities=[]; projectiles=[]; lootItems=[]; particles=[]; areaEffects=[]; pendingAoeCasts=[]; nextId=1;
  resetTrainCards();   // トレーニングカードの表示と待ち行列を必ず空にする(前の試合ぶんを持ち越さない)
  matchTime=0; game.over=false; game.tipTimer=7; lastGutsWarnAt=-Infinity;
  hostSpectating=false; spectateTargetId=null;   // 前の試合の観戦状態を持ち越さない
  camState.yaw = 0; camState.pitch = 0.27;
  camSnap.active = false;
  monsterScreenPos.clear();
  Object.keys(keys).forEach(k=>keys[k]=false);
  fireBtnHeld=false; joystick.active=false; joystick.nx=0; joystick.ny=0;
  if(typeof setAutoRun==='function') setAutoRun(false); // 試合開始時はオートラン解除
  joyKnobEl.style.transform='translate(0,0)';
  game.activeMapKey = chal ? chal.mapKey : resolveMapKey();   // 'ランダム'選択時はここで実マップを確定
  currentMap = MAPS[game.activeMapKey] || MAPS.wild;
  applyStartPitchForMap();   // マップが決まってから視点の初期角度を決める
  applyReal3DLayer(chal ? Date.parse(chal.week)/864e5 : undefined);
  applyFxGlLayer(true);
  // 練習試合は10体しかいないので、全面マップだと出会えない。狭くする(安置の時間短縮も中で効く)
  applyWorldScale(game.tutorialMatch ? TUTORIAL_MATCH.mapScale : chal ? CHALLENGE_RULE.mapScale : 1);
  if(chal) challengeReseed('zone');
  initZone();
  genVolcanoAndLava();
  genWater();
  genOasisZones();
  genRocks();
  genCrystals();
  genTerrain();

  let playerDisplayName = 'プレイヤー';
  if(game.selectedMastermonKey){
    const mmData = loadMastermons()[game.selectedMastermonKey];
    if(mmData) playerDisplayName = mmData.name;
  }
  // 従来どおり個人戦30体(チュートリアルだけ体数が変わる)
  const totalEntityCount = game.tutorialMatch ? (1 + TUTORIAL_MATCH.botCount) : chal ? (1 + chal.foes.length) : 30;
  if(chal) challengeReseed('spawn');
  const spawnPoints = pickSpawnPointsBatch(totalEntityCount, game.tutorialMatch ? 0 : chal ? CHALLENGE_RULE.spawnClear : PLAYER_SPAWN_CLEAR);
  if(chal) playerDisplayName = getDisplayNameFromInput();
  player = createMonster(game.selectedElement, true, playerDisplayName, { spawnPoint: spawnPoints[0] });
  if(chal) applyMastermonStatsToEntity(player, challengeMastermon(chal.element));   // 全員同じ強さ。日替わりの効果とチケットも使わない
  else {
    applyMastermonToPlayer();
    applyMatchStartTierBoost();   // ミューテーター「技強化」と技強化チケット(マルチも同じ関数を通す)
  }
  entities.push(player);
  const names = shuffle(BOT_NAMES);
  const botElements = chal ? chal.foes.map(f=> f.element) : shuffle(Object.keys(ELEMENTS));
  /* 敵botのステータスは、プレイヤーのマスモンレベル±10程度(適正に応じた育ち方)に合わせる。
     **転生していれば、その回数ぶん敵も強くなる**(ステータス上限と基礎値の上昇を敵にも掛ける)。
     転生で自分だけ強くなると手応えが無くなるため。マスモン未選択時はベースのまま。 */
  const playerMm = (game.selectedMastermonKey && loadMastermons()[game.selectedMastermonKey]) || null;
  const playerMmLevel = playerMm ? playerMm.level : null;
  const playerRebirth = mastermonRebirthCount(playerMm);
  // 自分以外は自分のステータス合計を上回らせない(battleStatLimitOf / capMastermonToLimit)
  const statLimit = battleStatLimitOf(playerMm, game.selectedElement);
  // 練習試合は「勝てる手応え」にする。**上限に倍率を掛けるだけ**で新しい経路は作らない
  /* 手加減はチュートリアルの練習試合と難易度をまとめた matchBotPowerMult() 1つが正。
     倍率1(=ふつうの試合)のときは何もしないので、従来と1つも変わらない。 */
  const botPowerMult = (typeof matchBotPowerMult==='function') ? matchBotPowerMult() : 1;
  if(botPowerMult !== 1) statLimit.total = Math.max(1, Math.round(statLimit.total * botPowerMult));
  // 他の人が育てたマスモンの写し(ゴースト)を何体か混ぜる。取れなければ空配列で従来どおり
  const ghosts = chal ? [] : pickGhostsForMatch(playerMmLevel, playerRebirth);
  for(let i=0;i<totalEntityCount-1;i++){
    const g = ghosts[i] || null;
    const elKey = g ? g.element : botElements[i % botElements.length];
    const botName = g ? g.name : (names[i % names.length] + (i>=names.length?'Ⅱ':''));
    const bot = createMonster(elKey, false, botName, { spawnPoint: spawnPoints[i+1] });
    if(g){
      // 差し込み方はマルチのマスモンbot(network.js)と同じ形
      applyMastermonStatsToEntity(bot, capMastermonToLimit(g, statLimit));
      bot.isMastermonBot = true;
      bot.mastermonLevel = g.level || 1;
      if(g.skin) bot.skinId = g.skin;
      bot.ghostOwner = g.owner || null;
      bot.ghostOwnerKey = g.srcKey || null;   // るすばん報告の宛先(試合終了時に reportGhostResults が読む)
    } else if(chal){
      applyMastermonStatsToEntity(bot, challengeBotMastermon(elKey));
    } else if(playerMmLevel){
      const botLevel = clamp(playerMmLevel + randInt(-10, 10), 1, MASTERMON_LEVEL_CAP);
      applyMastermonStatsToEntity(bot, capMastermonToLimit(syntheticMastermonForLevel(elKey, botLevel, playerRebirth), statLimit));
    } else if(game.tutorialMatch){
      /* チュートリアルはマスモン登録より前なので、上の分岐(プレイヤーのマスモン基準)に入らない。
         種族の初期値のマスモンを作って上限で縮め、**素の自分より確実に弱く**する。 */
      applyMastermonStatsToEntity(bot, capMastermonToLimit(syntheticMastermonForLevel(elKey, 1, 0), statLimit));
    }
    entities.push(bot);
  }
  // ミューテーター「スポーンアイテム数1.5倍」(非公開中は常に1)
  const mutSpawnMultSolo = (typeof mutatorSpawnMult==='function') ? mutatorSpawnMult() : 1;
  if(chal) challengeReseed('loot');
  spawnLoot(chal ? CHALLENGE_RULE.loot : Math.round(420 * mutSpawnMultSolo), ZONE_CENTER0, ZONE_PHASES[0].holdRadius*0.95);
  spawnOasisBonusLoot();
  updateCamera();

  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('resultScreen').classList.add('hidden');
  if(typeof applyHudLayout==='function') applyHudLayout(); // カスタマイズしたHUD配置を反映
  game.started=true;
  beginSummonIntro();   // 5秒の召喚演出 → 演出後に本戦開始(バトル開始SE/BGM)
}
/* =====================================================================
   射撃訓練場
   ・狭いリアルマップで、バトルと同じ操作のまま技を撃ち込んで練習する場所。
   ・安置は動かさず(update()がupdateTrainingRangeを呼ぶ)、的は倒しても復活する。
   ・アイテムは一列に並んでいて何度でも拾える(combat.jsのrangeRespawn)。
   ・通常の試合と同じ初期化を通すので、追加の分岐は game.trainingRange 1つだけ。
   ===================================================================== */
const RANGE_WORLD_SCALE  = 0.18;              // 訓練場の広さ(通常マップに対する比)
const RANGE_TARGET_DISTS = [260, 460, 700, 980, 1240]; // 的を置く距離(弾の落ち方を距離ごとに試せる)
const RANGE_TARGET_HP    = 320;               // 的の耐久
const RANGE_TARGET_SPAN  = [140, 200, 260, 320, 380];  // 的が左右に往復する幅(遠いほど大きい)
function rangeSpawnTargets(cx, cy){
  const names = ['的 近','的 中','的 遠','的 超遠','的 最遠'];
  RANGE_TARGET_DISTS.forEach((d, i)=>{
    const hx = clamp(cx + d, 120, WORLD.w-120);
    const hy = clamp(cy, 120, WORLD.h-120);
    const span = RANGE_TARGET_SPAN[i];
    const t = createMonster('rock', false, names[i], { spawnPoint:{ x:hx, y:hy } });
    t.isTargetBot = true;
    t.homeX = hx; t.homeY = hy;
    // 進行方向(+x)に対して左右=y方向へ往復させる
    t.rangePoints = [
      { x:hx, y: clamp(hy-span, 80, WORLD.h-80) },
      { x:hx, y: clamp(hy+span, 80, WORLD.h-80) },
    ];
    t.rangeEndIdx = 0;
    t.maxHp = RANGE_TARGET_HP; t.hp = RANGE_TARGET_HP;
    t.speed = t.speed * (0.6 + i*0.12); // 遠い的ほど速く動く
    entities.push(t);
  });
}
// バトルで出てくるアイテムを1種類ずつ横一列に並べる(拾っても少し待てば同じ場所に出る)
function rangeSpawnLootRow(cx, cy){
  const list = [
    { kind:'heal', type:'oilS' }, { kind:'heal', type:'oilM' }, { kind:'heal', type:'oilL' },
    { kind:'guts', type:'guts' }, { kind:'ticket', type:'ticket' },
    ...TRAINING_TYPES.map(t=>({ kind:'training', type:t })),
  ];
  const gap = 62, x = cx - 120;
  const y0 = cy - ((list.length-1)/2)*gap;
  list.forEach((it, i)=>{
    const y = clamp(y0 + i*gap, 80, WORLD.h-80);
    lootItems.push({ id:nextId++, kind:it.kind, type:it.type, x, y, z: baseTerrainHeightAt(x,y), bob: rand(0,Math.PI*2), rangeRespawn:true, respawnAt:0 });
  });
}
function rangePlayerName(){
  if(game.selectedMastermonKey){
    const mm = loadMastermons()[game.selectedMastermonKey];
    if(mm) return mm.name;
  }
  return 'プレイヤー';
}
function startShootingRange(){
  entities=[]; projectiles=[]; lootItems=[]; particles=[]; areaEffects=[]; pendingAoeCasts=[]; nextId=1;
  resetTrainCards();   // トレーニングカードの表示と待ち行列を必ず空にする(前の試合ぶんを持ち越さない)
  matchTime=0; game.over=false; game.tipTimer=0; lastGutsWarnAt=-Infinity;
  hostSpectating=false; spectateTargetId=null;   // 前の試合の観戦状態を持ち越さない
  netState.mode='solo';           // 訓練場は常にローカル(マルチの後でも確実にソロ扱いにする)
  introState.active=false;        // 召喚演出は挟まない
  camState.yaw = 0;
  camSnap.active = false;
  monsterScreenPos.clear();
  Object.keys(keys).forEach(k=>keys[k]=false);
  fireBtnHeld=false; joystick.active=false; joystick.nx=0; joystick.ny=0;
  if(typeof setAutoRun==='function') setAutoRun(false);
  joyKnobEl.style.transform='translate(0,0)';

  raidResetState();             // レイドの状態を持ち越さない
  exploreResetState();          // 探検モードの状態も持ち越さない
  teamResetState();             // チーム戦の状態も持ち越さない
  arenaResetState();            // アリーナの状態も持ち越さない
  game.trainingRange = true;
  game.activeMapKey = 'wild'+REAL_MAP_SUFFIX;      // 訓練場は荒野のリアル版で固定
  currentMap = MAPS[game.activeMapKey] || MAPS.wild;
  applyStartPitchForMap();
  applyReal3DLayer();
  applyFxGlLayer(true);
  applyWorldScale(RANGE_WORLD_SCALE);
  initZone();
  // 安置は縮小させないうえ、ワールド全体を圏内にする(圏外のアイテムは消えてしまうため)
  zoneState.radius = WORLD.w*2;
  zoneState.fromRadius = zoneState.toRadius = zoneState.radius;
  zoneState.shrinking = false; zoneState.hasNext = false;
  genVolcanoAndLava(); genWater(); genOasisZones(); genRocks(); genCrystals(); genTerrain();

  const cx = WORLD.w/2, cy = WORLD.h/2;
  // 的を並べる射線上の岩は取り除く(弾が岩に吸われて練習にならないため)
  rocks = rocks.filter(r=> !(r.x > cx-260 && r.x < cx+RANGE_TARGET_DISTS[RANGE_TARGET_DISTS.length-1]+220 && Math.abs(r.y-cy) < 480));
  player = createMonster(game.selectedElement, true, rangePlayerName(), { spawnPoint:{x:cx, y:cy} });
  applyMastermonToPlayer();
  player.moveTierUnlocked = 3;    // 訓練場では技をすべて解放しておく
  player.moveTierSelected = 1;
  entities.push(player);
  rangeSpawnTargets(cx, cy);
  rangeSpawnLootRow(cx, cy);
  updateCamera();

  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('resultScreen').classList.add('hidden');
  document.getElementById('hud').classList.add('range-mode');
  document.getElementById('rangeBar').classList.remove('hidden');
  document.getElementById('rangeHint').classList.remove('hidden');
  if(typeof applyHudLayout==='function') applyHudLayout();
  game.started = true;
  if(typeof ensureBgmTrainingBuffer==='function') ensureBgmTrainingBuffer();
  bgmSetTrack('training');
  pushToast('🎯 射撃訓練場：技は全解放・的は復活します');
}
/* =====================================================================
   週替わりレイドバトル(ソロ / 3人チーム)

   ・試合の初期化は射撃訓練場と同じ骨組みを流用し、分岐は game.raid の1つに寄せてある
   ・与えたダメージは端末に貯め、Firebase の raids/{weekId} へ全プレイヤーぶんを累計する
   ・累計の到達で全員報酬、自分の累計で個人報酬
   ===================================================================== */
let raidRunDemo = false;      // 管理者画面からのデモプレイ(記録・報酬を残さない)
let raidTotalCache = { total:0, at:0 };

// 参戦するモンスター(選択中のマスモンがあればそれ)。ロビーと同じ判定を使う
function raidStart(multi, demo){
  raidRunDemo = !!demo;
  entities=[]; projectiles=[]; lootItems=[]; particles=[]; areaEffects=[]; pendingAoeCasts=[]; nextId=1;
  resetTrainCards();   // トレーニングカードの表示と待ち行列を必ず空にする(前の試合ぶんを持ち越さない)
  matchTime=0; game.over=false; game.tipTimer=0; lastGutsWarnAt=-Infinity;
  hostSpectating=false; spectateTargetId=null;   // 前の試合の観戦状態を持ち越さない
  /* 1人で挑むレイドは部屋を使わないので netState はソロ扱いにする。
     **レイドかどうかは game.raid が正**(この関数の下で true にする)。
     lobbyMode は 'raid' のままなので、終わってロビーへ戻れば選択はレイドに残る。 */
  netState.mode='solo';
  netState.raid = false;
  introState.active=false;
  camState.yaw = 0; camSnap.active = false;
  monsterScreenPos.clear();
  Object.keys(keys).forEach(k=>keys[k]=false);
  fireBtnHeld=false; joystick.active=false; joystick.nx=0; joystick.ny=0;
  if(typeof setAutoRun==='function') setAutoRun(false);
  joyKnobEl.style.transform='translate(0,0)';

  raidResetState();          // いったん初期化してから立て直す
  exploreResetState();       // 探検モードの状態も持ち越さない(レイドと探検は排他)
  teamResetState();          // 一旦個人戦に戻し、entities が揃ってから下の assignTeams(RAID_CAPACITY) で立て直す
  arenaResetState();         // アリーナの状態も持ち越さない(レイドとアリーナも排他)
  game.trainingRange = false;
  game.raid = true;
  game.activeMapKey = 'raid';
  currentMap = MAPS.raid;
  applyStartPitchForMap();
  applyReal3DLayer();
  applyFxGlLayer(true);
  applyWorldScale(RAID_WORLD_SCALE);
  initRaidZone();
  genVolcanoAndLava(); genWater(); genOasisZones(); genRocks(); genCrystals(); genTerrain();

  const cx = WORLD.w/2, cy = WORLD.h/2;
  // ボスは火口の手前、挑戦者はさらに手前に並ぶ
  const bossY = Math.max(WORLD.h*RAID_BOSS_YR, raidBossMinY());
  // ボスが動き回る範囲の岩は取り除く。巨体なので岩に引っかかると身動きが取れなくなり、
  // 弾も岩に吸われて当たらなくなる
  const bossClear = RAID_BOSS.radius + RAID_BOSS.repositionDist + 160;
  rocks = rocks.filter(r=> Math.hypot(r.x-cx, r.y-bossY) > bossClear);
  // 従来のマップと同じアイテムを、火山と反対側(手前)の安置内に撒く。
  // ボスから離れた場所にあるので、拾いに行くか殴り続けるかの駆け引きになる。
  spawnLoot(RAID_LOOT_COUNT, { x:cx, y:WORLD.h*RAID_LOOT_YR }, Math.min(WORLD.w, WORLD.h)*RAID_LOOT_SPREAD);

  player = createMonster(game.selectedElement, true, getDisplayNameFromInput()||'あなた', { spawnPoint:{x:cx, y:cy+WORLD.h*0.18} });
  applyMastermonToPlayer();
  player.moveTierUnlocked = 3;      // レイドは最初から全技を使える(ボスに火力を出すため)
  player.moveTierSelected = 3;      // 解放済みなので最初から大技を選んだ状態で始める
  player.raidDamage = 0;
  entities.push(player);

  // 残りの枠はマスモン・botで埋める(ソロでもにぎやかに、みんなでボスを削る絵にする)
  const allies = Math.max(0, RAID_CAPACITY - 1);
  const mmData = loadMastermons();
  const mmKeysAll = Object.keys(mmData).filter(k=>k!==game.selectedMastermonKey);
  const elems = shuffle(Object.keys(ELEMENTS));
  // 味方も「自分以外のモンスター」なので同じ上限を掛ける(自分のマスモンより強くならない)
  const raidStatLimit = battleStatLimitOf(mmData[game.selectedMastermonKey] || null, game.selectedElement);
  for(let i=0;i<allies;i++){
    const a = (i/allies)*Math.PI*2;
    const sp = { x: cx+Math.cos(a)*WORLD.w*0.12, y: cy+WORLD.h*0.16+Math.sin(a)*WORLD.h*0.06 };
    const mmKey = mmKeysAll[i];
    const el = mmKey || elems[i % elems.length];
    const ally = createMonster(el, false, mmKey ? mmData[mmKey].name : BOT_NAMES[i % BOT_NAMES.length], { spawnPoint: sp });
    if(mmKey){ applyMastermonStatsToEntity(ally, capMastermonToLimit(mmData[mmKey], raidStatLimit)); ally.isMastermonBot = true; ally.mastermonLevel = mmData[mmKey].level||1; }
    ally.moveTierUnlocked = 3;
    entities.push(ally);
  }

  // ボス本体。素体はドラゴンで、見た目(スキン)・半径・HP・速さだけレイド用に差し替える
  const boss = createMonster(RAID_BOSS.element, false, RAID_BOSS.name, { spawnPoint:{x:cx, y:bossY} });
  boss.isRaidBoss = true;
  boss.skinId = RAID_BOSS.skinId;   // 版ごとのボス(RAID_BOSS_DEF)。歩行コマもこのスキンのものが使われる
  boss.radius = RAID_BOSS.radius;
  boss.speed = RAID_BOSS.speed;
  boss.maxHp = raidBossMaxHp(RAID_CAPACITY);
  boss.hp = boss.maxHp;
  boss.guts = 0; boss.maxGuts = 0;
  boss.raidHomeX = cx; boss.raidHomeY = bossY;
  boss.facingAngle = Math.PI/2;
  entities.push(boss);
  raidFaceBoss(boss);        // 始まったときに必ずボスが正面に見えるようにする

  /* 【2026-09-03】挑戦者(自分・味方bot・マスモン)を1チームにして、チーム戦の
     味方HP表示・ダウン・蘇生をそのまま使う(combat.jsのassignTeams。ボスはisRaidBossなので
     teamIdは付かない=teamResetStateの直後にここで立て直す)。 */
  assignTeams(RAID_CAPACITY);

  raidCineReset();
  raidState = { bossId: boss.id, nextAttackAt: 3.0, pending:null, marks:[],
                repositionAt: RAID_BOSS.repositionEvery, endsAt: RAID_TIME_LIMIT,
                nextLootAt: RAID_LOOT_REFILL_EVERY };
  updateCamera();

  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('resultScreen').classList.add('hidden');
  document.getElementById('raidOverlay').classList.add('hidden');
  document.getElementById('raidHud').classList.remove('hidden');
  // レイドでは順位・安全圏の案内など、バトルロイヤル専用のHUDを隠す(重なって読めなくなる)
  document.getElementById('hud').classList.add('raid-mode');
  if(typeof applyHudLayout==='function') applyHudLayout();
  game.started = true;
  // ボスの出現を見せてから戦いを始める(raid_cine.js)。BGMと開始の知らせは endSummonIntro が出す
  beginSummonIntro();
  bgmUpdateBattleIntensity(2);   // 盛り上がりは常に「残り2人」相当(bgmUpdateBattleIntensityがレイドを固定する)
}

// レイドHUDの更新(毎フレーム。render側のHUD更新から呼ぶ)
function updateRaidHud(){
  const hud = document.getElementById('raidHud');
  if(!hud) return;
  // 隠れたままなら書かない(毎フレーム同じ class を書き直すとDOMの変更として扱われる)
  if(!game.raid){ if(!hud.classList.contains('hidden')) hud.classList.add('hidden'); return; }
  hud.classList.remove('hidden');
  const b = (typeof raidBossEntity==='function') ? raidBossEntity() : null;
  const pct = b ? Math.max(0, b.hp/b.maxHp) : 0;
  document.getElementById('raidBossName').textContent = RAID_BOSS.name;
  document.getElementById('raidBossFill').style.width = (pct*100).toFixed(1)+'%';
  document.getElementById('raidBossLag').style.width = (pct*100).toFixed(1)+'%';
  document.getElementById('raidBossHpText').textContent = b ? `${Math.max(0,Math.round(b.hp)).toLocaleString()} / ${b.maxHp.toLocaleString()}` : '討伐！';
  document.getElementById('raidTimeLeft').textContent = fmtTime(Math.max(0, RAID_TIME_LIMIT - matchTime));
  document.getElementById('raidMyDmg').textContent = '与ダメ '+Math.round(player&&player.raidDamage||0).toLocaleString();
  const rage = Math.round(raidEscalation(matchTime)*100);
  const rageEl = document.getElementById('raidRage');
  document.getElementById('raidRageFill').style.width = rage+'%';
  rageEl.classList.toggle('is-hot', rage >= RAID_RAGE_AT[0]*100);
  rageEl.classList.toggle('is-max', rage>=100);
}

// 決着。与ダメを記録して結果画面へ
function finishRaid(defeated){
  if(game.over || raidFinaleOn()) return;
  const dmg = Math.round((player && player.raidDamage) || 0);
  // 自己ベストの判定に使うので、記録を更新する前の値を控えておく
  const prevBest = Math.round(loadRaidProgress().best || 0);
  // デモプレイ中と準備中は、記録も報酬も一切残さない(公開時に全員が同じ位置から始められるように)
  if(!raidRunDemo && !raidRecordsDisabled()) raidRecordRun(dmg);
  raidFinaleStart(defeated, ()=> raidShowResult(defeated, dmg, prevBest));   // 倒れる(吠える)姿を見せてから結果へ(raid_cine.js)
}
// 与ダメを端末とサーバーの累計へ反映する
function raidRecordRun(dmg){
  const r = loadRaidProgress();
  r.dmg += dmg; r.runs += 1; r.best = Math.max(r.best||0, dmg);
  saveRaidProgress(r);
  // サーバー側の全体累計と個人ランキングへ(失敗しても端末側の記録は残る)
  if(window.__aramonAddRaidDamage){
    window.__aramonAddRaidDamage(raidWeekId(), dmg, (typeof accountState!=='undefined' && accountState.name) || getDisplayNameFromInput() || 'ゲスト')
      .catch(()=>{});
  }
}
async function raidExit(){
  rsClearSequence();   // 【必須】演出のタイマーを断つ(後始末の5か所のうち1つ)
  game.started = false; game.over = false;
  raidResetState();
  raidRunDemo = false;
  joinInProgress = false;
  // みんなで挑んだ場合は部屋から抜けて、次に普通のマルチへ行っても混ざらないようにする
  if(netState.mode==='multi' && netState.roomId){
    try{ await window.__aramonLeaveRoom(netState.roomId); }catch(err){}
    netState.roomId=null; netState.isHost=false; netState.humanPlayers={}; netState.hostId=null;
    netState.matchStarting=false; matchBeginning=false;
  }
  /* ロビーへ戻るときは、ロビーの選択から netState を作り直す。
     以前はここで solo に固定していたが、タブの表示は「レイド」のままだったので
     戻ったあとの表示と実際のモードが食い違っていた。 */
  syncNetStateToLobbyMode();
  if(typeof setAutoRun==='function') setAutoRun(false);
  if(window.__aramonReal3D) window.__aramonReal3D.setActive(false);
  if(window.__aramonFxGl) window.__aramonFxGl.setActive(false);
  document.getElementById('raidHud').classList.add('hidden');
  document.getElementById('resultScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
  bgmSetTrack('title');
  if(typeof renderSelectorCards==='function') renderSelectorCards();
  if(typeof updateRaidEntryButton==='function') updateRaidEntryButton();
}

/* --- レイド入口画面 --- */
// ロビーの入口ボタンは開催中だけ出す
function raidMyAccountName(){
  return (typeof accountState!=='undefined' && accountState.loggedIn) ? accountState.name : null;
}
// レイドが今どういう状態かを1か所で判定する(文言をここから作る)
function raidPhase(){
  if(!RAID_ACTIVE) return 'off';
  if(raidRecordsDisabled()) return 'preview';       // 準備中(RAID_PREVIEW)
  if(Date.now() < raidStartAt().getTime()) return 'before';
  return raidOpenNow() ? 'open' : 'ended';
}
// 終了後の案内。次の版が登録済みなら開幕日とボス名まで出す
function raidEndedNote(){
  const next = nextEditionOf(RAID_EDITIONS);
  if(!next) return '今回の開催は終了しました。次回をお待ちください。';
  const [, m, d] = next.startDate.split('-').map(Number);
  return `次回は${m}/${d}開幕。${next.boss ? next.boss.name : '新たなボス'}に挑みます。`;
}
function raidStartDateLabel(){
  const d = raidStartAt();
  return `${d.getMonth()+1}/${d.getDate()}`;
}
function updateRaidEntryButton(){
  const btn = document.getElementById('openRaidBtn');
  if(!btn) return;
  // 開催中だけ出す(準備中は開発アカウントだけ)
  btn.classList.toggle('hidden', !raidPlayable(raidMyAccountName()));
  updateForgeTile();
  // 未受け取りの報酬があるときだけ通知の点を出す(準備中は記録が残らないので出さない)
  const dot = document.getElementById('raidDot');
  if(dot) dot.classList.toggle('hidden', raidRecordsDisabled() || !raidHasClaimable());
  // ガチャボタンの「レイドガチャ開催中」ポップは開催期間中だけ出す
  const gachaPop = document.getElementById('raidGachaPop');
  if(gachaPop) gachaPop.classList.toggle('hidden', !raidOpenNow());
  // プレイモード側の案内も合わせて更新する
  if(typeof updateRaidModePanel==='function') updateRaidModePanel();
}
// プレイモードのレイド欄。今の状態に応じた案内と、入れるかどうかをここで出し分ける
function updateRaidModePanel(){
  const note = document.getElementById('raidModeNote');
  const btn = document.getElementById('raidModeOpenBtn');
  const pop = document.getElementById('raidModePop');
  if(!note || !btn) return;
  const ok = raidPlayable(raidMyAccountName());
  const phase = raidPhase();
  // タブ右上の小さな札。準備中=琥珀色「準備中」、開催中=緑色「開催中」、それ以外は出さない
  if(pop){
    pop.classList.toggle('hidden', phase!=='preview' && phase!=='open');
    pop.classList.toggle('raid-pop-open', phase==='open');
    if(phase==='preview') pop.textContent = '準備中';
    else if(phase==='open') pop.textContent = '開催中';
  }
  note.textContent =
    phase==='preview' ? (ok ? '準備中のため、バトルが終わっても記録・報酬は残りません。'
                            : '準備中です。もうしばらくお待ちください。') :
    phase==='open'    ? '開催中です。挑んだぶんだけ全プレイヤーの累計に加算されます。' :
    // ボス名は版ごと(RAID_BOSS.name)に変わる。「巨竜」を決め打ちしない
    phase==='before'  ? `${raidStartDateLabel()}開幕。全プレイヤーで累計ダメージを稼いで${RAID_BOSS.name}を討伐しよう。` :
                        raidEndedNote();
  btn.disabled = !ok;
  btn.textContent =
    ok                ? '🐉 レイドバトルへ' :
    phase==='preview' ? '🐉 準備中' :
    phase==='before'  ? `🐉 ${raidStartDateLabel()}開幕` :
                        '🐉 開催前';
}
document.getElementById('raidModeOpenBtn').addEventListener('click', ()=>{
  if(!raidGuardReady()) return;
  document.getElementById('modePickOverlay').classList.add('hidden');
  openRaidOverlay();
});
/* レイドへ進む前の共通チェック。モンスター未選択・開催期間外はここで止めて、
   必ずメッセージを出してロビーへ戻す(押しても何も起きない状態を作らない)。 */
function raidGuardReady(){
  // 版(SEASON_EDITION/RAID_EDITION)は読み込み時の日付で凍結される。開きっぱなしの端末が
  // 日付を跨いだままレイドへ入ると古い版のまま遊べてしまうので、入る直前にここで弾いて読み込み直す
  if(typeof editionsChangedSinceLoad==='function' && editionsChangedSinceLoad()){
    pushToast('シーズンが切り替わりました。読み込み直します');
    location.reload();
    return false;
  }
  if(!raidPlayable(raidMyAccountName())){
    const phase = raidPhase();
    raidBackToLobby(
      phase==='preview' ? 'レイドバトルは準備中です' :
      phase==='before'  ? `レイドバトルは${raidStartDateLabel()}開幕です` :
                          'レイドバトルは現在開催していません');
    return false;
  }
  if(!game.selectedElement){ raidBackToLobby('先にモンスターを選んでください'); return false; }
  return true;
}
function raidBackToLobby(msg){
  document.getElementById('raidOverlay').classList.add('hidden');
  document.getElementById('modePickOverlay').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
  pushToast(msg);
}
function raidHasClaimable(){
  if(!raidOpenNow()) return false;
  const r = loadRaidProgress();
  const total = raidTotalCache.total;
  for(let i=0;i<RAID_TOTAL_TIERS.length;i++) if(total>=RAID_TOTAL_TIERS[i].at && !r.claimedTotal[i]) return true;
  for(let i=0;i<RAID_PERSONAL_TIERS.length;i++) if(r.dmg>=RAID_PERSONAL_TIERS[i].at && !r.claimedPersonal[i]) return true;
  return false;
}
// 入口画面に出すボスの姿。版ごとのボス(RAID_BOSS)のスキン画像を使う
function raidBossImgTag(){
  const url = (typeof skinnedIconDataUrl==='function') ? skinnedIconDataUrl(RAID_BOSS.skinId) : null;
  if(url) return `<img src="${url}" alt="${RAID_BOSS.name}">`;
  return defaultMonsterImgTag(RAID_BOSS.element, RAID_BOSS.name);
}
/* 報酬の並び。html=true は報酬行(innerHTML)用でSVGアイコンをそのまま出す。
   html=false はトースト(textContent)用で、SVGアイコンは名前だけにする。 */
function raidRewardLabel(t, html){
  const parts = [];
  if(t.gold) parts.push(`🪙${t.gold.toLocaleString()}`);
  if(t.dia) parts.push(`💎${t.dia}`);
  for(const x of rewardItemList(t)){
    const it = PLAYER_ITEMS[x.key];
    const icon = (html || !playerItemIconIsSvg(x.key)) ? it.icon : '';
    parts.push(`${icon}${it.name}×${x.n}`);
  }
  if(t.skin) parts.push(`✨${skinMeta(t.skin).name}`);
  return parts.join(' / ');
}
function raidTierRowsHtml(tiers, reached, claimed, kind){
  return tiers.map((t,i)=>{
    const ok = reached >= t.at;
    const got = !!claimed[i];
    const btn = ok && !got
      ? `<button class="raid-claim-btn" data-kind="${kind}" data-idx="${i}">受け取る</button>`
      : `<span class="raid-claim-state">${got?'受取済':'未達成'}</span>`;
    return `<div class="raid-tier-row${ok?' is-reached':''}${got?' is-got':''}">
      <span class="raid-tier-at">${t.at.toLocaleString()}</span>
      <span class="raid-tier-reward">${raidRewardLabel(t, true)}</span>
      ${btn}
    </div>`;
  }).join('');
}
/* 最終段のあとも走り続けられることの説明。しきい値と報酬は RAID_REPEAT_* から作るので、
   数字を変えてもここは直さなくてよい(文言とデータを二重に持たない)。 */
function raidRepeatHtml(label, rep, tiers, got){
  return `<div class="raid-repeat">
    <div class="raid-repeat-head"><b>倒してもレイドは続く</b><span>${label} ${rep.step.toLocaleString()} ごと</span></div>
    <div class="raid-tier-reward">${raidRewardLabel(rep, true)}</div>
    <div class="raid-bonus-note">受取${got}回 / 次は ${raidRepeatNextAt(tiers, rep, got).toLocaleString()}。この画面を開いたときに自動で受け取ります。</div>
  </div>`;
}
// レイド限定の基礎値アイテムの説明。効果の文言は playerItemDesc に寄せて二重管理を避ける
const RAID_BASE_ITEM_KEYS = ['fruit_life', 'accel_elixir'];
function raidBaseItemLinesHtml(){
  return RAID_BASE_ITEM_KEYS.filter(k=>PLAYER_ITEMS[k]).map(k=>{
    const it = PLAYER_ITEMS[k];
    return `<div class="raid-item-line">
      <span class="raid-item-icon">${it.icon}</span>
      <span class="raid-item-body"><b>${it.name}</b><span>${playerItemDesc(k)}</span></span>
    </div>`;
  }).join('');
}
let raidTab = 'total';
function renderRaidOverlay(){
  const box = document.getElementById('raidScroll');
  if(!box) return;
  const r = loadRaidProgress();
  const total = raidTotalCache.total;
  const last = RAID_TOTAL_TIERS[RAID_TOTAL_TIERS.length-1].at;
  /* 討伐しきい値(last)に届いたあとも「倒してもレイドバトルは続く」ので、
     ゲージは次にみんなの繰り返し報酬がもらえる値(RAID_REPEAT_TOTAL.step ごと)へ伸びていく。
     gotTimes は下の「倒してもレイドバトルは続く！」欄(raidRepeatSectionHtml)と同じ r.repeatTotal を使う(二重に数え直さない)。 */
  const reachedLast = total >= last;
  const gotTimes = r.repeatTotal||0;
  const rightEnd = reachedLast ? raidRepeatNextAt(RAID_TOTAL_TIERS, RAID_REPEAT_TOTAL, gotTimes) : last;
  const rangeStart = reachedLast ? last + gotTimes*RAID_REPEAT_TOTAL.step : 0;
  const pct = Math.max(0, 100 - Math.min(100, (total-rangeStart)/(rightEnd-rangeStart)*100));
  const left = raidSecondsLeft();
  const days = Math.floor(left/86400), hours = Math.floor((left%86400)/3600);
  document.getElementById('raidTitleEd').textContent = `レイドバトル ${RAID_ED.label||''}`.trim();
  document.getElementById('raidTitleSub').textContent = raidOpenNow() ? `残り ${days}日${hours}時間` : '開催前';
  document.getElementById('raidTitleDash').textContent = RAID_BOSS.name;
  const preview = raidRecordsDisabled();
  // 左下: 全員で削っている体力と、自分の成績
  document.getElementById('raidBossHp').innerHTML = `
    <div class="raid-hp-head"><span>${reachedLast ? '討伐済み　次の報酬まで' : 'ボスの残り体力'}</span><b>${Math.max(0, rightEnd-Math.round(total)).toLocaleString()}</b></div>
    <div class="raid-gauge raid-gauge-boss"><div class="raid-gauge-fill" style="width:${pct.toFixed(1)}%"></div>${reachedLast ? '' : RAID_TOTAL_TIERS.slice(0,-1).map(t=>`<i style="left:${(100-t.at/last*100).toFixed(1)}%"></i>`).join('')}</div>
    <div class="raid-my-dmg"><span>自分の累計 <b>${Math.round(r.dmg).toLocaleString()}</b></span><span>最高 <b>${Math.round(r.best).toLocaleString()}</b></span><span>挑戦 <b>${r.runs}</b>回</span></div>`;
  // 右: タブ。受け取れる報酬が残っている側に印を付ける
  const canClaim = (tiers, reached, got)=> tiers.some((t,i)=> reached >= t.at && !got[i]);
  const dots = { total: canClaim(RAID_TOTAL_TIERS, total, r.claimedTotal), mine: canClaim(RAID_PERSONAL_TIERS, r.dmg, r.claimedPersonal) };
  document.querySelectorAll('#raidTabs .raid-tab').forEach(t=>{
    t.classList.toggle('active', t.dataset.rt===raidTab); t.classList.toggle('has-claim', !!dots[t.dataset.rt]);
  });
  box.innerHTML = (preview ? '<div class="raid-preview-note">🚧 準備中: バトルが終わっても記録・報酬は残りません</div>' : '') + raidTabHtml(raidTab, r, total, preview);
  box.querySelectorAll('.raid-claim-btn').forEach(b=>{
    b.addEventListener('click', ()=> raidClaim(b.dataset.kind, Number(b.dataset.idx)));
  });
  attachVisibleScrollbar(box, document.getElementById('raidScrollbar'));
}
function raidTabHtml(tab, r, total, preview){
  if(tab==='total') return `<div class="raid-sec-title">みんなの累計ダメージで、全員がもらえる<b>${Math.round(total).toLocaleString()}</b></div>
    <div class="raid-tier-list">${raidTierRowsHtml(RAID_TOTAL_TIERS, total, r.claimedTotal, 'total')}</div>${preview ? '' : raidRepeatHtml('みんなの累計', RAID_REPEAT_TOTAL, RAID_TOTAL_TIERS, r.repeatTotal||0)}`;
  if(tab==='mine') return `<div class="raid-sec-title">自分の累計ダメージでもらえる<b>${Math.round(r.dmg).toLocaleString()}</b></div>
    <div class="raid-tier-list">${raidTierRowsHtml(RAID_PERSONAL_TIERS, r.dmg, r.claimedPersonal, 'personal')}</div>${preview ? '' : raidRepeatHtml('自分の累計', RAID_REPEAT_PERSONAL, RAID_PERSONAL_TIERS, r.repeatPersonal||0)}`;
  if(tab==='plan') return `
    <div class="raid-key"><img src="${raidKeyImg()}" alt="${RAID_BOSS.name}"></div>
    <div class="raid-lead">${(RAID_ED.boss || RAID_EDITIONS.r1.boss).lead}ひとりでは到底届かない相手だ。<b>与えたダメージは全プレイヤーぶんが累計</b>される。倒しきれなくても、刻んだダメージはすべて残る。</div>
    <div class="raid-rules">
      <span><b>${RAID_TIME_LIMIT}秒</b>制限時間</span><span><b>${RAID_CAPACITY}人</b>チーム</span><span><b>全解放</b>技は最初から</span><span><b>なし</b>味方への当たり</span>
    </div>
    <div class="raid-sec-title">ボスの技　光る範囲から逃げる</div>
    <div class="raid-moves">${RAID_BOSS_MOVES.map(m=>`<div class="raid-move" style="--mv:${m.color}"><b>${m.name}</b><span>${RAID_MOVE_SHAPE[m.selfCentered ? 'self' : m.shape] || ''}</span><em>${['','','強','大技'][m.tier]||''}</em></div>`).join('')}</div>
    <div class="raid-bonus-note">時間が経つほど怒り、技の間隔が短くなって大技が増えます。</div>`;
  // ピックアップ全体ぶんの特効を並べる(2026-09-04以降は複数体になっている)
  const skins = (typeof RAID_GACHA_PICKUP_IDS!=='undefined' ? RAID_GACHA_PICKUP_IDS : []).filter(id=> RAID_EFFECT_SKINS[id]);
  return `${skins.length ? `<div class="raid-sec-title">レイド特効スキン　レイドガチャで手に入る</div>
    <div class="raid-fxskins">${skins.map(id=>{ const b = RAID_EFFECT_SKINS[id], url = skinnedIconDataUrl(id);
      return `<div class="raid-fxskin">${url ? `<img src="${url}" alt="">` : ''}<b>${b.name}</b><span>与ダメージ <em>×${b.dmgDealt}</em></span><span>被ダメージ <em>×${b.dmgTaken}</em></span></div>`; }).join('')}</div>` : ''}
    <div class="raid-sec-title">レイドでしか手に入らないアイテム</div>
    ${raidBaseItemLinesHtml()}
    <div class="raid-bonus-note">基礎値は上限が無く、育成の倍率が乗る前に足されます。育てたマスモンほど1個の効きが大きくなります。</div>`;
}
const RAID_MOVE_SHAPE = { fan:'前方の扇', circle:'まわりの円', self:'ボスのまわり', meteor:'足元に落ちる' };
// レイドの絵は版ごとに持てる(RAID_EDITIONS[].keyImg)。無ければ既定の不死の黒角獣の絵
const raidKeyImg = ()=> RAID_ED.keyImg || 'images/raid_key.jpg';
document.querySelectorAll('#raidTabs .raid-tab').forEach(t=> t.addEventListener('click', ()=>{ raidTab = t.dataset.rt; renderRaidOverlay(); document.getElementById('raidScroll').scrollTop = 0; }));
document.getElementById('raidRankOpenBtn').addEventListener('click', ()=> openRaidRanking());
/* 左に立つボス。モンスターは共用の3Dの舞台、足元の台と光は cine3d.js の stand()。
   出ている間だけ回す。3Dが出せないときは絵のまま */
let raidStageRaf = 0;
function raidStageOpen(){
  const host = document.getElementById('raidStage'), cv = document.getElementById('raidFx');
  if(!host.querySelector('img')) host.insertAdjacentHTML('afterbegin', raidBossImgTag());
  stageLend(host, RAID_BOSS.element, RAID_BOSS.skinId, { act:'roar', spin:true, turn:0.12, yaw:-0.45, tall:true });
  cancelAnimationFrame(raidStageRaf);
  let t0 = 0;
  const step = ()=>{
    if(!stageHostVisible(host)){ stageReturn(host); return; }
    raidStageRaf = requestAnimationFrame(step);
    const page = cv.parentNode, w = page.clientWidth, h = page.clientHeight, C = window.__aramonCine, q = Math.min(window.devicePixelRatio||1, 1.5);
    if(!w || !stageShowing(host) || !C || document.getElementById('raidRankOverlay').classList.contains('hidden') === false) return;
    if(!t0) t0 = performance.now();
    if(cv.width !== Math.round(w*q) || cv.height !== Math.round(h*q)){ cv.width = Math.round(w*q); cv.height = Math.round(h*q); }
    const g = cv.getContext('2d'), m = stageCanvas(); g.setTransform(q,0,0,q,0,0); g.clearRect(0,0,w,h);
    let x = m.offsetLeft, y = m.offsetTop; for(let e = m.offsetParent; e && e !== page; e = e.offsetParent){ x += e.offsetLeft; y += e.offsetTop; }
    C.stand(g, { x, y, w:m.clientWidth, h:m.clientHeight, full:{ w, h } }, q, lobbyStage3D.cam, (performance.now()-t0)/1000 + 0.2, { color:raidGlowColor(), power:0.8 });
  };
  step();
}
/* 繰り返し報酬の未付与ぶんをまとめて渡す。**レイド画面を開くたびに呼ぶ。**
   受け取りボタンを出さない自動付与にしてあるので、実装前に既に走り込んでいた人にも
   開いた時点で差分が必ず届く。付与済み回数を保存しているので何度呼んでも二重に渡らない。 */
function raidGrantRepeatRewards(){
  if(raidRecordsDisabled()) return;   // 準備中は記録も報酬も残さない
  const r = loadRaidProgress();
  const granted = [];
  const run = (key, reached, tiers, rep, label)=>{
    const earned = raidRepeatCount(reached, tiers, rep);
    const got = r[key] || 0;
    if(earned <= got) return;
    const times = earned - got;
    r[key] = earned;
    // まとめて渡すので、回数ぶん掛けた1件の報酬にする(付与処理はシーズンパスと同じ)
    const reward = { gold:rep.gold*times, dia:rep.dia*times, item:rep.item, n:rep.n*times };
    grantReward(reward);
    granted.push(`${label}${times>1?`×${times}`:''} ${raidRewardLabel(reward)}`);
  };
  run('repeatPersonal', r.dmg, RAID_PERSONAL_TIERS, RAID_REPEAT_PERSONAL, '個人の繰り返し報酬');
  run('repeatTotal', raidTotalCache.total, RAID_TOTAL_TIERS, RAID_REPEAT_TOTAL, '全体の繰り返し報酬');
  if(!granted.length) return;
  saveRaidProgress(r);
  playSe('buy');
  pushToast('🐉 ' + granted.join(' ／ '));
  updateAccountBar();
}
function raidClaim(kind, idx){
  const r = loadRaidProgress();
  const tiers = kind==='total' ? RAID_TOTAL_TIERS : RAID_PERSONAL_TIERS;
  const claimed = kind==='total' ? r.claimedTotal : r.claimedPersonal;
  const reached = kind==='total' ? raidTotalCache.total : r.dmg;
  const t = tiers[idx];
  if(!t || claimed[idx] || reached < t.at) return;
  claimed[idx] = true;
  saveRaidProgress(r);
  grantReward(t);                  // ゴールド/ダイヤ/アイテム/スキンの付与はシーズンパスと同じ処理を使う
  playSe('buy');
  pushToast('報酬を受け取りました: '+raidRewardLabel(t));
  renderRaidOverlay();
  updateRaidEntryButton();
}
/* --- レイドランキング(総ダメージ / 1回の最大ダメージ / 参加回数) ---
   並べ替えの基準と値の出し方はこの表1か所で決める(タブを足すならここへ1行)。 */
const RAID_RANK_KINDS = {
  dmg:  { field:'dmg',  label:'総ダメージ',  format: v=>Math.round(v).toLocaleString() },
  best: { field:'best', label:'最大ダメージ', format: v=>Math.round(v).toLocaleString() },
  runs: { field:'runs', label:'参加回数',    format: v=>`${v} 回` },
};
let raidRankTab = 'dmg';
let raidRankRows = null;   // 取得した生の行(表示のたびにタブの基準で並べ替える)
let raidRankError = null;
async function openRaidRanking(){
  document.getElementById('raidRankOverlay').classList.remove('hidden');
  // 開くたびに取り直す(前回の結果を出したままにしない)
  raidRankRows = null;
  raidRankError = null;
  renderRaidRanking();
  if(!window.__aramonFetchRaidRanking){
    raidRankError = '通信機能が利用できません';
    renderRaidRanking();
    return;
  }
  try{
    raidRankRows = await window.__aramonFetchRaidRanking(raidWeekId(), 50);
  }catch(err){
    // 握りつぶすと「読み込み中…」のまま止まって原因が分からなくなる
    console.warn('[aramon] raid ranking fetch failed', err);
    raidRankError = (err && err.message) ? String(err.message).slice(0,80) : '読み込みに失敗しました';
    raidRankRows = [];
  }
  renderRaidRanking();
}
function renderRaidRanking(){
  const box = document.getElementById('raidRankScroll');
  if(!box) return;
  const left = raidSecondsLeft();
  document.getElementById('raidRankSub').textContent =
    raidOpenNow() ? `今回の開催 残り ${Math.floor(left/86400)}日${Math.floor((left%86400)/3600)}時間` : '開催前';
  document.querySelectorAll('.raid-rank-tab').forEach(t=>t.classList.toggle('active', t.dataset.rk===raidRankTab));
  const kind = RAID_RANK_KINDS[raidRankTab] || RAID_RANK_KINDS.dmg;
  setRankShareTarget(true, null);   // 自分の行が見つかるまではシェアできない
  const podium = document.getElementById('raidPodium'), mineEl = document.getElementById('raidRankMine');
  podium.innerHTML = ''; mineEl.classList.add('hidden');
  if(raidRankRows===null){ box.innerHTML = '<div class="rank-empty">読み込み中…</div>'; return; }
  // 記録が無い人(0)は載せない。同じ人が全タブに並ぶより、その基準で実績がある人だけ出す
  const rows = raidRankRows.filter(r=>(r[kind.field]||0) > 0)
                           .sort((a,b)=>(b[kind.field]||0) - (a[kind.field]||0));
  if(!rows.length){
    box.innerHTML = raidRankError
      ? `<div class="rank-empty">ランキングを読み込めませんでした<br><span class="rank-empty-detail">${rebirthEscape(raidRankError)}</span><br><button id="raidRankRetryBtn" class="raid-rank-retry">もう一度読み込む</button></div>`
      : '<div class="rank-empty">まだ記録がありません</div>';
    const retry = document.getElementById('raidRankRetryBtn');
    if(retry) retry.addEventListener('click', openRaidRanking);
    return;
  }
  const me = raidMyAccountName();
  let mine = null;
  rows.forEach((r,i)=>{ if(r.name===me && !mine) mine = { rank:i+1, val:kind.format(r[kind.field]||0), row:r }; });   // シェア用と下の「自分」の行
  const name = (r)=> rebirthEscape(r.name||'ゲスト');
  // 上位3人は台の上。並びは 2位・1位・3位
  podium.innerHTML = [1,0,2].map(i=>{ const r = rows[i];
    return `<div class="raid-pod raid-pod-${i+1}${r && r.name===me ? ' is-me' : ''}">
      <div class="raid-pod-name">${r ? name(r) : '―'}</div><div class="raid-pod-val">${r ? kind.format(r[kind.field]||0) : ''}</div>
      <div class="raid-pod-base"><b>${i+1}</b></div></div>`; }).join('');
  const line = (r,i)=> `<div class="raid-rank-row${r.name===me?' is-me':''}">
      <span class="raid-rank-no">${i+1}</span><span class="raid-rank-name">${name(r)}</span><span class="raid-rank-val">${kind.format(r[kind.field]||0)}</span></div>`;
  box.innerHTML = rows.length > 3 ? `<div class="raid-rank-list">${rows.slice(3).map((r,i)=> line(r, i+3)).join('')}</div>` : '<div class="rank-empty">4位から下はまだいません</div>';
  mineEl.classList.toggle('hidden', !mine);
  if(mine) mineEl.innerHTML = line(mine.row, mine.rank-1);
  setRankShareTarget(true, mine && {
    rank: mine.rank,
    title: `レイドの${kind.label}ランキング`,
    valueLabel: kind.label, valueText: mine.val,
    element: game.selectedElement,
    skinId: (typeof getEquippedSkin==='function') ? getEquippedSkin(game.selectedElement) : null,
    monsterLabel: ELEMENTS[game.selectedElement] ? ELEMENTS[game.selectedElement].label : '',
    chips: ['レイドバトル'],
  });
  attachVisibleScrollbar(box, document.getElementById('raidRankScrollbar'));
}
document.querySelectorAll('.raid-rank-tab').forEach(t=>{
  t.addEventListener('click', ()=>{ raidRankTab = t.dataset.rk; renderRaidRanking(); });
});
document.getElementById('raidRankCloseBtn').addEventListener('click', ()=>{
  document.getElementById('raidRankOverlay').classList.add('hidden');
});

async function openRaidOverlay(){
  document.getElementById('raidOverlay').classList.remove('hidden');
  raidTab = 'total';
  raidStageOpen();
  raidGrantRepeatRewards();   // 個人ぶんは端末の記録だけで判定できるので先に渡す
  renderRaidOverlay();
  // 全体の累計はサーバーから取り直す(取れなければ直前の値のまま表示する)
  if(window.__aramonFetchRaidTotal){
    try{
      const v = await window.__aramonFetchRaidTotal(raidWeekId());
      raidTotalCache = { total: v||0, at: Date.now() };
      raidGrantRepeatRewards();   // 全体ぶんは最新の累計が来てから(呼び直しても二重に渡らない)
      renderRaidOverlay();
      updateRaidEntryButton();
    }catch(err){}
  }
}
document.getElementById('openRaidBtn').addEventListener('click', ()=>{
  if(!raidGuardReady()) return;
  openRaidOverlay();
});
// 管理者画面のデモプレイ。開催前でも入れて、記録も報酬も残さない
document.getElementById('adminRaidDemoBtn').addEventListener('click', ()=>{
  if(!game.selectedElement){ pushToast('先にモンスターを選んでください'); return; }
  document.getElementById('adminScreen').classList.add('hidden');
  raidStart(false, true);
});
document.getElementById('raidCloseBtn').addEventListener('click', ()=> document.getElementById('raidOverlay').classList.add('hidden'));
/* レイド入口の2つのボタンは、押した時点で**ロビーの選択もレイドへ揃える**。
   こうしないとタブが「みんなと対戦」のままレイドが始まり、戻ってきたときに
   表示と実際のモードが食い違う(それが「つもりと違うモードで始まる」の原因だった)。
   【1人で挑む廃止】専用ボタンは削除し、「部屋を作る」に注釈を添えて案内する
   (部屋はホスト1人でもスタートでき、空いた枠はbotが埋まる=挙動は変わらない)。
   raidStart(false,false) 自体は部屋の作成に失敗したときの1人プレイ経路として残す。 */
// みんなで挑む: 通常のマルチと同じ部屋の作成→ロビー→開始の流れに乗せる。
// 違いは定員が3人チーム固定で、部屋のモードが 'raid' になることだけ。
// (定員も setLobbyMode→sync が RAID_CAPACITY で作り直すので、ここでは何も書かない)
document.getElementById('raidMultiBtn').addEventListener('click', ()=>{
  if(!raidGuardReady()) return;
  document.getElementById('raidOverlay').classList.add('hidden');
  setLobbyMode('raid');     // netState.mode/raid/capacity はここから導出される
  createRoomFlow();
});
// レイドの「部屋を探す」。通常マルチと同じ#roomListScreenを使うが、netState.raidを立てて
// おくことで__aramonListOpenRooms(roomModeKey())がレイドの部屋だけを検索する
// (部屋のmode('br'/'raid')で一覧が分かれているので、通常マルチの部屋は混ざらない)。
document.getElementById('raidFindRoomBtn').addEventListener('click', ()=>{
  if(!raidGuardReady()) return;
  document.getElementById('raidOverlay').classList.add('hidden');
  setLobbyMode('raid');     // netState.mode/raid/capacity はここから導出される
  openFindRoomScreen();
});

/* --- レイドのリザルト --- */
/* 結果の「戦績」の下に出す、この1戦の中身: ボスをどこまで削ったかと、3人の与ダメージ */
function raidSquadHtml(defeated){
  const boss = entities.find(e=> e.isRaidBoss), team = entities.filter(e=> !e.isRaidBoss && (e.raidDamage!=null || e===player)).sort((a,b)=> (b.raidDamage||0)-(a.raidDamage||0)).slice(0, RAID_CAPACITY);
  const left = defeated || !boss ? 0 : Math.max(1, Math.round(boss.hp/boss.maxHp*100)), top = Math.max(1, ...team.map(e=> e.raidDamage||0));
  return `<div class="raid-res-boss"><span>${RAID_BOSS.name}</span><b>${left ? `残り ${left}%` : '討伐'}</b></div>
    <div class="raid-gauge raid-gauge-boss"><div class="raid-gauge-fill" style="width:${left}%"></div></div>
    ${team.map(e=>`<div class="raid-res-row${e===player?' is-me':''}"><span class="raid-res-name">${rebirthEscape(e.name||'')}</span><span class="raid-res-bar"><i style="width:${((e.raidDamage||0)/top*100).toFixed(1)}%"></i></span><b>${Math.round(e.raidDamage||0).toLocaleString()}</b></div>`).join('')}`;
}
function raidShowResult(defeated, dmg, prevBest){
  /* 【必須】前の試合の演出を断つ(showResultNow の頭と同じ理由) */
  rsClearSequence();
  _rsLedger = null; _rsExp = null; _rsPlainReward = null;
  /* 記録更新の印は**前の試合のぶんを必ず消す**。残すと、更新していない試合で
     数字が虹色のままになり「詳細 ›」も強いままになる(レイドもここを通る)。 */
  { const scr = document.getElementById('resultScreen');
    if(scr) scr.dataset.newbest = 'off';
    for(const id of ['statKills','statDamage']){
      const el = document.getElementById(id);
      if(el && el.parentElement) el.parentElement.classList.remove('rs-best');
    } }
  game.over = true;
  game.started = false;
  joinInProgress = false;
  if(typeof setAutoRun==='function') setAutoRun(false);
  hostSpectating = false;   // 観戦を終える(バーも消す)
  { const sb = document.getElementById('spectateBar'); if(sb) sb.classList.add('hidden'); }
  const noRecord = raidRunDemo || raidRecordsDisabled();
  const d = Math.round(dmg);
  // 倒しきれなくても、自己ベストを更新できたなら勝利あつかいにする
  const newBest = RAID_BEST_IS_WIN && !noRecord && d > Math.round(prevBest||0);
  const isWin = !!defeated || newBest;
  const died = !!(player && !player.alive);   // 時間切れなのか、やられたのかを分ける

  bgmSetTrack(null);
  // 勝利SEはSSRスキンで差し替わる(通常の試合と同じ扱い)
  playSe(isWin ? ((typeof skinWinSeName==='function' && skinWinSeName(player)) || 'fanfare') : 'sad');
  setTimeout(()=>{
    if(game.started) return;
    if(typeof bgmDesiredTrack==='function' && bgmDesiredTrack()!==null) return;
    bgmSetTrack('title');
  }, isWin ? 3800 : 3000);

  const scr = document.getElementById('resultScreen');
  // winクラスがアイコンの飛び跳ねアニメーションと金色の見た目を出す
  scr.className = 'resultScreen ' + (isWin?'win':'lose');
  applyResultScenery();
  scr.dataset.tone = isWin ? 'win' : 'lose';   // className は総入れ替えされるのでトーンは属性で持つ
  { const meta = document.getElementById('rsMatchMeta');
    if(meta) meta.textContent = ['レイド', (netState.mode==='multi' ? 'みんなで挑戦' : 'ソロ')].join(' · '); }
  // 小隊の欄には、ボスの残り体力と3人それぞれの与ダメージを出す
  { const sq = document.getElementById('resultSquadInfo'); if(sq){ sq.innerHTML = raidSquadHtml(defeated); sq.classList.remove('hidden'); } }
  /* 【見出しに絵文字を足さない】通常の試合(WINNER / 敗北)と同じ決まりをレイドにも通す。
     ここは画面でいちばん大きい文字なので、既製の絵文字を1つ置くだけで
     線の太さも彩度もこの画面(暗い面 + 金1色)と揃わず、そこだけ別の絵に見える。
     文言だけで何が起きたかは伝わる。 */
  document.getElementById('resultRank').textContent =
    defeated ? '討伐成功' :
    newBest  ? '自己ベスト更新' :
    died     ? '力尽きた' : '時間切れ';
  setResultPlacement(null);   // レイドに順位は無い。順位の札ごと畳む(見出しが左カードの全幅を使う)
  /* 【副題に数字を出さない ―― 2026-08-29(7巡目)】以前はここに「与えたダメージ 128,450
     (これまでの最高 96,000)」と書いていたが、**右の戦績の「与ダメージ」とまったく同じ数字**が
     2か所に出て、どちらが主か決まっていなかった(批評)。**数字は右の戦績が持つ。**
     ここは「この試合が何だったか」だけを言う一言にする(見出しが既に言っている場合は空)。
     額や記録の計算はこの下のまま。1文字も変えていない。 */
  let sub = (defeated && newBest) ? '自己ベスト更新！' : '';
  if(noRecord) sub = sub ? (sub + '（記録は残りません）') : '記録は残りません';
  document.getElementById('resultSub').textContent = sub;
  setResultDeathCause(true);   // レイドに「誰に倒された」は無い。前の試合ぶんを必ず消す
  // ハイライトはバトロワ用なのでレイドでは出さない。前の試合ぶんを必ず消す
  { const hl = document.getElementById('resultHighlight'); if(hl){ hl.textContent=''; hl.classList.add('hidden'); } }
  document.getElementById('statKills').textContent = rsNum(player ? player.kills : 0);
  document.getElementById('statDamage').textContent = rsNum(d);
  document.getElementById('statTime').textContent = fmtTime(player && player.deathAt ? player.deathAt : matchTime);
  // あとから足した2行。通常の試合とまったく同じ出どころを通す(レイドだけ別の式を書かない)
  document.getElementById('statStreak').textContent = rsKillStreakText();
  document.getElementById('statHp').textContent = rsHpText(player);

  /* 報酬。通常の試合と同じ「参加ぶん + 成果ぶん(+討伐ボーナス)」で、成果ぶんを与ダメから出す。
     **式は data.js の matchRewardBreakdown() 1か所。** ここで自前に計算し直さない。 */
  {
    const bd = matchRewardBreakdown({
      kind: 'raid', damage: d, defeated: !!defeated, noRecord: !!noRecord,
      isMulti: netState.mode==='multi',
      mutMult: (typeof mutatorRewardMult==='function') ? mutatorRewardMult() : 1,
    });
    if(bd.gold || bd.dia) addWallet(bd.gold, bd.dia);
    // 記録が残らない試合は rows が空なので、台帳の代わりに理由の1行が出る
    _rsLedger = { bd, note: noRecord ? '記録は残りません' : '', bonus:[] };
    updateAccountBar();
  }
  /* マスモンの経験値とシーズンSPも通常の試合と同じ式で入れる。
     レイドの与ダメージは桁が違うので RAID_PROGRESS_DAMAGE_SCALE で釣り合わせた値を渡す
     (ゴールド/ダイヤはレイド専用の係数で上に別計算しているのでここでは使わない)。 */
  const progressDmg = Math.round(d * RAID_PROGRESS_DAMAGE_SCALE);
  let seasonSp = 0;
  if(!noRecord){
    if(typeof handleMastermonPostMatch==='function') handleMastermonPostMatch(isWin, { damage: progressDmg });
    if(typeof seasonOnMatchEnd==='function'){
      seasonSp = seasonOnMatchEnd({ kills: player ? player.kills : 0, damage: progressDmg, isWin: !!isWin });
    }
  } else {
    document.getElementById('mastermonResultInfo').classList.add('hidden');
    document.getElementById('mastermonRegisterPrompt').classList.add('hidden');
  }
  // 段位もレイドで動く(順位が無いので討伐/自己ベストで固定値。発注者決定=全モード)
  const raidRank = noRecord ? null : rankOnMatchEnd({ mode:'raid', raidClear:!!defeated, raidBest:!!newBest,
                                                      element: player ? player.element : game.selectedElement });
  // レイドの自己ベストは上の見出しで出しているので、バッジはSPと段位だけ出す
  // (SEは鳴らさずに「鳴らすべきか」だけ受け取る。鳴らすのは演出のバッジ段)
  _rsBadgeSe = renderResultBadges({ kills:0, damage:0, prevBestKills:0, prevBestDamage:0,
                       newTitles:[], elemNewTitles:[], seasonSp, rank:raidRank });
  document.getElementById('scoreSubmitStatus').textContent = '';
  // レイドは討伐・自己ベスト更新を「勝ち」あつかいにする(リザルトの見出しと同じ判定)
  setResultMonsterIcon(player ? player.element : game.selectedElement, { win: !!(defeated || newBest) });
  setResultButtonsForRaid(true);
  resultGoPage(0, { instant:true });   // レイドも必ず1枚目から(レイドランキングは2枚目の「詳細 ›」の先)
  scr.classList.remove('hidden');
  if(window.__aramonReal3D) window.__aramonReal3D.setActive(false);
  if(window.__aramonFxGl) window.__aramonFxGl.setActive(false);
  document.getElementById('raidHud').classList.add('hidden');
  if(!noRecord){
    logRaidMatchForAdmin(d, defeated ? 'defeated' : (newBest ? 'best' : (died ? 'died' : 'timeup')));
  }
  // シェア用の控え(通常の試合と同じ理由でここで作る)
  {
    const key = player ? player.element : game.selectedElement;
    _lastResultShare = buildRaidShare({
      defeated: !!defeated, newBest: !!newBest, died,
      element: key,
      skinId: (typeof getEquippedSkin==='function') ? getEquippedSkin(key) : null,
      dmg: d, kills: player ? player.kills : 0,
      timeText: fmtTime(player && player.deathAt ? player.deathAt : matchTime),
    });
  }
  renderResultRewards();   // 台帳とEXPバー(handleMastermonPostMatch の後で描く)
  fitResultScreen();   // レイドのリザルトも通常と同じ枠なので、収まり具合を測って必要なら縮める
  playResultSequence();
}

/* =====================================================================
   探検モードの報酬画面(#exploreResultOverlay)
   ・進行と報酬の計算は explore.js の exploreFinish。ここは受け取った集計を並べるだけ
   ・フィールドで「帰還成功」などの札を見せた後(explore_loot.js の終わりの札)に、画面全体で出す。
     戦闘のHUDは札のときから隠れている(#hud.exp-cine)ので、後ろに透けない
   ・左=自分のモンスターと記録(狩った主・部位破壊・開けた箱・いちばん良い品)、右=持ち帰った素材とゴールドの内訳
   ・箱は画面から決める(R1)。見出し・記録・ボタンはスクロールの外、素材の一覧だけが送れる(R2)。
     縦が足りないときに削る順番(R3): ①素材の一覧(縮んで指で送る) ②モンスターの絵(縮む・最後は消える)
     ③見出しの説明文(狭い画面では出さない) ④ゴールドの内訳(行ごと小さく)。操作のボタンは削らない
   ===================================================================== */
const EXPLORE_RESULT_TEXT = {
  return:  { title:'帰還成功',     tone:'win',  sub:()=> '持ち帰った素材をすべて受け取りました' },
  quest:   { title:'依頼達成',     tone:'win',  sub:()=> '持ち帰った素材と報酬を受け取りました' },
  faint:   { title:'力尽きた',     tone:'lose', sub:(r)=> `力尽きて探検が終わりました。持ち帰れたのは${Math.round(r*100)}%(種類ごとに1個は残る)` },
  timeup:  { title:'時間切れ',     tone:'lose', sub:(r)=> `制限時間になりました。持ち帰れたのは${Math.round(r*100)}%(種類ごとに1個は残る)` },
  hostleft:{ title:'探検終了',     tone:'win',  sub:()=> 'ホストがいなくなったため終わりました。素材はすべて受け取りました' },
  abandon: { title:'探検を中断',   tone:'lose', sub:(r)=> `途中でやめたので、持ち帰れたのは${Math.round(r*100)}%(種類ごとに1個は残る)` },
};
// ボスの顔(SSRスキンの絵。無ければ素の種族の絵)
function exploreBossIconTag(def){
  if(!def) return '';
  if(def.img) return `<img src="${def.img}" alt="${def.name}">`;
  const url = (def.skinId && typeof skinnedIconDataUrl==='function') ? skinnedIconDataUrl(def.skinId) : null;
  return url ? `<img src="${url}" alt="${def.name}">` : defaultMonsterImgTag(def.element, def.name);
}
// 横に持ったスマホの高さ(480px未満)か。工房と結果画面が、入りきらない物を小さな形に替えるのに使う
function exploreLowScreen(){ return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vh')) * 100 < 480; }
let exploreResultShare = null;   // シェアに使う結果の材料(依頼を達成したときだけ)
function exploreShowResult(res){
  const ov = document.getElementById('exploreResultOverlay');
  if(!ov || !res) return;
  const t = EXPLORE_RESULT_TEXT[res.reason] || EXPLORE_RESULT_TEXT.abandon;
  ov.dataset.tone = t.tone;
  ov.classList.toggle('is-low', exploreLowScreen());
  const hud = document.getElementById('hud');
  if(hud) hud.classList.add('exp-cine');   // 後ろに戦闘のHUDを透かさない(exploreExit → exploreResetState で戻る)
  document.getElementById('exploreResultTitle').textContent = t.title;
  document.getElementById('exploreResultSub').textContent = t.sub(res.ratio);
  document.getElementById('exploreResultGold').innerHTML = `<span class="exr-gold-label">獲得ゴールド</span><span class="exr-gold-val">+${(res.gold||0).toLocaleString()}</span>`;
  // 依頼で出たとき: 見出しの下に依頼の名前、右列の頭に AR の伸びと報酬、主役のボタンは「次の依頼へ」
  const hq = res.hunt && res.hunt.quest;
  // 使い切った調査依頼は一覧から消えているので、いま終えた依頼そのものから名前を取る
  if(hq){ const Q = exploreState.quest; document.getElementById('exploreResultSub').textContent = Q ? `★${Q.star} ${Q.q.name}` : exploreQuestName(hq); }
  document.getElementById('exploreResultHunt').innerHTML = exploreHuntResultHtml(res.hunt);
  ov.classList.toggle('has-hunt', !!hq);
  document.getElementById('exploreResultNextBtn').classList.toggle('hidden', !hq);
  document.getElementById('exploreResultNextBtn').textContent = res.hunt && res.hunt.done ? '次の依頼へ' : 'もう一度挑む';
  // シェア: 達成したときだけ。絵に使う大型の立ち姿は、押す前に裏で1枚描いておく(buildExploreShare が読む)
  const shareBoss = hq && res.hunt.done && exploreState.quest ? huntBossDef((exploreState.quest.q.bosses || []).slice(-1)[0]) : null;
  exploreResultShare = hq && res.hunt.done && exploreState.quest ? res : null;
  document.getElementById('exploreResultShareBtn').classList.toggle('hidden', !exploreResultShare);
  document.getElementById('exploreResultShareArt').innerHTML = shareBoss ? monShotImgTag(shareBoss.element, shareBoss.skinId) : '';
  if(shareBoss) setTimeout(fillMonShots, 1500);
  // ---- 左: 自分のモンスターと記録 ----
  const el = ELEMENTS[res.element] || {};
  const best = res.best && EXPLORE_RARITY[res.best];
  const heroGear = res.gear || {};
  const heroSet = exploreGearMainSet(heroGear);
  const heroSetDef = heroSet ? EXPLORE_GEAR_SETS[heroSet.set] : null;
  const gearCol = EXPLORE_GEAR_SLOTS.map(s=> heroGear[s.id] && EXPLORE_GEAR[heroGear[s.id]]
      ? `<span class="exr-hero-slot" title="${EXPLORE_GEAR[heroGear[s.id]].name}">${exploreGearIconHtml(heroGear[s.id], 'is-mini')}</span>`
      : `<span class="exr-hero-slot is-empty" title="${s.label}"><span class="exf-slot-empty">${s.label}</span></span>`).join('');
  document.getElementById('exploreResultHero').innerHTML =
      `<div class="exr-hero-fig">`
    + `<div class="exr-hero-img${heroSetDef ? ' has-set' : ''}" style="--rc:${best ? best.color : '#7dffb0'};--sc:${heroSetDef ? heroSetDef.color : 'transparent'}"><canvas class="exr-hero-cv" id="exploreResultFig"></canvas></div>`
    + `<div class="exr-hero-gear">${gearCol}</div></div>`
    + `<div class="exr-hero-name">${res.name || el.label || ''}${heroSetDef ? `<span class="exr-hero-set" style="--sc:${heroSetDef.color}">${heroSetDef.emblem}${heroSetDef.name}${heroSet.n}</span>` : ''}</div>`;
  const bossDefs = (res.bosses || []).map(id=> (typeof EXPLORE_BOSSES!=='undefined') ? EXPLORE_BOSSES.find(b=> b.id === id) : null).filter(Boolean);
  const rec = (icon, label, val, cls)=> `<div class="exr-rec${cls ? ' ' + cls : ''}"><span class="exr-rec-label">${icon} ${label}</span><span class="exr-rec-val">${val}</span></div>`;
  document.getElementById('exploreResultStats').innerHTML =
      `<div class="exr-rec exr-rec-boss"><span class="exr-rec-label">👑 狩った主</span><span class="exr-rec-val">${
        bossDefs.length ? bossDefs.map(d=> `<span class="exr-boss${d.apex ? ' is-apex' : ''}" style="--bc:${d.color}" title="${d.name}">${exploreBossIconTag(d)}</span>`).join('') : '<span class="exr-none">なし</span>'}</span></div>`
    + rec('💥', '部位破壊', `${res.breaks || 0}`)
    + rec('📦', '開けた補給箱', `${res.crates || 0}`)
    + rec('✨', 'いちばん良い品', best ? `<span class="exr-best" style="--rc:${best.color}">${best.label}</span>` : '<span class="exr-none">なし</span>')
    + rec('🐾', '倒した野生', `${res.kills || 0}体`)
    + rec('⏱', '探索時間', fmtTime(res.timeSec || 0))
    + rec('💫', '力尽き', `${res.faints || 0}/${exploreMaxFaints()}`, (res.faints||0) >= exploreMaxFaints() ? 'is-bad' : '');
  // ---- 右: 持ち帰った素材(レア度の色のカード) ----
  const list = document.getElementById('exploreResultList');
  const items = res.items || [];
  const keptN = items.reduce((s, it)=> s + it.kept, 0), lostN = items.reduce((s, it)=> s + it.lost, 0);
  document.getElementById('exploreResultCount').innerHTML = `${keptN}個${lostN > 0 ? ` <em class="exr-lost-sum">落とした −${lostN}</em>` : ''}`
    + `<span class="exr-list-more hidden" id="exploreResultMore"></span>`;
  if(!items.length){
    list.innerHTML = '<div class="exr-empty">持ち帰った素材はありません</div>';
  } else {
    /* 金は光り、紫はふちが灯る(data-rar を CSS が読む)。--i で1枚ずつ順に出す(良い物ほど先)。
       落とした分は、拾った数を打ち消し線で消し、赤い「−N」を添える */
    list.innerHTML = items.map((it, i)=>{
      const m = EXPLORE_MATERIALS[it.key];
      const rar = EXPLORE_RARITY[m.rarity] || EXPLORE_RARITY.common;
      const dest = (it.toBag && PLAYER_ITEMS[it.toBag]) ? `→ ${PLAYER_ITEMS[it.toBag].name}` : '→ 保管';
      const num = it.lost > 0
        ? `<span class="exr-n"><s class="exr-n-got">×${it.got}</s>×${it.kept}<em class="exr-n-lost">−${it.lost}</em></span>`
        : `<span class="exr-n">×${it.kept}</span>`;
      return `<div class="exr-item${it.lost>0?' has-lost':''}" data-rar="${m.rarity}" style="--rc:${rar.color};--i:${Math.min(i, 12)}">`
        + `<span class="exr-ico">${exploreItemPic(it.key)}</span>`
        + `<span class="exr-main"><span class="exr-name">${m.name}</span>`
        + `<span class="exr-dest"><span class="exr-rar">${rar.label}</span><span class="exr-dest-to">${dest}</span></span></span>`
        + num + `</div>`;
    }).join('');
  }
  list.scrollTop = 0;
  // いちばんの収穫(持ち帰れた中でいちばんレア度の高い素材)を大きく。金は光る
  const topEl = document.getElementById('exploreResultTop');
  const topIt = items.find(it=> it.kept > 0);
  if(topEl){
    const tm = topIt && EXPLORE_MATERIALS[topIt.key];
    const tr = tm && (EXPLORE_RARITY[tm.rarity] || EXPLORE_RARITY.common);
    topEl.classList.toggle('hidden', !(tm && tr && tr.order >= 1));
    topEl.dataset.rar = tm ? tm.rarity : '';
    if(tm && tr) topEl.style.setProperty('--rc', tr.color);
    topEl.innerHTML = (tm && tr) ? `<span class="exr-top-ico">${exploreItemPic(topIt.key)}</span><span class="exr-top-main"><span class="exr-top-label">いちばんの収穫</span>`
      + `<span class="exr-top-name">${tm.name}</span></span><span class="exr-top-rar">${tr.label}</span><span class="exr-top-n">×${topIt.kept}</span>` : '';
    // 縦持ち(狭い画面)は右列に大きな札の場所が無いので、同じ中身を見出しの行の小さな札で出す(情報は消さない=R3)
    const chip = document.getElementById('exploreResultTopChip');
    if(chip){
      chip.classList.toggle('hidden', !(tm && tr && tr.order >= 1) || ov.classList.contains('has-hunt'));   // 依頼のときは報酬の行に場所を譲る(同じ物が一覧の先頭にある)
      if(tm && tr) chip.style.setProperty('--rc', tr.color);
      chip.innerHTML = (tm && tr) ? `<span class="exr-tc-label">いちばんの収穫</span><span class="exr-tc-main">${exploreItemPic(topIt.key)} ${tm.name} ×${topIt.kept}</span>` : '';
    }
  }
  // ゴールドの内訳(exploreFinish の goldRows。0の行も出す=何で稼げるかが分かる)
  document.getElementById('exploreResultGoldRows').innerHTML = (res.goldRows || []).filter(r=> r.gold || !hq).map(r=>
    `<div class="exr-grow"><span>${r.label}</span><b>+${(r.gold||0).toLocaleString()}</b></div>`).join('');
  // 工房への導線: 持ち帰った素材で作れるようになった装備を並べ、ボタンにも数を添える(素材→装備の流れを見せる)
  const forgeBtn = document.getElementById('exploreResultForgeBtn');
  const craftEl = document.getElementById('exploreResultCraftable');
  if(forgeBtn || craftEl){
    const gear = loadExploreGear(), stash = loadExploreStash();
    /* この素材で作れる装備: まだ持っていない物のうち、①今すぐ作れる(ok) か ②今回持ち帰った素材を使う、のどちらか。
       「今すぐ作れる」の数(見出し・ボタン)は必ずこの一覧そのものから出す ―― 別々に数えていたため、
       ヘッダー/ボタンは「今すぐ作れる1」なのに一覧の全件が「あと〜」になる食い違いがあった(批評指摘)。
       押すとその装備を選んだ工房が開く(素材→装備の導線)。入るだけ並べ、入らない分は「ほかN件」(exploreFitCraftCards) */
    const keptKeys = items.filter(it=> it.kept > 0).map(it=> it.key);
    const cands = Object.keys(EXPLORE_GEAR).filter(k=> !EXPLORE_GEAR[k].root && !gear.owned.includes(k))
      .map(k=>{
        const chk = exploreGearCraftCheck(k, stash, gear);
        const usesKept = Object.keys(EXPLORE_GEAR[k].mats || {}).some(m=> keptKeys.includes(m));
        const short = chk.rows.filter(r=> r.have < r.need);
        return { k, ok: chk.ok, fromOk: chk.fromOk, usesKept, short, lack: short.reduce((s2, r)=> s2 + r.need - r.have, 0) + (chk.fromOk ? 0 : 9) };
      })
      .filter(c=> c.ok || c.usesKept)
      .sort((a, b)=> (b.ok - a.ok) || (a.lack - b.lack));
    const n = cands.filter(c=> c.ok).length;
    if(craftEl){
      // 縦持ちで素材の一覧を潰さないよう、この欄は横1行に収める(統括の指定)。
      // 状態の文言は出さず、枠の色(作れる=緑)とアイコン+短い名前だけの小さな札にする
      /* 「作れる装備 N」の下には今すぐ作れる物だけを並べる(見出しの数と札の数を一致させる)。
         作れない物まで並べて、見出しの「3」に札が11枚並んでいた(批評指摘=横持ちのリザルト)。
         今すぐ作れる物が1つも無いときだけ、今回の素材を使う物を「あと少しで作れる」として並べる */
      const shown = n > 0 ? cands.filter(c=> c.ok) : cands;
      craftEl.classList.toggle('hidden', !shown.length || (!!hq && exploreLowScreen()));   // 低い画面の依頼の結果は、素材の一覧に縦を譲る(作れる数はボタンに出る)
      craftEl.innerHTML = shown.length ? `<span class="exr-craft-label">${n ? `⚒️ 作れる装備<em>${n}</em>` : '⚒️ あと少しで作れる'}</span>`
        + `<span class="exr-craft-list" id="exploreResultCraftList">${shown.map(c=>
            `<button class="exr-craft-card${c.ok ? ' is-ok' : ''}" data-key="${c.k}">${exploreGearIconHtml(c.k, 'is-mini')}`
              + `<span class="exr-cc-name">${exploreGearShortName(c.k)}</span></button>`
          ).join('')}</span>` : '';
    }
    if(forgeBtn){
      forgeBtn.textContent = n > 0 ? hq ? `⚒️ 工房へ(${n})` : `⚒️ 工房へ(作れる装備 ${n})` : '⚒️ 工房へ';
      forgeBtn.classList.toggle('is-ready', n > 0);
    }
  }
  ov.classList.remove('hidden');
  exploreSnapListRows(list);
  if(exploreFitCraftCards() === false) exploreSnapListRows(list);   // 欄を外したぶん一覧を伸ばし直す
  if(typeof checkTitleUnlocks==='function') for(const t of checkTitleUnlocks()) pushToast(`称号「${t.name}」を手に入れました`);
  exploreListMoreHint(list);
  list.onscroll = ()=> exploreListMoreHint(list);
  // 竜に着けた装備を重ねる(フィールドと同じ exploreDrawWornGear)
  exploreRenderWornFigure(document.getElementById('exploreResultFig'), res.element, heroGear, { padX:0.04, top:0.08, bottom:0.03, stage:{ yaw:-0.42 } });
}
/* 一覧の下にまだ札があることを見せる(縦持ちで7つ目以降が黙って見えなかった=批評指摘)。
   見出しの行に「▼ 下にあとN件」、一覧の下の縁を薄くぼかす。送り切ったら消す */
function exploreListMoreHint(list){
  const el = document.getElementById('exploreResultMore');
  if(!list || !el) return;
  const bottom = list.scrollTop + list.clientHeight;
  const hidden = Array.from(list.children).filter(c=> c.offsetTop + c.offsetHeight > bottom + 2).length;
  el.classList.toggle('hidden', !hidden);
  el.textContent = hidden ? `▼ 下にあと${hidden}件` : '';
  list.classList.toggle('has-more', !!hidden);
}
/* 作れる装備の札は横1行に入るだけ並べる(統括の指定「作れる装備は1行に収める」。
   欄の高さを固定の1行ぶんにしたことで、最優先の素材の一覧(.exr-list)に縦を残す)。
   入らない札は外して「ほかN件」にする(縦の行ではなく横幅で数える) */
function exploreFitCraftCards(){
  const wrap = document.getElementById('exploreResultCraftable');
  const listEl = document.getElementById('exploreResultCraftList');
  if(!wrap || !listEl || wrap.classList.contains('hidden')) return;
  const cards = Array.from(listEl.querySelectorAll('.exr-craft-card'));
  cards.forEach(c=> c.classList.remove('hidden'));
  const old = listEl.querySelector('.exr-craft-more'); if(old) old.remove();
  const maxW = listEl.clientWidth;
  // 札が1枚も入らない幅なら欄ごと出さない(R3で最初に削る。工房へのボタンに作れる数が出る)
  if(!(maxW >= (cards[0] ? cards[0].offsetWidth : 40))){ wrap.classList.add('hidden'); return false; }
  let cut = cards.filter(c=> c.offsetLeft + c.offsetWidth > maxW + 1);
  if(!cut.length) return;
  // 「ほかN件」を置く場所のために、見えている最後の1枚も外す
  const vis = cards.filter(c=> !cut.includes(c));
  if(vis.length) cut = [vis[vis.length - 1], ...cut];
  cut.forEach(c=> c.classList.add('hidden'));
  const more = document.createElement('span');
  more.className = 'exr-craft-more';
  more.textContent = `ほか${cut.length}件`;
  listEl.appendChild(more);
}
/* 送れる一覧の高さを「札の行の区切り」に合わせる(途中で切れた行を見せない=批評指摘)。
   使える高さ(R1で決まった箱)から入る行数を数え、その行数ぶんの高さにする。入りきるなら何もしない */
function exploreSnapListRows(list){
  if(!list) return;
  list.style.maxHeight = '';
  const cs = getComputedStyle(list);
  const rowH = parseFloat(cs.gridAutoRows), gap = parseFloat(cs.rowGap) || 0;
  const h = list.clientHeight;
  if(!(rowH > 0) || !(h > 0) || list.scrollHeight <= h + 1) return;
  const rows = Math.max(1, Math.floor((h + gap) / (rowH + gap)));
  list.style.maxHeight = `${rows*(rowH + gap) - gap}px`;
}
/* 結果画面からロビーへ戻る(raidExit / exitShootingRange と同じ後始末) */
function exploreExit(){
  exploreResultShare = null;
  game.started = false; game.over = false;
  exploreResetState();       // HUD・結果画面も閉じる
  joinInProgress = false;
  // 探検は netState をソロへ潰しているので、ロビーの選択から作り直す
  syncNetStateToLobbyMode();
  if(typeof setAutoRun==='function') setAutoRun(false);
  if(window.__aramonReal3D) window.__aramonReal3D.setActive(false);
  if(window.__aramonFxGl) window.__aramonFxGl.setActive(false);
  document.getElementById('resultScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
  bgmSetTrack('title');
  if(typeof renderSelectorCards==='function') renderSelectorCards();
  updatePlayButtonsEnabled();
  renderLobbyExplorePanel();   // 前回の持ち帰りを右列へ
}
document.getElementById('exploreResultBackBtn').addEventListener('click', exploreExit);
document.getElementById('exploreResultShareBtn').addEventListener('click', ()=>{
  const s = exploreResultShare && buildExploreShare(exploreResultShare);
  if(s) openShareOverlay(s.spec, s.text);
});
document.getElementById('lobbyInviteBtn').addEventListener('click', ()=> exploreInviteFriends());   // 共有の画面はタップの中で同期に開く
// 次の依頼へ: 達成したら薦める依頼を選び直して受付を開く。失敗なら同じ依頼を選んだまま
document.getElementById('exploreResultNextBtn').addEventListener('click', (e)=>{
  const done = document.getElementById('exploreResultOverlay').dataset.tone === 'win', solo = !game.exploreCoop;
  exploreExit();
  // 失敗したときは受付に戻らず、同じ依頼をそのまま始める(協力は部屋を作り直すので受付から)
  const again = !done && solo && exploreHuntPick && exploreFindQuest(exploreHuntPick);
  if(again && exploreQuestUsable(again, loadExploreHunt())){ exploreHuntView.sel = exploreHuntPick; return exploreHuntGo(); }
  if(done) exploreHuntView.sel = undefined;
  openExploreHunt('quest');
});
// 結果画面から工房へ(持ち帰った素材をその場で装備に換える流れ。ロビーへ戻ってから開く)
document.getElementById('exploreResultForgeBtn').addEventListener('click', ()=>{ exploreExit(); openExploreForge(); });
document.getElementById('exploreResultCraftable').addEventListener('click', (e)=>{
  const b = e.target instanceof Element && e.target.closest('.exr-craft-card');
  if(!b || !EXPLORE_GEAR[b.dataset.key]) return;
  exploreForgeState.sel = b.dataset.key;
  exploreExit(); openExploreForge();
});

/* =====================================================================
   ロビーで探検を選んでいるあいだの表示(バトロワの言葉を出さない)
   ・右列の段位(RP)の欄を、同じ場所・同じ大きさのまま「着けている装備・探検での効果・前回の持ち帰り」へ
     差し替える(**右列は幅が決まっているので項目は増やさない**。押すと狩りの受付)
   出し分けは updateModePickPanels(setLobbyMode の1か所)から呼ぶ
   ===================================================================== */
function applyLobbyExploreLook(isExplore){
  const rank = document.getElementById('lobbyRankPanel');
  const ex = document.getElementById('lobbyExplorePanel');
  if(rank) rank.classList.toggle('hidden', !!isExplore);
  if(ex) ex.classList.toggle('hidden', !isExplore);
  if(isExplore) renderLobbyExplorePanel();
}
const EXPLORE_LAST_REASON_LABEL = { quest:'依頼達成', return:'帰還成功', timeup:'時間切れ', faint:'力尽きた', abandon:'中断', hostleft:'探検終了' };
function renderLobbyExplorePanel(){
  const ex = document.getElementById('lobbyExplorePanel');
  if(!ex) return;
  const gear = loadExploreGear();
  const tot = exploreGearTotals(gear.equip);
  const slots = EXPLORE_GEAR_SLOTS.map(s=> gear.equip[s.id] ? exploreGearIconHtml(gear.equip[s.id], 'is-mini')
    : `<span class="exf-slot-empty" title="${s.label}">＋</span>`).join('');
  const fxTxt = exploreGearFxText(tot.fx);
  const last = exploreHuntPick ? null : loadExploreLast();   // 依頼を選んでいれば、前回の持ち帰りの代わりに依頼を出す
  let lastTxt = '前回の持ち帰り: まだなし';
  if(last){
    const b = last.best && EXPLORE_RARITY[last.best];
    const icons = (last.top || []).map(k=> EXPLORE_MATERIALS[k] ? exploreItemPic(k) : '').join('');
    lastTxt = `前回: ${EXPLORE_LAST_REASON_LABEL[last.reason] || ''} ${icons} ${last.kept || 0}個${b ? ` <b style="color:${b.color}">${b.label}</b>` : ''}`;
  }
  ex.innerHTML = `<span class="lep-top"><span class="lep-slots">${slots}</span><span class="lep-go">AR ${exploreArOf(loadExploreHunt()).ar}</span></span>`
    + `<span class="lep-fx">${fxTxt ? '効果 ' + fxTxt : '装備なし・工房で作れます'}</span>`
    + `<span class="lep-last">${exploreHuntPick ? '依頼 ' + exploreQuestName(exploreHuntPick) : lastTxt}</span>`;
}
document.getElementById('lobbyExplorePanel').addEventListener('click', ()=> openExploreHunt('quest'));

/* =====================================================================
   探検モードの工房(#exploreForgeOverlay)
   ・**表は data.js の EXPLORE_GEAR が正。1行足せばここに並ぶ**(表・派生の線・詳細・セット効果・合計は全部表から作る)
   ・一覧は「行=セット(探検者→大角/氷河/紅蓮→頂点)、列=武器/頭/胴/腕」の表。武器の派生(from)は線で結ぶ
   ・作る/着ける/外すの保存は data.js の exploreCraftGear / exploreEquipGear / exploreUnequipSlot。
     効果の合計は exploreGearTotals 1か所(試合の適用 exploreApplyGear と同じ数字を読む)
   ・入口: ロビー左の「工房」とロビー右列の装備欄(探検を選んでいるとき)/ プレイモード「探検」の案内 / 報酬画面
   ・箱は画面から決める(R1)。操作(✕・スロット・作るボタン)と見出しはスクロールの外、
     装備の表と詳細の本文だけが送れる(R2)。縦が足りないときの削る順(R3)は style.css の工房の見出し
   ===================================================================== */
const exploreForgeState = { sel:null, busy:false };
/* 装備のアイコン。絵は体に着ける立体と同じ形を焼いたもの(tools/explore_bake.mjs → images/explore/)。
   枠の色(レア度)は外側の CSS が --rc で付け、角にセットの印を添える */
function exploreGearIconHtml(gearKey, cls){
  const g = EXPLORE_GEAR[gearKey];
  if(!g) return '';
  const set = EXPLORE_GEAR_SETS[g.set] || {};
  const rar = EXPLORE_RARITY[g.rarity] || EXPLORE_RARITY.common;
  return `<span class="exf-ico ${cls||''}" data-rar="${g.rarity}" style="--rc:${rar.color}">${exploreItemPic(gearKey)}`
    + `<span class="exf-emb">${set.emblem || ''}</span></span>`;
}
// 1つの装備の状態(表の札・詳細のボタンが同じ判定を読む)
function exploreGearStateOf(key, gear, stash){
  const g = EXPLORE_GEAR[key];
  if(g.root) return 'root';
  if(gear.equip[g.slot] === key) return 'equip';
  if(gear.owned.includes(key)) return 'owned';
  return exploreGearCraftCheck(key, stash, gear).ok ? 'craft' : 'lack';
}
// 段の札(持っている物だけ)
function exploreGearLvText(key, gear){ return gear.owned.includes(key) && exploreGearLvMax(key) > 1 ? `Lv${gear.lv[key] || 1}` : ''; }
const EXPLORE_GEAR_STATE_LABEL = { equip:'装着中', owned:'所持', craft:'作れる！', lack:'素材不足', root:'箱で拾う' };
// 割合を「+12%」「−5%」に(0は「±0%」)
function exploreFmtPct(v){ const r = Math.round((v||0)*100); return r > 0 ? `+${r}%` : r < 0 ? `−${-r}%` : '±0%'; }
// 変化の印(良い方=▲緑 / 悪い方=▼赤)。被ダメは下がる方が良い
function exploreDeltaHtml(stat, d){
  const r = Math.round(d*100);
  if(!r) return '<i class="exf-dz">―</i>';
  const good = EXPLORE_GEAR_STATS[stat] && EXPLORE_GEAR_STATS[stat].lowerIsBetter ? r < 0 : r > 0;
  return `<i class="${good ? 'exf-dup' : 'exf-ddown'}">${good ? '▲' : '▼'}${Math.abs(r)}</i>`;
}

function openExploreForge(){
  exploreForgeState.jewel = null;
  exploreForgeState.busy = false;
  const fx = document.getElementById('exploreForgeFx');
  if(fx){ fx.classList.add('hidden'); fx.innerHTML = ''; }
  renderExploreForge();
  document.getElementById('exploreForgeOverlay').classList.remove('hidden');
  exploreForgeScrollToSel(true);
  exploreForgeSnapBody();
  if(typeof requestAnimationFrame==='function') requestAnimationFrame(()=>{ exploreForgeDrawLines(); exploreForgeSnapBody(); });
}
// 選んでいる札を表の見える所へ(center=true なら真ん中へ。見えていれば動かさない)
function exploreForgeScrollToSel(center){
  const list = document.getElementById('exploreForgeList');
  const card = list && list.querySelector('.exf-card.is-sel');
  if(!list || !card) return;
  // .exf-list は position:relative(表の offsetTop が一覧の中の位置になる)。札は .exf-tree の中の位置
  const tree = card.offsetParent;
  const top = card.offsetTop + (tree && tree !== list ? tree.offsetTop : 0), bot = top + card.offsetHeight;
  const vh = list.clientHeight;
  if(!center && top >= list.scrollTop && bot <= list.scrollTop + vh) return;
  /* 行の区切りに合わせて送る(途中で切れた行を上に見せない): 選んだ行の1つ上の行の上端を表の上端へ。
     1つ上が無い・選んだ行が下まで入らないときは選んだ行の上端から */
  const step = card.offsetHeight + (parseFloat(getComputedStyle(card.parentNode).rowGap) || 0);
  let want = top - step;
  if(want < step*0.5 || bot - want > vh) want = top;
  want = want <= card.offsetHeight ? 0 : Math.max(0, want - 2);
  // 下の方の行は送り切れず(一覧の終わり)上の行が途中で切れるので、表の下に送り代を足して行の区切りで止める
  const treeEl = list.querySelector('.exf-tree');
  if(treeEl){
    treeEl.style.marginBottom = '';
    const max = list.scrollHeight - list.clientHeight;
    if(max <= 4) want = 0;   // 表が丸ごと入っている(行の高さは画面から決めるので、ふつうはこちら)
    else if(want > max) treeEl.style.marginBottom = `${Math.ceil(want - max)}px`;
  }
  list.scrollTop = want;
}
/* 行を「丸ごと出す/丸ごと隠す」だけにする(R1・R3。途中で切らない)。el の直接の子を上から見て、
   下端が avail を超えたらそこで打ち切り、それ以降(と、直前が見出しだけで中身が0行になった
   見出し)を.exf-row-hiddenで隠す。戻り値はそこまでの実際の高さ(px)。
   縦持ちで、JSが実測した高さをCSSのoverflow任せで切っていた行が字の途中で切れていた
   (批評指摘=工房の「体力 +10%→+12%」・「氷晶のかけら 3/8」)。ここで丸ごと単位に直す。 */
function _exfKeepRows(el, avail){
  if(!el) return 0;
  const kids = Array.from(el.children);
  kids.forEach(k=> k.classList.remove('exf-row-hidden'));
  if(!(avail > 0)){ kids.forEach(k=> k.classList.add('exf-row-hidden')); return 0; }
  let used = 0;
  for(let i=0;i<kids.length;i++){
    const b = kids[i].offsetTop + kids[i].offsetHeight;
    if(b <= avail + 0.5){ used = b; continue; }
    for(let j=i;j<kids.length;j++) kids[j].classList.add('exf-row-hidden');
    let p = i - 1;
    while(p >= 0 && kids[p].classList.contains('exf-sec-label')){
      kids[p].classList.add('exf-row-hidden');
      used = p > 0 ? kids[p-1].offsetTop + kids[p-1].offsetHeight : 0;
      p--;
    }
    return used;
  }
  return used;
}
/* 必要な素材(.exf-d-need)は行そのものを絶対に削らない(統括の指定)。削ってよいのは
   各行の下の「入手先」(.exf-src)だけ ―― 後ろの入手先から先に隠し、それでも入りきらなければ
   素材の行がはみ出してでも残す(素材が1つも見えない方が困る)。 */
function _exfKeepMatRows(need, avail){
  if(!need) return 0;
  const kids = Array.from(need.children);
  kids.forEach(k=> k.classList.remove('exf-row-hidden'));
  if(!kids.length) return 0;
  const bottom = ()=> kids.filter(k=> !k.classList.contains('exf-row-hidden'))
    .reduce((m, k)=> Math.max(m, k.offsetTop + k.offsetHeight), 0);
  /* 箱の下に余白(.exf-d-need の padding-bottom)を残して収める。行の高さぴったりだと、絵文字の字面が
     行の下へ1px出る分や、1〜2pxだけのはみ出しが「送れないのに切れている」形になった(layout_test) */
  avail -= parseFloat(getComputedStyle(need).paddingBottom) || 0;
  let h = bottom();
  if(!(avail > 0) || h <= avail + 0.5) return h;
  /* 入手先は後ろから1行ずつ丸ごと隠す(統括の指定: 入らない入手先の行は丸ごと出さない=行の途中で切らない)。
     以前は1件目を必ず残していたので、iPhone SE の縦持ちで素材の行が箱の下へ1〜2pxはみ出し、
     文字の下の縁が切れていた(layout_test の「文字が切れる」) */
  const srcs = kids.filter(k=> k.classList.contains('exf-src'));
  for(let i = srcs.length - 1; i >= 0; i--){
    srcs[i].classList.add('exf-row-hidden');
    h = bottom();
    if(h <= avail + 0.5) return h;
  }
  return h;   // それでも入らない: 素材の行(fromRow含む)は隠さずそのまま返す(箱が縦に送れる)
}
/* セット効果は下段のいちばん下に1行だけ(統括の指定)。効いている段があればそれを、
   無ければ次の段(あと何個で届くか)を出す。複数段の内訳は出さない */
// 段の目盛り(1つ=1段。色は要る素材の段=下位・上位・極位)
function exploreGearPips(key, gear){
  const max = exploreGearLvMax(key), lv = gear.owned.includes(key) ? gear.lv[key] || 1 : 0;
  if(max < 2 || !lv) return '';
  const col = (n)=>{ const c = EXPLORE_GEAR_LV_COST[n]; return EXPLORE_BANDS[c && c.apex ? 'apex' : c && c.high ? 'high' : 'low'].color; };
  return `<span class="exf-pips">${Array.from({ length:max }, (_, i)=> `<i class="${i < lv ? 'is-on' : ''}" style="--pc:${col(i + 1)}"></i>`).join('')}</span>`;
}
// 足りないボスの素材が出る依頼(いま受けられる物)。工房のボタンから受付へ飛ぶ
function exploreForgeQuestFor(rows){
  const h = loadExploreHunt();
  for(const r of rows) if(r.have < r.need){ const q = exploreQuestFor(r.key, h); if(q) return q; }
  return null;
}
function _exfSkillText(b){ const s = b.skill && EXPLORE_SKILLS[b.skill]; return s ? ` 「${s.name}」${s.text}` : ''; }
function _exfSetLineHtml(set, nIf){
  if(!set || !set.bonus || !set.bonus.length) return '';
  const active = set.bonus.filter(b=> nIf >= b.n).sort((a, b)=> b.n - a.n)[0];
  const next = !active ? set.bonus.filter(b=> nIf < b.n).sort((a, b)=> a.n - b.n)[0] : null;
  if(active){
    return `<div class="exf-d-set-line is-on"><span class="exf-d-set-tag">✔ ${set.name}${active.n}セット効果</span><b>${exploreGearFxText(active.fx, false)}${_exfSkillText(active)}</b></div>`;
  }
  if(next){
    return `<div class="exf-d-set-line"><span class="exf-d-set-tag">あと${next.n - nIf}つで${set.name}${next.n}セット</span><b>${exploreGearFxText(next.fx, false)}${_exfSkillText(next)}</b></div>`;
  }
  return '';
}
/* 詳細の下段(統括の指定=2列固定): 左=今の装備→これの比較、右=必要な素材+入手先。
   使える高さ(R1)を2列で共有し、行の途中では切らない。
   **削る順番(R3。統括の指定): ①入手先(後ろの行から丸ごと) ②セット効果(丸ごと) ③比較の3行目から**
   ―― 必要な素材の行そのものと、比較の上2行は何があっても消さない。
   ボタンは .exf-d-actions の margin-top:auto で下に付いたまま。 */
function exploreForgeSnapBody(){
  const det = document.getElementById('exploreForgeDetail');
  const stage = document.getElementById('exploreForgeDStage');
  const lower = document.getElementById('exploreForgeDLower');
  const body = document.getElementById('exploreForgeDBody');
  const need = document.getElementById('exploreForgeDNeed');
  const setLine = document.getElementById('exploreForgeDSet');
  const actions = document.getElementById('exploreForgeDActions');
  if(!det || !body || !lower) return;
  lower.style.height = '';
  if(setLine) setLine.classList.remove('exf-row-hidden');
  const csDet = getComputedStyle(det);
  // clientHeightはpadding込み(border-box)。flexの子が使える高さはpaddingの内側だけ(+6pxあふれた原因)
  const total = det.clientHeight - (parseFloat(csDet.paddingTop) || 0) - (parseFloat(csDet.paddingBottom) || 0);
  if(!(total > 0)) return;
  const gapPx = parseFloat(csDet.rowGap) || 0;
  const hasSet = !!(setLine && setLine.textContent.trim());
  const stageH = stage ? stage.offsetHeight : 0, actH = actions ? actions.offsetHeight : 0;
  const setH = hasSet ? setLine.offsetHeight : 0;
  /* **必要な素材(全行)と比較の上2行は何があっても消さない**(統括の指定)ので、
     まずセット効果を無い扱いで下段を確保し、実際に使った高さを測る。
     セット効果は、それでも余った分にだけ収める(入らなければ丸ごと省く=R3で一番先に諦める) */
  if(hasSet) setLine.classList.add('exf-row-hidden');
  const baseGaps = 1 + (actions ? 1 : 0);   // stage-lower / lower-actions
  let lowerAvail = Math.max(0, total - stageH - actH - gapPx*baseGaps);
  lower.style.height = `${lowerAvail}px`;
  const matH = _exfKeepMatRows(need, lowerAvail);
  const cmpH = _exfKeepRows(body, lowerAvail);
  const used = Math.max(matH, cmpH);
  const leftover = lowerAvail - used;
  if(hasSet && leftover >= setH + gapPx){
    setLine.classList.remove('exf-row-hidden');
    lowerAvail = Math.max(0, total - stageH - actH - setH - gapPx*(baseGaps + 1));
    lower.style.height = `${lowerAvail}px`;
    _exfKeepMatRows(need, lowerAvail);
    _exfKeepRows(body, lowerAvail);
  }
}
function closeExploreForge(){
  document.getElementById('exploreForgeOverlay').classList.add('hidden');
  stageReturn(document.getElementById('exploreForgeStage'));   // 借りた立体を返す(返さないとロビーのモンスターが消えたままになる)
  renderLobbyExplorePanel();
}
function renderExploreForge(){
  const gear = loadExploreGear();
  const stash = loadExploreStash();
  const keys = Object.keys(EXPLORE_GEAR);
  // 選択: 無ければ「作れる物 → 装着中 → 先頭」の順で最初の1つ
  if(!exploreForgeState.sel || !EXPLORE_GEAR[exploreForgeState.sel]){
    exploreForgeState.sel = keys.find(k=> exploreGearStateOf(k, gear, stash)==='craft')
      || keys.find(k=> exploreGearStateOf(k, gear, stash)==='equip') || keys.find(k=> !EXPLORE_GEAR[k].root) || null;
  }
  // ---- 装着スロット(押すとそこに着けている物を選ぶ) ----
  const slotsEl = document.getElementById('exploreForgeSlots');
  slotsEl.innerHTML = EXPLORE_GEAR_SLOTS.map(s=>{
    const k = gear.equip[s.id];
    return `<button class="exf-slot${k && k===exploreForgeState.sel ? ' active' : ''}" data-slot="${s.id}">`
      + `<span class="exf-slot-ico">${k ? exploreGearIconHtml(k, 'is-mini') : '<span class="exf-slot-empty">＋</span>'}</span>`
      + `<span class="exf-slot-label">${s.label}</span></button>`;
  }).join('');
  // ---- 効果の合計(セット効果込み。1行で、入らなければ「…」) ----
  const tot = exploreGearTotals(gear.equip);
  const fxTxt = exploreGearFxText(tot.fx);
  const setTxt = tot.sets.filter(s=> s.active.length).map(s=> `${EXPLORE_GEAR_SETS[s.set].name}${s.n}`).join(' ');
  document.getElementById('exploreForgeTotal').innerHTML = fxTxt
    ? `<span class="exf-total-label">探検での効果${setTxt ? `<em>セット ${setTxt}</em>` : ''}</span><span class="exf-total-val">${fxTxt}</span>`
    : '<span class="exf-total-label">装備なし</span><span class="exf-total-val is-empty">ボスの素材を持ち帰って作ろう</span>';
  // ---- 表: 行=セット(表の順)、列=部位。空きの升も並べる(何がまだ無いかが見える) ----
  const listEl = document.getElementById('exploreForgeList');
  const keepTop = listEl.scrollTop;
  const setIds = [];
  for(const k of keys){ const sId = EXPLORE_GEAR[k].set; if(!setIds.includes(sId)) setIds.push(sId); }
  let html = `<div class="exf-tree"><svg class="exf-lines" id="exploreForgeLines" aria-hidden="true"></svg>`
    + `<span class="exf-th"></span><span class="exf-th exf-th-gap"></span>`
    + EXPLORE_GEAR_SLOTS.map(s=> `<span class="exf-th">${s.label}</span>`).join('');
  for(const sId of setIds){
    const set = EXPLORE_GEAR_SETS[sId] || { name:sId, emblem:'', color:'#ccc' };
    const inSet = keys.filter(k=> EXPLORE_GEAR[k].set === sId && !EXPLORE_GEAR[k].root);
    const have = inSet.filter(k=> gear.owned.includes(k)).length;
    html += `<span class="exf-rowhead" style="--sc:${set.color}"><span class="exf-rh-emb">${set.emblem}</span>`
      + `<span class="exf-rh-name">${set.name}</span><span class="exf-rh-n">${have}/${inSet.length}</span></span><span class="exf-th-gap"></span>`;
    for(const s of EXPLORE_GEAR_SLOTS){
      const k = keys.find(x=> EXPLORE_GEAR[x].set === sId && EXPLORE_GEAR[x].slot === s.id);
      if(!k){ html += `<span class="exf-cell-empty">―</span>`; continue; }
      const g = EXPLORE_GEAR[k];
      const st = exploreGearStateOf(k, gear, stash);
      const rar = EXPLORE_RARITY[g.rarity] || EXPLORE_RARITY.common;
      html += `<button class="exf-card is-${st}${k===exploreForgeState.sel?' is-sel':''}" data-key="${k}" data-rar="${g.rarity}" style="--rc:${rar.color}">`
        + exploreGearIconHtml(k)
        + (exploreGearLvText(k, gear) ? `<span class="exf-clv${exploreGearUpCheck(k, gear, stash).ok ? ' is-can' : ''}">${exploreGearLvText(k, gear)}</span>` : '')
        + `<span class="exf-cname">${exploreGearShortName(k)}</span>`
        + `<span class="exf-cstate">${EXPLORE_GEAR_STATE_LABEL[st]}</span></button>`;
    }
  }
  html += `</div>`;
  const keepPad = (listEl.querySelector('.exf-tree') || { style:{} }).style.marginBottom || '';
  listEl.innerHTML = html;
  // 低い画面では升に字を2行入れず、名前だけにして絵を大きく見せる(状態は枠の色と角の印で分かる)
  document.getElementById('exploreForgeBox').classList.toggle('is-low', exploreLowScreen() || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vw')) * 100 < 1100);   // 幅の狭いタブレットも右の列が同じくらい細い
  const newTree = listEl.querySelector('.exf-tree');
  if(newTree) newTree.style.marginBottom = keepPad;   // 行の区切りで止めるための送り代(exploreForgeScrollToSel)を引き継ぐ
  listEl.scrollTop = keepTop;
  exploreForgeDrawLines();
  renderExploreForgeDetail(gear, stash);
}
/* 武器の派生の線(from)。同じ列の上下の升を、列の左のすき間で結ぶ(矢印は派生先へ)。
   持っている/作れる道は明るく、まだ届かない道は暗く引く */
function exploreForgeDrawLines(){
  const svg = document.getElementById('exploreForgeLines');
  const tree = svg && svg.parentNode;
  if(!svg || !tree) return;
  const W = tree.offsetWidth, H = tree.offsetHeight;
  svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const cell = (k)=> tree.querySelector(`.exf-card[data-key="${k}"]`);
  const gear = loadExploreGear();
  let out = '', lane = 0;
  for(const k of Object.keys(EXPLORE_GEAR)){
    const to = cell(k);
    if(!to) continue;
    exploreGearFromList(k).forEach((f)=>{
      const from = cell(f);
      if(!from) return;
      const lit = (EXPLORE_GEAR[f].root || gear.owned.includes(f));
      const x0 = from.offsetLeft, y0 = from.offsetTop + from.offsetHeight*0.5;
      const x1 = to.offsetLeft, y1 = to.offsetTop + to.offsetHeight*0.5;
      const gx = Math.min(x0, x1) - 4 - (lane % 3)*3;
      lane++;
      out += `<path d="M${x0} ${y0} H${gx} V${y1} H${x1 - 2}" class="exf-line${lit ? ' is-lit' : ''}"/>`
        + `<path d="M${x1 - 1} ${y1} l-5 -3.5 v7 z" class="exf-arrow${lit ? ' is-lit' : ''}"/>`;
    });
  }
  svg.innerHTML = out;
}
function renderExploreForgeDetail(gear, stash){
  const key = exploreForgeState.sel;
  const g = EXPLORE_GEAR[key];
  const stage = document.getElementById('exploreForgeDStage');
  const body = document.getElementById('exploreForgeDBody');
  const btn = document.getElementById('exploreForgeActBtn');
  if(!g){ stage.innerHTML = ''; body.innerHTML = ''; btn.disabled = true; return; }
  const rar = EXPLORE_RARITY[g.rarity] || EXPLORE_RARITY.common;
  const set = EXPLORE_GEAR_SETS[g.set] || { name:'', bonus:[] };
  const slot = EXPLORE_GEAR_SLOTS.find(s=> s.id===g.slot);
  const st = exploreGearStateOf(key, gear, stash);
  const det = document.getElementById('exploreForgeDetail');
  det.style.setProperty('--rc', rar.color);
  det.style.setProperty('--sc', set.color || rar.color);
  det.dataset.rar = g.rarity;
  // ---- 見た目の欄(大きな絵・名前・レア度・派生元) ----
  const from = exploreGearFromList(key);
  // 着けたときの姿: 自分のモンスターに、着けた後にいちばん多いセットの色の光と足元の輪(フィールドと同じ見せ方)
  const wearSet = exploreGearMainSet({ ...gear.equip, [g.slot]: key });
  const wearDef = wearSet ? EXPLORE_GEAR_SETS[wearSet.set] : null;
  const heroEl = document.getElementById('exploreForgeStage');
  heroEl.classList.toggle('is-lit', !!(wearSet && wearSet.active));
  heroEl.style.setProperty('--wc', wearDef ? wearDef.color : set.color || rar.color);
  document.getElementById('exploreForgeCap').innerHTML = `<b>${st==='equip' ? '着けている姿' : '着けた姿'}</b>`
    + (wearDef ? `<span>${wearDef.emblem} ${wearDef.name} ${wearSet.n}部位</span>` : '');
  stage.innerHTML = `<span class="exf-stage-art">${exploreGearIconHtml(key, 'is-stage')}</span>`
    + `<span class="exf-stage-text"><span class="exf-d-name">${g.name}${exploreGearLvText(key, gear) ? `<em class="exf-d-lv">${exploreGearLvText(key, gear)}</em>` : ''}</span>`
    + `<span class="exf-d-meta"><span class="exf-d-rar">${rar.label}</span><span class="exf-d-meta-to">${set.name}セット・${slot ? slot.label : ''}${g.shape ? (g.shape==='bow' ? '・弓' : '・銃') : ''}</span></span>`
    + (from.length ? `<span class="exf-d-from">派生元 ${from.map(f=> EXPLORE_GEAR[f].name).join(' / ')}</span>` : '')
    + `<span class="exf-d-state is-${st}">${EXPLORE_GEAR_STATE_LABEL[st]}</span>${exploreGearPips(key, gear)}</span>${exploreJewelBtnHtml(key, gear)}`;
  renderForgeJewels(key, gear);
  if(game && game.selectedElement) exploreRenderWornFigure(document.getElementById('exploreForgeFig'), game.selectedElement, { ...gear.equip, [g.slot]: key }, { padX:0.02, top:0.145, bottom:0.10, stage:{ yaw: g.slot === 'weapon' ? 2.55 : -0.42, turn: g.slot === 'weapon' ? 0.2 : 0.35 } });   // 武器は背中に背負うので後ろから見せる
  const needEl = document.getElementById('exploreForgeDNeed');
  const setLineEl = document.getElementById('exploreForgeDSet');
  if(g.root){
    body.innerHTML = `<div class="exf-note">${g.note || ''}</div>`;
    if(needEl) needEl.innerHTML = '';
    if(setLineEl) setLineEl.innerHTML = '';
    document.getElementById('exploreForgeUpBtn').classList.add('hidden');
    document.getElementById('exploreForgeGoalBtn').classList.add('hidden');
    btn.className = 'exf-act-btn is-root'; btn.disabled = true; btn.textContent = '補給箱で拾う';
    exploreForgeSnapBody();
    return;
  }
  // ---- 今の装備 → これ(同じ部位)。着けた後の合計 ----
  const cur = gear.equip[g.slot] && gear.equip[g.slot] !== key ? EXPLORE_GEAR[gear.equip[g.slot]] : null;
  /* 着けている物は「今の段 → 次の段」、着けていない物は「今の装備 → これ」を比べる */
  const up = exploreGearUpCheck(key, gear, stash), has = st==='equip' || st==='owned', upCmp = st==='equip' && !!up.cost;
  const fxB = upCmp ? exploreGearFxAt(key, up.lv + 1) : exploreGearFxAt(key, gear.lv[key]);
  const fxA = upCmp ? exploreGearFxAt(key, up.lv) : cur ? exploreGearFxAt(gear.equip[g.slot], gear.lv[gear.equip[g.slot]]) : {};
  const statKeys = Object.keys(EXPLORE_GEAR_STATS).filter(s=> fxA[s] || fxB[s]);
  const cmpRows = statKeys.map(s=>{
    const a = fxA[s] || 0, b = fxB[s] || 0;
    return `<div class="exf-cmp"><span>${EXPLORE_GEAR_STATS[s].short}</span><span class="exf-cmp-v">${exploreFmtPct(a)}<i class="exf-arr">→</i><b>${exploreFmtPct(b)}</b></span>${exploreDeltaHtml(s, b - a)}</div>`;
  }).join('');
  const now = exploreGearTotals(gear.equip).fx;
  const after = exploreGearTotals({ ...gear.equip, [g.slot]: key }).fx;
  const totKeys = Object.keys(EXPLORE_GEAR_STATS).filter(s=> Math.round((now[s]||0)*100) !== Math.round((after[s]||0)*100));
  const totRows = totKeys.length ? totKeys.map(s=>
      `<div class="exf-cmp"><span>${EXPLORE_GEAR_STATS[s].short}</span><span class="exf-cmp-v">${exploreFmtPct(now[s])}<i class="exf-arr">→</i><b>${exploreFmtPct(after[s])}</b></span>${exploreDeltaHtml(s, (after[s]||0) - (now[s]||0))}</div>`).join('')
    : `<div class="exf-note">${st==='equip' ? '着けています。合計: ' + (exploreGearFxText(now) || 'なし') : '合計は変わりません'}</div>`;
  /* ---- 必要な素材(手持ち/必要)。足りない物は入手先を添える ----
     「足りない物だけ・1行のチップ」に絞ったら、素材そのものが1行も出ない(全部隠れる)
     不具合になった(批評指摘=forge_port/forge_weapon_port)。**削る順番はここが最優先**
     (exploreForgeSnapBody)なので、全素材を丸ごと出してよい。入手先はここが縦持ちで
     いちばん重い部分なので、足りない物だけに絞る(足りている物は表の「作れる!」で分かる)。 */
  const chk = exploreGearCraftCheck(key, stash, gear);
  const matRows = (has ? up.rows : chk.rows).map(r=>{
    const m = EXPLORE_MATERIALS[r.key];
    const mr = EXPLORE_RARITY[m.rarity] || EXPLORE_RARITY.common;
    // 入手先は1件だけ(2件目以降はR3で真っ先に落ちる場所なので、はじめから出さない=常に1件は残る)
    const src = r.have < r.need ? exploreMaterialSources(r.key, 1) : [];
    return `<div class="exf-matrow${r.have>=r.need?' is-ok':' is-short'}" style="--mc:${mr.color}">`
      + `<span class="exf-mat-ico">${exploreItemPic(r.key)}</span><span class="exf-mat-name">${m.name}</span>`
      + `<span class="exf-mat-n"><b>${r.have}</b>/${r.need}</span></div>`
      + (src.length ? `<div class="exf-src">入手: ${src.join(' / ')}</div>` : '');
  }).join('');
  // 派生元は「まだ持っていない(✖)」ときだけ出す(揃っている✔は縦持ちの限られた場所を素材の行に譲る)
  const fromRow = (from.length && !chk.fromOk) ? `<div class="exf-matrow is-short" style="--mc:#ffd35a"><span class="exf-mat-ico">🏹</span>`
    + `<span class="exf-mat-name">派生元(${from.map(f=> exploreGearShortName(f)).join('か')})</span><span class="exf-mat-n"><b>✖</b></span></div>` : '';
  // セット効果(着けたら何個になるかで、効く段が変わる)。下段の一番下に1行だけ(統括の指定)
  const eq = { ...gear.equip, [g.slot]: key };
  const nIf = EXPLORE_GEAR_SLOTS.filter(s=> EXPLORE_GEAR[eq[s.id]] && EXPLORE_GEAR[eq[s.id]].set===g.set).length;
  const goldRow = has && up.cost ? `<div class="exf-matrow${up.goldOk ? ' is-ok' : ' is-short'}" style="--mc:#ffd35a"><span class="exf-mat-ico">🪙</span><span class="exf-mat-name">ゴールド</span><span class="exf-mat-n"><b>${up.gold.toLocaleString()}</b></span></div>` : '';
  const needMats = !has || !!up.cost;
  // 左列=比較(今の装備→これ・着けた後の合計)。右列=必要な素材+入手先(統括の指定=下段2列)
  const cmpHtml = `<div class="exf-sec-label">${upCmp ? `強化 Lv${up.lv} → Lv${up.lv + 1}` : cur ? `今の装備(${exploreGearShortName(gear.equip[g.slot])}) → これ` : '今の装備(空き) → これ'}</div>${cmpRows}`
    + `<div class="exf-sec-label">着けた後の探検での合計</div>${totRows}`;
  const matHtml = needMats ? `<div class="exf-sec-label${st==='lack' ? ' is-short' : ''}">${has ? `Lv${up.lv + 1}への強化に必要` : st==='lack' ? '足りない素材と入手先' : '必要な素材(手持ち/必要)'}</div>${fromRow}${matRows}${goldRow}` : has && up.max > 1 ? '<div class="exf-note">これ以上は強化できません</div>' : '';
  if(needEl) needEl.innerHTML = matHtml;
  body.innerHTML = cmpHtml;
  if(setLineEl) setLineEl.innerHTML = _exfSetLineHtml(set, nIf);
  btn.className = 'exf-act-btn is-' + st;
  btn.disabled = (st==='lack') || exploreForgeState.busy;
  btn.textContent = st==='craft' ? '⚒️ 作る' : st==='lack' ? (chk.fromOk ? '素材が足りません' : '派生元の武器が必要') : st==='owned' ? '装着する' : '外す';
  /* もう1つのボタン: 強化できる→強化 / 素材が足りず、出る依頼を受けられる→その依頼へ(作る前の装備も同じ) */
  const ub = document.getElementById('exploreForgeUpBtn'), gb = document.getElementById('exploreForgeGoalBtn');
  const wantUp = has && !!up.cost, qGo = wantUp && !up.ok ? exploreForgeQuestFor(up.rows) : st==='lack' ? exploreForgeQuestFor(chk.rows) : null;
  ub.classList.toggle('hidden', !(wantUp || qGo));
  ub.classList.toggle('is-go', !!qGo);
  ub.dataset.q = qGo ? qGo.id : '';
  ub.disabled = !qGo && !up.ok || exploreForgeState.busy;
  ub.textContent = qGo ? `★${qGo.star}の依頼へ` : up.ok ? `Lv${up.lv + 1}へ強化` : up.goldOk ? '強化の素材不足' : 'ゴールド不足';
  btn.classList.toggle('is-sub', wantUp);
  btn.classList.toggle('hidden', st==='lack' && !!qGo);
  const isGoal = loadExploreGoal() === key;
  gb.classList.toggle('hidden', has && !up.cost);
  gb.classList.toggle('is-on', isGoal);
  exploreForgeSnapBody();
}
// 作る → 演出 → 「装備する / あとで」を選ぶ(保存は演出の前に済ませる。途中で閉じても作った物は消えない)
function exploreForgeCraft(key){
  if(exploreForgeState.busy) return;
  const before = exploreGearTotals(loadExploreGear().equip).fx;
  const readyOf = ()=>{ const gg = loadExploreGear(), ss = loadExploreStash(); return Object.keys(EXPLORE_GEAR).filter(k=> exploreGearStateOf(k, gg, ss)==='craft'); };
  const ready0 = readyOf();
  if(!exploreCraftGear(key)){ pushToast('素材が足りません'); renderExploreForge(); return; }
  // これを作ったことで新しく作れるようになった物(武器の派生など)
  const newly = readyOf().filter(k=> k !== key && !ready0.includes(k));
  exploreForgeState.busy = true;
  renderExploreForge();
  playExploreForgeFx(key, before, newly, (equip)=>{
    exploreForgeState.busy = false;
    if(equip){ exploreEquipGear(key); playSe('train'); }
    renderExploreForge();
  });
}
/* 完成の演出(槌で3回打つ → 火花 → 光って完成 → 合計の変化と「装備する/あとで」)。
   時刻は style.css のキーフレームと同じ値(EXPLORE_FORGE_FX_*。直すときは両方)。素材を1つも使わないCSSアニメーション */
const EXPLORE_FORGE_FX_REVEAL = 1.45;   // 光って完成が出る秒(CSS の exfFlash / exfPop の delay と同じ)
const EXPLORE_FORGE_FX_CHOICE = 2.05;   // 「装備する/あとで」が押せるようになる秒(CSS の exfChoiceIn の delay と同じ)
let exploreForgeFxTimers = [];
function playExploreForgeFx(key, before, newly, onEnd){
  const fx = document.getElementById('exploreForgeFx');
  const g = EXPLORE_GEAR[key];
  if(!fx || !g){ if(onEnd) onEnd(false); return; }
  exploreForgeFxTimers.forEach(t=> clearTimeout(t)); exploreForgeFxTimers = [];
  const rar = EXPLORE_RARITY[g.rarity] || EXPLORE_RARITY.common;
  fx.style.setProperty('--rc', rar.color);
  fx.dataset.rar = g.rarity;
  // 火花は1粒ずつ飛ぶ向き・距離・大きさを乱す(3回打つのでそれぞれに)
  let sparks = '';
  for(let hit=0; hit<3; hit++){
    for(let i=0;i<14;i++){
      const a = -Math.PI*(0.08 + 0.84*Math.random()), d = 50 + Math.random()*110;
      sparks += `<i class="exf-spark" style="--dx:${(Math.cos(a)*d).toFixed(1)}px;--dy:${(Math.sin(a)*d).toFixed(1)}px;`
        + `--sd:${(0.18 + hit*0.45).toFixed(2)}s;--ss:${(0.6 + Math.random()*0.9).toFixed(2)}"></i>`;
    }
  }
  // 着けたら合計がどう変わるか(同じ部位に今ある物と入れ替えた場合)。差は大きな ▲▼ の数字で
  const gear = loadExploreGear();
  const eqAfter = { ...gear.equip, [g.slot]: key };
  const after = exploreGearTotals(eqAfter).fx;
  const chgKeys = Object.keys(EXPLORE_GEAR_STATS).filter(s=> Math.round((before[s]||0)*100) !== Math.round((after[s]||0)*100));
  const deltas = chgKeys.map(s=>{
    const d = Math.round(((after[s]||0) - (before[s]||0))*100);
    const good = EXPLORE_GEAR_STATS[s].lowerIsBetter ? d < 0 : d > 0;
    return `<div class="exf-fx-drow"><span class="exf-fx-dlabel">${EXPLORE_GEAR_STATS[s].label}</span>`
      + `<span class="exf-fx-dval">${exploreFmtPct(before[s])} → <b>${exploreFmtPct(after[s])}</b></span>`
      + `<span class="exf-fx-dbig ${good ? 'is-up' : 'is-down'}">${good ? '▲' : '▼'}${Math.abs(d)}</span></div>`;
  }).join('');
  const wearSet = exploreGearMainSet(eqAfter);
  const wearDef = wearSet ? EXPLORE_GEAR_SETS[wearSet.set] : null;
  const newHtml = (newly && newly.length) ? `<div class="exf-fx-new"><span class="exf-fx-newlabel">🔓 新しく作れるようになった</span><span class="exf-fx-newlist">${
      newly.slice(0, 3).map(k=> `<span class="exf-fx-newitem">${exploreGearIconHtml(k, 'is-mini')}<span>${EXPLORE_GEAR[k].name}</span></span>`).join('')}${newly.length > 3 ? `<span class="exf-fx-newmore">ほか${newly.length - 3}</span>` : ''}</span></div>` : '';
  fx.innerHTML = `<div class="exf-fx-bg"></div>`
    + `<div class="exf-fx-anvil"><span class="exf-fx-hammer">🔨</span><span class="exf-fx-glow"></span>${sparks}</div>`
    + `<div class="exf-fx-flash"></div>`
    + `<div class="exf-fx-reveal">`
    +   `<div class="exf-fx-figwrap" style="--sc:${wearDef ? wearDef.color : rar.color}"><div class="exf-fx-rays"></div>`
    +     `<canvas class="exf-fx-fig" id="exploreForgeFxFig"></canvas><span class="exf-fx-figcap">着けた姿</span></div>`
    +   `<div class="exf-fx-info">`
    +     `<div class="exf-fx-headrow"><span class="exf-fx-item">${exploreGearIconHtml(key, 'is-fx')}</span>`
    +       `<span class="exf-fx-text"><span class="exf-fx-done">完成！</span><span class="exf-fx-name">${g.name}</span><span class="exf-fx-rar">${rar.label}</span></span></div>`
    +     (deltas ? `<div class="exf-fx-deltas"><span class="exf-fx-dhead">着けると</span>${deltas}</div>` : '')
    +     newHtml
    +   `</div>`
    + `</div>`
    + `<div class="exf-fx-choice"><button class="exf-fx-later" data-act="later">あとで</button>`
    + `<button class="exf-fx-equip" data-act="equip">装備する</button></div>`;
  fx.classList.remove('hidden');
  const selEl = (game && game.selectedElement) || 'fire';
  // top は頭の装備(兜)がてっぺんから切れないだけの余白を残す(批評指摘=forge_choice_portで切れた。工房詳細の着けた姿と同じ値)
  exploreRenderWornFigure(document.getElementById('exploreForgeFxFig'), selEl, eqAfter, { padX:0.04, top:0.16, bottom:0.04 });
  [0.18, 0.63, 1.08].forEach(t=> exploreForgeFxTimers.push(setTimeout(()=> playSe('expForgeHit'), t*1000)));
  exploreForgeFxTimers.push(setTimeout(()=> playSe(g.rarity==='legendary' ? 'expLootLegend' : 'expForgeDone'), EXPLORE_FORGE_FX_REVEAL*1000));
  let done = false;
  fx.onclick = (e)=>{
    const b = e.target instanceof Element && e.target.closest('button[data-act]');
    if(!b || done) return;
    done = true;
    exploreForgeFxTimers.forEach(t=> clearTimeout(t)); exploreForgeFxTimers = [];
    fx.classList.add('hidden'); fx.innerHTML = ''; fx.onclick = null;
    if(onEnd) onEnd(b.dataset.act === 'equip');
  };
}
document.getElementById('exploreForgeCloseBtn').addEventListener('click', closeExploreForge);
document.getElementById('openForgeBtn').addEventListener('click', openExploreForge);
document.getElementById('exploreForgeOpenBtn').addEventListener('click', ()=>{
  lobbyCloseOverlay('modePickOverlay');
  openExploreForge();
});
document.getElementById('exploreHuntOpenBtn').addEventListener('click', ()=>{ lobbyCloseOverlay('modePickOverlay'); openExploreHunt('quest'); });
document.getElementById('exploreForgeSlots').addEventListener('click', (e)=>{
  const b = e.target instanceof Element && e.target.closest('.exf-slot');
  if(!b) return;
  // スロットを押したら、そこに着けている物を選ぶ(着けていなければその部位の最初の装備)
  const gear = loadExploreGear();
  const k = gear.equip[b.dataset.slot] || Object.keys(EXPLORE_GEAR).find(x=> EXPLORE_GEAR[x].slot === b.dataset.slot && !EXPLORE_GEAR[x].root);
  if(k) exploreForgeState.sel = k;
  renderExploreForge();
  exploreForgeScrollToSel(false);
  const d = document.getElementById('exploreForgeDBody');
  if(d) d.scrollTop = 0;
});
document.getElementById('exploreForgeList').addEventListener('click', (e)=>{
  const b = e.target instanceof Element && e.target.closest('.exf-card');
  if(!b || !EXPLORE_GEAR[b.dataset.key]) return;
  exploreForgeState.sel = b.dataset.key;
  renderExploreForge();
  const d = document.getElementById('exploreForgeDBody');
  if(d) d.scrollTop = 0;
});
document.getElementById('exploreForgeGoalBtn').addEventListener('click', ()=>{
  const key = exploreForgeState.sel, on = loadExploreGoal() !== key;
  saveExploreGoal(on ? key : null);
  pushToast(on ? `目標: ${EXPLORE_GEAR[key].name}。素材が出る依頼に◎が付きます` : '目標を外しました');
  renderExploreForge();
});
document.getElementById('exploreForgeUpBtn').addEventListener('click', (e)=>{
  const key = exploreForgeState.sel, q = e.currentTarget.dataset.q;
  if(exploreForgeState.busy) return;
  if(q){ closeExploreForge(); exploreHuntView.sel = q; openExploreHunt('quest'); return; }
  const lv0 = loadExploreGear().lv[key] || 1;
  if(!exploreUpgradeGear(key)) return;
  exploreForgeState.busy = true;
  if(typeof updateAccountBar==='function') updateAccountBar();
  playExploreUpFx(key, lv0, ()=>{ exploreForgeState.busy = false; renderExploreForge(); });
});
/* 強化の演出(詳細の欄に重ねる・約1.5秒): 槌で2回 → 光って「Lv n」と伸びた数字。押せばすぐ終わる */
const EXPLORE_UP_FX_MS = 1700, EXPLORE_UP_FX_REVEAL = 0.62;   // 秒は style.css の .exf-up-* の delay と同じ
function playExploreUpFx(key, lv0, onEnd){
  const box = document.getElementById('exploreForgeDetail'), a = exploreGearFxAt(key, lv0), b = exploreGearFxAt(key, lv0 + 1), top = lv0 + 1 === exploreGearLvMax(key);
  const el = document.createElement('div');
  el.className = 'exf-up-fx' + (top ? ' is-top' : '');
  const sparks = Array.from({ length:26 }, (_, i)=>{ const r = -Math.PI*(0.05 + 0.9*Math.random()), d = 40 + Math.random()*110;
    return `<i class="exf-spark" style="--dx:${(Math.cos(r)*d).toFixed(0)}px;--dy:${(Math.sin(r)*d).toFixed(0)}px;--sd:${(i % 2 ? 0.12 : 0.42).toFixed(2)}s;--ss:${(0.7 + Math.random()).toFixed(2)}"></i>`; }).join('');
  el.innerHTML = `<div class="exf-up-anvil"><span class="exf-up-art">${exploreGearIconHtml(key, 'is-stage')}</span>${sparks}</div>`
    + `<div class="exf-up-text"><b><small>Lv</small>${lv0 + 1}</b>${top ? '<em>最高の段に到達</em>' : ''}`
    + Object.keys(EXPLORE_GEAR_STATS).filter(s=> Math.round((a[s] || 0)*1000) !== Math.round((b[s] || 0)*1000))
        .map(s=> `<span>${EXPLORE_GEAR_STATS[s].label} ${exploreFmtPct(a[s] || 0)} → <i>${exploreFmtPct(b[s])}</i></span>`).join('') + `</div>`;
  box.appendChild(el);
  const T = [setTimeout(()=> playSe('expForgeHit'), 120), setTimeout(()=> playSe('expForgeHit'), 420),
             setTimeout(()=> playSe(top ? 'expLootLegend' : 'expForgeDone'), EXPLORE_UP_FX_REVEAL*1000)];
  const end = ()=>{ if(!el.isConnected) return; T.forEach(clearTimeout); el.remove(); onEnd(); };
  T.push(setTimeout(end, top ? EXPLORE_UP_FX_MS + 900 : EXPLORE_UP_FX_MS));
  el.addEventListener('click', end);
}
document.getElementById('exploreForgeActBtn').addEventListener('click', ()=>{
  const key = exploreForgeState.sel;
  const g = EXPLORE_GEAR[key];
  if(!g || exploreForgeState.busy) return;
  const st = exploreGearStateOf(key, loadExploreGear(), loadExploreStash());
  if(st==='craft') exploreForgeCraft(key);
  else if(st==='owned'){ exploreEquipGear(key); playSe('train'); renderExploreForge(); }
  else if(st==='equip'){ exploreUnequipSlot(g.slot); renderExploreForge(); }
});

function exitShootingRange(){
  game.started = false;
  game.trainingRange = false;
  game.over = false;
  joinInProgress = false;
  // 訓練場は常にソロ扱いで netState を潰しているので、戻るときにロビーの選択へ戻す
  syncNetStateToLobbyMode();
  if(typeof setAutoRun==='function') setAutoRun(false);
  if(window.__aramonReal3D) window.__aramonReal3D.setActive(false);
  if(window.__aramonFxGl) window.__aramonFxGl.setActive(false);
  document.getElementById('rangeBar').classList.add('hidden');
  document.getElementById('rangeHint').classList.add('hidden');
  document.getElementById('hud').classList.remove('range-mode');
  lobbyCloseOverlay('settingsOverlay');
  document.getElementById('startScreen').classList.remove('hidden');
  bgmSetTrack('title');
}
// 訓練場でモンスターを切り替える。その場の位置を保ったまま作り直す
function rangeApplyMonsterChange(){
  if(!game.trainingRange || !player) return;
  const idx = entities.indexOf(player);
  const keepX = player.x, keepY = player.y, keepFacing = player.facingAngle;
  // 飛んでいる自分の弾は持ち主が入れ替わると自分自身に当たりうるので、まとめて消す
  projectiles.length = 0; areaEffects.length = 0; pendingAoeCasts.length = 0;
  const np = createMonster(game.selectedElement, true, rangePlayerName(), { spawnPoint:{x:keepX, y:keepY} });
  np.facingAngle = keepFacing;
  if(idx>=0) entities[idx] = np; else entities.push(np);
  player = np;
  applyMastermonToPlayer();
  player.moveTierUnlocked = 3;
  player.moveTierSelected = 1;
  updateCamera();
}
let joinInProgress = false;
/* ===== 通信できるかどうかの見せ方(F-8 / F-9) =====
   判定の材料は network.js の __aramonNetOnline() / __aramonNetReady() だけを見る
   (同じ判定を2か所に書かない)。**ここでは disabled にしない** ――
   disabled だと click が発火せず「押しても何も起きない」になるので、
   見た目だけ沈ませ(is-net-blocked)、押されたら理由をトーストで返す。 */
const NET_READY_GRACE_MS = 8000;   // 起動直後は firebase.js の読み込み待ち。すぐ「通信できない」と決めつけない
const netUiGraceUntil = Date.now() + NET_READY_GRACE_MS;
function netBlockedReason(){
  const online = (typeof window.__aramonNetOnline==='function') ? window.__aramonNetOnline() : true;
  if(!online) return 'オフラインです。電波の届く場所でもう一度お試しください';
  const ready = (typeof window.__aramonNetReady==='function')
    ? window.__aramonNetReady() : !!window.__aramonListOpenRooms;
  if(!ready && Date.now() > netUiGraceUntil) return '通信の準備ができていません。しばらくしてからお試しください';
  return null;
}
function refreshNetUiState(){
  const reason = netBlockedReason();
  for(const id of ['createRoomBtn','findRoomBtn']){
    const el = document.getElementById(id);
    if(el) el.classList.toggle('is-net-blocked', !!reason);
  }
  // ヘッダーの帯。通信できるときは消える(常設の項目ではないので名前の幅を取らない)
  const chip = document.getElementById('netOfflineChip');
  if(chip){
    const online = (typeof window.__aramonNetOnline==='function') ? window.__aramonNetOnline() : true;
    if(reason) chip.textContent = online ? '📡 通信できません' : '📡 オフライン';
    chip.classList.toggle('hidden', !reason);
  }
}
// モンスター(またはマスモン)が選択されていない状態では、ソロの「バトルに参加する」だけでなく
// マルチプレイの「部屋を作る」「部屋を探す」もクリックできないようにする
// (未選択のままマルチプレイに入れてしまう不具合の修正)
function updatePlayButtonsEnabled(){
  const enabled = !!game.selectedElement;
  document.getElementById('joinBtn').disabled = !enabled;
  document.getElementById('openRangeBtn').disabled = !enabled; // 射撃訓練場もモンスター選択が要る
  document.getElementById('createRoomBtn').disabled = !enabled;
  document.getElementById('findRoomBtn').disabled = !enabled;
  document.getElementById('pickMonsterNotice').classList.toggle('hidden', enabled);
  refreshNetUiState();   // 通信の状態はここを通るたびに見直す(押す直前には必ず通る)
}
document.getElementById('joinBtn').addEventListener('click', ()=>{
  if(joinInProgress) return;
  joinInProgress = true;
  document.getElementById('joinBtn').disabled = true;
  requestFullscreenSafe();
  requestOrientationLockSafe();
  // 探検モードは同じボタンから探検へ出発する(explore.js)
  // (先に受付を開いて依頼を選ぶ。出発は explore_hunt_ui.js の exploreHuntGo)
  if(lobbyMode==='explore'){ joinInProgress = false; document.getElementById('joinBtn').disabled = false; openExploreHunt('quest'); return; }
  // バトル開始(部屋を使わない入口)。30人バトロワの個人戦専用(チーム戦のソロ出撃は廃止・2026-08-19)
  startGame();
});
document.getElementById('openRangeBtn').addEventListener('click', ()=>{
  if(joinInProgress) return;
  if(!game.selectedElement){ pushToast('先にモンスターを選択してください'); return; }
  requestFullscreenSafe();
  requestOrientationLockSafe();
  startShootingRange();
});
// 訓練場の操作バー
document.getElementById('rangeExitBtn').addEventListener('click', exitShootingRange);
document.getElementById('rangeLookBtn').addEventListener('click', openLookSettings);
document.getElementById('rangeMonsterBtn').addEventListener('click', ()=>{
  // ロビーと同じ「マスモン / モンスター」の選択。閉じたときの戻り先は game.trainingRange で分岐する
  lobbyOpenOverlay('monsterPickOverlay');
});
document.getElementById('createRoomBtn').addEventListener('click', ()=>{
  if(joinInProgress) return;
  if(!game.selectedElement){ pushToast('先にモンスターを選択してください'); return; }
  // 沈んでいる理由を必ず言う(disabledにすると何も起きず理由が分からない)
  const blocked = netBlockedReason();
  if(blocked){ pushToast(blocked); return; }
  joinInProgress = true;
  requestFullscreenSafe();
  requestOrientationLockSafe();
  createRoomFlow();
});
document.getElementById('findRoomBtn').addEventListener('click', ()=>{
  if(joinInProgress) return;
  if(!game.selectedElement){ pushToast('先にモンスターを選択してください'); return; }
  const blocked = netBlockedReason();
  if(blocked){ pushToast(blocked); return; }
  joinInProgress = true;
  requestFullscreenSafe();
  requestOrientationLockSafe();
  openFindRoomScreen();
});
document.getElementById('roomListRefreshBtn').addEventListener('click', ()=>{
  roomListSig = '';                 // 手で押したときは必ず作り直す
  refreshRoomList();
  // 押した直後にまた自動更新が走らないよう、間隔を数え直す(止めてから掛け直す)
  stopRoomListAutoRefresh();
  startRoomListAutoRefresh();
});
document.getElementById('roomListAutoJoinBtn').addEventListener('click', ()=>{ autoJoinOpenRoom(); });
/* 一覧に指が触れた時刻を覚えておく(自動更新が押す直前に行を入れ替えないため)。
   行ごとではなく枠に1回だけ付ける(行は描き直すたびに作り直されるので付け直しが要らない)。 */
(function(){
  const listEl = document.getElementById('roomListItems');
  if(!listEl) return;
  const mark = ()=>{ roomListTouchAt = Date.now(); };
  listEl.addEventListener('pointerdown', mark, { passive:true });
  listEl.addEventListener('touchstart', mark, { passive:true });
})();
document.getElementById('roomListCancelBtn').addEventListener('click', ()=>{
  joinInProgress = false;
  stopRoomListAutoRefresh();   // 【必須】閉じたら必ず止める(試合中に通信し続けない)
  document.getElementById('roomListScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
  updatePlayButtonsEnabled();
});

/* =====================================================================
   決着演出(リザルト画面の手前に挟む3秒のアニメーション)
   勝利=使用モンスターがこちらを向いて飛び跳ねる / 敗北=横に倒れる。

   showResult() は「演出を出してから本来のリザルトへ進む」だけの薄いラッパーにしてある。
   結果画面へ入る経路は5か所(自分の勝利・自分の敗退・ホスト観戦の終了・matchEnd受信)
   あるので、ここ1か所に寄せておけばどの経路でも必ず同じ演出が入る。
   ===================================================================== */
const MATCH_FINISH_ANIM_MS = 3000;
// 演出中は試合を止める。時刻で持つのは、万一 showResultNow まで進めなかった場合でも
// 3秒後に必ず自動で解除され、操作不能のまま固まらないようにするため(保険)。
let matchFinishFreezeUntil = 0;
let matchFinishTimer = 0;
function matchFinishFreezeActive(){ return performance.now() < matchFinishFreezeUntil; }
/* 次の試合を始めるときは、前の試合の演出を必ず畳む。**待ちに入れたタイマーも消す。**
   残っていると、新しい試合の最中に前の試合のリザルトへ落ちる
   (2026-08-24 実機報告「もう一度の次の試合で前の勝利演出が流れて終わる」の防波堤)。 */
function resetMatchFinishAnim(){
  if(matchFinishTimer){ clearTimeout(matchFinishTimer); matchFinishTimer = 0; }
  matchFinishFreezeUntil = 0;
  const ov = document.getElementById('matchFinishOverlay');
  if(ov) ov.className = 'hidden';
  const host = document.getElementById('matchFinishMonster');
  if(host){ if(typeof stageReturn==='function') stageReturn(host); host.innerHTML = ''; }
  document.body.classList.remove('cine-win', 'cine-lose');
}
// 演出に出す「こちらを向いた姿」。装備スキン(SSR/色スキン)があればその見た目にする
function matchFinishMonsterImgTag(){
  const ent = (typeof player!=='undefined') ? player : null;
  const skinId = (ent && typeof entitySkinId==='function') ? entitySkinId(ent) : null;
  if(skinId && typeof skinnedIconDataUrl==='function'){
    const url = skinnedIconDataUrl(skinId);
    if(url) return `<img src="${url}" alt="">`;
  }
  const key = (ent && ent.element) || game.selectedElement;
  if(!key || !ELEMENTS[key]) return '';
  return equippedIconImgTag(key, ELEMENTS[key].label);
}
function showResult(isWin, placement){
  if(game.over || matchFinishFreezeActive()) return;   // 二重起動を防ぐ
  // 倒れたときの「観戦する / リザルトへ」を開いたままなら閉じる(演出とリザルトの上に残さない)
  if(typeof closeDownChoiceIfOpen==='function') closeDownChoiceIfOpen();
  const ov = document.getElementById('matchFinishOverlay');
  const host = document.getElementById('matchFinishMonster');
  const label = document.getElementById('matchFinishText');
  if(!ov || !host || !label){ showResultNow(isWin, placement); return; }
  matchFinishFreezeUntil = performance.now() + MATCH_FINISH_ANIM_MS;
  if(typeof setAutoRun==='function') setAutoRun(false);
  const sb = document.getElementById('spectateBar'); if(sb) sb.classList.add('hidden');
  const world = isWin && canVictoryWorld();     // 戦った場所で台に乗せて見せる(cine.js)。だめなら覆いの中の1体
  document.body.classList.toggle('cine-win', world);
  document.body.classList.toggle('cine-lose', !isWin);   // 負けは景色の色を抜く
  host.innerHTML = matchFinishMonsterImgTag();
  label.textContent = isWin ? 'WIN!' : 'DEFEAT';
  ov.className = isWin ? (world ? 'mf-win mf-world' : 'mf-win') : 'mf-lose';   // hiddenを外しつつ勝敗クラスを付ける
  // 前回のアニメーションが残っていると再生されないので、強制的に作り直す
  void ov.offsetWidth;
  if(!world && player) stageLend(host, player.element, entitySkinId(player), isWin ? { act:'joy' } : { act:'sad', yaw:-0.3 });
  matchFinishTimer = setTimeout(()=>{
    matchFinishTimer = 0;
    resetMatchFinishAnim();
    showResultNow(isWin, placement);
  }, MATCH_FINISH_ANIM_MS);
}
/* リザルトのモンスターアイコン。装備中スキンがあればそれを反映する。
   通常の試合とレイドで同じものを使う(レイドで出ない不具合があったため1か所にまとめた)。
   opts.win を渡すと、勝敗に合わせてエモートを自動再生する(通常戦・レイドの両方でここを通る)。 */
function setResultMonsterIcon(elementKey, opts){
  const iconEl = document.getElementById('resultMonsterIcon');
  if(!iconEl || !elementKey) return;
  const el = ELEMENTS[elementKey];
  iconEl.alt = el ? el.label : '';
  iconEl.style.display = '';
  if(typeof stopEmote==='function') stopEmote(iconEl);   // 前の試合の再生が残っていたら止める
  const sk = (typeof getEquippedSkin==='function') ? getEquippedSkin(elementKey) : null;
  const skUrl = sk && (typeof skinnedIconDataUrl==='function') ? skinnedIconDataUrl(sk) : null;
  if(skUrl){
    iconEl.dataset.variant = 'skin';
    iconEl.src = skUrl;
  } else {
    iconEl.dataset.variant = 'normal';
    iconEl.dataset.extIdx = '0';
    iconEl.dataset.basePath = `monsters/${elementKey}`;
    iconEl.src = imgSrcFor(iconEl.dataset.basePath);
  }
  stageLend(iconEl.parentNode, elementKey, sk, { spin:true });
  /* 画面が出てから少し置いて再生する(切り替わりと同時だと動きが見えない)。
     勝ちのときは `.resultScreen.win .result-monster-icon` のCSSアニメーションが既に
     跳ねているので、**動きは足さず粒(✨)だけ重ねる**(CSSアニメーションはインラインの
     transform より強く、両方書くとこちらが無視されるため)。 */
  if(opts && typeof opts.win==='boolean' && typeof playEmote==='function'){
    setTimeout(()=>{
      if(document.getElementById('resultScreen').classList.contains('hidden')) return;
      const art = iconEl.parentNode;
      if(stageShowing(art)){                        // 3Dで出ているときは体を骨で動かし、粒だけ重ねる
        lobbyStage3D.play(opts.win ? 'joy' : 'sad');
        playEmote(stageCanvas(), opts.win ? 'joy' : 'sad', { element:elementKey, skinId:sk, fxOnly:true, silent:true, fx: opts.win ? RESULT_EMOTE_JOY_FX : null });
        return;
      }
      // 効果音は鳴らさない(勝利ファンファーレ・敗北音と重なるため)
      playEmote(iconEl, opts.win ? 'joy' : 'sad',
                { element:elementKey, skinId:sk, fxOnly: !!opts.win, silent:true,
                  fx: opts.win ? RESULT_EMOTE_JOY_FX : null });
    }, RESULT_EMOTE_DELAY_MS);
  }
}
/* =====================================================================
   死因(リザルトの「⚔ 〇〇 に倒された」)

   キルフィードは3行・4.2秒で消え、その直後に3秒の決着演出が入ってリザルトへ進むので、
   倒された側は**何に殺されたのかを見返せない**。改善のしようがないので1行だけ残す。

   手がかりの出どころは2つ。どちらも既存の仕組みを読むだけで、combat.js は触っていない。
   ・ソロ / マルチのホスト … combat.js が記録する player.lastAttackerId が正。
     「倒された時刻から DEATH_ATTACKER_SEC 以内の攻撃者」という判定は、
     killEntity() がキルを付ける決まりと同じにしてある(食い違うと表示とキルがズレる)。
   ・マルチのゲスト … 自分の被弾は applyDamage を通らないので lastAttackerId が入らない。
     ホストが配信するキルフィードの文面だけが手がかりなので、流れた行を控えておき、
     **自分の名前で終わる形と丸ごと突き合わせる**(名前に「が」等が入っていても誤らない)。
   ・相手のいない死に方(安置外・溶岩)は、倒れた場所を見て言葉を分ける。
===================================================================== */
const DEATH_ATTACKER_SEC = 8;   // combat.js の killEntity と同じ猶予
let killFeedLog = [];           // 直近に流れたキルフィードの文面(ゲストの死因判定用)
(function watchKillFeedForDeathCause(){
  const feed = document.getElementById('killFeed');
  if(!feed || typeof MutationObserver!=='function') return;
  new MutationObserver(muts=>{
    for(const m of muts) for(const n of m.addedNodes){
      if(n.nodeType!==1) continue;
      killFeedLog.push(n.dataset.text || n.textContent || '');
      if(killFeedLog.length > 20) killFeedLog.shift();   // 直近だけあればよい
    }
  }).observe(feed, { childList:true });
})();
// 試合の入口で呼ぶ(前の試合の文面を持ち越して誤った死因を出さない)
function resetDeathCause(){ killFeedLog.length = 0; }
/* 死因を1つ返す。分からなければ null(その場合は何も出さない=嘘を書かない) */
function deathCauseInfo(){
  if(typeof player==='undefined' || !player) return null;
  const now = (player.deathAt || (typeof matchTime!=='undefined' ? matchTime : 0));
  // ① 直前に自分を攻撃していた相手(ソロ / ホスト)
  if(player.lastAttackerId!=null && typeof entities!=='undefined'){
    const atk = entities.find(o=>o.id===player.lastAttackerId);
    if(atk && atk.id!==player.id && (now - (player.lastAttackerAt||0)) <= DEATH_ATTACKER_SEC){
      return { icon:'sword', text:`${displayNameFor(atk)} に倒された`, ent:atk };
    }
  }
  // ② キルフィードの文面(マルチのゲスト。新しい行から見る)
  if(typeof displayNameFor==='function'){
    const me = displayNameFor(player);
    const killedBy = ` が ${me} を倒した`;
    const zoneDeath = `${me} は安全圏外で力尽きた`;
    for(let i=killFeedLog.length-1; i>=0; i--){
      const t = killFeedLog[i];
      if(t.endsWith(killedBy)) return { icon:'sword', text:`${t.slice(0, t.length-killedBy.length)} に倒された`, ent:null };
      if(t === zoneDeath) break;   // 相手のいない死に方だったので③へ回す
    }
  }
  // ③ 相手がいない死に方。倒れた場所で言葉を分ける(判定はcombat.jsのダメージ源と同じ形)
  if(typeof zoneState!=='undefined' && zoneState && typeof dist==='function' &&
     dist(player, zoneState.center) > zoneState.radius){
    return { icon:'zone', text:'安全圏の外で力尽きた', ent:null };
  }
  if(typeof lavaZones!=='undefined' && Array.isArray(lavaZones) &&
     lavaZones.some(lz=> Math.hypot(player.x-lz.x, player.y-lz.y) < lz.radius + player.radius*0.4)){
    return { icon:'lava', text:'溶岩に飲まれた', ent:null };
  }
  return null;
}
// 試合中のモンスターの顔の絵(着せ替え込み)。キルフィード・観戦の帯・死因の行で共用する
function entityFaceUrl(ent){
  const skinId = entitySkinId(ent);
  return skinId ? skinnedIconDataUrl(skinId) : (ent.element ? imgSrcFor('monsters/'+ent.element) : null);
}
/* リザルトの死因1行を書く。勝ったとき・レイド・分からないときは空にして必ず消す
   (前の試合の文言が残るのがいちばん困る)。名前は textContent で入れる。

   【絵文字を使わない(2026-08-29)】頭に付いていた ⚔ / ☠ / 🌋 は端末が描く既製の絵で、
   金1色の暗い面に**リザルトの中だけ絵文字が残っている**ように見えた(批評の指摘)。
   deathCauseInfo() が返す icon(sword / zone / lava)を RS_ICONS の単色SVGに引くだけにし、
   **絵と文言を分けて持つ**(文言側に絵を混ぜない)。
   SVGは文字要素の中へ入れる ―― 外(flexの直下)へ置くと `.result-death-cause` の gap と
   `.rs-ico` の margin が二重に効いて、他のアイコンより広く空く。
   **寸法はここで持たない**(`.rs-ico` = style.css が正)。 */
function setResultDeathCause(isWin){
  const el = document.getElementById('resultDeathCause');
  if(!el) return;
  el.innerHTML = '';
  const info = isWin ? null : deathCauseInfo();
  if(!info){ el.classList.add('hidden'); return; }
  if(info.ent){
    const url = entityFaceUrl(info.ent);
    if(url){
      const img = document.createElement('img');
      img.className = 'result-death-icon'; img.alt = ''; img.src = url;
      img.onerror = ()=>{ img.remove(); };   // 画像が無くても文字だけで成り立つ
      el.appendChild(img);
    }
  }
  const span = document.createElement('span');
  span.className = 'result-death-text';
  span.innerHTML = rsIconHtml(info.icon);              // 絵はSVG(定数のみ)
  span.appendChild(document.createTextNode(info.text)); // 名前は必ず textContent 相当で入れる
  el.appendChild(span);
  el.classList.remove('hidden');
}
/* 順位帯の境目。2〜3位を「銀」にする(1位=金 / 4位以下=無彩)。
   **順位帯の判定はこの定数と下の setResultPlacement() の1か所だけ。**
   色はCSS(#rsRankCard[data-band])が data-band を見て決める ―― JSは色を持たない。 */
const RS_RANK_SILVER_MAX = 3;
/* =====================================================================
   順位の札(#rsRankCard)

   この画面の主役。**中身も順位帯もここ1か所で書く。**
     ・数字 … 順位。字高は見出し(WINNER)と同じ(CSSの --rs-rank-fs)
     ・母数 … 「7人中7位」なのか「20人中7位」なのかが読めないと順位の意味が出ない。
              チーム戦は順位がチーム単位なので、母数もチーム数を渡すこと。
     ・順位帯 … 1位=金 / 2〜3位=銀 / それ以下=無彩。2〜3位だけ帯の名前(TOP 3)も出す
                (1位は見出しの WINNER が言っているので入れない)。
   o を渡さない(または順位が無い)ときは札ごと畳む ―― レイドには順位が無いので、
   そこだけ見出しが左カードの全幅を使う。 */
function setResultPlacement(o){
  const card = document.getElementById('rsRankCard');
  if(!card) return;
  const place = o ? Math.round(o.placement || 0) : 0;
  card.classList.toggle('hidden', !(place > 0));
  /* 【主役が順位か見出しかを画面へ伝える】札が出ている場面では順位が主役なので、
     見出し(WINNER / 敗北)は一段落ちた級・地の文字色になる(CSSの
     #resultScreen[data-rankcard="on"] .rank)。札が無いレイドでは見出しが主役のまま。
     className は showResultNow / raidShowResult が毎回総入れ替えするので**属性**で持つ
     (data-tone と同じ理由)。判定はこの1か所だけ。 */
  { const scr = document.getElementById('resultScreen');
    if(scr) scr.dataset.rankcard = (place > 0) ? 'on' : 'off'; }
  if(!(place > 0)) return;
  const total = Math.max(place, Math.round((o && o.total) || 0));
  const band = place === 1 ? 'gold' : (place <= RS_RANK_SILVER_MAX ? 'silver' : 'none');
  card.dataset.band = band;
  const put = (id, text)=>{ const el = document.getElementById(id); if(el) el.textContent = text; };
  put('rsRankCap', (o && o.team) ? 'チーム順位' : '順位');
  put('rsPlaceNum', String(place));
  put('rsPlaceOf', total > 1 ? ('/ ' + total) : '');
  put('rsRankBand', band === 'silver' ? 'TOP 3' : '');
}
const RESULT_EMOTE_DELAY_MS = 320;   // リザルトが出てからエモートを始めるまで
/* 【リザルトだけ粒の出どころを下げる】「よろこぶ」の粒(✨)は EMOTES の既定だと
   絵の上のほう(at:0.17)から出て58px上がるので、リザルトでは**立ち絵の板を突き抜けて
   「自己ベスト更新！」の帯と金の枠に重なり、文字が読めなくなっていた**(批評の指摘)。
   出どころを絵の下寄り(at)へ移し、広がり(spread)を絵の幅の中へ収めると、
   上がりきっても板の中で消える。**EMOTES の表も spawnEmoteFx の仕組みも変えていない**ので、
   ロビー・マスモン画面のエモートは1pxも変わらない(この上書きを渡すのはリザルトだけ)。 */
const RESULT_EMOTE_JOY_FX = { at:0.78, spread:0.95 };
/* リザルトのボタン列。レイドでは「ランキング/マイ記録」の代わりに
   「レイドランキング」を出す(通常の順位ランキングはレイドに存在しないため)。
   **判定そのものは updateResultActions() 1か所へ寄せてある** ―― ここで「レイドか」だけを
   .hidden に入れると、resultGoPage() のページ判定が後から上書きして
   レイドでも「ランキング」が復活する(同じ判定を2か所に書かない)。 */
function setResultButtonsForRaid(isRaid){
  updateResultActions({ isRaid: !!isRaid });
}
/* もう1試合できるか。
   ・レイド … 挑戦の入口(期間・条件・デモ)を必ず通したいのでここからは始めない
   ・マルチ … 部屋に残っていること(トップ画面へ を押すと部屋から抜けるので出せなくなる)
   ・ソロ … 参戦するモンスターが決まっていればいつでも */
function canReplayAgain(){
  if(game.raid || game.trainingRange) return false;
  if(netState.mode==='multi') return !!netState.roomId;
  return !!game.selectedElement;
}
/* =====================================================================
   リザルトの2ページ(1枚目=勝敗と余韻 / 2枚目=数字と導線)
   ・切替は resultGoPage() 1か所。「詳細 ›」「‹ もどる」と横スワイプの両対応。
   ・スワイプは #resultPager の pointerdown/up で判定し、縦持ち(強制横向き)は
     toLogicalDelta() で回転補正する。preventDefault しないので、
     ボタンの上のタップはそのまま click として通る。
   ・showResultNow / raidShowResult のたびに必ず1枚目へ戻す(instant=スライドを見せない)。
===================================================================== */
const RESULT_SWIPE_PX = 40;   // これ以上の横移動でページ送りとみなす
let resultPageIdx = 0;
function resultGoPage(idx, opts){
  resultPageIdx = idx ? 1 : 0;
  updateResultActions();   // 出すボタンはページごとに変わる(判定は1か所)
  const pager = document.getElementById('resultPager');
  if(!pager) return;
  const instant = !!(opts && opts.instant);
  const pages = pager.querySelectorAll('.result-page');
  /* 【.no-anim だけではスライドが止まらない】`#resultPager.page2 #resultPage2` の
     transition 指定は `#resultPager.no-anim .result-page` よりID1つぶん強いので、
     **今から見せる側のページだけが0.25秒かけて滑る。** instant は「スライドを見せない」
     約束(前の試合の残像を出さない・検査や撮影を待たせない)なので、
     クラスの強さ比べに勝たせるのではなく、要素側(インライン)で確実に止める。 */
  if(instant){
    pager.classList.add('no-anim');
    pages.forEach(p=>{ p.style.transition = 'none'; });
  }
  pager.classList.toggle('page2', resultPageIdx===1);
  document.querySelectorAll('#resultPageNav .result-dot')
    .forEach((d,i)=> d.classList.toggle('on', i===resultPageIdx));
  if(instant){
    void pager.offsetWidth;
    pages.forEach(p=>{ p.style.transition = ''; });
    pager.classList.remove('no-anim');
  }
  /* 2枚目の演出は**送ったときに**走らせる(最初から走らせない)。
     instant は検査・撮影ツールやページの初期化からの切替なので、待たずに完成形にする。 */
  if(resultPageIdx === 1){
    if(instant){ _rsPage2Done = true; finishResultSequence(); }
    else playResultPage2Sequence();
  }
}
(function bindResultPager(){
  const pager = document.getElementById('resultPager');
  if(!pager) return;
  const detail = document.getElementById('resultDetailBtn');
  const back = document.getElementById('resultBackBtn');
  if(detail) detail.addEventListener('click', ()=> resultGoPage(1));
  if(back) back.addEventListener('click', ()=> resultGoPage(0));
  let sx=null, sy=null, pid=null;
  pager.addEventListener('pointerdown', (e)=>{ sx=e.clientX; sy=e.clientY; pid=e.pointerId; }, {passive:true});
  pager.addEventListener('pointerup', (e)=>{
    if(sx==null || e.pointerId!==pid){ sx=sy=pid=null; return; }
    const d = (typeof toLogicalDelta==='function') ? toLogicalDelta(e.clientX-sx, e.clientY-sy)
                                                   : { x:e.clientX-sx, y:e.clientY-sy };
    sx=sy=pid=null;
    if(Math.abs(d.x) < RESULT_SWIPE_PX || Math.abs(d.x) <= Math.abs(d.y)) return;
    resultGoPage(d.x < 0 ? 1 : 0);
  }, {passive:true});
  pager.addEventListener('pointercancel', ()=>{ sx=sy=pid=null; }, {passive:true});
  /* タップで演出を早送りする(発注者承認)。
     **preventDefault を呼ばない** ―― 呼ぶとボタンの click と登録の入力欄が死ぬ。
     ここは状態を進めるだけなので、上のスワイプ判定とも競合しない
     (どちらも passive で、止めるのは演出のタイマーだけ)。 */
  const scr = document.getElementById('resultScreen');
  if(scr) scr.addEventListener('pointerdown', (e)=>{ _rsTapBtn = !!e.target.closest('button'); finishResultSequence(); _rsTapBtn = false; }, {passive:true});
})();
function showResultNow(isWin, placement){
  if(game.over) return;
  if(typeof closeDownChoiceIfOpen==='function') closeDownChoiceIfOpen();  // 開いたままの選択肢を閉じる
  /* 【必須】前の試合の演出を断つ。残っていると2試合目で前のタイマーが走り出す
     (後始末はここ / raidShowResult / ⟳もう一度 / トップ画面へ / raidExit の5か所) */
  rsClearSequence();
  _rsLedger = null; _rsExp = null; _rsPlainReward = null;
  /* 記録更新の印は**前の試合のぶんを必ず消す**。残すと、更新していない試合で
     数字が虹色のままになり「詳細 ›」も強いままになる(レイドもここを通る)。 */
  { const scr = document.getElementById('resultScreen');
    if(scr) scr.dataset.newbest = 'off';
    for(const id of ['statKills','statDamage']){
      const el = document.getElementById(id);
      if(el && el.parentElement) el.parentElement.classList.remove('rs-best');
    } }
  game.over=true;
  game.started=false;
  joinInProgress = false;
  if(typeof setAutoRun==='function') setAutoRun(false); // 試合終了でオートラン解除
  if(window.__aramonReal3D) window.__aramonReal3D.setActive(false);
  if(window.__aramonFxGl) window.__aramonFxGl.setActive(false); // WebGL地形を止めてロビーへ戻す
  if(typeof updateSpectateBar==='function'){ const sb=document.getElementById('spectateBar'); if(sb) sb.classList.add('hidden'); }
  // リザルトSE(勝利=ファンファーレ/それ以外=悲しげ)を鳴らし、鳴り終わってから通常BGMへ
  bgmSetTrack(null);
  // 勝利SEはSSRスキンで差し替わる(番長・轟など)。敗北SEは共通
  playSe(isWin ? ((typeof skinWinSeName==='function' && skinWinSeName(player)) || 'fanfare') : 'sad');
  // リザルトSEが鳴り終わったらロビー曲へ。ただしこの3〜4秒の間にマスモン画面などで
  // 別のトラックが選ばれていたら上書きしない(トレーニングBGMが即座に消える不具合の防止)
  setTimeout(()=>{
    if(game.started) return;
    if(typeof bgmDesiredTrack==='function' && bgmDesiredTrack()!==null) return;
    bgmSetTrack('title');
  }, isWin ? 3800 : 3000);
  document.getElementById('resultScreen').className = 'resultScreen ' + (isWin?'win':'lose');
  // className は毎回総入れ替えされるので、色の系(勝敗のトーン)は属性で持たせる
  document.getElementById('resultScreen').dataset.tone = isWin ? 'win' : 'lose';
  applyResultScenery();
  /* 試合の素性の1行(モード・マップ・人数)。書かなければ :empty で消える */
  {
    const meta = document.getElementById('rsMatchMeta');
    if(meta){
      const parts = [];
      if(typeof shareModeLabel==='function') parts.push(shareModeLabel());
      if(!game.trainingRange && typeof shareMapLabel==='function') parts.push(shareMapLabel());
      if(game.trainingRange) parts.push('射撃訓練場');
      else if(entities && entities.length) parts.push(entities.length + '体');
      meta.textContent = parts.join(' · ');
    }
  }
  /* 【見出しは勝敗の言葉・順位は左の札】順位の数字は setResultPlacement() が札へ書く。
     ここに「#7」を出すと札と二重になるので出さない。
     【絵文字を足さない】王冠の絵文字は端末が描く既製の絵なので、線の太さも彩度も
     この画面(暗い面 + 金1色)と揃わず、いちばん大きい文字の隣で一点だけ浮く。
     ※ シェア画像(下の headline)は白地の別物なので、そちらは王冠を残す。 */
  /* 【負けの見出しは短い言葉にする】以前の「撃破された」は5文字で、順位の札を置いた
     左カードの幅(667pxの端末で189px)に46pxでは入らず「撃破さ…」と切れていた。
     何に倒されたかは下の1行が言うので、見出しは勝敗そのものだけを短く言う。 */
  document.getElementById('resultRank').textContent = isWin ? 'WINNER' : '敗北';
  document.getElementById('resultSub').textContent = isWin ? '生き残った！今夜はモン勝ちだ！' : '';
  setResultDeathCause(isWin);   // 敗北時だけ「⚔ 〇〇 に倒された」/安置外/溶岩 の1行を添える
  /* チーム戦: 順位はチーム単位。**札の見出しが「チーム順位」になり母数もチーム数になる**ので、
     ここで「チーム順位 #N」と書くと二重になる。添える1行は小隊の顔ぶれにする。
     個人戦では小隊欄を必ず隠す(前の試合の中身を持ち越さない)。 */
  {
    const sqInfoEl = document.getElementById('resultSquadInfo');
    const teamMatch = (typeof isTeamMatch==='function') && isTeamMatch() && player && player.teamId!=null;
    if(sqInfoEl){ sqInfoEl.classList.toggle('hidden', !teamMatch); sqInfoEl.innerHTML=''; }
    /* 順位の札。母数はソロ=参加体数、チーム戦=チーム数(順位がチーム単位なので) */
    setResultPlacement({
      placement,
      total: teamMatch ? new Set(entities.filter(e=> e.teamId!=null).map(e=> e.teamId)).size : entities.length,
      team: teamMatch,
    });
    if(teamMatch){
      const mates = teamMembers(player.teamId);
      document.getElementById('resultSub').textContent = isWin
        ? `小隊の勝利！ ${mates.map(m=>displayNameFor(m)).join('・')}`
        : `小隊 ${mates.map(m=>displayNameFor(m)).join('・')}`;
      if(sqInfoEl){
        sqInfoEl.innerHTML = `<div class="result-squad-title">小隊メンバー</div>` + mates.map(m=>`
          <div class="result-squad-row${m===player?' sq-me':''}">
            <span class="sq-mark">▽</span>
            <span class="result-squad-name">${displayNameFor(m)}${m===player?'(あなた)':''}</span>
            <span class="result-squad-kills"><span class="rs-sq-lbl">撃破</span><span class="rs-sq-num">${m.kills}</span></span>
            <span class="result-squad-state">${m.alive?'生存':'倒れた'}</span>
          </div>`).join('');
      }
    }
  }
  /* 試合ハイライト(1枚目に1つだけ。定義表は data.js の HIGHLIGHT_DEFS)。
     **まだ今試合の記録を書き込む前**にここで判定する:
     ・bestKills/bestDamage … この下の recordMatchResult() が更新する前のモード別自己ベスト
     ・mmFirstWin … handleMastermonPostMatch()(この関数の後半)が mmRec(mm).w を増やす前の値
     処理の順番を入れ替えるときはこの前提が壊れていないか確かめること。 */
  {
    const hlEl = document.getElementById('resultHighlight');
    if(hlEl){
      let hlText = '';
      if(!game.raid && !game.challenge && typeof pickHighlight==='function'){
        const modeKey = statsModeBucket();   // チーム戦はteamバケットを見る(soloの自己ベストで誤発火させない)
        const hlStats = loadLocalStats() || defaultLocalStats();
        const ms = hlStats[modeKey] || {};
        const mm = game.selectedMastermonKey ? loadMastermons()[game.selectedMastermonKey] : null;
        // mmRec(戦歴)は別担当が導入中。まだ無い環境では「初チャンピオン」だけ出ない
        const mmFirstWin = !!(isWin && mm && typeof mmRec==='function' && mmRec(mm) && !(mmRec(mm).w > 0));
        hlText = pickHighlight({
          isWin: !!isWin, placement,
          kills: player.kills, damage: Math.round(player.damageDealt),
          bestKills: ms.bestKills||0, bestDamage: ms.bestDamage||0,
          mmFirstWin,
          maxStreak: (typeof playerMaxKillStreak==='function' && typeof KILL_STREAK_WINDOW_SEC!=='undefined')
                       ? playerMaxKillStreak(KILL_STREAK_WINDOW_SEC) : 0,
          hpRatio: (player.maxHp > 0) ? Math.max(0, player.hp) / player.maxHp : 0,
        });
      }
      hlEl.textContent = hlText;
      hlEl.classList.toggle('hidden', !hlText);
    }
  }
  /* 数字の書式はリザルト共通の rsNum(4桁以上を3桁区切り)。
     **ここが素の数字のままだったので、同じ画面の中で `18420` と `7,698` が並んでいた。** */
  document.getElementById('statKills').textContent = rsNum(player.kills);
  document.getElementById('statDamage').textContent = rsNum(player.damageDealt);
  document.getElementById('statTime').textContent = fmtTime(player.deathAt||matchTime);
  // あとから足した2行。値の出どころは rsKillStreakText / rsHpText の1か所だけ
  document.getElementById('statStreak').textContent = rsKillStreakText();
  document.getElementById('statHp').textContent = rsHpText(player);
  /* ゴールド/ダイヤ報酬(経験値と一緒に入手。game.overガードにより1試合1回だけ)。
     **額の式は data.js の matchRewardBreakdown() 1か所。** ここで自前に計算し直さない
     ―― 財布へ入れる額と画面の台帳が別々に作られていた頃、合計と「報酬 +◯◯」が
     食い違って見えていた。台帳は下の renderResultRewards() が rows から描く。 */
  {
    const bd = matchRewardBreakdown({
      kind: 'br',
      kills: player.kills,
      isWin: !!isWin,
      isMulti: netState.mode==='multi',
      // リアルマップは上級者向けなので獲得報酬2倍
      realMap: !!(currentMap && currentMap.real3d),
      // ミューテーター「報酬2倍」(非公開中は常に1)
      mutMult: (typeof mutatorRewardMult==='function') ? mutatorRewardMult() : 1,
      // アリーナは1試合が短いぶんゴールドを少なめにする(倍率はGOLD_ARENA_MULT 1か所)
      arena: !!game.arena,
    });
    addWallet(bd.gold, bd.dia);
    /* 射撃訓練場は勝敗が無い画面なので**内訳**は出さない(付与そのものは従来どおり)。
       ただし額まで消すと、もらえているのに画面に一切出なくなる。
       内訳の代わりに従来の1行(「報酬 〈金貨〉+N 〈ダイヤ〉+N」)だけ残す。 */
    _rsLedger = game.trainingRange ? null : { bd, note:'', bonus:[] };
    _rsPlainReward = game.trainingRange ? { gold: bd.gold, dia: bd.dia } : null;
    updateAccountBar();
  }
  setResultMonsterIcon(player.element, { win: !!isWin });
  setResultButtonsForRaid(false);
  resultGoPage(0, { instant:true });   // リザルトを出すたびに必ず1枚目から(前の試合のページを持ち越さない)
  document.getElementById('resultScreen').classList.remove('hidden');
  /* 毎週の挑戦: 点数・目標の報酬・記録は challenge.js。全員同じ強さで戦う別の競技なので、
     自己ベスト・段位・育成の経験値・ランキングには混ぜない。ミッションとシーズンSPは進む。 */
  if(game.challenge){
    dailyOnMatchEnd({ kills: player.kills, isWin: !!isWin });
    const seasonSp = seasonOnMatchEnd({ kills: player.kills, damage: Math.round(player.damageDealt), isWin: !!isWin });
    logMatchForAdmin(isWin, placement);
    const cr = challengeOnMatchEnd(!!isWin);
    game.challenge = null;   // ロビーへ戻ったら、着ているスキンや難易度は普段どおり
    if(cr.gained.length) updateAccountBar();
    document.getElementById('mastermonResultInfo').classList.add('hidden');
    document.getElementById('mastermonRegisterPrompt').classList.add('hidden');
    document.getElementById('scoreSubmitStatus').textContent = '';
    document.getElementById('resultSub').textContent = `毎週の挑戦 ${cr.score.toLocaleString()}点` + (cr.isBest ? '(自己ベスト)' : `(最高 ${cr.best.toLocaleString()}点)`);
    _rsBadgeSe = renderResultBadges({ kills:0, damage:0, prevBestKills:0, prevBestDamage:0, newTitles:[], elemNewTitles:[], seasonSp, rank:null });
    renderResultRewards();
    fitResultScreen();
    playResultSequence();
    if(typeof openChallengeResult==='function') openChallengeResult();   // 専用の結果画面(challenge_ui.js)
    return;
  }
  // 自己ベスト更新の検出用に、記録前のベストを控えておく(全体＋このモンスター毎)
  const _preCum = titlesCumulativeStats();
  const _prevBestKills = _preCum.bestKills, _prevBestDamage = _preCum.bestDamage;
  const _dmg = Math.round(player.damageDealt);
  const _preElem = elementBestAcrossModes(player.element);
  const _elemNewTitles = elementNewTitleBadges(_preElem, player.kills, _dmg);
  recordMatchResult(player.element, player.kills, _dmg, !!isWin, statsModeBucket());
  const _newTitles = (typeof checkTitleUnlocks==='function') ? checkTitleUnlocks() : [];
  if(typeof dailyOnMatchEnd==='function') dailyOnMatchEnd({ kills: player.kills, isWin: !!isWin });
  const _seasonSp = (typeof seasonOnMatchEnd==='function') ? seasonOnMatchEnd({ kills: player.kills, damage: _dmg, isWin: !!isWin }) : 0;
  // 段位。**シーズンSPと同じ「試合終了フック」の並びに置く**(game.overガードで1試合1回)
  const _rank = rankOnMatchEnd({ placement, total: rankFieldSize(), kills: player.kills,
                                 mode: netState.mode==='multi' ? 'multi' : 'solo',
                                 element: player.element });
  if(_rank && RANK_V2 && typeof checkTitleUnlocks==='function') _newTitles.push(...checkTitleUnlocks());   // 段位の称号は段位が動いたあとで決まる
  /* 【記録を更新した数字に虹の印を付ける】発注者指定 ―― 勝ち負けに関わらず、
     自己ベストを更新したスコアは虹色で強調する。
     判定はバッジと**同じ材料**(記録を書き込む前に控えた自己ベスト)を使う。
     ここで印だけ付けて、見た目は style.css の `#resultScreen .rs-in.rs-best` が持つ。
     ※ 全体の自己ベストだけを見る(モンスター毎の記録はバッジのほうが伝える)。 */
  {
    const mark = (id, on)=>{
      const el = document.getElementById(id);
      if(el && el.parentElement) el.parentElement.classList.toggle('rs-best', !!on);
    };
    /* 【「記録」は全体の自己ベストだけではない】バッジ(renderResultBadges)は
       **全体の自己ベスト**と**そのモンスターの最高**の2つを記録として扱っている。
       ここで全体だけを見ていたので、「スエゾーの最高 ダメージ」を更新した試合で
       画面が「記録更新」と言っているのに数字もボタンも光らなかった(実機報告)。
       **バッジと同じ材料・同じ条件で判定する**(片方だけ直すとまたずれる)。 */
    const killsBest = player.kills > 0 &&
      (player.kills > _prevBestKills || player.kills > (_preElem.bestKills || 0));
    const dmgBest = _dmg > 0 &&
      (_dmg > _prevBestDamage || _dmg > (_preElem.bestDamage || 0));
    mark('statKills',  killsBest);
    mark('statDamage', dmgBest);
    // 1枚目の「詳細 ›」を更に強めるための印(記録を更新した試合だけ)
    { const scr = document.getElementById('resultScreen');
      if(scr) scr.dataset.newbest = (killsBest || dmgBest) ? 'on' : 'off'; }
  }
  // SEは鳴らさずに「鳴らすべきか」だけ受け取る(鳴らすのは演出のバッジ段)
  _rsBadgeSe = renderResultBadges({
    kills: player.kills, damage: _dmg, rank: _rank,
    prevBestKills: _prevBestKills, prevBestDamage: _prevBestDamage, newTitles: _newTitles, seasonSp: _seasonSp,
    elementLabel: (ELEMENTS[player.element] ? ELEMENTS[player.element].label : player.element),
    prevElemBestKills: _preElem.bestKills, prevElemBestDamage: _preElem.bestDamage, elemNewTitles: _elemNewTitles,
  });
  handleMastermonPostMatch(isWin);
  submitScoreToRanking(isWin, placement);
  publishMyGhosts();   // 自分のマスモンを他の人のソロに出せるよう置いてくる(ログイン中だけ)
  logMatchForAdmin(isWin, placement);
  /* シェア用の控え。**ここで作らないと後から復元できない**
     (playerは次の試合開始で作り直され、報酬額もこの関数のローカル変数のため) */
  _lastResultShare = buildResultShare({
    isWin: !!isWin, placement,
    element: player.element,
    skinId: (typeof getEquippedSkin==='function') ? getEquippedSkin(player.element) : null,
    kills: player.kills, dmg: _dmg,
    timeText: fmtTime(player.deathAt||matchTime),
    mapLabel: shareMapLabel(),
    best: (player.kills>0 && player.kills>_prevBestKills) || (_dmg>0 && _dmg>_prevBestDamage),
  });
  /* 報酬台帳とEXPバーは**handleMastermonPostMatch の後**に描く。
     Lv上限ボーナス(倍率の後に足されるゴールド)とEXPの値があそこで確定するため。 */
  renderResultRewards();
  fitResultScreen();
  playResultSequence();   // 中身が揃ってから演出を始める(fitResultScreen の後)
}
/* =====================================================================
   リザルトを必ず1画面に収める

   リザルトは中身が増え続ける画面(報酬→自己ベスト→称号→シーズンSP→段位RP→小隊成績…)で、
   足すたびに縦がはみ出して**下端のボタン列ごと画面外へ出ていた**
   (2026-08-14 実測: 375x667の縦持ち=論理667x375で、内容514px / 表示375px。
    「トップ画面へ」が129px下にあり、押せない)。CSSの数字を毎回詰め直しても
   次に何か足せばまた同じことが起きるので、**入らなければ縮める**の1か所で断つ。

   ・縮小は #resultInner ごと transform:scale。文字も余白も同じ比率で小さくなる。
   ・【2ページ化後の測り方】#resultPager は2枚のページを横に並べたflexなので、
     その高さ(=#resultInnerのoffsetHeight)は**高いほうのページ**の高さになる。
     つまり従来どおり inner.offsetHeight を測れば「両方のページが収まる縮小率」が
     1回で決まり、ページを切り替えても縮尺が跳ねない(translateXは寸法を変えない)。
   ・transform は場所を取らないので、縮めたときだけ上詰め(.result-fitted)にする。
   ・下限 FIT_MIN は設けない(読めない小ささになる前に中身を減らすべきだが、
     「押せない」よりは「小さい」ほうがましなので、まず必ず収める)。
   呼ぶ場所: showResultNow の最後 / 中身が変わる handleMastermonPostMatch / resize。
===================================================================== */
function fitResultScreen(){
  const scr = document.getElementById('resultScreen');
  const inner = document.getElementById('resultInner');
  if(!scr || !inner || scr.classList.contains('hidden')) return;
  inner.style.transform = '';
  inner.style.marginBottom = '';
  scr.classList.remove('result-fitted');
  const cs = getComputedStyle(scr);
  // clientHeight は padding を含むので、実際に置ける高さは上下paddingを引いた残り
  const avail = scr.clientHeight - parseFloat(cs.paddingTop||0) - parseFloat(cs.paddingBottom||0);
  const need = inner.offsetHeight;
  if(!(avail > 0) || !(need > 0) || need <= avail) return;
  const k = avail / need;
  /* 【縮小には下限を設ける】transform:scale は中身を丸ごと縮めるので、**押せる大きさも道連れ**に
     なる(実測でボタンが26pxまで縮んでいた)。下限は style.css の --result-fit-min が正で、
     ボタンの素の高さ(--result-btn-h)は「その下限を掛けても44pxを割らない」値にしてある。
     **下限まで縮めても入らないときは、そこで縮めるのをやめて画面をスクロールさせる。**
     それ以上縮めても「読めないし押せない画面が全部見えている」だけで、誰の得にもならない。 */
  const min = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--result-fit-min')) || 0.82;
  const k2 = Math.max(k, min);
  inner.style.transform = `scale(${k2.toFixed(4)})`;
  /* transform は場所の取り方を変えないので、縮めたぶんだけ負のmarginで詰める。
     こうしないとスクロールできる量が縮める前の高さのままになり、
     「送っても中身が増えない空白」がぶら下がる。 */
  inner.style.marginBottom = (-Math.round(need * (1 - k2))) + 'px';
  if(k >= min) scr.classList.add('result-fitted');   // 全部収まった=スクロールは不要
}
/* =====================================================================
   リザルトの「報酬台帳・EXPバー・入場演出」(2026-08-29 刷新)

   なぜここに全部まとめたか:
   ・**額の式は data.js の matchRewardBreakdown() 1か所だけ。** 以前は showResultNow と
     raidShowResult がそれぞれ自前で計算していて、画面に出す文字と財布へ入れる額が
     別々に作られていた(合計と「報酬 +◯◯」が食い違って見える原因はこれ)。
     ここでは**返ってきた gold / dia をそのまま addWallet へ渡し、rows をそのまま並べる**。
   ・演出のタイマー・rAF・「まだ走っていない段」を**1組の入れ物**で持つ。分けて持つと
     後始末のどれか1つを外した瞬間に「2試合目に前の演出が走る」が復活する。
   ・**既定(演出をしていない状態)は最終値が入っている。** 描く関数(renderResultLedger /
     renderResultExpBar)は必ず完成した姿を書き、演出はそれを0から回し直すだけにする。
     こうしておくと検査ツールや撮影ツールが演出を走らせなくても中身が読める。
===================================================================== */
const RS_COUNT_MS = 260;      // 数字のカウントアップの長さ(設計のタイムライン)
const RS_ROW_STAGGER = 90;    // 台帳の行をずらす間隔
let _rsTimers = [];           // 予約した段(setTimeout の id)
let _rsSteps = [];            // まだ走っていない段(早送りで一気に実行する)
let _rsCounters = [];         // 走っているカウントアップ
let _rsRaf = 0;
let _rsSeqOn = false;         // #resultScreen に .rs-seq-run を付けているか
let _rsPage2Done = true;      // 2枚目の演出を済ませたか(送ったときに1回だけ走らせる)
let _rsLedger = null;         // いま出している報酬の内訳({ bd, noRecord, note, bonus })。null=台帳を出さない
/* 台帳を出さない画面(射撃訓練場)でも、もらった額だけは1行で出す。
   ここが null だと「もらえているのに画面のどこにも出ない」状態になる。 */
let _rsPlainReward = null;    // { gold, dia } または null
let _rsExp = null;            // EXPバーに出す値(handleMastermonPostMatch が控える)
let _rsTapBtn = false;
let _rsBadgeSe = null;        // バッジのSEを鳴らすか('best' / 'celebrate' / null)
let _rsIsRaid = false;        // 操作バーの出し分けに使う「レイドか」の1軸

function rsScreenHidden(){
  const scr = document.getElementById('resultScreen');
  return !scr || scr.classList.contains('hidden');
}
/* =====================================================================
   戦績の「あとから足した2行」の値(連続撃破 / 残りHP)

   **どちらも新しい計測を持っていない。** 試合ハイライト(pickHighlight)へ渡している
   値をそのまま画面へ出しているだけなので、マルチ同期にもレイドにも訓練場にも
   足すものが1つも無い(新しい状態を持つと、その3つ全部の後始末が要る)。
   書き込むのは showResultNow と raidShowResult の2か所で、値の出どころはここ1か所。
===================================================================== */
/* 連続撃破 = KILL_STREAK_WINDOW_SEC 秒の幅に収まったキルの最大数(combat.js が積む)。
   **マルチのゲストでは `--`** ―― 積んでいる killEntity はホスト側でしか走らないので、
   ゲストの手元では何キルしても 0 のままになる(0 と書くと嘘になる)。 */
function rsKillStreakText(){
  if(netState.mode === 'multi' && !netState.isHost) return RS_STAT_NA;
  if(typeof playerMaxKillStreak !== 'function' || typeof KILL_STREAK_WINDOW_SEC === 'undefined') return RS_STAT_NA;
  return rsNum(playerMaxKillStreak(KILL_STREAK_WINDOW_SEC));
}
/* 残りHP = 最大HPに対する割合(%)。ゲストにも authState で同期済みの値なので全場面で出せる。
   倒れて終わった試合は 0% になる ―― それがこの欄の意味(あと何割で生き残れたか)。 */
function rsHpText(ent){
  if(!ent || !(ent.maxHp > 0)) return RS_STAT_NA;
  const pct = Math.round((Math.max(0, ent.hp) / ent.maxHp) * 100);
  return rsNum(Math.max(0, Math.min(100, pct))) + '%';
}
// 演出で出す要素(.rs-in)を見せる。セレクタは複数まとめて渡してよい
function rsShow(sel){
  document.querySelectorAll(sel).forEach(el=> el.classList.add('rs-shown'));
}
/* カウントアップ。**#resultScreen が hidden になったら自分で止まる** ――
   「マスモン」「ランキング」はリザルトの上に別画面を重ねるだけなので、
   止まらないと裏で回り続ける(設計の後始末)。 */
function rsTick(){
  _rsRaf = 0;
  if(rsScreenHidden()){ for(const c of _rsCounters) c.set(c.to); _rsCounters.length = 0; return; }
  const now = (typeof performance!=='undefined' && performance.now) ? performance.now() : Date.now();
  for(let i=_rsCounters.length-1; i>=0; i--){
    const c = _rsCounters[i];
    const p = Math.min(1, (now - c.t0) / c.ms);
    c.set(c.from + (c.to - c.from) * (1 - Math.pow(1 - p, 3)));
    if(p >= 1) _rsCounters.splice(i, 1);
  }
  if(_rsCounters.length) _rsRaf = requestAnimationFrame(rsTick);
}
function rsCountUp(el, to, fmt, dur){
  if(!el) return;
  const f = fmt || (v=> String(Math.round(v)));
  const set = v=>{ el.textContent = f(v); };
  const now = (typeof performance!=='undefined' && performance.now) ? performance.now() : Date.now();
  const c = { t0:now, ms:dur || RS_COUNT_MS, from:0, to, set };
  _rsCounters.push(c);
  set(0);
  if(!_rsRaf) _rsRaf = requestAnimationFrame(rsTick);
  /* 【保険】requestAnimationFrame が1度も来ない場面がある(裏に回ったタブ、
     フレームを描かないヘッドレス)。来なければ数字が0のまま残るので、
     時間で必ず最終値へ着かせる。**演出の失敗が「値が消える」に化けないための線。** */
  _rsTimers.push(setTimeout(()=>{
    const i = _rsCounters.indexOf(c);
    if(i >= 0){ c.set(c.to); _rsCounters.splice(i, 1); }
  }, (dur || RS_COUNT_MS) + 160));
}
/* 段を1つ予約する。予約と同時に「中身」も控えておき、早送り(finishResultSequence)では
   残っている中身をその場で順番に実行する。時間を待たずに同じ完成形へ着く。 */
function rsStep(ms, fn){
  const entry = { fn, done:false };
  _rsSteps.push(entry);
  _rsTimers.push(setTimeout(()=>{
    if(entry.done) return;
    entry.done = true;
    try{ fn(); }catch(err){ console.warn('リザルト演出', err); }
  }, ms));
}
/* 演出の後始末。**showResultNow / raidShowResult / ⟳もう一度 / トップ画面へ / raidExit の
   5か所から呼ぶ。** どれか1つでも外すと、2試合目に前の演出が走る。 */
function rsClearSequence(){
  hideMilestones();
  for(const t of _rsTimers) clearTimeout(t);
  _rsTimers.length = 0;
  _rsSteps.length = 0;
  if(_rsRaf) cancelAnimationFrame(_rsRaf);
  _rsRaf = 0;
  _rsCounters.length = 0;
  const scr = document.getElementById('resultScreen');
  if(scr) scr.classList.remove('rs-seq-run', 'rs-panels-in');
  document.querySelectorAll('#resultScreen .rs-in.rs-shown').forEach(el=> el.classList.remove('rs-shown'));
  _rsSeqOn = false;
  _rsPage2Done = true;
  _rsBadgeSe = null;
}
// EXPバーを transition 抜きで最終位置へ置く(早送り・再描画で待たせない)
function rsExpFillToFinal(){
  const fill = document.getElementById('rsExpFill');
  if(!fill || !fill.dataset.rsFinal) return;
  fill.style.transition = 'none';
  fill.style.width = fill.dataset.rsFinal;
  void fill.offsetWidth;
  fill.style.transition = '';
}
/* タップで早送り。残っている段をその場で全部実行し、カウントアップも最終値にする。
   .rs-seq-run を外すので、まだ出していない .rs-in も全部見える状態になる。 */
function finishResultSequence(){
  // 何も走っていないときは触らない(タップのたびに再レイアウトを起こさない)
  if(!_rsSeqOn && !_rsSteps.length && !_rsCounters.length) return;
  for(const t of _rsTimers) clearTimeout(t);
  _rsTimers.length = 0;
  const steps = _rsSteps.slice();
  _rsSteps.length = 0;
  for(const s of steps){
    if(s.done) continue;
    s.done = true;
    try{ s.fn(); }catch(err){ console.warn('リザルト演出', err); }
  }
  if(_rsRaf) cancelAnimationFrame(_rsRaf);
  _rsRaf = 0;
  for(const c of _rsCounters) c.set(c.to);
  _rsCounters.length = 0;
  rsExpFillToFinal();
  const scr = document.getElementById('resultScreen');
  if(scr) scr.classList.remove('rs-seq-run', 'rs-panels-in');
  _rsSeqOn = false;
  /* 【_rsPage2Done はここで立てない】早送りは「今走っている段」を終わらせるだけ。
     立ててしまうと、2枚目へ送る操作(詳細›のタップ・横スワイプ)そのものが
     pointerdown で早送りを起こすので、**2枚目の演出が一度も走らなくなる。** */
}
/* 「時間 12:34」のような既に書かれている文字から、カウントアップの目標値を読む。
   showResultNow / raidShowResult が書いた値をそのまま使うので、
   同じ数字を2か所に書かずに済む(片方だけ直す事故を作らない)。 */
function rsNumFromText(t){
  const s = String(t||'').replace(/[^\d]/g, '');
  return s ? parseInt(s, 10) : 0;
}
/* 統計5つ(撃破数・与ダメージ・生存時間・連続撃破・残りHP)をカウントアップさせる。
   **回っている途中も止まったあとも書式は同じ rsNum。** 以前はここで「今画面に入っている
   文字にカンマがあるか」を見て書式を決めていたが、書き込む側(通常戦とレイド)で
   書式が違ったので、同じ画面の中で桁の読み方が変わっていた(批評の指摘)。
   【`--` の欄は回さない】rsNumFromText は数字以外を捨てるので、`--` を渡すと
   0 から 0 へ数え上げて「0」という**別の値**が出てしまう。値が無い欄は触らない。 */
function rsCountStats(){
  const dur = mfxOn() ? MFX.countMs : 0; if(dur) mfxCount(dur);
  const spin = (id, fmt)=>{
    const el = document.getElementById(id);
    if(!el || el.textContent === RS_STAT_NA) return;
    rsCountUp(el, rsNumFromText(el.textContent), fmt || rsNum, dur);
  };
  spin('statKills');
  spin('statDamage');
  spin('statStreak');
  spin('statHp', v=> rsNum(v) + '%');
  const t = document.getElementById('statTime');
  if(t){
    const m = /(\d+):(\d+)/.exec(t.textContent||'');
    if(m){
      const sec = parseInt(m[1],10)*60 + parseInt(m[2],10);
      rsCountUp(t, sec, v=> (typeof fmtTime==='function') ? fmtTime(Math.round(v)) : String(Math.round(v)), dur);
    }
  }
}
/* =====================================================================
   報酬の台帳(内訳 → 小計 → ×倍率 → 合計)

   ・**値が無い欄は消さず「--」で残す**(APEXから。次に何を狙えばいいかが分かる)。
   ・「小計に倍率を掛けたものが合計」と見せる。行の総和=合計とは書かない。
   ・マスモンが最高レベルのときのゴールドは倍率の**後**で財布へ入る額なので、
     倍率の下に「Lv上限ボーナス」の行として置く(合計 = 小計×倍率 + ボーナス)。
===================================================================== */
/* 値の欄 = 「アイコン + 数字」。**アイコンはSVGなので数字だけを別のspan(.rs-led-num)へ入れる。**
   カウントアップは textContent を書き換えるので、同じ要素へ混ぜるとSVGが毎フレーム消える。
   アイコンの定義は data.js の RS_ICONS 1か所(kind = 'coin' / 'dia')。 */
function rsLedgerValSpan(v, kind){
  const s = document.createElement('span');
  s.className = 'rs-led-val';
  if(!v){ s.classList.add('rs-led-off'); s.textContent = '--'; return s; }
  s.dataset.rsTo = String(v);
  s.innerHTML = rsIconHtml(kind);
  const n = document.createElement('span');
  n.className = 'rs-led-num';
  n.textContent = rsNum(v);
  s.appendChild(n);
  return s;
}
// 数字を持っている中身の要素。アイコンを入れる前の形(数字だけ)でも壊れないようにしておく
function rsValNumEl(el){ return (el && el.querySelector('.rs-led-num')) || el; }
// 「アイコン + 数字」を1つの欄へ書き込む(合計欄・値なしの「--」で使う)
function rsSetIconVal(el, kind, text){
  if(!el) return;
  el.innerHTML = rsIconHtml(kind);
  const n = document.createElement('span');
  n.className = 'rs-led-num';
  n.textContent = text;
  el.appendChild(n);
}
function rsLedgerRow(label, gold, dia, animate){
  const d = document.createElement('div');
  d.className = 'rs-led-row' + (animate ? ' rs-in' : '');
  const n = document.createElement('span');
  n.className = 'rs-led-name';
  n.textContent = label;
  d.appendChild(n);
  d.appendChild(rsLedgerValSpan(gold, 'coin'));
  d.appendChild(rsLedgerValSpan(dia, 'dia'));
  return d;
}
// 行の中の数値欄をカウントアップさせる(値が無い「--」の欄は触らない)
function rsCountLedgerRow(row){
  if(!row) return;
  row.querySelectorAll('.rs-led-val[data-rs-to]').forEach(sp=>{
    const to = parseInt(sp.dataset.rsTo, 10) || 0;
    rsCountUp(rsValNumEl(sp), to, rsNum);
  });
}
function rsFmtMult(m){
  const r = Math.round(m * 10) / 10;
  return '×' + (Math.abs(r - Math.round(r)) < 0.05 ? String(Math.round(r)) : r.toFixed(1));
}
function renderResultLedger(){
  const panel  = document.getElementById('rsLedger');
  const rowsEl = document.getElementById('rsLedgerRows');
  const subEl  = document.getElementById('rsLedgerSubtotal');
  const mulEl  = document.getElementById('rsLedgerMults');
  const totEl  = document.getElementById('rsLedgerTotal');
  const goldEl = document.getElementById('rsTotalGold');
  const diaEl  = document.getElementById('rsTotalDia');
  const lineEl = document.getElementById('resultCurrencyLine');
  if(!panel || !rowsEl || !subEl || !mulEl || !totEl) return;
  const L = _rsLedger;
  /* 射撃訓練場は勝敗が無い画面なので報酬の内訳ごと出さない(**付与そのものは変えていない**)。 */
  panel.classList.toggle('hidden', !L);
  rowsEl.innerHTML = '';
  mulEl.innerHTML = '';
  if(lineEl) lineEl.textContent = '';   // 台帳と二重に出さない(:empty で消える)
  if(!L){
    // 台帳を出さない試合。**前の試合の合計を残さない**(次に出したとき一瞬だけ古い額が見える)
    subEl.classList.add('hidden');
    totEl.classList.add('hidden');
    /* 内訳は出さないが額は出す(射撃訓練場)。ここを消すと、もらえているのに
       画面のどこにも出ない状態になる。 */
    if(lineEl && _rsPlainReward) lineEl.innerHTML =
      '報酬　' + rsIconHtml('coin') + '+' + rsNum(_rsPlainReward.gold)
      + '　'  + rsIconHtml('dia')  + '+' + rsNum(_rsPlainReward.dia);
    if(goldEl){ delete goldEl.dataset.rsTo; rsSetIconVal(goldEl, 'coin', '--'); }
    if(diaEl){  delete diaEl.dataset.rsTo;  rsSetIconVal(diaEl,  'dia',  '--'); }
    return;
  }

  const bd = L.bd || { rows: [], gold: 0, dia: 0 };
  const plain = bd.rows.filter(r=> r.mult === undefined);
  const mults = bd.rows.filter(r=> r.mult !== undefined);
  const bonus = L.bonus || [];
  const hasAny = plain.length > 0 || bonus.length > 0;

  // 記録が残らない試合(レイドのデモ等)は台帳の代わりに理由を1行だけ出す
  subEl.classList.toggle('hidden', !hasAny);
  totEl.classList.toggle('hidden', !hasAny);
  if(!hasAny){
    if(lineEl) lineEl.textContent = L.note || '報酬はありません';
    return;
  }

  let subGold = 0, subDia = 0;
  for(const r of plain){
    subGold += (r.gold || 0);
    subDia  += (r.dia  || 0);
    rowsEl.appendChild(rsLedgerRow(r.label, r.gold || 0, r.dia || 0, true));
  }
  // 小計(既存の #rsLedgerSubtotal の中身を作り直す。idとクラスは触らない)
  subEl.innerHTML = '';
  const subName = document.createElement('span');
  subName.className = 'rs-led-name';
  subName.textContent = '小計';
  subEl.appendChild(subName);
  subEl.appendChild(rsLedgerValSpan(subGold, 'coin'));
  subEl.appendChild(rsLedgerValSpan(subDia, 'dia'));

  for(const r of mults){
    const d = document.createElement('div');
    d.className = 'rs-led-mult';
    const x = document.createElement('span');
    x.className = 'rs-led-mult-x';
    x.textContent = rsFmtMult(r.mult);
    const n = document.createElement('span');
    n.className = 'rs-led-mult-name';
    n.textContent = r.label;   // 名前は文字として入れる(アイコンだけHTMLで足す)
    if(r.on === 'gold' || r.on === 'dia'){
      n.insertAdjacentHTML('beforeend', '（' + rsIconHtml(r.on === 'gold' ? 'coin' : 'dia') + 'のみ）');
    }
    d.appendChild(x); d.appendChild(n);
    mulEl.appendChild(d);
  }
  // 倍率の後に足される額(Lv上限ボーナス)は倍率の下へ置く = 合計 = 小計×倍率 + ボーナス
  let bonusGold = 0, bonusDia = 0;
  for(const b of bonus){
    bonusGold += (b.gold || 0);
    bonusDia  += (b.dia  || 0);
    mulEl.appendChild(rsLedgerRow(b.label, b.gold || 0, b.dia || 0, false));
  }
  const totGold = (bd.gold || 0) + bonusGold;
  const totDia  = (bd.dia  || 0) + bonusDia;
  if(goldEl){ goldEl.dataset.rsTo = String(totGold); rsSetIconVal(goldEl, 'coin', rsNum(totGold)); }
  if(diaEl){  diaEl.dataset.rsTo  = String(totDia);  rsSetIconVal(diaEl,  'dia',  rsNum(totDia)); }
}
/* =====================================================================
   マスモンのEXPバー

   awardMastermonExp(mm, …) は **mm を書き換えてから返す**ので、
   呼ぶ前のレベルとEXPは handleMastermonPostMatch 側で控えてもらい、ここは表示だけを持つ。
===================================================================== */
function rsExpPct(exp, need){ return (need > 0) ? Math.max(0, Math.min(100, exp / need * 100)) : 0; }
/* 【上限に達しているか】`capped` は **試合前から上限だった**ときにしか立たない
   (awardMastermonExp が経験値の代わりにゴールドを返した=goldGain>0 の場合)。
   **この試合で上限に達した**とき(例 94→100)は capped が false のままなので、
   バーが「Lv100 → Lv101」と存在しないレベルを出し、しかも次のレベルぶんが
   0/5,530 になって空のまま残っていた(実機報告)。
   **見せ方の判定はレベルそのもので決める。** 判定はこの1か所だけ。 */
function rsAtCap(d){
  if(!d) return false;
  if(d.capped) return true;
  return (typeof MASTERMON_LEVEL_CAP === 'number') && d.toLevel >= MASTERMON_LEVEL_CAP;
}
function renderResultExpBar(){
  const val  = document.getElementById('rsExpVal');
  const fill = document.getElementById('rsExpFill');
  const lv   = document.getElementById('rsExpLv');
  const lvN  = document.getElementById('rsExpLvNext');
  if(!val || !fill || !lv || !lvN) return;
  const d = _rsExp;
  /* 参戦したマスモンの名前はここの見出しで出す。**行を1つ足さずに名前を残すため**
     ―― 下のEXPの表は「ラベル+数値」だけにしたいので、名前を行の中へ混ぜない。
     【「の」でつながない】以前は `名前 + ' の経験値'` だった。名前は遊ぶ人が付けるので
     「の」で終わる名前だと `とてもながいなまえの の経験値` と助詞が二重になる
     (既定の「ほのお」でも `ほのお の経験値` と の が続いて読みにくい)。
     見出しは助詞を使わず全角空白で区切る = どんな名前でも壊れない。 */
  { const lblEl = document.querySelector('#rsExpBar .rs-exp-lbl');
    if(lblEl) lblEl.textContent = (d && d.name) ? (d.name + '　経験値') : 'マスモン経験値'; }
  const setFinal = (pct)=>{ fill.dataset.rsFinal = pct.toFixed(1) + '%'; fill.style.width = fill.dataset.rsFinal; };
  if(!d){
    // 値が無い欄も消さず「--」で残す(APEXから)
    val.textContent = '--'; lv.textContent = 'Lv --'; lvN.textContent = 'Lv --';
    setFinal(0);
    return;
  }
  if(rsAtCap(d)){
    /* レベル上限。バーは満タン固定。**この試合で到達した場合もここへ来る**
       (次のレベルは存在しないので `Lv 101` を出さない)。
       もらった経験値そのものは下の表(renderResultExpInfo)が出す。 */
    val.textContent = 'MAX';
    lv.textContent = 'Lv ' + d.toLevel;
    lvN.textContent = 'MAX';
    setFinal(100);
    return;
  }
  val.textContent = rsNum(d.toExp) + ' / ' + rsNum(d.toNeed);
  lv.textContent  = 'Lv ' + d.toLevel;
  lvN.textContent = 'Lv ' + (d.toLevel + 1);
  setFinal(rsExpPct(d.toExp, d.toNeed));
}
/* =====================================================================
   EXPの結果を「小さいラベル + 数値」の行にする(#mastermonResultInfo)

   以前はここが1つの文だった:
     `ほのお EXP+7698(うちマスモン撃破ボーナス+40) Lv.31に上昇！トレーニングチケット+19`
   3つの数字が全部**文の中に埋もれて**いて、詰まった画面では2行に折り返して塊になる。
   左カラムの台帳で「数字は文の一部でなく数字として立たせる」と決めたのに、
   右カラムだけがそれに反していた(批評の指摘)。

   **使うのは台帳と同じ .rs-led-row / .rs-led-name / .rs-led-val で、新しいCSSは足していない。**
   帯の見た目(左の罫・2行で切る -webkit-line-clamp)は行を並べると中身を切ってしまうので、
   `mastermon-result-info` のクラスを外して素の箱として使う。**idは残す**
   (検査ツールとレイドの noRecord 経路が id で掴んでいる)。
   箱の見た目(左の罫・行の高さ・入る行数)は style.css の `#resultScreen #mastermonResultInfo`
   がID起点で持っている。**ここから寸法をインラインで書かない**(2か所で1つの寸法を持たない)。
===================================================================== */
function renderResultExpInfo(){
  const el = document.getElementById('mastermonResultInfo');
  if(!el) return;
  el.innerHTML = '';
  const d = _rsExp;
  if(!d){ el.className = 'mastermon-result-info rs-in hidden'; return; }
  el.className = 'rs-in';
  /* lead=true の1行だけ「この列の大」にする(見た目は style.css の .rs-exp-gain)。
     左カードの「合計」と同じ字高で、右カードにも対になる大を1つ置くため。 */
  /* strong=true は「左のラベル側を立たせる行」。上がったレベル(`Lv+2`)は
     ラベルの位置にあるが**この試合で起きたこと**なので、灰色の小さい字では弱い。 */
  const row = (label, value, off, lead, strong)=>{
    const r = document.createElement('div');
    r.className = 'rs-led-row' + (lead ? ' rs-exp-gain' : '') + (strong ? ' rs-exp-lvup' : '');
    const n = document.createElement('span');
    n.className = 'rs-led-name';
    n.textContent = label;
    const v = document.createElement('span');
    v.className = 'rs-led-val' + (off ? ' rs-led-off' : '');
    v.textContent = value;
    r.appendChild(n); r.appendChild(v);
    el.appendChild(r);
  };
  if(d.capped){
    // 最高レベルなのでEXPは入らない。代わりのゴールドは台帳の「Lv上限ボーナス」に出ている
    row('獲得EXP', '--', true, true);
  } else {
    row('獲得EXP', rsNum(d.expGain), false, true);
    // 値が無い欄も消さずに「--」で残す(台帳と同じ流儀。次に何を狙えばいいかが分かる)
    row('撃破ボーナス', d.bonusExp > 0 ? ('+' + rsNum(d.bonusExp)) : '--', !(d.bonusExp > 0));
    /* 【いくつ上がったかを左に出す】以前は「トレーニングチケット +2」だけで、
       **レベルがいくつ上がったのかが画面のどこにも出ていなかった**(バーは上がった後の
       位置しか見せない)。チケットの枚数=上がったレベル数なので、同じ行の左を
       `Lv+2`(この列の主役の次に強い)、右を `トレーニングチケット2枚` にする。
       レベルが上がらなかった試合は行ごと出さない ―― 「Lv+0」は伝える中身が無い。 */
    if(d.levelsGained > 0){
      row('Lv+' + rsNum(d.levelsGained), 'トレーニングチケット+' + rsNum(d.levelsGained) + '枚', false, false, true);
    }
  }
}
/* EXPバーを伸ばす演出。**登録の対話のあとにも単独で呼ぶ** ――
   mastermonRegisterConfirmBtn は演出が終わってからEXPを付けるので、
   切り出しておかないと「登録した試合だけバーが動かない」になる。 */
function playExpBarSequence(){
  const fill = document.getElementById('rsExpFill');
  const val  = document.getElementById('rsExpVal');
  const d = _rsExp;
  // 試合前から上限だった場合は動かす物が無い。**この試合で到達した場合は動かす**(下で満タンに着地させる)
  if(!fill || !d || d.capped) return;
  const atCap = rsAtCap(d);
  const setW = (p)=>{ fill.style.width = Math.max(0, Math.min(100, p)).toFixed(1) + '%'; };
  // 伸び始めは「試合前の位置」から
  fill.style.transition = 'none';
  setW(rsExpPct(d.fromExp, d.fromNeed));
  void fill.offsetWidth;
  fill.style.transition = '';
  /* 上限に達した試合は**満タンで終わる**。次のレベルは無いので 0 へ戻さない
     (戻すとバーが空のまま残り、上限に着いたのに何も伸びていないように見える)。 */
  const finalPct = atCap ? 100 : rsExpPct(d.toExp, d.toNeed);
  if(d.levelsGained > 0 && !atCap){
    // レベルアップは満タンまで伸ばして弾け、0から次のレベルぶんを続けて伸ばす
    rsStep(20,  ()=> setW(100));
    rsStep(300, ()=>{ fill.style.transition = 'none'; setW(0); void fill.offsetWidth; fill.style.transition = ''; });
    rsStep(340, ()=> setW(finalPct));
  } else {
    rsStep(20, ()=> setW(finalPct));
  }
  if(val && !atCap) rsCountUp(val, d.toExp, v=> rsNum(v) + ' / ' + rsNum(d.toNeed));
}
/* 2枚目(獲得したもの)を丸ごと描き直す。**呼ぶのは showResultNow / raidShowResult の
   終わり際と relayoutResult の3か所だけ。** handleMastermonPostMatch がEXPと
   Lv上限ボーナスを確定させた後でないと、台帳の合計とEXPバーが揃わない。 */
function renderResultRewards(){
  renderResultLedger();
  renderResultExpBar();
  renderResultExpInfo();
}
/* 登録/スキップのあと、中身を描き直してから測り直す。
   fitResultScreen() だけを呼んでいた頃は、EXP欄が増えたあとの高さで測れていなかった。 */
function relayoutResult(){
  renderResultRewards();
  fitResultScreen();
}
/* バッジのSEは**演出のバッジ段で**鳴らす。renderResultBadges の中で即時に鳴らしていた頃は
   画面の演出より2秒早く鳴っていた。 */
function rsPlayBadgeSe(){
  const se = _rsBadgeSe;
  _rsBadgeSe = null;
  if(se === 'best'){
    if(typeof playBestUpdateOnce === 'function') playBestUpdateOnce();
  } else if(se === 'celebrate' && typeof playSsrJackpotOnce === 'function'){
    playSsrJackpotOnce();
    rsStep(700, ()=>{ if(typeof playSsrJackpotOnce === 'function') playSsrJackpotOnce(); });
  }
}
/* =====================================================================
   入場演出(タイムラインは設計 §6)

   ・呼ぶのは showResultNow / raidShowResult の**最後**(fitResultScreen の後)。
     handleMastermonPostMatch がEXPの行と登録の対話を後から足すので、
     それより前で始めると中身が揃う前を演出してしまう。
   ・2枚目はページを送ったときに1回だけ走らせる(最初から走らせない)。
===================================================================== */
function playResultSequence(){
  /* 【鳴らす音を消さずに持ち越す】rsClearSequence() は「予約を全部捨てる」後始末で、
     その中で _rsBadgeSe(記録更新の音)も null にする。**その掃除をこの関数の頭で
     呼んでいるので、showResultNow が控えたばかりの音が鳴る前に消えていた**
     (自己ベストを更新しても音が鳴らない、として実機で報告された)。
     掃除は状態を作り直すために要るので、音だけ持ち越す。 */
  const keepSe = _rsBadgeSe;
  rsClearSequence();
  _rsBadgeSe = keepSe;
  const scr = document.getElementById('resultScreen');
  if(!scr || scr.classList.contains('hidden')) return;
  scr.classList.add('rs-seq-run');
  _rsSeqOn = true;
  _rsPage2Done = false;
  rsStep(0,   ()=> scr.classList.add('rs-panels-in'));
  rsStep(120, ()=> rsShow('#rsRankCard, #rsHero .rs-rank-wrap'));   // 順位の札と見出しは同時に入る
  rsStep(320, ()=> rsShow('#rsMatchMeta, #resultSub, #resultDeathCause, #resultHighlight'));
  rsStep(480, ()=> rsShow('#rsHero .rs-hero-art'));
  // 統計3つは左から順に。数字は 260ms でカウントアップする
  const stats = document.querySelectorAll('#rsPerf .resultStats > .rs-in');
  stats.forEach((el, i)=> rsStep(640 + i*60, ()=> el.classList.add('rs-shown')));
  rsStep(640, ()=> rsCountStats());
  rsStep(880, ()=> rsShow('#resultSquadInfo'));
  /* バッジのSEはここで鳴らす。**バッジ自体は2枚目にあるが、2枚目を開かない人にも
     自己ベスト更新の音は届けたい**ので、1枚目の演出の締めに寄せている
     (設計の「バッジ段」から1つ手前へ ―― 鳴らない経路を作らないための判断)。 */
  const late = mfxOn() ? MFX.countMs - RS_COUNT_MS : 0, best = mfxBestReady() && _rsBadgeSe === 'best';   // 自己最高の一幕(match_fx.js)が出るときは、音もそちらが鳴らす
  if(best) _rsBadgeSe = null;
  rsStep(1000 + late, ()=> rsPlayBadgeSe());
  // 昇格の演出 → 帯(レベルアップ・降格・盾)の順。早送りしても出す
  const tail = ()=>{
    const r = _rsRankUp, band = ()=> showMilestones(resultMilestones());
    if(!(r && !r.demoted && (r.promoted || r.divUp) && rankUpPlay(r, band))) band();
  };
  // ボタンを押して早送りしたときは出さない(一幕がボタンの上に重なって、押した操作が消えるため)
  if(best) rsStep(1250 + late, ()=>{ if(!_rsTapBtn && !mfxBest(tail)) tail(); });
  else _rsTimers.push(setTimeout(tail, 1250 + late));
}
/* 2枚目の演出。台帳の行を順に出し、合計とEXPバーで締める。
   **1枚目の演出が早送りで終わっていても走る** ―― 2枚目へ送る操作(詳細›のタップ・
   横スワイプ)自体が早送りを起こすので、ここで演出の下ごしらえをやり直す。
   1枚目はもう見せ終わっているので .rs-shown を付けたままにし、2枚目だけ外す。 */
function playResultPage2Sequence(){
  if(_rsPage2Done) return;
  _rsPage2Done = true;
  const scr = document.getElementById('resultScreen');
  if(!scr || scr.classList.contains('hidden')) return;
  document.querySelectorAll('#resultPage1 .rs-in').forEach(el=> el.classList.add('rs-shown'));
  document.querySelectorAll('#resultPage2 .rs-in').forEach(el=> el.classList.remove('rs-shown'));
  scr.classList.add('rs-seq-run', 'rs-panels-in');
  _rsSeqOn = true;
  const rows = Array.prototype.slice.call(document.querySelectorAll('#rsLedgerRows .rs-led-row'));
  rows.forEach((row, i)=> rsStep(60 + i*RS_ROW_STAGGER, ()=>{
    row.classList.add('rs-shown');
    rsCountLedgerRow(row);
  }));
  const t = Math.max(500, 60 + rows.length * RS_ROW_STAGGER);
  rsStep(t, ()=>{
    rsShow('#rsLedgerSubtotal');
    rsCountLedgerRow(document.getElementById('rsLedgerSubtotal'));
  });
  rsStep(t + 110, ()=> rsShow('#rsLedgerMults, #rsLedgerMults .rs-in'));
  rsStep(t + 230, ()=>{
    rsShow('#rsLedgerTotal');
    // ゴールドとダイヤは最後にまとめて回る(合計が主役)
    const g = document.getElementById('rsTotalGold');
    const d = document.getElementById('rsTotalDia');
    for(const el of [g, d]){
      if(!el || !el.dataset.rsTo) continue;
      // 回すのは数字だけ。アイコン(SVG)は消さない
      rsCountUp(rsValNumEl(el), parseInt(el.dataset.rsTo, 10) || 0, rsNum);
    }
  });
  rsStep(t + 420, ()=>{ rsShow('#rsExpBar'); playExpBarSequence(); });
  rsStep(t + 700, ()=> rsShow('#mastermonResultInfo, #rsProgress .rs-lead-record'));
  rsStep(t + 800, ()=> rsShow('#resultBadges'));
  rsStep(t + 950, ()=> finishResultSequence());
}
/* =====================================================================
   操作バーの出し分け(設計 §8)

   「レイドか」と「今どのページか」を**この関数1つで決める。** 分けて .hidden を
   触ると、resultGoPage() が後から上書きしてレイドで「ランキング」が復活する。
     1枚目 = ⟳もう一度 / トップ画面へ / 詳細›
     2枚目 = ランキング(レイドはレイドランキング) / マイ記録 / マスモン / シェア / ‹もどる
===================================================================== */
function updateResultActions(o){
  o = o || {};
  if(o.isRaid !== undefined) _rsIsRaid = !!o.isRaid;
  const isRaid = _rsIsRaid;
  const page = (o.page !== undefined) ? (o.page ? 1 : 0) : resultPageIdx;
  const canReplay = (o.canReplay !== undefined) ? !!o.canReplay : canReplayAgain();
  const set = (id, show)=>{ const b = document.getElementById(id); if(b) b.classList.toggle('hidden', !show); };
  const p1 = (page === 0);
  set('replayAgainBtn',  p1 && canReplay);
  set('replayBtn',       p1);
  set('resultDetailBtn', p1);
  set('resultBackBtn',   !p1);
  set('viewRankingBtn',  !p1 && !isRaid);
  set('viewMyStatsBtn',  !p1 && !isRaid);
  set('viewRaidRankBtn', !p1 && isRaid);
  set('viewMastermonBtn', !p1);
  set('shareResultBtn',   !p1);
}
/* ===== 段位(数字と表は data.js) =====
   **RPを動かすのは rankOnMatchEnd だけ。** 呼ぶのは showResultNow と raidShowResult の
   1回ずつで、どちらも game.over ガードの内側なので1試合1回が保証されている。 */
// RPの内訳(1位+60 撃破+9 参加−12、ソロは×0.5)。減った理由が分かるようにチップの後ろへ添える
function rankDetailText(d){
  if(!d || !d.rows.length) return '';
  return `<small class="rankrp-detail">${d.rows.map(x=> `${x.label}${x.rp > 0 ? '+' : x.rp < 0 ? '−' : ''}${Math.abs(x.rp)}`).join(' ')}${d.mult !== 1 ? ` ×${d.mult}` : ''}</small>`;
}
/* 順位の母数。**チーム戦の順位はチーム単位なので、人数で割ると最下位でも上位あつかいになる。** */
function rankFieldSize(){
  return RANK_V2 && isTeamMatch() ? new Set(entities.map(e=> e.teamId)).size : entities.length;
}
function rankOnMatchEnd(o){
  if(game.trainingRange) return null;      // 射撃訓練場は勝敗が無い
  // 「やさしい」は段位RPも動かさない(判定は matchDifficultyRanked() 1つ)
  if(typeof matchDifficultyRanked==='function' && !matchDifficultyRanked()) return null;
  if(typeof addRankRp!=='function') return null;
  // 第2引数=そのモンスターの取り分。ランキングの「モンスター別RP」はこの集計を送っている
  const detail = RANK_V2 ? rankRpDetail(o) : null;   // 足す前の段位で計算する
  const res = addRankRp(detail ? detail.total : rankRpForMatch(o), o && o.element);
  res.detail = detail;                 // 内訳(rows)と倍率。参加RPの行も入っている
  res.entry = detail && (!o || o.mode!=='raid') ? rankFee(res.before.id) : 0;
  res.rewards = rankClaimRewards();   // 届いた段位の報酬はその場で渡す
  updateAccountBar();
  return res;
}
/* 段位のチップを作る関数はここにあったが、**ヘッダーから段位を外したので消した**
   (2026-08-15。ヘッダーが詰まって名前が省略されるため)。
   段位はロビーの #lobbyRankPanel が自前の作りで大きく出している。 */
/* この試合の主役(自己ベスト更新・段位アップ)を、チップより一段上の1行へ格上げする。

   **見た目は「次の報酬」と同じ札(.rs-next)を借りている。** バッジ棚(#resultBadges)は
   段の高さを --rs-badge-row で決め打ちしてあり、棚の中に大きい物を作ると
   その計算がその場で崩れる。だから主役は棚の外へ出す。
   専用のクラスが要るならA班へ(ここでは新しいCSSを足していない)。
   クラス名は `rs-` 接頭辞。**`rank` の単独名は使わない**
   (`.resultScreen .rank` = 順位の巨大文字と衝突して46pxになった事故がある)。

   【「他1」をやめた(2026-08-29)】以前は1件目だけ出して残りを `　他1` と件数に畳んでいた。
   ・**何が起きたのかを一言も伝えない数字**が、文の中に裸で残る(批評の指摘)。
   ・かといって2件目を同じ行へ足すと入らない ―― この札の本文は1行・省略記号付き
     (`.rs-next-body` は white-space:nowrap)。iPhone12横持ちの実測で本文に使える幅は
     約250pxで、1件目の「自己ベスト 撃破 12」で既に160px使う。足せば黙って切れる。
   そこで**2件目以降は件数に畳まず、バッジ棚のチップとして中身ごと出す**(戻り値で返す)。
   札は主役1件、棚がその他 ―― もともとこの画面が持っている段付けにそのまま乗る。 */
function rsRenderLeadRecord(list){
  const col = document.getElementById('rsProgress');
  /* 差し込み先はバッジ棚。**以前は「次の報酬」の欄を目印にしていた**が、
     その欄は発注者判断で無くなった(レベルアップの報酬はチケットだけなので、
     EXPの行が実際にもらった数で同じことを言っている)。 */
  const anchor = document.getElementById('resultBadges');
  let el = col ? col.querySelector('.rs-lead-record') : null;
  if(!col || !anchor) return [];
  if(!list || !list.length){ if(el) el.remove(); return []; }   // 祝いごとが無い試合は札ごと出さない
  if(!el){
    el = document.createElement('div');
    el.className = 'rs-next rs-lead-record rs-in';
    col.insertBefore(el, anchor);   // 「この試合の記録」→ チップ の順
  }
  el.innerHTML = '';
  const lbl = document.createElement('span');
  lbl.className = 'rs-next-lbl';
  lbl.textContent = 'この試合の記録';
  const body = document.createElement('span');
  body.className = 'rs-next-body';
  /* **list の中身はHTML**(先頭に RS_ICONS のSVGが付く)。組み立てるのは
     renderResultBadges だけで、中身は定数の文言と数字しか通していない。 */
  body.innerHTML = list[0].html;
  el.appendChild(lbl); el.appendChild(body);
  return list.slice(1);   // 札に載せられなかったぶん(棚のチップへ回す)
}
/* リザルトの記録バッジ。
   **平坦にしない。** 以前は「自己ベスト」も「称号獲得」も同じ大きさ・同じ枠のチップで
   7個並び、この試合で一番嬉しい事実(自己ベスト)と15件のうちの1つ(称号)が同格だった。
   さらに `称号獲得「◯◯」` という同じ4文字+カギカッコが5〜6回反復して、
   値(称号名)より飾りのほうが長かった(批評の指摘)。
     ・主役(自己ベスト更新・段位アップ) … 棚の外の札へ格上げ(rsRenderLeadRecord)
     ・称号                             … **1つのチップに畳む**(`〈記章〉称号 +17`)
     ・シーズンSP・段位RP               … 素のチップのまま
   アイコンは data.js の RS_ICONS(単色SVG)。**絵文字は使わない**(2026-08-29)。
   返すのは「SEを鳴らすべきか」だけ(鳴らすのは演出のバッジ段)。 */
function renderResultBadges(o){
  const el = document.getElementById('resultBadges');
  if(!el) return null;
  _rsRankUp = (o.rank && o.rank.before) ? o.rank : null;   // 昇格の演出(rankUpPlay)と、降格・盾の帯(showMilestones)
  const leads = [];    // 棚の外の札へ上げるもの
  const badges = [];   // 棚のチップ
  const globalKillsBest = o.kills>0 && o.kills > o.prevBestKills;
  const globalDamageBest = o.damage>0 && o.damage > o.prevBestDamage;
  // モンスター毎の最高記録更新(全体ベストと重複しない場合のみ)
  const elemLabel = o.elementLabel || 'このモンスター';
  const monsterKillsBest = !globalKillsBest && o.kills>0 && o.kills > (o.prevElemBestKills||0);
  const monsterDamageBest = !globalDamageBest && o.damage>0 && o.damage > (o.prevElemBestDamage||0);
  /* 【絵文字を使わない】札もチップもアイコンは data.js の RS_ICONS(単色SVG)から取る。
     色は使う側のCSSが決めるので、金の札でも灰のチップでも同じ文字列が使える。
     **段位は RANKS の絵文字を使わず、紋章(rankEmblemHtml)を出す。**
     数字は rsNum(4桁以上を3桁区切り)。**リザルトの数字はここも含めて全部同じ書式。** */
  const icoBest = rsIconHtml('best'), icoRank = rsIconHtml('rank');
  if(globalKillsBest)  leads.push({ html:`${icoBest}自己ベスト 撃破 ${rsNum(o.kills)}` });
  if(globalDamageBest) leads.push({ html:`${icoBest}自己ベスト ダメージ ${rsNum(o.damage)}` });
  if(monsterKillsBest)  leads.push({ html:`${icoBest}${elemLabel}の最高 撃破 ${rsNum(o.kills)}` });
  if(monsterDamageBest) leads.push({ html:`${icoBest}${elemLabel}の最高 ダメージ ${rsNum(o.damage)}` });
  const rankTxt = o.rank ? (o.rank.after.label || o.rank.after.name) : '', icoTier = o.rank ? rankEmblemHtml(o.rank.after.id, { size:22, frame:false }) : icoRank;
  /* 段位アップは棚に**同じことを言うチップ(`〈記章〉石 +40 RP`)が必ず出る**ので、
     札からあふれたときは棚へ回さない(dup=同じ話題が棚にある)。 */
  if(o.rank && (o.rank.promoted || o.rank.divUp) && !o.rank.demoted) leads.push({ html:`${icoTier}${o.rank.promoted ? '段位アップ' : '昇格'} ${rankTxt}`, dup:true });
  // 札は主役1件だけ。あふれたぶんは件数に畳まず、そのままチップにして棚のいちばん前へ置く
  for(const e of rsRenderLeadRecord(leads)){
    if(!e.dup) badges.push(`<span class="result-badge rs-lead-extra">${e.html}</span>`);
  }

  // 称号は1つに畳む。**`称号獲得「」` を繰り返さない** ―― 少ないうちは名前そのものを出す
  const globalNewIds = new Set((o.newTitles||[]).map(t=>t.id));
  const titles = (o.newTitles||[]).slice();
  for(const t of (o.elemNewTitles||[])){ if(!globalNewIds.has(t.id)) titles.push(t); }
  const titleGot = titles.length > 0;
  // 取った称号の記章そのものを並べる(3つまで。棚の高さは変えない)
  const icoTitle = titles.slice(0, 3).map(titleIconHtml).join('');
  if(titles.length === 1){
    badges.push(`<span class="result-badge title">${icoTitle}${titles[0].name}</span>`);
  } else if(titles.length === 2){
    badges.push(`<span class="result-badge title">${icoTitle}${titles[0].name}・${titles[1].name}</span>`);
  } else if(titles.length > 2){
    badges.push(`<span class="result-badge title">${icoTitle}称号 +${titles.length}</span>`);
  }
  if(o.seasonSp>0) badges.push(`<span class="result-badge season">${rsIconHtml('season')}シーズン +${rsNum(o.seasonSp)} SP</span>`);
  if(o.rank && (o.rank.delta !== 0 || o.rank.shieldUsed)){
    const sign = o.rank.delta > 0 ? '+' : '';
    badges.push(`<span class="result-badge rankrp">${icoTier}${rankTxt} ${sign}${rsNum(o.rank.delta)} RP${rankDetailText(o.rank.detail)}</span>`);
  }
  if(o.rank && o.rank.shieldUsed) badges.push(`<span class="result-badge rankrp">${icoTier}守りの盾で残留 あと${o.rank.shield}枚</span>`);
  if(o.rank && o.rank.demoted) badges.push(`<span class="result-badge rankrp">${icoTier}${o.rank.after.label} に降格</span>`);
  if(o.rank && o.rank.rewards && o.rank.rewards.length){
    const dia = o.rank.rewards.reduce((n, x)=> n + x.reward.reduce((m, y)=> m + (y.dia||0), 0), 0), gold = o.rank.rewards.reduce((n, x)=> n + x.reward.reduce((m, y)=> m + (y.gold||0), 0), 0);
    badges.push(`<span class="result-badge rankrp">${icoTier}段位報酬 ${dia ? `💎${dia} ` : ''}🪙${rsNum(gold)}</span>`);
  }
  /* 畳んだので通常は3個以内に収まるが、上限は残しておく(棚の段数は決め打ちのため) */
  const MAX_RESULT_BADGES = 6;
  const shown = badges.length > MAX_RESULT_BADGES
    ? badges.slice(0, MAX_RESULT_BADGES).concat(`<span class="result-badge more">+他${badges.length-MAX_RESULT_BADGES}件</span>`)
    : badges;
  el.innerHTML = shown.join('');
  el.classList.toggle('hidden', badges.length===0);
  /* リザルトSE: **ここでは鳴らさず「鳴らすべきか」を返すだけ。**
     以前はこの中で即時に鳴っていて、画面の演出より2秒早く音だけ先に出ていた。
     実際に鳴らすのは演出のバッジ段(rsPlayBadgeSe)。
       ・'best'      = 全体の自己ベスト更新 → 専用SE(提供動画音声)を1回だけ。
                       重複時はこれを優先(SSR獲得SEは鳴らさない)
       ・'celebrate' = 称号獲得 / モンスター毎の最高記録更新 → SSR獲得SEを2回 */
  const globalBestUpdate = globalKillsBest || globalDamageBest;
  const otherCelebrate = monsterKillsBest || monsterDamageBest || titleGot;
  return globalBestUpdate ? 'best' : (otherCelebrate ? 'celebrate' : null);
}
/* 1試合ぶんの成績。通常戦とレイドで同じ形にしておく(集計側で分岐を増やさないため)。
   **記録は後から遡れない**ので、増やすならプレイ前に入れる。 */
function matchOutcomeFields(){
  const er = window.__aramonErr || { n:0 }, errs = er.n ? { err: er.n, em: er.m } : {};   // 前の記録から今までに出たエラー(無ければ付けない)
  window.__aramonErr = { n:0, m:'' };
  return {
    ...errs,
    sec: Math.round(player && player.deathAt ? player.deathAt : matchTime), // 1試合の長さ(秒)
    kills: player ? player.kills : 0,
    dmg: player ? Math.round(player.damageDealt) : 0,
    skin: (typeof currentEquippedSkinId==='function') ? (currentEquippedSkinId() || null) : null,
  };
}
/* =====================================================================
   Xへのシェア(共有シート → Xアプリ)

   ・**Xのツイート用URLには画像を添付できない。** 画像付きで投稿する唯一の道が
     Web Share API Level 2(navigator.share({files})) で、OSの共有シートを経由する。
   ・share() は**ユーザー操作のハンドラから同期的に**呼ばないとiOSに撥ねられる。
     そのため画像(File)はこの画面を開いた時点で作り終え、タップでは share() を呼ぶだけにする。
   ・画像の絵柄は render.js の shareCardCanvas(spec) が描く。**画面ごとの違いはspecの作り方だけ**で、
     入口を足すときは buildXxxShare() を1つ書いて openShareOverlay() へ渡せばよい。
   ===================================================================== */
let _shareState = { file:null, text:'', seq:0 };
function shareFilesSupported(f){
  return !!(navigator.canShare && navigator.share && f && navigator.canShare({ files:[f] }));
}
const SHARE_HINTS = {
  ready:       'ボタンを押すと共有メニューが開きます。そこで X を選んでください',
  unsupported: 'この端末では画像を直接渡せません。画像を長押しして保存 →「投稿画面を開く」→ 投稿画面で添付してください',
  sharing:     '共有メニューを開いています…',
  done:        '共有メニューを開きました。投稿画面の本文が空のときは貼り付けてください（コピー済みです）',
  error:       '共有できませんでした。画像を長押しして保存し、「投稿画面を開く」から投稿してください',
  building:    '',
};
function setShareState(state){
  const ov = document.getElementById('shareOverlay');
  if(!ov) return;
  ov.dataset.state = state;
  const hint = document.getElementById('shareHint');
  if(hint) hint.textContent = SHARE_HINTS[state] || '';
}
/* spec(絵柄の設計図)と text(投稿文)を受け取って画面を開き、Fileまで作る。
   **await を挟むのはこちら側だけ**(タップのハンドラでは挟まない)。 */
async function openShareOverlay(spec, text){
  const ov = document.getElementById('shareOverlay');
  if(!ov || typeof shareCardCanvas!=='function'){ pushToast('シェア機能を読み込めませんでした'); return; }
  const seq = ++_shareState.seq;              // 連打・開き直しで古い生成結果を捨てる
  _shareState.file = null;
  _shareState.text = text || '';
  document.getElementById('shareTextBox').textContent = _shareState.text;
  document.getElementById('shareOpenXBtn').href = 'https://x.com/intent/post?text=' + encodeURIComponent(_shareState.text);
  document.getElementById('sharePreviewImg').src = '';
  setShareState('building');
  ov.classList.remove('hidden');
  try{
    // フォント未解決のまま描くと文字幅が変わるので待つ。来なくても描けるよう握りつぶす
    if(document.fonts && document.fonts.ready) await document.fonts.ready;
  }catch(err){}
  if(seq !== _shareState.seq) return;
  await shareLoadArt(spec);
  if(seq !== _shareState.seq) return;
  let canvas = null;
  try{ canvas = shareCardCanvas(spec); }
  catch(err){ console.warn('シェア画像を作れませんでした', err); }
  if(seq !== _shareState.seq) return;
  if(!canvas){ setShareState('error'); return; }
  document.getElementById('sharePreviewImg').src = canvas.toDataURL('image/png');
  const file = await shareCardFile(spec, 'aramon.png', canvas);
  if(seq !== _shareState.seq) return;
  _shareState.file = file;
  if(shareFilesSupported(file)){ setShareState('ready'); }
  else { setShareState('unsupported'); copyShareText(true); }   // 貼り付けだけで済むようにしておく
}
function closeShareOverlay(){
  _shareState.seq++;                          // 進行中の生成を無効化する
  _shareState.file = null;
  const ov = document.getElementById('shareOverlay');
  if(ov) ov.classList.add('hidden');
  const img = document.getElementById('sharePreviewImg');
  if(img) img.src = '';                       // 1MB級のdataURLを抱えたままにしない
}
/* 【重要】この関数に await を絶対に足さないこと。
   navigator.share はタップ直後に同期で呼ぶ必要があり、await を挟むと
   ユーザー操作の資格が切れて iOS が NotAllowedError で撥ねる。 */
function onShareBtnTap(){
  const f = _shareState.file;
  if(!shareFilesSupported(f)){ setShareState('unsupported'); copyShareText(); return; }
  setShareState('sharing');
  const p = navigator.share({ files:[f], text:_shareState.text });   // ← 先にこれ
  // Xのアプリが画像だけ受け取って本文を捨てることがあるので、同じタップの中でコピーもしておく
  copyShareText(true);                                              // ← 順序を逆にしない
  p.then(()=>{ setShareState('done'); })
   .catch(err=>{
     // 共有メニューを閉じただけ(AbortError)は失敗ではない。黙って元へ戻す
     if(err && err.name === 'AbortError'){ setShareState('ready'); return; }
     console.warn('シェアに失敗', err);
     setShareState('error');
   });
}
function copyShareText(silent){
  const t = _shareState.text || '';
  const ok = ()=>{ if(!silent) pushToast('投稿する文をコピーしました'); };
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(t).then(ok).catch(()=>{ if(shareLegacyCopy(t)) ok(); });
    return;
  }
  if(shareLegacyCopy(t)) ok();
}
// clipboard APIが無い/拒否された端末向けの保険。*のuser-select:noneを避けるためtextareaを使う
function shareLegacyCopy(t){
  const ta = document.createElement('textarea');
  ta.value = t; ta.dataset.noPopup = '1';   // 印が無いと、文字入力の共通ポップアップが開いてしまう(input.js)
  ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
  document.body.appendChild(ta);
  ta.select(); ta.setSelectionRange(0, t.length);
  let ok = false;
  try{ ok = document.execCommand('copy'); }catch(err){}
  ta.remove();
  return ok;
}
/* 投稿文の組み立て。**URLは必ず最後の行に単独で置く**(Xのプレビューが安定する)。
   Xは URL=23 / 日本語=2 / ASCII=1 で数えて上限280。溢れたら数値行から削る。 */
function shareTextUnits(s){
  let n = 0;
  for(const ch of String(s||'')) n += (ch.charCodeAt(0) < 0x80) ? 1 : 2;
  return n;
}
function buildShareText(lines, tags, url){
  const body = (lines||[]).filter(Boolean).map(String);
  const tagLine = [SHARE_TAG].concat(tags||[]).join(' ');
  /* 末尾は【空行 → タグ → PWAの案内 → URL】で全カード共通。**この並びを画面ごとに変えない。**
     URLは必ず最後の行に単独で置く(Xのプレビューが安定する)。 */
  const tail = ['', tagLine, SHARE_PWA_HINT, url || SHARE_URL];
  // URLはXが一律23文字で数えるので、実文字ぶんは足さず23として見積もる
  const fixed = shareTextUnits(tail.slice(0, -1).join('\n')) + 23 + 2;
  while(body.length > 1 && shareTextUnits(body.join('\n')) + fixed > SHARE_TEXT_MAX_UNITS) body.pop();
  return body.concat(tail).join('\n');
}
// シェアに出すプレイヤー名。ランキング登録名をそのまま使う
function sharePlayerName(){
  const el = document.getElementById('playerNameInput');
  const raw = el ? (el.value||'').trim() : '';
  return raw ? raw.slice(0, 12) : '名無しのモンスター';
}
/* カードに使う絵をそろえる。モンスターは立体の立ち姿を大きく焼き、背景は景色の絵を読む。
   **どちらも間に合わなければあきらめて先へ進む**(立体→いつもの絵 / 景色→光条。シェアは止めない)。 */
const SHARE_MON_PX = 1000, SHARE_ART_WAIT_MS = 6000;
async function shareLoadArt(spec){
  const until = Date.now() + SHARE_ART_WAIT_MS, wait = ms=> new Promise(r=> setTimeout(r, ms));
  const load = src=> Promise.race([ new Promise(ok=>{ const im = new Image(); im.onload = ()=> ok(im); im.onerror = ()=> ok(null); im.src = src; }), wait(SHARE_ART_WAIT_MS).then(()=> null) ]);
  const mon = async ()=>{
    const m3 = window.__aramonMon3D, m = spec.mon;
    if(!m || !m3 || !m3.has(m.element)) return null;
    const cv = stageCanvas();
    if(!lobbyStage3D && cv) lobbyStage3D = m3.stage(cv);
    while(lobbyStage3D && Date.now() < until){
      const u = lobbyStage3D.snap(m.element, m.skin || null, SHARE_MON_PX, SHARE_MON_PX, MON_SHOT_YAW);
      if(!u) return null;
      if(u !== 'loading') return load(u);
      await wait(120);
    }
    return null;
  };
  try{
    const [im, bg] = await Promise.all([mon(), spec.bg ? load(spec.bg) : null]);
    if(im) spec.image = im;
    spec.pics = {}; await Promise.all((spec.chips || []).flatMap(c=> c && c.imgs || []).map(async u=>{ const i = await load(u); if(i) spec.pics[u] = i; }));   // 札に描く紋章
    if(bg) spec.bgImg = bg;
  }catch(err){ console.warn('シェア画像の絵を用意できませんでした', err); }
}
// 戦った場所の景色(リアル版も同じ絵)
function shareMapBg(){ return `images/map_${isSelectableMap(game.activeMapKey) ? game.activeMapKey : 'wild'}_l.jpg`; }
/* モンスターの絵。装備スキンがあればそれを反映する。
   **未ロードなら null**(カード側がプレースホルダに切り替える)。 */
function shareArtImage(elementKey, skinId){
  if(typeof skinnedImage==='function' && skinId){
    const s = skinnedImage(skinId, 'icon');
    if(s && (typeof imgIsReady!=='function' || s instanceof HTMLCanvasElement || imgIsReady(s))) return s;
  }
  const base = (typeof monsterImages!=='undefined') ? monsterImages[elementKey] : null;
  if(base && (typeof imgIsReady!=='function' || imgIsReady(base))) return base;
  return null;
}
function shareBindUi(){
  const on = (id, fn, stop)=>{
    const el = document.getElementById(id);
    if(el) el.addEventListener('click', (e)=>{ if(stop) e.stopPropagation(); fn(e); });
  };
  on('closeShareBtn', closeShareOverlay);
  on('shareDoBtn', onShareBtnTap);
  on('shareCopyBtn', ()=>copyShareText(false));
  // 背景をタップしたら閉じる(枠の中は閉じない)
  const ov = document.getElementById('shareOverlay');
  if(ov) ov.addEventListener('click', (e)=>{ if(e.target === ov) closeShareOverlay(); });

  // --- 各画面の入口 ---
  on('shareResultBtn', ()=>{
    if(!_lastResultShare){ pushToast('シェアできる記録がありません'); return; }
    openShareOverlay(_lastResultShare.spec, _lastResultShare.text);
  });
  on('shareRankBtn',     ()=>openRankShare(false));
  on('shareRaidRankBtn', ()=>openRankShare(true));
  /* SSR獲得画面は**どこを触っても次へ進む**ので、スキップボタンと同じく伝播を止める。
     シェア画面を閉じると獲得画面が残り、そのままタップで次へ進める。 */
  on('ssrRevealShareBtn', ()=>{
    const s = _lastSkinShare;
    if(s) openShareOverlay(s.spec, s.text);
  }, true);
}
// 直前に獲得したスキン(SSR獲得画面・ガチャ結果の両方が参照する)
let _lastSkinShare = null;
function setLastSkinShare(skinId){ _lastSkinShare = buildSkinShare(skinId); }

/* ---- 各画面のカード(spec)と投稿文 --------------------------------------
   入口を足すときはここに1つ関数を書き、{spec, text} を返して openShareOverlay へ渡す。
   render.js 側には手を入れない。                                            */
const SHARE_ACCENT = {
  win:  { accent:'#f4c430', accent2:'#5a3a12' },
  lose: { accent:'#6fa8ff', accent2:'#16294a' },
  raid: { accent:'#c07bff', accent2:'#39185e' },
  mm:   { accent:'#7fd4a0', accent2:'#14402c' },
  ssr:  { accent:'#ff8fd1', accent2:'#4a1030' },
};
// リザルトは表示のその場で作って持っておく(playerも報酬も後から読み直せない)
let _lastResultShare = null;
// ランキングのタブ名。シェアの見出しと投稿文の両方で使う
const RANKING_MODE_LABEL = { kills:'キル数', damage:'ダメージ数',
  mastermonLevel:'マスモンLv', mastermonRebirth:'転生回数', mastermonStatTotal:'ステ合計',
  rankPoint:'段位', rankRpSum:'モンスター別RP' };
/* ランキングをシェアできるのは「自分が一覧に載っているとき」だけ。
   載っていないときはボタンごと消す(押しても出せない順位を見せない)。
   一覧を描くたびに setRankShareTarget() で更新する。 */
let _rankShareInfo = null, _raidRankShareInfo = null;
function setRankShareTarget(raid, info){
  if(raid) _raidRankShareInfo = info || null;
  else     _rankShareInfo = info || null;
  const btn = document.getElementById(raid ? 'shareRaidRankBtn' : 'shareRankBtn');
  if(btn) btn.classList.toggle('hidden', !info);
}
function openRankShare(raid){
  const info = raid ? _raidRankShareInfo : _rankShareInfo;
  if(!info){ pushToast('ランキングに自分の記録がありません'); return; }
  const s = buildRankShare({ ...info, raid });
  openShareOverlay(s.spec, s.text);
}
function shareMapLabel(){
  const key = (game.activeMapKey && MAPS[game.activeMapKey]) ? game.activeMapKey
            : (MAPS[game.selectedMap] ? game.selectedMap : 'wild');
  return (MAPS[key] || MAPS.wild).label;
}
function shareModeLabel(){
  // 【2026-09-03】レイドも挑戦者を1チームにしたので isTeamMatch() が真になるが、
  // buildRaidShare() がこれを呼ぶときに「チーム戦」と出ると「レイドバトル」と二重表記になるため除外する。
  if(typeof isTeamMatch==='function' && isTeamMatch() && !game.raid) return 'チーム戦';
  return netState.mode==='multi' ? 'マルチプレイ' : 'ソロ';
}
// 参戦しているマスモンの名前(登録していなければモンスター名)
function shareMonsterName(elementKey){
  const el = ELEMENTS[elementKey];
  const base = el ? el.label : String(elementKey||'');
  try{
    const mm = loadMastermons()[elementKey];
    if(mm && mm.name) return mm.name;
  }catch(err){}
  return base;
}
function buildResultShare(o){
  const el = ELEMENTS[o.element];
  const label = el ? el.label : o.element;
  const monName = shareMonsterName(o.element);
  const chips = [];
  if(o.best) chips.push('🏆 自己ベスト');
  // 段位はチップで出す(rowsは4本までなので、行を増やすより崩れにくい)
  if(typeof loadRank==='function'){ const r = rankView(loadRank().rp); chips.push({ text:r.label, imgs:rankEmblemLayers(r.cur.id, { div:r.div }).map(n=> rankEmblemSrc(n, true)) }); }
  chips.push(shareModeLabel());
  const spec = {
    ...(o.isWin ? SHARE_ACCENT.win : SHARE_ACCENT.lose),
    player: sharePlayerName(),
    headline: o.isWin ? 'WINNER' : ('#' + o.placement),
    bg: shareMapBg(), mon: { element:o.element, skin:o.skinId },
    sub: `${o.mapLabel} ／ ${shareModeLabel()}`,
    image: shareArtImage(o.element, o.skinId),
    imageLabel: monName === label ? label : `${monName}（${label}）`,
    rows: [
      { label:'撃破数',   value: String(o.kills) },
      { label:'与ダメージ', value: Number(o.dmg).toLocaleString() },
      { label:'生存時間',  value: o.timeText },
    ],
    chips,
  };
  const head = o.isWin ? '👑 荒野モン動で優勝！' : `荒野モン動で ${o.placement} 位でした`;
  const text = buildShareText([
    head + (o.best ? '　🏆自己ベスト更新！' : ''),
    `${monName} ／ ${o.mapLabel}・${shareModeLabel()}`,
    `撃破 ${o.kills} ・ 与ダメ ${Number(o.dmg).toLocaleString()} ・ 生存 ${o.timeText}`,
  ]);
  return { spec, text };
}
function buildRaidShare(o){
  const el = ELEMENTS[o.element];
  const label = el ? el.label : o.element;
  const monName = shareMonsterName(o.element);
  const head = o.defeated ? '🐉 レイドボスを討伐！'
             : o.newBest  ? '🔥 レイドで自己ベスト更新！'
             : o.died     ? '💀 レイドで力尽きた…'
                          : '⏱ レイド時間切れ…';
  const spec = {
    ...SHARE_ACCENT.raid,
    player: sharePlayerName(),
    headline: head.replace(/^\S+ /, ''),   // 絵文字は投稿文だけに残す
    bg: 'images/map_kaurea_l.jpg', mon: { element:o.element, skin:o.skinId },
    sub: (typeof RAID_BOSS!=='undefined' ? RAID_BOSS.name : 'レイドボス'),
    image: shareArtImage(o.element, o.skinId),
    imageLabel: monName === label ? label : `${monName}（${label}）`,
    rows: [
      { label:'与ダメージ', value: Number(o.dmg).toLocaleString() },
      { label:'撃破数',    value: String(o.kills) },
      { label:'生存時間',   value: o.timeText },
    ],
    chips: ['レイドバトル', shareModeLabel()],
  };
  const text = buildShareText([
    head,
    `${monName} で 与ダメージ ${Number(o.dmg).toLocaleString()}`,
  ], ['#レイドバトル']);
  return { spec, text };
}
function buildMastermonShare(key){
  const mm = loadMastermons()[key];
  if(!mm) return null;
  const el = ELEMENTS[key];
  const species = el ? el.label : key;
  const apt = mastermonApt(mm);
  const rb = mastermonRebirthCount(mm);
  const cap = mastermonStatCap(mm);   // 転生の回数ぶん上限が上がる。バーもそこまで伸びる
  const skinId = (typeof getEquippedSkin==='function') ? getEquippedSkin(key) : null;
  const skinName = (skinId && typeof skinMeta==='function') ? skinMeta(skinId).name : null;
  /* マスモン詳細の STATUS 欄と同じ形(名前＋適正バッジ＋数値＋バー)を6項目そのまま出す。
     どこを伸ばしたマスモンなのかは、上位3つの数字だけでは伝わらない。 */
  const bars = MASTERMON_STATS.map(s=>({
    label: s.label, rank: apt[s.key], color: s.color,
    value: Math.round((mm.stats && mm.stats[s.key]) || 0), max: cap,
  }));
  const chips = [];
  if(rb > 0) chips.push(`★ 転生${rb}`);
  chips.push(species);
  /* あゆみ(戦歴)もカードへ入れる。1試合もしていない子は出さない(0戦は自慢にならない)。
     チップが最大4つになるぶんは描画側(render.jsの_shareDrawChips)が上限5まで受ける */
  const rec = mmRec(mm);
  if(rec && rec.m > 0){ chips.push(`⚔️${rec.m}戦`); chips.push(`🏆${rec.w}勝`); }
  const spec = {
    ...SHARE_ACCENT.mm,
    player: sharePlayerName(),
    headline: mm.name,
    bg: 'images/training/bg.webp', mon: { element:key, skin:skinId },
    sub: `Lv.${mm.level}${skinName ? ` ／ ${skinName}` : ''}`,
    image: shareArtImage(key, skinId),
    // 絵は着せ替え後の姿なので、ラベルもスキン名にそろえる(未装備なら種族名)
    imageLabel: skinName || species,
    bars,
    chips,
  };
  // ステータスと適正は画像側のバーで見せているので、文面では繰り返さない
  const lines = [
    `マスモン「${mm.name}」Lv.${mm.level}${rb>0?` ★転生${rb}`:''}`,
    skinName ? `${species} ／ スキン「${skinName}」` : species,
  ];
  // あゆみ(戦歴)の1行。上限超過時は末尾から削られるので、飾りの行より前に置く
  if(rec && rec.m > 0) lines.push(`ともに${rec.m}戦・チャンピオン${rec.w}回・通算${rec.k}キル`);
  lines.push('自慢のマスモンステータスを見て！');
  const text = buildShareText(lines, ['#マスモン']);
  return { spec, text };
}
/* スキン獲得(SSR獲得画面・ガチャ結果の両方から使う)。
   絵はスキンそのもの。素の姿ではなく**着せ替え後の姿**を出す。 */
function buildSkinShare(skinId){
  const m = (typeof skinMeta==='function') ? skinMeta(skinId) : null;
  if(!m) return null;
  const el = ELEMENTS[m.element];
  const rar = m.rarity;   // skinMeta が 'SSR' / 'SR' を必ず入れてくる
  const img = (typeof skinnedImage==='function') ? skinnedImage(skinId, 'icon') : null;
  const spec = {
    ...SHARE_ACCENT.ssr,
    player: sharePlayerName(),
    headline: `${rar} ${m.name} 獲得！`,
    sub: el ? `${el.label} のスキン` : 'スキン',
    mon: { element:m.element, skin:skinId },
    image: img || shareArtImage(m.element, null),
    imageLabel: m.name,
    foil: rar === 'SSR' ? 'ssr' : null,   // SSRのカードだけ虹色の箔を1枚重ねる
    /* 専用技はSSRの一番の価値なので必ず出す(**引くのは skinTier3Def 1か所**)。
       色スキン(SR)には専用技が無いので、そのときは2列のまま。 */
    rows: (()=>{
      const r = [{ label:'レアリティ', value: rar }, { label:'モンスター', value: el ? el.label : m.element }];
      const def = (typeof skinTier3Def==='function') ? skinTier3Def(skinId) : null;
      if(def && def.name) r.push({ label:'専用技', value: def.name });
      return r;
    })(),
    chips: ['スキンガチャ'],
  };
  const text = buildShareText([
    `ガチャで「${m.name}」（${rar}）を引いた！`,
    el ? `${el.label} の新しい姿` : '',
  ], ['#ガチャ']);
  return { spec, text };
}
/* ランキングのシェア。**自分が一覧に載っているときだけ**呼ばれる。
   通常/レイドで見出しだけ変えて中身は共通にする。 */
function buildRankShare(o){
  const spec = {
    ...(o.raid ? SHARE_ACCENT.raid : SHARE_ACCENT.win),
    player: sharePlayerName(),
    headline: `${o.rank} 位`,
    sub: o.title,
    bg: `images/map_${o.raid ? 'kaurea' : 'wild'}_l.jpg`, mon: { element:o.element || game.selectedElement, skin:o.skinId },
    image: shareArtImage(o.element || game.selectedElement, o.skinId),
    imageLabel: o.monsterLabel || '',
    rows: [
      { label:o.valueLabel, value:o.valueText },
      { label:'順位', value:`#${o.rank}` },
    ],
    chips: o.chips || [],
  };
  const text = buildShareText([
    `${o.title} で ${o.rank} 位！`,
    `${o.valueLabel} ${o.valueText}`,
  ], o.raid ? ['#レイドバトル'] : []);
  return { spec, text };
}

function logMatchForAdmin(isWin, placement){
  if(!window.__aramonLogMatch){ console.warn('logMatchForAdmin: __aramonLogMatch not ready, skipped'); return; }
  const rawName = (document.getElementById('playerNameInput').value||'').trim();
  const name = rawName ? rawName.slice(0,12) : '名無しのモンスター';
  const mapKey = (game.activeMapKey && MAPS[game.activeMapKey]) ? game.activeMapKey : (MAPS[game.selectedMap] ? game.selectedMap : 'wild');
  const map = MAPS[mapKey] || MAPS.wild;
  const elementKey = player.element;
  const el = ELEMENTS[elementKey];
  window.__aramonLogMatch({
    name,
    map: mapKey,
    mapLabel: map.label,
    element: elementKey,
    elementLabel: el ? el.label : elementKey,
    // 2026-08-28からチーム戦は 'team' で残す。過去ログは2値(solo/multi)のままなので
    // 過去のチーム戦は遡って区別できない(チーム戦もmultiとして記録されている)
    mode: statsModeBucket(),
    win: !!isWin,
    place: placement || 0,
    dodge: player.readDodges || 0, just: player.readJusts || 0,   // 読み合い(避けた・見切った回数)
    ...matchOutcomeFields(),
    ...(game.challenge ? { ch: game.challenge, ...(challengeVia ? { via:'link' } : {}) } : {}),   // 毎週の挑戦の週と、リンクから来たか
    ts: Date.now(),
  });
}
// 探検版。win=帰還できたか。協力のときは1人ずつ自分のぶんを記録する
function logExploreForAdmin(res){
  if(!window.__aramonLogMatch) return;
  const el = ELEMENTS[res.element];
  window.__aramonLogMatch({
    name: getDisplayNameFromInput(), map:'explore', mapLabel:'探検',
    element: res.element, elementLabel: el ? el.label : res.element,
    mode:'explore', coop: !!game.exploreCoop, win: res.reason==='return' || res.reason==='quest', quest: res.hunt && res.hunt.quest ? res.hunt.quest + (res.hunt.tough ? '!' : '') : null, ar: res.hunt ? res.hunt.to.ar : 1,
    ...matchOutcomeFields(),
    sec: Math.round(res.timeSec), kills: res.kills, bosses: res.bosses.length, end: res.reason, faints: res.faints, ...(exploreState.runLog ? { run:exploreState.runLog + (res.hunt && res.hunt.run ? (res.hunt.run.lost ? 'x' : 'o') + res.hunt.run.n : '') } : {}), dodge: exploreState.dodges || 0, just: exploreState.justs || 0,
    ts: Date.now(),
  });
}
// レイド版のlogMatchForAdmin。管理者画面の各項目(プレイ回数/プレイヤー情報/直近プレイ)に
// レイドの参加が出るように、通常の試合と同じmatchLogsへ記録する(raid系フィールドを追加で持たせる)。
function logRaidMatchForAdmin(dmg, result){
  if(!window.__aramonLogMatch) return;
  const name = getDisplayNameFromInput();
  const elementKey = (player && player.element) || game.selectedElement;
  const el = ELEMENTS[elementKey];
  window.__aramonLogMatch({
    name,
    map: 'raid',
    mapLabel: MAPS.raid.label,
    element: elementKey,
    elementLabel: el ? el.label : elementKey,
    // レイドもソロ/マルチを分けて残す(表示側は adminModeLabel が「レイド(ソロ)」等に組み立てる)
    mode: netState.mode==='multi' ? 'multi' : 'solo',
    raid: true,
    raidDamage: Math.round(dmg),
    raidResult: result, // 'defeated' | 'best' | 'died' | 'timeup'
    win: result==='defeated' || result==='best',
    ...matchOutcomeFields(),
    ts: Date.now(),
  });
}
/* =====================================================================
   LOCAL STATS (localStorage)
===================================================================== */
const LOCAL_STATS_KEY = 'aramon_local_stats_v1';
function defaultModeStats(){
  const byElement = {};
  Object.keys(ELEMENTS).forEach(key=>{
    byElement[key] = { bestDamage:0, bestKills:0, matches:0 };
  });
  return {
    totalMatches:0, totalWins:0, totalKills:0, totalDamage:0,
    bestDamage:0, bestKills:0,
    byElement,
  };
}
function defaultLocalStats(){
  return { solo: defaultModeStats(), multi: defaultModeStats(), team: defaultModeStats() };
}
function loadLocalStats(){
  try{
    const raw = localStorage.getItem(LOCAL_STATS_KEY);
    if(!raw) return null;
    const parsed = JSON.parse(raw);
    if(!parsed) return null;
    // 旧フォーマット(ソロ/マルチ分離前)は、これまでの記録をまるごとソロ側へ引き継ぐ形で移行する
    if(!parsed.solo && !parsed.multi && typeof parsed.totalMatches==='number'){
      const migrated = { solo: parsed, multi: defaultModeStats(), team: defaultModeStats() };
      saveLocalStats(migrated);
      return migrated;
    }
    // 無いバケットは既定で補完する(team追加前のデータもこれで移行が要らない)
    if(!parsed.solo) parsed.solo = defaultModeStats();
    if(!parsed.multi) parsed.multi = defaultModeStats();
    if(!parsed.team) parsed.team = defaultModeStats();
    return parsed;
  }catch(err){ return null; }
}
function saveLocalStats(stats){
  try{ localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify(stats)); }catch(err){}
  accountMarkDirty();
}
/* 記録の入れ物(solo/multi/team)の判定はこの1か所。
   チーム戦はマルチの上で成り立つので、マルチ判定より先に見る */
function statsModeBucket(){
  if(typeof isTeamMatch==='function' && isTeamMatch()) return 'team';
  return netState.mode==='multi' ? 'multi' : 'solo';
}
function recordMatchResult(elementKey, kills, damage, isWin, mode){
  let stats = loadLocalStats();
  if(!stats) stats = defaultLocalStats();
  // 渡された 'solo'/'multi'/'team' をそのまま使う('multi'以外→solo の正規化は
  // 'team' を 'solo' に潰すのでしない)。既知以外の値だけ 'solo' へ落とす
  const modeKey = (mode==='multi' || mode==='team' || mode==='solo') ? mode : 'solo';
  if(!stats[modeKey]) stats[modeKey] = defaultModeStats();
  const ms = stats[modeKey];
  if(!ms.byElement) ms.byElement = {};
  if(!ms.byElement[elementKey]) ms.byElement[elementKey] = { bestDamage:0, bestKills:0, matches:0 };

  ms.totalMatches = (ms.totalMatches||0) + 1;
  ms.totalWins = (ms.totalWins||0) + (isWin?1:0);
  ms.totalKills = (ms.totalKills||0) + kills;
  ms.totalDamage = (ms.totalDamage||0) + damage;
  ms.bestDamage = Math.max(ms.bestDamage||0, damage);
  ms.bestKills = Math.max(ms.bestKills||0, kills);

  const es = ms.byElement[elementKey];
  es.matches = (es.matches||0) + 1;
  es.bestDamage = Math.max(es.bestDamage||0, damage);
  es.bestKills = Math.max(es.bestKills||0, kills);

  saveLocalStats(stats);
  return stats;
}
function computeDerivedStats(stats){
  const deaths = Math.max(0, (stats.totalMatches||0) - (stats.totalWins||0));
  const kd = deaths>0 ? (stats.totalKills||0)/deaths : (stats.totalKills||0);
  const avgDamage = (stats.totalMatches||0)>0 ? (stats.totalDamage||0)/stats.totalMatches : 0;
  return { deaths, kd, avgDamage };
}
// あるモンスター(element)のソロ+マルチ+チーム戦合算の最高キル/ダメージ
function elementBestAcrossModes(elementKey){
  const s = loadLocalStats() || defaultLocalStats();
  let bestKills=0, bestDamage=0;
  for(const m of ['solo','multi','team']){
    const be = s[m] && s[m].byElement && s[m].byElement[elementKey];
    if(be){ bestKills = Math.max(bestKills, be.bestKills||0); bestDamage = Math.max(bestDamage, be.bestDamage||0); }
  }
  return { bestKills, bestDamage };
}

/* =====================================================================
   あゆみ(マスモン戦歴 rec)の記録遡り(バックフィル)

   recの導入(2026-08-28)より前から遊んでいる人の過去の試合を、手元の集計(マイ記録)と
   サーバーの試合ログから rec へ取り込む。**絶対条件: 冪等(max/min型)・フラグ無し・毎回実行。**
   「一度やったら二度とやらない」フラグは
     ①ログイン上書き(applyAccountDataでrecが古いデータに置き換わる)
     ②機種変(新端末にはフラグも記録も無い)
     ③後から登録(バックフィル後に登録したマスモン)
   の3つの穴を作る(設計レビュー確定)。かわりに全部の値を max/min でしか動かさず、
   何度実行しても同じ結果に収束させる。**加算は禁止**(実行のたびに増えてしまう)。
   呼び出しは backfillMastermonRecs() 1関数に寄せ、
   起動時・applyAccountData末尾・マスモン登録直後の3か所から呼ぶ。 */
// 手元の集計から: 試合数(3モードの合算)と最高キル/ダメージだけはマイ記録が持っている
function backfillMastermonRecsLocal(onlyKey){
  if(typeof mmRec!=='function') return;
  const stats = loadLocalStats();
  if(!stats) return;
  const data = loadMastermons();
  let changed = false;
  for(const key of Object.keys(data)){
    if(onlyKey && key!==onlyKey) continue;
    const rec = mmRec(data[key]); if(!rec) continue;
    let m=0, bk=0, bd=0;
    for(const mode of ['solo','multi','team']){
      const be = stats[mode] && stats[mode].byElement && stats[mode].byElement[key];
      if(!be) continue;
      m += be.matches||0;
      bk = Math.max(bk, be.bestKills||0);
      bd = Math.max(bd, be.bestDamage||0);
    }
    const nm = Math.max(rec.m||0, m), nbk = Math.max(rec.bk||0, bk), nbd = Math.max(rec.bd||0, bd);
    if(nm!==rec.m || nbk!==rec.bk || nbd!==rec.bd){
      rec.m = nm; rec.bk = nbk; rec.bd = nbd;
      changed = true;
    }
  }
  if(changed) saveMastermons(data);
}
/* サーバーの試合ログの取得はセッション中1回だけ(取得失敗はキャッシュせず次の機会に回す)。
   varで宣言する: 起動時の呼び出しはスクリプト評価の途中(ui.js前方)なので、
   let/constだとTDZで落ちる。 */
var backfillLogsFetchPromise = null;
function backfillGetLogsOnce(){
  if(!backfillLogsFetchPromise){
    backfillLogsFetchPromise = (async ()=>{
      // 起動直後はfirebase.js(module)がまだ読み込み中なので、APIが生えるまで待つ(最大約2分)
      for(let i=0; i<240 && !window.__aramonFetchMatchLogs; i++){
        await new Promise(r=>setTimeout(r, 500));
      }
      if(!window.__aramonFetchMatchLogs) return null;
      return window.__aramonFetchMatchLogs();
    })().then(rows=>{
      if(!Array.isArray(rows)){ backfillLogsFetchPromise = null; return null; }
      return rows;
    }).catch(()=>{ backfillLogsFetchPromise = null; return null; });
  }
  return backfillLogsFetchPromise;
}
/* サーバーの試合ログから: 通算キル/ダメージ/チャンピオン・出会った日・初チャンピオンまで遡れる。
   条件=ログイン中かつ表示名が固有(空や既定名は同名の他人を自分として数えてしまうので照合しない。
   段位ハイライトの RANK_DEFAULT_NAME と同じ理屈)。 */
async function backfillMastermonRecsFromServer(onlyKey){
  if(typeof mmRec!=='function') return;
  if(typeof accountState==='undefined' || !accountState.loggedIn) return;
  const myName = (typeof getDisplayNameFromInput==='function') ? getDisplayNameFromInput() : '';
  if(!myName || myName==='名無しのモンスター') return;
  const rows = await backfillGetLogsOnce();
  if(!Array.isArray(rows)) return;
  const data = loadMastermons();
  let changed = false;
  for(const key of Object.keys(data)){
    if(onlyKey && key!==onlyKey) continue;
    const rec = mmRec(data[key]); if(!rec) continue;
    // 自分のこのモンスターの通常試合(レイド除く)を集計
    let m2=0, k2=0, dmg2=0, w2=0, bk2=0, bd2=0, since2=0, fw2=0, found=false;
    for(const r of rows){
      if(!r || r.raid) continue;
      if(r.name!==myName || r.element!==key) continue;
      found = true;
      const kills = Math.max(0, Math.round(r.kills||0));
      const dmg   = Math.max(0, Math.round(r.dmg||0));
      m2++; k2 += kills; dmg2 += dmg;
      if(r.win) w2++;
      bk2 = Math.max(bk2, kills);
      bd2 = Math.max(bd2, dmg);
      const ts = +r.ts || 0;
      if(ts>0){
        since2 = since2>0 ? Math.min(since2, ts) : ts;
        if(r.win) fw2 = fw2>0 ? Math.min(fw2, ts) : ts;
      }
    }
    if(!found) continue;
    const before = JSON.stringify(rec);
    // 取り込みも max/min だけ(加算禁止。何度実行しても同じ値に収束する)
    rec.m   = Math.max(rec.m||0, m2);
    rec.k   = Math.max(rec.k||0, k2);
    rec.dmg = Math.max(rec.dmg||0, dmg2);
    rec.w   = Math.max(rec.w||0, w2);
    rec.bk  = Math.max(rec.bk||0, bk2);
    rec.bd  = Math.max(rec.bd||0, bd2);
    if(since2>0) rec.since = (rec.since>0) ? Math.min(rec.since, since2) : since2;
    if(fw2>0)    rec.fw    = (rec.fw>0)    ? Math.min(rec.fw, fw2)       : fw2;
    rec.bf = 1;   // 引き継いだ印(あゆみの注記が読む。判定には使わない)
    if(JSON.stringify(rec)!==before) changed = true;
  }
  if(changed){ saveMastermons(data); accountMarkDirty(); }
}
/* 入口はこの1関数だけ。local(同期)→server(非同期)の順。onlyKey を渡すとその1体だけ見る。
   呼び出し3か所: ①起動時(dailyCheckLoginの直後) ②applyAccountDataの末尾
   ③マスモン登録直後(登録リスナー内) */
function backfillMastermonRecs(onlyKey){
  try{ backfillMastermonRecsLocal(onlyKey); }catch(err){}
  try{
    const p = backfillMastermonRecsFromServer(onlyKey);
    if(p && p.catch) p.catch(()=>{});
  }catch(err){}
}
// このモンスターが今回の試合で新たに超えたキル/ダメージ称号(各カテゴリの最高の1つ)を返す
function elementNewTitleBadges(prevElem, kills, damage){
  if(typeof TITLES==='undefined') return [];
  const out = [];
  let bestKillT=null, bestDmgT=null;
  for(const def of TITLES){
    if(def.type==='matchKills' && kills>0 && prevElem.bestKills < def.n && kills >= def.n){ if(!bestKillT || def.n>bestKillT.n) bestKillT = def; }
    else if(def.type==='matchDamage' && damage>0 && prevElem.bestDamage < def.n && damage >= def.n){ if(!bestDmgT || def.n>bestDmgT.n) bestDmgT = def; }
  }
  if(bestKillT) out.push(bestKillT);
  if(bestDmgT) out.push(bestDmgT);
  return out;
}

/* =====================================================================
   称号(タイトル)の解放判定
===================================================================== */
// solo+multi+teamを合算した通算値と、1試合の自己ベストをまとめる
function titlesCumulativeStats(){
  const s = loadLocalStats() || defaultLocalStats();
  const modes = ['solo','multi','team'];
  let wins=0, matches=0, kills=0, damage=0, bestKills=0, bestDamage=0;
  const elemPlayed = new Set();
  for(const m of modes){
    const ms = s[m]; if(!ms) continue;
    wins += ms.totalWins||0; matches += ms.totalMatches||0;
    kills += ms.totalKills||0; damage += ms.totalDamage||0;
    bestKills = Math.max(bestKills, ms.bestKills||0);
    bestDamage = Math.max(bestDamage, ms.bestDamage||0);
    const be = ms.byElement||{};
    Object.keys(be).forEach(k=>{ if((be[k].matches||0)>0) elemPlayed.add(k); });
  }
  return { wins, matches, kills, damage, bestKills, bestDamage, elemPlayed };
}
function ownsAnySsr(){
  try{
    const owned = loadSkins().owned || {};
    return Object.keys(owned).some(id=>{ if(!owned[id]) return false; const m=skinMeta(id); return m && m.rarity==='SSR'; });
  }catch(e){ return false; }
}
function titleConditionMet(t, cum){
  switch(t.type){
    case 'matchKills':  return cum.bestKills  >= t.n;
    case 'matchDamage': return cum.bestDamage >= t.n;
    case 'wins':        return cum.wins   >= t.n;
    case 'matches':     return cum.matches >= t.n;
    case 'totalKills':  return cum.kills   >= t.n;
    case 'totalDamage': return cum.damage  >= t.n;
    case 'ssr':         return ownsAnySsr();
    case 'rankSeason':  return RANK_V2 && SEASON_ID === t.season && rankIdx(loadRank().top) >= rankIdx(t.rank);
    case 'challenge':   return typeof loadChallenge==='function' && !!loadChallenge().titles[t.id];
    case 'explore':     return typeof exploreTitleMet==='function' && exploreTitleMet(t);
    case 'tutorial':    return (typeof tutorialIsDone==='function') && tutorialIsDone();
    case 'allElem':     return Object.keys(ELEMENTS).every(k=> cum.elemPlayed.has(k));
    case 'lifetimeLord': return (typeof lifetimeLordEarned==='function') && lifetimeLordEarned(t.element);
    default:            return false;
  }
}
// 現在の実績で解放できる称号を解放し、新しく解放したものの配列を返す
function checkTitleUnlocks(){
  if(typeof TITLES==='undefined') return [];
  const cum = titlesCumulativeStats();
  const t = loadTitles();
  const newly = [];
  for(const def of TITLES){
    if(t.unlocked[def.id]) continue;
    if(titleConditionMet(def, cum)){ t.unlocked[def.id] = Date.now(); newly.push(def); }
  }
  if(newly.length){ saveTitles(t); }
  return newly;
}

/* =====================================================================
   デイリー: ログインボーナス＋ミッション
===================================================================== */
function dailyEnsureMissions(d){
  const today = dailyTodayStr();
  if(d.missionDate !== today){
    d.missionDate = today;
    d.missions = {};
    DAILY_MISSIONS.forEach(m=>{ d.missions[m.id] = { progress:0, claimed:false }; });
    return true;
  }
  // 定義追加に備えて欠けているミッションを補完
  DAILY_MISSIONS.forEach(m=>{ if(!d.missions[m.id]) d.missions[m.id] = { progress:0, claimed:false }; });
  return false;
}
// 起動時: 新しい日ならログインボーナス付与＆ミッション更新。
// 付与はここで済ませるが、ポップアップ表示だけはロビー画面が出てから
// (flushPendingLoginBonusPopup)行う。タイトル画面の上に出さないため。
// pendingLoginBonusPopup 変数の宣言はファイル前方(dailyCheckLogin()の初回呼び出しより前)にある。
function dailyCheckLogin(){
  if(typeof loadDaily!=='function') return;
  const d = loadDaily();
  const today = dailyTodayStr();
  let granted = null;
  if(d.lastLoginDate !== today){
    if(d.lastLoginDate){   // 何日ぶりか(おかえりボーナス。challenge.js の comebackBonus)
      const day = t=>{ const [y,m,dd] = t.split('-').map(Number); return Date.UTC(y, m-1, dd)/864e5; };
      d.away = Math.max(d.away||0, day(today) - day(d.lastLoginDate));
    }
    d.loginDay = ((d.loginDay||0) % 7) + 1; // 1..7でループ
    d.lastLoginDate = today;
    const reward = LOGIN_BONUS[d.loginDay];
    grantReward(reward);
    granted = { day:d.loginDay, reward };
  }
  dailyEnsureMissions(d);
  saveDaily(d);
  if(granted) pendingLoginBonusPopup = granted;
  updateDailyBadge();
  updateAccountBar();
}
// ロビー画面が表示されたときに呼ぶ。タイトル画面ではなくロビーでポップアップを出すための入口。
function flushPendingLoginBonusPopup(){
  if(typeof tutorialBlocksPopups==='function' && tutorialBlocksPopups()) return; // チュートリアル中は後回し(保留は消さない)
  if(!pendingLoginBonusPopup){ showLobbyCards(); return; }
  const g = pendingLoginBonusPopup;
  pendingLoginBonusPopup = null;
  showLoginBonusPopup(g);
}
// 試合終了時に呼ぶ: ミッション進捗を加算
function dailyOnMatchEnd(ctx){
  if(typeof loadDaily!=='function') return;
  const d = loadDaily();
  dailyEnsureMissions(d);
  for(const m of DAILY_MISSIONS){
    const st = d.missions[m.id]; if(!st || st.claimed) { /* 受取済でも進捗は進めてよいがcap不要 */ }
    if(!st) continue;
    if(m.track==='play') st.progress += 1;
    else if(m.track==='kill') st.progress += (ctx.kills||0);
    else if(m.track==='win') st.progress += (ctx.isWin?1:0);
  }
  saveDaily(d);
  updateDailyBadge();
}
function showLoginBonusPopup(g){
  const dayEl = document.getElementById('loginBonusDay');
  const rewEl = document.getElementById('loginBonusReward');
  const pop = document.getElementById('loginBonusPopup');
  if(!dayEl || !rewEl || !pop) return;
  dayEl.textContent = `${g.day}日目 / 7日`;
  const names = rewardItemList(g.reward).map(x=> PLAYER_ITEMS[x.key].name).filter(Boolean);   // 絵だけでは何か分からない品は名前も出す
  rewEl.innerHTML = rewardParts(g.reward).map(x=> `<span>${x}</span>`).join('') + names.map(x=> `<small>${x}</small>`).join('');
  // 7日ぶんの円盤石。受け取った日は石が裏返って印が付き、今日の石だけが光って返る
  document.getElementById('loginBonusTrack').innerHTML = [1,2,3,4,5,6,7].map(d=>{
    const parts = rewardParts(LOGIN_BONUS[d]), st = d < g.day ? 'is-got' : d === g.day ? 'is-today' : 'is-next';
    return `<div class="lgb-day ${st}${d === 7 ? ' is-last' : ''}"><div class="lgb-num">${d}</div>
      <div class="lgb-stone"><img src="images/summon_disk.png" alt=""></div>
      <div class="lgb-items">${parts.map(x=> `<span>${x}</span>`).join('')}</div></div>`;
  }).join('');
  pop.classList.remove('hidden');
  if(typeof playSe==='function') playSe('pickup');
}
/* 段位アップ・レベルアップの帯。list=[{ kind:'rank'|'level', icon, color, label, from, to }] を順に見せて自分で消える。
   画面の操作は塞がない(pointer-events:none)。画面を離れたら rsClearSequence() が片付ける */
const MILESTONE_MS = 2300;        // 1つを見せる時間。CSS の msb 系のアニメーションと同じ
let milestoneTimer = 0, _rsRankUp = null;
function showMilestones(list){
  hideMilestones();
  const el = document.getElementById('milestoneBand'); if(!el || !list.length) return;
  let i = 0;
  const next = ()=>{
    if(i >= list.length || rsScreenHidden()){ hideMilestones(); return; }
    const m = list[i++];
    el.className = `is-${m.kind}`; el.style.setProperty('--msb', m.color);
    el.innerHTML = `<div class="msb-rays"></div><div class="msb-strip"></div><div class="msb-emblem">${m.emblem || `<img src="images/summon_disk.png" alt=""><b>${m.icon}</b>`}</div>
      <div class="msb-text"><div class="msb-label">${m.label}</div><div class="msb-value"><span>${m.from}</span><i>▶</i><strong>${m.to}</strong></div></div>`;
    void el.offsetWidth; el.classList.add('is-run');
    if(typeof playSe==='function') playSe('pickup');
    milestoneTimer = setTimeout(next, MILESTONE_MS);
  };
  next();
}
function hideMilestones(){
  if(typeof rankUpStop==='function') rankUpStop();
  clearTimeout(milestoneTimer);
  const el = document.getElementById('milestoneBand'); if(el){ el.className = 'hidden'; el.innerHTML = ''; }
}
function resultMilestones(){
  const out = [], e = _rsExp, r = _rsRankUp;
  const lab = (x)=> x.label || x.name;
  if(r && r.demoted) out.push({ kind:'rank', emblem:rankEmblemHtml(r.after.id, { div:r.after.div, size:'100%', small:false }), color:'#8fa6c8', label:'段位が下がった', from:lab(r.before), to:lab(r.after) });
  else if(r && r.shieldUsed) out.push({ kind:'rank', emblem:rankEmblemHtml(r.after.id, { div:r.after.div, size:'100%', small:false }), color:'#7fd0ff', label:'守りの盾が段位を守った', from:'残り', to:`${r.shield}枚` });
  if(e && e.levelsGained > 0) out.push({ kind:'level', icon:'Lv', color:'#ffcf5a', label:`${rebirthEscape(e.name)} レベルアップ`, from:rsNum(e.fromLevel), to:rsNum(e.toLevel) });
  return out;
}
function updateDailyBadge(){
  const dot = document.getElementById('missionTabDailyDot');
  if(!dot || typeof loadDaily!=='function') return;
  const d = loadDaily();
  dailyEnsureMissions(d);
  const claimable = DAILY_MISSIONS.some(m=>{ const st=d.missions[m.id]; return st && st.progress>=m.target && !st.claimed; });
  dot.classList.toggle('hidden', !claimable);
  updateMissionBadge();
  updateLifetimeBadge(); // ロビー表示のたびに呼ばれる導線に累計も乗せる
}
function renderDailyLoginTrack(){
  const el = document.getElementById('dailyLoginTrack');
  if(!el) return;
  const d = loadDaily();
  el.innerHTML = [1,2,3,4,5,6,7].map(day=>{
    const isToday = day===d.loginDay;
    const got = day<=(d.loginDay||0); // 今サイクルで受取済み(簡易表示)
    return `<div class="daily-day ${isToday?'today':''} ${got?'got':''}">
      <div class="daily-day-label">Day ${day}</div>
      <div class="daily-day-reward">${rewardText(LOGIN_BONUS[day])}</div>
      ${isToday?'<div class="daily-day-badge">本日</div>':(got?'<div class="daily-day-check">✓</div>':'')}
    </div>`;
  }).join('');
}
function renderDailyMissions(){
  const el = document.getElementById('dailyMissionList');
  if(!el) return;
  const d = loadDaily();
  dailyEnsureMissions(d);
  saveDaily(d);
  el.innerHTML = DAILY_MISSIONS.map(m=>{
    const st = d.missions[m.id] || { progress:0, claimed:false };
    const done = st.progress>=m.target;
    const pct = Math.min(100, Math.round(st.progress/m.target*100));
    let action;
    if(st.claimed) action = `<span class="daily-claimed">受取済</span>`;
    else if(done) action = `<button class="daily-claim-btn" data-m="${m.id}">受け取る</button>`;
    else action = `<span class="daily-progress-num">${Math.min(st.progress,m.target)} / ${m.target}</span>`;
    return `<div class="daily-mission ${done&&!st.claimed?'ready':''}">
      <div class="daily-mission-info">
        <div class="daily-mission-name">${m.name}</div>
        <div class="daily-bar"><div class="daily-bar-fill" style="width:${pct}%"></div></div>
      </div>
      ${missionRewardHtml(m.reward)}
      <div class="daily-mission-action">${action}</div>
    </div>`;
  }).join('');
  el.querySelectorAll('.daily-claim-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const m = DAILY_MISSIONS.find(x=>x.id===btn.dataset.m);
      const dd = loadDaily();
      const st = dd.missions[m.id];
      if(st && st.progress>=m.target && !st.claimed){
        st.claimed = true;
        grantReward(m.reward);
        saveDaily(dd);
        renderDailyMissions();
        updateDailyBadge();
        updateAccountBar();
        refreshMissionScrollbar();
        if(typeof pushToast==='function') pushToast(`報酬 ${rewardText(m.reward)} を受け取った！`);
      }
    });
  });
}
/* 累計ミッション(タブ「累計」)。**データは data.js の LIFETIME_MISSIONS / mm.rec が正**で、
   ここは表示と受け取りだけ。受け取り状況は mm.mis[key] = 受け取り済みの段数(1始まり)。
   行の作り・文字サイズはデイリーのミッション行(.daily-*)をそのまま使う。 */

/* ===== プレイヤー累計ミッション(マスモンではなく全プレイの通算で進む) =====
   段の n と称号名は **段階称号の表(TITLES)から生成**する(手書きの対応表を作らない)。
   報酬列は data.js の ACCOUNT_MISSION_REWARDS、TITLES に段が無い項目だけ
   ACCOUNT_EXTRA_MISSIONS。受け取り状況は localStorage
   `aramon_acct_missions_v1` = { 称号id または 'elems:1' 形式のキー : 受領ts }。 */
const ACCT_MISSIONS_KEY = 'aramon_acct_missions_v1';
function loadAcctMissions(){
  try{ return JSON.parse(localStorage.getItem(ACCT_MISSIONS_KEY)) || {}; }catch(err){ return {}; }
}
function saveAcctMissions(d){
  try{ localStorage.setItem(ACCT_MISSIONS_KEY, JSON.stringify(d)); }catch(err){}
  if(typeof accountMarkDirty==='function') accountMarkDirty(); // ACCOUNT_SYNC_KEYS にも入れてある
}
/* 表示する項目。段は TITLES の該当 type を **n で昇順ソートしてから**列にする
   (TITLES の途中に称号が挿し込まれても、報酬列(n昇順)との対応がずれない)。 */
function accountMissionDefs(){
  if(typeof TITLES==='undefined' || typeof titlesCumulativeStats!=='function') return [];
  const cum = titlesCumulativeStats();
  const meta = [
    { type:'matches',     icon:'⚔️', label:'試合に出る',       unit:'試合', value:cum.matches },
    { type:'wins',        icon:'🏆', label:'勝利する',         unit:'勝',   value:cum.wins },
    { type:'totalKills',  icon:'🎯', label:'敵を倒す',         unit:'キル', value:cum.kills },
    { type:'totalDamage', icon:'💥', label:'ダメージを与える', unit:'',     value:cum.damage },
  ];
  const defs = meta.map(m=>{
    const rows = TITLES.filter(t=> t.type===m.type).slice().sort((a,b)=> a.n-b.n);
    const rewards = (typeof ACCOUNT_MISSION_REWARDS!=='undefined' && ACCOUNT_MISSION_REWARDS[m.type]) || [];
    return { key:m.type, icon:m.icon, label:m.label, unit:m.unit, value:m.value,
      tiers: rows.map((t,i)=> ({ n:t.n, reward: rewards[i] || {gold:1000}, title:t, ck:t.id })) };
  });
  for(const ex of (typeof ACCOUNT_EXTRA_MISSIONS!=='undefined' ? ACCOUNT_EXTRA_MISSIONS : [])){
    defs.push({ key:ex.key, icon:ex.icon, label:ex.label, unit:ex.unit,
      value: ex.key==='elems' ? cum.elemPlayed.size : 0,
      tiers: ex.tiers.map((t,i)=> ({ n:t.n, reward:t.reward, title:null, ck:`${ex.key}:${i+1}` })) });
  }
  return defs;
}
// 受け取り済みの段数と、いま受け取れる段(1始まり。無ければ0)。届いた段を1つずつ受け取るのは LIFETIME_MISSIONS と同じ流儀
function accountMissionState(def, store){
  let done = 0;
  while(done < def.tiers.length && store[def.tiers[done].ck]) done++;
  const claimable = (done < def.tiers.length && def.value >= def.tiers[done].n) ? done + 1 : 0;
  return { done, claimable };
}
/* 「受け取り可があるか」。バッジ(updateLifetimeBadge)と画面が**これを共用**する
   (同じ判定を2か所に書かない)。 */
function accountMissionsHasClaimable(){
  const store = loadAcctMissions();
  return accountMissionDefs().some(def=> accountMissionState(def, store).claimable > 0);
}
function ltCardHasClaimable(mm){
  return LIFETIME_MISSIONS.some(def=> lifetimeClaimableTier(mm, def) > 0);
}
/* ミッションの報酬をチップで縦に積む(1つ=1行)。**デイリーも累計もここを通す。**
   ・ゲージの右・受け取るボタンの左に置く(2026-08-28 発注者指定)
   ・複数の報酬は行を分ける。長い名前のアイテムでも**切らずに折り返す**ので、
     省略も潰れもボタンへの被りも起きない(チップは flex の兄弟で、縮まない)
   extra は報酬以外に添える行(称号名など)。 */
function missionRewardHtml(reward, extra){
  const lines = (typeof rewardParts==='function') ? rewardParts(reward) : [];
  if(extra) lines.push(extra);
  if(!lines.length) return '';
  return `<div class="mission-reward">${lines.map(t=>`<span class="mission-reward-line">${t}</span>`).join('')}</div>`;
}
/* ミッション1行ぶんのHTML。プレイヤー累計とマスモンカードの両方が使う。
   title があれば報酬の後に称号名を添える(解放自体は試合終了時の checkTitleUnlocks 済み)。 */
function ltRowHtml(o){
  const prog = o.allDone
    ? '<span class="lt-done">達成🎉</span>'
    : `<span class="daily-progress-num">${Math.min(o.value,o.n)} / ${o.n}${o.unit?' '+o.unit:''}</span>`;
  const titleTxt = (!o.allDone && o.title) ? `${titleIconHtml(o.title)}称号「${o.title.name}」` : '';
  const reward = o.allDone ? '' : missionRewardHtml(o.reward, titleTxt);
  const action = o.allDone ? ''
    : `<div class="daily-mission-action"><button class="daily-claim-btn ${o.btnClass}" ${o.attrs} ${o.claimable?'':'disabled'}>受け取る</button></div>`;
  const pct = o.allDone ? 100 : Math.min(100, Math.round(o.value/o.n*100));
  return `<div class="lt-row ${o.claimable?'ready':''}">
    <div class="lt-row-info">
      <div class="daily-mission-name">${o.icon} ${o.label}　${prog}</div>
      <div class="daily-bar"><div class="daily-bar-fill" style="width:${pct}%"></div></div>
    </div>
    ${reward}
    ${action}
  </div>`;
}
function renderAccountMissions(){
  const el = document.getElementById('acctMissionList');
  if(el === null) return;
  const store = loadAcctMissions();
  el.innerHTML = accountMissionDefs().map(def=>{
    const st = accountMissionState(def, store);
    const allDone = st.done >= def.tiers.length;
    const next = allDone ? null : def.tiers[st.done];
    return ltRowHtml({ icon:def.icon, label:def.label, unit:def.unit, value:def.value,
      allDone, n: next?next.n:0, reward: next?next.reward:null, title: next?next.title:null,
      claimable: st.claimable>0, btnClass:'acct-claim-btn', attrs:`data-k="${def.key}"` });
  }).join('');
  el.querySelectorAll('.acct-claim-btn:not([disabled])').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const def = accountMissionDefs().find(d=> d.key===btn.dataset.k);
      if(!def) return;
      const store2 = loadAcctMissions();
      const st = accountMissionState(def, store2);
      if(!st.claimable) return;                 // 進捗がn以上 && 未受領の最小tierだけ受け取れる
      const tier = def.tiers[st.claimable-1];
      store2[tier.ck] = Date.now();             // 先に受領を書いてから付与(二重受け取り防止)
      grantReward(tier.reward);
      saveAcctMissions(store2);
      updateAccountBar();
      /* 称号の解放は試合終了時の checkTitleUnlocks で自動的に済んでいる
         (ここで checkTitleUnlocks の戻りを当てにしない=常に空)。名前だけ再掲する。 */
      const titleTxt = tier.title ? `（称号『${tier.title.name}』獲得済み）` : '';
      if(typeof pushToast==='function') pushToast(`報酬 ${rewardText(tier.reward)} を受け取った！${titleTxt}`);
      renderLifetimeMissions();
      updateLifetimeBadge();
      refreshMissionScrollbar();
    });
  });
}

/* マスモンカードの開閉(アコーディオン。既定=閉)。モジュール変数なので再描画で消えない。
   受け取り可の段があるカードは初回描画時に自動で開く(ltAutoOpened で「一度自動で開いた」
   ことを覚え、手で閉じ直したのを次の描画で開き直さない)。所持1体だけなら常に開く。 */
const ltOpenCards = new Set();
const ltAutoOpened = new Set();
function renderLifetimeMissions(){
  const el = document.getElementById('lifetimeMissionList');
  if(!el || typeof LIFETIME_MISSIONS==='undefined') return;
  /* 受け取りのたびに丸ごと描き直すので、スクロール位置を控えて戻す。
     戻さないと、下のカードで受け取った瞬間に一覧の先頭へ飛ばされる。
     **スクロールする箱は #missionPanes**(枠=.mission-box は見出しとタブを
     動かさないためにスクロールさせない。2026-08-28)。 */
  const scrollBox = document.getElementById('missionPanes');
  const savedScroll = scrollBox ? scrollBox.scrollTop : 0;
  renderAccountMissions();   // 最上部のプレイヤー累計(アコーディオンの外・常時展開)
  const data = loadMastermons();
  // 未登録の種族は出さない(進めようがない)。1体も居なければ登録への案内だけ
  const keys = Object.keys(ELEMENTS).filter(k=> data[k]);
  if(!keys.length){
    el.innerHTML = '<div class="lt-empty">マスモンを登録すると累計ミッションが始まります</div>';
    if(scrollBox) scrollBox.scrollTop = savedScroll;
    return;
  }
  el.innerHTML = keys.map(key=>{
    const mm = data[key];
    // アイコンはマイ記録と同じ流儀: 装備スキンがあればその姿、無ければ既定画像
    const equippedSkin = (typeof getEquippedSkin==='function') ? getEquippedSkin(key) : null;
    const skinUrl = (equippedSkin && typeof skinnedIconDataUrl==='function') ? skinnedIconDataUrl(equippedSkin) : null;
    const iconImg = skinUrl
      ? `<img class="lt-mm-ico" src="${skinUrl}" alt="">`
      : `<img class="lt-mm-ico" src="${imgSrcFor(`monsters/${key}`)}" data-ext-idx="0" alt="" onerror="handleMonsterImgError(this, 'monsters/${key}')">`;
    const lord = (typeof lifetimeMissionAllComplete==='function' && lifetimeMissionAllComplete(mm))
      ? '<span class="lt-lord-badge">👑</span>' : '';
    // 開閉の決定。判定はバッジと同じ ltCardHasClaimable を使う
    const hasClaim = ltCardHasClaimable(mm);
    if(keys.length===1) ltOpenCards.add(key);                    // 1体だけなら常に開く
    else if(hasClaim && !ltAutoOpened.has(key)){ ltOpenCards.add(key); ltAutoOpened.add(key); }
    const open = ltOpenCards.has(key);
    // 頭に出す達成数 = 受け取り済みの段数の合計 / 全ミッション段数
    const doneCount  = LIFETIME_MISSIONS.reduce((a,d)=> a + Math.min(lifetimeClaimedTier(mm, d.key), d.tiers.length), 0);
    const totalCount = LIFETIME_MISSIONS.reduce((a,d)=> a + d.tiers.length, 0);
    const rows = LIFETIME_MISSIONS.map(def=>{
      const done = lifetimeClaimedTier(mm, def.key);
      const claimable = lifetimeClaimableTier(mm, def);
      const allDone = done >= def.tiers.length;
      const next = allDone ? null : def.tiers[done];
      return ltRowHtml({ icon:def.icon, label:def.label, unit:def.unit, value:def.value(mm),
        allDone, n: next?next.n:0, reward: next?next.reward:null, title:null,
        claimable: claimable>0, btnClass:'lt-claim-btn', attrs:`data-mm="${key}" data-k="${def.key}"` });
    }).join('');
    return `<div class="lt-card ${open?'open':''}">
      <button class="lt-card-head" data-mm="${key}">${iconImg}<span class="lt-mm-name">${mm.name}</span><span class="lt-mm-lv">Lv.${mm.level}</span>${lord}<span class="lt-count">${doneCount}/${totalCount}</span>${hasClaim?'<span class="lt-claim-dot"></span>':''}<span class="lt-fold">${open?'▾':'▸'}</span></button>
      <div class="lt-rows">${rows}</div>
    </div>`;
  }).join('');
  if(scrollBox) scrollBox.scrollTop = savedScroll;
  // 頭のタップで開閉。手で触ったカードは以後自動で開き直さない
  el.querySelectorAll('.lt-card-head').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const k = btn.dataset.mm;
      ltAutoOpened.add(k);
      if(ltOpenCards.has(k)) ltOpenCards.delete(k); else ltOpenCards.add(k);
      renderLifetimeMissions();
    });
  });
  el.querySelectorAll('.lt-claim-btn:not([disabled])').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const def = LIFETIME_MISSIONS.find(d=> d.key===btn.dataset.k);
      const all = loadMastermons();
      const mm = all[btn.dataset.mm];
      if(!def || !mm) return;
      const tier = lifetimeClaimableTier(mm, def);
      if(!tier) return;
      const reward = def.tiers[tier-1].reward;
      if(!mm.mis) mm.mis = {};
      mm.mis[def.key] = tier;
      grantReward(reward);
      saveMastermons(all);
      updateAccountBar();
      if(typeof pushToast==='function') pushToast(`報酬 ${rewardText(reward)} を受け取った！`);
      // 全段そろったら覇者称号が解放される(判定は titleConditionMet の lifetimeLord)
      const newly = (typeof checkTitleUnlocks==='function') ? checkTitleUnlocks() : [];
      newly.forEach(t=>{ if(typeof pushToast==='function') pushToast(`称号「${t.name}」を獲得！`, { icon: titleIconHtml(t) }); });
      renderLifetimeMissions();
      updateLifetimeBadge();
      refreshMissionScrollbar();
    });
  });
}
/* 累計(マスモンカード or プレイヤー累計)に受け取れる段が1つでもあれば「累計」タブへドット。
   判定はカード側と同じ ltCardHasClaimable / accountMissionsHasClaimable を共用する。 */
function updateLifetimeBadge(){
  const dot = document.getElementById('missionTabLifetimeDot');
  if(!dot || typeof LIFETIME_MISSIONS==='undefined' || typeof loadMastermons!=='function') return;
  const data = loadMastermons();
  const claimable = Object.keys(data).some(k=> ltCardHasClaimable(data[k]))
                 || accountMissionsHasClaimable();
  dot.classList.toggle('hidden', !claimable);
  updateMissionBadge();
}
// ミッション: デイリー/シーズン1/累計のタブ切替(バッグの.bag-tabと同じパターン)
function missionShowTab(tab){
  document.querySelectorAll('.mission-tab').forEach(t=>t.classList.toggle('active', t.dataset.tab===tab));
  document.getElementById('missionDailyPane').classList.toggle('hidden', tab!=='daily');
  document.getElementById('missionSeasonPane').classList.toggle('hidden', tab!=='season');
  document.getElementById('missionLifetimePane').classList.toggle('hidden', tab!=='lifetime');
  if(tab==='daily'){ renderDailyLoginTrack(); renderDailyMissions(); }
  else if(tab==='season'){ renderSeasonOverlay(); }
  else if(tab==='lifetime'){ renderLifetimeMissions(); }
  const panes = document.getElementById('missionPanes');
  if(panes) panes.scrollTop = 0;   // タブを変えたら先頭から
  refreshMissionScrollbar();
}
/* ミッション画面のスクロールバーを、いまの中身の高さに合わせ直す。
   **中身を描き直したあとに呼ぶ**(タブ切替・報酬の受け取り)。
   attachVisibleScrollbar は同じ組み合わせなら描き直すだけなので、何度呼んでもよい。
   ※ 見張り(ResizeObserver)は枠と最初の子しか見ないので、隠れているタブの中身が
     変わった場合は拾えない。だから描いた側から知らせる。 */
function refreshMissionScrollbar(){
  const panes = document.getElementById('missionPanes');
  const bar = document.getElementById('missionScrollbar');
  if(panes && bar) attachVisibleScrollbar(panes, bar);
}
document.querySelectorAll('.mission-tab').forEach(tab=>{
  tab.addEventListener('click', ()=> missionShowTab(tab.dataset.tab));
});
document.getElementById('openMissionBtn').addEventListener('click', ()=>{
  missionShowTab('daily'); // 開くたびデイリータブから
  document.getElementById('missionOverlay').classList.remove('hidden');
});
document.getElementById('closeMissionBtn').addEventListener('click', ()=>{
  document.getElementById('missionOverlay').classList.add('hidden');
});
document.getElementById('loginBonusOkBtn').addEventListener('click', ()=>{
  document.getElementById('loginBonusPopup').classList.add('hidden');
  showLobbyCards();
  updateAccountBar();
});

/* =====================================================================
   遠征(ロビー左メニュー 🧭)

   ・状態を持つのは data.js の loadExpeditions/saveExpeditions だけ。**マスモンには何も足さない。**
   ・拘束の判定は expeditionIsBusy()/expeditionBusyKeys() 1か所で、
     参戦ボタン・トレーニング実行・バッグの対象一覧・applyMastermonToPlayer が同じものを見る。
   ・受け取りは「受け取る」ボタン。**押した時点で先に枠を空けて保存する**ので二重に渡らない。
===================================================================== */
let expeditionTick = null;
let expeditionPickState = { slot:-1, destId:null, mmKey:null };
const EXPEDITION_MOTE_COUNT = 6;    // 情景に舞う粒の数(位置と間はstyle.css側でずらしている)
const EXPEDITION_WALK_LEFT = 12;    // 出発直後の立ち位置(情景の幅に対する%)
const EXPEDITION_WALK_RIGHT = 76;   // 到着直前の立ち位置

function updateExpeditionBadge(){
  const dot = document.getElementById('expeditionDot');
  if(!dot || typeof expeditionHasReady!=='function') return;
  dot.classList.toggle('hidden', !expeditionHasReady());
}
function startExpeditionTick(){
  stopExpeditionTick();
  expeditionTick = setInterval(expeditionTickOnce, 1000);
}
function stopExpeditionTick(){
  if(expeditionTick){ clearInterval(expeditionTick); expeditionTick = null; }
}
/* 1秒ごとに「動いている中身」だけ書き換える(毎秒作り直すと画面がちらつき、
   跳ねと粒のアニメが毎秒最初に戻ってしまう)。
   受け取り待ちへ変わった枠があるときだけ作り直す。画面が閉じていれば自分で止まる。 */
function expeditionTickOnce(){
  const ov = document.getElementById('expeditionOverlay');
  if(!ov || ov.classList.contains('hidden')){ stopExpeditionTick(); return; }
  const now = Date.now();
  const st = loadExpeditions();
  const mms = loadMastermons();
  let flipped = false;
  ov.querySelectorAll('.exp-slot.running').forEach(cell=>{
    const slot = st.slots[+cell.dataset.i];
    if(expeditionSlotState(slot, now)!=='running'){ flipped = true; return; }
    expeditionUpdateLive(cell, slot, mms[slot.mmKey] || null, now);
  });
  if(flipped){ renderExpedition(); updateExpeditionBadge(); }
}
/* この枠の「今」を書き換える。**要素の作り直しはしない**(既にある中身の値だけ差し替える) */
function expeditionUpdateLive(cell, slot, mm, now){
  const dest = expeditionDest(slot.dest);
  const p = expeditionProgress(slot, now);
  const t = cell.querySelector('.exp-time');
  if(t) t.textContent = expeditionTimeLabel(expeditionSecondsLeft(slot, now));
  const fill = cell.querySelector('.exp-route-fill');
  if(fill) fill.style.width = (p*100).toFixed(2) + '%';
  const pct = cell.querySelector('.exp-pct');
  if(pct) pct.textContent = Math.floor(p*100) + '%';
  const wrap = cell.querySelector('.exp-walker-wrap');
  if(wrap) wrap.style.left = expeditionWalkerLeft(p);
  const art = cell.querySelector('.exp-art');
  if(art) art.style.objectPosition = expeditionArtPos(p);
  const log = cell.querySelector('.exp-log');
  const line = expeditionLogLine(slot, now);
  if(log && log.textContent !== line){
    log.textContent = line;
    log.classList.remove('flash'); void log.offsetWidth; log.classList.add('flash');  // 差し替えを目で追えるように光らせ直す
  }
  const pack = cell.querySelector('.exp-pack');
  if(pack) expeditionPaintPack(pack, p);
}
// 行き先の絵。横長の1枚を、進んだぶんだけ左から右へ送る
function expeditionArtTag(dest, p){ return `<img class="exp-art" src="images/expedition/${dest.id}.webp" alt="" style="object-position:${expeditionArtPos(p)};background:${(expeditionScene(dest)||{}).sky||'#2b3040'}">`; }
function expeditionArtPos(p){ return (4 + 92*Math.max(0, Math.min(1, p))).toFixed(2) + '% 100%'; }
function expeditionWalkerLeft(p){
  return (EXPEDITION_WALK_LEFT + (EXPEDITION_WALK_RIGHT - EXPEDITION_WALK_LEFT)*Math.max(0, Math.min(1, p))).toFixed(1) + '%';
}
// 進み具合ぶんだけ袋の中身を灯す。**クラスの付け外しだけ**にして中身は作り直さない
function expeditionPaintPack(el, p){
  const kids = el.querySelectorAll('.exp-pack-i');
  const n = kids.length;
  kids.forEach((k, i)=>{ k.classList.toggle('on', p >= (i+1)/(n+1)); });
}
function expeditionStarsHtml(star){ return `<span class="exp-star">${'★'.repeat(star)}${'☆'.repeat(5-star)}</span>`; }
// マスモンの立ち絵(着せ替え済みの立体。焼けるまでは従来の絵)
function expeditionMonImg(mmKey){ return ELEMENTS[mmKey] ? monShotImgTag(mmKey, getEquippedSkin(mmKey) || null) : ''; }
/* 遠征中の枠に出す情景。**粒と実況は行き先の表(EXPEDITIONS.scene)、絵は images/expedition/<id>.webp。**
   ここで作るのは「形」だけで、動く値(残り時間・進み具合・実況)は
   expeditionUpdateLive() が毎秒書き換える。 */
function expeditionSceneHtml(dest, slot, mm, now, arrived){
  const mote = (expeditionScene(dest) || {}).mote || { ch:'･', color:'#ffffff', dir:'up' };
  const p = arrived ? 1 : expeditionProgress(slot, now);
  const name = mm ? `${mm.name}<b>Lv.${mm.level}</b>` : '（いなくなったマスモン）';
  return `<div class="exp-scene${arrived?' arrived':''}">
    ${expeditionArtTag(dest, p)}
    <div class="exp-fx exp-fx-${mote.dir}" style="color:${mote.color}">${`<i>${mote.ch}</i>`.repeat(EXPEDITION_MOTE_COUNT)}</div>
    <div class="exp-walker-wrap" style="left:${arrived ? '50%' : expeditionWalkerLeft(p)}">${expeditionMonImg(slot.mmKey)}</div>
    <div class="exp-scene-top">
      <div class="exp-slot-dest">${dest.name}<i>${name}</i></div>
      ${arrived ? '' : `<div class="exp-time">${expeditionTimeLabel(expeditionSecondsLeft(slot, now))}</div>`}
    </div>
    <div class="exp-log flash">${arrived ? 'おみやげを持って帰ってきた！' : expeditionLogLine(slot, now)}</div>
  </div>`;
}
// 背中の袋。**持ち帰る物そのもの**を並べ、進んだぶんだけ手前から灯る(中身は expeditionPackIcons が正)
function expeditionPackHtml(dest, mm, p){
  const icons = expeditionPackIcons(dest, mm);
  const shown = icons.slice(0, EXPEDITION_PACK_MAX);
  const rest = icons.length - shown.length;
  const html = shown.map((x, i)=>
    `<span class="exp-pack-i${p >= (i+1)/(shown.length+1) ? ' on' : ''}${x.unknown?' unknown':''}">${x.html}</span>`).join('');
  return `<span class="exp-pack"><em>持ち帰る</em>${html}${rest>0?`<span class="exp-pack-rest">+${rest}</span>`:''}</span>`;
}
function renderExpedition(){
  const wrap = document.getElementById('expeditionSlots');
  if(!wrap) return;
  document.getElementById('expeditionMain').classList.remove('hidden');
  document.getElementById('expeditionResult').classList.add('hidden');
  const st = loadExpeditions();
  const open = expeditionSlotCount();
  const now = Date.now();
  const recall = loadBag().expeditionRecall || 0;
  const mms = loadMastermons();
  const cells = [];
  for(let i=0;i<EXPEDITION_MAX_SLOTS;i++){
    if(i >= open){
      const need = EXPEDITION_SLOT_UNLOCKS[i];
      cells.push(`<div class="exp-slot locked"><div class="exp-slot-lock">🔒</div>
        <div class="exp-slot-lockmsg">マスモンが${need?need.own:'?'}体になると開きます</div></div>`);
      continue;
    }
    const slot = st.slots[i];
    const state = expeditionSlotState(slot, now);
    if(state==='empty'){
      cells.push(`<div class="exp-slot empty">${expeditionArtTag(EXPEDITIONS[(i*2 + 1) % EXPEDITIONS.length], .3)}<button class="exp-go-btn" data-slot="${i}"><b>＋</b>送り出す</button></div>`);
      continue;
    }
    const dest = expeditionDest(slot.dest);
    const mm = mms[slot.mmKey] || null;
    if(state==='running'){
      const p = expeditionProgress(slot, now);
      cells.push(`<div class="exp-slot running" data-i="${i}">
        ${expeditionSceneHtml(dest, slot, mm, now, false)}
        <div class="exp-foot"><div class="exp-route-bar"><div class="exp-route-fill" style="width:${(p*100).toFixed(2)}%"></div></div>
        <div class="exp-under">${expeditionPackHtml(dest, mm, p)}<span class="exp-pct">${Math.floor(p*100)}%</span></div>
        <button class="exp-recall-btn" data-slot="${i}" ${recall>0?'':'disabled'}>📯 すぐ帰す（×${recall}）</button></div>
      </div>`);
    } else {
      cells.push(`<div class="exp-slot ready" data-i="${i}">
        ${expeditionSceneHtml(dest, slot, mm, now, true)}
        <div class="exp-foot">${expeditionPackHtml(dest, mm, 1)}<button class="exp-claim-btn" data-slot="${i}">受け取る</button></div>
      </div>`);
    }
  }
  wrap.innerHTML = cells.join('');
  fillMonShots(0);
  wrap.querySelectorAll('.exp-go-btn').forEach(b=>b.addEventListener('click', ()=>openExpeditionPick(+b.dataset.slot)));
  wrap.querySelectorAll('.exp-recall-btn').forEach(b=>b.addEventListener('click', ()=>expeditionUseRecall(+b.dataset.slot)));
  wrap.querySelectorAll('.exp-claim-btn').forEach(b=>b.addEventListener('click', ()=>expeditionClaim(+b.dataset.slot)));
  const next = expeditionNextUnlock();
  document.getElementById('expeditionHint').textContent = next
    ? `マスモンをあと${next.need}体そろえると遠征枠が${next.slots}つに増えます`
    : '遠征枠はすべて開放されています';
}
function openExpeditionPick(slotIndex){
  expeditionPickState = { slot:slotIndex, destId:null, mmKey:null };
  renderExpeditionPick();
  lobbyOpenOverlay('expeditionPickOverlay');
}
function renderExpeditionPick(){
  const p = expeditionPickState;
  const dest = expeditionDest(p.destId);
  const destEl = document.getElementById('expeditionDestList');
  destEl.innerHTML = EXPEDITIONS.map(d=>{
    const st = MASTERMON_STATS.find(s=>s.key===d.stat);
    return `<button class="exp-dest ${p.destId===d.id?'active':''}" data-dest="${d.id}">
      ${expeditionArtTag(d, .5)}
      <span class="exp-dest-h">${d.hours}時間</span>
      <span class="exp-dest-txt"><b>${d.name}</b><i>${d.desc}</i><em>${st?st.label:d.stat}が高いほど多い</em></span>
    </button>`;
  }).join('');
  destEl.querySelectorAll('.exp-dest').forEach(b=>b.addEventListener('click', ()=>{
    expeditionPickState.destId = b.dataset.dest;
    renderExpeditionPick();
  }));

  const mmEl = document.getElementById('expeditionMmList');
  const data = loadMastermons();
  const keys = Object.keys(data);
  const busy = expeditionBusyKeys();
  if(keys.length===0){
    mmEl.innerHTML = '<div class="bag-empty">マスモンがいません。先にマスモンを登録しよう！</div>';
  } else {
    mmEl.innerHTML = keys.map(k=>{
      const mm = data[k];
      const away = busy.has(k);
      const stars = dest ? expeditionStarsHtml(expeditionAffinity(dest, mm).star) : '';
      return `<button class="exp-mm ${p.mmKey===k?'active':''} ${away?'away':''}" data-key="${k}" ${away?'disabled':''}>
        <span class="exp-mm-pic">${expeditionMonImg(k)}</span>
        <span class="exp-mm-name">${mm.name}<i>Lv.${mm.level}</i></span>
        ${away ? '<span class="exp-mm-away">遠征中</span>' : stars}
      </button>`;
    }).join('');
    mmEl.querySelectorAll('.exp-mm').forEach(b=>b.addEventListener('click', ()=>{
      if(b.disabled) return;
      expeditionPickState.mmKey = b.dataset.key;
      renderExpeditionPick();
    }));
  }
  fillMonShots(0);
  const prevEl = document.getElementById('expeditionPreview');
  const mm = p.mmKey ? data[p.mmKey] : null;
  if(dest && mm){
    const v = expeditionRewardPreview(dest, mm);
    const items = v.items.map(x=>`${playerItemIconHtml(x.key)} ${PLAYER_ITEMS[x.key].name} ×${x.n}`);
    if(v.randomSeeds) items.push(`ステータスの実×${v.randomSeeds}（ランダム）`);
    if(v.dia) items.push(`💎${v.dia}`);
    prevEl.innerHTML = `
      <div class="exp-prev-row"><span>相性</span>${expeditionStarsHtml(v.star)}<b>×${v.mult}</b></div>
      <div class="exp-prev-row"><span>持ち帰る</span><b>${items.join(' / ')||'—'}</b></div>
      <div class="exp-prev-row"><span>EXP</span><b>${v.exp}</b></div>
      <div class="exp-prev-row"><span>当たり枠</span><b>${Math.round(v.rareChance*100)}%</b> ${rewardText(v.rare)}</div>
      <div class="exp-prev-note">${dest.hours}時間のあいだ、バトルや育成に使えません</div>`;
  } else {
    prevEl.innerHTML = '<div class="exp-prev-empty">行き先とマスモンを選ぶと、持ち帰るものが出ます</div>';
  }
  document.getElementById('expeditionGoBtn').disabled = !(dest && mm);
}
function expeditionDepart(){
  const p = expeditionPickState;
  const dest = expeditionDest(p.destId);
  const data = loadMastermons();
  const mm = p.mmKey ? data[p.mmKey] : null;
  if(!dest || !mm || p.slot < 0) return;
  if(expeditionIsBusy(p.mmKey)){ pushToast('そのマスモンは既に遠征中です'); return; }
  const st = loadExpeditions();
  while(st.slots.length < EXPEDITION_MAX_SLOTS) st.slots.push(null);
  if(p.slot >= expeditionSlotCount() || expeditionSlotState(st.slots[p.slot], Date.now())!=='empty'){
    pushToast('その枠はいま使えません'); return;
  }
  st.slots[p.slot] = { dest:dest.id, mmKey:p.mmKey, startAt:Date.now(), done:false };
  saveExpeditions(st);
  /* 参戦中の子を送り出したら**完全に未選択へ戻す**。
     マスモンだけ外して種族(selectedElement)を残すと、素のモンスターが選ばれたままに
     見えてしまう。マスモンを消したとき(mastermonDeleteYesBtn)と同じ扱いにする。 */
  const wasSelected = (game.selectedMastermonKey === p.mmKey);
  if(wasSelected){
    game.selectedMastermonKey = null;
    game.selectedElement = null;
    if(typeof saveLobbyPrefs==='function') saveLobbyPrefs();
    if(typeof updatePlayButtonsEnabled==='function') updatePlayButtonsEnabled();
  }
  renderSelectorCards();
  playSe('pickup');
  pushToast(wasSelected ? `${mm.name}が${dest.name}へ出発。参戦するモンスターを選び直してください`
                        : `${mm.name}が${dest.name}へ出発した！`);
  lobbyCloseOverlay('expeditionPickOverlay');
  renderExpedition();
  updateExpeditionBadge();
}
function expeditionUseRecall(i){
  if(!(loadBag().expeditionRecall > 0)){ pushToast('📯 帰還のホラ貝がありません（ショップで買えます）'); return; }
  const st = loadExpeditions();
  const slot = st.slots[i];
  // **消費は「使うことが確定してから」。** 先に減らすと、この return で1個消える
  if(expeditionSlotState(slot, Date.now())!=='running') return;
  if(!consumeBagItem('expeditionRecall', 1)){ pushToast('📯 帰還のホラ貝がありません'); return; }
  slot.done = true;   // 残り時間を0にする(=受け取り待ちへ)
  saveExpeditions(st);
  playSe('pickup');
  pushToast(`📯 ${PLAYER_ITEMS.expeditionRecall.name}をつかった！`);
  renderExpedition();
  updateExpeditionBadge();
}
function expeditionClaim(i){
  const st = loadExpeditions();
  const slot = st.slots[i];
  if(expeditionSlotState(slot, Date.now())!=='ready') return;
  const dest = expeditionDest(slot.dest);
  const data = loadMastermons();
  const mm = data[slot.mmKey] || null;   // 消されていても報酬は渡す(EXPだけ飛ばす)
  const res = expeditionRollResult(dest, mm || { level:1, stats:{} });
  // **先に枠を空けて保存する。** 二度押しや再読み込みでも二重に受け取れない
  st.slots[i] = null;
  saveExpeditions(st);
  grantReward(res.reward);
  if(res.rare) grantReward(res.rare);
  let expText = '';
  if(mm && res.exp > 0){
    const r = awardMastermonExp(mm, { bonusExp: res.exp });
    saveMastermons(data);
    if(r.goldGain > 0){
      addWallet(r.goldGain, 0);   // Lv上限のマスモンはEXPがゴールドに変わる(既存の仕様)
      expText = `EXP ${res.exp}（Lv上限のため 🪙${r.goldGain} に変換）`;
    } else {
      expText = `${mm.name} の EXP +${r.expGain}` + (r.levelsGained>0 ? `（Lv.${mm.level} に上がった！）` : '');
    }
  }
  playSe('train');
  showExpeditionResult(dest, mm, res, expText);
  updateExpeditionBadge();
  updateAccountBar();
  if(typeof renderMastermonList==='function') renderMastermonList();
  renderSelectorCards();
}
function showExpeditionResult(dest, mm, res, expText){
  const items = res.reward.items.map(x=>`${playerItemIconHtml(x.key)} ${PLAYER_ITEMS[x.key].name} ×${x.n}`);
  if(res.reward.dia) items.push(`💎${res.reward.dia}`);
  document.getElementById('expeditionResultBody').innerHTML = `
    ${expeditionArtTag(dest, .5)}
    <div class="exp-res-mon">${mm ? expeditionMonImg(mm.element) : ''}</div>
    <div class="exp-res-panel">
      <div class="exp-res-head">${dest.name} から帰ってきた！</div>
      <div class="exp-res-star">${expeditionStarsHtml(res.star)}</div>
      ${items.map(t=> `<div class="exp-res-row is-item">${t}</div>`).join('')}
      ${expText ? `<div class="exp-res-row">${expText}</div>` : ''}
      ${res.rare ? `<div class="exp-res-rare">当たり！ ${rewardText(res.rare)}</div>` : ''}
    </div>`;
  fillMonShots(0);
  document.getElementById('expeditionMain').classList.add('hidden');
  document.getElementById('expeditionResult').classList.remove('hidden');
}
document.getElementById('openExpeditionBtn').addEventListener('click', ()=>{
  renderExpedition();
  lobbyOpenOverlay('expeditionOverlay');
  startExpeditionTick();
});
document.getElementById('closeExpeditionBtn').addEventListener('click', ()=>{
  lobbyCloseOverlay('expeditionOverlay');
  stopExpeditionTick();
});
document.getElementById('closeExpeditionPickBtn').addEventListener('click', ()=>lobbyCloseOverlay('expeditionPickOverlay'));
document.getElementById('expeditionGoBtn').addEventListener('click', expeditionDepart);
document.getElementById('expeditionResultOkBtn').addEventListener('click', ()=>renderExpedition());

/* =====================================================================
   シーズンパス
===================================================================== */
// 試合終了時に呼ぶ: SP加算。加算量を返す(リザルト表示用)
function seasonOnMatchEnd(ctx){
  if(typeof loadSeason!=='function') return 0;
  const gain = seasonSpForMatch(ctx.kills, ctx.damage, ctx.isWin);
  const s = loadSeason();
  s.sp += gain;
  saveSeason(s);
  updateSeasonBadge();
  return gain;
}
function updateSeasonBadge(){
  const dot = document.getElementById('missionTabSeasonDot');
  if(!dot || typeof loadSeason!=='function') return;
  const s = loadSeason();
  const tier = seasonTierForSp(s.sp);
  let claimable = false;
  for(let t=1;t<=tier;t++){ if(!s.claimed[t]){ claimable = true; break; } }
  dot.classList.toggle('hidden', !claimable);
  updateMissionBadge();
}
// デイリー・シーズン・累計のどれかに未受取があれば、ロビーの「ミッション」ボタン側のドットを点ける
function updateMissionBadge(){
  const dot = document.getElementById('missionDot');
  if(!dot) return;
  const dailyDot = document.getElementById('missionTabDailyDot');
  const seasonDot = document.getElementById('missionTabSeasonDot');
  const lifetimeDot = document.getElementById('missionTabLifetimeDot');
  const claimable = (dailyDot && !dailyDot.classList.contains('hidden'))
                 || (seasonDot && !seasonDot.classList.contains('hidden'))
                 || (lifetimeDot && !lifetimeDot.classList.contains('hidden'));
  dot.classList.toggle('hidden', !claimable);
}
function seasonClaim(t){
  const s = loadSeason();
  const reward = SEASON_REWARDS[t-1];
  // 最終報酬「？」(tbd)の段は、決まるまで受け取れない。SPは貯まったままにし、あとで
  // 報酬を入れたら(rewardsのその段を差し替えたら)受け取れるようにする
  if(reward && reward.tbd) return;
  if(seasonTierForSp(s.sp) >= t && !s.claimed[t]){
    s.claimed[t] = true;
    const rewardSkinAlreadyOwned = (reward && reward.skin && typeof isSkinOwned==='function') ? isSkinOwned(reward.skin) : false;
    grantReward(reward);
    saveSeason(s);
    renderSeasonOverlay();
    updateSeasonBadge();
    updateAccountBar();
    // 限定SSRスキンはSSR獲得演出(虹色リビール)を出す
    if(reward && reward.skin && typeof showSsrReveal==='function'){
      // ssrPromoteOverlay/ssrRevealOverlayはガチャ画面の子要素なので、表示中だけ裏で開いておく
      const gachaOv = document.getElementById('gachaOverlay');
      const gachaWasOpen = gachaOv && !gachaOv.classList.contains('hidden');
      if(gachaOv) gachaOv.classList.remove('hidden');
      const finishReveal = ()=>{
        if(gachaOv && !gachaWasOpen) gachaOv.classList.add('hidden');
        if(typeof pushToast==='function') pushToast(`${skinMeta(reward.skin).name} を獲得！`);
      };
      if(typeof gachaFxAward==='function' && gachaFxAward(reward.skin, finishReveal)){ /* 新しい演出(gacha_fx.js) */ }
      else if(ssrShouldPromote(rewardSkinAlreadyOwned)) runSsrPromotionSequence(reward.skin, ()=> showSsrReveal(reward.skin, finishReveal), { skippable: rewardSkinAlreadyOwned });
      else showSsrReveal(reward.skin, finishReveal);
    } else if(typeof pushToast==='function'){
      pushToast(`Tier ${t} 報酬 ${rewardText(reward)} を受け取った！`);
    }
  }
}
function renderSeasonOverlay(){
  const s = loadSeason();
  const tier = seasonTierForSp(s.sp);
  // 受け取れるSSRがあるときだけ、獲得の演出の素材を先に読んでおく
  if(typeof GACHA_FX!=='undefined' && GACHA_FX.on && SEASON_REWARDS.some((r, i)=> r && r.skin && i < tier && !s.claimed[i+1])){ gfxTrkLoad(); gfxPicLoad(); }
  const spInTier = s.sp - tier*SEASON_SP_PER_TIER;
  const atMax = tier>=SEASON_MAX_TIER;
  const spEl = document.getElementById('seasonSpText');
  const tierEl = document.getElementById('seasonTierText');
  const barEl = document.getElementById('seasonProgFill');
  const nextEl = document.getElementById('seasonNextText');
  if(spEl) spEl.textContent = `${s.sp} SP`;
  if(tierEl) tierEl.textContent = `Tier ${tier} / ${SEASON_MAX_TIER}`;
  if(barEl) barEl.style.width = (atMax ? 100 : Math.round(spInTier/SEASON_SP_PER_TIER*100)) + '%';
  if(nextEl) nextEl.textContent = atMax ? '最大Tier到達！' : `次のTierまで ${SEASON_SP_PER_TIER - spInTier} SP`;
  const track = document.getElementById('seasonTrack');
  if(track){
    track.innerHTML = SEASON_REWARDS.map((r,i)=>{
      const t = i+1;
      const reached = tier>=t;
      const claimed = !!s.claimed[t];
      const milestone = (t%5===0);
      let action;
      // 最終報酬が未定(tbd)の段は、SPが貯まっていても受け取れない扱いにする(seasonClaim側も同じ判定)
      if(r.tbd) action = `<span class="season-locked">近日発表</span>`;
      else if(claimed) action = `<span class="season-claimed">受取済</span>`;
      else if(reached) action = `<button class="season-claim-btn" data-t="${t}">受け取る</button>`;
      else action = `<span class="season-locked">🔒</span>`;
      // 限定SSRスキン報酬は虹色背景のアイコンで表示(タップで正面/後ろ姿プレビュー)
      const rewardMid = r.skin
        ? `<div class="season-skin-reward" data-skin="${r.skin}"><img class="season-skin-img" src="${skinPreviewSrc(r.skin,'front')}" alt=""><span class="season-skin-name">${skinMeta(r.skin).name}</span></div>`
        : r.tbd
          ? `<div class="season-tier-reward" style="flex-direction:column;gap:1px;">
               <div style="font-size:20px;font-weight:800;line-height:1;">${r.label||'？'}</div>
               <div style="font-size:8px;color:var(--ink-dim);line-height:1.15;">最終報酬は<br>近日発表</div>
             </div>`
          : `<div class="season-tier-reward">${rewardText(r)}</div>`;
      return `<div class="season-tier ${reached&&!claimed&&!r.tbd?'ready':''} ${milestone?'milestone':''} ${(r.skin||r.tbd)?'season-tier-final':''}">
        <div class="season-tier-num">T${t}</div>
        ${rewardMid}
        <div class="season-tier-action">${action}</div>
      </div>`;
    }).join('');
    track.querySelectorAll('.season-claim-btn').forEach(btn=>{
      btn.addEventListener('click', ()=> seasonClaim(parseInt(btn.dataset.t,10)));
    });
    track.querySelectorAll('.season-skin-reward[data-skin]').forEach(el=>{
      el.addEventListener('click', ()=> showSkinPreview(el.dataset.skin));
    });
    // 25段あるので、開いたときに今のTier付近が見えるよう横スクロール位置を寄せる
    const focus = track.children[Math.max(0, Math.min(SEASON_MAX_TIER-1, tier))];
    if(focus) track.scrollLeft = Math.max(0, focus.offsetLeft - track.clientWidth/2 + focus.offsetWidth/2);
  }
  // スケジュール(曜日ごとの変則ルール+レイド開催期間)も一緒に出す
  if(typeof renderSeasonSchedule==='function') renderSeasonSchedule();
}
// シーズン単独の開閉ボタンは廃止(デイリーと統合した #openMissionBtn/missionShowTab('season') から開く)

function submitScoreToRanking(isWin, placement){
  const statusEl = document.getElementById('scoreSubmitStatus');
  /* 難易度「やさしい」は記録に残さない(発注者決定)。**可否は matchDifficultyRanked() が正**で、
     ここで難易度のidを見て分岐しない。ダイヤ・EXP・ミッションは従来どおり入る。 */
  if(typeof matchDifficultyRanked==='function' && !matchDifficultyRanked()){
    statusEl.textContent = `「${matchDifficulty().label}」ではランキングに記録されません`;
    return;
  }
  if(!window.__aramonSubmitScore){ statusEl.textContent=''; return; }
  const rawName = (document.getElementById('playerNameInput').value||'').trim();
  const name = rawName ? rawName.slice(0,12) : '名無しのモンスター';
  let mastermonName = null;
  let mastermonLevel = null;
  let mastermonRebirth = null;
  let mastermonStatTotalVal = null;
  if(game.selectedMastermonKey){
    const mm = loadMastermons()[game.selectedMastermonKey];
    if(mm){
      mastermonName = mm.name; mastermonLevel = mm.level;
      mastermonRebirth = mastermonRebirthCount(mm);
      mastermonStatTotalVal = mastermonStatTotal(mm);
    }
  }
  statusEl.textContent = 'ランキングに送信中…';
  const equippedSkin = (typeof getEquippedSkin==='function') ? (getEquippedSkin(player.element) || null) : null;
  window.__aramonSubmitScore({
    name,
    element: player.element,
    elementLabel: ELEMENTS[player.element].label,
    /* 【集計先の振り分け】チーム戦(20チームBR・バトルアリーナ)は**マップを問わず**チーム戦の記録へ。
       仲間と分け合う試合のキル数をシングルと同じ土俵で並べると比べ物にならないため(発注者決定 2026-08-14)。
       レイドは自前の集計(__aramonAddRaidDamage/raidRecordRun)を持ち、そもそもこの
       submitScoreToRanking() 自体を通らない(raidShowResultが別経路)ので、ここには来ない。 */
    mapType: (typeof isTeamMatch==='function' && isTeamMatch()) ? 'team'
           : (currentMap && currentMap.real3d) ? 'real' : 'normal',
    skin: equippedSkin,               // その試合で装備していたスキン(ランキングアイコンに反映)
    mastermonName,
    mastermonLevel,
    mastermonRebirth,
    mastermonStatTotal: mastermonStatTotalVal,
    rankPoint: (typeof loadRank==='function') ? loadRank().rp : 0,   // 段位(地形で分けない)
    rankLatest: RANK_V2,   // 新しい規則では段位が落ちるので、最高値ではなく今の値で上書きする
    // このモンスターで稼いだRPの合計。**送るのは端末側の集計そのもの**(サーバで足し込まない)
    rankRpSum: (typeof rankElemRp==='function') ? rankElemRp(player.element) : 0,
    /* この行がどのシーズンのものかを既存のseasonStateKey()で持たせる(新しい期間の概念は作らない)。
       段位RP自身がこの鍵でシーズンごとにリセットされる値なので、rankPoint/rankRpSumと同じ鍵で
       タグ付けするのが自然(SEASON_IDだけだとSEASON_RESET_EPOCHでの途中リセットを区別できない)。 */
    season: (typeof seasonStateKey==='function') ? seasonStateKey() : null,
    kills: player.kills,
    damage: Math.round(player.damageDealt),
    placement: isWin ? 1 : placement,
    isWin: !!isWin,
    time: Math.round(player.deathAt||matchTime),
    ts: Date.now(),
  }).then(ok=>{
    statusEl.textContent = ok ? 'ランキングに記録しました' : 'ランキング送信に失敗しました';
  });
}
/* =====================================================================
   マスモン(マスターモンスター) UI
===================================================================== */
let mastermonDetailKey = null;
let mastermonSelectedTraining = null;
let mastermonDetailTab = null; // 開いている章: 'training' / 'dressup' / 'grow' / 'info' / 'ayumi' / 'edit'(閉じている間は null)

let mastermonOpenedFrom = 'title';
/* =====================================================================
   マスモン選択(一覧 + 詳細)
   モンスター選択と同じエンジン(createRosterSelect)を共用する。
   違いは「登録済みマスモンだけを並べる」「装備スキンを反映する」「詳細の右側が
   既存のサブビュー(詳細情報/技一覧/トレーニング/着せ替え/編集)になる」の3点。
   ===================================================================== */
function mmKeys(){ return Object.keys(loadMastermons()); }
// 育成後の実効値(バトルで実際に使われる値)を出す
// カード等に出す実効HP・速さ。applyMastermonStatsToEntity と同じ順番で計算する
// (基礎値の加算 → 育成倍率)。式を片方だけ変えると表示と実戦力が食い違う。
function mmEffectiveStats(mm){
  const el = ELEMENTS[mm.element];
  const mults = mastermonEffectMults(mm);
  const rb = mastermonBaseBonus(mm);
  return {
    hp: Math.round((el.hp + rb.hp) * mults.lifeMult),
    speed: Math.round((el.speed * (el.speedMod||1) + rb.speed) * mults.speedMult),
  };
}
// マスモンカードのHP/速さが育つほど数値の色を目立たせる(200:オレンジ/300:金/400:虹)
function mmStatValueColorClass(v){
  if(v>=400) return 'ml-fig-v-rainbow';
  if(v>=300) return 'ml-fig-v-gold';
  if(v>=200) return 'ml-fig-v-orange';
  return '';
}
// マスモンは「着せ替え済みの姿」なのでスキン込みのオーラを使う
function mmAuraOf(key){
  return (typeof getMonsterAura==='function') ? getMonsterAura({ element:key, isPlayer:true }) : MONSTER_AURA[key];
}
function mmAccentOf(key){
  const aura = mmAuraOf(key);
  return (aura && typeof auraColorHex==='function') ? auraColorHex(aura) : (ELEMENTS[key].accent || ELEMENTS[key].color);
}
function renderMastermonCard(key, skinId){
  const mm = loadMastermons()[key], slot = document.getElementById('mmDetailCardSlot');
  if(!mm || !slot) return;
  const eff = mmEffectiveStats(mm), maxed = mm.level >= MASTERMON_LEVEL_CAP, need = mastermonExpToNext(mm);
  const skin = skinId !== undefined ? (skinId || null) : (getEquippedSkin(key) || null);
  // 遠征中は「選択中」より優先して出す(バトル・トレーニング・アイテムのどれにも使えないため)
  const busy = (typeof expeditionIsBusy==='function') && expeditionIsBusy(key);
  renderDetailStage(slot, {
    key, skinId:skin, img:skinPreviewImgTag(key, skin), name:mm.name, level:mm.level, aura:mmAuraOf(key), accent:mmAccentOf(key),
    stars: mmRebirthStarsHtml(mm),
    figs:[{ k:'HP', v:eff.hp, colorClass:mmStatValueColorClass(eff.hp) }, { k:'速さ', v:eff.speed, colorClass:mmStatValueColorClass(eff.speed) }],
    exp:{ pct: maxed ? 100 : Math.round(mm.exp/need*100), label: maxed ? 'MAX LEVEL' : `EXP ${mm.exp}/${need}` },
    badge: busy ? '<div class="tr-badge is-away">🧭 遠征中</div>' : game.selectedMastermonKey===key ? '<div class="tr-badge">選択中</div>' : '',
  });
  document.getElementById('mmDetailView').classList.toggle('is-single', mmCarousel.st.keys.length <= 1);
}

const mmCarousel = createRosterSelect({
  root:'mmCarouselView',
  keys: mmKeys,
  tileHtml: (key)=>{
    const mm = loadMastermons()[key];
    if(!mm) return '';
    const busy = (typeof expeditionIsBusy==='function') && expeditionIsBusy(key);
    const ready = (typeof awakenReadyFor==='function') && awakenReadyFor(mm);
    const badge = busy ? '遠征中' : (game.selectedMastermonKey===key ? '選択中' : (ready ? '覚醒可' : ''));
    return `${equippedIconImgTag(key, '')}<span class="mp-tile-n">${rankEscape(mm.name)}</span><span class="mp-tile-lv">${mm.level}</span>`
      + (badge ? `<span class="mp-tile-b${busy ? ' is-away' : ''}">${badge}</span>` : '');
  },
  accent: mmAccentOf,
  img: (key)=> equippedIconImgTag(key, ELEMENTS[key].label),
  skinId: (key)=> (typeof getEquippedSkin==='function' && getEquippedSkin(key)) || null,   // 着せ替え済みの姿
  nameHtml: (key)=>{
    const mm = loadMastermons()[key];
    return mm ? `${rankEscape(mm.name)}<span class="mp-sub">${ELEMENTS[key].label} / Lv.${mm.level}</span>` : '';
  },
  infoHtml: (key)=>{
    const mm = loadMastermons()[key];
    if(!mm) return '';
    const eff = mmEffectiveStats(mm), need = mastermonExpToNext(mm), maxed = mm.level >= MASTERMON_LEVEL_CAP;
    const keys = mmKeys(), all = loadMastermons();
    const maxHp = Math.max(...ML_KEYS.map(k=>ELEMENTS[k].hp), ...keys.map(k=>mmEffectiveStats(all[k]).hp));
    const maxSp = Math.max(...ML_KEYS.map(mlSpeedOf), ...keys.map(k=>mmEffectiveStats(all[k]).speed));
    const top = Math.max(100, ...MASTERMON_STATS.map(s=> mm.stats[s.key]||0));
    return `<div class="mp-exp"><div class="mp-exp-t"><div class="mp-exp-f" style="width:${maxed ? 100 : Math.round(mm.exp/need*100)}%"></div></div>`
      + `<span>${maxed ? 'MAX LEVEL' : `EXP ${mm.exp} / ${need}`}</span><span>🎫 ${mm.tickets}</span></div>`
      + rosterBarHtml('HP', eff.hp, maxHp, mmStatValueColorClass(eff.hp)) + rosterBarHtml('速さ', eff.speed, maxSp, mmStatValueColorClass(eff.speed))
      + `<div class="mp-h">育ち具合</div><div class="mp-stats">` + MASTERMON_STATS.map(s=>
          `<div class="mp-stat"><span>${s.label}</span><b>${mm.stats[s.key]||0}</b><i style="width:${Math.round((mm.stats[s.key]||0)/top*100)}%;background:${s.color}"></i></div>`).join('') + `</div>`
      + `<div class="mp-h">技</div>` + rosterMovesHtml(key, { element:key, isPlayer:true });
  },
  onDetail: (key)=> openMastermonDetail(key),
  onUse: (key)=> mmUseMastermon(key),
});
// 旧関数名(削除・改名・トレーニング後などから呼ばれる)。カードの中身を作り直す
function renderMastermonList(){
  const keys = mmKeys();
  // 登録数が変わったときはカード自体を作り直す
  if(!mmCarousel.st.built || mmCarousel.st.keys.length !== keys.length) mmCarousel.build();
  else mmCarousel.refreshCards();
}

// 詳細を開いたまま隣のマスモンへ移動する(送りの音は createRosterSelect 側が鳴らす)
function mmDetailStep(dir){
  const key = mmCarousel.jump(dir);
  if(!key) return;
  mastermonDetailKey = key;
  mastermonSelectedTraining = null;
  mastermonPreviewSkin = null;   // 切替先の装備中スキンをプレビュー初期値にする(開いている章はそのまま)
  renderMastermonCard(key);
  detailStageSlide(document.getElementById('mmDetailCardSlot'), dir);
  renderMastermonDetail(key);
}
function openMastermonDetail(key){
  mastermonDetailKey = key;
  mastermonSelectedTraining = null;
  mastermonPreviewSkin = null;
  mastermonDetailTab = MM_FIRST_TAB;
  document.getElementById('mmCarouselView').classList.add('hidden');
  document.getElementById('mmDetailView').classList.remove('hidden');
  renderMastermonCard(key);
  renderMastermonDetail(key);
  updateMetaBgm();
}
function closeMastermonDetail(){
  mastermonDetailTab = null;
  document.getElementById('mmDetailView').classList.add('hidden');
  document.getElementById('mmCarouselView').classList.remove('hidden');
  mmCarousel.refreshCards();
  mmCarousel.render();
  updateMetaBgm();
}
const MM_FIRST_TAB = 'training';   // 「育てる」で最初に開く章
{
  document.getElementById('mmDetailTabGrid').querySelectorAll('.mm-tab-btn[data-tab]').forEach(btn=>{
    btn.addEventListener('click', ()=>{ mmOpenTab(btn.dataset.tab); });
  });
  document.getElementById('mmBackToListBtn').addEventListener('click', closeMastermonDetail);
  document.querySelector('#mmDetailLeft .mp-prev').addEventListener('click', ()=> mmDetailStep(-1));
  document.querySelector('#mmDetailLeft .mp-next').addEventListener('click', ()=> mmDetailStep(1));
}
function mmOpenTab(tab){
  mastermonDetailTab = tab;
  mastermonSelectedTraining = null;
  mastermonPreviewSkin = null;   // 着せ替えは装備中の姿から始める
  renderMastermonCard(mastermonDetailKey);
  renderMastermonDetail(mastermonDetailKey);
  updateMetaBgm();
}
// 試合外(メタ画面)のBGMを今の画面に合わせる。
// トレーニング画面だけ専用曲にし、それ以外はロビー曲へ戻す。
// ショップは専用の開閉ハンドラが 'shop' を出しているのでここでは触らない。
function updateMetaBgm(){
  if(typeof bgmSetTrack!=='function') return;
  if(game.started) return;
  const shop = document.getElementById('shopOverlay');
  if(shop && !shop.classList.contains('hidden')) return;
  const mmScr = document.getElementById('mastermonScreen');
  const onTraining = !!(mmScr && !mmScr.classList.contains('hidden') && mastermonDetailTab==='training');
  if(onTraining && typeof ensureBgmTrainingBuffer==='function') ensureBgmTrainingBuffer();
  bgmSetTrack(onTraining ? 'training' : 'title');
}
// 左カラムのボタンの選択状態を現在のタブに合わせる
function mmSyncTabButtons(){
  document.querySelectorAll('#mmDetailTabGrid .mm-tab-btn[data-tab]').forEach(b=>{
    b.classList.toggle('active', b.dataset.tab === mastermonDetailTab);
  });
  // いま覚醒・転生できる子は、章の見出しに印を出す(開かないと気づけない状態にしない)
  const mm = loadMastermons()[mastermonDetailKey];
  document.querySelector('#mmDetailTabGrid [data-tab="grow"]').classList.toggle('is-ready', !!mm && (awakenReadyFor(mm) || canRebirthMastermon(mm)));
}
// スクロールできることが分かるように、常に見えるスライドバーを右端に付ける。
// iOSのネイティブスクロールバーはスクロール中しか出ないため、自前で描いて掴んで動かせるようにする。
function attachVisibleScrollbar(el, bar){
  if(!el || !bar) return;
  // 同じ欄・同じバーで呼び直されたときは、リスナーを二重に付けずに描き直すだけ。
  // (バッグのように中身を何度も作り直す欄から毎回呼べるようにするため)
  if(el._scrollbarBar === bar && el._scrollbarUpdate){ el._scrollbarUpdate(); return; }
  const thumb = bar.querySelector('.mm-scrollbar-thumb');
  const MIN_THUMB = 26;
  function update(){
    const h = el.clientHeight, sh = el.scrollHeight;
    if(sh <= h + 1){ bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    const thumbH = Math.max(MIN_THUMB, Math.round(h * (h / sh)));
    const maxTop = h - thumbH;
    const top = maxTop > 0 ? (el.scrollTop / (sh - h)) * maxTop : 0;
    thumb.style.height = thumbH + 'px';
    thumb.style.transform = `translateY(${top}px)`;
  }
  el.addEventListener('scroll', update);
  el._scrollbarBar = bar;
  el._scrollbarUpdate = update;   // 中身を作り直したあとに呼び直す用
  // 画像の読み込みや内容の切り替えで高さが変わるので、変化を監視して追従する
  if(el._scrollbarRO){ el._scrollbarRO.disconnect(); el._scrollbarRO = null; }
  if(typeof ResizeObserver === 'function'){
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if(el.firstElementChild) ro.observe(el.firstElementChild);
    el._scrollbarRO = ro;
  }
  requestAnimationFrame(update);
  update();

  // つまみを掴んでスクロールできるようにする(強制横向きでは移動量を回転補正する)
  let dragId = null, startX = 0, startY = 0, startTop = 0;
  thumb.addEventListener('pointerdown', (e)=>{
    dragId = e.pointerId; startX = e.clientX; startY = e.clientY; startTop = el.scrollTop;
    thumb.classList.add('dragging');
    try{ thumb.setPointerCapture(e.pointerId); }catch(_){}
    e.stopPropagation();
  });
  thumb.addEventListener('pointermove', (e)=>{
    if(dragId !== e.pointerId) return;
    // **両方の軸を渡す。** 強制横向きの回転補正は y に -dx を返すので、
    // dx を 0 で渡すと縦の移動量が必ず 0 になり、つまみを引いても動かない
    const d = (typeof toLogicalDelta==='function')
      ? toLogicalDelta(e.clientX - startX, e.clientY - startY)
      : { x: e.clientX - startX, y: e.clientY - startY };
    const dy = d.y;
    const h = el.clientHeight, sh = el.scrollHeight;
    const thumbH = thumb.offsetHeight, maxTop = h - thumbH;
    if(maxTop > 0) el.scrollTop = startTop + (dy / maxTop) * (sh - h);
    update();
    e.stopPropagation();
  });
  const end = (e)=>{ if(dragId===e.pointerId){ dragId = null; thumb.classList.remove('dragging'); } };
  thumb.addEventListener('pointerup', end);
  thumb.addEventListener('pointercancel', end);
}

/* 「覚醒・転生」の章。条件が足りないうちも、何をすれば届くかを必ず見せる */
function mmGrowLockedHtml(icon, label, desc, pct){
  return `<div class="mm-menu-btn is-locked"><span class="mm-menu-btn-icon">${icon}</span><span class="mm-menu-btn-text">
      <span class="mm-menu-btn-label">${label}</span><span class="mm-menu-btn-desc">${desc}</span>
      ${pct != null ? `<span class="mm-grow-bar"><i style="width:${pct}%"></i></span>` : ''}</span></div>`;
}
function buildMastermonMenuHtml(mm){
  const items = [];
  /* 転生ボタンはレベル100に到達したマスモンにだけ出す。
     上限まで回した個体は**ボタンを消さずに到達を出す**(覚醒ボタンと同じ考え方。
     黙って消えると「押せたはずのものが無くなった」と読めてしまう)。
     いま転生できるときだけ、下の「上へ回す」で先頭へ移す。 */
  let readyRebirthHtml = null;
  if(rebirthMaxedOut(mm)){
    items.push(`
      <button class="mm-menu-btn mm-menu-btn-rebirth mm-menu-btn-rebirth-max" data-action="rebirth-max">
        <span class="mm-menu-btn-icon">👑</span>
        <span class="mm-menu-btn-text">
          <span class="mm-menu-btn-label">転生 ${REBIRTH_MAX}回 達成</span>
          <span class="mm-menu-btn-desc">転生できる回数(${REBIRTH_MAX}回)をすべて使い切った、これ以上ない個体です</span>
        </span>
      </button>`);
  } else if(canRebirthMastermon(mm)){
    /* いま転生できる個体のボタンは**一覧の先頭へ回す**(下に埋もれて見つけられない、
       と指摘があった。覚醒ボタンと同じ扱い)。実際に足すのは下の「上へ回す」ところ。 */
    readyRebirthHtml = `
      <button class="mm-menu-btn mm-menu-btn-rebirth is-ready" data-action="rebirth">
        <span class="mm-menu-btn-icon">✦</span>
        <span class="mm-menu-btn-text">
          <span class="mm-menu-btn-label">転生<span class="mm-menu-ready">できます！</span></span>
          <span class="mm-menu-btn-desc">あと${REBIRTH_MAX-mastermonRebirthCount(mm)}回 ／ レベル1に戻る代わりに上限・基礎値・適正が上がる(取り消せません)</span>
        </span>
      </button>`;
  }
  /* 秘伝の書。**持っているときだけ出す**(交換所で手に入れる前から並べても押せないだけ)。
     すでに付いていれば今の強化をボタンに出して、**書を1冊使って付け替えることになる**と分かるようにする。 */
  const hidenN = (loadBag() || {}).hidenScroll || 0;
  if(hidenN > 0){
    const curSkin = (typeof getEquippedSkin==='function') ? getEquippedSkin(mm.element) : null;
    const curB = (typeof hidenBoostForSkin==='function') ? hidenBoostForSkin(mm, curSkin) : null;
    const cd = curB ? HIDEN_BOOSTS[curB] : null;
    items.push(`
      <button class="mm-menu-btn mm-menu-btn-hiden" data-action="hiden">
        <span class="mm-menu-btn-icon">📖</span>
        <span class="mm-menu-btn-text">
          <span class="mm-menu-btn-label">秘伝の書(${hidenN})</span>
          <span class="mm-menu-btn-desc">${cd
            ? `いま ${cd.icon} ${cd.label} ${moveBoostAmountText(curB,'hiden')}。選び直すと前の強化は消え、書を1冊使います`
            : '今の姿のtier3技に強化を1つ付ける(覚醒と重ねられる)'}</span>
        </span>
      </button>`);
  }
  /* 【いま実行できるものを上へ】転生・覚醒は「条件が整った瞬間」が来ても下に埋もれて
     気づけない。**できるようになった項目だけ**先頭へ回す(条件が足りないうちは
     今までどおりの並びのまま ―― 順番がむやみに動くと迷子になる)。
     判定は既にある canRebirthMastermon() / awakenReadyFor() をそのまま使う。

     【両方できるときは 覚醒 → 転生 の順】転生はステータスを
     REBIRTH_STAT_KEEP_RATIO(1/3)まで落とすので、先に転生すると
     覚醒の条件(6ステータスすべて AWAKEN_STAT_MIN 以上)が崩れて遠のく。
     取り返しがつかない順序なので、覚醒を必ず上に置く。 */
  if(readyRebirthHtml) items.unshift(readyRebirthHtml);
  else if(!rebirthMaxedOut(mm)) items.unshift(mmGrowLockedHtml('✦', `転生（Lv.${REBIRTH_LEVEL_REQ}で解放）`,
    `いま Lv.${mm.level}。レベル1に戻る代わりに、上限・基礎値・適正が上がります`, Math.min(100, Math.round(mm.level/REBIRTH_LEVEL_REQ*100))));
  const aw = awakenMenuBtnHtml(mm);
  if(aw) (awakenReadyFor(mm) ? items.unshift(aw) : items.push(aw));
  else items.push(mmGrowLockedHtml('✵', '覚醒', 'SSRスキンを着せると挑戦できます(覚醒の姿があるスキンのみ)。姿が変わり、tier3の技を強化できます'));
  if(!hidenN) items.push(mmGrowLockedHtml('📖', '秘伝の書', 'いまの姿のtier3技に強化を1つ付ける書。ショップの「モン晶」の棚で手に入ります'));
  return `<div class="mm-menu-list">${items.join('')}</div>`;
}
/* 「あゆみ」画面: この子と歩んだ記録(mmRec)。カードはマイ記録の .mystat-box を流用する。
   シェアボタンはここには入れない ―― スクロールの外の下部固定行(renderMastermonDetailの
   ayumiFootHtml)が持つ(R2: 操作はスクロールの外)。 */
function buildMastermonAyumiHtml(key, mm){
  const rec = mmRec(mm);
  const species = ELEMENTS[key] ? ELEMENTS[key].label : key;
  const fmtD = (ts)=>{ if(!ts) return '—'; const d = new Date(ts); return `${d.getMonth()+1}/${d.getDate()}`; };
  const rb = mastermonRebirthCount(mm);
  const lord = !!((loadTitles().unlocked || {})['lord_'+key]);
  const box = (label, value)=>`<div class="mystat-box"><div class="ml">${label}</div><div class="mv">${value}</div></div>`;
  /* 注記: サーバーの試合ログから引き継げた個体(rec.bf)はそのことを、
     引き継ぐ過去も無い旧個体(since=0)は記録がここから始まることを明示する
     (0が並ぶ・急に数字が入るのを不具合と誤解させない) */
  const oldNote = rec.bf ? `<div class="mm-ayumi-note">これまでの試合の記録を引き継ぎました(トレーニング回数は今日から数えます)</div>`
                : !rec.since ? `<div class="mm-ayumi-note">この子の記録は今日からはじまります</div>`
                : '';
  return `
    ${oldNote}
    <div class="mm-ayumi-grid">
      ${box('出会った日', fmtD(rec.since))}
      ${box('ともに戦った試合', `${rec.m}回`)}
      ${box('チャンピオン', `${rec.w}回`)}
      ${box('初チャンピオン', fmtD(rec.fw))}
      ${box('通算キル', rec.k)}
      ${box('通算ダメージ', Number(rec.dmg||0).toLocaleString())}
      ${box('最高キル', rec.bk)}
      ${box('最高ダメージ', Number(rec.bd||0).toLocaleString())}
      ${box('トレーニング', `${rec.tr}回`)}
      ${box('転生', rb >= REBIRTH_MAX ? `👑 ${rb}回` : `${rb}回`)}
    </div>
    <div class="mm-ayumi-lord${lord ? ' is-earned' : ''}">${
      lord ? `👑 ${species}の覇者` : `👑 ${species}の覇者 ── 累計ミッション達成で獲得`
    }</div>`;
}
/* 覚醒ボタン。**条件を満たしていなくても隠さず、「あと何が要るか」を出す。**
   長期の目標として一番効くのがこの表示なので、押せないときも進捗が見えるようにしている。
   覚醒後の姿が用意されていないスキン(まだ作っていない)のときだけボタンごと出さない。 */
/* 「いま覚醒できる」か。**判定はここ1か所**(ボタンの位置・光り方・カードの印が
   同じ答えを見るようにするため)。 */
function awakenReadyFor(mm){
  if(!mm || typeof getEquippedSkin!=='function') return false;
  const skinId = getEquippedSkin(mm.element) || null;
  const baseId = (skinId && isAwakenedSkinId(skinId)) ? SSR_SKINS[skinId].awakenOf : skinId;
  if(!baseId || !awakenedSkinIdOf(baseId)) return false;
  if(mastermonAwakenBoost(mm, baseId)) return false;      // もう覚醒済み
  return awakenRequirements(mm, baseId).length === 0;
}
function awakenMenuBtnHtml(mm){
  if(!mm) return '';
  const skinId = getEquippedSkin(mm.element) || null;
  // 覚醒スキンを着ているなら、その元スキンの覚醒はもう済んでいる
  const baseId = (skinId && isAwakenedSkinId(skinId)) ? SSR_SKINS[skinId].awakenOf : skinId;
  if(!baseId || !awakenedSkinIdOf(baseId)) return '';   // この素体にはまだ覚醒後の姿が無い
  const done = !!mastermonAwakenBoost(mm, baseId);
  if(done){
    const b = AWAKEN_BOOSTS[mastermonAwakenBoost(mm, baseId)];
    return `
      <button class="mm-menu-btn mm-menu-btn-awaken is-done" data-action="awaken" disabled>
        <span class="mm-menu-btn-icon">✵</span>
        <span class="mm-menu-btn-text">
          <span class="mm-menu-btn-label">覚醒済み</span>
          <span class="mm-menu-btn-desc">強化: ${b?b.label:'—'}／着せ替えで元の姿にも戻せます</span>
        </span>
      </button>`;
  }
  const missing = awakenRequirements(mm, baseId);
  const canDo = missing.length === 0;
  const rest = missing.map(m=> m.kind==='rebirth' ? `転生あと${m.need-m.now}回`
                            : m.kind==='stat'    ? `${m.label} あと${m.need-m.now}`
                            : m.label).join('・');
  return `
    <button class="mm-menu-btn mm-menu-btn-awaken${canDo?' is-ready':''}" data-action="awaken"${canDo?'':' disabled'}>
      <span class="mm-menu-btn-icon">✵</span>
      <span class="mm-menu-btn-text">
        <span class="mm-menu-btn-label">覚醒${canDo?'<span class="mm-menu-ready">できます！</span>':'（条件未達）'}</span>
        <span class="mm-menu-btn-desc">${canDo
          ? '姿が変わり、tier3の技を1つ強化できます(取り消せません)'
          : `あと ${rest}`}</span>
      </span>
    </button>`;
}

/* =====================================================================
   転生(Lv100のマスモンを1から鍛え直して強化する不可逆システム)

   ・確認画面で「転生前」と「転生後」を並べて見比べ、適正を3つ選んでから実行する
   ・実行前のマスモンは REBIRTH_BACKUP_KEY に丸ごと保存し、管理者画面から
     元に戻せるようにしてある(動作確認用。プレイヤーからは触れない)
   ===================================================================== */
const REBIRTH_BACKUP_KEY = 'aramon_rebirth_backup_v1';
// 転生後に「各ステータス最大時」を見せるときの表示用ラベル
const REBIRTH_MULT_ROWS = [
  { key:'lifeMult',      label:'HP倍率',    hint:'高いほど良い' },
  { key:'dmgDealtMult',  label:'与ダメージ', hint:'高いほど良い' },
  { key:'dmgTakenMult',  label:'被ダメージ', hint:'低いほど良い' },
  { key:'gutsRegenMult', label:'ガッツ回復', hint:'高いほど良い' },
  { key:'cooldownMult',  label:'技の間隔',  hint:'低いほど良い' },
  { key:'speedMult',     label:'移動速度',  hint:'高いほど良い' },
];
let rebirthKey = null;          // 確認画面で対象にしているマスモンのキー
let rebirthPicks = [];          // 1段階上げる適正(ステータスキー)を最大3つ

// カードに出す転生回数の虹色★
function mmRebirthStarsHtml(mm){
  const n = mastermonRebirthCount(mm);
  if(n<=0) return '';
  return `<div class="ml-card-rebirth${rebirthMaxedOut(mm)?' rb-mark-crown':''}" title="転生${n}回${rebirthMaxedOut(mm)?'(上限)':''}">${rebirthMarkText(mm)}</div>`;
}
// マスモンの名前はプレイヤーが自由に付けられるので、HTMLへ差し込む前に無害化する
function rebirthEscape(t){
  return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function rebirthMultValue(mults, key){ return mults[key].toFixed(2); }
// 選ぶ適正の数。何度も転生して上げきると残りがSばかりになるので、
// 上げられる適正が3つ未満のときはその数に合わせる(選べなくて転生できない状態を作らない)
function rebirthPickTarget(mm){
  const apt = mastermonApt(mm);
  const upgradable = MASTERMON_STATS.filter(s=>!aptitudeIsMax(apt[s.key])).length;
  return Math.min(REBIRTH_APT_PICKS, upgradable);
}
// 「全ステータスが上限のとき」の姿。転生後の伸びしろを見せるために使う
function rebirthMaxedClone(mm){
  const cap = mastermonStatCap(mm);
  const stats = {};
  MASTERMON_STATS.forEach(s=>{ stats[s.key] = cap; });
  return Object.assign({}, mm, { stats });
}

// 比較画面の片側(カード + ステータス/適正の列)を組み立てる
function rebirthSideHtml(mm, opts){
  const el = ELEMENTS[mm.element];
  const eff = mmEffectiveStats(mm);
  const mults = mastermonEffectMults(mm);
  const apt = mastermonApt(mm);
  const cap = mastermonStatCap(mm);
  const beforeApt = opts.compareApt || null;   // 適正が変わった行を光らせるための比較元
  const multRows = REBIRTH_MULT_ROWS.map(r=>{
    const before = opts.compareMults ? opts.compareMults[r.key] : null;
    const up = before!=null && Math.abs(mults[r.key]-before) > 0.0005;
    return `<div class="rb-mult-row${up?' is-changed':''}">
      <span class="rb-mult-k">${r.label}</span>
      <span class="rb-mult-v">×${rebirthMultValue(mults, r.key)}</span>
    </div>`;
  }).join('');
  const statRows = MASTERMON_STATS.map(s=>{
    const v = mm.stats[s.key];
    const g = apt[s.key];
    const gChanged = beforeApt && beforeApt[s.key] !== g;
    return `<div class="rb-stat-row">
      <span class="rb-stat-k">${s.label}</span>
      <span class="rb-stat-apt mm-stat-apt-badge apt-${aptitudeCssKey(g)}${gChanged?' is-upgraded':''}">${g}</span>
      <span class="rb-stat-v">${v}<span class="rb-stat-cap">/${cap}</span></span>
      <span class="rb-stat-track"><span class="rb-stat-fill" style="width:${Math.round(v/cap*100)}%; background:${s.color};"></span></span>
    </div>`;
  }).join('');
  const stars = mastermonRebirthCount(mm)>0
    ? `<div class="rb-card-stars${rebirthMaxedOut(mm)?' rb-mark-crown':''}">${rebirthMarkText(mm)}</div>` : '';
  return `
    <div class="rb-side ${opts.sideClass}">
      <div class="rb-side-title">${opts.title}</div>
      <div class="rb-side-body">
        <div class="rb-card">
          ${stars}
          <div class="rb-card-art">${equippedIconImgTag(mm.element, el.label)}</div>
          <div class="rb-card-name"><span class="rb-card-nm">${rebirthEscape(mm.name)}</span><span class="rb-card-lv">Lv.${mm.level}</span></div>
          <div class="rb-card-figs">
            <div class="rb-card-fig"><span class="rb-card-fig-k">HP</span><span class="rb-card-fig-v">${eff.hp}</span></div>
            <div class="rb-card-fig"><span class="rb-card-fig-k">速さ</span><span class="rb-card-fig-v">${eff.speed}</span></div>
          </div>
          <div class="rb-mult-list">${multRows}</div>
        </div>
        <div class="rb-stats">
          <div class="rb-stats-title">ステータス / 適正</div>
          ${statRows}
          <div class="rb-tickets">🎫 トレーニングチケット ${mm.tickets||0}枚</div>
        </div>
      </div>
      ${opts.extraHtml||''}
    </div>`;
}

// 「全ステータス最大時」のまとめ(転生後の側にだけ出す)
function rebirthMaxedHtml(afterMm){
  const maxed = rebirthMaxedClone(afterMm);
  const eff = mmEffectiveStats(maxed);
  const mults = mastermonEffectMults(maxed);
  const rows = REBIRTH_MULT_ROWS.map(r=>`
    <div class="rb-mult-row"><span class="rb-mult-k">${r.label}</span><span class="rb-mult-v">×${rebirthMultValue(mults, r.key)}</span></div>`).join('');
  return `
    <div class="rb-maxed">
      <div class="rb-maxed-title">全ステータス最大(${mastermonStatCap(afterMm)})まで育てたとき</div>
      <div class="rb-maxed-figs">
        <div class="rb-card-fig"><span class="rb-card-fig-k">HP</span><span class="rb-card-fig-v">${eff.hp}</span></div>
        <div class="rb-card-fig"><span class="rb-card-fig-k">速さ</span><span class="rb-card-fig-v">${eff.speed}</span></div>
      </div>
      <div class="rb-mult-list">${rows}</div>
    </div>`;
}

// 適正を3つ選ぶピッカー(選んだぶんだけ1段階上がる)
function rebirthPickerHtml(mm){
  const apt = mastermonApt(mm);
  const btns = MASTERMON_STATS.map(s=>{
    const g = apt[s.key];
    const next = aptitudeUpgrade(g);
    const on = rebirthPicks.indexOf(s.key)>=0;
    const maxed = aptitudeIsMax(g);   // 最上位(M)まで行ったらもう上げられない
    return `<button class="rb-pick-btn${on?' is-on':''}${maxed?' is-max':''}" data-stat="${s.key}"${maxed?' disabled':''}>
      <span class="rb-pick-label">${s.label}</span>
      <span class="rb-pick-grade"><span class="mm-stat-apt-badge apt-${aptitudeCssKey(g)}">${g}</span>${maxed?'':`<span class="rb-pick-arrow">▶</span><span class="mm-stat-apt-badge apt-${aptitudeCssKey(next)}">${next}</span>`}</span>
    </button>`;
  }).join('');
  const need = rebirthPickTarget(mm);
  return `
    <div class="rb-picker">
      <div class="rb-picker-title">上げる適正を${need}つ選ぶ<span class="rb-picker-count">${rebirthPicks.length}/${need}</span></div>
      <div class="rb-picker-grid">${btns}</div>
      <div class="rb-sbonus">
        <div class="rb-sbonus-title">✦ S以上の適正ボーナス</div>
        <div class="rb-sbonus-text">適正Aの上は<b>${APTITUDE_ORDER.slice(5).join(' → ')}</b>と伸び、
        <b>${APTITUDE_ORDER[APTITUDE_ORDER.length-1]}</b>が最上位です。上の段階ほどトレーニングの上がり幅が大きく
        (S ×${APTITUDE_TRAIN_MULT.S} → M ×${APTITUDE_TRAIN_MULT.M})、同じ値でも<b>倍率の伸びが良くなります</b>
        (S 約${Math.round((1/APTITUDE_FACTOR_DIVISOR_MULT.S-1)*100)}% → M 約${Math.round((1/APTITUDE_FACTOR_DIVISOR_MULT.M-1)*100)}%)。
        上がりやすく、上がったぶんもよく効く二重の得です。</div>
      </div>
    </div>`;
}

function rebirthBenefitLines(beforeMm, afterMm){
  const apt0 = mastermonApt(beforeMm), apt1 = mastermonApt(afterMm);
  const aptLines = MASTERMON_STATS.filter(s=>apt0[s.key]!==apt1[s.key])
    .map(s=>`適正 ${s.label} ${apt0[s.key]} → <b>${apt1[s.key]}</b>`);
  return [
    `ステータス上限 ${mastermonStatCap(beforeMm)} → <b>${mastermonStatCap(afterMm)}</b>`,
    `基礎HP <b>+${rebirthBaseBonusStep(mastermonRebirthCount(afterMm))}</b> ／ 基礎移動速度 <b>+${rebirthBaseBonusStep(mastermonRebirthCount(afterMm))}</b>`,
    `トレーニングチケット <b>+${REBIRTH_TICKETS}枚</b>(${beforeMm.tickets||0} → ${afterMm.tickets||0}枚)`,
  ].concat(aptLines).concat([
    `レベル ${beforeMm.level} → <b>1</b>(ステータスは転生前の1/3から再スタート)`,
    `転生回数 <b>${rebirthMarkText(afterMm)}</b>${rebirthMaxedOut(afterMm) ? '(これが最後の転生です)' : ` ／ 残り<b>${REBIRTH_MAX-mastermonRebirthCount(afterMm)}回</b>`}`,
    // 損になる変化も隠さず出す(押す前に分かるように)
    `レベルアップに必要なEXP ×${mastermonExpMult(beforeMm).toFixed(1)} → <b>×${mastermonExpMult(afterMm).toFixed(1)}</b>`,
  ]);
}

function renderRebirthOverlay(){
  const data = loadMastermons();
  const mm = data[rebirthKey];
  const box = document.getElementById('rebirthScroll');
  if(!mm || !box) return;
  const after = rebirthMastermonResult(mm, rebirthPicks);
  const beforeMults = mastermonEffectMults(mm);
  box.innerHTML = `
    ${rebirthPickerHtml(mm)}
    <div class="rb-compare">
      ${rebirthSideHtml(mm, { title:'転生前', sideClass:'rb-side-before' })}
      <div class="rb-arrow">➡</div>
      ${rebirthSideHtml(after, { title:'転生後', sideClass:'rb-side-after',
        compareMults: beforeMults, compareApt: mastermonApt(mm), extraHtml: rebirthMaxedHtml(after) })}
    </div>
    <div class="rb-warn">⚠ 転生は取り消せません。レベルとステータスは戻りません。
      転生するほどレベルアップに必要なEXPが増え(次は×${mastermonExpMult(after).toFixed(1)})、
      基礎値の上がり幅は小さくなります(次は+${rebirthBaseBonusStep(mastermonRebirthCount(after))})。
      転生できるのは<b>${REBIRTH_MAX}回まで</b>です。</div>`;
  box.querySelectorAll('.rb-pick-btn').forEach(b=>{
    b.addEventListener('click', ()=>{
      const k = b.dataset.stat;
      const need = rebirthPickTarget(mm);
      const i = rebirthPicks.indexOf(k);
      if(i>=0) rebirthPicks.splice(i,1);
      else if(rebirthPicks.length < need) rebirthPicks.push(k);
      else { pushToast(`適正は${need}つまでです`); return; }
      renderRebirthOverlay();
    });
  });
  const ok = document.getElementById('rebirthConfirmBtn');
  const need = rebirthPickTarget(mm);
  const ready = rebirthPicks.length === need;
  ok.disabled = !ready;
  ok.textContent = ready ? '✦ 転生する' : `適正を${need}つ選んでください`;
  attachVisibleScrollbar(box, document.getElementById('rebirthScrollbar'));
}

/* =====================================================================
   スキン覚醒の確認画面

   ・元の姿と覚醒後の姿を並べ、tier3の技を強化する項目を1つ選んでから実行する
   ・**選べる項目はその技に効くものだけ**(awakenBoostKeysFor)。弾を撃つ技に
     「範囲拡大速度」は出ないなど、押しても何も変わらない選択肢を見せない
   ・実行すると mm.awaken に「元スキンID → 選んだ強化」を1つ記録するだけ。
     覚醒スキンは ownedSkinsForElement が自動で着せ替え一覧へ足す
   ===================================================================== */
let awakenKey = null;    // 確認画面で対象にしているマスモンのキー
let awakenPick = null;   // 選んだ強化の種類
// この画面が対象にしている「元のスキン」。覚醒スキンを着ていてもその元をたどる
function awakenBaseSkinOf(mm){
  const skinId = mm ? (getEquippedSkin(mm.element) || null) : null;
  if(!skinId) return null;
  return isAwakenedSkinId(skinId) ? SSR_SKINS[skinId].awakenOf : skinId;
}
function awakenTier3MoveOf(mm){
  const list = SIGNATURE_MOVES[mm.element] || [];
  const base = list.find(m=>m.tier===3);
  if(!base) return null;
  // スキンで技を差し替えている場合は差し替え後を見る(効く強化の判定を実物に合わせる)
  return skinTier3Move(base, { isPlayer:false, element:mm.element, skinId: awakenBaseSkinOf(mm) });
}
function renderAwakenOverlay(){
  const mm = loadMastermons()[awakenKey];
  const box = document.getElementById('awakenScroll');
  if(!mm || !box) return;
  const baseId = awakenBaseSkinOf(mm);
  const awId = awakenedSkinIdOf(baseId);
  const move = awakenTier3MoveOf(mm);
  const keys = move ? awakenBoostKeysFor(move) : [];
  // 絵は .rb-card-art で高さを抑える(転生画面と同じ制約に乗せる)
  const side = (id, title, cls)=>`
    <div class="rb-side ${cls}">
      <div class="rb-side-title">${title}</div>
      <div class="rb-card">
        <div class="rb-card-art">${skinPreviewImgTag(mm.element, id)}</div>
        <div class="rb-card-name"><span class="rb-card-nm">${rebirthEscape(skinMeta(id).name)}</span></div>
      </div>
    </div>`;
  const picker = keys.map(k=>{
    const b = AWAKEN_BOOSTS[k];
    const on = awakenPick === k;
    return `<button class="rb-picker-btn awaken-pick${on?' on':''}" data-boost="${k}">
      <span class="awaken-pick-icon">${b.icon}</span>
      <span class="awaken-pick-label">${b.label}</span>
      <span class="awaken-pick-desc">${b.desc}</span>
    </button>`;
  }).join('');
  box.innerHTML = `
    <div class="rb-sides">
      ${side(baseId, '今の姿', 'rb-side-before')}
      ${side(awId, '覚醒後', 'rb-side-after')}
    </div>
    <div class="rb-picker">
      <div class="rb-picker-title">強化する項目を1つ選ぶ
        <span class="rb-picker-count">${awakenPick?1:0}/1</span></div>
      <div class="awaken-pick-list">${picker}</div>
      <div class="rb-picker-note">技「${rebirthEscape(move ? getMoveName(move, { isPlayer:false, element:mm.element, skinId:baseId }) : '—')}」に効くものだけを出しています。
        <b>あとから選び直せません。</b></div>
    </div>`;
  box.querySelectorAll('.awaken-pick').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      awakenPick = (awakenPick === btn.dataset.boost) ? null : btn.dataset.boost;
      renderAwakenOverlay();
    });
  });
  const ok = document.getElementById('awakenConfirmBtn');
  ok.disabled = !awakenPick;
  ok.textContent = awakenPick ? '✵ 覚醒する' : '強化する項目を選んでください';
  attachVisibleScrollbar(box, document.getElementById('awakenScrollbar'));
}
function openAwakenOverlay(key){
  const mm = loadMastermons()[key];
  if(!mm) return;
  const baseId = awakenBaseSkinOf(mm);
  if(!canAwakenMastermon(mm, baseId)){ pushToast('覚醒の条件を満たしていません'); return; }
  awakenKey = key;
  awakenPick = null;
  document.getElementById('awakenOverlay').classList.remove('hidden');
  renderAwakenOverlay();
}
function closeAwakenOverlay(){
  document.getElementById('awakenOverlay').classList.add('hidden');
  awakenKey = null;
  awakenPick = null;
}
function doAwaken(){
  const data = loadMastermons();
  const mm = data[awakenKey];
  if(!mm || !awakenPick) return;
  const baseId = awakenBaseSkinOf(mm);
  // 押している間に条件が変わっていないかを最後にもう一度見る(判定はcanAwakenMastermon1か所)
  if(!canAwakenMastermon(mm, baseId)){ pushToast('覚醒の条件を満たしていません'); closeAwakenOverlay(); return; }
  const awId = awakenedSkinIdOf(baseId);
  mm.awaken = Object.assign({}, mm.awaken, { [baseId]: awakenPick });
  saveMastermons(data);
  // 覚醒後の姿をそのまま着せる(着せ替えで元へ戻せる)
  setEquippedSkin(mm.element, awId);
  // **控えてから閉じる。** closeAwakenOverlay が awakenKey/awakenPick を null に戻すので、
  // 先に閉じると演出に「何を強化したか」が渡らず、空の帯が出る
  const key = awakenKey, pick = awakenPick;
  closeAwakenOverlay();
  playAwakenAnim(key, baseId, awId, pick);
}
/* =====================================================================
   秘伝の書(モン晶の交換所で手に入る技強化アイテム)

   ・対象は**今着ているスキンのtier3技**。覚醒と重ねられるが、効き目は覚醒より控えめ。
   ・**選べる項目はその技に効くものだけ**(moveBoostKeysFor)。覚醒の選択と同じ絞り込み。
   ・覚醒と違って**あとから付け替えられる。ただし付け替えるたびに書を1冊使う**
     (ただで選び直せるわけではない)。選び間違いが行き止まりにならないので
     救済にはなるが、無料ではないことを画面の文言でも必ず伝える。
   ・記録は mm.moveBoost に「スキンID → 選んだ強化」を1つ。mm.awaken とは別に持つ
     (混ぜると覚醒扱いになって姿・オーラ・専用BGMまで変わってしまう)。
   ===================================================================== */
let hidenKey = null;    // 確認画面で対象にしているマスモンのキー
let hidenPick = null;   // 選んだ強化の種類
// 書を付ける相手のスキン。**覚醒スキンを着ていてもその姿のIDで持つ**
// (読むときは hidenBoostForSkin が元IDもたどるので、あとから覚醒しても消えない)
function hidenTargetSkinOf(mm){
  return mm ? (getEquippedSkin(mm.element) || null) : null;
}
function hidenTier3MoveOf(mm){
  const list = SIGNATURE_MOVES[mm.element] || [];
  const base = list.find(m=>m.tier===3);
  if(!base) return null;
  // スキンで技を差し替えている場合は差し替え後を見る(効く強化の判定を実物に合わせる)
  return skinTier3Move(base, { isPlayer:false, element:mm.element, skinId: hidenTargetSkinOf(mm) });
}
function hidenScrollCount(){ return (loadBag() || {}).hidenScroll || 0; }
function renderHidenOverlay(){
  const mm = loadMastermons()[hidenKey];
  const box = document.getElementById('hidenScroll');
  if(!mm || !box) return;
  const skinId = hidenTargetSkinOf(mm);
  const move = hidenTier3MoveOf(mm);
  const keys = move ? moveBoostKeysFor(move) : [];
  const cur = hidenBoostForSkin(mm, skinId);
  const aw  = awakenBoostForSkin(mm, skinId);
  const picker = keys.map(k=>{
    const b = HIDEN_BOOSTS[k];
    const on = hidenPick === k;
    const isCur = cur === k;
    return `<button class="rb-picker-btn awaken-pick${on?' on':''}" data-boost="${k}">
      <span class="awaken-pick-icon">${b.icon}</span>
      <span class="awaken-pick-label">${b.label} <b>${moveBoostAmountText(k,'hiden')}</b>${isCur?'(今これ)':''}</span>
      <span class="awaken-pick-desc">${b.desc}</span>
    </button>`;
  }).join('');
  // 覚醒と重なっているときは合計も見せる(何倍になるのかを押す前に出す)
  const stackNote = (aw && hidenPick && aw === hidenPick)
    ? `<div class="rb-picker-note">覚醒の <b>${AWAKEN_BOOSTS[aw].label} ${awakenBoostAmountText(aw)}</b> と重なります。</div>` : '';
  const curNote = cur
    ? `<div class="rb-warn">⚠ いまは <b>${HIDEN_BOOSTS[cur].icon} ${HIDEN_BOOSTS[cur].label}</b> が付いています。
        新しく選ぶと<b>前の強化は消え、秘伝の書を1冊使います</b>。</div>` : '';
  box.innerHTML = `
    <div class="rb-picker">
      <div class="rb-picker-title">強化する項目を1つ選ぶ
        <span class="rb-picker-count">${hidenPick?1:0}/1</span></div>
      <div class="awaken-pick-list">${picker}</div>
      <div class="rb-picker-note">技「${rebirthEscape(move ? getMoveName(move, { isPlayer:false, element:mm.element, skinId }) : '—')}」に効くものだけを出しています。
        スキン「${rebirthEscape(skinId ? skinMeta(skinId).name : '—')}」に付きます。</div>
      ${stackNote}
      ${curNote}
      <div class="rb-picker-note">手持ちの秘伝の書: <b>📖 ${hidenScrollCount()}</b></div>
    </div>`;
  box.querySelectorAll('.awaken-pick').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      hidenPick = (hidenPick === btn.dataset.boost) ? null : btn.dataset.boost;
      renderHidenOverlay();
    });
  });
  const ok = document.getElementById('hidenConfirmBtn');
  ok.disabled = !hidenPick;
  ok.textContent = hidenPick ? '📖 秘伝の書を使う' : '強化する項目を選んでください';
  attachVisibleScrollbar(box, document.getElementById('hidenScrollbar'));
}
function openHidenOverlay(key){
  const mm = loadMastermons()[key];
  if(!mm) return;
  if(hidenScrollCount() <= 0){ pushToast(`秘伝の書がありません(ショップの${SHARD_ICON}交換で手に入ります)`); return; }
  const skinId = hidenTargetSkinOf(mm);
  if(!skinId){ pushToast('スキンを着せてから使ってください'); return; }
  if(!hidenTier3MoveOf(mm)){ pushToast('このモンスターにはtier3の技がありません'); return; }
  hidenKey = key;
  hidenPick = null;
  document.getElementById('hidenOverlay').classList.remove('hidden');
  renderHidenOverlay();
}
function closeHidenOverlay(){
  document.getElementById('hidenOverlay').classList.add('hidden');
  hidenKey = null;
  hidenPick = null;
}
function doHiden(){
  const data = loadMastermons();
  const mm = data[hidenKey];
  if(!mm || !hidenPick) return;
  const skinId = hidenTargetSkinOf(mm);
  if(!skinId){ closeHidenOverlay(); return; }
  // 押している間に在庫が変わっていないかを最後にもう一度見る(二重消費を防ぐ)
  if(hidenScrollCount() <= 0){ pushToast('秘伝の書がありません'); closeHidenOverlay(); return; }
  if(!consumeBagItem('hidenScroll', 1)){ pushToast('秘伝の書がありません'); closeHidenOverlay(); return; }
  mm.moveBoost = Object.assign({}, mm.moveBoost, { [skinId]: hidenPick });
  saveMastermons(data);
  const b = HIDEN_BOOSTS[hidenPick];
  const key = hidenKey, text = `${b.icon} ${b.label} <b>${moveBoostAmountText(hidenPick,'hiden')}</b>`, move = hidenTier3MoveOf(mm);
  const moveName = move ? getMoveName(move, { isPlayer:false, element:mm.element, skinId }) : '';
  closeHidenOverlay();
  playHidenAnim(mm.element, skinId, moveName, text);
  // 技一覧・カードの数字を新しい状態にする
  if(typeof openMastermonDetail==='function') openMastermonDetail(key);
  if(typeof updateAccountBar==='function') updateAccountBar();
}

/* 秘伝の習得。巻物が体のまわりを巡り、文字が体へ入る(cine.js の evoStart)。立体を使えない端末では、絵の下に結果だけを出す */
function playHidenAnim(element, skinId, moveName, boostHtml){
  const ov = document.getElementById('hidenAnimOverlay');
  document.getElementById('hidenAnimMove').textContent = moveName;
  document.getElementById('hidenAnimBoost').innerHTML = boostHtml;
  ov.className = 'hd-anim-run'; void ov.offsetWidth;
  if(!evoStart(ov, document.getElementById('hidenAnimStage'), { kind:'hiden', element, before:skinId, after:skinId }))
    document.getElementById('hidenAnimStage').innerHTML = `<div class="evo-host">${equippedIconImgTag(element, ELEMENTS[element].label)}</div>`;
  if(typeof playSe==='function') playSe('shuwaa');
  setTimeout(()=>{ if(!ov.classList.contains('hidden') && typeof playSe==='function') playSe('pickup'); }, EVO_AT.hiden*1000);
}
function closeHidenAnim(){
  evoStop();
  document.getElementById('hidenAnimStage').innerHTML = '';
  document.getElementById('hidenAnimOverlay').className = 'hidden';
}
/* 覚醒アニメーション。**素材を1つも足さずに作る**(専用動画が無いと音だけになり、
   「豪華さがない」と指摘された。転生の演出と同じ作りで、色だけ紫〜水色にして見分ける)。
   合計 AWAKEN_ANIM_MS。CSSのキーフレームも同じ尺。 */
const AWAKEN_ANIM_MS = 5200;
function playAwakenAnim(key, baseId, awId, boostKey){
  const ov = document.getElementById('awakenAnimOverlay');
  const mm = loadMastermons()[key];
  const el = mm ? mm.element : null;
  if(!ov || !el){ afterAwakenRefresh(key, awId); return; }
  const imgTag = (sid)=>{
    const url = (typeof skinnedIconDataUrl==='function') ? skinnedIconDataUrl(sid) : null;
    return url ? `<img src="${url}" alt="">`
               : `<img src="${imgSrcFor(`monsters/${el}`)}" onerror="handleMonsterImgError(this,'monsters/${el}')" alt="">`;
  };
  document.getElementById('awakenAnimBefore').innerHTML = imgTag(baseId);
  document.getElementById('awakenAnimAfter').innerHTML  = imgTag(awId);
  document.getElementById('awakenAnimName').textContent = skinMeta(awId).name;
  const b = AWAKEN_BOOSTS[boostKey];
  document.getElementById('awakenAnimBoost').innerHTML = b
    ? `${b.icon} ${b.label} <b>${awakenBoostAmountText(boostKey)}</b>` : '';
  ov.className = 'aw-anim-run';   // hiddenを外す。display切替でCSSアニメーションが頭から再生される
  void ov.offsetWidth;
  evoStart(ov, document.getElementById('awakenAnimStage'), { kind:'awaken', element:el, before:baseId, after:awId });   // 立体の演出(cine.js)。使えない端末では下の絵の演出のまま
  // 音。専用の大当たり音声があれば使い、無ければ合成SEで代用する(無音にはしない)
  if(typeof playSe==='function') playSe('godRising');
  setTimeout(()=>{ if(typeof playSe==='function') playSe('pickup'); }, Math.round(AWAKEN_ANIM_MS*0.46));
  afterAwakenRefresh(key, awId);  // 裏で画面の中身を新しい状態にしておく
}
function closeAwakenAnim(){
  const ov = document.getElementById('awakenAnimOverlay');
  if(!ov) return;
  evoStop();
  ov.className = 'hidden';
  document.getElementById('awakenAnimBefore').innerHTML = '';
  document.getElementById('awakenAnimAfter').innerHTML = '';
}
/* 覚醒したあとに画面を作り直す。**着せ替えと同じ4か所を全部やる。**
   ここが2か所だけだったため、詳細の大きいカードとロビーのカードに新しい姿が
   すぐ出てこなかった(実機で報告・2026-08-11)。 */
function afterAwakenRefresh(key, awId){
  mastermonPreviewSkin = null;
  renderMastermonList();       // 一覧のカード
  renderMastermonCard(key);    // 詳細の大きいカード ←これが抜けていた
  renderSelectorCards();       // ロビーのカード    ←これも抜けていた
  renderMastermonDetail(key);
}
document.getElementById('awakenAnimCloseBtn').addEventListener('click', closeAwakenAnim);
document.getElementById('awakenCloseBtn').addEventListener('click', closeAwakenOverlay);
document.getElementById('awakenCancelBtn').addEventListener('click', closeAwakenOverlay);
document.getElementById('awakenConfirmBtn').addEventListener('click', doAwaken);
document.getElementById('hidenAnimCloseBtn').addEventListener('click', closeHidenAnim);
document.getElementById('hidenCloseBtn').addEventListener('click', closeHidenOverlay);
document.getElementById('hidenCancelBtn').addEventListener('click', closeHidenOverlay);
document.getElementById('hidenConfirmBtn').addEventListener('click', doHiden);

function openRebirthOverlay(key){
  const mm = loadMastermons()[key];
  if(!mm) return;
  if(rebirthMaxedOut(mm)){ pushToast(`転生は${REBIRTH_MAX}回までです。これ以上は転生できません`); return; }
  if(!canRebirthMastermon(mm)){ pushToast(`レベル${REBIRTH_LEVEL_REQ}になると転生できます`); return; }
  rebirthKey = key;
  rebirthPicks = [];
  // 転生を実行するころには読み終わっているよう、確認画面を開いた時点で音声を取りに行く
  document.getElementById('rebirthOverlay').classList.remove('hidden');
  renderRebirthOverlay();
}
function closeRebirthOverlay(){
  document.getElementById('rebirthOverlay').classList.add('hidden');
  rebirthKey = null;
  rebirthPicks = [];
}

// 転生前の状態を丸ごと保存する(管理者画面から戻せるように)
function saveRebirthBackup(key, mm){
  try{
    const all = JSON.parse(localStorage.getItem(REBIRTH_BACKUP_KEY)) || {};
    all[key] = { savedAt: Date.now(), mm: JSON.parse(JSON.stringify(mm)) };
    localStorage.setItem(REBIRTH_BACKUP_KEY, JSON.stringify(all));
  }catch(err){}
}
function loadRebirthBackups(){
  try{ return JSON.parse(localStorage.getItem(REBIRTH_BACKUP_KEY)) || {}; }catch(err){ return {}; }
}

function doRebirth(){
  const key = rebirthKey;
  const data = loadMastermons();
  const mm = data[key];
  if(!mm || !canRebirthMastermon(mm)) return;
  if(rebirthPicks.length !== rebirthPickTarget(mm)) return;
  const before = JSON.parse(JSON.stringify(mm));
  const after = rebirthMastermonResult(mm, rebirthPicks);
  saveRebirthBackup(key, before);          // 動作確認用に転生前を保存(ロールバック用)
  data[key] = after;
  saveMastermons(data);
  closeRebirthOverlay();
  playRebirthAnim(key, before, after);
}

/* 転生アニメーション。おおまかな流れ(合計 REBIRTH_ANIM_MS):
   ①暗転して魔法陣が広がる ②光の粒が立ち上る ③閃光 ④生まれ変わった姿が現れる
   ⑤恩恵の一覧が1行ずつ出る。閉じるとマスモン画面へ戻る                            */
const REBIRTH_ANIM_MS = 8500;   // audio.js の SE_DEFS.rebirth と同じ尺。CSSのキーフレームも同じ
const REBIRTH_POP_START_MS = 3400;  // 恩恵が飛び出し始める時刻(閃光と判子のあと)
const REBIRTH_POP_STEP_MS  = 380;   // 次の恩恵が飛び出すまでの間隔
// 恩恵が飛び出す向き(モンスターの中心から見た角度と距離)。画面下はダイアログが
// あるので使わず、左右へ大きく振って横幅いっぱいに散らす。左右を交互に出すと
// 続けて出たときに重なりにくく、画面全体が使われて見える。
const REBIRTH_POP_SLOTS = [
  { a:-160, d:1.00 }, { a: -20, d:1.00 },
  { a:-136, d:0.86 }, { a: -44, d:0.86 },
  { a:-175, d:0.92 }, { a:  -5, d:0.92 },
  { a:-112, d:0.70 }, { a: -68, d:0.70 },
  { a:-148, d:1.05 }, { a: -32, d:1.05 },
  { a:-168, d:0.62 }, { a: -12, d:0.62 },
];
// 飛び出す金文字の中身(値+ラベル)。ダイアログの明細より短く、ひと目で分かるものだけ
function rebirthPopItems(beforeMm, afterMm){
  const apt0 = mastermonApt(beforeMm), apt1 = mastermonApt(afterMm);
  const items = [
    { v:'+'+(mastermonStatCap(afterMm)-mastermonStatCap(beforeMm)), k:'ステ上限' },
    { v:'+'+rebirthBaseBonusStep(mastermonRebirthCount(afterMm)), k:'基礎HP' },
    { v:'+'+rebirthBaseBonusStep(mastermonRebirthCount(afterMm)), k:'基礎速さ' },
    { v:'+'+REBIRTH_TICKETS,          k:'🎫チケット' },
  ];
  MASTERMON_STATS.forEach(st=>{
    if(apt0[st.key]!==apt1[st.key]) items.push({ v:apt1[st.key], k:st.label+'適正' });
  });
  items.push({ v:rebirthMarkText(afterMm), k:'転生', crown:rebirthMaxedOut(afterMm) });
  return items;
}
function playRebirthAnim(key, before, after){
  const ov = document.getElementById('rebirthAnimOverlay');
  if(!ov){ afterRebirthRefresh(key); return; }
  document.getElementById('rebirthAnimMonster').innerHTML = equippedIconImgTag(after.element, ELEMENTS[after.element].label);
  document.getElementById('rebirthAnimName').innerHTML = `${rebirthEscape(after.name)}<span class="rb-res-stars${rebirthMaxedOut(after)?' rb-mark-crown':''}">${rebirthMarkText(after)}</span>`;

  // モンスターから飛び出す金文字の中身を先に作っておく(位置はこのあと実寸から決める)
  const popHost = document.getElementById('rebirthAnimPops');
  popHost.innerHTML = rebirthPopItems(before, after).map(it=>
    `<div class="rb-pop"><span class="rb-pop-v${it.crown?' rb-mark-crown':''}">${it.v}</span><span class="rb-pop-k">${it.k}↑</span></div>`).join('');

  // 明細はダイアログがせり上がったあと(CSSのrbResultが46%地点)から1行ずつ出す
  const list = document.getElementById('rebirthAnimBenefits');
  const lines = rebirthBenefitLines(before, after);
  const base = Math.round(REBIRTH_ANIM_MS*0.48);
  const step = Math.min(320, Math.max(120, Math.round(1800/Math.max(1,lines.length))));
  list.innerHTML = lines.map((t,i)=>`<li style="animation-delay:${base + i*step}ms">${t}</li>`).join('');

  ov.className = 'rb-anim-run';   // hiddenを外す。display切替でCSSアニメーションが頭から再生される
  void ov.offsetWidth;
  { const sk = (typeof getEquippedSkin === 'function' && getEquippedSkin(after.element)) || null; evoStart(ov, document.getElementById('rebirthAnimStage'), { kind:'rebirth', element:after.element, before:sk, after:sk }); }
  startRebirthPops(popHost);      // 表示してから実寸を測る(hiddenのままだと0になる)
  // 専用の音声。未ロードなら合成SEで代用する(音が完全に無い状態は作らない)
  if(typeof playRebirthSe!=='function' || !playRebirthSe()) playSe('godRising');
  afterRebirthRefresh(key);   // 裏で画面の中身を新しい状態にしておく
}
/* 金文字を1つずつ違う向きへ飛ばす。向きが個別なのでCSSのキーフレームではなく
   Web Animations API で動かす(キーフレーム内で var() を使う書き方は、
   このプロジェクトの他の52個の演出と揃えるため使っていない)。
   飛距離はステージの実寸から出すので、画面比が変わっても破綻しない。          */
function startRebirthPops(popHost){
  const stage = document.getElementById('rebirthAnimStage');
  // 横と縦で別々の基準にする。横長の画面なので、まとめて短い方(=高さ)に合わせると
  // 中央にかたまって窮屈に見える。横は画面幅いっぱいまで使って大きく散らす。
  const unitX = Math.max(60, (stage.clientWidth  || 0) * 0.40);
  const unitY = Math.max(40, (stage.clientHeight || 0) * 0.34);
  popHost.querySelectorAll('.rb-pop').forEach((el, i)=>{
    const slot = REBIRTH_POP_SLOTS[i % REBIRTH_POP_SLOTS.length];
    const rad = slot.a*Math.PI/180;
    const dx = Math.cos(rad)*unitX*slot.d, dy = Math.sin(rad)*unitY*slot.d;
    const delay = REBIRTH_POP_START_MS + i*REBIRTH_POP_STEP_MS;
    const at = (fx, fy, sc, op) =>
      ({ transform:`translate(calc(-50% + ${(dx*fx).toFixed(1)}px), calc(-50% + ${(dy*fy).toFixed(1)}px)) scale(${sc})`, opacity:op });
    // element.animate が無い環境では、動かさずその場に出して消すだけにする(無表示にはしない)
    if(typeof el.animate !== 'function'){
      setTimeout(()=>{ el.style.opacity = '1'; }, delay);
      setTimeout(()=>{ el.style.opacity = '0'; }, delay+1900);
      return;
    }
    el.animate([
      Object.assign(at(0,    0,    0.3,  0), { offset:0 }),
      Object.assign(at(0.45, 0.45, 1.18, 1), { offset:0.18 }),
      Object.assign(at(0.6,  0.6,  1,    1), { offset:0.30 }),
      Object.assign(at(1,    1,    1,    1), { offset:0.72 }),
      Object.assign(at(1.12, 1.22, 0.96, 0), { offset:1 }),
    ], { duration:1900, delay, easing:'cubic-bezier(.15,1.3,.4,1)', fill:'both' });
  });
}
function closeRebirthAnim(){
  const ov = document.getElementById('rebirthAnimOverlay');
  if(!ov) return;
  evoStop();
  ov.className = 'hidden';
  document.getElementById('rebirthAnimMonster').innerHTML = '';
  document.getElementById('rebirthAnimPops').innerHTML = '';
}
// 転生後にマスモン画面の表示を作り直す。
// レベルが100→1に変わると並び順(レベル降順)も変わるので、カードは作り直しが必要。
function afterRebirthRefresh(key){
  mastermonDetailKey = key;
  if(!mastermonDetailTab) mastermonDetailTab = 'grow';
  mastermonSelectedTraining = null;
  mmCarousel.build();
  mmCarousel.reset(key);
  renderMastermonCard(key);
  renderMastermonDetail(key);
  renderSelectorCards();
}

/* --- 管理者画面: 転生ロールバック(動作確認用) ---
   転生は本来やり直せないが、確認のあいだは何度でも試せるように、転生前の状態を
   端末に保存しておいて元に戻せるようにしてある。開くたびに一覧を作り直す。 */
let adminRebirthPick = null;
function buildAdminRebirthMenu(){
  const wrap = document.getElementById('adminRebirthWrap');
  const menu = document.getElementById('adminRebirthMenu');
  const btn  = document.getElementById('adminRebirthBtn');
  if(!wrap || !menu || !btn) return;
  const backups = loadRebirthBackups();
  const data = loadMastermons();
  const keys = Object.keys(backups).filter(k=>data[k]);   // 削除済みのマスモンは対象外
  menu.innerHTML = keys.length
    ? keys.map(k=>{
        const b = backups[k], mm = b.mm;
        const d = new Date(b.savedAt||0);
        const stamp = `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
        return `<div class="custom-select-item" data-key="${k}">${rebirthEscape(mm.name)}(${ELEMENTS[k]?ELEMENTS[k].label:k}) Lv.${mm.level} ／ ${stamp}</div>`;
      }).join('')
    : '<div class="custom-select-group">保存された転生前の状態はありません</div>';
  // 一覧を作り直したので選択は解除する(消えた項目を選んだままにしない)
  adminRebirthPick = null;
  btn.textContent = '戻すマスモンを選ぶ';
  updateAdminRebirthBtn();
  if(wrap.dataset.built) return;
  wrap.dataset.built = '1';
  btn.addEventListener('click', (e)=>{ e.stopPropagation(); menu.classList.toggle('hidden'); });
  menu.addEventListener('click', (e)=>{
    const item = e.target.closest('.custom-select-item');
    if(!item || !item.dataset.key) return;
    e.stopPropagation();
    menu.querySelectorAll('.custom-select-item').forEach(i=>i.classList.remove('active'));
    item.classList.add('active');
    adminRebirthPick = item.dataset.key;
    btn.textContent = item.textContent;
    menu.classList.add('hidden');
    updateAdminRebirthBtn();
  });
}
function updateAdminRebirthBtn(){
  const b = document.getElementById('adminRebirthRollbackBtn');
  if(!b) return;
  b.disabled = !adminRebirthPick;
  b.textContent = adminRebirthPick ? '🔁 このマスモンを転生前に戻す' : '🔁 転生前に戻す';
}
document.getElementById('adminRebirthRollbackBtn').addEventListener('click', ()=>{
  if(!adminRebirthPick) return;
  const backups = loadRebirthBackups();
  const entry = backups[adminRebirthPick];
  const data = loadMastermons();
  if(!entry || !entry.mm || !data[adminRebirthPick]){ pushToast('戻せる状態が見つかりません'); buildAdminRebirthMenu(); return; }
  const key = adminRebirthPick;
  data[key] = JSON.parse(JSON.stringify(entry.mm));
  saveMastermons(data);
  // 何度でも転生を試せるよう、戻したあとも保存は消さない
  pushToast(`${data[key].name} を転生前(Lv.${data[key].level})に戻しました`);
  if(typeof renderSelectorCards==='function') renderSelectorCards();
  // マスモンの詳細を開いている最中だけ画面を作り直す(閉じているなら次に開いたときに新しくなる)
  const detail = document.getElementById('mmDetailView');
  if(detail && !detail.classList.contains('hidden')) afterRebirthRefresh(key);
  buildAdminRebirthMenu();
});

document.getElementById('rebirthCloseBtn').addEventListener('click', closeRebirthOverlay);
document.getElementById('rebirthCancelBtn').addEventListener('click', closeRebirthOverlay);
document.getElementById('rebirthConfirmBtn').addEventListener('click', doRebirth);
document.getElementById('rebirthAnimCloseBtn').addEventListener('click', closeRebirthAnim);

function openMastermonScreen(fromResult){
  const data = loadMastermons();
  const keys = Object.keys(data);
  const noticeEl = document.getElementById('mastermonNotice');
  if(keys.length===0){
    // 登録にチャンピオン(1位)は要らない(handleMastermonPostMatch は順位を見ない)。
    // ヘルプ「マスモン登録の仕方: バトルを1回終えるだけで登録できます」と揃えた文言にする。
    noticeEl.textContent = 'マスモンがまだいません。バトルを1回終えると登録できます(1位でなくてもOK)';
    noticeEl.classList.remove('hidden');
    clearTimeout(mastermonNoticeTimer);
    mastermonNoticeTimer = setTimeout(()=>noticeEl.classList.add('hidden'), 3200);
    return;
  }
  noticeEl.classList.add('hidden');
  mastermonOpenedFrom = fromResult ? 'result' : 'title';
  if(!mastermonDetailKey || !data[mastermonDetailKey]) mastermonDetailKey = keys[0];
  mastermonSelectedTraining = null;
  mastermonPreviewSkin = null;
  mastermonDetailTab = null;
  mmCarousel.build();
  document.getElementById('mmDetailView').classList.add('hidden');
  document.getElementById('mmCarouselView').classList.remove('hidden');
  document.getElementById('mastermonScreen').classList.remove('hidden');
  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('resultScreen').classList.add('hidden');
  // 見えてから描く(隠れている間は中央の3Dを出さない)
  mmCarousel.reset(game.selectedMastermonKey && data[game.selectedMastermonKey] ? game.selectedMastermonKey : mastermonDetailKey);
}
let mastermonNoticeTimer = null;
document.getElementById('closeMastermonBtn').addEventListener('click', ()=>{
  mmCarousel.stopAnim();
  document.getElementById('mastermonScreen').classList.add('hidden');
  if(game.trainingRange){ /* 射撃訓練場から開いた場合はそのまま訓練場へ戻る */ }
  else if(mastermonOpenedFrom==='result'){
    document.getElementById('resultScreen').classList.remove('hidden');
    stageApply();
  } else {
    document.getElementById('startScreen').classList.remove('hidden');
    renderLobbyMonster();
  }
});
document.getElementById('viewMastermonBtn').addEventListener('click', ()=>openMastermonScreen(true));

/* この枠は showConfirmDialog() が共用する確認ダイアログ(ui.js前方)。
   ボタンの処理は「呼び出し側が渡した処理を呼ぶだけ」に寄せてあるので、
   **ここに個別の処理を書き足さない。** マスモンの削除も下の deleteMastermonConfirmed() を渡している。 */
document.getElementById('mastermonDeleteNoBtn').addEventListener('click', ()=>{
  const cb = confirmDialogOnNo;
  closeConfirmDialog();
  if(cb) cb();
});
document.getElementById('mastermonDeleteYesBtn').addEventListener('click', ()=>{
  const cb = confirmDialogOnYes;
  closeConfirmDialog();
  if(cb) cb();
});
function deleteMastermonConfirmed(deletedKey){
  if(!deletedKey) return;
  deleteMastermon(deletedKey);
  if(game.selectedMastermonKey===deletedKey){
    game.selectedMastermonKey = null;
    game.selectedElement = null;
    updatePlayButtonsEnabled();
  }
  renderSelectorCards();
  pushToast('マスモンを削除しました');
  const remaining = Object.keys(loadMastermons());
  if(remaining.length===0){
    document.getElementById('mastermonScreen').classList.add('hidden');
    document.getElementById('startScreen').classList.remove('hidden');
    return;
  }
  if(mastermonDetailKey===deletedKey) mastermonDetailKey = remaining[0];
  mastermonSelectedTraining = null;
  mastermonPreviewSkin = null;
  mastermonDetailTab = null;
  mmCarousel.build();
  mmCarousel.reset(mastermonDetailKey);
  closeMastermonDetail();   // 消したマスモンの詳細に留まらないよう一覧へ戻す
}

// このマスモンで参戦する(一覧の画面と詳細の画面の両方から呼ぶ)
function mmUseMastermon(key){
  const mm = loadMastermons()[key];
  if(!mm) return;
  // 遠征中の子は連れて行けない(拘束の判定は expeditionIsBusy 1か所)
  if(typeof expeditionIsBusy==='function' && expeditionIsBusy(key)){
    pushToast(`${mm.name}は遠征中です。🧭遠征から呼び戻すと参戦できます`);
    return;
  }
  game.selectedElement = key;
  game.selectedMastermonKey = key;
  saveLobbyPrefs();
  updatePlayButtonsEnabled();
  mmCarousel.stopAnim();
  document.getElementById('mastermonScreen').classList.add('hidden');
  if(game.trainingRange) rangeApplyMonsterChange();   // 訓練場では即その場で乗り換える
  else document.getElementById('startScreen').classList.remove('hidden');
  renderSelectorCards();
  pushToast(`${mm.name} で参戦準備完了`);
}
function renderMastermonDetail(key){
  const data = loadMastermons();
  const mm = data[key];
  const el = ELEMENTS[key];
  const apt = mastermonApt(mm);   // 転生で上がった適正があればそちらを出す
  const panel = document.getElementById('mastermonDetailPanel');
  panel.classList.remove('hidden');

  // フッターの参戦ボタンは常設なので、選択中のマスモンに応じてハンドラを差し替える
  document.getElementById('mastermonUseBtn').onclick = ()=> mmUseMastermon(key);

  // 再描画でDOMが作り直されるとスクロール位置が失われるため、事前に保存しておく
  const prevContent = panel.querySelector('.mm-subview-content');
  const savedContentScroll = prevContent ? prevContent.scrollTop : 0;

  const preview = (mastermonDetailTab==='training' && mastermonSelectedTraining) ? previewMastermonTraining(mm, mastermonSelectedTraining) : null;
  const tab = mastermonDetailTab;
  const TAB_TITLES = { info:'詳細情報', training:'トレーニング', edit:'編集', dressup:'着せ替え', ayumi:'あゆみ', grow:'覚醒・転生' };
  const contentHtml = tab==='training' ? buildMastermonTrainingHtml(mm, apt, preview)
    : tab==='edit' ? buildMastermonEditHtml(mm)
    : tab==='dressup' ? buildMastermonSkinHtml(key)
    : tab==='info' ? buildMastermonInfoHtml(key, mm, el)
    : tab==='ayumi' ? buildMastermonAyumiHtml(key, mm)
    : buildMastermonMenuHtml(mm);
  // 操作(実行・着せ替え・シェア)はスクロールの外の下の行に置く(R2)
  const footHtml = tab==='training' ? mmTrainingFootHtml(mm)
    : tab==='dressup' ? mmSkinFootHtml(key)
    : tab==='ayumi' ? '<button id="mmAyumiShareBtn" class="tr-sub-btn"><span class="share-ico"></span> SNSでシェア</button>' : '';
  const headRight = tab==='training' ? `<span class="tr-ticket">🎫 <b>${mm.tickets}</b>枚</span>`
    : tab==='dressup' ? `<span class="tr-ticket">持っている姿 <b>${ownedSkinsForElement(key).length + 1}</b></span>` : '';

  panel.dataset.tab = tab;
  panel.innerHTML = `
    <div class="tr-head"><span class="tr-head-t">${TAB_TITLES[tab]}</span>${headRight}</div>
    <div class="mm-content-wrap">
      <div class="mm-subview-content">${contentHtml}</div>
      <div class="mm-scrollbar hidden"><div class="mm-scrollbar-thumb"></div></div>
    </div>
    ${footHtml ? `<div class="tr-foot">${footHtml}</div>` : ''}`;

  const contentEl = panel.querySelector('.mm-subview-content');
  if(contentEl) contentEl.scrollTop = savedContentScroll;
  attachVisibleScrollbar(contentEl, panel.querySelector('.mm-scrollbar'));

  mmSyncTabButtons();

  if(mastermonDetailTab==='grow'){
    panel.querySelectorAll('.mm-menu-btn').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        if(btn.dataset.action==='rebirth'){ openRebirthOverlay(key); return; }
        if(btn.dataset.action==='rebirth-max'){ pushToast(`転生は${REBIRTH_MAX}回までです。これ以上は転生できません`); return; }
        if(btn.dataset.action==='awaken'){ openAwakenOverlay(key); return; }
        if(btn.dataset.action==='hiden') openHidenOverlay(key);
      });
    });
    return;
  }

  if(mastermonDetailTab==='ayumi'){
    const shareBtn = document.getElementById('mmAyumiShareBtn');
    if(shareBtn) shareBtn.addEventListener('click', ()=>{
      const s = buildMastermonShare(key);
      if(s) openShareOverlay(s.spec, s.text); else pushToast('このマスモンをシェアできませんでした');
    });
  }

  if(mastermonDetailTab==='edit'){
    document.getElementById('mastermonRenameBtn').addEventListener('click', ()=>{
      const newName = document.getElementById('mastermonRenameInput').value.trim();
      if(!newName){ pushToast('名前を入力してください'); return; }
      mm.name = newName;
      data[key] = mm;
      saveMastermons(data);
      renderMastermonList();      // 一覧の札
      renderMastermonCard(key);   // 詳細ビュー左のカード(cloneなので作り直さないと古い名前のまま)
      renderSelectorCards();
      renderMastermonDetail(key);
      pushToast('名前を変更しました');
    });
    document.getElementById('mastermonEditDeleteBtn').addEventListener('click', ()=>{
      /* 遠征中の子は消させない。消すと遠征の枠が「いなくなったマスモン」を指したまま残り、
         同じ種族を作り直したときに新しい子まで遠征中あつかいになってしまう。 */
      if(typeof expeditionIsBusy==='function' && expeditionIsBusy(key)){
        pushToast(`${mm.name}は遠征中です。帰ってくるまで削除できません`);
        return;
      }
      showConfirmDialog({
        text:`${mm.name}とお別れします。いいですか？`,
        onYes:()=>{ deleteMastermonConfirmed(key); },
      });
    });
  }

  if(mastermonDetailTab==='training'){
    panel.querySelectorAll('.mm-train-btn').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        mastermonSelectedTraining = (mastermonSelectedTraining===btn.dataset.key) ? null : btn.dataset.key;
        renderMastermonDetail(key);
      });
    });
    document.getElementById('mastermonExecuteTrainBtn').addEventListener('click', ()=>{
      /* 【押せない理由は必ず言う】disabled をやめて見た目だけ沈めてあるので、
         押されたら「何が足りないか」と「どこで手に入るか」をここで返す。 */
      if(mm.tickets <= 0){
        pushToast('🎫 修行チケットがありません（レベルアップで1枚、転生でまとめてもらえます）');
        return;
      }
      if(!mastermonSelectedTraining){ pushToast('💪 鍛えたいメニューを先に選んでください'); return; }
      if(typeof expeditionIsBusy==='function' && expeditionIsBusy(key)){
        pushToast(`${mm.name}は遠征中です。帰ってくるまでトレーニングできません`);
        return;
      }
      const changes = applyMastermonTraining(mm, mastermonSelectedTraining);
      if(!changes) return;
      data[key] = mm;
      saveMastermons(data);
      playSe('train');
      // 選んだメニューは残す(同じトレーニングを続けて回すのが普通なので、毎回選び直させない)。
      // 再描画で変動値のプレビューも新しい値で引き直る
      renderMastermonList();
      renderMastermonCard(key);
      renderMastermonDetail(key);
      mmTrainPop(changes);
    });
  }

  if(mastermonDetailTab==='dressup'){
    fillMonShots();
    panel.querySelectorAll('.mm-skin-thumb').forEach(thumb=>{
      thumb.addEventListener('click', ()=>{
        mastermonPreviewSkin = thumb.dataset.skin; // '' はデフォルト(nullにするとデフォルト選択が未初期化扱いになり戻せない)
        renderMastermonCard(key, mastermonPreviewSkin);   // 中央の1体がその場で着替える
        renderMastermonDetail(key);
      });
    });
    const confirmBtn = document.getElementById('mmSkinConfirmBtn');
    if(confirmBtn) confirmBtn.addEventListener('click', ()=>{
      setEquippedSkin(key, mastermonPreviewSkin || null);
      renderMastermonList();       // 一覧のカード(画像・オーラ色・光沢)を作り直す
      renderMastermonCard(key);    // 詳細の大きいカードも同時に差し替える
      renderSelectorCards();
      renderMastermonDetail(key);
      pushToast(mastermonPreviewSkin ? 'スキンを着せ替えました' : 'デフォルトに戻しました');
      playSe('pickup');
    });
  }
}

// 「着せ替え」画面: 大きなプレビュー + 所持スキンのサムネイル行(ステータスは非表示)
let mastermonPreviewSkin = null; // null=このマスモンのプレビュー未初期化
function skinPreviewImgTag(element, skinId){
  // skinId が null/'' ならデフォルト(素のアイコン画像)
  if(!skinId){ return `<img src="${imgSrcFor(`monsters/${element}`)}" onerror="handleMonsterImgError(this,'monsters/${element}')" alt="">`; }
  const url = skinnedIconDataUrl(skinId);
  if(url) return `<img src="${url}" alt="">`;
  return `<img src="${imgSrcFor(`monsters/${element}`)}" onerror="handleMonsterImgError(this,'monsters/${element}')" alt="">`;
}
function buildMastermonSkinHtml(key){
  const owned = ownedSkinsForElement(key);       // 所持スキンID一覧
  const equipped = getEquippedSkin(key);
  // 画面を開くたびに装備中スキンをプレビュー初期値にする
  if(mastermonPreviewSkin === null) mastermonPreviewSkin = equipped || '';
  // デフォルト + 所持スキン。絵は立体の1枚絵(描けるまでは従来の絵)
  return `<div class="mm-skin-grid">${[''].concat(owned).map(id=>{
    const m = id ? skinMeta(id) : null, on = (mastermonPreviewSkin||'')===id, eq = (equipped||'')===id;
    return `<button type="button" class="mm-skin-thumb${m && m.rarity==='SSR' ? ' ssr' : m ? ' sr' : ''}${on ? ' selected' : ''}" data-skin="${id}">
      ${monShotImgTag(key, id || null)}${m ? `<span class="mm-skin-rar">${m.rarity}</span>` : ''}${eq ? '<span class="mm-skin-eq">着用中</span>' : ''}
      <span class="mm-skin-n">${m ? m.name : 'もとの姿'}</span></button>`;
  }).join('')}</div>${owned.length ? '' : '<div class="mm-train-title">スキンはガチャ・シーズンパス・レイドの報酬で手に入ります</div>'}`;
}
function mmSkinFootHtml(key){
  const id = mastermonPreviewSkin || '', same = (getEquippedSkin(key) || '') === id;
  return `<div class="tr-foot-t"><b>${id ? skinMeta(id).name : `${ELEMENTS[key].label}(もとの姿)`}</b><span>左の姿はなぞると回せます</span></div>
    <button id="mmSkinConfirmBtn" class="tr-main-btn" ${same ? 'disabled' : ''}>${same ? '着用中' : 'これに着せ替える'}</button>`;
}

// ステータス(ライフ・ちから等)バー: メニュー/詳細情報/技一覧/トレーニングの全画面で共通表示
// opts.inlineDesc を付けると、適正バッジの右に効果(STAT_SHORT_DESC)を並べる
function buildMastermonStatsColHtml(mm, apt, preview, opts){
  const inlineDesc = !!(opts && opts.inlineDesc);
  const cap = mastermonStatCap(mm);   // 転生の回数ぶん上限が上がり、バーもそこまで伸びる
  const statsHtml = MASTERMON_STATS.map(s=>{
    const v = mm.stats[s.key];
    const delta = preview ? preview[s.key] : null;
    const resultVal = delta ? mastermonClampStat(v + delta, cap) : v;
    const pct = Math.round(resultVal/cap*100);
    // 表示する差分は上限で頭打ちにした「実際に動く量」にする。
    // 要求値をそのまま出すと、997に+25と書いてあるのに値は999、という食い違いになる
    const effDelta = resultVal - v;
    const deltaHtml = effDelta ? `<span class="mm-stat-delta ${effDelta>0?'up':'down'}">(${effDelta>0?'+':''}${effDelta})</span>` : '';
    const aptGrade = apt[s.key];
    const effHtml = inlineDesc ? `<span class="mm-stat-eff">${STAT_SHORT_DESC[s.key]}</span>` : '';
    return `
      <div class="mm-stat-row">
        <div class="mm-stat-toprow">
          <span class="mm-stat-name">${s.label}<span class="mm-stat-apt-badge apt-${aptitudeCssKey(aptGrade)}">${aptGrade}</span></span>
          ${effHtml}
          <span class="mm-stat-val">${resultVal}${deltaHtml}</span>
        </div>
        <div class="mm-stat-track"><div class="mm-stat-fill" style="width:${pct}%; background:${s.color};"></div></div>
      </div>`;
  }).join('');
  return `<div class="mastermon-detail-statscol"><div class="mm-stats-wrap">${statsHtml}</div></div>`;
}

// 「マスモン編集」画面: 名前変更と削除
function buildMastermonEditHtml(mm){
  const safeName = String(mm.name).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  return `
    <div class="mm-edit-body">
      <div class="ml-sec">
        <div class="ml-sec-title">名前</div>
        <div class="mm-edit-row">
          <input type="text" id="mastermonRenameInput" maxlength="10" value="${safeName}" placeholder="マスモンの名前">
          <button id="mastermonRenameBtn" class="mm-edit-rename-btn">名前を変更</button>
        </div>
      </div>
      <div class="ml-sec">
        <div class="ml-sec-title">お別れ</div>
        <div class="mm-edit-row"><span class="mm-menu-btn-desc">育てた強さと記録が消えます。元には戻せません</span>
          <button id="mastermonEditDeleteBtn" class="mastermon-delete-btn">マスモンを削除</button></div>
      </div>
    </div>`;
}


function mmFmtMult(v){ return `×${(Math.round(v*100)/100).toFixed(2)}`; }

// 「詳細情報」画面: ステータス倍率・特性・状態変化を縦一列に表示
function buildMastermonInfoHtml(key, mm, el){
  const mults = mastermonEffectMults(mm);
  // mmEffectiveStats()と同じ式(基礎値アイテムの加算(rb)込み)で出す。ここだけ別式だと
  // マスモン選択の表示と食い違う(実際に食い違っていた)
  const eff = mmEffectiveStats(mm);
  const effHp = eff.hp, effSpeed = eff.speed;
  const fireRateMult = 1/mults.cooldownMult;
  const dashDistance = Math.round((DASH_REF_SPEED*DASH_REF_SPEED*DASH_SPEED_MULT/Math.max(effSpeed,1))*DASH_DURATION);
  const sc = STATE_CHANGES[key];

  // mastermonStatFactor()はステータス100で1.0(=無補正)を返すため、1.0を基準に上昇/下降を判定する。
  // 被ダメ倍率だけは値が低いほど良い(被ダメが減る)ので判定を反転させる。
  const mmMultColorClass = (mult, invert)=>{
    if(Math.abs(mult-1) < 0.001) return '';
    const isUp = mult > 1;
    const good = invert ? !isUp : isUp;
    return good ? 'mm-info-val-up' : 'mm-info-val-down';
  };

  const statRows = [
    { label:'HP', val: effHp, cls: mmMultColorClass(mults.lifeMult, false) },
    { label:'移動速度', val: effSpeed, cls: mmMultColorClass(mults.speedMult, false) },
    { label:'ダッシュ距離', val: dashDistance, cls: mmMultColorClass(1/mults.speedMult, false) },
    { label:'技ダメ倍率', val: mmFmtMult(mults.dmgDealtMult), cls: mmMultColorClass(mults.dmgDealtMult, false) },
    { label:'被ダメ倍率', val: mmFmtMult(mults.dmgTakenMult), cls: mmMultColorClass(mults.dmgTakenMult, true) },
    { label:'連射速度倍率', val: mmFmtMult(fireRateMult), cls: mmMultColorClass(fireRateMult, false) },
    { label:'ガッツ回復速度倍率', val: mmFmtMult(mults.gutsRegenMult), cls: mmMultColorClass(mults.gutsRegenMult, false) },
  ].concat(
    /* 転生した子だけ、転生で積み上げた基礎値と、レベルアップに要るEXPの倍率を出す
       (得と代償の両方が見えるように)。0回の子には出さない(全員が同じ値で意味が無い行になる)。 */
    mastermonRebirthCount(mm) > 0
      ? [{ label:'転生ボーナス', val: `HP・速さ +${rebirthBaseBonusTotal(mastermonRebirthCount(mm))}`, cls:'mm-info-val-up' },
         { label:'必要EXP倍率', val: mmFmtMult(mastermonExpMult(mm)), cls:'mm-info-val-down' }]
      : []
  ).map(r=>`
    <div class="mm-info-row">
      <span class="mm-info-label">${r.label}</span>
      <span class="mm-info-val ${r.cls}">${r.val}</span>
    </div>`).join('');

  const stateHtml = sc ? `
    <div class="mm-info-state-card">
      <div class="mm-info-state-name">${sc.name}</div>
      <div class="mm-info-state-line">発動条件：${stateTriggerText(sc)}</div>
      <div class="mm-info-state-line">${stateDurationText(sc)}</div>
      <div class="mm-info-state-line">効果：${describeStateEffectsText(sc.effects)}</div>
    </div>` : '';

  // 2列 + 技を全幅で1つのグリッドに入れ、まとめてスクロールさせる
  //   ステータス   ステータス倍率
  //   特性         状態変化
  //   技(2列分)
  return `
    <div class="ml-info-cols mm-info-grid">
      ${caroStatusSecHtml(mm, mastermonApt(mm), null, '育成後 / 適正')}
      <div class="ml-sec">
        <div class="ml-sec-title">ステータス倍率</div>
        ${statRows}
      </div>
      <div class="ml-sec">
        <div class="ml-sec-title">特性</div>
        <div class="ml-trait-text">${TRAIT_DESC[el.trait]}</div>
      </div>
      <div class="ml-sec">
        <div class="ml-sec-title">状態変化</div>
        ${stateHtml}
      </div>
      <div class="ml-sec mm-info-moves">
        <div class="ml-sec-title">技</div>
        ${buildMastermonMovesHtml(key)}
      </div>
    </div>`;
}

// 技の見た目(aoe形状・連射・爆風など)から、簡易な特徴テキストを組み立てる
function describeMoveFeatureText(mv){
  const parts = [];
  if(mv.aoeShape==='fan') parts.push(`扇状(${mv.fanAngleDeg}°)に攻撃`);
  else if(mv.aoeShape==='rect') parts.push(`幅${mv.rectWidth}の直線状に攻撃`);
  else if(mv.aoeShape==='beams') parts.push(`${mv.beamCount}方向のビームで攻撃`);
  else if(mv.aoeShape==='zigzag') parts.push(`ジグザグ状(幅${mv.zigzagWidth})に攻撃`);
  else if(mv.aoeShape==='fanZigzag') parts.push('扇状かつジグザグに攻撃');
  else if(mv.aoeShape==='circle') parts.push(`自分のまわり半径${mv.range}に攻撃`);
  // 羅生門: 自分の前に門を出し、範囲最遠から自分へ炎が迫って敵を門の前まで吸い込む(直撃は無い)
  else if(mv.aoeShape==='gate') parts.push(`自分の前に羅生門を出現させ、幅${mv.rectWidth}の範囲最遠から自分へ炎が迫る。触れた敵を門の前まで吸い込む`);
  if(mv.pierce) parts.push('岩や山を貫通して射程いっぱいまで届く');
  if(mv.burst) parts.push(`${mv.burst}連射`);
  if(mv.splash) parts.push(`着弾時に半径${mv.splash}へ爆風`);
  if(mv.blast && mv.blast.linger) parts.push(`直撃${mv.dmg}。着いた所に半径${mv.blast.radius}の泡を${mv.blast.linger.sec}秒残し、触れた敵に${mv.blast.linger.dmg}のダメージと${mv.blast.linger.stunSec}秒のしびれ(${mv.blast.linger.max}個まで)`);
  else if(mv.blast) parts.push(`直撃${mv.dmg}+着弾点から半径${mv.blast.radius}へドーム状の爆風${mv.blast.dmg}`);
  // 羅生門は「先端」ではなく「門」に届いた瞬間の1回だけなので、通常のendBlast説明とは分ける
  if(mv.aoeShape==='gate' && mv.endBlast) parts.push(`炎が門に届くと半径${mv.endBlast.radius}のドーム状の爆風${mv.endBlast.dmg}でダメージ`);
  else if(mv.endBlast) parts.push(`技の先端に半径${mv.endBlast.radius}の爆風ドーム×${mv.endBlast.count||3}(各${mv.endBlast.dmg})`);
  // 魔神炎: 炎の進行に合わせて連続で出る爆風。間隔と半径の関係上、普通は1発しか当たらないので合計ではなく1発ぶんの威力を書く
  if(mv.waveBlast) parts.push(`炎の進行に合わせて半径${mv.waveBlast.radius}のドーム状の爆風が${mv.waveBlast.count||3}回発生(各${mv.waveBlast.dmg})し、当たった相手を反対方向へ吹き飛ばす`);
  if(mv.warheads) parts.push(`黒い核弾頭${mv.warheads.count||1}発を発射し、直撃${mv.warheads.dmg}+着弾点から半径${mv.warheads.blast.radius}へドーム状の爆風${mv.warheads.blast.dmg}`);
  if(mv.gutsDrainRatio) parts.push(`与えたダメージの${Math.round(mv.gutsDrainRatio*100)}%ぶん相手のガッツを削る`);
  if(mv.growWithDistance) parts.push('飛距離が長いほど威力上昇');
  if(mv.closeBonusMax && mv.closeBonusMax>1) parts.push(`命中距離が近いほど威力上昇(最大+${Math.round((mv.closeBonusMax-1)*100)}%)`);
  if(mv.selfMoveWithProjectile) parts.push('発動中は技と同じ速度で自分も前進する移動技');
  if(mv.selfSpeedBuffOnHit) parts.push(`命中時 自分の移動速度${WARM_SHELL_SPEED_BUFF_MULT}倍(${WARM_SHELL_SPEED_BUFF_DURATION}秒間)`);
  if(mv.selfSlowSec) parts.push(`発動後${mv.selfSlowSec}秒間 自分の移動速度が0.5倍になる`);
  if(mv.multiOrb) parts.push('赤青黄緑のオーラ球体を発射');
  if(mv.selfMove) parts.push('技と一緒に自分も前へ進む移動技');
  if(mv.linger) parts.push(`${mv.linger.sec}秒残り、中の敵は${mv.linger.every}秒ごとに${mv.linger.dmg}のダメージを受けて遅くなる。中にいる自分は毎秒${mv.linger.heal}回復`);
  if(mv.trail) parts.push(`通った跡に氷の道が${mv.trail.linger.sec}秒残り、乗った敵は遅くなる`);
  if(!parts.length) parts.push('単体に直撃');
  return parts.join('・');
}

// 技に付随する特殊効果(ワームtier3の命中時スピードバフ等)の一言説明。無ければ空文字
function moveBonusEffectText(key){
  const mv = (SIGNATURE_MOVES[key]||[]).find(m=>m.selfSpeedBuffOnHit);
  if(!mv) return '';
  return `「${mv.name}」命中時 移動速度${WARM_SHELL_SPEED_BUFF_MULT}倍(${WARM_SHELL_SPEED_BUFF_DURATION}秒)`;
}

// 「技一覧」画面: tier毎の技情報(アイコン・威力・消費ガッツ・CT・弾速・射程・特徴)
// opts.ignoreSkin=true にすると装備スキンを一切見ないデフォルトの技を表示する
// (モンスター選択画面は素のモンスターを選ぶ画面なのでこちらを使う)
function buildMastermonMovesHtml(key, opts){
  const moves = SIGNATURE_MOVES[key] || [];
  const fallbackIcon = (moves.find(m=>m.icon) || {}).icon || '✨';
  const ignoreSkin = !!(opts && opts.ignoreSkin);
  /* 技の強化(覚醒 + 秘伝の書)は「エンティティに載っているもの」を読む決まりなので、
     ここでも仮のエンティティに載せる。**載せないと技一覧だけ強化前の数字**になり、
     何が上がったのか分からなかった(実機で報告・2026-08-11)。
     **一覧で持つ**ので、覚醒と秘伝の書が同時に付いていても両方が数字に乗る。 */
  const mmForMoves = (!ignoreSkin && typeof loadMastermons==='function') ? loadMastermons()[key] : null;
  const equippedForMoves = (!ignoreSkin && typeof getEquippedSkin==='function') ? getEquippedSkin(key) : null;
  const boosts = (mmForMoves && equippedForMoves && typeof mastermonMoveBoosts==='function')
    ? mastermonMoveBoosts(mmForMoves, equippedForMoves) : [];
  // どの数字が動くか。**種類の表(stat)だけを見る**ので画面側に対応表を作らない
  const upStats = new Set(boosts.map(b=>MOVE_BOOST_KINDS[b.kind] && MOVE_BOOST_KINDS[b.kind].stat).filter(Boolean));
  const hasBoost = boosts.length > 0;
  const srcLabel = { awaken:'✵ 覚醒強化', hiden:'📖 秘伝の書' };
  const movesHtml = moves.map(baseMv=>{
    // 装備スキンでtier3が専用技(ちょこの「ヴァニッシュ」等)に変わる場合は解決後の性能を表示する。
    // ignoreSkin時は isPlayer:false + skinId:null にすることで entitySkinId() が null を返し、
    // getMoveAura / skinTier3Move / getMoveName / ssrTier3DmgMult がすべて既定値になる
    const pseudoForMove = ignoreSkin ? { element:key, isPlayer:false, skinId:null }
                                     : { element:key, isPlayer:true, moveBoosts:boosts };
    const mv = (typeof skinTier3Move==='function') ? skinTier3Move(baseMv, pseudoForMove) : baseMv;
    /* 強化前の同じ技(強化を**1つも**載せないもの)。「いくつから いくつへ」を出すために使う。
       覚醒と秘伝の書が両方付いていても、合計で「1200 → 1747」と出したいのでここは空にする。 */
    const pseudoNoBoost = { element:key, isPlayer:true, moveBoosts:[] };
    const mvPlain = (hasBoost && baseMv.tier===3 && typeof skinTier3Move==='function')
      ? skinTier3Move(baseMv, pseudoNoBoost) : null;
    /* 装備スキンのtier3に「確率で変わる当たり」があるときは、その説明も足す
       (文面は data.js が同じ表から作るので、確率や効果を変えれば説明も追従する)。 */
    const variantText = (!ignoreSkin && mv.tier===3 && equippedForMoves && typeof skinTier3VariantText==='function')
      ? skinTier3VariantText(equippedForMoves) : '';
    const icon = mv.icon || fallbackIcon;
    // 技アイコンは該当オーラのアイコンを表示(tier3は装備SSRスキンで一致技に変わる)
    const dispAura = (typeof getMoveAura==='function') ? getMoveAura(mv, pseudoForMove) : mv.aura;
    const auraIcon = (dispAura && typeof AURA_EMOJI!=='undefined') ? AURA_EMOJI[dispAura] : icon;
    // combat.js の fireMove() と同じ計算: 範囲攻撃(aoeShape)は projSpeed が無くても
    // 予告表示の後、この速度でダメージ範囲が塗り広がっていく(瞬間発動ではない)
    const isAoe = !!mv.aoeShape;
    const speedVal = isAoe ? Math.max(200, mv.projSpeed||900) : mv.projSpeed;
    const speedText = isAoe ? `範囲拡大速度 ${speedVal}` : `弾速 ${speedVal}`;
    // tier3は装備SSRスキンで技名・威力が変わる(該当スキン装備時のみ)
    const pseudo = pseudoForMove;
    const dispName = (typeof getMoveName==='function') ? getMoveName(mv, pseudo) : mv.name;
    // 威力は「直撃+爆風」の合計を表示(ビッグバンのように威力の大半がblast側にある技で0表示にならないように)。
    // endBlastは重なった3つのドーム全部に当たった場合の合計(インフェルノ等)。
    // warheadsは核弾頭N発ぶんの「直撃+着弾ドーム」合計(ギガデストロイヤー)。
    /* 羅生門(aoeShape:'gate')は「吸い込む炎(mv.dmg)」と「門の爆風(endBlast)」の2段構え。
       **炎のダメージは combat.js の kind==='gate' で実際に applyDamage している**ので、
       ここでも合計に入れる(以前は0扱いで、技一覧だけ炎のぶんが抜けていた。2026-08-19) */
    // waveBlast(魔神炎)は間隔と半径の関係上、普通は1発しか当たらないので×countはしない(重複はするが同時に全弾は当たらない前提の表示)
    const baseDmg = mv.dmg + (mv.blast ? (mv.blast.dmg||0) + (mv.blast.linger ? mv.blast.linger.dmg : 0) : 0)
      + (mv.endBlast ? (mv.endBlast.dmg||0)*(mv.endBlast.count||1) : 0)
      + (mv.waveBlast ? (mv.waveBlast.dmg||0) : 0)
      + (mv.warheads ? ((mv.warheads.dmg||0) + (mv.warheads.blast ? mv.warheads.blast.dmg||0 : 0)) * (mv.warheads.count||1) : 0);
    const dispDmg = Math.round(baseDmg * ((typeof ssrTier3DmgMult==='function') ? ssrTier3DmgMult(mv, pseudo) : 1));
    /* 覚醒で上がった数字は「前 → 後」で出し、その1項目だけ光らせる。
       どの数字が動くかは AWAKEN_BOOSTS[].stat が持っている(画面側で対応表を作らない)。 */
    const isBoosted = hasBoost && mv.tier===3;
    const isUp = (stat)=> isBoosted && upStats.has(stat);
    const plainDmg = mvPlain ? Math.round(
      (mvPlain.dmg + (mvPlain.blast ? (mvPlain.blast.dmg||0) + (mvPlain.blast.linger ? mvPlain.blast.linger.dmg : 0) : 0)
       + (mvPlain.endBlast ? (mvPlain.endBlast.dmg||0)*(mvPlain.endBlast.count||1) : 0)
       + (mvPlain.waveBlast ? (mvPlain.waveBlast.dmg||0) : 0)
       + (mvPlain.warheads ? ((mvPlain.warheads.dmg||0) + (mvPlain.warheads.blast ? mvPlain.warheads.blast.dmg||0 : 0)) * (mvPlain.warheads.count||1) : 0))
      * ((typeof ssrTier3DmgMult==='function') ? ssrTier3DmgMult(mvPlain, pseudoNoBoost) : 1)) : null;
    const plainSpeed = mvPlain ? (isAoe ? Math.max(200, mvPlain.projSpeed||900) : mvPlain.projSpeed) : null;
    // 「前 → 後」。値が同じなら普通に出す(動いていないのに矢印を出さない)
    const upTxt = (stat, before, after)=> (isUp(stat) && before!=null && before!==after)
      ? `<b class="mm-move-was">${before}</b><b class="mm-move-arrow">→</b><b class="mm-move-now">${after}</b>`
      : `${after}`;
    const cls = (stat)=> isUp(stat) ? ' class="mm-move-up"' : '';
    /* 強化の帯は**付いている数だけ**出す(覚醒と秘伝の書で2行になることがある)。
       効き目の%は段ごとの表から作るので、ここに数字を書かない。 */
    const boostLines = isBoosted ? boosts.map(b=>{
      const d = MOVE_BOOST_KINDS[b.kind];
      return `<div class="mm-move-awaken mm-move-boost-${b.src}">${srcLabel[b.src]||''}　${d.icon} ${d.label} <b>${moveBoostAmountText(b.kind, b.src)}</b></div>`;
    }).join('') : '';
    const cardCls = isBoosted
      ? (boosts.some(b=>b.src==='awaken') ? ' is-awakened' : '') + (boosts.some(b=>b.src==='hiden') ? ' is-hiden' : '')
      : '';
    return `
    <div class="mm-move-card${cardCls}">
      <div class="mm-move-tier-badge">TIER<br>${mv.tier}</div>
      <div class="mm-move-info">
        <div class="mm-move-name">${dispName}<span class="mm-move-icon">${auraIcon}</span></div>
        ${boostLines}
        <div class="mm-move-stats">
          <span${cls('dmg')}>威力 ${upTxt('dmg', plainDmg, dispDmg)}</span>
          <span>消費ガッツ ${mv.gutsCost}</span>
          <span>CT ${mv.cooldown}秒</span>
          <span${cls('speed')}>${isAoe?'範囲拡大速度':'弾速'} ${upTxt('speed', plainSpeed, speedVal)}</span>
          <span${cls('range')}>射程 ${upTxt('range', mvPlain?mvPlain.range:null, mv.range)}</span>
        </div>
        <div class="mm-move-feature${isUp('feature')?' mm-move-up':''}">${[describeMoveFeatureText(mv), variantText].filter(Boolean).join('・')}</div>
      </div>
    </div>`;
  }).join('');
  return `<div class="mm-moves-list">${movesHtml}</div>`;
}

/* 「トレーニング」の章。上=いまの強さ(選ぶと変わる量が出る) / 下=絵の札10枚。
   絵は images/training/<キー>.webp(tools/explore_bake.mjs --only training で焼く)。 */
const mmStatOf = (k)=> MASTERMON_STATS.find(s=> s.key===k);
// 選んだメニューの上がり方を「ちから↑↑」の形で並べる。色はステータスの色
function trainFxHtml(t){
  const strong = t.up.length > 1;
  return t.up.map((u,i)=>`<i style="--sc:${mmStatOf(u.stat).color}">${mmStatOf(u.stat).label}${strong && !i ? '↑↑' : '↑'}</i>`).join('')
    + t.down.map(d=>`<i class="is-down">${mmStatOf(d.stat).label}↓</i>`).join('');
}
function buildMastermonTrainingHtml(mm, apt, preview){
  return `
    <div class="tr-train">
      <div class="tr-stats">${buildMastermonStatsColHtml(mm, apt, preview)}</div>
      <div class="mm-train-grid">${TRAINING_MENU.map(t=>`
        <button class="mm-train-btn${t.key===mastermonSelectedTraining ? ' active' : ''}" data-key="${t.key}" style="--sc:${mmStatOf(t.up[0].stat).color}">
          <img src="images/training/${t.key}.webp" alt="" draggable="false">
          <span class="mm-train-name">${t.label}</span>
          <span class="mm-train-fx">${mmStatOf(t.up[0].stat).label}${t.up.length > 1 ? '↑↑' : '↑'}</span>
        </button>`).join('')}</div>
    </div>`;
}
function mmTrainingFootHtml(mm){
  const t = TRAINING_MENU.find(x=> x.key===mastermonSelectedTraining);
  return `<div class="tr-foot-t">${t ? `<b>${t.label}</b><span class="tr-fx">${trainFxHtml(t)}</span>`
      : '<b>鍛えるメニューを選ぶ</b><span>選ぶと、上がる量が上の数字に出ます</span>'}</div>
    <button id="mastermonExecuteTrainBtn" class="tr-main-btn${(!t || mm.tickets<=0) ? ' is-blocked-btn' : ''}">トレ実行</button>`;
}
// 鍛えた直後: 中央の1体が喜び、上がったぶんの数字が立ちのぼる
function mmTrainPop(changes){
  const box = document.getElementById('mmTrainPops');
  box.innerHTML = Object.keys(changes).filter(k=> changes[k]).map((k,i)=>
    `<span style="--sc:${mmStatOf(k).color};--d:${i*0.12}s" class="${changes[k]<0 ? 'is-down' : ''}">${mmStatOf(k).label} ${changes[k]>0 ? '+' : ''}${changes[k]}</span>`).join('');
  box.classList.remove('is-on'); void box.offsetWidth; box.classList.add('is-on');
  if(stageShowing(document.querySelector('#mmDetailCardSlot .tr-model'))) lobbyStage3D.play('joy');
}

// マスモンのステータス倍率を任意のエンティティに適用する(プレイヤー本人にも、マルチプレイの
// マスモンbotにも共通で使う)
function applyMastermonStatsToEntity(ent, mm){
  if(!ent || !mm) return;
  const mults = mastermonEffectMults(mm);
  // 基礎値の加算(転生ぶん+基礎値アイテムぶん)は「倍率を掛ける前」に足す
  // (育成の倍率がそのまま乗るように)
  const rb = mastermonBaseBonus(mm);
  // 倍率を掛ける前の素の値。試合中のトレーニングカードで倍率を引き直すときの基準になる
  ent.mmRawMaxHp = ent.maxHp;
  ent.mmRawSpeed = ent.speed;
  ent.maxHp = Math.round((ent.maxHp + rb.hp) * mults.lifeMult);
  ent.hp = ent.maxHp;
  ent.speed = (ent.speed + rb.speed) * mults.speedMult;
  ent.mmMaxHpBase = ent.maxHp;    // 「マスモンぶんだけ」の値。差分の基準
  ent.mmSpeedBase = ent.speed;
  // 試合中に書き換える写し。**保存されているマスモンには影響させない**ので複製する
  ent.matchMm = cloneMatchMm(mm);
  // 試合開始時のステータス。HUDに出す「カードで変わったぶんの合計」の基準になる
  ent.matchMmBaseStats = Object.assign({}, ent.matchMm.stats);
  ent.mastermonDmgDealtMult = mults.dmgDealtMult;
  ent.mastermonDmgTakenMult = mults.dmgTakenMult;
  ent.mastermonGutsRegenMult = mults.gutsRegenMult;
  ent.mastermonCooldownMult = mults.cooldownMult;
  /* 技の強化(覚醒 + 秘伝の書)。**マスモンをエンティティへ適用するこの1か所で載せる**ので、
     自分・味方bot・マルチの相手のどれも同じ経路で乗る(載せ忘れる場所を作らない)。
     ・マルチ/ゴーストで届いた写しには解決済みの moveBoosts が入っている(mastermonSnapshot)
     ・古いバージョンから届いた写しには awakenBoost しか無いので、そのときはそれを使う
     ・手元のマスモン(ソロ・味方bot)は記録から、着ているスキンで解決する */
  const entSkin = (typeof entitySkinId==='function') ? entitySkinId(ent) : null;
  if(Array.isArray(mm.moveBoosts))      ent.moveBoosts = mm.moveBoosts;
  else if(mm.awakenBoost !== undefined) ent.moveBoosts = mm.awakenBoost ? [{ src:'awaken', kind:mm.awakenBoost }] : [];
  else ent.moveBoosts = (typeof mastermonMoveBoosts==='function') ? mastermonMoveBoosts(mm, entSkin) : [];
  // 古い読み手(1語で読む所)のために覚醒ぶんだけ残す。**正は moveBoosts。**
  const awOnly = ent.moveBoosts.find(b=>b && b.src==='awaken');
  ent.awakenBoost = awOnly ? awOnly.kind : null;
}
/* 試合中だけの写し。保存されているマスモンのオブジェクトをそのまま持つと、
   カードでステータスを書き換えたときに育成データまで変わってしまう。 */
function cloneMatchMm(mm){
  return { element:mm.element, level:mm.level||1, rebirth:mm.rebirth||0,
           apt:mm.apt ? Object.assign({}, mm.apt) : undefined,
           baseHp:mm.baseHp, baseSpd:mm.baseSpd,
           stats:Object.assign({}, mm.stats) };
}
/* 試合中の「仮のマスモン」を用意する。**この関数は今の数値を1つも変えない**(基準を控えるだけ)。
   マスモンを連れていない人・素のbotにもカードを効かせるため、種族の初期値で作る。 */
function ensureMatchMm(ent){
  if(!ent) return null;
  if(ent.matchMm) return ent.matchMm;
  const mm = { element:ent.element, level:1, rebirth:0, stats:mastermonInitialStats(ent.element) };
  const mults = mastermonEffectMults(mm);
  const rb = mastermonBaseBonus(mm);
  ent.matchMm = mm;
  ent.matchMmBaseStats = Object.assign({}, mm.stats);
  ent.mmRawMaxHp = ent.maxHp;
  ent.mmRawSpeed = ent.speed;
  ent.mmMaxHpBase = Math.round((ent.mmRawMaxHp + rb.hp) * mults.lifeMult);
  ent.mmSpeedBase = (ent.mmRawSpeed + rb.speed) * mults.speedMult;
  return mm;
}
/* 仮のマスモンから倍率を引き直す。**HPと移動速度は差分だけ動かす。**
   丸ごと入れ直すと、回復アイテムのHP上限アップや修行チケットの加算まで消えてしまう。 */
function refreshMatchMmEffects(ent){
  const mm = ent && ent.matchMm;
  if(!mm) return;
  const mults = mastermonEffectMults(mm);
  const rb = mastermonBaseBonus(mm);
  const maxHpBase = Math.round((ent.mmRawMaxHp + rb.hp) * mults.lifeMult);
  const speedBase = (ent.mmRawSpeed + rb.speed) * mults.speedMult;
  const dHp = maxHpBase - ent.mmMaxHpBase;
  ent.maxHp = Math.max(1, ent.maxHp + dHp);
  if(dHp > 0) ent.hp += dHp;                 // 上限が増えたぶんは今のHPにも足す(実質の回復)
  ent.hp = Math.max(1, Math.min(ent.hp, ent.maxHp));
  ent.speed = Math.max(1, ent.speed + (speedBase - ent.mmSpeedBase));
  ent.mmMaxHpBase = maxHpBase;
  ent.mmSpeedBase = speedBase;
  ent.mastermonDmgDealtMult = mults.dmgDealtMult;
  ent.mastermonDmgTakenMult = mults.dmgTakenMult;
  ent.mastermonGutsRegenMult = mults.gutsRegenMult;
  ent.mastermonCooldownMult = mults.cooldownMult;
}
/* トレーニングカードを1枚適用する。**効かせ方はここ1か所**(自分・bot・マルチの相手で共通)。
   strength は効き目の割り前(既定1=まるごと)。デス円盤石をチームで分け合うときだけ
   1/人数 を渡す。**上げ下げどちらも同じ割合で薄める**(上がりだけ薄めると得な話になる)。
   割り前が小さくても0にはしない(1未満は符号ぶんの1に丸める)=「分けたら何も起きない」を防ぐ。
   戻り値は実際に動いたステータスの差分(表示用)。 */
function applyTrainCardToEntity(ent, cardKey, strength){
  const mm = ensureMatchMm(ent);
  let changes = (typeof trainCardChanges==='function') ? trainCardChanges(mm, cardKey) : null;
  if(!mm || !changes) return null;
  const s = (strength==null) ? 1 : strength;
  if(s !== 1){
    const shared = {};
    Object.keys(changes).forEach(k=>{
      const v = changes[k] * s;
      shared[k] = (v===0) ? 0 : (Math.round(v) || Math.sign(v));
    });
    changes = shared;
  }
  // **上限(mastermonStatCap)を見ない。** 育てきったマスモンでカードが無駄にならないように
  Object.keys(changes).forEach(k=>{ mm.stats[k] = matchStatClamp(mm.stats[k] + changes[k]); });
  refreshMatchMmEffects(ent);
  // デス円盤石: 実際に効いた項目を履歴へ積む(倒されたとき新しい方から最大
  // DEATH_DISC_MAX_ITEMS 件が円盤石の中身になる)。カードも円盤石の継承もここを通るので、
  // 拾って受け継いだ力は自分の履歴にも入り、自分が倒されたらまた落ちる(力の連鎖)。
  (ent.matchTrainLog || (ent.matchTrainLog = [])).push(cardKey);
  return changes;
}

/* 試合中にトレーニングで変わった数値を**全部**まとめて返す(HUDのプレイヤー欄用)。

   変え方が2系統ある:
     ・カード      → ent.matchMm.stats を書き換える(基準は matchMmBaseStats)
     ・拾ったアイテム → ent.train*Mult / trainMaxHpBonus など直接の倍率・加算
   **どちらも「元から何%変わったか」に揃えて1つの表にする。** 同じ項目に両方が効いた
   ときは掛け合わせる(倍率どうしなので足し算にしない)。
   戻り値: [{ label, text, good }] 変わっていない項目は入らない。 */
const MATCH_BUFF_EXTRA_ORDER = ['弾速'];   // マスモンの倍率には無い、アイテムだけの項目
function matchTrainBoardRows(ent){
  if(!ent) return [];
  const ratio = new Map();
  const mul = (label, r)=>{
    if(!r || !isFinite(r) || Math.abs(r-1) < 0.001) return;
    ratio.set(label, (ratio.get(label) || 1) * r);
  };
  // カードぶん(合計)
  if(typeof matchTrainTotalEffects==='function'){
    for(const e of matchTrainTotalEffects(ent.matchMm, ent.matchMmBaseStats)) mul(e.label, 1 + e.pct/100);
  }
  // 拾ったアイテムぶん
  mul('技ダメ', ent.trainDmgMult);
  mul('被ダメ', ent.trainDmgTakenMult);
  mul('速さ',   ent.trainSpeedMult);
  mul('連射',   ent.trainCooldownMult ? 1/ent.trainCooldownMult : 1);
  mul('弾速',   ent.trainProjSpeedMult);
  // 最大HPの加算だけは倍率でないので、そのときの基準HPに対する割合へ直してから混ぜる
  if(ent.trainMaxHpBonus && ent.mmMaxHpBase) mul('最大HP', 1 + ent.trainMaxHpBonus/ent.mmMaxHpBase);
  const order = (typeof MATCH_EFFECT_LABELS!=='undefined' ? MATCH_EFFECT_LABELS : []).concat(MATCH_BUFF_EXTRA_ORDER);
  const lower = (typeof MATCH_EFFECT_LOWER_BETTER!=='undefined') ? MATCH_EFFECT_LOWER_BETTER : [];
  const rows = [];
  for(const label of order){
    if(!ratio.has(label)) continue;
    const pct = Math.round((ratio.get(label) - 1) * 100);
    if(pct === 0) continue;
    rows.push({ label, text:`${pct>0?'+':''}${pct}%`, good: lower.includes(label) ? (pct < 0) : (pct > 0) });
  }
  // 割合で表せないもの(消費ガッツの軽減)は実数のまま最後に付ける
  if(ent.trainGutsCostReduction) rows.push({ label:'消費ガッツ', text:`-${ent.trainGutsCostReduction}`, good:true });
  return rows;
}

/* ===== 試合中のトレーニングカード(画面) =====
   ・**試合は止めない。** 出ているあいだも動けるし撃てる。TRAIN_CARD_PICK_SEC 秒で自動的に決まる
     (マルチはホスト権威で止められないので、ソロだけ止めると挙動が2通りになる)
   ・**1組ずつ。** 出ている最中にもう1つ拾ったら待ち行列へ積む
   ・ゲスト(マルチ)は選んだ結果をホストへ送るだけ。効かせるのはホスト */
let trainCardState = null;          // { keys, endAt, raf }
const trainCardQueue = [];
/* 効き目は**ステータスの数字ではなく、それによって変わる各数値**で出す
   (ライフ+108 では強さが分からない。最大HP+24% と出す)。
   1項目1行。良い変化は青、悪い変化は赤。 */
const TRAIN_CARD_SHORT = { '最大HP':'HP', '技ダメ':'威力' };   // 667幅のカードに2列で入る長さにする
function trainCardDeltaRows(mm, key){
  const eff = mm ? trainCardEffects(mm, key) : [];
  if(!eff.length) return '';
  return eff.map(e=>
    `<span class="tc-card-delta ${e.good?'up':'down'}">${TRAIN_CARD_SHORT[e.label]||e.label}${e.pct>0?'+':''}${e.pct}<small>%</small></span>`).join('');
}
// カード1枚。絵は育てる画面のトレーニングと同じもの。説明文(ちから↑↑…)は増減と同じことなので数字だけを出す
function trainCardHtml(mm, k){
  return `<button class="tc-card" data-key="${k}">
    <span class="tc-card-name"><img src="images/training/${k}.webp" alt="" draggable="false">${trainCardMenu(k).label}</span>
    <span class="tc-card-deltas">${trainCardDeltaRows(mm, k) || '<span class="tc-card-delta up">ステータス上昇</span>'}</span>
  </button>`;
}
// 選んだトレーニングの絵が浮かび上がって消える(見た目だけ)
function popTrainCard(key){
  const hud = document.getElementById('hud'), d = document.createElement('div');
  if(!hud) return;
  d.className = 'tc-pop'; d.innerHTML = `<img src="images/training/${key}.webp" alt=""><b>${trainCardMenu(key).label}</b>`;
  d.addEventListener('animationend', (e)=>{ if(e.target === d) d.remove(); });
  hud.appendChild(d);
}
function showTrainCards(keys){
  const bar = document.getElementById('trainCardBar');
  if(!bar || !keys || !keys.length) return;
  if(trainCardState){ trainCardQueue.push(keys); return; }
  const mm = (typeof player!=='undefined' && player) ? ensureMatchMm(player) : null;
  trainCardState = { keys, endAt: performance.now() + TRAIN_CARD_PICK_SEC*1000, raf:0 };
  /* 選択肢が出ている間だけ #hud に印を付ける(hideTrainCardsで解除)。
     カードは画面の下(技パネルの上)へ移したので、場所が重なるのは操作ヒント帯(#tipBox)と
     キルフィード(#killFeed)の2つ。CSS側の #hud.tc-open がその2つを引っ込める
     (重ねると両方読めないので、選ばないと勝手に決まるカードを優先する)。 */
  document.getElementById('hud')?.classList.add('tc-open');
  bar.innerHTML =
    `<div class="tc-timer-track"><div class="tc-timer-fill" id="trainCardTimer"></div></div>
     <div class="tc-cards">${keys.map(k=> trainCardHtml(mm, k)).join('')}</div>`;
  bar.classList.remove('hidden');
  /* **click ではなく pointerdown で拾う。** ジョイスティックを握ったままだと
     2本目の指の click が来ないことがある(iOS)。試合中の他のボタン
     (FIRE・ダッシュ・技切替)も同じく pointerdown で処理している。 */
  bar.querySelectorAll('.tc-card').forEach(b=>b.addEventListener('pointerdown', (e)=>{
    e.preventDefault(); e.stopPropagation();
    pickTrainCard(b.dataset.key, false);
  }));
  const tick = ()=>{
    if(!trainCardState) return;
    const left = trainCardState.endAt - performance.now();
    // 残り時間は数字ではなく細いバーで見せる(縦を使わない・読まなくても分かる)
    const el = document.getElementById('trainCardTimer');
    if(el) el.style.width = Math.max(0, Math.min(100, left/(TRAIN_CARD_PICK_SEC*10))) + '%';
    // 試合が終わっていたら黙って消す(結果画面の上に残さない)
    if(game.over || !game.started){ hideTrainCards(); return; }
    if(left <= 0){ pickTrainCard(trainCardState.keys[Math.floor(Math.random()*trainCardState.keys.length)], true); return; }
    trainCardState.raf = requestAnimationFrame(tick);
  };
  tick();
}
function hideTrainCards(){
  if(trainCardState && trainCardState.raf) cancelAnimationFrame(trainCardState.raf);
  trainCardState = null;
  const bar = document.getElementById('trainCardBar');
  if(bar){ bar.classList.add('hidden'); bar.innerHTML = ''; }
  document.getElementById('hud')?.classList.remove('tc-open');
}
function pickTrainCard(key, auto){
  if(!trainCardState || trainCardState.keys.indexOf(key) < 0) return;
  hideTrainCards();
  resolveTrainCardForSelf(key, auto);
  if(trainCardQueue.length) showTrainCards(trainCardQueue.shift());
}
/* 自分のぶんを確定させる。
   ・ソロ / マルチのホスト → その場で効かせる(強化値は次のフル配信でゲストへ届く)
   ・マルチのゲスト        → 選んだ結果を入力に載せて送るだけ */
function resolveTrainCardForSelf(key, auto){
  const t = trainCardMenu(key);
  if(!t) return;
  if(typeof netState!=='undefined' && netState.mode==='multi' && !netState.isHost){
    if(typeof sendTrainCardPick==='function') sendTrainCardPick(key);
  } else if(typeof player!=='undefined' && player){
    applyTrainCardToEntity(player, key);
    if(typeof spawnDmgText==='function') spawnDmgText(player.x, player.y, player.z, t.label, '#9fd1ff');
    if(typeof netState!=='undefined' && netState.mode==='multi' && netState.isHost) hostForceFullNext = true;
  }
  playSe('train'); popTrainCard(key);
  pushToast(`${auto?'⌛ ':''}${t.label}：${t.desc}`);
}
// 試合の入口で必ず呼ぶ(前の試合のカードや待ち行列を持ち越さない)
/* 試合の入口で必ず呼ばれる関数なので、**死因の手がかりと連続キルの記録も
   ここで一緒に捨てる**(呼び元はui.jsに3か所・network.jsに1か所あり、そのどれもがここを通る) */
function resetTrainCards(){
  hideTrainCards(); trainCardQueue.length = 0; resetDeathCause();
  if(typeof resetKillStreakLog==='function') resetKillStreakLog();   // combat.js(ハイライト用)
}
/* 操作画面カスタマイズのあいだだけ、カードの見本を出す。
   普段は隠れている要素なので、出しておかないと大きさも位置も決められない。
   **見本は選べない**(タップはドラッグに使うため data-hud-drag 側が拾う)。 */
function showTrainCardSample(on){
  const bar = document.getElementById('trainCardBar');
  if(!bar) return;
  if(!on){ if(bar.dataset.sample){ delete bar.dataset.sample; hideTrainCards(); } return; }
  if(trainCardState) return;             // 何か出ているならそのまま使う
  bar.dataset.sample = '1';
  const mm = (typeof player!=='undefined' && player) ? player.matchMm : null;
  const keys = TRAINING_MENU.slice(0, TRAIN_CARD_COUNT).map(t=>t.key);
  bar.innerHTML =
    `<div class="tc-timer-track"><div class="tc-timer-fill" style="width:70%"></div></div>
     <div class="tc-cards">${keys.map(k=> trainCardHtml(mm, k)).join('')}</div>`;
  bar.classList.remove('hidden');
}

/* ===== ゴーストマスモン(他の人が育てたマスモンをソロの敵として出す) =====
   ・**ソロ専用。** マルチは部屋のシードで両側が同じ世界を作る前提なので混ぜない
   ・写しの形は mastermonSnapshot 1つ。差し込み方もマルチのマスモンbotと同じ
   ・取れなくても従来どおりの合成botになるだけで、遊べなくならない */
const GHOST_BOT_MAX = 8;            // 1試合に混ぜる上限(敵29体中)
const GHOST_LEVEL_RANGE = 15;       // 自分のマスモンLvとの差の上限。強すぎる相手を弾く
const GHOST_FETCH_LIMIT = 50;       // 取ってくる人数
const GHOST_CACHE_MS = 5*60*1000;   // 取り直す間隔(毎回引きに行かない)
let ghostCache = { at:0, list:[] };

// ロビーを開いたときに、間隔が空いていれば取り直す。失敗しても前の内容を残す
async function refreshGhosts(){
  if(!window.__aramonFetchGhosts) return;
  if(Date.now() - ghostCache.at < GHOST_CACHE_MS) return;
  ghostCache.at = Date.now();      // 失敗しても連打しない
  try{ ghostCache.list = (await window.__aramonFetchGhosts(GHOST_FETCH_LIMIT)) || []; }
  catch(err){ /* 取れなければ従来どおりの合成botで普通に遊べる */ }
}
// 試合が終わったら自分のマスモンを置いてくる(ログイン中だけ)
async function publishMyGhosts(){
  if(!accountState.loggedIn || !accountState.key || !window.__aramonPutGhost) return;
  const data = loadMastermons();
  const keys = Object.keys(data);
  if(!keys.length) return;
  const list = keys.map(k=>mastermonSnapshot(data[k],
    (typeof getEquippedSkin==='function') ? getEquippedSkin(k) : null));
  try{
    await window.__aramonPutGhost(accountState.key,
      { owner: getDisplayNameFromInput(), at: Date.now(), list });
  }catch(err){}
}
/* この試合に出すゴーストを選ぶ。**難易度の分岐はここ1か所**(呼び出し側では見ない)。
   ・自分は除く / **同じ人からは1体まで**(同じ名前が並ぶと嘘くさい)
   ・**転生回数は自分の回数で頭打ち**(上限+100/回がそのまま乗ると差が付きすぎる)
   ・マスモン未選択のときは出さない(比べる基準が無く、強さが釣り合わないため)
   ・**ふつう**: レベル差が離れすぎているものは使わず、使える中からランダムに選ぶ(従来どおり)
   ・**ハード**: レベル差は見ず、**育っている順(レベル→転生回数の高い順)に優先して選ぶ**
     (発注者決定「上位プレイヤーの育てたモンスターが入り乱れる」)。人ごとに一番育った1体を出し、
     その中から強い順に上限まで採る。 */
function pickGhostsForMatch(playerMmLevel, playerRebirth){
  if(!playerMmLevel || !ghostCache.list.length) return [];
  const myKey = accountState.loggedIn ? accountState.key : null;
  const hard = (typeof matchDifficultyApplies==='function') && matchDifficultyApplies()
             && (typeof matchDifficultyId==='function') && matchDifficultyId()==='hard';
  const finish = (g, m)=> Object.assign({}, m, {
    owner: g.owner || '',
    srcKey: g.key,   // 持ち主のアカウントキー(るすばん報告の宛先。ghostsノードで公開済みの値)
    rebirth: Math.min(Math.round(m.rebirth||0), playerRebirth),
  });
  if(hard){
    // 人ごとに一番育った1体(レベル→転生回数の高い順)を選び、それを強い順に並べる
    const picks = [];
    for(const g of ghostCache.list){
      if(myKey && g.key === myKey) continue;
      const usable = (g.list||[]).filter(m=>m && m.element && ELEMENTS[m.element] && m.stats);
      if(!usable.length) continue;
      let best = usable[0];
      for(const m of usable){
        if((m.level||1) > (best.level||1) ||
           ((m.level||1) === (best.level||1) && (m.rebirth||0) > (best.rebirth||0))) best = m;
      }
      picks.push({ g, m: best });
    }
    picks.sort((a,b)=> (b.m.level||1)-(a.m.level||1) || (b.m.rebirth||0)-(a.m.rebirth||0));
    return picks.slice(0, GHOST_BOT_MAX).map(p=> finish(p.g, p.m));
  }
  const out = [];
  for(const g of shuffle(ghostCache.list.slice())){
    if(myKey && g.key === myKey) continue;
    const usable = (g.list||[]).filter(m=>m && m.element && ELEMENTS[m.element] && m.stats &&
      Math.abs((m.level||1) - playerMmLevel) <= GHOST_LEVEL_RANGE);
    if(!usable.length) continue;
    const m = usable[Math.floor(Math.random()*usable.length)];
    out.push(finish(g, m));
    if(out.length >= GHOST_BOT_MAX) break;
  }
  return out;
}
/* チーム戦の敵として出すゴーストの積み荷を作る。**ホストだけが呼ぶ。**
   選び方も強さの縮め方もソロと同じ関数を通す(pickGhostsForMatch / capMastermonToLimit)ので、
   「同じ人から1体まで」「レベル差が離れすぎたら使わない」といった決まりが1か所のままになる。
   ここで作った一覧を部屋のシードへ載せて配るため、**全員が同じ相手を同じ強さで見る**
   (各自が引きに行くと相手も強さもバラバラになり、ホストとゲストで世界が食い違う)。
   【2026-09-07】難易度のbotPowerMult(ハードで1.3)もここで上限に掛ける。**ゴーストは
   「人間が1人もいないチームだけ」に入る=誰から見ても必ず敵**(pickGhostsForMatch/この関数の
   呼び出し元のコメント参照)なので、ここに掛けても自チーム(味方)の強さには一切触れない。
   自分の他のマスモン(hostMastermonBots。自チームの空き枠を優先的に埋める=味方になりうる)には
   意図的に掛けない ―― 掛けると難易度で味方まで強く/弱くなってしまう(発注者方針)。 */
function ghostBotsForRoom(){
  if(typeof pickGhostsForMatch!=='function') return [];
  const own = loadMastermons();
  const myMm = (game.selectedMastermonKey && own[game.selectedMastermonKey]) || null;
  const ghosts = pickGhostsForMatch(myMm ? myMm.level : null, mastermonRebirthCount(myMm));
  if(!ghosts.length) return [];
  // 縮める基準はホスト自身(hostMastermonBots と同じ。受け取ってから各自で縮めない)
  const limit = battleStatLimitOf(myMm, game.selectedElement);
  const botPowerMult = (typeof matchBotPowerMult==='function') ? matchBotPowerMult() : 1;
  if(botPowerMult !== 1) limit.total = Math.max(1, Math.round(limit.total * botPowerMult));
  // srcKey = 持ち主のアカウントキー(るすばん報告の宛先)。部屋のmetaへ載るが、ghostsノードで公開済みの値
  return ghosts.map(g=> Object.assign({}, capMastermonToLimit(g, limit), { owner: g.owner || '', srcKey: g.srcKey || '' }));
}
/* ===== るすばん報告(ゴーストの帰還報告) =====
   自分のマスモンの写し(ゴースト)が他の人の試合に出た結果を、持ち主に届ける。
   ・書く側: ゴーストが出た試合のプレイヤー(ソロ=本人/マルチ=ホスト)が
     試合終了時に reportGhostResults() で ghostReports/{持ち主キー} へ1件ずつ書く。
   ・読む側: 持ち主がロビーで refreshGhostNews()(5分キャッシュ。refreshGhostsと同じ流儀)で読み、
     未読があればロビー中央の自分の子に吹き出し(#ghostNewsPop)を出す。常設入口はマイページ。
   ・既読は端末ごと(localStorage)。試合の進行にも記録にも影響しない、お知らせだけの機能。 */
function reportGhostResults(){
  try{
    if(!window.__aramonPushGhostReport) return;
    if(netState.mode==='multi' && !netState.isHost) return;   // マルチはホストが代表で書く
    if(game.trainingRange || netState.raid) return;           // 訓練場・レイドにはゴーストが出ない
    if(typeof entities==='undefined' || !Array.isArray(entities)) return;
    const vsName = getDisplayNameFromInput() || '名無しのモンスター';
    for(const bot of entities){
      if(!bot || !bot.ghostOwnerKey) continue;
      // 自分のゴーストは来ない(pickGhostsForMatchが除外済み)が、念のため自分宛は飛ばす
      if(accountState.key && bot.ghostOwnerKey === accountState.key) continue;
      const atk = entities.find(e=> e && e.id===bot.lastAttackerId);
      const report = { at: Date.now(), mm: bot.name, k: bot.kills||0,
                       dead: !bot.alive, by: (!bot.alive && atk) ? displayNameFor(atk) : '',
                       vs: vsName };
      // 失敗しても試合の流れを止めない(報告は届かないだけ)
      try{ Promise.resolve(window.__aramonPushGhostReport(bot.ghostOwnerKey, report)).catch(()=>{}); }
      catch(err){}
    }
  }catch(err){ /* 報告に失敗しても試合の流れは止めない */ }
}
// ---- 読む側: キャッシュ・未読数・吹き出し ----
const GHOSTNEWS_SEEN_KEY = 'aramon_ghostnews_seen_v1';   // 最終閲覧ts(端末ごと。同期しない)
const GHOSTNEWS_CACHE_MS = 5*60*1000;                    // 取り直す間隔(refreshGhostsと同じ)
let ghostNewsCache = { at:0, list:[] };
function ghostNewsSeenTs(){ try{ return Number(localStorage.getItem(GHOSTNEWS_SEEN_KEY))||0; }catch(err){ return 0; } }
function markGhostNewsSeen(){
  try{ localStorage.setItem(GHOSTNEWS_SEEN_KEY, String(Date.now())); }catch(err){}
  updateGhostNewsPop();
}
function ghostNewsUnreadCount(){
  const seen = ghostNewsSeenTs();
  return ghostNewsCache.list.filter(r=> r && (r.at||0) > seen).length;
}
function updateGhostNewsPop(){
  const pop = document.getElementById('ghostNewsPop');
  if(pop) pop.classList.toggle('hidden', ghostNewsUnreadCount() <= 0);
}
// ロビーを開いたときに取り直す(refreshLobbyから)。ログイン中だけ。失敗しても遊びに影響しない
async function refreshGhostNews(){
  if(!accountState.loggedIn || !accountState.key || !window.__aramonFetchGhostReports){
    ghostNewsCache = { at:0, list:[] };   // ログアウト中は空(次のログイン後すぐ取り直せる)
    updateGhostNewsPop();
    return;
  }
  if(Date.now() - ghostNewsCache.at < GHOSTNEWS_CACHE_MS) return;
  ghostNewsCache.at = Date.now();   // 失敗しても連打しない
  try{ ghostNewsCache.list = (await window.__aramonFetchGhostReports(accountState.key)) || []; }
  catch(err){ /* 読めなくても遊びには影響しない */ }
  updateGhostNewsPop();
}
// ---- 専用ビュー(#ghostNewsOverlay) ----
function ghostNewsItemHtml(r){
  const esc = roomListEscape;
  const d = new Date(r.at||0);
  const p2 = (n)=> String(n).padStart(2,'0');
  // 日付だけだと同じ日の報告が並んだときに前後が分からないので、時刻(時:分)まで出す
  const date = (r.at ? `${d.getMonth()+1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())} ` : '');
  const mm = esc(r.mm||'あなたの子');
  const vs = esc(r.vs||'だれか');
  const fate = r.dead ? (r.by ? `${esc(r.by)}に倒された` : '力尽きた') : '最後まで生き残った';
  // 報告には名前しか無いので、同じ名前のマスモンの姿を出す(名前を変えた・別れた子は絵なし)
  const el = Object.entries(loadMastermons()).find(([, m])=> m.name === r.mm);
  return `<div class="ghostnews-item ${r.dead?'lost':'alive'}">
    <span class="ghostnews-pic">${el ? monShotImgTag(el[0], getEquippedSkin(el[0]) || null) : '👻'}</span>
    <span class="ghostnews-txt"><b>${mm}</b><i>${vs}の試合</i><em>${fate}</em></span>
    <span class="ghostnews-k"><b>${Math.round(r.k||0)}</b>撃破<i>${date}</i></span>
  </div>`;
}
function renderGhostNewsList(){
  const listEl = document.getElementById('ghostNewsList');
  if(!listEl) return;
  // 未ログイン時は説明行を隠す(「出かけています」と「ログインすると出かけます」が矛盾するため)
  const noteEl = document.getElementById('ghostNewsNote');
  if(noteEl) noteEl.classList.toggle('hidden', !(accountState.loggedIn && accountState.key));
  if(!accountState.loggedIn || !accountState.key){
    listEl.innerHTML = '<div class="ghostnews-empty"><b>あなたのマスモンを、他の人の試合へ</b>アカウントを作ると、育てたマスモンが留守のあいだに出かけて、結果を報告してくれます<button id="ghostNewsLoginBtn">ログイン / アカウント作成</button></div>';
    document.getElementById('ghostNewsLoginBtn').addEventListener('click', ()=>{ document.getElementById('ghostNewsOverlay').classList.add('hidden'); openAccountOverlay(false); });
    return;
  }
  const list = ghostNewsCache.list.filter(r=> r && r.at).slice().sort((a,b)=> (b.at||0)-(a.at||0));
  if(!list.length){
    listEl.innerHTML = '<div class="ghostnews-empty"><b>まだ報告はありません</b>あなたのマスモンが誰かの試合に出ると、ここに届きます</div>';
    return;
  }
  listEl.innerHTML = list.map(ghostNewsItemHtml).join('');
  fillMonShots(0);
}
function openGhostNewsOverlay(){
  renderGhostNewsList();
  document.getElementById('ghostNewsOverlay').classList.remove('hidden');
  markGhostNewsSeen();   // 開いたら既読(吹き出しを消す)
  // キャッシュが古ければ取り直し、開いたままなら描き直す(5分の間隔はrefreshGhostNews側が見る)
  const before = ghostNewsCache.at;
  Promise.resolve(refreshGhostNews()).then(()=>{
    if(ghostNewsCache.at !== before &&
       !document.getElementById('ghostNewsOverlay').classList.contains('hidden')) renderGhostNewsList();
  }).catch(()=>{});
}
{
  const pop = document.getElementById('ghostNewsPop');
  if(pop) pop.addEventListener('click', ()=> openGhostNewsOverlay());
  const openBtn = document.getElementById('openGhostNewsBtn');
  if(openBtn) openBtn.addEventListener('click', ()=>{
    lobbyCloseOverlay('myPageOverlay');   // マイページから開いたら、マイページは閉じる
    openGhostNewsOverlay();
  });
  const closeBtn = document.getElementById('closeGhostNewsBtn');
  if(closeBtn) closeBtn.addEventListener('click', ()=>{
    document.getElementById('ghostNewsOverlay').classList.add('hidden');
  });
}
// バトル開始時、選択中のマスモンのステータス倍率をプレイヤーに適用
function applyMastermonToPlayer(){
  if(!game.selectedMastermonKey) return;
  /* 保険: 遠征中の子は連れて行かない(素のモンスターとして戦う)。
     入口(参戦ボタン)で弾いているが、遠征に出した瞬間に選択を外し損ねても
     ここで必ず止まるようにしておく。 */
  if(typeof expeditionIsBusy==='function' && expeditionIsBusy(game.selectedMastermonKey)){
    game.selectedMastermonKey = null;
    return;
  }
  const data = loadMastermons();
  const mm = data[game.selectedMastermonKey];
  applyMastermonStatsToEntity(player, mm);
}
/* 試合開始時の技tier解放(ミューテーター「技強化」と技強化チケット)。

   **ソロもマルチもレイドも、必ずここ1か所を通す。** 以前は applyMastermonToPlayer() の中に
   書いてあり、その関数を呼ばないマルチ(部屋を作る/探す・チーム戦)では
   チケットもミューテーターも一切効いていなかった(2026-08-26 発注者報告)。
   マルチではステータス補正を「部屋の参加者情報」から当てる別の道を通るため、
   ステータスの適用とtierの解放は分けてある。

   呼ぶ場所は「その試合のtierが確定したあと」。訓練場とレイドは最初から全解放なので、
   ここで**チケットを消費しない**(消費だけして意味が無いのを防ぐ)。 */
function applyMatchStartTierBoost(){
  if(!player) return;
  if((player.moveTierUnlocked||1) >= 3) return;   // 訓練場・レイド: 既に全解放
  // ミューテーター「技tier2スタート」: 全員tier2からスタート(非公開中は常にfalse)
  const mutTierActive = (typeof mutatorTierStartActive==='function') && mutatorTierStartActive();
  if(mutTierActive){
    player.moveTierUnlocked = Math.max(player.moveTierUnlocked||1, 2);
    player.moveTierSelected = 2;
  }
  // 技強化チケット: ストックがあれば1つ消費して技tier2解放でスタート
  // (ミューテーター発動中はさらに1段上がりtier3解放でスタート)
  if(!game.selectedMastermonKey) return;
  const data = loadMastermons();
  const mm = data[game.selectedMastermonKey];
  if(mm && mm.nextMoveBoost > 0){
    const bumpTier = mutTierActive ? 3 : 2;
    player.moveTierUnlocked = Math.max(player.moveTierUnlocked||1, bumpTier);
    player.moveTierSelected = bumpTier;
    mm.nextMoveBoost--;
    saveMastermons(data);
    pushToast(mutTierActive ? '⚔️ 技強化チケット発動！技tier3解放でスタート' : '⚔️ 技強化チケット発動！技tier2解放でスタート');
  }
}

// 試合終了後：マスモン使用時はEXP付与、未登録の種族でチャンピオンを取った場合は登録を促す
/* overrides.damage を渡すと、経験値の計算だけその値を使う。
   レイドは与ダメージの桁が通常の試合と違うので、釣り合わせた値を渡すために使う。 */
function handleMastermonPostMatch(isWin, overrides){
  /* るすばん報告。リザルトの表示とは独立していて、毎試合必ず通るここで1回だけ書く
     (途中にreturnがあるので先頭に置く)。書く条件は reportGhostResults 側が持つ。 */
  reportGhostResults();
  const dmgForExp = (overrides && overrides.damage!=null) ? Math.round(overrides.damage) : Math.round(player.damageDealt);
  const infoEl = document.getElementById('mastermonResultInfo');
  const registerEl = document.getElementById('mastermonRegisterPrompt');
  infoEl.classList.add('hidden');
  registerEl.classList.add('hidden');

  if(game.selectedMastermonKey){
    const data = loadMastermons();
    const mm = data[game.selectedMastermonKey];
    if(mm){
      const killExpBonus = Math.round(player.mastermonKillExpBonus||0);
      // 戦歴(あゆみ): EXPと同じ試合1回ぶんを記録する。このあとの saveMastermons で一緒に保存される
      mmRecordMatch(mm, { kills: player.kills, damage: dmgForExp, isWin: !!isWin });
      // ミューテーター「報酬2倍」(非公開中は常に1)。ゴールド/ダイヤと同様EXPにも反映
      const mutRewardMultExp = (typeof mutatorRewardMult==='function') ? mutatorRewardMult() : 1;
      /* 【awardMastermonExp は mm を書き換えてから返す】ので、EXPバーに出す
         「試合前の位置」は**呼ぶ前に**控える。後から読むと伸び始めが伸び終わりと同じになる。 */
      const _expFromLevel = mm.level, _expFromExp = mm.exp, _expFromNeed = mastermonExpToNext(mm);
      // 難易度「ハード」は経験値も倍率が乗る(matchExpMult()が正。data.js)
      const hardExpMult = (typeof matchExpMult==='function') ? matchExpMult() : 1;
      const result = awardMastermonExp(mm, {
        kills: player.kills, damage: dmgForExp,
        survivalSec: Math.round(player.deathAt||matchTime), champion: !!isWin,
        xpMult: (netState.mode==='multi' ? 5 : 1) * mutRewardMultExp * hardExpMult, // マルチプレイは獲得経験値5倍
        bonusExp: killExpBonus, // マスモン撃破ボーナス(相手レベル×係数の積み立て)
      });
      saveMastermons(data);
      // EXPバーに出す値。**バーを描くのは呼び元(renderResultRewards)** で、ここは控えるだけ
      _rsExp = {
        fromLevel: _expFromLevel, fromExp: _expFromExp, fromNeed: _expFromNeed,
        toLevel: mm.level, toExp: mm.exp, toNeed: mastermonExpToNext(mm),
        levelsGained: result.levelsGained, expGain: result.expGain,
        capped: result.goldGain > 0, goldGain: result.goldGain,
        name: mm.name, bonusExp: killExpBonus,
      };
      if(result.goldGain>0){
        // レベル上限に達したマスモンは経験値の代わりにゴールドを獲得
        addWallet(result.goldGain, 0);
        updateAccountBar();
        /* このゴールドは倍率を掛けた**後**に財布へ入る額なので、台帳では倍率の下に
           1行として置く(合計 = 小計×倍率 + ボーナス)。台帳の外で財布だけ増えると、
           合計と実際の増えかたが食い違って見える。 */
        if(_rsLedger) _rsLedger.bonus.push({ label:'Lv上限ボーナス', gold: result.goldGain, dia: 0 });
      }
      /* 【文を組み立てない】EXPの見せ方は renderResultExpInfo() が
         「ラベル + 数値」の行にする。ここは値を控えるだけ(同じ数字を2か所で作らない)。 */
    }
    return;
  }

  {
    const data = loadMastermons();
    if(!data[player.element]){
      registerEl.classList.remove('hidden');
      registerEl.dataset.element = player.element;
      document.getElementById('mastermonRegisterName').value = '';
      // 登録した瞬間にこの試合の経験値を付与できるよう、成績を控えておく。
      // これをしないと「新規モンスターで試合→登録」した試合の経験値が消えてしまう。
      pendingRegisterMatchStats = {
        kills: player.kills, damage: dmgForExp,
        survivalSec: Math.round(player.deathAt||matchTime), champion: !!isWin,
        xpMult: (netState.mode==='multi' ? 5 : 1) * ((typeof mutatorRewardMult==='function') ? mutatorRewardMult() : 1)
              * ((typeof matchExpMult==='function') ? matchExpMult() : 1),   // ハードの経験値倍率
        bonusExp: Math.round(player.mastermonKillExpBonus||0),
      };
    }
  }
}
let pendingRegisterMatchStats = null;
document.getElementById('mastermonRegisterConfirmBtn').addEventListener('click', ()=>{
  const registerEl = document.getElementById('mastermonRegisterPrompt');
  const elementKey = registerEl.dataset.element;
  if(!elementKey) return;
  const name = document.getElementById('mastermonRegisterName').value;
  const data = loadMastermons();
  data[elementKey] = createMastermon(elementKey, name);
  // 登録した試合の経験値をその場で付与し、リザルトにも表示する
  let toastExpText = '';
  if(pendingRegisterMatchStats){
    const mm = data[elementKey];
    const st = pendingRegisterMatchStats;   // null に戻す前に控える(下の戦歴の記録が読む)
    // awardMastermonExp は mm を書き換えてから返すので、伸び始めの位置は呼ぶ前に控える
    const _expFromLevel = mm.level, _expFromExp = mm.exp, _expFromNeed = mastermonExpToNext(mm);
    const result = awardMastermonExp(mm, st);
    pendingRegisterMatchStats = null;
    _rsExp = {
      fromLevel: _expFromLevel, fromExp: _expFromExp, fromNeed: _expFromNeed,
      toLevel: mm.level, toExp: mm.exp, toNeed: mastermonExpToNext(mm),
      levelsGained: result.levelsGained, expGain: result.expGain,
      capped: result.goldGain > 0, goldGain: result.goldGain,
      name: mm.name, bonusExp: Math.round(st.bonusExp || 0),
    };
    // 戦歴(あゆみ): 登録のきっかけになった試合も1試合として記録する
    mmRecordMatch(mm, { kills: st.kills, damage: st.damage, isWin: st.champion });
    toastExpText = ` EXP+${result.expGain}`;
    // 画面の見せ方は下の relayoutResult() → renderResultExpInfo() が「ラベル + 数値」の行で作る
  }
  saveMastermons(data);
  // あゆみの記録遡り③登録直後(登録前に遊んでいた分をこの1体のrecへ取り込む)
  backfillMastermonRecs(elementKey);
  // そのまま再戦しても経験値が入るように、登録と同時にこのマスモンを選択状態にする
  game.selectedElement = elementKey;
  game.selectedMastermonKey = elementKey;
  updatePlayButtonsEnabled();
  // 登録直後に「マスモン」画面を開いた時、今登録したばかりのマスモンが表示されるようにする。
  // これをしないと、既に他のマスモンを登録済みの場合に古い選択(mastermonDetailKey)が
  // 残ったままとなり、「このマスモンで参戦する」を押しても新しく登録した方ではなく
  // 別のマスモンが選ばれてしまい、狙った試合で経験値が入らないように見える不具合があった。
  mastermonDetailKey = elementKey;
  registerEl.classList.add('hidden');
  renderSelectorCards();
  relayoutResult();   // 登録の帯が消えEXP欄が出る＝中身を描き直してから測り直す
  /* 【この経路だけバーが動かない事故を防ぐ】ここは演出が終わったあとにEXPが決まるので、
     タイムラインの「EXPバーが伸びる」段はもう過ぎている。単独で呼び直す。 */
  playExpBarSequence();
  pushToast('マスモンに登録しました！' + toastExpText);
});
document.getElementById('mastermonRegisterSkipBtn').addEventListener('click', ()=>{
  pendingRegisterMatchStats = null;
  document.getElementById('mastermonRegisterPrompt').classList.add('hidden');
  relayoutResult();   // 帯が1つ減ったぶん描き直して測り直す
});
function onPlayerDown(){
  /* レイドは checkRaidEnd() が「全滅 or 時間切れ or 討伐」で決着させるので、
     通常のリザルト処理へは進めない(倒れても仲間が戦っている間は続く)。
     そのぶん自分の視点が置き去りになるので、残っている味方を観戦する。
     ソロ・マルチどちらも同じ扱い(味方botしか残っていなくても観戦する)。 */
  if(game.raid){ startSpectating('力尽きました。残っている味方を観戦します'); return; }
  /* チーム戦: 味方(人間・bot問わず)が残っていれば試合は続くので観戦する。
     チームが全滅したときのリザルトは teamNoteDeath / checkTeamWin(combat.js)が出す。 */
  if(isTeamMatch() && player && player.teamId!=null &&
     teamMembers(player.teamId).some(m=>m!==player && m.alive)){
    startSpectating('倒れました。残っている仲間を観戦します');
    return;
  }
  /* 通常マルチで倒れたとき。**ホストとゲストで扱いを揃える。**
     以前はホストだけが問答無用で観戦へ入り(抜ける手段なし)、ゲストは問答無用で
     リザルトへ落ちていた。どちらを見たいかは本人にしか決められないので選ばせる。
     ・ホスト … 権威(authStateの配信)を続けるために観戦を既定にする。抜ける道は観戦バーの「🚪 リザルトへ」。
     ・ゲスト … 既定はこれまでどおりリザルト。観戦したい人のために選択肢を出す。 */
  if(netState.mode==='multi'){
    if(netState.isHost){
      startSpectating('あなたは敗退しました。生き残っているプレイヤーを観戦します');
      return;
    }
    if(typeof spectateCandidates==='function' && spectateCandidates().length){
      askGuestSpectateOrResult();
      return;
    }
  }
  showResult(false, downedPlacement());
}
/* 倒れた/抜けた時点の順位。生きたまま抜けるときは「今倒れたのと同じ順位」になる。
   計算を1か所にしておかないと、抜ける経路ごとに順位の出し方がずれる。 */
function downedPlacement(){
  const alive = entities.filter(e=>e.alive).length;
  if(player && player.placement) return player.placement;
  return (player && player.alive) ? Math.max(1, alive) : alive + 1;
}
/* ゲストが倒れたときの「観戦する / リザルトへ」。
   **枠は共通の確認ダイアログ(#mastermonDeleteConfirm)を使い回す** ―― 新しいオーバーレイを
   作るとスクロールロック除外の3か所(render.js/input.js)への追加が要るため。 */
let downChoiceOpen = false;
function askGuestSpectateOrResult(){
  const placement = downedPlacement();
  downChoiceOpen = true;
  showConfirmDialog({
    text: '倒れました。試合の続きを観戦しますか？（観戦中でもいつでもリザルトへ進めます）',
    yes: '👁 観戦する', no: '🚪 リザルトへ', danger: false,
    onYes: ()=>{ downChoiceOpen = false; startSpectating('観戦モードに入りました'); },
    onNo:  ()=>{ downChoiceOpen = false; showResult(false, placement); },
  });
}
/* 試合が先に終わったら、開いたままの選択肢を閉じる(リザルトの上に残さない)。
   自分が出したときだけ閉じる ―― 他の用事の確認ダイアログを巻き添えにしないため。 */
function closeDownChoiceIfOpen(){
  if(!downChoiceOpen) return;
  downChoiceOpen = false;
  closeConfirmDialog();
}
/* =====================================================================
   試合を途中で抜ける(HUDの☰ / 観戦バーの「🚪 リザルトへ」)

   一度始めたら死ぬまで抜けられず、着信や通知が来たらタブを閉じるしかなかった
   (閉じるとリザルトも報酬も段位も失われる)。
   **新しい終了経路は作らない。** 必ず既存の showResult()(通常戦)/ finishRaid()(レイド)を
   通すので、戦績・報酬・ランキング送信・マスモンEXPは普通に終えたときと1つも変わらない。
===================================================================== */
function canExitMatchNow(){
  return !!(game.started && !game.over && !game.trainingRange && player);
}
/* 自分が抜けると他人の試合まで終わってしまう立場か。
   ホストは authState を配信している当人で、network.js の loop は
   `game.started && !game.over` の間しか配信しない(=リザルトへ進んだ時点で権威が消える)。 */
function exitEndsMatchForOthers(){
  if(netState.mode!=='multi' || !netState.isHost) return false;
  return Object.keys(netState.humanPlayers||{}).filter(id=>id!==netState.myPlayerId).length > 0;
}
function requestMatchExit(){
  if(!canExitMatchNow()) return;
  const warnHost = exitEndsMatchForOthers();
  showConfirmDialog({
    text: game.explore
      ? (warnHost ? 'あなたはホストです。抜けると仲間の探検も終わります(仲間は素材をすべて持ち帰れます)。' : '') + `探検を途中でやめます。持ち帰れる素材は半分(${Math.round(EXPLORE_FAIL_KEEP_RATIO*100)}%)になります。全部持ち帰るにはベースキャンプの帰還ビーコンへ。`
      : warnHost
      ? 'あなたはホストです。抜けると参加中のプレイヤー全員の試合も終わります。ここまでの戦績と報酬は記録されます。'
      : 'この試合を抜けてリザルトへ進みます。ここまでの戦績と報酬はそのまま記録されます。',
    yes: game.explore ? '🚪 探検をやめる' : '🚪 リザルトへ抜ける', no: '続ける', danger: warnHost,
    onYes: doMatchExit,
  });
}
function doMatchExit(){
  if(!canExitMatchNow()) return;
  // レイドはリザルトの作り方が別(与ダメの記録もここが持つ)。ホストが落ちたときにゲストが
  // 通るのと同じ finishRaid(false) をそのまま使う
  if(game.raid){ if(typeof finishRaid==='function') finishRaid(false); return; }
  // 探検は途中で抜けると「力尽き/時間切れ」と同じ持ち帰り半分(帰還ビーコンで帰った扱いにはしない)
  if(game.explore){ exploreFinish('abandon'); return; }
  if(exitEndsMatchForOthers()){
    /* ホストが抜けると配信が止まる。何も言わずに止めるとゲストは
       HOST_SILENCE_TIMEOUT(5秒)の沈黙のあと「ホストとの接続が切れました」で終わる。
       **既にある matchEnd イベント**を先に流して、全員がその場で自分のリザルトへ進めるようにする
       (勝者なしなので winnerNetId は null。network.js の handleRoomEvent がそのまま扱う)。
       直前に authState を1回配信するのは combat.js の決着処理と同じ理由で、
       最後のHP・キル数を取りこぼさないため。 */
    try{
      if(window.__aramonPublishAuthState && typeof buildAuthStatePayload==='function'){
        window.__aramonPublishAuthState(netState.roomId, buildAuthStatePayload()).catch(()=>{});
      }
      if(window.__aramonPushEvent){
        window.__aramonPushEvent(netState.roomId, { kind:'matchEnd', winnerNetId:null, winnerName:null, ts:Date.now() });
      }
    }catch(err){}
  }
  showResult(false, downedPlacement());
}
/* 観戦を始める(自分が倒れて試合が続く場面)。視点を味方へ移して観戦バーを出すところまで。
   通常マルチのホスト敗退時とレイドで共用する。残っている味方が居なければ何もしない
   (レイドなら全滅として checkRaidEnd() が試合を終わらせる)。 */
function startSpectating(toastText){
  hostSpectating = true;
  if(typeof ensureSpectateTarget!=='function'){ updateSpectateBar(); return; }
  const t = ensureSpectateTarget();
  if(t){
    if(toastText) pushToast(toastText);
    if(typeof startCameraSnap==='function') startCameraSnap(t);
  }
  updateSpectateBar();
}
// 観戦中の小さい行「2/12人目・3撃破」。試合が進むと変わるのでHUDの更新から毎回呼ぶ(変わったときだけ書く)
function updateSpectateMeta(){
  const el = document.getElementById('spectateMeta'), t = getEntity(spectateTargetId);
  if(!el || !t) return;
  const list = spectateCandidates(), i = list.indexOf(t);
  const s = `観戦中 ${i>=0 ? `${i+1}/${list.length}` : ''}・${t.kills||0}撃破`;
  if(el.textContent !== s) el.textContent = s;
}
// 観戦バーの表示更新(観戦中のみ表示。対象名を反映)
function updateSpectateBar(){
  const bar = document.getElementById('spectateBar');
  if(!bar) return;
  const spectating = (typeof spectatingNow==='function' ? spectatingNow() : false)
    && typeof spectateTargetId!=='undefined' && spectateTargetId!=null;
  let shown = false;
  if(spectating){
    const t = getEntity(spectateTargetId);
    if(t){
      const face = document.getElementById('spectateFace'), url = entityFaceUrl(t);
      document.getElementById('spectateName').textContent = displayNameFor(t);
      if(url && face.getAttribute('src')!==url) face.src = url;
      face.style.visibility = url ? '' : 'hidden';
      if(bar.dataset.ent !== String(t.id)){ bar.dataset.ent = t.id; replayAnim(bar, 'sp-switch'); }   // 見る相手が替わった合図
      bar.classList.remove('hidden');
      updateSpectateMeta();
      shown = true;
    }
  }
  if(!shown) bar.classList.add('hidden');
  /* 【「試合を抜ける」を出す条件】チーム戦で自分が倒れ、**残っている味方がbotだけ**のとき。
     人が残っているなら、その人たちの試合を終わらせないので出さない(観戦だけ)。
     通常のバトル中には出さない ―― 試合の画面にボタンを増やさない。 */
  const exitBtn = document.getElementById('spectateExitBtn');
  if(exitBtn) exitBtn.classList.toggle('hidden', !(shown && spectateExitAllowed()));
}
/* 残っている味方が全員bot(人が1人もいない)か。人が居るあいだは抜けさせない。 */
function spectateExitAllowed(){
  if(!(typeof isTeamMatch==='function' && isTeamMatch())) return false;
  if(!player || player.teamId==null) return false;
  const mates = (typeof teamMembers==='function') ? teamMembers(player.teamId) : [];
  const humanLeft = mates.some(m=> m!==player && m.alive
    && (m.isPlayer || (typeof isNetworkedHuman==='function' && isNetworkedHuman(m))));
  return !humanLeft;
}
for(const [id, dir] of [['spectatePrevBtn', -1], ['spectateNextBtn', 1]]){
  document.getElementById(id).addEventListener('click', (e)=>{
    e.preventDefault(); e.stopPropagation();
    spectateNext(dir);
  });
}
/* 観戦をやめてリザルトへ。ホストは他の人の試合も終わるので☰と同じ確認を出す
   (判断も文言も requestMatchExit 1か所)。 */
document.getElementById('spectateExitBtn').addEventListener('click', (e)=>{
  e.preventDefault(); e.stopPropagation();
  requestMatchExit();
});
function onPlayerWin(){ showResult(true, 1); }

/* =====================================================================
   「⟳ もう一度」(リザルト → すぐ次の試合)

   連戦するのに「トップ画面へ」→「バトル開始」の2タップが要り、マルチでは
   replayBtn が部屋からも抜けるので、4人で遊ぶたびに部屋の作り直し・探し直しになっていた。
   ・ソロ … そのまま startGame()。入口の後始末(レイド/チーム/アリーナ/トレカ)は全部その中にある
   ・マルチ … **部屋に残ったまま**待機画面へ戻る。ホストが「スタート」を押せば次の試合が始まる
===================================================================== */
document.getElementById('replayAgainBtn').addEventListener('click', async ()=>{
  if(!canReplayAgain()) return;
  rsClearSequence();   // 【必須】連戦。残った演出のタイマーを断つ(後始末の5か所のうち1つ)
  const btn = document.getElementById('replayAgainBtn');
  btn.disabled = true;   // 部屋の後始末に await が入るので、その間の二度押しを止める
  try{
    document.getElementById('resultScreen').classList.add('hidden');
    document.getElementById('killFeed').innerHTML='';
    game.started = false;
    joinInProgress = false;
    hostSpectating = false;
    if(typeof spectateTargetId!=='undefined') spectateTargetId = null;
    updateSpectateBar();
    if(netState.mode!=='multi'){
      // ソロ: 直前と同じ設定でもう1試合(game.over は startGame が false に戻す)
      renderSelectorCards();
      startGame();
      return;
    }
    /* マルチ: 部屋はそのまま。**ここで syncNetStateToLobbyMode() を呼ばない** ――
       あれはロビーの選択から netState を作り直す関数で、今いる部屋の定員・モードを
       自分のロビー設定で上書きしてしまう(部屋とゲストで食い違う)。
       部屋を抜けるのは今までどおり「トップ画面へ」(replayBtn)の役目。 */
    netState.matchStarting = false;
    matchBeginning = false;
    if(hostCountdownTimer){ clearTimeout(hostCountdownTimer); hostCountdownTimer = null; }
    hostCountdownSnapshot = null;
    showRematchLobby();
    if(netState.isHost && netState.roomId){
      /* 【必須】部屋metaのシードを消してから「待機」へ戻す。
         ゲストの __aramonWaitForRoomSeed は「seed と fixedPlayers が載っていれば即座に解決」なので、
         前の試合のシードが残ったままだと、次の試合でゲストだけ**古いシードで世界を組み立てる**
         (地形もスポーンもホストと食い違う)。__aramonSetRoomSeed に null を渡すと
         その2つが消えるので、新しいシードが載るまでゲストは待てるようになる。 */
      try{ await window.__aramonSetRoomSeed(netState.roomId, null, null, null, null, null, netState.teamSize||1, netState.sub||null); }catch(err){}
      try{ await window.__aramonSetRoomStatus(netState.roomId, 'waiting'); }catch(err){}
    }
  } finally {
    btn.disabled = false;
  }
});
/* 試合のあと、同じ部屋のまま待機画面へ戻す。
   **enterLobbyForRoom() は呼ばない** ―― あれは部屋の購読(players/meta)を登録する関数で、
   2回目を呼ぶと同じ購読が二重に付く(部屋を出るまで外れない)。購読は試合中も生きているので、
   ここは画面を出して表示を作り直すだけでよい。 */
function showRematchLobby(){
  document.getElementById('startScreen').classList.remove('hidden');   // 待機パネルは背後にロビーが要る
  document.getElementById('lobbyScreen').classList.remove('hidden');
  document.getElementById('roomListScreen').classList.add('hidden');
  resetLobbyCountdownDisplay();
  showLobbyButtonsForRole();
  renderLobbyPlayerList();       // 中で人数の行と状態の行を作り直す
  updatePlayButtonsEnabled();
  renderSelectorCards();         // 試合でマスモンのEXP等が動いているので作り直す
}

document.getElementById('replayBtn').addEventListener('click', async ()=>{
  rsClearSequence();   // 【必須】演出のタイマーを断つ(後始末の5か所のうち1つ)
  // レイドは専用の後始末(game.raidを下ろしてロビーへ戻す)
  if(game.raid){ raidExit(); return; }
  document.getElementById('resultScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
  document.getElementById('killFeed').innerHTML='';
  game.started=false;
  joinInProgress = false;
  updatePlayButtonsEnabled();
  renderSelectorCards();
  if(netState.mode==='multi' && netState.roomId){
    await window.__aramonLeaveRoom(netState.roomId);
    netState.roomId=null; netState.isHost=false; netState.humanPlayers={}; netState.hostId=null;
    hostCountdownTimer && clearTimeout(hostCountdownTimer);
    hostCountdownTimer=null; hostCountdownSnapshot=null;
    netState.matchStarting=false; hostSpectating=false; matchBeginning=false;
    if(typeof spectateTargetId!=='undefined') spectateTargetId=null;
    updateSpectateBar();
  }
  /* 【必須】試合の名残を断ってロビーの選択へ戻す。
     これが無いと、直前の試合で立った netState.raid が残ったままロビーに戻り、
     そのまま出撃すると前と違うモードで始まる(実際に報告があった)。 */
  syncNetStateToLobbyMode();
});

let currentRankingMode = 'kills';
/* 段位ランキングだけの「今シーズン/通算」切り替え。既定は今シーズン(発注者決定)。
   対象は rank カテゴリ(rankPoint・rankRpSumの両サブタブ)。他のサブタブ切り替えと同じく
   切り替えたら loadRankingList() を呼び直す(絞り込みは renderRankRankingList 側)。 */
let currentRankingSeasonScope = 'season'; // 'season' | 'all'
let currentRankingMonster = 'all';
let currentRankingMapType = 'normal'; // 通常マップ / リアルマップ / チーム戦 / マスモン / 段位(タブの名前を流用しているだけで地形ではない)
// マスモン自身の記録(通常/リアルのどちらで遊んでも同じ値)。フィールド名がFirebase側の記録名そのもの。
/* 地形で分けない項目(フィールド名をそのまま索引に使う)。
   マスモン自身の記録と、アカウントの段位がここに入る。 */
const MASTERMON_RANK_MODES = ['mastermonLevel', 'mastermonRebirth', 'mastermonStatTotal', 'rankPoint', 'rankRpSum'];
/* 段位カテゴリのタブ。**行の作り方が他と違う**(モンスターではなくユーザーが主役)ので、
   loadRankingList はこの一覧で描画を振り分ける。 */
const RANK_TAB_MODES = ['rankPoint', 'rankRpSum'];
// カテゴリ(#rankingMapTabsのタブ)ごとに出すサブタブ。1か所にまとめてあるので、
// 種類を増やすときはここへ1行足すだけでよい(表に足せば自動で回る)。
const RANKING_TABS_BY_CATEGORY = {
  normal: [['kills','キル数'], ['damage','ダメージ数']],
  real:   [['kills','キル数'], ['damage','ダメージ数']],
  team:   [['kills','キル数'], ['damage','ダメージ数']],
  mastermon: [['mastermonLevel','マスモンLv'], ['mastermonRebirth','転生回数'], ['mastermonStatTotal','ステ合計']],
  rank:      [['rankPoint','段位'], ['rankRpSum','モンスター別RP']],
};
/* 【集計先の名前はここが正】カテゴリ → Firebase側のフィールド接尾辞。
   `kills` なら killsNormal / killsReal / killsTeam の3本に分かれて溜まる。
   **チーム戦はマップを問わず Team へ入る**(シングルの記録と混ぜない・発注者決定 2026-08-14)。
   送る側(firebase.js の __aramonSubmitScore)と読む側(ここ)で名前が食い違うと
   記録が消えたように見えるので、増やすときは両方に足す。 */
const RANKING_MAP_SUFFIX = { normal:'Normal', real:'Real', team:'Team' };
const RANKING_SCOPE_LABEL = { normal:'通常マップ', real:'リアルマップ', team:'チーム戦' };
// カテゴリを切り替えるたびにサブタブを組み直す。今のモードが新カテゴリに無ければ先頭へ落とす。
function renderRankingModeTabs(){
  const wrap = document.getElementById('rankingTabs');
  if(!wrap) return;
  const list = RANKING_TABS_BY_CATEGORY[currentRankingMapType] || RANKING_TABS_BY_CATEGORY.normal;
  if(!list.some(([m])=>m===currentRankingMode)) currentRankingMode = list[0][0];
  wrap.innerHTML = list.map(([m,label])=>
    `<button class="rank-tab${m===currentRankingMode?' active':''}" data-mode="${m}">${label}</button>`).join('');
  // 「今シーズン/通算」は段位カテゴリだけに出す(他のカテゴリはシーズンで分ける記録がない)
  const scopeWrap = ensureRankingSeasonScopeEl();
  scopeWrap.classList.toggle('hidden', currentRankingMapType !== 'rank');
}
/* 段位カテゴリだけに出す「今シーズン/通算」の切り替え。index.html/style.cssは触らず、
   既存のモンスターフィルター(#rankingMonsterFilterWrap)と同じ .custom-select の作りを
   そのままJSで組み立てて #rankingTabs の直後へ差し込む(新しい見た目を発明しない)。
   一度だけ組み立てる(2回目以降は既存の要素をそのまま返す)。 */
function ensureRankingSeasonScopeEl(){
  let wrap = document.getElementById('rankingSeasonScopeWrap');
  if(wrap) return wrap;
  wrap = document.createElement('div');
  wrap.id = 'rankingSeasonScopeWrap';
  wrap.className = 'custom-select hidden';
  wrap.innerHTML = `<button type="button" class="custom-select-btn" id="rankingSeasonScopeBtn"></button>` +
    `<div class="custom-select-menu hidden" id="rankingSeasonScopeMenu"></div>`;
  const tabsEl = document.getElementById('rankingTabs');
  tabsEl.parentNode.insertBefore(wrap, tabsEl.nextSibling);
  const btn = document.getElementById('rankingSeasonScopeBtn');
  const menu = document.getElementById('rankingSeasonScopeMenu');
  // 「今シーズン」がどのシーズンかは SEASON_LABEL(data.js)で示す。「シーズン2」等を直書きしない
  const seasonLabel = `今シーズン(${typeof SEASON_LABEL!=='undefined' ? SEASON_LABEL : ''})`;
  const options = [['season', seasonLabel], ['all', '通算']];
  menu.innerHTML = options.map(([v,l])=>
    `<div class="custom-select-item${v===currentRankingSeasonScope?' active':''}" data-value="${v}">${l}</div>`).join('');
  btn.textContent = (options.find(([v])=>v===currentRankingSeasonScope) || options[0])[1];
  const closeMenu = ()=>menu.classList.add('hidden');
  btn.addEventListener('click', (e)=>{ e.stopPropagation(); menu.classList.toggle('hidden'); });
  menu.querySelectorAll('.custom-select-item').forEach(item=>{
    item.addEventListener('click', (e)=>{
      e.stopPropagation();
      menu.querySelectorAll('.custom-select-item').forEach(i=>i.classList.remove('active'));
      item.classList.add('active');
      currentRankingSeasonScope = item.dataset.value;
      btn.textContent = item.textContent;
      closeMenu();
      loadRankingList(currentRankingMode);
    });
  });
  document.addEventListener('click', (e)=>{ if(!wrap.contains(e.target)) closeMenu(); });
  return wrap;
}
let rankingOpenedFrom = 'result';
function populateRankingMonsterFilter(){
  const wrap = document.getElementById('rankingMonsterFilterWrap');
  const btn = document.getElementById('rankingMonsterFilterBtn');
  const menu = document.getElementById('rankingMonsterFilterMenu');
  if(!wrap || wrap.dataset.built) return;
  wrap.dataset.built = '1';
  const options = [{ value:'all', label:'総合(全モンスター)' }]
    .concat(Object.keys(ELEMENTS).map(key=>({ value:key, label:ELEMENTS[key].label })));
  menu.innerHTML = options.map(o=>`<div class="custom-select-item${o.value==='all'?' active':''}" data-value="${o.value}">${o.label}</div>`).join('');
  const closeMenu = ()=>menu.classList.add('hidden');
  btn.addEventListener('click', (e)=>{
    e.stopPropagation();
    menu.classList.toggle('hidden');
  });
  menu.querySelectorAll('.custom-select-item').forEach(item=>{
    item.addEventListener('click', (e)=>{
      e.stopPropagation();
      menu.querySelectorAll('.custom-select-item').forEach(i=>i.classList.remove('active'));
      item.classList.add('active');
      currentRankingMonster = item.dataset.value;
      btn.textContent = item.textContent;
      closeMenu();
      loadRankingList(currentRankingMode);
    });
  });
  document.addEventListener('click', (e)=>{
    if(!wrap.contains(e.target)) closeMenu();
  });
}
async function openRankingScreen(fromTitle){
  rankingOpenedFrom = fromTitle ? 'title' : 'result';
  populateRankingMonsterFilter();
  renderRankingModeTabs();
  document.getElementById('rankingScreen').classList.remove('hidden');
  document.getElementById('resultScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.add('hidden');
  await loadRankingList(currentRankingMode);
}
const RANK_CROWN = { 1:{ color:'#ffd700', glow:'rgba(255,215,0,0.7)' }, 2:{ color:'#dfe6ee', glow:'rgba(223,230,238,0.6)' }, 3:{ color:'#cd7f32', glow:'rgba(205,127,50,0.6)' } };
// scoresの1レコードからkills/damageを通常/リアル/チーム戦別に取り出す。
// killsNormal等はこの機能を追加した後に試合を送信したレコードにしか無いので、
// 未移行の旧データ(kills/damageのみ)は読み取り時にも通常マップの実績として引き継ぐ(リアル・チーム戦は0扱い)。
function mmMapStat(r, statName, mapType){
  const field = statName + (RANKING_MAP_SUFFIX[mapType] || RANKING_MAP_SUFFIX.normal);
  if(r[field]!=null) return r[field]||0;
  return mapType==='normal' ? (r[statName]||0) : 0;
}
// ある値(キル/ダメージ)で満たせる最上位の称号を返す
function highestTitleOf(type, value){
  if(typeof TITLES==='undefined') return null;
  let best = null;
  for(const t of TITLES){ if(t.type===type && (value||0)>=t.n){ if(!best || t.n>best.n) best = t; } }
  return best;
}
// 単一の記録値が満たす最上位称号をアイコンで返す(マイ記録用)
function statTitleChip(type, value){
  const t = highestTitleOf(type, value);
  return t ? `<span class="rank-title-chip" title="${t.name}（${titleCondText(t)}）">${titleIconHtml(t)}</span>` : '';
}
// ランキングの記録が満たす称号(最上位のキル称号＋ダメージ称号)をアイコンで表示
// mapType('normal'/'real')に応じて通常/リアルマップどちらの記録を見るか切り替える
function recordTitleBadgesHtml(r, mapType){
  const chips = [];
  const kt = highestTitleOf('matchKills', mmMapStat(r,'kills',mapType));
  const dt = highestTitleOf('matchDamage', mmMapStat(r,'damage',mapType));
  if(kt) chips.push(`<span class="rank-title-chip" title="${kt.name}（${titleCondText(kt)}）">${titleIconHtml(kt)}</span>`);
  if(dt) chips.push(`<span class="rank-title-chip" title="${dt.name}（${titleCondText(dt)}）">${titleIconHtml(dt)}</span>`);
  return chips.length ? `<span class="rank-titles">${chips.join('')}</span>` : '';
}
// マスモン名は長くても「…」で切らず、枠幅に収まるよう文字数に応じて字を小さくする
const RANK_MM_MAX_PX = 96;   // 名前チップに使える横幅
function rankMastermonHtml(name){
  if(!name) return '';
  const safe = String(name).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const chars = String(name).length + 2;   // 『』の2文字ぶんも幅を取る
  const size = Math.max(7, Math.min(10, Math.floor(RANK_MM_MAX_PX / chars)));
  return `<span class="rank-mastermon" style="font-size:${size}px">『${safe}』</span>`;
}
/* =====================================================================
   段位ランキング

   scores は「ユーザー名 × モンスター」で1件なので、そのまま並べると
   同じ人が何行も出るうえ主役がモンスターになる。段位はアカウントの記録なので、
   **ユーザー名でまとめ直してから**並べる。
   モンスター別の取り分(rankRpSum)は端末側の集計(loadRank().elem)がそのまま入っている。
===================================================================== */
function rankEscape(s){
  return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
// scoresの全行 → ユーザー1人1行 { name, rp, elems:[{element,rp}] }
function aggregateRankRows(rows){
  const byUser = new Map();
  for(const r of rows||[]){
    const nm = r.name || '名無しのモンスター';
    let u = byUser.get(nm);
    if(!u){ u = { name:nm, rp:0, elems:[] }; byUser.set(nm, u); }
    // 段位ポイントはアカウントの値なので、どの行にも同じ値が入る(念のため最大を採る)
    u.rp = Math.max(u.rp, r.rankPoint||0);
    if(r.element && r.rankRpSum) u.elems.push({ element:r.element, rp:Math.round(r.rankRpSum) });
  }
  for(const u of byUser.values()){
    // 稼ぎの大きい順。マイナスは末尾に来る
    u.elems.sort((a,b)=>b.rp-a.rp);
  }
  return [...byUser.values()];
}
/* 1行に出すモンスター別RPの数。一覧の幅は420px固定で、名前を主役の大きさで残すと
   きれいに置けるのはここまで(3件にすると3つ目が途中で切れる)。
   全部の内訳は「モンスター別RP」タブで見せる。 */
const RANK_ELEM_CHIP_MAX = 2;
function rankElemChipsHtml(elems){
  if(!elems || !elems.length) return '';
  const html = elems.slice(0, RANK_ELEM_CHIP_MAX).map(e=>{
    const label = ELEMENTS[e.element] ? ELEMENTS[e.element].label : e.element;
    const sign = e.rp > 0 ? '+' : '';
    return `<span class="rankrp-chip" title="${rankEscape(label)} ${sign}${e.rp} RP">` +
      `<img class="rankrp-ico" src="${imgSrcFor(`monsters/${e.element}`)}" data-ext-idx="0" alt=""` +
      ` onerror="handleMonsterImgError(this, 'monsters/${e.element}')">` +
      `<b class="${e.rp<0?'dn':'up'}">${sign}${e.rp}</b></span>`;
  }).join('');
  const rest = elems.length - RANK_ELEM_CHIP_MAX;
  return `<span class="rankrp-chips">${html}${rest>0?`<span class="rankrp-more">+${rest}</span>`:''}</span>`;
}
/* =====================================================================
   ランキングで「自分」を見つける(C-5)

   照合できるのは**表示名だけ**。ランキングの記録(scores/{名前}__{モンスター})には
   アカウントのキーが入っていない(firebase.js の __aramonSubmitScore が送っている中身を確認済み。
   より確かな手がかりを増やすには送る側=別担当のファイルを変える必要がある)。
   そのままだと同名や既定の「名無しのモンスター」で**他人を自分として光らせる**ので、
   確からしさを2段に分けて扱う:

     ・ログイン中 … アカウント名は accounts/{名前} がキーで**重複を作れない**
       (作成時に「この名前は既に使われています」で弾かれる)。しかもログインすると
       表示名はアカウント名で上書きされる(applyAccountNameAsDisplayName)。
       よって**名前の一致 = 本人**と断言してよい。
     ・未ログイン … 誰でも同じ名前を名乗れる。**既定の「名無しのモンスター」と空欄は照合しない**
       (全員がこの名前になるので必ず誤検出する)。自分で付けた名前のときだけ、
       「あなた」と断言せず「同じ表示名」として控えめに印を付ける。
   ===================================================================== */
const RANK_DEFAULT_NAME = '名無しのモンスター';
function rankMyIdentity(){
  if(typeof accountState!=='undefined' && accountState.loggedIn && accountState.name){
    return { name: accountState.name, sure:true };
  }
  const el = document.getElementById('playerNameInput');
  const raw = el ? (el.value||'').trim().slice(0,12) : '';
  if(!raw || raw === RANK_DEFAULT_NAME) return null;   // 誰でも同じ名前 = 照合できない
  return { name: raw, sure:false };
}
// 行に付ける印。断言できるときだけ「あなた」と言う
function rankMeChip(me){
  return me.sure ? '<span class="rank-me-chip">あなた</span>'
                 : '<span class="rank-me-chip is-maybe">同じ表示名</span>';
}
// 一覧に出す並びと同じ数え方で、任意の位置の順位を出す(同点は同順位・次は人数ぶん飛ぶ)
function rankAtIndex(sorted, idx, valueOf){
  let prev = null, rank = 0;
  for(let i=0; i<=idx; i++){
    const sc = valueOf(sorted[i]);
    rank = (prev!==null && sc===prev) ? rank : i+1;
    prev = sc;
  }
  return rank;
}
/* 一覧の末尾に固定する「あなた #N」の行。**50位圏外の人にも自分の順位を見せる**のが目的。
   行の中身は一覧とまったく同じ組み立て関数(bodyOf)を通すので、見た目が二重管理にならない。
   戻り値: { html, row, rank } 見つからない/すでに一覧に出ているときは null。 */
function rankMineTail(sorted, shownCount, nameOf, valueOf, bodyOf, me){
  if(!me) return null;
  let idx = -1;
  for(let i=0; i<sorted.length; i++){ if(nameOf(sorted[i]) === me.name){ idx = i; break; } }
  if(idx < 0 || idx < shownCount) return null;
  const rank = rankAtIndex(sorted, idx, valueOf);
  return { row: sorted[idx], rank,
    html: `<div class="rank-mine-sep">${shownCount}位まで表示中 ── あなたの順位</div>`
        + `<div class="rank-row rank-row-me is-outside">${rankMeChip(me)}<span class="rk">#${rank}</span>${bodyOf(sorted[idx], rank)}</div>` };
}
// 自分が見つからなかったときの案内(表示名を決めていない人に「なぜ出ないか」を伝える)
function rankNoIdentityHint(me){
  return me ? '' : '<div class="rank-mine-sep">自分の順位を出すには、👤マイページで表示名を決めるかログインしてください</div>';
}

// 順位の見出し(同点は同順位・次は人数ぶん飛ぶ)を付けながら行を組む。
// `rankrp-row` は段位用の詰めた並び(名前と内訳を1行に入れるため間隔を狭くしてある)。
function rankRowsHtml(items, valueOf, bodyOf, nameOf, me, rowClass = 'rankrp-row'){
  let prevScore = null, prevRank = 0;
  return items.map((it,i)=>{
    const score = valueOf(it);
    const rank = (prevScore!==null && score===prevScore) ? prevRank : i+1;
    prevScore = score; prevRank = rank;
    const crown = RANK_CROWN[rank];
    const crownHtml = crown ? `<span class="rank-crown" style="color:${crown.color}; text-shadow:0 0 8px ${crown.glow};">👑</span>` : '';
    // 自分の行は色を変えて印を付ける(照合の確かさは rankMyIdentity が決める)
    const isMe = !!(me && nameOf && nameOf(it) === me.name);
    return { rank, isMe, html:`<div class="rank-row ${rowClass}${crown?' rank-row-top':''}${isMe?' rank-row-me':''}">${crownHtml}${isMe?rankMeChip(me):''}<span class="rk">#${rank}</span>${bodyOf(it, rank)}</div>` };
  });
}
/* 描いた行を画面へ出す。**上位3件は左の表彰台、4件目から右の一覧。どのタブもここを通す。**
   podiumOf(item) → { name, value(HTML可), element, skinId, sub } */
const RANK_PODIUM_COUNT = 3;
function paintRanking(listEl, items, built, podiumOf, me, tail){
  document.getElementById('rankingPodium').innerHTML = built.slice(0, RANK_PODIUM_COUNT).map((b,i)=>{
    const p = podiumOf(items[i], b.rank);
    const art = !p.element ? ''
      : p.skinId ? `<img class="rkp-art" src="${skinPreviewSrc(p.skinId, 'front')}" alt="">`
      : `<img class="rkp-art" src="${imgSrcFor(`monsters/${p.element}`)}" data-ext-idx="0" alt="" onerror="handleMonsterImgError(this, 'monsters/${p.element}')">`;
    return `<div class="rkp-col rkp-n${i+1}" style="--rkp-c:${(RANK_CROWN[b.rank]||RANK_CROWN[3]).color}">
      ${b.isMe ? rankMeChip(me) : ''}${art}
      <div class="rkp-base"><b class="rkp-num">${b.rank}</b>
        <div class="rkp-name">${rankEscape(p.name)}</div>
        <div class="rkp-sub">${p.sub || ''}</div>
        <div class="rkp-val">${p.value}</div></div></div>`;
  }).join('');
  const rest = built.slice(RANK_PODIUM_COUNT);
  listEl.innerHTML = (rest.length ? rest.map(b=>b.html).join('') : `<div class="rank-empty">${RANK_PODIUM_COUNT+1}位からの記録はまだありません</div>`)
    + (tail ? tail.html : rankNoIdentityHint(me));
  listEl.scrollTop = 0;
}
// 一覧の代わりに出す一言(読み込み中・記録なし・失敗)。表彰台は空にする
function paintRankingMessage(listEl, text){
  document.getElementById('rankingPodium').innerHTML = '';
  listEl.innerHTML = `<div class="rank-empty">${text}</div>`;
}
/* 段位タブの描画。**行の主役はユーザー名。** モンスターのアイコンは
   「モンスター別RP」の内訳チップの中だけに出す(誰の記録かを先に読ませる)。 */
function renderRankRankingList(listEl, mode, rows){
  const me = rankMyIdentity();            // 誤検出しない照合のしかたは rankMyIdentity 参照
  const SHOWN = 50;                       // 一覧に並べる件数(圏外の自分は末尾に固定で足す)
  /* 「今シーズン/通算」の絞り込み。行のseasonはfirebase.jsの送信時にseasonStateKey()で
     付けている。**シーズンを持たない古い行(この対応より前の記録)は「今シーズン」には
     含めない**(いつのシーズンか分からない=過去の記録として扱う)。「通算」は従来どおり
     全部を対象にする(rowsをそのまま使う)。 */
  const seasonNow = (typeof seasonStateKey==='function') ? seasonStateKey() : null;
  const scopedRows = currentRankingSeasonScope==='season'
    ? (rows||[]).filter(r=>r.season && r.season===seasonNow)
    : (rows||[]);
  let mine = null, built, tail = null, shown, podiumOf;
  if(mode === 'rankPoint'){
    let users = aggregateRankRows(scopedRows).filter(u=>u.rp > 0);
    if(currentRankingMonster !== 'all'){
      users = users.filter(u=>u.elems.some(e=>e.element===currentRankingMonster));
    }
    users.sort((a,b)=>b.rp-a.rp);
    const nameOf = (u)=> u.name;
    const valueOf = (u)=> u.rp;
    const bodyOf = (u,rank)=>{
      const p = rankView(u.rp);
      if(me && u.name===me.name && !mine) mine = { rank, val:u.rp, rankName:{ text:p.label, imgs:rankEmblemLayers(p.cur.id, { div:p.div }).map(n=> rankEmblemSrc(n, true)) },
        element: u.elems[0] ? u.elems[0].element : null,      // シェア画像に出す絵は一番稼いだ子
        monsterLabel: u.elems[0] && ELEMENTS[u.elems[0].element] ? ELEMENTS[u.elems[0].element].label : '' };
      return `<span class="rankrp-mark" style="--rank-color:${p.cur.color}">${p.emblem(30)}<i>${p.label}</i></span>` +
             `<span class="rank-who"><span class="rankrp-user">${rankEscape(u.name)}</span>${rankElemChipsHtml(u.elems)}</span>` +
             `<span class="rv">${u.rp}<em>RP</em></span>`;
    };
    podiumOf = (u)=>{
      const p = rankView(u.rp);
      return { name:u.name, element:u.elems[0] ? u.elems[0].element : null,   // 絵は一番稼いだ子
        sub:`<span class="rkp-tier" style="color:${p.cur.color}">${p.emblem(19)}${p.label}</span>`, value:`${u.rp}<em>RP</em>` };
    };
    shown = users.slice(0,SHOWN);
    built = rankRowsHtml(shown, valueOf, bodyOf, nameOf, me);
    tail = rankMineTail(users, SHOWN, nameOf, valueOf, bodyOf, me);
  } else {
    // モンスター別RP: 「ユーザー名 × モンスター」の取り分そのままを並べる
    let recs = scopedRows.filter(r=>r.element && r.rankRpSum);
    if(currentRankingMonster !== 'all') recs = recs.filter(r=>r.element===currentRankingMonster);
    recs = recs.slice().sort((a,b)=>(b.rankRpSum||0)-(a.rankRpSum||0));
    const nameOf = (r)=> r.name || RANK_DEFAULT_NAME;
    const valueOf = (r)=> Math.round(r.rankRpSum||0);
    const bodyOf = (r,rank)=>{
      const v = Math.round(r.rankRpSum||0);
      const nm = nameOf(r);
      const label = ELEMENTS[r.element] ? ELEMENTS[r.element].label : r.element;
      const skinUrl = r.skin && typeof skinnedIconDataUrl==='function' ? skinnedIconDataUrl(r.skin) : null;
      const icon = skinUrl
        ? `<img class="rank-icon" src="${skinUrl}" alt="">`
        : `<img class="rank-icon" src="${imgSrcFor(`monsters/${r.element}`)}" data-ext-idx="0" alt="" onerror="handleMonsterImgError(this, 'monsters/${r.element}')">`;
      if(me && nm===me.name && !mine) mine = { rank, val:v, element:r.element, skinId:r.skin||null, monsterLabel:label };
      return `${icon}<span class="rank-who"><span class="rankrp-user">${rankEscape(nm)}</span><span class="rankrp-elem">${rankEscape(label)}</span></span>` +
             `<span class="rv ${v<0?'dn':'up'}">${v>0?'+':''}${v}<em>RP</em></span>`;
    };
    podiumOf = (r)=>({ name:nameOf(r), element:r.element, skinId:r.skin||null,
      sub:rankEscape(ELEMENTS[r.element] ? ELEMENTS[r.element].label : r.element),
      value:`${valueOf(r)>0?'+':''}${valueOf(r)}<em>RP</em>` });
    shown = recs.slice(0,SHOWN);
    built = rankRowsHtml(shown, valueOf, bodyOf, nameOf, me);
    tail = rankMineTail(recs, SHOWN, nameOf, valueOf, bodyOf, me);
  }
  if(!built.length){
    paintRankingMessage(listEl, 'まだ記録がありません');
    setRankShareTarget(false, null);
    return;
  }
  // 50位圏外でも自分の順位は必ず見せる(tail が bodyOf を通しているので mine もそこで埋まる)
  paintRanking(listEl, shown, built, podiumOf, me, tail);
  setRankShareTarget(false, mine && {
    rank: mine.rank,
    title: `${RANKING_MODE_LABEL[mode] || mode}ランキング`,
    valueLabel: mode==='rankPoint' ? '段位ポイント' : '獲得RP',
    valueText: `${mode!=='rankPoint' && mine.val>0 ? '+' : ''}${mine.val} RP`,
    element: mine.element || null, skinId: mine.skinId || null,
    monsterLabel: mine.monsterLabel || '',
    chips: [mine.rankName || '段位'],
  });
}
async function loadRankingList(mode){
  const listEl = document.getElementById('rankingList');
  paintRankingMessage(listEl, '読み込み中…');
  setRankShareTarget(false, null);   // 読み直しの間はシェアできない
  if(!window.__aramonFetchRanking){
    paintRankingMessage(listEl, 'ランキング機能が利用できません');
    return;
  }
  // kills/damageは通常マップ/リアルマップ/チーム戦で別カウンタ(killsNormal等)に集計しているので、
  // モードとカテゴリタブから実際に索引する項目名を組み立てる。マスモン自身の記録はカテゴリ別に分けない。
  const isMastermonMode = MASTERMON_RANK_MODES.includes(mode);
  const field = isMastermonMode ? mode : (mode + (RANKING_MAP_SUFFIX[currentRankingMapType] || RANKING_MAP_SUFFIX.normal));
  const fetchCount = currentRankingMonster==='all' ? 50 : 300;
  const rows = await window.__aramonFetchRanking(field, fetchCount);
  if(!rows){
    paintRankingMessage(listEl, '読み込みに失敗しました');
    return;
  }
  // 段位タブは行の作り方がまるごと違う(主役がユーザー名・1人1行)ので専用の描画へ回す
  if(RANK_TAB_MODES.includes(mode)){ renderRankRankingList(listEl, mode, rows); return; }
  let filtered = currentRankingMonster==='all' ? rows : rows.filter(r=>r.element===currentRankingMonster);
  // 同じスコアは同じ順位にする(次の順位は人数ぶん飛ぶ = 一般的な競技順位)
  const scoreOf = (r)=> isMastermonMode ? (r[mode]||0) : mmMapStat(r, mode, currentRankingMapType);
  if(isMastermonMode){
    // マスモンを選んでいない記録(mastermonName無し)は除外してから並べる
    filtered = filtered.filter(r=>r.mastermonName).sort((a,b)=>scoreOf(b)-scoreOf(a));
  } else {
    // Firebase側の索引(killsNormal等)は旧データに存在せず並び順に反映されないため、
    // 読み取り時のフォールバック込みの値で改めて並べ直す
    filtered = filtered.slice().sort((a,b)=>scoreOf(b)-scoreOf(a));
  }
  const SHOWN = 50;                 // 一覧に並べる件数(圏外の自分は末尾に固定で足す)
  const top = filtered.slice(0, SHOWN);
  if(top.length===0){
    paintRankingMessage(listEl, 'まだ記録がありません');
    return;
  }
  const me = rankMyIdentity();      // 誤検出しない照合のしかたは rankMyIdentity 参照
  let mine = null;
  const nameOf = (r)=> r.name || RANK_DEFAULT_NAME;
  const valText = (score)=> mode==='mastermonLevel' ? `Lv.${score}` : mode==='mastermonRebirth' ? `★${score}` : score;
  // 行の中身。**一覧と「あなた #N」の行で同じものを通す**(見た目を二重に持たない)
  const bodyOf = (r, rank)=>{
    const score = scoreOf(r);
    const val = valText(score);
    const nm = nameOf(r);
    // 記録時に装備していたスキンがあればそのアイコンを表示(なければ通常のモンスター画像)
    let iconHtml = '';
    if(r.element){
      const skinUrl = r.skin && typeof skinnedIconDataUrl==='function' ? skinnedIconDataUrl(r.skin) : null;
      iconHtml = skinUrl
        ? `<img class="rank-icon" src="${skinUrl}" alt="">`
        : `<img class="rank-icon" src="${imgSrcFor(`monsters/${r.element}`)}" data-ext-idx="0" alt="" onerror="handleMonsterImgError(this, 'monsters/${r.element}')">`;
    }
    const mmHtml = rankMastermonHtml(r.mastermonName);
    // マスモン自身の記録タブは地形の区別が無いので、称号バッジは通常マップ扱いで見る
    const titleHtml = (typeof recordTitleBadgesHtml==='function') ? recordTitleBadgesHtml(r, isMastermonMode ? 'normal' : currentRankingMapType) : '';
    if(me && nm===me.name && !mine) mine = { r, rank, val };   // シェア用に自分の行を控える
    return `${iconHtml}<span class="rank-who"><span class="rn">${rankEscape(nm)}</span>${mmHtml}</span>${titleHtml}<span class="rv">${val}</span>`;
  };
  const tail = rankMineTail(filtered, SHOWN, nameOf, scoreOf, bodyOf, me);
  const unit = mode==='kills' ? '<em>キル</em>' : '';   // ダメージは桁が多いので数字だけ(何の数かはタブで分かる)
  const podiumOf = (r)=>({ name:nameOf(r), element:r.element, skinId:r.skin||null,
    sub:r.mastermonName ? `『${rankEscape(r.mastermonName)}』` : '', value:`${valText(scoreOf(r))}${unit}` });
  paintRanking(listEl, top, rankRowsHtml(top, scoreOf, bodyOf, nameOf, me, ''), podiumOf, me, tail);
  const scopeLabel = isMastermonMode ? 'マスモン' : (RANKING_SCOPE_LABEL[currentRankingMapType] || RANKING_SCOPE_LABEL.normal);
  setRankShareTarget(false, mine && {
    rank: mine.rank,
    title: `${RANKING_MODE_LABEL[mode] || mode}ランキング（${scopeLabel}）`,
    valueLabel: RANKING_MODE_LABEL[mode] || mode,
    valueText: String(mine.val),
    element: mine.r.element, skinId: mine.r.skin || null,
    monsterLabel: mine.r.mastermonName || (ELEMENTS[mine.r.element] ? ELEMENTS[mine.r.element].label : ''),
    chips: [scopeLabel],
  });
}
document.getElementById('viewRankingBtn').addEventListener('click', ()=>openRankingScreen(false));
document.getElementById('titleRankingBtn').addEventListener('click', ()=>openRankingScreen(true));
document.getElementById('closeRankingBtn').addEventListener('click', ()=>{
  document.getElementById('rankingScreen').classList.add('hidden');
  const menu = document.getElementById('rankingMonsterFilterMenu');
  if(menu) menu.classList.add('hidden');
  if(rankingOpenedFrom==='title'){
    document.getElementById('startScreen').classList.remove('hidden');
  } else {
    document.getElementById('resultScreen').classList.remove('hidden');
  }
});
// サブタブはカテゴリ切替のたびに renderRankingModeTabs() が中身を作り直すので、
// クリックは親要素(#rankingTabs)への委譲で受ける(要素ごとの張り直しが要らない)。
document.getElementById('rankingTabs').addEventListener('click', (e)=>{
  const tab = e.target.closest('.rank-tab');
  if(!tab) return;
  document.querySelectorAll('.rank-tab').forEach(t=>t.classList.remove('active'));
  tab.classList.add('active');
  currentRankingMode = tab.dataset.mode;
  loadRankingList(currentRankingMode);
});
document.querySelectorAll('.rank-map-tab').forEach(tab=>{
  tab.addEventListener('click', ()=>{
    document.querySelectorAll('.rank-map-tab').forEach(t=>t.classList.remove('active'));
    tab.classList.add('active');
    const t = tab.dataset.maptype;
    /* **カテゴリ名は RANKING_TABS_BY_CATEGORY の鍵がそのまま正。**
       ここに種類を列挙していたため、後から足した `rank` が 'normal' に落ちて
       段位タブでキル数ランキングが出ていた(実機で報告あり)。表を見るだけにする。 */
    currentRankingMapType = RANKING_TABS_BY_CATEGORY[t] ? t : 'normal';
    renderRankingModeTabs();   // サブタブの中身をカテゴリに合わせて作り直す(今シーズン/通算の表示切替もここで行う)
    loadRankingList(currentRankingMode);
  });
});

let myStatsOpenedFrom = 'result';
let myStatsModeTab = 'solo';
function openMyStatsScreen(fromTitle){
  myStatsOpenedFrom = fromTitle ? 'title' : 'result';
  document.getElementById('myStatsScreen').classList.remove('hidden');
  document.getElementById('resultScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.add('hidden');
  renderMyStats();
}
document.querySelectorAll('.mystat-mode-tab').forEach(tab=>{
  tab.addEventListener('click', ()=>{
    document.querySelectorAll('.mystat-mode-tab').forEach(t=>t.classList.remove('active'));
    tab.classList.add('active');
    myStatsModeTab = tab.dataset.mode;
    renderMyStats();
  });
});
function renderMyStats(){
  const allStats = loadLocalStats() || defaultLocalStats();
  const stats = allStats[myStatsModeTab] || defaultModeStats();
  const derived = computeDerivedStats(stats);
  // 段位はモード(ソロ/マルチ/チーム戦)で分かれないアカウントの記録なので、どのタブでも同じものを出す
  const rk = (typeof loadRank==='function') ? loadRank() : null;
  const rkNow = rk ? rankView(rk.rp) : null;
  const rkBest = rk ? (RANKS.find(x=>x.id===rk.best) || RANKS[0]) : null;
  /* 「モンスター別」のセクションは撤去した(2026-08-28)。個体の記録はマスモン詳細の
     「あゆみ」タブが引き継ぐ。**stats.byElement 自体は消さない**(称号の判定が読む)。
     空いたぶん、既にある値から出せる通算の記録(勝率・キル・与ダメージ)を足した。 */
  const winRate = (stats.totalMatches>0) ? ((stats.totalWins||0) / stats.totalMatches * 100) : 0;
  /* チーム戦はK/Dを出さない ―― 自分が倒れてもチームが勝てるので「死亡数=負け数」が
     成り立たず、K/Dが数えられない。代わりに平均キルを出し、勝率はチーム優勝率と明記する */
  const isTeamTab = (myStatsModeTab==='team');
  const avgKills = (stats.totalMatches>0) ? (stats.totalKills||0)/stats.totalMatches : 0;
  /* 左の札。立ち絵は**このタブでいちばん多く使った子**(記録が無ければロビーで選んでいる子)。
     モンスターごとの数字はここに並べない(あゆみの役目)。 */
  const used = Object.entries(stats.byElement||{}).filter(([k,v])=>ELEMENTS[k] && v.matches>0).sort((x,y)=>y[1].matches-x[1].matches)[0];
  const elem = used ? used[0] : (game.selectedElement || 'suezo');
  const skinId = (typeof getEquippedSkin==='function') ? getEquippedSkin(elem) : null;
  const art = `<div class="myr-art">${monShotImgTag(elem, skinId || null)}</div>`;
  const me = rankMyIdentity();
  document.getElementById('myStatsCard').style.setProperty('--myr-c', rkNow ? rkNow.cur.color : 'var(--amber)');
  setTimeout(()=> fillMonShots(0), 0);
  document.getElementById('myStatsCard').innerHTML = `
    <div class="myr-name">${rankEscape(me ? me.name : RANK_DEFAULT_NAME)}</div>
    ${art}
    <div class="myr-used">${used ? `よく使う ${ELEMENTS[elem].label}・${used[1].matches}試合` : ''}</div>
    ${rkNow ? `<div class="myr-tier">
      <div class="myr-tier-row">${rkNow.emblem(46)}<b>${rkNow.label}</b><span class="myr-rp">${rk.rp} RP</span></div>
      <div class="myr-bar"><i style="width:${(rkNow.pct*100).toFixed(1)}%"></i></div>
      <div class="myr-tier-sub"><span>${rkNow.nextLabel ? `${rkNow.nextLabel}まで ${rkNow.left}` : '最高の段位です'}</span>
        <span>最高 <em style="color:${rkBest.color}">${rankEmblemHtml(rkBest.id, { size:18, frame:false })}${rkBest.name}</em></span></div></div>` : ''}`;
  const num = (v)=> Number(v||0).toLocaleString();
  const big = (label, value, chip)=>`<div class="myr-big"><div class="myr-l">${label}${chip||''}</div><div class="myr-v">${value}</div></div>`;
  const small = (label, value)=>`<div class="myr-cell"><div class="myr-l">${label}</div><div class="myr-v">${value}</div></div>`;
  document.getElementById('myStatsOverall').innerHTML =
      big('最高キル', num(stats.bestKills), statTitleChip('matchKills', stats.bestKills||0))
    + big('最高ダメージ', num(stats.bestDamage), statTitleChip('matchDamage', stats.bestDamage||0))
    + big(isTeamTab ? 'チーム優勝率' : '勝率', `${winRate.toFixed(1)}<small>%</small>`)
    + small('試合', num(stats.totalMatches))
    + small('勝利', num(stats.totalWins))
    + small('キル', num(stats.totalKills))
    + (isTeamTab ? small('平均キル', avgKills.toFixed(1)) : small('K/D', derived.kd.toFixed(2)))
    + small('平均ダメージ', num(Math.round(derived.avgDamage)))
    + small('与ダメージ合計', num(stats.totalDamage));
}
document.getElementById('viewMyStatsBtn').addEventListener('click', ()=>openMyStatsScreen(false));
// レイドのリザルトから直接レイドランキングへ
document.getElementById('viewRaidRankBtn').addEventListener('click', ()=>openRaidRanking());
document.getElementById('titleMyStatsBtn').addEventListener('click', ()=>openMyStatsScreen(true));
document.getElementById('closeMyStatsBtn').addEventListener('click', ()=>{
  document.getElementById('myStatsScreen').classList.add('hidden');
  if(myStatsOpenedFrom==='title'){
    document.getElementById('startScreen').classList.remove('hidden');
  } else {
    document.getElementById('resultScreen').classList.remove('hidden');
  }
});

/* =====================================================================
   管理者画面
===================================================================== */
const ADMIN_PASSWORD = '0008';
const ADMIN_EXCLUDE_NAME = 'おりょう';
// レイドの試合ログ(raidResult)の表示名。raidShowResultで付ける値と1対1
const ADMIN_RAID_RESULT_LABEL = { defeated:'討伐成功', best:'自己ベスト更新', died:'力尽きた', timeup:'時間切れ' };
let adminPassInput = '';
/* 試合ログの控えは**2つ持つ**。
   ・adminMatchLogsCache = 管理者(おりょう)を除いたもの。「何人が遊んでいるか」を見る
     プレイ状況の集計はこちら(管理者の動作確認まで人数に混ざると実態が見えない)。
   ・adminMatchLogsAll   = 全部。**レイド分析はこちら**(発注者指示 2026-08-11)。
     レイドは管理者も本気で遊ぶコンテンツなので、除くと母数が減って推奨値の質が落ちる。 */
let adminMatchLogsCache = null;
let adminMatchLogsAll = null;
let adminSelectedPeriod = 'all';
let adminSelectedMap = null;
let adminSelectedMonster = null;
let adminPlayerSort = 'last';     // プレイヤー一覧の並び(last=最近遊んだ順 / count=回数順)
let adminStatSubtab = 'sum';      // プレイ状況タブ内のサブタブ(sum=まとめ / count=プレイ回数 / player=プレイヤー情報 / recent=直近プレイ)
let adminSelectedPlayer = null;   // プレイヤー情報で詳細表示中のプレイヤー名

function updateAdminPassDots(){
  const dots = document.querySelectorAll('#adminPassDots .admin-pass-dot');
  dots.forEach((d,i)=> d.classList.toggle('filled', i < adminPassInput.length));
}

document.getElementById('adminEntryBtn').addEventListener('click', ()=>{
  adminPassInput = '';
  updateAdminPassDots();
  document.getElementById('adminPassError').classList.add('hidden');
  document.getElementById('adminPassScreen').classList.remove('hidden');
  document.getElementById('startScreen').classList.add('hidden');
});
document.getElementById('adminPassCancelBtn').addEventListener('click', ()=>{
  document.getElementById('adminPassScreen').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
});
function adminPassFail(){
  document.getElementById('adminPassError').classList.remove('hidden');
  setTimeout(()=>{
    document.getElementById('adminPassScreen').classList.add('hidden');
    document.getElementById('startScreen').classList.remove('hidden');
  }, 700);
}
document.querySelectorAll('#adminPassKeypad button').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    const k = btn.dataset.k;
    if(document.getElementById('adminPassError').classList.contains('hidden')===false) return;
    if(k==='clear'){ adminPassInput=''; }
    else if(k==='back'){ adminPassInput = adminPassInput.slice(0,-1); }
    else if(adminPassInput.length<4){ adminPassInput += k; }
    updateAdminPassDots();
    if(adminPassInput.length===4){
      if(adminPassInput===ADMIN_PASSWORD){
        document.getElementById('adminPassScreen').classList.add('hidden');
        openAdminScreen();
      } else {
        adminPassFail();
      }
    }
  });
});

let adminFetchFailed = false;
async function fetchAdminMatchLogs(force){
  if(adminMatchLogsCache && !force) return adminMatchLogsCache;
  adminFetchFailed = false;
  if(!window.__aramonFetchMatchLogs){ adminMatchLogsAll = []; adminMatchLogsCache = []; return adminMatchLogsCache; }
  const rows = await window.__aramonFetchMatchLogs();
  if(rows===null){
    // nullは「本当にデータが0件」ではなく「取得自体に失敗した」ことを示す
    // (Firebaseの読み取り権限がmatchLogsパスに無い場合など)。0件と混同しないよう区別する。
    adminFetchFailed = true;
    adminMatchLogsAll = [];
    adminMatchLogsCache = [];
    return adminMatchLogsCache;
  }
  adminMatchLogsAll = rows.filter(r=> !!r);
  adminMatchLogsCache = adminMatchLogsAll.filter(r=> r.name !== ADMIN_EXCLUDE_NAME);
  return adminMatchLogsCache;
}
function adminMonthKeyOf(ts){
  const d = new Date(ts||0);
  return `${d.getFullYear()}年${String(d.getMonth()+1).padStart(2,'0')}月`;
}
function adminFilterByPeriod(logs, period){
  if(period==='all') return logs;
  return logs.filter(r=> adminMonthKeyOf(r.ts)===period);
}
// 汎用の自前ドロップダウン(マップ/モンスター選択用)。呼ばれるたびに選択肢を作り直すので、
// トグル用のクリックリスナーだけdataset.boundで一度きり登録する。
// 横棒グラフのHTMLを組む。entries=[{label,count}], 最大値基準で幅を割合表示
function adminBarChartHtml(entries, color){
  if(!entries.length) return '<div class="rank-empty">記録がありません</div>';
  const max = Math.max(1, ...entries.map(e=>e.count));
  return entries.map(e=>{
    const pct = Math.round(e.count/max*100);
    return `<div class="admin-bar-row">
      <span class="admin-bar-label">${roomListEscape(e.label)}</span>
      <span class="admin-bar-track"><span class="admin-bar-fill" style="width:${pct}%;background:${color||'#f4c430'}"></span></span>
      <span class="admin-bar-count">${e.count}</span>
    </div>`;
  }).join('');
}
// 月フィルタ(全期間＋各月)のボタン列を作る
function renderAdminMonthFilter(logs){
  const months = Array.from(new Set(logs.map(r=>adminMonthKeyOf(r.ts)))).sort().reverse();
  if(adminSelectedPeriod!=='all' && !months.includes(adminSelectedPeriod)) adminSelectedPeriod = 'all';
  const opts = [{ v:'all', l:'全期間' }].concat(months.map(m=>({ v:m, l:m })));
  const wrap = document.getElementById('adminMonthFilter');
  wrap.innerHTML = opts.map(o=>`<button class="admin-month-btn${o.v===adminSelectedPeriod?' active':''}" data-period="${o.v}">${o.l}</button>`).join('');
  wrap.querySelectorAll('.admin-month-btn').forEach(b=> b.onclick = ()=>{ adminSelectedPeriod = b.dataset.period; renderAdminData(); });
}
function adminFmtDate(ts){ if(!ts) return '—'; const d=new Date(ts); return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`; }
function adminFmtDateTime(ts){ if(!ts) return '—'; const d=new Date(ts); return `${adminFmtDate(ts)} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; }
// 記録は誰でも書き込める場所にあるので、画面へ出す文字は必ず roomListEscape を通す
function adminMapLabel(r){ return MAPS[r.map] ? MAPS[r.map].label : roomListEscape(r.mapLabel || r.map || '?'); }
function adminMonLabel(r){ return ELEMENTS[r.element] ? ELEMENTS[r.element].label : roomListEscape(r.elementLabel || r.element || '?'); }
// モード表示。レイドは別枠だが、ソロ/マルチも記録してあるので括弧で添える
function adminModeLabel(r){
  if(r.ch) return '毎週の挑戦';
  if(r.mode==='explore') return r.coop ? '探検(協力)' : '探検';
  // 'team' は2026-08-28以降のログだけ(それ以前のチーム戦はmultiに含まれ区別できない)
  const co = r.mode==='team' ? 'チーム戦' : r.mode==='multi' ? 'マルチ' : 'ソロ';
  return r.raid ? `レイド(${co})` : co;
}
// 1試合の長さ。古いログにはsecが無いので「—」にする(0と区別する)
function adminSecLabel(r){
  if(typeof r.sec!=='number' || r.sec<=0) return '—';
  return `${Math.floor(r.sec/60)}:${String(r.sec%60).padStart(2,'0')}`;
}
// 勝敗。winを持たない古いログは空欄(負けと決めつけない)
function adminWinLabel(r){ return typeof r.win!=='boolean' ? '' : (r.win ? '勝' : '負'); }

function renderAdminData(){
  renderAdminSummary();
  const totalEl = document.getElementById('adminTotalMatches');
  if(adminFetchFailed){
    totalEl.textContent = '取得に失敗しました(Firebaseの読み取り権限をご確認ください)';
    totalEl.classList.add('admin-total-line-error');
    document.getElementById('adminMapChart').innerHTML = '';
    document.getElementById('adminMonsterChart').innerHTML = '';
    document.getElementById('adminRaidChart').innerHTML = '';
    document.getElementById('adminHourChart').innerHTML = '';
    document.getElementById('adminPlayerList').innerHTML = '<div class="rank-empty">読み込みエラーのため表示できません</div>';
    return;
  }
  totalEl.classList.remove('admin-total-line-error');
  const logs = adminMatchLogsCache || [];
  // --- プレイ回数タブ(月フィルタあり) ---
  renderAdminMonthFilter(logs);
  const filtered = adminFilterByPeriod(logs, adminSelectedPeriod);
  const raidFiltered = filtered.filter(r=>r.raid);
  totalEl.textContent = `合計プレイ回数　${filtered.length}回（レイド ${raidFiltered.length}回）`;
  const mapEntries = Object.keys(MAPS)
    .map(k=>({ label:MAPS[k].label, count: filtered.filter(r=>r.map===k).length }))
    .sort((a,b)=> b.count-a.count);
  document.getElementById('adminMapChart').innerHTML = adminBarChartHtml(mapEntries, '#5aa6ff');
  const monEntries = Object.keys(ELEMENTS)
    .map(k=>({ label:ELEMENTS[k].label, count: filtered.filter(r=>r.element===k).length }))
    .sort((a,b)=> b.count-a.count);
  document.getElementById('adminMonsterChart').innerHTML = adminBarChartHtml(monEntries, '#f4c430');
  // レイド結果別(討伐成功/自己ベスト更新/力尽きた/時間切れ)
  const raidResultEntries = Object.entries(ADMIN_RAID_RESULT_LABEL)
    .map(([k,label])=>({ label, count: raidFiltered.filter(r=>r.raidResult===k).length }))
    .sort((a,b)=> b.count-a.count);
  document.getElementById('adminRaidChart').innerHTML = raidFiltered.length
    ? adminBarChartHtml(raidResultEntries, '#a24bff') : '<div class="rank-empty">記録がありません</div>';
  /* 時間帯別。tsは最初から記録しているので、過去のログもそのまま集計できる。
     0件の時間は行ごと出さない(24行は縦を食うだけで読み取れることが増えない) */
  const byHour = {};
  filtered.forEach(r=>{ const h = new Date(r.ts||0).getHours(); byHour[h] = (byHour[h]||0)+1; });
  const hourEntries = Object.keys(byHour).map(Number).sort((a,b)=>a-b)
    .map(h=>({ label:`${String(h).padStart(2,'0')}時台`, count:byHour[h] }));
  document.getElementById('adminHourChart').innerHTML = hourEntries.length
    ? adminBarChartHtml(hourEntries, '#6bff8e') : '<div class="rank-empty">記録がありません</div>';
  // --- プレイヤー情報タブ(全期間) ---
  renderAdminPlayerTab();
  // --- 直近プレイタブ(全期間・日時降順) ---
  renderAdminRecentTab();
}
// その日の0時。「何日前」「直近7日」はこの刻みで数える
function adminDayStart(ts){ const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
function adminDaysAgo(ts){
  if(!ts) return '—';
  const n = Math.round((adminDayStart(Date.now()) - adminDayStart(ts))/86400000);
  return n<=0 ? '今日' : n===1 ? '昨日' : `${n}日前`;
}
/* まとめタブ: いま何人が・どれだけ・何で遊んでいるか。前の同じ長さの期間と比べて増減を出す */
function renderAdminSummary(){
  const el = document.getElementById('adminSummary');
  if(adminFetchFailed){ el.innerHTML = '<div class="rank-empty">試合の記録を読み込めませんでした。電波の良い場所で開き直してください</div>'; return; }
  const logs = adminMatchLogsCache || [];
  const DAY = 86400000, end = adminDayStart(Date.now()) + DAY;
  const nameOf = r=> r.name || '名無しのモンスター';
  const span = (days, back=0)=> logs.filter(r=> (r.ts||0) >= end-DAY*days*(back+1) && (r.ts||0) < end-DAY*days*back);
  const people = rows=> new Set(rows.map(nameOf)).size;
  const card = (label, days)=>{
    const now = span(days), diff = people(now) - people(span(days, 1));
    return `<div class="admin-sum-card"><span>${label}</span><b>${people(now)}<i>人</i></b><span>${now.length}試合</span>
      <span class="${diff>0?'admin-sum-up':diff<0?'admin-sum-down':''}">${days===1?'昨日':'その前'}と比べて ${diff>0?'+':''}${diff}人</span></div>`;
  };
  const first = {};
  logs.forEach(r=>{ const n = nameOf(r); first[n] = Math.min(first[n] || Infinity, r.ts||0); });
  const month = span(30);
  const fresh = [...new Set(month.map(nameOf))].filter(n=> first[n] >= end-DAY*30).length;
  const days = Array.from({length:14}, (_,i)=>{
    const from = end-DAY*(i+1), d = new Date(from), rows = logs.filter(r=> (r.ts||0)>=from && (r.ts||0)<from+DAY);
    return { label:`${d.getMonth()+1}/${d.getDate()}(${'日月火水木金土'[d.getDay()]}) ${people(rows)}人`, count:rows.length };
  });
  const modes = {};
  month.forEach(r=>{ const m = adminModeLabel(r); modes[m] = (modes[m]||0)+1; });
  el.innerHTML = `<div class="admin-sum-grid">${card('今日',1)}${card('直近7日',7)}${card('直近30日',30)}
      <div class="admin-sum-card"><span>30日以内に始めた人</span><b>${fresh}<i>人</i></b><span>これまでの合計</span><span>${people(logs)}人・${logs.length}試合</span></div></div>
    <div class="admin-col-title">この14日間の試合数</div><div class="admin-bar-chart">${adminBarChartHtml(days,'#6bff8e')}</div>
    <div class="admin-col-title" style="margin-top:14px;">遊び方(直近30日)</div>
    <div class="admin-bar-chart">${adminBarChartHtml(Object.entries(modes).map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count),'#5aa6ff')}</div>
    <div class="admin-analysis-note">運営者(${ADMIN_EXCLUDE_NAME})の試合は含みません。探検は2026年12月24日から数えています。</div>`;
}
// プレイヤー情報タブ: 一覧 or 詳細
function renderAdminPlayerTab(){
  if(adminSelectedPlayer){ renderAdminPlayerDetail(adminSelectedPlayer); return; }
  document.getElementById('adminPlayerListWrap').classList.remove('hidden');
  document.getElementById('adminPlayerDetail').classList.add('hidden');
  const logs = adminMatchLogsCache || [];
  const listEl = document.getElementById('adminPlayerList');
  if(adminFetchFailed) return;   // 「読み込みエラー」の表示を上書きしない
  const byPlayer = new Map();
  logs.forEach(r=>{
    const nm = r.name || '名無しのモンスター', p = byPlayer.get(nm) || { nm, n:0, last:0 };
    p.n++; p.last = Math.max(p.last, r.ts||0); byPlayer.set(nm, p);
  });
  const rows = [...byPlayer.values()].sort((a,b)=> adminPlayerSort==='last' ? b.last-a.last : b.n-a.n);
  listEl.innerHTML = rows.length ? rows.map(p=>
    `<button class="admin-player-row"><b>${roomListEscape(p.nm)}</b><span>最後 ${adminFmtDate(p.last)}(${adminDaysAgo(p.last)})</span><span class="admin-player-n">${p.n}回</span></button>`
  ).join('') : '<div class="rank-empty">記録がありません</div>';
  listEl.querySelectorAll('.admin-player-row').forEach((row,i)=>{
    row.onclick = ()=>{ adminSelectedPlayer = rows[i].nm; renderAdminPlayerTab(); };
  });
  document.querySelectorAll('#adminPlayerSort button').forEach(b=>{
    b.classList.toggle('active', b.dataset.sort===adminPlayerSort);
    b.onclick = ()=>{ adminPlayerSort = b.dataset.sort; renderAdminPlayerTab(); };
  });
}
// プレイヤー詳細: そのプレイヤーの情報をできるだけ多く表示
function renderAdminPlayerDetail(name){
  document.getElementById('adminPlayerListWrap').classList.add('hidden');
  const detail = document.getElementById('adminPlayerDetail');
  detail.classList.remove('hidden');
  const logs = (adminMatchLogsCache||[]).filter(r=> (r.name||'名無しのモンスター')===name);
  const total = logs.length;
  const raidLogs = logs.filter(r=> r.raid);
  const byMode = (m)=> logs.filter(r=> !r.raid && r.mode===m).length;
  const raidRuns = raidLogs.length;
  const raidBestDmg = raidLogs.length ? Math.max(...raidLogs.map(r=> r.raidDamage||0)) : 0;
  const raidDefeats = raidLogs.filter(r=> r.raidResult==='defeated').length;
  // 勝率とプレイ時間は新しい項目なので、持っているログだけで割る(母数も併記して誤読を防ぐ)
  const rated = logs.filter(r=> typeof r.win==='boolean');
  const wins = rated.filter(r=> r.win).length;
  const winText = rated.length ? `${Math.round(wins/rated.length*100)}%（${wins}/${rated.length}）` : '—';
  const timed = logs.filter(r=> typeof r.sec==='number' && r.sec>0);
  const totalSec = timed.reduce((a,r)=>a+r.sec, 0);
  const avgSec = timed.length ? Math.round(totalSec/timed.length) : 0;
  const fmtMin = (s)=> s>=3600 ? `${Math.floor(s/3600)}時間${Math.round(s%3600/60)}分` : `${Math.floor(s/60)}分${s%60}秒`;
  const tsList = logs.map(r=> r.ts||0).filter(Boolean);
  const first = tsList.length ? Math.min(...tsList) : 0;
  const last  = tsList.length ? Math.max(...tsList) : 0;
  const monMap={}; logs.forEach(r=>{ const l=adminMonLabel(r); monMap[l]=(monMap[l]||0)+1; });
  const monEntries = Object.entries(monMap).map(([l,c])=>({label:l,count:c})).sort((a,b)=>b.count-a.count);
  const mapMap={}; logs.forEach(r=>{ const l=adminMapLabel(r); mapMap[l]=(mapMap[l]||0)+1; });
  const mapEntries = Object.entries(mapMap).map(([l,c])=>({label:l,count:c})).sort((a,b)=>b.count-a.count);
  const monthMap={}; logs.forEach(r=>{ const k=adminMonthKeyOf(r.ts); monthMap[k]=(monthMap[k]||0)+1; });
  const monthEntries = Object.entries(monthMap).sort((a,b)=> a[0]<b[0]?1:-1).map(([k,c])=>({label:k,count:c}));
  const recent = logs.slice().sort((a,b)=>(b.ts||0)-(a.ts||0)).slice(0,12);
  const favMon = monEntries[0] ? monEntries[0].label : '—';
  const favMap = mapEntries[0] ? mapEntries[0].label : '—';
  detail.innerHTML = `
    <button class="admin-back-btn" id="adminPlayerBackBtn">← 一覧へ戻る</button>
    <div class="admin-detail-name">${roomListEscape(name)}</div>
    <div class="admin-detail-grid">
      <div><span class="admin-dk">合計プレイ</span><span class="admin-dv">${total}回</span></div>
      <div><span class="admin-dk">ソロ / マルチ / チーム / 探検</span><span class="admin-dv">${byMode('solo')} / ${byMode('multi')} / ${byMode('team')} / ${byMode('explore')}</span></div>
      <div><span class="admin-dk">勝率</span><span class="admin-dv">${winText}</span></div>
      <div><span class="admin-dk">総プレイ時間</span><span class="admin-dv">${timed.length?fmtMin(totalSec):'—'}</span></div>
      <div><span class="admin-dk">1試合の平均</span><span class="admin-dv">${timed.length?fmtMin(avgSec):'—'}</span></div>
      <div><span class="admin-dk">レイド参加</span><span class="admin-dv">${raidRuns}回</span></div>
      <div><span class="admin-dk">レイド討伐</span><span class="admin-dv">${raidDefeats}回</span></div>
      <div><span class="admin-dk">レイド最高与ダメ</span><span class="admin-dv">${raidBestDmg.toLocaleString()}</span></div>
      <div><span class="admin-dk">初プレイ</span><span class="admin-dv">${adminFmtDate(first)}</span></div>
      <div><span class="admin-dk">最終プレイ</span><span class="admin-dv">${adminFmtDate(last)}</span></div>
      <div><span class="admin-dk">最多モンスター</span><span class="admin-dv">${favMon}</span></div>
      <div><span class="admin-dk">最多地形</span><span class="admin-dv">${favMap}</span></div>
    </div>
    <div class="admin-col-title" style="margin-top:14px;">月別プレイ回数</div>
    <div class="admin-bar-chart">${adminBarChartHtml(monthEntries,'#a24bff')}</div>
    <div class="admin-col-title" style="margin-top:14px;">モンスター別</div>
    <div class="admin-bar-chart">${adminBarChartHtml(monEntries,'#f4c430')}</div>
    <div class="admin-col-title" style="margin-top:14px;">地形別</div>
    <div class="admin-bar-chart">${adminBarChartHtml(mapEntries,'#5aa6ff')}</div>
    <div class="admin-col-title" style="margin-top:14px;">直近の試合(最大12件)</div>
    <div class="admin-recent-list">${recent.map(r=>
      `<div class="admin-recent-row"><span class="ar-dt">${adminFmtDateTime(r.ts)}</span><span class="ar-map">${adminMapLabel(r)}</span><span class="ar-mon">${adminMonLabel(r)}</span><span class="ar-mode">${adminModeLabel(r)}</span><span class="ar-sec">${adminSecLabel(r)}</span><span class="ar-win ${r.win?'is-win':''}">${adminWinLabel(r)}</span></div>`
    ).join('')}</div>
  `;
  document.getElementById('adminPlayerBackBtn').onclick = ()=>{ adminSelectedPlayer = null; renderAdminPlayerTab(); };
}
// プレイ状況タブ内のサブタブ切替(プレイ回数 / プレイヤー情報 / 直近プレイ / レイド分析)
function adminShowStatSubtab(sub){
  adminStatSubtab = sub;
  document.querySelectorAll('#adminStatSubtabs .admin-substat').forEach(t=>t.classList.toggle('active', t.dataset.substat===sub));
  document.getElementById('adminStatSumPane').classList.toggle('hidden', sub!=='sum');
  document.getElementById('adminStatCountPane').classList.toggle('hidden', sub!=='count');
  document.getElementById('adminStatPlayerPane').classList.toggle('hidden', sub!=='player');
  document.getElementById('adminStatRecentPane').classList.toggle('hidden', sub!=='recent');
  document.getElementById('adminStatRaidPane').classList.toggle('hidden', sub!=='raid');
  if(sub==='player'){ adminSelectedPlayer = null; renderAdminPlayerTab(); }
  if(sub==='recent'){ renderAdminRecentTab(); }
  if(sub==='raid'){ renderAdminRaidAnalysis(); }
}
// 直近プレイ: 全プレイヤーの試合履歴を日時降順で最大100件表示(日時/プレイヤー名/マップ/モンスター/ソロ・マルチ)
function renderAdminRecentTab(){
  const logs = adminMatchLogsCache || [];
  const recent = logs.slice().sort((a,b)=>(b.ts||0)-(a.ts||0)).slice(0,100);
  const listEl = document.getElementById('adminRecentPlayList');
  listEl.innerHTML = recent.length ? recent.map(r=>
    `<div class="admin-recent-row">
      <span class="ar-dt">${adminFmtDateTime(r.ts)}</span>
      <span class="ar-name">${roomListEscape(r.name || '名無しのモンスター')}</span>
      <span class="ar-map">${adminMapLabel(r)}</span>
      <span class="ar-mon">${adminMonLabel(r)}</span>
      <span class="ar-mode">${adminModeLabel(r)}</span>
      <span class="ar-sec">${adminSecLabel(r)}</span>
      <span class="ar-win ${r.win?'is-win':''}">${adminWinLabel(r)}</span>
    </div>`
  ).join('') : '<div class="rank-empty">記録がありません</div>';
}
document.querySelectorAll('#adminStatSubtabs .admin-substat').forEach(t=> t.addEventListener('click', ()=>adminShowStatSubtab(t.dataset.substat)));

/* =====================================================================
   レイド分析(管理者画面 → プレイ状況 → レイド分析)

   開催の振り返りと、**次回の版(RAID_EDITIONS)へ入れる推奨値**を matchLogs から自動で出す。
   数字を勘で決めないための画面なので、次の版を確定させる前に必ずここを見る。

   元データは matchLogs のレイド分(raid:true)だけ。使う項目は
   raidDamage / raidResult / mode / skin / name / ts で、どれも記録開始時から入っている。
   **記録は後から遡れないので、母数が取れない項目は「—」に落として件数を併記する。**
===================================================================== */
function adminMedian(nums){
  if(!nums.length) return 0;
  const a = nums.slice().sort((x,y)=>x-y);
  const m = a.length>>1;
  return a.length%2 ? a[m] : Math.round((a[m-1]+a[m])/2);
}
function adminPct(n, d){ return d>0 ? Math.round(n/d*100) : 0; }
const adminNum = (n)=> Math.round(n||0).toLocaleString();
// 所見の1行。level: ok(緑) / warn(黄) / bad(赤)
function adminFindingHtml(level, text){
  return `<div class="admin-finding is-${level}">${text}</div>`;
}
// 「項目 / 値」の2列を並べる
function adminStatRowsHtml(rows){
  return `<div class="admin-stat-rows">${rows.map(([k,v,sub])=>
    `<div class="admin-stat-row"><span class="asr-k">${k}</span><span class="asr-v">${v}${
      sub ? `<span class="asr-sub">${sub}</span>` : ''}</span></div>`).join('')}</div>`;
}
function renderAdminRaidAnalysis(){
  const el = document.getElementById('adminRaidAnalysis');
  if(!el) return;
  // **管理者(おりょう)のぶんも入れる。** レイドは管理者も遊ぶコンテンツで、
  // 除くと母数が減って推奨値の質が落ちる(発注者指示 2026-08-11)
  const all = adminMatchLogsAll || [];
  // 版の開催期間で切る(過去の開催と混ざらないように)
  const from = raidStartAt().getTime(), to = raidEndAt().getTime();
  const logs = all.filter(r=> r.raid && (r.ts||0) >= from && (r.ts||0) < to);
  const edLabel = `${RAID_ED.label}（${RAID_START_DATE} から${RAID_DURATION_DAYS}日間）`;
  if(!logs.length){
    el.innerHTML = `<div class="admin-col-title">レイド分析 — ${edLabel}</div>
      <div class="rank-empty">この開催のレイド記録がまだありません</div>`;
    return;
  }
  const dmgs = logs.filter(r=> typeof r.raidDamage==='number').map(r=> r.raidDamage);
  const avg = dmgs.length ? Math.round(dmgs.reduce((a,b)=>a+b,0)/dmgs.length) : 0;
  const med = adminMedian(dmgs);
  const max = dmgs.length ? Math.max(...dmgs) : 0;
  const sum = dmgs.reduce((a,b)=>a+b,0);
  const names = [...new Set(logs.map(r=> r.name||'名無しのモンスター'))];
  const soloRuns = logs.filter(r=> r.mode!=='multi').length;
  const multiRuns = logs.length - soloRuns;
  const soloHp = raidBossMaxHp(1);
  // 経過日数(開催開始から今 or 終了まで)。日次ペースの分母
  const elapsedMs = Math.max(1, Math.min(Date.now(), to) - from);
  const elapsedDays = Math.max(0.5, elapsedMs/86400000);
  const perDay = sum/elapsedDays;
  const projected = perDay * RAID_DURATION_DAYS;   // 同じペースが続いた場合の期間終了時の総ダメージ

  // --- ① プレイ回数 ---
  const byDay = {};
  logs.forEach(r=>{ const d = new Date(r.ts||0); byDay[`${d.getMonth()+1}/${d.getDate()}`] = (byDay[`${d.getMonth()+1}/${d.getDate()}`]||0)+1; });
  const dayEntries = Object.entries(byDay).map(([label,count])=>({label,count}));

  // --- ② 結果の内訳(ボスの強さ) ---
  const resultCount = (k)=> logs.filter(r=> r.raidResult===k).length;
  const defeated = resultCount('defeated'), died = resultCount('died');
  const resultEntries = Object.entries(ADMIN_RAID_RESULT_LABEL)
    .map(([k,label])=>({ label, count: resultCount(k) })).sort((a,b)=>b.count-a.count);

  // --- ③ 特効スキン(装備率と、実測の与ダメージ倍率) ---
  // 2026-09-04以降ピックアップは複数体(RAID_GACHA_PICKUP_IDS)なので、
  // 「特効スキンのどれか」を装備 vs していないで比べる。設定倍率はどれを装備したかで
  // 変わる(超特急ワームライナー1.5 / メタルドラゴン・機械樹竜1.3)ので、
  // withSkin側の平均を「設定」として実測と突き合わせる。
  const withSkin = logs.filter(r=> isRaidGachaPickup(r.skin) && typeof r.raidDamage==='number');
  const withoutSkin = logs.filter(r=> !isRaidGachaPickup(r.skin) && typeof r.raidDamage==='number');
  const avgWith = withSkin.length ? Math.round(withSkin.reduce((a,r)=>a+r.raidDamage,0)/withSkin.length) : 0;
  const avgWithout = withoutSkin.length ? Math.round(withoutSkin.reduce((a,r)=>a+r.raidDamage,0)/withoutSkin.length) : 0;
  // 実測倍率は「両方に十分な件数がある」ときだけ意味を持つ(片方1件では比べられない)
  const skinRatioOk = withSkin.length>=5 && withoutSkin.length>=5 && avgWithout>0;
  const skinRatio = skinRatioOk ? (avgWith/avgWithout) : null;
  // 「設定」側は装備されたスキンごとの倍率の平均(全部同じ体なら普通の平均と同じ結果になる)
  const expectedDealt = withSkin.length
    ? withSkin.reduce((a,r)=> a + ((RAID_EFFECT_SKINS[r.skin] && RAID_EFFECT_SKINS[r.skin].dmgDealt) || 1), 0) / withSkin.length
    : null;
  const bonusNames = (typeof RAID_GACHA_PICKUP_IDS!=='undefined' ? RAID_GACHA_PICKUP_IDS : [])
    .map(id=> RAID_EFFECT_SKINS[id] && RAID_EFFECT_SKINS[id].name).filter(Boolean).join('・');

  // --- ④ 報酬(1回あたりの実入りと、到達に要る挑戦回数) ---
  const runGold = Math.min(RAID_RUN_GOLD_MAX, Math.round(avg*RAID_RUN_GOLD_PER_DMG));
  const runDia  = Math.min(RAID_RUN_DIA_MAX,  Math.round(avg*RAID_RUN_DIA_PER_DMG));
  const lastPersonal = RAID_PERSONAL_TIERS[RAID_PERSONAL_TIERS.length-1].at;
  const lastTotal = RAID_TOTAL_TIERS[RAID_TOTAL_TIERS.length-1].at;
  const runsForPersonal = avg>0 ? Math.ceil(lastPersonal/avg) : 0;

  // --- ⑤ 次回への推奨値 ---
  // 全体目標: 実測ペースで期間いっぱい走った量の9割(=終盤に到達する量)
  const recTotal = Math.max(100000, Math.round(projected*0.9/100000)*100000);
  // 個人目標: 参加者1人あたりの与ダメージ中央値を期間換算して9割
  const perPlayer = {};
  logs.forEach(r=>{ const nm=r.name||'名無し'; perPlayer[nm] = (perPlayer[nm]||0) + (r.raidDamage||0); });
  const playerTotals = Object.values(perPlayer);
  const medPlayer = adminMedian(playerTotals);
  const recPersonal = Math.max(10000, Math.round(medPlayer/elapsedDays*RAID_DURATION_DAYS*0.9/10000)*10000);
  // ボスHP: 1回で削れた割合から。7〜9割削れているのが手応えの目安
  const clearRatio = soloHp>0 ? avg/soloHp : 0;
  let recHp = RAID_BOSS.baseHp;
  if(clearRatio > 0.95) recHp = Math.round(RAID_BOSS.baseHp*1.3/1000)*1000;
  else if(clearRatio < 0.35) recHp = Math.round(RAID_BOSS.baseHp*0.75/1000)*1000;

  // --- 所見 ---
  const findings = [];
  if(clearRatio > 0.95) findings.push(['bad', `1回の平均与ダメージ(${adminNum(avg)})がソロのボスHP(${adminNum(soloHp)})にほぼ届いています。<b>ボスHPが低すぎ</b>ます。`]);
  else if(clearRatio < 0.35) findings.push(['warn', `1回の平均与ダメージがソロのボスHPの${Math.round(clearRatio*100)}%しかありません。<b>ボスHPが高すぎる</b>か、味方が早く倒れています。`]);
  else findings.push(['ok', `1回でソロのボスHPの${Math.round(clearRatio*100)}%を削れています(手応えの目安 35〜95%の範囲)。`]);

  const diedPct = adminPct(died, logs.length);
  if(diedPct >= 50) findings.push(['bad', `「力尽きた」が${diedPct}%です。<b>ボスが強すぎ</b>ます。大技の威力か攻撃頻度を下げてください。`]);
  else if(diedPct >= 30) findings.push(['warn', `「力尽きた」が${diedPct}%あります。育成が進んでいない人には厳しい可能性があります。`]);
  else findings.push(['ok', `「力尽きた」は${diedPct}%で、生存できる難易度に収まっています。`]);

  if(projected > lastTotal*1.5) findings.push(['warn', `このペースだと期間終了時に${adminNum(projected)}(全体目標の${Math.round(projected/lastTotal*100)}%)まで伸びます。<b>全体目標が低すぎ</b>ます。`]);
  else if(projected < lastTotal*0.6) findings.push(['warn', `このペースでは期間終了時でも${adminNum(projected)}(全体目標の${Math.round(projected/lastTotal*100)}%)止まりです。<b>全体目標が高すぎ</b>ます。`]);
  else findings.push(['ok', `全体目標は期間終了あたりで到達する見込みです(予測 ${adminNum(projected)} / 目標 ${adminNum(lastTotal)})。`]);

  if(skinRatioOk){
    const lv = Math.abs(skinRatio - expectedDealt) <= 0.35 ? 'ok' : 'warn';
    findings.push([lv, `特効スキンの実測倍率は<b>×${skinRatio.toFixed(2)}</b>(設定 ×${expectedDealt.toFixed(2)})。装備率は${adminPct(withSkin.length, logs.length)}%です。`]);
  } else {
    findings.push(['warn', `特効スキンの実測倍率は母数不足で出せません(装備${withSkin.length}件 / 非装備${withoutSkin.length}件。各5件以上必要)。`]);
  }

  el.innerHTML = `
    <div class="admin-col-title">レイド分析 — ${edLabel}</div>
    <div class="admin-analysis-note">下の推奨値は実測から自動で出しています。次の版(<code>RAID_EDITIONS</code>)へ入れる前にここを確認してください。<br>この画面は<b>${ADMIN_EXCLUDE_NAME}のプレイも含めた全件</b>で集計しています(プレイ状況タブは除外したまま)。</div>

    <div class="admin-col-title" style="margin-top:14px;">所見</div>
    ${findings.map(([lv,t])=>adminFindingHtml(lv,t)).join('')}

    <div class="admin-col-title" style="margin-top:16px;">① プレイ回数</div>
    ${adminStatRowsHtml([
      ['総挑戦回数', `${adminNum(logs.length)}回`],
      ['参加人数', `${names.length}人`],
      ['1人あたり', `${(logs.length/Math.max(1,names.length)).toFixed(1)}回`],
      ['ソロ / マルチ', `${adminNum(soloRuns)} / ${adminNum(multiRuns)}回`, `マルチ${adminPct(multiRuns, logs.length)}%`],
      ['経過日数', `${elapsedDays.toFixed(1)}日 / ${RAID_DURATION_DAYS}日`],
    ])}
    <div class="admin-col-title" style="margin-top:12px;">日別の挑戦回数</div>
    <div class="admin-bar-chart">${adminBarChartHtml(dayEntries, '#a24bff')}</div>

    <div class="admin-col-title" style="margin-top:16px;">② 与ダメージとボスHPの妥当性</div>
    ${adminStatRowsHtml([
      ['1回あたり 平均', adminNum(avg), `ソロHPの${Math.round(clearRatio*100)}%`],
      ['1回あたり 中央値', adminNum(med)],
      ['1回あたり 最大', adminNum(max)],
      ['総ダメージ', adminNum(sum), `1日あたり ${adminNum(perDay)}`],
      ['ボスHP(ソロ/4人)', `${adminNum(soloHp)} / ${adminNum(raidBossMaxHp(4))}`],
    ])}

    <div class="admin-col-title" style="margin-top:16px;">③ ボスの強さ(結果の内訳)</div>
    ${adminStatRowsHtml([
      ['討伐成功', `${adminNum(defeated)}回`, `${adminPct(defeated, logs.length)}%`],
      ['力尽きた', `${adminNum(died)}回`, `${diedPct}%`],
    ])}
    <div class="admin-bar-chart">${adminBarChartHtml(resultEntries, '#ff6b6b')}</div>

    <div class="admin-col-title" style="margin-top:16px;">④ 報酬の評価(1回あたりの実入り)</div>
    ${adminStatRowsHtml([
      ['平均与ダメージでの報酬', `🪙${adminNum(runGold)} / 💎${adminNum(runDia)}`, '成果ぶんのみ(参加ぶん・倍率は別)'],
      ['個人の最終段', adminNum(lastPersonal), `平均ペースで約${runsForPersonal}回`],
      ['全体の最終段', adminNum(lastTotal), `到達 ${adminPct(sum, lastTotal)}%`],
      ['成果ぶんの上限', `🪙${adminNum(RAID_RUN_GOLD_MAX)} / 💎${adminNum(RAID_RUN_DIA_MAX)}`,
        max*RAID_RUN_GOLD_PER_DMG < RAID_RUN_GOLD_MAX ? '最大記録でも上限に届いていない(実質無効)' : '上限に掛かっている'],
    ])}

    <div class="admin-col-title" style="margin-top:16px;">⑤ 特効スキン「${bonusNames || '—'}」の評価</div>
    ${adminStatRowsHtml([
      ['装備率', `${adminPct(withSkin.length, logs.length)}%`, `${withSkin.length} / ${logs.length}回`],
      ['装備時の平均与ダメージ', withSkin.length ? adminNum(avgWith) : '—'],
      ['非装備の平均与ダメージ', withoutSkin.length ? adminNum(avgWithout) : '—'],
      ['実測倍率', skinRatioOk ? `×${skinRatio.toFixed(2)}` : '—', `設定 ×${expectedDealt!=null ? expectedDealt.toFixed(2) : '—'}`],
    ])}

    <div class="admin-col-title" style="margin-top:16px;">⑥ 次回の版への推奨値</div>
    ${adminStatRowsHtml([
      ['ボスHP(baseHp)', adminNum(recHp), `今 ${adminNum(RAID_BOSS.baseHp)}`],
      ['全体の最終段', adminNum(recTotal), `今 ${adminNum(lastTotal)}`],
      ['個人の最終段', adminNum(recPersonal), `今 ${adminNum(lastPersonal)}`],
    ])}
    <div class="admin-analysis-note">全体の最終段は「今のペースで期間いっぱい走った量(${adminNum(projected)})の9割」、
      個人の最終段は「参加者の与ダメージ中央値(${adminNum(medPlayer)})を期間換算した量の9割」から出しています。
      期間の序盤ほど予測はぶれるので、<b>終盤に見た数字を採用してください。</b></div>`;
}
// 管理者画面: SE確認グリッド(全SEをタップで再生)
/* **このうち技に使える音は tools/studio_web.html の SE_FALLBACK にも写してある。**
   スタジオはゲームを読み込まずに単体で動くので、プレビューを開く前でもSEを選べるように
   一覧を持っている(開いたあとは driver がこの表そのものを送るので日本語名つきに変わる)。
   技に使える音をここへ足したら、あちらへも足すか検討すること。 */
const SE_TEST_LABELS = {
  bossStep:'大型モンスターの足音 ズン', bossSlam:'大技が地面を打つ ドゴッ',
  tap:'ボタン ポン', cardSwipe:'カード送り シュッ', jakiin:'開始/状態変化 ジャキーン', readWarn:'強い技が来る合図 キィン', train:'トレーニング ポワポワ', pickup:'取得 ピュイン',
  fire:'技発射(属性で変わる)', hitTaken:'被弾 ドスッ', noGuts:'ガッツ不足 ブブッ', fireRoar:'炎 ボオオオ',
  step:'自分の足音', dash:'ダッシュ', ping:'ピン', revive:'蘇生', hitDealt:'命中 カッ', miss:'空振り スカッ', zoneWarn:'安置縮小の予告',
  iceCrack:'氷 パリパリ', tornado:'竜巻 ゴオオオ', spin:'回転 シュルル', beam:'ビーム', whoosh:'風切り シュン',
  bell:'鐘 リンリン', chupiin:'召喚・柱 チュピーン', shuwaa:'召喚・収束 シュワァー', kill:'撃破',
  fanfare:'勝利ファンファーレ', sad:'敗北', godRising:'ゴッドライジング 運命', ssrJackpot:'SSR大当たり', zashu:'ダークホウスト ズバシュ×5',
  chocoSummon:'ちょこ 召喚', chocoVanish:'ちょこ ヴァニッシュ', chocoHit:'ちょこ 被弾',
  titleStart:'タイトル TAP START',
  buy:'ショップ購入', darkHoust:'ザン ダークホウスト', requiemEnd:'イルミネ レクイエムエンド',
  mocchiBeam:'モッチー モッチ砲', monta:'モッチー もんた', crystalRain:'ウンディーネ クリスタルレイン',
  fireWave:'ヒノトリ ファイアウェーブ',
  amphitrite:'ペルセポネ アムピトリテ(3連射)', amphitriteBlast:'ペルセポネ アムピトリテ 爆風',
  venomEdge:'イルミネ ヴェノムエッジ', assaultArrow:'イルミネ アサルトアロー(3連射)', requiemBlast:'イルミネ レクイエムエンド 爆風',
  rebirth:'転生',
  emoteJoy:'エモート よろこぶ', emoteSad:'エモート しょんぼり',
  emoteAngry:'エモート おこる', emoteLove:'エモート だいすき',
};
// SKIN_MEDIA から自動登録されたSE('skinSe:<id>:<区分>')の表示名はスキン名から作る
function seTestLabel(name){
  if(SE_TEST_LABELS[name]) return SE_TEST_LABELS[name];
  if(name.indexOf('skinSe:')===0){
    const [, id, slot] = name.split(':');
    const jp = (typeof SKIN_SE_SLOTS!=='undefined' && SKIN_SE_SLOTS[slot]) || slot;
    const label = (typeof skinMeta==='function' && SSR_SKINS[id]) ? skinMeta(id).name : id;
    return `${label} ${jp}`;
  }
  return name;
}
function renderAdminSeGrid(){
  const grid = document.getElementById('adminSeGrid');
  if(!grid || typeof SE_DEFS==='undefined') return;
  const names = Object.keys(SE_DEFS);
  grid.innerHTML = names.map(n=>`<button class="admin-se-btn" data-se="${n}">🔊 ${seTestLabel(n)}</button>`).join('');
  grid.querySelectorAll('.admin-se-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const n = btn.dataset.se;
      // aoe系はdurを渡すと本来の長さで鳴る。fireは単発指定。
      if(n==='fire') playSe('fire', {kind:'single'});
      else playSe(n, {dur:1.6});
    });
  });
}
// 管理者画面: BGM確認グリッド
const BGM_TEST_ITEMS = [
  { id:'title',  label:'🎵 タイトル(牧場)' },
  { id:'battle0',label:'🎵 試合中・序盤' },
  { id:'battle1',label:'🎵 試合中・中盤' },
  { id:'battle2',label:'🎵 試合中・終盤' },
  { id:'final5', label:'🎵 残り5人以下(決戦・動画音源)' },
  { id:'last2',  label:'🎵 残り2人・レイド' },
  // SSRスキン専用BGMの行は SKIN_MEDIA から作る(スキンを足してもここへの追記は要らない)
  ...(typeof SKIN_MEDIA!=='undefined' ? Object.keys(SKIN_MEDIA) : []).flatMap(id=>{
    const bgm = SKIN_MEDIA[id].bgm || {};
    const name = (typeof skinMeta==='function' && SSR_SKINS[id]) ? skinMeta(id).name : id;
    return Object.keys(SKIN_BGM_SLOTS).filter(slot=>bgm[slot])
      .map(slot=>({ id:`skinBgm:${id}:${slot}`, label:`🎵 ${name}・${SKIN_BGM_SLOTS[slot]}` }));
  }),
  // 探検モードの曲(地域の環境曲・ボス戦・ファンファーレ)。行は audio.js の EXPLORE_BGM_TEST から作る
  ...(typeof EXPLORE_BGM_TEST!=='undefined' ? EXPLORE_BGM_TEST : []).map(it=>({ id:`exploreBgm:${it.key}`, label:it.label })),
  { id:'shop',   label:'🎵 ショップ' },
  { id:'lobby',  label:'🎵 ロビー(いちか・実音源)' },
  { id:'training',label:'🎵 トレーニング(実音源)' },
  { id:'stop',   label:'⏹ 停止' },
];
function adminPlayBgm(id){
  if(typeof audioInit==='function') audioInit();
  if(id==='stop'){ if(typeof bgmSetTrack==='function') bgmSetTrack(null); return; }
  if(id==='title'){ if(typeof bgmSetTrack==='function') bgmSetTrack('title'); return; }
  if(id==='lobby'){
    // ロビー曲(いちか)の確認。プレイヤーが選んでいるロビーBGMは書き換えず、専用トラックで鳴らす
    if(typeof bgmLobby!=='undefined') bgmLobby.ensure();
    if(typeof bgmSetTrack==='function') bgmSetTrack('lobbyFile');
    return;
  }
  if(id==='training'){
    if(typeof ensureBgmTrainingBuffer==='function') ensureBgmTrainingBuffer();
    if(typeof bgmSetTrack==='function') bgmSetTrack('training');
    return;
  }
  if(id==='shop'){
    if(typeof bgmSetTrack==='function') bgmSetTrack('shop');
    return;
  }
  if(id.indexOf('exploreBgm:')===0){
    if(typeof bgmExploreForce==='function') bgmExploreForce(id.split(':')[1]);
    return;
  }
  if(id.indexOf('skinBgm:')===0){
    // 装備スキンや試合中かどうかに関係なく、専用曲そのものを確認できるようにする
    if(typeof ensureSkinBgmBuffers==='function') ensureSkinBgmBuffers(id.split(':')[1]);
    if(typeof bgmSetTrack==='function') bgmSetTrack(id);
    return;
  }
  const lv = { battle0:0, battle1:1, battle2:2, final5:3, last2:4 }[id];
  if(typeof bgmSetIntensity==='function') bgmSetIntensity(lv);
  if(typeof bgmSetTrack==='function') bgmSetTrack('battle');
}
function renderAdminBgmGrid(){
  const grid = document.getElementById('adminBgmGrid');
  if(!grid) return;
  grid.innerHTML = BGM_TEST_ITEMS.map(it=>`<button class="admin-se-btn" data-bgm="${it.id}">${it.label}</button>`).join('');
  grid.querySelectorAll('.admin-se-btn').forEach(btn=>{
    btn.addEventListener('click', ()=> adminPlayBgm(btn.dataset.bgm));
  });
}
// 管理者画面: 音声確認タブ内のサブタブ切替(SE / BGM)
function adminShowSeSubtab(sub){
  document.querySelectorAll('.admin-subtab').forEach(t=>t.classList.toggle('active', t.dataset.subtab===sub));
  document.getElementById('adminSeSubPane').classList.toggle('hidden', sub!=='se');
  document.getElementById('adminBgmSubPane').classList.toggle('hidden', sub!=='bgm');
  if(sub!=='bgm' && typeof bgmSetTrack==='function') bgmSetTrack('title'); // BGMサブタブを離れたらテストBGMを止めてタイトルへ
}
document.querySelectorAll('.admin-subtab').forEach(t=> t.addEventListener('click', ()=>adminShowSeSubtab(t.dataset.subtab)));

/* =====================================================================
   シーズン1 準備プレビュー(管理者専用・非公開)
   SEASON1_MUTATORS / SEASON_REWARDS(data.js)を表示するだけの確認画面。
   ここでの表示・操作はゲームプレイに一切影響しない。
===================================================================== */
// 開始日(SEASON1_START_DATE)の月を、日曜始まりの週グリッドに組み立てる
function buildSeason1CalendarWeeks(){
  const start = new Date(SEASON1_START_DATE+'T00:00:00');
  const year = start.getFullYear(), month = start.getMonth();
  const daysInMonth = new Date(year, month+1, 0).getDate();
  const startWeekday = new Date(year, month, 1).getDay(); // 0=日
  const cells = [];
  for(let i=0;i<startWeekday;i++) cells.push(null);
  for(let d=1; d<=daysInMonth; d++) cells.push(new Date(year, month, d));
  while(cells.length % 7 !== 0) cells.push(null);
  const weeks = [];
  for(let i=0;i<cells.length;i+=7) weeks.push(cells.slice(i,i+7));
  // 開始前しか入っていない先頭の週は落とす。その週には出す情報が何も無いのに
  // 1行ぶん(数十px)場所を取り、そのぶん下が見えなくなるため。
  while(weeks.length > 1 && weeks[0].every(d=>!d || d < start)) weeks.shift();
  return { weeks, start };
}
/* シーズン1のスケジュール(カレンダー)と説明。プレイヤーのシーズン画面と
   管理者のプレビュー画面で同じものを出すので、組み立てはここ1か所にまとめる。
   レイド開催期間は紫のバーで示す(週をまたぐぶんは各日のセルに帯を出して繋げる)。 */
function season1CalendarHtml(){
  if(typeof SEASON1_MUTATORS==='undefined') return '';
  const { weeks, start } = buildSeason1CalendarWeeks();
  const dow = ['日','月','火','水','木','金','土'];
  const today = new Date(); today.setHours(0,0,0,0);
  const isToday = (date)=> date.getFullYear()===today.getFullYear() && date.getMonth()===today.getMonth() && date.getDate()===today.getDate();
  const raidFrom = (typeof raidStartAt==='function') ? raidStartAt().getTime() : null;
  const raidTo   = (typeof raidEndAt==='function')   ? raidEndAt().getTime()   : null;
  // その日がレイド期間内か / 期間の初日・最終日か(バーの角丸を付ける位置)
  const raidInfo = (date)=>{
    if(raidFrom==null || !RAID_ACTIVE) return null;
    const t = date.getTime();
    if(t < raidFrom || t >= raidTo) return null;
    return { first: t===raidFrom, last: t+86400000>=raidTo };
  };
  const seasonLabel = (typeof SEASON_LABEL!=='undefined' && SEASON_LABEL) ? SEASON_LABEL : 'シーズン1';
  const endStr = (SEASON_EDITIONS[SEASON_EDITION]||{}).endDate;
  const end = endStr ? new Date(endStr+'T00:00:00') : null;
  // 終わりの日は、過ぎていないときだけ出す(次の版が始まるまで今のシーズンは続くため)
  const endLabel = (end && end >= today) ? `〜${end.getMonth()+1}/${end.getDate()}` : '開始';
  let html = `<div class="s1prev-cal-month">${start.getFullYear()}年${start.getMonth()+1}月〜(${seasonLabel} ${start.getMonth()+1}/${start.getDate()}${endLabel}・以降は同じ曜日パターンで毎週繰り返し)</div>`;
  html += `<div class="s1prev-cal-grid s1prev-cal-head">${dow.map(d=>`<div class="s1prev-cal-dow">${d}</div>`).join('')}</div>`;
  weeks.forEach(week=>{
    html += `<div class="s1prev-cal-grid">` + week.map(date=>{
      if(!date) return `<div class="s1prev-cal-cell empty"></div>`;
      const before = date < start;
      const m = SEASON1_MUTATORS.find(mm=>mm.day===date.getDay());
      const badges = before ? [] : mutatorBadgeLabels(m);
      const raid = raidInfo(date);
      // 週をまたぐぶんは、行の端では横に伸ばさない(カレンダーの外にはみ出さないように)
      const raidBar = raid
        ? `<div class="s1prev-cal-raid${raid.first?' is-first':''}${raid.last?' is-last':''}`
          + `${date.getDay()===0?' is-rowstart':''}${date.getDay()===6?' is-rowend':''}">`
          + `${raid.first?'🐉レイド':''}</div>`
        : '';
      return `<div class="s1prev-cal-cell ${before?'before-start':''} ${isToday(date)?'is-today':''}">
        <div class="s1prev-cal-date">${date.getDate()}${isToday(date)?'<span class="s1prev-cal-today-tag">本日</span>':''}</div>
        ${raidBar}
        <div class="s1prev-cal-badges">${badges.map(b=>`<span class="s1prev-badge">${b}</span>`).join('')}</div>
      </div>`;
    }).join('') + `</div>`;
  });
  return html;
}
function season1LegendHtml(){
  if(typeof MUTATOR_LEGEND==='undefined') return '';
  const rows = MUTATOR_LEGEND.map(l=>
    `<div class="s1prev-legend-item"><span class="s1prev-badge">${l.label}</span><span class="s1prev-legend-desc">${l.desc}</span></div>`).join('');
  const raidRow = RAID_ACTIVE
    ? `<div class="s1prev-legend-item"><span class="s1prev-badge s1prev-badge-raid">レイド</span><span class="s1prev-legend-desc">レイドバトル「${RAID_BOSS.name}」の開催期間(${RAID_DURATION_DAYS}日間)</span></div>`
    : '';
  return rows + raidRow;
}
// プレイヤーのシーズン画面に出すスケジュールと説明
function renderSeasonSchedule(){
  const cal = document.getElementById('seasonCalendar');
  if(cal) cal.innerHTML = season1CalendarHtml();
  const legend = document.getElementById('seasonLegend');
  if(legend) legend.innerHTML = season1LegendHtml();
}
function renderSeason1Preview(){
  const track = document.getElementById('season1PreviewTrack');
  if(track && typeof SEASON_REWARDS!=='undefined'){
    track.innerHTML = SEASON_REWARDS.map((r,i)=>{
      const t = i+1;
      const milestone = (t%5===0);
      const rewardMid = r.skin
        ? `<img class="s1prev-card-skin" src="${skinPreviewSrc(r.skin,'front')}" alt=""><div class="s1prev-card-reward">✨${skinMeta(r.skin).name}</div>`
        : `<div class="s1prev-card-reward">${rewardText(r)}</div>`;
      return `<div class="s1prev-card ${milestone?'milestone':''} ${r.skin?'s1prev-card-final':''}">
        <div class="s1prev-card-num">T${t}</div>
        ${rewardMid}
      </div>`;
    }).join('');
  }
  // カレンダーと説明はプレイヤー画面と同じものを使う(2か所に書かない)
  const cal = document.getElementById('season1PreviewCalendar');
  if(cal) cal.innerHTML = season1CalendarHtml();
  const legend = document.getElementById('season1PreviewLegend');
  if(legend) legend.innerHTML = season1LegendHtml();
}
document.getElementById('adminSeason1Btn').addEventListener('click', ()=>{
  renderSeason1Preview();
  document.getElementById('season1PreviewOverlay').classList.remove('hidden');
});
document.getElementById('closeSeason1PreviewBtn').addEventListener('click', ()=>{
  document.getElementById('season1PreviewOverlay').classList.add('hidden');
});

// 管理者確認用: ガチャの強い演出を、ダイヤを使わず何も受け取らずに見る(data-gacha-fx = freeze / crash)
document.querySelectorAll('[data-gacha-fx]').forEach((btn)=> btn.addEventListener('click', async ()=>{
  if(gachaAnim.phase!=='idle') return;
  document.getElementById('closeAdminBtn').click();
  openGachaScreen(); setGachaMode('skin');
  for(let i=0; i<40 && !(gfxPicReady() && Object.keys(GFX_TRK).length>=10); i++) await new Promise(r=> setTimeout(r, 250));
  if(!gfxPicReady() || gachaAnim.phase!=='idle'){ pushToast('演出の絵を読み込めませんでした'); return; }
  const item = (rarity, list)=> ({ rarity, kind:'item', key:pickRandom(list) });
  const results = Array.from({ length:10 }, (_, i)=> i===7 ? { rarity:'SSR', kind:'skin', skinId:pickRandom(gachaSsrSkinIds()) } : i%3===1 ? item('R', GACHA_R_ITEMS) : item('N', GACHA_N_ITEMS));
  results[9] = { rarity:'SR', kind:'skin', skinId:pickRandom(allColorSkinIds()) };
  pushToast('確認用の演出です(何も受け取りません)');
  gachaPlay(results, 10, [], btn.dataset.gachaFx);
}));
// 管理者確認用: 動画・画像の読み込み状況をチェックしてから昇格演出→SSRリビールまでを通しで再生する
document.getElementById('adminSsrPromoteCheckBtn').addEventListener('click', async ()=>{
  const { video, videoWebm, img } = await checkSsrPromoteAssets();
  // 番長・轟は専用演出なので、確認用には番長・轟以外のSSRを1つ選ぶ
  const sampleSkin = (typeof gachaSsrSkinIds==='function' ? gachaSsrSkinIds().find(id=>id!=='rock_ssr') : null);
  if(!sampleSkin){ alert('確認用のSSRスキンが見つかりません'); return; }
  ssrPromoteDebugMode = true;
  ssrPromoteDebugLines = [];
  // ファイル取得結果は演出パネル(黒画面)の診断表示に直接書き込む(演出に隠れて見えなくなる別要素には出さない)
  ssrPromoteDebugLog('--- 素材読み込み診断(cache:no-store) ---');
  ssrPromoteDebugLog(video);
  ssrPromoteDebugLog(videoWebm);
  ssrPromoteDebugLog(img);
  document.getElementById('closeAdminBtn').click(); // 演出を隠さないよう管理者画面を正規の手順で閉じておく
  openGachaScreen(); // ssrPromoteOverlay/ssrRevealOverlayはガチャ画面の子要素なので、開いておかないと表示されない
  // 管理者の確認は何度も見るのでスキップを出す
  runSsrPromotionSequence(sampleSkin, ()=>{
    showSsrReveal(sampleSkin, ()=>{ pushToast('🎬 演出確認 完了'); ssrPromoteDebugMode = false; });
  }, { skippable:true });
});
/* 管理者確認用: 指定したSSRスキンの専用昇格演出を、素材の読み込み診断つきで通しで再生する。
   確認するURLは SKIN_MEDIA.promote から作るので、スキンを足してもこの関数は変えなくてよい
   (増えるのはボタン1行と、その下の1行だけ)。 */
async function adminRunPromoteCheck(skinId){
  const p = ((typeof skinMediaOf==='function' && skinMediaOf(skinId)) || {}).promote;
  if(!p || !p.video){ alert('このスキンには専用の昇格演出がありません'); return; }
  const name = (typeof skinMeta==='function') ? skinMeta(skinId).name : skinId;
  const urls = [p.video + '.mp4', p.video + '.webm'];
  if(p.audio) urls.push(p.audio);
  const lines = await checkAssetUrls(urls);
  ssrPromoteDebugMode = true;
  ssrPromoteDebugLines = [];
  // 診断は演出パネル(黒画面)へ直接書く。演出に隠れる別要素には出さない
  ssrPromoteDebugLog(`--- ${name} 素材読み込み診断(cache:no-store) ---`);
  lines.forEach(l=>ssrPromoteDebugLog(l));
  if(typeof ensureSkinPromoteSe==='function') ensureSkinPromoteSe(skinId);
  document.getElementById('closeAdminBtn').click();  // 演出を隠さないよう正規の手順で閉じる
  openGachaScreen();  // 演出のオーバーレイはガチャ画面の子要素なので開いておく
  // 管理者の確認は何度も見るのでスキップを出す
  runSsrPromotionSequence(skinId, ()=>{
    showSsrReveal(skinId, ()=>{ pushToast(`🎬 ${name} 演出確認 完了`); ssrPromoteDebugMode = false; });
  }, { skippable:true });
}
/* 専用の昇格演出を持つSSRスキンの確認ボタンを SKIN_MEDIA から自動生成する。
   モンスター作成スタジオでSSR昇格演出を追加すると SKIN_MEDIA に promote の行が増えるので、
   index.html もこの関数も触らずにボタンが1つ増える(**手書きの対応表を新しく作らない**)。
   絵文字はスキンごとに持たず🎬で統一する(表を増やすと追記漏れで化けるため)。 */
function renderAdminPromoteCheckBtns(){
  const wrap = document.getElementById('adminPromoteCheckBtns');
  if(!wrap || typeof SKIN_MEDIA==='undefined') return;
  const ids = Object.keys(SKIN_MEDIA).filter(id=> SKIN_MEDIA[id].promote && SKIN_MEDIA[id].promote.video);
  wrap.innerHTML = ids.map(id=>{
    const name = (typeof skinMeta==='function' && SSR_SKINS[id]) ? skinMeta(id).name : id;
    return `<button class="admin-grant-dia-btn" data-promote-skin="${id}">🎬 ${name} 昇格演出確認</button>`;
  }).join('');
  wrap.querySelectorAll('[data-promote-skin]').forEach(b=>
    b.addEventListener('click', ()=>adminRunPromoteCheck(b.dataset.promoteSkin)));
}
renderAdminPromoteCheckBtns();

/* ===== 管理者: ランキング記録の削除 =====
   テストプレイ等で紛れ込んだ記録(例: チーム全員の検証で1位に残った記録)を
   発注者が名前検索→項目単位/レコード単位で消せるようにする。
   scoresは1レコード=名前×モンスターなので、同じ名前でも複数モンスターぶん出ることがある。
   削除する項目名はランキング側(RANKING_MAP_SUFFIX等)と同じ実体を指す。 */
const ADMIN_SCORE_FIELDS = [
  ['killsNormal','キル(通常マップ)'], ['damageNormal','ダメージ(通常マップ)'],
  ['killsReal','キル(リアルマップ)'], ['damageReal','ダメージ(リアルマップ)'],
  ['killsTeam','キル(チーム戦)'], ['damageTeam','ダメージ(チーム戦)'],
  ['kills','キル(旧形式)'], ['damage','ダメージ(旧形式)'],
  ['mastermonLevel','マスモンLv'], ['mastermonRebirth','転生回数'], ['mastermonStatTotal','ステ合計'],
  ['rankPoint','段位ポイント'], ['rankRpSum','モンスター別RP'],
];
/* 取り消せない操作の2回タップ確認。1回目は赤く武装するだけ、もう一度押すと実行。
   3秒たつと自動で武装解除する(押しっぱなしで席を離れて誤爆するのを防ぐ)。 */
function armAdminDangerBtn(btn, idleText, armedText, onConfirm){
  let timer = null;
  const disarm = ()=>{ btn.classList.remove('armed'); btn.textContent = idleText; clearTimeout(timer); timer=null; };
  btn.textContent = idleText;
  btn.onclick = ()=>{
    if(btn.classList.contains('armed')){ disarm(); onConfirm(); return; }
    btn.classList.add('armed'); btn.textContent = armedText;
    timer = setTimeout(disarm, 3000);
  };
}
async function adminRunScoreSearch(){
  const input = document.getElementById('adminScoreSearchInput');
  const wrap = document.getElementById('adminScoreResults');
  const name = (input.value||'').trim();
  if(!name){ wrap.innerHTML = '<div class="admin-score-empty">プレイヤー名を入力してください</div>'; return; }
  if(!window.__aramonAdminFindScores){ wrap.innerHTML = '<div class="admin-score-empty">ランキング機能が利用できません</div>'; return; }
  wrap.innerHTML = '<div class="admin-score-empty">検索中…</div>';
  const rows = await window.__aramonAdminFindScores(name);
  if(rows==null){ wrap.innerHTML = '<div class="admin-score-empty">検索に失敗しました</div>'; return; }
  if(!rows.length){ wrap.innerHTML = '<div class="admin-score-empty">該当する記録がありません</div>'; return; }
  wrap.innerHTML = rows.map((r,i)=>{
    const fieldRows = ADMIN_SCORE_FIELDS.filter(([k])=> r[k]!=null && r[k]!==0).map(([k,label])=>
      `<div class="admin-score-field-row">
        <span class="admin-score-field-label">${label}</span>
        <span class="admin-score-field-val">${r[k]}</span>
        <button class="admin-danger-btn" data-row="${i}" data-field="${k}">この項目を消す</button>
      </div>`).join('');
    const elemLabel = r.elementLabel || (typeof ELEMENTS!=='undefined' && ELEMENTS[r.element] ? ELEMENTS[r.element].label : r.element);
    return `<div class="admin-score-card" data-row="${i}">
      <div class="admin-score-card-head">
        <span class="admin-score-card-name">${rankEscape(r.name)}</span>
        <span class="admin-score-card-elem">${rankEscape(elemLabel)}${r.mastermonName?'・『'+rankEscape(r.mastermonName)+'』':''}</span>
      </div>
      ${fieldRows || '<div class="admin-score-empty">数値の記録がありません</div>'}
      <button class="admin-score-card-delete" data-row="${i}">🗑 このレコードを丸ごと削除(全項目)</button>
    </div>`;
  }).join('');
  /* armAdminDangerBtn は btn.onclick を1本だけ差し替える方式なので、
     失敗時に btn.disabled を戻すだけで再武装できる(ハンドラは元のまま生きている)。 */
  wrap.querySelectorAll('.admin-danger-btn[data-field]').forEach(btn=>{
    const r = rows[Number(btn.dataset.row)];
    const label = ADMIN_SCORE_FIELDS.find(([k])=>k===btn.dataset.field)[1];
    armAdminDangerBtn(btn, 'この項目を消す', 'もう一度で削除', async ()=>{
      btn.disabled = true;
      const ok = await window.__aramonAdminDeleteScoreField(r.name, r.element, btn.dataset.field);
      if(ok){ pushToast(`${r.name}の「${label}」を削除しました`); adminRunScoreSearch(); }
      else{ pushToast('削除に失敗しました'); btn.disabled = false; }
    });
  });
  wrap.querySelectorAll('.admin-score-card-delete').forEach(btn=>{
    const r = rows[Number(btn.dataset.row)];
    armAdminDangerBtn(btn, '🗑 このレコードを丸ごと削除(全項目)', '本当に削除しますか？もう一度タップ', async ()=>{
      btn.disabled = true;
      const ok = await window.__aramonAdminDeleteScoreRecord(r.name, r.element);
      if(ok){ pushToast(`${r.name}のレコードを削除しました`); adminRunScoreSearch(); }
      else{ pushToast('削除に失敗しました'); btn.disabled = false; }
    });
  });
}
document.getElementById('adminScoreSearchBtn').addEventListener('click', adminRunScoreSearch);
document.getElementById('adminScoreSearchInput').addEventListener('keydown', (e)=>{
  if(e.key==='Enter') adminRunScoreSearch();
});
// 管理者画面のタブ切替(プレイ状況 / 音声確認)
function adminShowTab(tab){
  document.querySelectorAll('.admin-tab').forEach(t=>t.classList.toggle('active', t.dataset.tab===tab));
  document.getElementById('adminStatsPane').classList.toggle('hidden', tab!=='stats');
  document.getElementById('adminSePane').classList.toggle('hidden', tab!=='se');
  document.getElementById('adminToolsPane').classList.toggle('hidden', tab!=='tools');
  if(tab==='tools'){ buildAdminSkinMenu(); updateAdminSkinBtn(); buildAdminRebirthMenu(); }
  if(tab!=='se' && typeof bgmSetTrack==='function') bgmSetTrack('title'); // 音声確認タブを離れたらテストBGMを止める
}
document.querySelectorAll('.admin-tab').forEach(t=> t.addEventListener('click', ()=>adminShowTab(t.dataset.tab)));
async function openAdminScreen(){
  document.getElementById('adminScreen').classList.remove('hidden');
  adminShowTab('stats'); // デフォルトはプレイ状況
  adminSelectedPlayer = null;
  adminShowStatSubtab('sum'); // プレイ状況内はデフォルトで「まとめ」
  document.getElementById('adminSummary').innerHTML = '<div class="rank-empty">読み込み中…</div>';
  document.getElementById('adminTotalMatches').textContent = '読み込み中…';
  document.getElementById('adminMapChart').innerHTML = '';
  document.getElementById('adminMonsterChart').innerHTML = '';
  document.getElementById('adminPlayerList').innerHTML = '';
  renderAdminSeGrid();
  renderAdminBgmGrid();
  adminShowSeSubtab('se'); // 音声確認タブ内はデフォルトでSE
  await fetchAdminMatchLogs(true);
  renderAdminData();
}
document.getElementById('closeAdminBtn').addEventListener('click', ()=>{
  document.getElementById('adminScreen').classList.add('hidden');
  document.querySelectorAll('#adminScreen .custom-select-menu').forEach(m=>m.classList.add('hidden'));
  if(typeof bgmSetTrack==='function') bgmSetTrack('title'); // テストBGMを止めてトップのタイトルBGMへ
  document.getElementById('startScreen').classList.remove('hidden');
});

/* =====================================================================
   LOOP
===================================================================== */

/* =====================================================================
   タイトル画面
   ・起動直後に表示。ロゴのスライドイン中に読み込み(フォント・画像・SW登録)を待つ
   ・終わったら中央に「TAP START」を点滅させ、タップでロビーへ
   ・タップはユーザー操作なので、ここでBGM/SEの起動(audioInit)も済ませる
===================================================================== */
const TITLE_TIPS = ['赤は緑に、緑は黄に、黄は青に、青は赤に強い', '上へ2回はじくと、指を離しても走り続ける', '点線の円が、次の安全圏', '修行チケットを拾うと、上の段階の技が使える', '試合に出すほど、マスモンは強くなる', '遠征に出すと、遊んでいない間も育つ'];   // 読み込みの間に出すひとこと
const TITLE_MIN_MS = 1900;   // ロゴのスライドイン+光沢を見せる最低時間
/* ロビーへ初めて入ったときに出す物。挑戦のリンクから来た人は、試合のあとでここを通る */
function titleLobbyPopups(){
  if(typeof exploreInviteOpen==='function' && exploreInviteOpen()){ if(typeof flushPendingLoginBonusPopup==='function') flushPendingLoginBonusPopup(); return; }   // 探検の招待のリンクから来た人は、まっすぐその依頼(部屋)へ
  // 初回チュートリアル(未ログイン・未完了の端末だけ)。ポップアップより先に判断する
  if(typeof tutorialMaybeStart==='function') tutorialMaybeStart();
  if(typeof maybeFlushPendingPromoPopups==='function') maybeFlushPendingPromoPopups();
  if(typeof flushPendingLoginBonusPopup==='function') flushPendingLoginBonusPopup(); // ログインボーナスはロビーで出す(タイトルには出さない)
}
function initTitleScreen(){
  const scr = document.getElementById('titleScreen');
  if(!scr) return;
  const fill = document.getElementById('titleLoadingFill');
  const loading = document.getElementById('titleLoading');
  const tap = document.getElementById('titleTapStart');
  const started = performance.now();
  let ready = false, entered = false;

  // 実際に待つもの: Webフォント / タイトル画像 / ページのload(SW登録・スクリプト)
  const waitImage = (src)=> new Promise(res=>{
    const im = new Image();
    im.onload = im.onerror = ()=>res();
    im.src = src;
  });
  const waitLoad = () => (document.readyState==='complete')
    ? Promise.resolve()
    : new Promise(res=>window.addEventListener('load', res, { once:true }));
  const tasks = [
    (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve(),
    waitImage('images/title_bg.jpg'),
    waitImage('images/title_logo.png'),
    waitImage('images/top_bg.jpg'),
    waitLoad(),
  ];
  // 進捗はタスクの完了数で出す(止まって見えないよう、待っている間も少しずつ進める)
  let done = 0;
  const pctEl = document.getElementById('titleLoadingPct'), tipEl = document.getElementById('titleTip');
  if(tipEl) tipEl.textContent = TITLE_TIPS[Math.floor(Math.random()*TITLE_TIPS.length)];
  const setPct = p => { const v = Math.min(100, Math.round(p)); if(fill) fill.style.width = v + '%'; if(pctEl) pctEl.textContent = v + '%'; };
  const tick = setInterval(()=>{
    const byTime = Math.min(88, (performance.now()-started) / TITLE_MIN_MS * 88);
    setPct(Math.max(byTime, done / tasks.length * 100));
  }, 80);
  tasks.forEach(t=>Promise.resolve(t).then(()=>{ done++; }).catch(()=>{ done++; }));

  Promise.all(tasks.map(t=>Promise.resolve(t).catch(()=>{})))
    .then(()=> new Promise(res=>setTimeout(res, Math.max(0, TITLE_MIN_MS - (performance.now()-started)))))
    .then(()=>{
      clearInterval(tick);
      setPct(100);
      ready = true;
      setTimeout(()=>{
        if(loading) loading.classList.add('hidden');
        if(tap && !challengeTitleInvite()) tap.classList.remove('hidden');   // 挑戦のリンクから来た人には別の入口
      }, 220);
    });

  function enterLobby(){
    if(!ready || entered) return;
    entered = true;
    // タップはユーザー操作なので、ここでオーディオを起動してタイトルBGMを鳴らす
    if(typeof audioInit==='function') audioInit();
    if(typeof playSe==='function') playSe('titleStart');
    if(typeof bgmSetTrack==='function') bgmSetTrack('title');
    if(window.__aramonTitleGo) window.__aramonTitleGo();
    scr.classList.add('fading');
    document.getElementById('startScreen').classList.remove('hidden');
    titleLobbyPopups();
    setTimeout(()=>{ scr.classList.add('hidden'); }, 660);
  }
  scr.addEventListener('click', enterLobby);
  window.addEventListener('keydown', (e)=>{
    if(!scr.classList.contains('hidden')) enterLobby();
  });
}

/* =====================================================================
   トップ画面(ロビー)の初期化。
   netState など後方で let / const 宣言している値を読むので、
   必ずファイル末尾(全ての宣言が済んだあと)で実行する。
===================================================================== */
{
  const scr = document.getElementById('startScreen');
  const sync = ()=>{
    // 画面が隠れている間はタイマーを回さない(歩行アニメ・バナー切り替え・部屋の監視)
    if(scr.classList.contains('hidden')){ stopLobbyWalkAnim(); stopLobbyBannerLoop(); stopLobbyRoomPoll(); stopExpeditionTick(); }
    else refreshLobby();
  };
  new MutationObserver(sync).observe(scr, { attributes:true, attributeFilter:['class'] });

  updateModePickPanels();   // 前回の選択が無い人でも、選んでいるモードの札を最初から広げておく

  // マッチング/部屋一覧パネルが出ている間は、背後のロビーを操作させない
  {
    const panels = ['lobbyScreen','roomListScreen'].map(id=>document.getElementById(id)).filter(Boolean);
    const syncBehind = ()=>{
      const open = panels.some(p=>!p.classList.contains('hidden'));
      scr.classList.toggle('behind-matching', open);
    };
    // 待機画面が閉じたら、貸していた立体をロビーへ返す(閉じる場所が6か所あるので、ここ1か所で受ける)
    const wait = document.getElementById('lobbyScreen');
    new MutationObserver(()=>{ if(wait.classList.contains('hidden')) stageReturn(document.getElementById('lobbyHeroStage')); else renderLobbyHero(); }).observe(wait, { attributes:true, attributeFilter:['class'] });
    panels.forEach(p=> new MutationObserver(syncBehind).observe(p, { attributes:true, attributeFilter:['class'] }));
    syncBehind();
  }

  // マスモン画面の開閉に合わせてBGMを戻す(トレーニング中に一覧やトップへ抜けた場合)
  const mmScr = document.getElementById('mastermonScreen');
  if(mmScr) new MutationObserver(()=>updateMetaBgm()).observe(mmScr, { attributes:true, attributeFilter:['class'] });

  // ヘッダーのロビーBGMチップ → 曲の選択画面
  const bgmBtn = document.getElementById('headerBgmBtn');
  if(bgmBtn) bgmBtn.addEventListener('click', openLobbyBgmOverlay);
  const closeBgmBtn = document.getElementById('closeLobbyBgmBtn');
  if(closeBgmBtn) closeBgmBtn.addEventListener('click', closeLobbyBgmOverlay);
  const bgmList = document.getElementById('lobbyBgmList');
  if(bgmList) bgmList.addEventListener('click', (e)=>{
    const item = e.target.closest('.lobby-bgm-item');
    if(item) pickLobbyBgm(item.dataset.bgm);
  });
  updateLobbyBgmLabel();

  buildLobbyBanner();
  buildMonsterGrid();
  /* 前回のマップ/プレイモード/参戦モンスターを復元する。
     【順番が重要】起動時の初期値(top-levelの setRealMapMode(…) など)より後で、
     かつ **buildMonsterGrid() より後** に呼ぶこと。復元の最後に renderSelectorCards() が
     走るので、先に呼ぶと #mastermonSelectCard がまだ無くて例外→初期化が止まり、
     「読み込み中」から進まなくなる(実際に起きた)。 */
  restoreLobbyPrefs();
  shareBindUi();     // Xへのシェア(常設ボタンの結線。中身は開いたときに作る)
  /* 通信の状態の購読(F-8/F-9)。**window の load を待つ** ――
     __aramonNetWatch を作るのは network.js で、読み込み順ではこのファイルより後になる。
     ここで直接呼ぶとまだ生えていない(登録できずオフライン表示が出ない)。 */
  window.addEventListener('load', ()=>{
    if(typeof window.__aramonNetWatch === 'function') window.__aramonNetWatch(()=>refreshNetUiState());
    else refreshNetUiState();
    // firebase.js の読み込み待ちの猶予が明けた時点でもう一度見る(読めなかった場合はここで沈む)
    setTimeout(refreshNetUiState, NET_READY_GRACE_MS + 200);
  });
  sync();
  initTitleScreen();
}
