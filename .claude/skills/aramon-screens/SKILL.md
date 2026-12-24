---
name: aramon-screens
description: 荒野モン動の各画面の作り(タイトル・ロビー・モンスターを選ぶ画面・マスモン詳細・射撃訓練場・視点設定・更新履歴・管理者画面)。ui.jsやindex.htmlで画面のUIを直す・足すときに読む。
---

# 画面まわり(ui.js / index.html)

## タイトル

- 起動 → `#titleScreen` → タップ → `#startScreen`(ロビー。HTMLで`.hidden`付き)。
- ロゴの光沢は`background-position`だけ動かす。**要素をtransformで動かすとmaskごと動いて別位置にロゴ形が浮き出る。**
- `initTitleScreen()`が`document.fonts.ready`/各画像/`window.load`を待ち、最低`TITLE_MIN_MS`(1.9秒)は表示。
- **タップ時に`audioInit()`とタイトルBGMを開始**(iOSは操作なしに音を出せない)。タップSEは`titleStart`(未ロード時`jakiin`)。

## ロビー(トップ画面)

- 1画面完結でスクロールしない。`#lobbyLayout`が左メニュー/中央/右の3カラム。
- 左: ミッション(デイリー+シーズン1をタブで統合。`#missionOverlay`)/ガチャ/ショップ/バッグ/ランキング/ギャラリー(`#galleryOverlay`。スキン鑑賞+着せ替え導線・SSR専用メディア再生。後述) + 最下部バナー(`LOBBY_BANNERS`に1件足すだけで増える。新SSR追加時は`tools/studio_web.html`が自動で1件先頭に追記し5件を超えたら末尾を落とす)。
- **試合中の画面(2026-12-23に刷新)**: 欄は箱で囲わず、端から消える影+文字の縁取り(`--hud-edge`)。スタイルは`#hud:not(.explore-mode)`に閉じてあり、探検は別(`#hud.explore-mode`)。
  上の中央は方位バー(`render.js`の`drawCompassStrip`。安置・味方・ピン)。レイドは`#statsPanel`ごと隠れるので従来の円の矢印(`drawZoneCompass`)が出る。技の3枠の絵は`moveShapeKind()`が技の形から自動で決める(色=オーラ)。
  触ったら`node tools/hud_check.mjs`。
- **ロビーの見た目(2026-12-23に刷新)**: マップ/プレイモードのボタンは`updateLobbyPickLabels()`が`--pick-img`へ絵を入れる(`mapThumbUrl()`/`modeThumbUrl()`)。選択画面のカードは同じ関数の絵を`--thumb`に使う。撮り比べは`node tools/ui_shot.mjs --out <dir> [--only 名前] [--port]`。
- 中央: 小さいロゴ → `#lobbyMonsterStage`(**これ自体が`<button>`。押すとモンスター選択オーバーレイ。`div`に戻さない**) → 名前 → タップ案内。歩行は`renderLobbyMonster()`が`monsterWalkFrameDataUrls()`のdataURLを差し替える。**マスモン選択中だけ装備スキンを反映。** 未ロードなら静止画のまま0.35秒×6回リトライ。
- 右: マップ/プレイモードの値表示ボタン(押すとオーバーレイ。実体のDOMを移しただけなのでハンドラは不変。表示更新は`updateLobbyPickLabels()`)→ `バトル開始`(`#joinBtn`。光沢スイープは無効時に止める)。
- ヘッダー: ⚙️設定 / 👤マイページ / 🆕更新履歴 / 🎵ロビーBGM。**元のボタンをDOMごと移動しただけ**でIDもハンドラも同じ。高さは`--top-header-h`(`#lobbyLayout`と右パネルの`top`も同じ変数)。🎵は曲名を出すチップで、押すと`#lobbyBgmOverlay`(曲の一覧)。**曲名は長いので`max-width`+`text-overflow:ellipsis`で止める**(詳細は aramon-audio)。
- **ポップ・バッジ・通知ドットには`pointer-events:none`を付ける。** `.mode-tab-wrap`のポップはボタンの**外側**にあるため、付けないとポップの上を押しても何も起きない(「レイドを選んだのに表示が変わらない」の正体)。あわせて**タブの選択は`#modeTabs`への委譲で受け、`.mode-tab-wrap`から中のボタンへ解決する**(`selectModeTab()`)。新しいポップを足したら`style.css`の`pointer-events:none`のセレクタ一覧にも足す。
- **前回の選択(マップ/リアル切替/プレイモード/人数/参戦モンスター)は`aramon_lobby_prefs_v1`に保存し、起動時に`restoreLobbyPrefs()`で戻す。** 端末ごとの操作の好みなので**アカウント同期には入れない**(視点設定と同じ)。**選ぶ場所を足したら`saveLobbyPrefs()`の呼び出しも足す。** **`saveLobbyPrefs()`は復元が済むまで何もしない**(`lobbyPrefsReady`)。起動時のトップレベル初期化(`setRealMapMode(false)`など)からも保存が呼ばれるので、この止め方が無いと**復元より先に既定値で上書きされて前回の選択が消える**(実際にそうなっていた)。 復元は必ず存在チェック付き(消したマスモン→素のモンスター、終わったレイド→ソロ、壊れた値→何もしない)。`setRealMapMode(false)`など起動時の初期値より**後**、かつ**`buildMonsterGrid()`より後**に呼ぶこと。復元の最後に`renderSelectorCards()`が走るので、先に呼ぶと`#mastermonSelectCard`がまだ無くて例外になる。復元自体はtry-catchで包んであるが、**初期化ブロックで例外が出るとタイトルが「読み込み中」から進まなくなる**(`initTitleScreen()`まで到達しないため)。v472で実際に本番を止めた。
- **タイマーは`#startScreen`のclassをMutationObserverで見て、隠れたら停止**(歩行・バナー・部屋の監視)。**新しい定期処理を足したら`refreshLobby()`で開始・隠れた側で停止の両方に足す**(試合中に通信を続けないため)。
- **募集中の部屋の待機人数バッジ**(`updateLobbyRoomBadges` → `#raidWaitBadge`/`#multiWaitBadge`)は`__aramonListOpenRooms('br'|'raid')`を15秒ごとに見るだけ。**バッジを絶対配置でボタンの外へ出さない**(はみ出す/中の文字を覆う。実測で両方発生)。左メニューは幅が固定(最小104px)なので中身に入れると溢れる→**文字の右の空きへ`position:absolute`で重ねる**。プレイモードは縦並びなので値の下に普通に置く。
- **ロビーの初期化ブロックはui.js末尾に置く**(`netState`等を読むためTDZで落ちる)。**このブロックで例外が出るとタイトル画面が「読み込み中」で固まる**(末尾の`initTitleScreen()`が呼ばれない)。DOMを触る初期化を足すときは、そのDOMを作る`buildXxx()`より後に置き、外部要因で失敗しうる処理はtry-catchで包む。
- マルチの待機(`#lobbyScreen`)と部屋一覧(`#roomListScreen`)は**全画面**。背後の`#startScreen`は隠さず`.behind-matching`で操作だけ止める。待機の左は自分の立体(`renderLobbyHero`が`#lobbyMonster3d`を借り、閉じたら監視役が返す)、右は参加者の札(`renderLobbyPlayerList`)。**何体も並べる立体の絵は`monShotImgTag()`+`fillMonShots()`**(`mon3d.js`の`Stage.snap`で1体ずつ1枚の絵にして覚える。動く立体は画面に1体だけ)。
- マップ・モードの選択は`.pick-full`(全画面の絵+札+決定)。絵は`tools/pick_art.mjs`で焼く。
- 設定は`#settingsOverlay`の1画面。中身は`setSettingsTab('audio'|'look'|'control'|'other')`、訓練場からは`openLookSettings()`(操作とその他のタブは出さない)。

## モンスターを選ぶ画面(モンスター一覧 / マスモンで共用。2026-12-23に作り直し)

- **エンジンは`createRosterSelect(cfg)`(ui.js)1つだけ。挙動の修正は必ずエンジン側で行う。** 左=顔の一覧 / 中央=選んだ1体(3D) / 右=強さと技+ボタン。見た目は`style.css`末尾の`.mp-*`。変数名は昔のまま`mlCarousel`/`mmCarousel`。
- **メニューの3Dはどの画面もロビーの`#lobbyMonster3d`を借りる**(WebGLを画面ごとに作らない)。`stageLend(置き場, モンスター, スキン, {act,spin,turn,yaw,tall})`で借り、`stageReturn(置き場)`で返す。見えている中で最後に借りた所に出て、そこが閉じれば前の画面へ戻る。閉じただけで返さない画面は`stageApply()`を呼ぶ。出ている間は置き場に`is-3d`が付くので、CSSで絵を隠す(モデルが無い・WebGLが使えないときは絵のまま)。`spin`=指で回せる / `turn`=ゆっくり回る / `tall`=頭上に余白を取る(ロビーと選ぶ画面だけ。ほかは枠いっぱい)。
- **画面を出してから`reset(key)`する。** 隠れている間は3Dを借りないので、先に呼ぶと絵が出ない。
- 送りの音(`cardSwipe`)は`select()`の1か所だけ。札と`‹ ›`はaudio.jsの共通タップ音から除外して二重鳴りを防いでいる。
- スワイプは`toLogicalDelta()`で強制横向きを直す。

## モンスター一覧 / マスモン詳細

- **モンスター一覧は「素の姿」を選ぶ画面なので装備スキンを一切見ない**: `defaultMonsterImgTag()` / `mlAuraOf()`(`MONSTER_AURA`直引き) / `buildMastermonMovesHtml(key,{ignoreSkin:true})`。ignoreSkinは擬似エンティティの`skinId`をnullにして関連関数をまとめて既定値にする。
- **マスモンは「着せ替え済みの姿」なので逆に装備スキンを反映する**(`equippedIconImgTag` / `getMonsterAura`)。混同しない。
- **詳細はどちらも`.tr-view`**: 中央の舞台(`.tr-stage`)に立体の1体と名札、右(`.tr-panel`)に中身。舞台は`renderDetailStage()`1か所で描く(モンスター側はタブなし・素の姿)。
- マスモン詳細(育てる画面)は左に章のタブが常に並ぶ(`training`/`dressup`/`grow`/`info`/`ayumi`/`edit`。最初は`MM_FIRST_TAB`)。**途中のメニュー画面と「戻る」は無い。** 中身は`renderMastermonDetail(key)`、操作は`.tr-foot`(スクロールの外)。章を足すときは`#mmDetailTabGrid`へ1つと、`renderMastermonDetail`の`TAB_TITLES`・`contentHtml`、layout_testの`PANELS`。
- 着せ替えは右の札を押すと中央の1体が着替える(`renderMastermonCard(key, skinId)`)。覚醒・転生・秘伝は`grow`の章(`buildMastermonMenuHtml`)で、条件が足りないうちも必要な物を出す。いまできるときはタブに赤い印。
- トレーニングの札の絵は`images/training/<キー>.webp`。`TRAINING_MENU`へ足したら`tools/training_items.js`へ形を足して焼く。
- STATUSは両画面共用の`caroStatusSecHtml()`。バー下の短縮説明は`STAT_SHORT_DESC`(`MASTERMON_STATS.desc`は長すぎる)。
- ヘッダーはスクロールさせず中身だけスクロール。右端には自前スライドバー`attachVisibleScrollbar()`(iOSのネイティブバーはスクロール中しか出ないため)。両画面共用なので修正はヘルパー側。ResizeObserverは`el._scrollbarRO`に持たせて同時使用でも壊れない。
- `renderMastermonList()`は「カードを作り直す」処理。**登録数が変わったら`build()`、値だけなら`refreshCards()`。改名・着せ替え・育成のあとは`renderMastermonCard()`で名札も描き直す**。

## 射撃訓練場

- ロビー右上の「射撃訓練場へ」(`#openRangeBtn`。バトル開始と同じくモンスター未選択では押せない)から`startShootingRange()`。
- **通常の試合と同じ初期化を通し、分岐は`game.trainingRange`1つだけ**にしてある(安置を止める/的の復活/アイテム再出現/勝敗なし)。触る場所は`update()`・`checkWin()`・`updateLootPickups()`・`drawZoneRings`系。
- マップは`wild_real`固定・`applyWorldScale(RANGE_WORLD_SCALE)`で狭くする。**安置は`zoneState.radius`をワールドより大きくして無効化する**(圏外のアイテムは消えてしまうため)。
- 的は`isTargetBot`。`updateTargetBotAI()`が2点間を往復させるだけで攻撃しない。倒すと`updateTrainingRange()`が数秒後に元の位置へ復活させる。射線上の岩は生成後に取り除く。
- アイテムは`rangeRespawn:true`。拾っても消さず`respawnAt`まで隠すだけ(描画側も`respawnAt`を見る)。
- モンスター切替はロビーと同じ`monsterPickOverlay`を開く。**選択画面を閉じたときの戻り先は`game.trainingRange`で分岐**(ロビーを出さずに訓練場へ戻り、`rangeApplyMonsterChange()`でその場で作り直す)。
- HUDは`#hud.range-mode`で安置パネル(`#topRight`)を隠し、`#rangeBar`(モンスター/視点設定/退出)を出す。BGMは`training`。

## 視点設定(視野角・左右/上下の感度)

- 実体は`world.js`の`lookSettings`(既定値`LOOK_DEFAULTS`・範囲`LOOK_LIMITS`)。**変更したら必ず`applyLookSettings()`**(視野角→`FOV_V`→`recomputeFocal()`)。
- **3D側は`window.__aramonLook`を毎フレーム読んでカメラのfovを合わせる。** 2Dの`project()`と視野角がずれると地面と2D描画が食い違う。
- 保存はui.jsの`aramon_look_v1`(端末ごとの操作設定なのでアカウント同期に入れない)。UIは音量設定と同じスライダー部品を流用。

## スキン覚醒(育て込んだマスモンの最終形態)

- **覚醒スキンは「ただのSSRスキン」。** `SSR_SKINS`に`awakenOf:'<元のid>'`付きで1行足すだけで、オーラ・tier3の技名と威力・歩行アニメ・アイコン・専用BGM/SEまで既存の表がそのまま効く(表示の入口が`entitySkinId()`→`getEquippedSkin()`の1本だから)。**ゲーム側に新しい分岐を作らない。**
- `awakenOf`付きは**4つ目の入手経路の印**で、`gachaSsrSkinIds()`/`raidGachaSsrSkinIds()`から除外される。全体の所持(`loadSkins().owned`)にも入れず、`ownedSkinsForElement()`が**そのマスモンの`mm.awaken`を見て一覧の末尾に足す**。だから「育てたこの子だけの姿」になり、**着せ替えで元の姿に戻せる**(戻せば強化も外れる)。
- 条件は`AWAKEN_REBIRTH_REQ`(転生回数)と`AWAKEN_STAT_MIN`(6ステータス**すべて**)の2定数だけ。判定は`awakenRequirements()`が「足りないものの一覧」を返し、`canAwakenMastermon()`はそれが空かを見るだけ。**満たしていなくてもボタンは隠さず`disabled`+残り(「転生あと1回・ちから あと100」)を出す** — 長期目標として一番効く。
- **強化は覚醒時に1つ選ぶ**(`AWAKEN_BOOSTS`)。威力/射程/弾速/範囲拡大速度/爆風の広がりのうち、**その子のtier3に効くものだけ**を`applies(move)`で絞って出す。**弾速と範囲拡大速度は同じ`projSpeed`**(AoE技では`fillSpeed`として使われる)なので、片方しか出ない。選んだ結果は`mm.awaken[元のid]='power'`のように残り、`awakenBoostForSkin()`→`ent.awakenBoost`→`skinTier3Move()`/`ssrTier3DmgMult()`へ流れる。マルチではホストが`awakenBoost`をボットの積み荷に載せる。
- **演出は専用の`#awakenAnimOverlay`**(素材を1つも使わないCSSアニメーション。転生の`#rebirthAnimOverlay`と同じ作りで、色だけ紫〜水色にして見分ける)。昇格演出(`runSsrPromotionSequence`)に相乗りしていたが、専用動画が無いと**音だけで何も起きない**ため作り直した(実機で報告・2026-08-11)。尺は`AWAKEN_ANIM_MS`とCSSのキーフレームで同じ値を持つ。**新しいオーバーレイなのでスクロールロック除外3か所へ追加済み。**
- **覚醒したら着せ替えと同じ4か所を全部作り直す**(`afterAwakenRefresh`)。`renderMastermonList` / **`renderMastermonCard`** / **`renderSelectorCards`** / `renderMastermonDetail`。後ろ2つが抜けていて、詳細の大きいカードとロビーのカードに新しい姿がすぐ出なかった。
- **`closeAwakenOverlay()`は`awakenKey`/`awakenPick`をnullに戻す。** 演出へ渡す値は**閉じる前に控える**(先に閉じると「何を強化したか」が空になる)。
- **覚醒できるようになったら見つけやすくする**: メニューの**一番上**へ出して光らせ(`awakenReadyFor()`が判定・`is-ready`)、マスモンのカードにも`✵ 覚醒できます`の印を出す。条件が足りないうちは今までどおり一番下で「あと何が要るか」を出す。
- **技一覧では「前 → 後」で見せる**(`buildMastermonMovesHtml`)。仮のエンティティに`awakenBoost`を載せないと**技一覧だけ強化前の数字**になる。どの数字が動くかは`AWAKEN_BOOSTS[].stat`が持つので、画面側に対応表を作らない。
- 覚醒スキンの**素材はスタジオの「覚醒スキンを作る」で作る**(元スキンの18枚に同じ加工を掛ける。詳細は aramon-monster-tools)。

## バッグ(`#bagOverlay`。アイテム / 称号の2タブ)

- **箱の高さを先に決め、中の欄がそれぞれスクロールする**(`height:calc(92*var(--vh))` + `display:flex`)。以前は箱ごとスクロールしていたため、**アイテムが増えると説明欄と「使用する」が画面の下へ押し出されて見えなくなっていた**(発注者指摘・2026-08-17)。スクロールするのは`#bagIconGrid`(左)/`#bagTargetList`(右)/`#bagTitleGrid`(称号)の3つだけ。**この3つに`max-height`を書き足さない**(箱の高さと食い違って余白や二重スクロールになる)。
- **右のマスモン一覧は選ぶまで閉じておく**(`renderBagTargetList`)。開くのは選択中の1体だけで、他は見出しの右に1行サマリ(そのアイテムでいちばん知りたい数字)を出す。全部開くと1画面に2体しか入らなかった。
- **選択中の1体は先頭へ持ってきて`position:sticky; top:0`で貼り付ける。** 左のアイテムを切り替えても一覧をスクロールしても位置が動かない。**貼り付ける要素は不透明な背景にする**(半透明のままだと下の行が透ける)。選択中以外は並べ替えない(位置が飛ぶと選び直しになる)。
- **使えない相手は`bagTargetBlockReason(itemKey, mmKey)`1か所で決める。** 一覧の選択可否・使用ボタンの可否・押したときの拒否を全部これで判定する。別々に書くと「一覧では選べるのに押すと断られる」がすぐ起きる。今の理由は 遠征中 / ステータス上限 / (ホラ貝で)遠征中でない の3つ。

## ギャラリー(`#galleryOverlay`。スキン / ミュージアムの2タブ)

- **所持スキン一覧はここが正**(バッグは`アイテム`/`称号`の2タブで、スキンは持たない)。`renderGallerySkins()`の一覧はモンスターごとの見出しなしのフラットグリッド(レアリティ→種族→色の順)。
- **タップすると`showSkinPreview(id, {selectable:true, selectLabel:'着せ替え画面へ', onSelect:...})`。** `showSkinPreview`の`opts.selectLabel`で下部ボタンの文言を上書きできる(未指定なら従来通り「このスキンを選ぶ」)。**新しい選択ボタンの用途を足すときはここへ`selectLabel`を追加するだけでよい**(ボタン自体・開閉・アニメは共通のまま)。
- **着せ替えへの導線は`jumpToDressup(element)`1つ**: `openMastermonScreen()`→`openMastermonDetail(element)`→`mmOpenTab('dressup')`の3呼び出し。**そのマスモンが未作成なら遷移せずトーストのみ**(着せ替えタブ自体がマスモン前提のため)。マスモンは`loadMastermons()[element]`で**種族名がそのままキー**(1種族1体)なので、スキンの`element`をそのままキーに使える。
- **ミュージアムの一覧対象は「所持していて`SKIN_MEDIA`か専用SE表のどちらかを持つSSR」**(`galleryMuseumSkinIds()`)。**SSRの専用SEは2系統ある**(番長・轟・人喰い女・ゼウス・ちょこ・ペルセポネのように`SKIN_MEDIA`導入より前から手書きで登録された古い方と、`SKIN_MEDIA.se`で登録する新しい方)。片方(`SKIN_MEDIA`だけ)しか見ないと、古いSSRの専用SEを「無い」と誤診断する(実際に起きた不具合。2026-08-13)。
  動画・BGMは`SKIN_MEDIA`にしか無いので、無ければボタンごと出さない(`zod_ssr`はムービー無し、等)。
- **既存のSSR専用メディア再生の仕組みをそのまま流用し、新しい配線を作らない**:
  - ムービー = `runSsrPromotionStage(ssrPromotionSkinMedia(id), id, onEnd)`を**共通演出を挟まず単独**で呼ぶ。再生先は共通の`#ssrPromoteOverlay`(z-index 701 > ギャラリーの600なので上に出る。**`#gachaOverlay`の中に置かない**——中に置くと`#gachaOverlay`がhiddenの間は子である動画も描画サイズ0×0になり、音だけ鳴って映像が出ない不具合になる。実際に起きたので独立した最上位オーバーレイにしてある)。
  - BGM = `ensureSkinBgmBuffers(id)` → `bgmSetTrack('skinBgm:'+id+':'+slot)`(管理者画面の`adminPlayBgm`と同じ呼び方)。
  - **SEは`gallerySkinSeName(id, slot)`で「実際に試合中に鳴る名前」を解決してから`playSe(name)`。** 解決先は`combat.js`の`SKIN_SUMMON_SE`/`SKIN_TIER3_SE`/`SKIN_HIT_SE`/`SKIN_KILL_SE`/`SKIN_WIN_SE`(**この表が専用SEの唯一の正**。区分の名前と並びは`SKIN_SE_SLOTS`。`SKIN_MEDIA.se`はここへ自動マージされるだけで、`SKIN_MEDIA.se`を直接読んではいけない——古いSSRを見落とす)。`skinSe:id:slot`形式(`SKIN_MEDIA.se`由来)のときだけ`ensureSkinMediaSeBuffers(id)`で追加読み込みが要る。手書きの専用SE(`gokongo`/`rize`等)は`audioInit()`内の`ensureProvidedSeBuffers()`で起動時に読み込み済み。**専用SEが無いスロットは何も表示しない**(共通SEで埋めない。ミュージアムは専用を聴く場所なので、共通SEを鳴らすのは「勝手な仕様変更」として発注者に差し戻された。2026-08-13)。
  - **「ロビーBGMにする」は`setLobbyBgmMode('skinBgm:'+id+':'+slot)`を呼ぶだけ。** `lobbyBgmChoices()`が所持スキンから同じidを自動で列挙しているので、ミュージアムで鳴らせる組み合わせは必ずロビーBGM選択肢としても有効(新しいデータ配線は不要)。
- **ミュージアムタブに入ったら`bgmSetTrack(null)`でBGMを止める。** タブを抜けた・ギャラリーを閉じたら`updateMetaBgm()`を呼んでロビー曲へ戻す(試合中でないときだけ効く既存の共通処理)。
- ロビー左メニューは**ミッション統合で1枠空けてからギャラリーを最後尾へ追加**(バッグ/ショップの隣接ペアは崩さない)。

## エモート(よろこぶ・だいすき・しょんぼり・おこる)

- **新しい画像を1枚も使わない。** 今出ている絵を`transform`で動かすだけなので、モンスターもスキンも増やし放題。定義は`data.js`の`EMOTES` + 並び順は`EMOTE_ORDER`。**増やすときはこの表に1行足すだけ**でロビーのボタンも管理者画面のSE確認も自動で増える。
- 動きは**キーフレームの表**(`keys:[[時刻,{y,sx,sy,rot},補間],…]`)で、`emoteTrack()`が補間する。補間は`s`(既定)/`out`(上昇)/`in`(落下)/`lin`/`back`(行き過ぎて戻る)。数字を触るだけで手触りを変えられる。
- **可愛く見せるための決めごとが3つある。守らないと「ただ揺れている」だけになる**(最初の実装がそれで実機で却下された):
  1. **足元を軸にする** — 再生中だけ`transform-origin:50% 100%`。中心を軸にすると宙に浮いて見える。
  2. **transitionを切る** — `#lobbyMonsterImg`には`transition:transform 0.12s`が付いており、毎フレーム書き換える動きが全部なまる。再生中だけ`transition:none`にして終わったら戻す。
  3. **つぶす→伸びる→行き過ぎる** — 跳ぶ前に必ずしゃがみ、着地で必ずつぶし、戻りは少し行き過ぎてから収める。左右対称の正弦波は使わない。
  繰り返すエモートは`decay`で1回ごとに小さくする(`emoteMotionAt(def,t,loopIdx)`)。
- 再生は`playEmote(el, key, opts)`1か所。**transformだけを書き、レイアウトを動かす値は触らない。** 二重再生の防止・DOMから外れたときの停止・終了時の後始末(transform/軸/transition/srcを元へ戻す)を全部ここが持つ。止めるのは`stopEmote(el)`。`opts.silent`で効果音だけ止める(リザルトはファンファーレと重なるため使う)。
- **効果音はエモートごと**(`EMOTES[k].se` → `SE_DEFS`の`emoteJoy`/`emoteSad`/`emoteAngry`/`emoteLove`。全部Web Audio合成)。**音の拍と動きの拍を揃える**(よろこぶは跳ねる周期0.62秒に合わせて3音)。
- **専用コマ(`EMOTE_FRAMES`)を入れたものだけコマ送りに切り替わる。** 値は`{prefix,n}`で`monsters/<prefix>1..n.png`。スキンIDの指定が素体より優先。無ければ共通モーション。
- 粒は`fx:{ch,n,mode,at,spread,every}`。`mode`は`rise`(舞い上がる)/`fall`(落ちる)/`pop`(頭上で弾ける)でCSSアニメーションが変わる。**1粒ずつ位置・大きさ・傾きを乱す**(`--dx`/`--sc`/`--rot`)。`every:true`なら1周ごとに出し直す。
- 粒は**`#appRoot`の中に`position:absolute`で置く。** 縦持ちでは`#appRoot`ごと90度回っているので、中に入れれば**向きも飛ぶ方向も自動で揃う**。
  - 位置は「実画面の中心 → `toLogicalPoint()`で論理座標へ」で出す(中心は回転しても動かない)。
  - **上下の寄せ(`fx.at`)と広がり(`fx.spread`)は`offsetWidth`/`offsetHeight`で計算する。** `getBoundingClientRect()`は回転後の外接箱なので、縦持ちだと幅と高さが入れ替わってズレる。
  - 以前はbody直下に置いて`html.force-landscape .emote-fx{transform:rotate(90deg)}`で自分で回していた。向きは直るが**位置がズレる**(実機で2回とも発覚)。**この方式へ戻さない。**
  - `pointer-events:none`で自分から消えるのでスクロールロック除外リストへの追加は不要。
- 絵のタップは`pickEmoteForTap()`で**嬉しい側(`tap`の重み)を出やすくする**。可愛がって毎回すねられると愛着の逆になる。
- **リザルトの勝ちだけは絵を動かさず粒だけ出す**(`fxOnly`)。`.resultScreen.win .result-monster-icon`のCSSアニメーションが`transform`を持っており、**CSSアニメーションはインラインの`transform`より強い**ので、両方書くとこちらが無視されるため。
- **`renderLobbyMonster()`は、出しているモンスターが同じままならエモート中に描き直さない**(`img.dataset.lobbySubject`で判定)。歩行コマの読み込み待ちリトライがこの関数を最大6回呼ぶので、素通しにするとエモートが毎回打ち消されて動かない(実際に踏んだ)。
- ロビーのエモート行(`#lobbyEmoteRow`)は`#lobbyMonsterStage`の**兄弟**に置く(ボタンの入れ子は不正)。ステージが`flex:1 1 auto`で余白を吸収するので、行を足してもステージが少し縮むだけで**スクロールは出ない**(667/812/568の3サイズで実測済み)。

## トレーニングカード(`#trainCardBar`。効果と数字は aramon-combat)

- **試合を止めない。** マルチはホスト権威で原理的に止められず、ソロだけ止めると挙動が2通りになる。`TRAIN_CARD_PICK_SEC`(8秒)で自動的に決まる。残り時間は**数字ではなく細いバー**(縦を使わないため)。
- **1組ずつ。** 出ている最中に拾ったら`trainCardQueue`へ積む。**試合の入口で必ず`resetTrainCards()`**(`entities=[]`と同じ行に置いてある4か所)。
- **botは選択UIを出さず即ランダム。** 分岐は`offerTrainCards()`の中だけで、`updateLootPickups`のループには足さない。
- **居場所は撃破/ダメージ欄(`#statsPanel`)のすぐ下**(発注者指定)。**横長の帯**にして視界を塞がない(1枚を「名前 → 増減」の横並びにして背を低くしてある)。iPhone横持ち(812x375 / 844x390)では先客と1pxも重ならないことを実測済み。**667x375・568x320は上の帯そのものが狭く指定位置では収まらない**ので、位置と大きさは「操作画面カスタマイズ」で動かしてもらう。
- **`HUD_DRAGGABLE`に入れてあるので位置と大きさを変えられる。** 普段は隠れている要素なので、編集モードのあいだだけ`showTrainCardSample(true)`が見本を出す(`enterHudCustomize`の`hudFlattenElement`より前に呼ぶこと。隠れたままでは位置を測れない)。
- **既定の中央寄せは`translateX(-50%)`のままでよい**(`hudFlattenElement`がleft/topへ畳み込み、`hudApplyPosScale`が`transform`をscaleだけに置き換える)。**出るときのアニメーションは透明度だけにする**(transformを動かすとカスタマイズした位置とぶつかる)。
- 行や文字を増やすときは4サイズで実寸を測り直すこと(`#hpPanel`/`#statsPanel`/`#topRight`/`#movePanel`/`#joystickBase`/`#fireBtn`/`#dashBtn`と重ならないか)。
- 3か所のスクロールロック除外リストに`#trainCardBar`を入れてある。

## 遠征(`#expeditionOverlay` / `#expeditionPickOverlay`)
- ミッションと同じく`page-full`+見出しの帯`.page-head`。枠は画面の高さいっぱいで、伸び縮みするのは情景(`.exp-scene`)だけ。

- **マスモン(`mm`)には何も保存しない。** 状態を持つのは`aramon_expedition_v1`(data.jsの`loadExpeditions`/`saveExpeditions`)だけ。`mm`の形を変えないでおくため(あとから足す機能が`mm`を丸ごと写す)。
- **拘束の判定は`expeditionIsBusy()`/`expeditionBusyKeys()`1か所。** 見ているのは4か所+1: 参戦ボタン(`mastermonUseBtn`)/ トレーニング実行 / バッグの対象一覧と`useBagItem` / 削除ボタン / 保険として`applyMastermonToPlayer()`。**新しく「マスモンを選ぶ場所」を足したらここも通す。**
- **参戦中のマスモンを送り出したら、完全な未選択へ戻す**(`selectedMastermonKey`だけでなく`selectedElement`も落とす)。マスモンだけ外すと素のモンスターが選ばれたままに見える。マスモンを削除したときと同じ扱い。
- **枠は所持マスモン数で解放**(`EXPEDITION_SLOT_UNLOCKS`。1体=1枠/3体=2枠/6体=3枠)。判定は`expeditionSlotCount()`。
- **報酬は行き先の`stat`との相性で 0.6〜1.7倍**(`EXPEDITION_AFFINITY`)。見込みと実際は同じ`expeditionRewardPreview()`を通すのでズレない。当たり枠とランダムの実だけ`expeditionRollResult()`が引く。
- **受け取りは先に枠を空けて保存してから渡す**(`expeditionClaim`)。二度押し・再読み込みでも二重に受け取れない。
- **状態の判定は純関数**(`expeditionSlotState`)。`loadMastermons()`は多くの画面から呼ばれるので、**読むたびに書き戻さない。**
- 残り時間は1秒ごとに**文字だけ**書き換える(`expeditionTickOnce`)。作り直すのは受け取り待ちへ変わったときだけ。**画面が閉じたら自分で止まり、`#startScreen`が隠れたときも止める。**
- 成果は**新しいオーバーレイを作らず**`#expeditionMain`と`#expeditionResult`を入れ替えて出す。
- **時短アイテム(📯帰還のホラ貝)はバッグからも使える**(2026-08-17。以前はバッグでは使えなかった)。対象は遠征に出ている本人なので、バッグのマスモン一覧に**「遠征中の子だけが選べる」状態**で並ぶ。枠を終わらせるのは遠征画面と同じ`expeditionUseRecall()`で、使ったあとは受け取りのために遠征画面へ飛ぶボタン(`showBagJumpBtn('expedition', …)`)を出す。**ガチャのR枠には入れない**(既存のトレチケ・技強化チケットの当たる割合が薄まるため)。
- **ロビー左メニューは2列×4行のgrid。** 8個(レイド非開催なら7個)が入る。1列の縦積みだと1つ46px→20px台まで潰れて押しづらかったので2列にした(発注者指摘 2026-08-11)。ボタンの中身は**アイコン→名前の縦並び**で、アクセント線は左ではなく上。バナーは`grid-column:1 / -1`で最後の行をまたぐ。**増やすときは必ず実寸を測ること**(2列なので9個目からは5行になり、バナーが切れる)。
- **並び順はDOMの順がそのままgridの並び順。** 今は ミッション → レイド/遠征 → **バッグ/ショップ(中身が地続きなので必ず横に並べる)** → ガチャ/ランキング → ギャラリー。順番を触るときはこの組を崩さない。
- **色の役割**: 上の帯は既定が琥珀、**レイドだけ紫(`#a24bff`)**。**ガチャは虹色の枠と光沢**(枠=「中身をpadding-box / 虹をborder-box」の2枚重ねで塗り`background-position`を流す。中身側を半透明にしてあるので虹が透けて光沢になる)。光沢の`::before`は**ボタンに`overflow:hidden`を付けずに**擬似要素の中で背景位置だけ動かす(付けると吹き出し`#raidGachaPop`が切れる)。`:active`の背景も上書きが要る(基底の`:active`が1枚背景に戻してしまう)。
- **左メニューの吹き出し(限定SSRスキンGET / レイドガチャ開催中)は`left:0;right:0`でボタン幅ぴったりに留める。** `right:-6px`のままだと2列では隣の列と上の段へはみ出す。入りきらない文言は`text-overflow:ellipsis`で切る ―― はみ出させない方を優先する。
- **ロビー右上には段位パネル(`#lobbyRankPanel`)。** 今の段位・RP・次の段位までの残り・ゲージ。更新は`updateLobbyRankPanel()`で、**`updateAccountBar()`からだけ呼ぶ**(RPが動く経路は`rankOnMatchEnd`→`updateAccountBar`しかないので、ここにぶら下げれば更新漏れが起きない)。

## 更新履歴

- 項目`{t,g}`、タグ定義は`CHANGELOG_TAGS`。見出し+タグ行は固定、`.changelog-list`だけスクロール(自前スライドバー共用)。
- 絞り込みは`changelogFilterTag`。該当0件の日付は行ごと出さない。
- **タグ色は`color-mix()`を使わずJSの`changelogTagVars()`でCSS変数として渡す**(古いiOS非対応)。
- 未読バッジ: `changelogSignature()` = `最新日付#全項目数` を`aramon_changelog_seen_v1`と比較。`UPDATE_HISTORY`に足せば自動で出るのでバッジ側の作業は不要。**アカウント同期には入れない**(端末ごとの状態)。

## マイ記録(`#myStatsScreen`)
- 左=自分の札(`#myStatsCard`。立ち絵はそのタブで一番多く使った子・段位)、右=数字(`#myStatsOverall`。大3+小6)。`renderMyStats()`が描く。**スクロールなしで収める。**
- `.mystat-box`はマスモン詳細の「あゆみ」が使っている(この画面では使わない)。

## ランキング(`#rankingScreen`)
- **左=上位3件の表彰台(`#rankingPodium`)、右=4件目から(`#rankingList`。ここだけ送れる)。** どのタブも`paintRanking()`で描く。
  タブを足すときは行の`bodyOf`に加えて`podiumOf(item)`(名前・値・属性・スキン)を渡す。読み込み中や記録なしは`paintRankingMessage()`。
- 他人の名前を出すので、必ず`rankEscape()`を通す。
- 絞り込みの一覧が下へはみ出して開くので、画面に`overflow:hidden`を付けない。

- **2段のタブ**: 上段(`.rank-map-tab`/`#rankingMapTabs`)が「通常マップ／リアルマップ／マスモン」、下段(`.rank-tab`/`#rankingTabs`)がカテゴリごとの内訳。下段の中身は`RANKING_TABS_BY_CATEGORY`(ui.js)**1か所の表**から`renderRankingModeTabs()`が組み立てる。**種類を増やすときはここへ1行足すだけでよい**(HTMLに書かない。下段クリックは`#rankingTabs`への委譲で受けるので、要素を張り直しても handler は増設不要)。
- 通常マップ/リアルマップ = `kills`/`damage`(`killsNormal`等、地形別にFirebase側で別カウンタ)。マスモン = `mastermonLevel`/`mastermonRebirth`/`mastermonStatTotal`(**マスモン自身の記録なので地形の区別が無い**。フィールド名をそのまま索引に使う)。
- **マスモン系の値は試合終了時の`submitScoreToRanking()`から`scores/{name}__{element}`へ一緒に送る**(専用の集計経路を新設しない)。`mastermonStatTotal`は`mastermonStatTotal(mm)`(data.js、`MASTERMON_STATS`6項目の生値合計)。値は既存の`mastermonLevel`と同じく**Math.maxで積み上げ**(`firebase.js`の`__aramonSubmitScore`)、`mastermonName`が無い記録はランキングから除外する。
- 称号バッジ(`recordTitleBadgesHtml`)はkills/damageの実績を見るので、マスモンタブでも**通常マップの実績として**表示する(地形の指定が無いため)。

## レイドバトル(数字と公開手順は aramon-season-raid)

- **入口は2つ**: ロビー左メニューの「🐉レイド」と、プレイモードの「レイドバトル」タブ。**どちらの経路でも`setLobbyMode('raid')`を通してタブと表示をレイドへ揃える**(詳細は aramon-multiplayer の「プレイモードの持ち方」)。**どちらも`raidPlayable(アカウント名)`で出し分け**、文言は`raidPhase()`で作る。進む前の門番は`raidGuardReady()`1か所(モンスター未選択・期間外はトーストを出してロビーへ戻す。**押しても何も起きない状態を作らない**)。
- 入口画面(`.raid-page`)は左=版と残り時間・ボスの名前・立体のボス(`raidStageOpen()`。共用の舞台+`cine3d.stand()`)・残り体力・部屋のボタン / 右=タブ(`raidTabHtml()`: 全員報酬/自分報酬/戦い方/特効・限定)とランキング。**スクロールするのは右の`#raidScroll`だけ。** ボスの技の一覧は`RAID_BOSS_MOVES`から自動で作る。
- 出現・怒り・決着の見せ方は`raid_cine.js`。結果の「戦績」のボスの残り体力と3人の与ダメージは`raidSquadHtml()`。
- ランキングは総ダメージ/最大ダメージ/参加回数の3タブ。**並べ替えの基準と値の出し方は`RAID_RANK_KINDS` 1か所**、行は1組だけ持ってタブごとに並べ替える。`raids/{weekId}/players/{名前}`に`dmg`/`runs`/`best`を与ダメ報告のトランザクションで一緒に積む。
- **取得の失敗を握りつぶさない。** 空表示と区別できず原因が追えなくなる(実際に`orderByChild`の`.indexOn`不足で空のまま止まった)。理由と再読み込みボタンを出す。
- リザルトは通常の試合と共用。レイドでは`setResultButtonsForRaid(true)`で「レイドランキング」に差し替える。

## 管理者画面

- 設定 →「その他」→「管理者画面」→ 4桁パスワード(`ADMIN_PASSWORD`)。プレイヤー名「おりょう」は集計から除外。**入口は薄くしたり小さくしたりしない**(2026-12-24、9pxの薄い文字にしていて発注者が「無くなった」と受け取った)。
- 最初に開くのは「まとめ」(`renderAdminSummary`。今日/7日/30日の人数と試合数・前の期間との差・遊び方の内訳)。プレイヤーの一覧は最後に遊んだ日つき。
- **記録は誰でも書き込める場所(`matchLogs`)にあるので、名前などを画面へ出すときは必ず`roomListEscape`を通す。**
- 「プレイ状況」「音声確認」タブ。各ペインは`display:flex`の縦フレックス(blockのままだと内側がスクロール不能)。音声確認内は「SE」「BGM」サブタブで、SEは`SE_DEFS`から自動列挙。このペインでは共通タップSEを鳴らさない。
- **プレイ状況は`matchLogs`(Firebase)の一件ずつのログが元データ。** 通常の試合は`logMatchForAdmin()`、探検は`logExploreForAdmin()`(`exploreFinish`内。2026-12-24から)、レイドは`logRaidMatchForAdmin()`(`raidShowResult`内、`noRecord`=準備中/デモは記録しない)。**レイド分は`raid:true`と`raidDamage`/`raidResult`を追加で持つだけで、`map:'raid'`(`MAPS.raid`)は通常の地形と同じ扱い**なので地形別チャートは変更不要。モード表示(ソロ/マルチ/レイド)は`adminModeLabel(r)`1か所に集約。新しいモード・ログ項目を足すときはここを起点にする。
- **1試合の成績(`sec`/`kills`/`dmg`/`skin`)は`matchOutcomeFields()`1か所**で作り、通常戦とレイドで同じ形にする。**記録は後から遡れないので、集計に使いたい値は早めに足す。**
- **後から足したフィールドは古いログに入っていない。** 勝率・プレイ時間は必ず**「持っているログだけで割る」**(`typeof r.win==='boolean'`等で母数を絞り、母数も画面に併記する)。0除算と「古い記録＝負け」の誤集計を両方防ぐ。表示は`adminSecLabel`/`adminWinLabel`が`—`/空欄に落とす。
- 時間帯別グラフは`ts`だけで出せるので**過去のログもそのまま集計できる**。0件の時間は行ごと出さない(24行は縦を食うだけ)。
- 「💎ダイヤ+500」(`#adminGrantDiaBtn`)は現在hidden(機能は残置)。
- **「機能」タブのSSR昇格演出の確認ボタンは`SKIN_MEDIA`から自動生成**(`renderAdminPromoteCheckBtns()` → `#adminPromoteCheckBtns`)。`promote.video`を持つスキンのぶんだけ並ぶので、スキンを足してもHTMLもJSも触らなくてよい。**包んでいるdivは親と同じ縦フレックスにしておく**(divで包むと1つのフレックス項目になり、中のボタンが横に流れる)。
- 「📊 パフォーマンス表示」は aramon-performance を参照。

## Xへのシェア(`#shareOverlay`)

- **Xのツイート用URLには画像を添付できない。** 画像付き投稿の唯一の道が`navigator.share({files})`(Web Share API Level 2)で、
  OSの共有シートを経由してXアプリへ渡す。非対応端末は「画像を長押し保存 →`<a target="_blank">`で投稿画面を開く → 手で添付」へ落とす。
- **画面に出す文言は「SNS」で統一する。**(共有シートはX以外にも送れるため)。X固定なのは
  非対応端末の逃げ道(`x.com/intent/post`)だけで、そのボタンも「投稿画面を開く」と名乗る。
  ボタンの絵は共有マーク(右へ飛ぶ矢印)。**SVGは`style.css`の`--share-ico-svg`1か所だけ**にあり、
  使う側は`<span class="share-ico"></span>`と書く(`currentColor`に追従する)。
- **`share()`はタップのハンドラから同期で呼ぶ。** `onShareBtnTap()`に`await`を足すとユーザー操作の資格が切れ、
  iOSが`NotAllowedError`で撥ねる。**画像(File)は`openShareOverlay()`で作り終えてある。**
- 呼ぶ順序は **`navigator.share()`が先、`clipboard.writeText()`が後**。
  Xのアプリが画像だけ受け取って本文を捨てることがあるので、同じタップの中で必ずコピーもしておく。
- **`AbortError`(共有シートを閉じただけ)は失敗ではない。** 黙って`ready`へ戻す。エラー表示を出すと壊れて見える。
- 見た目の出し分けは`data-state`属性1つ(building/ready/unsupported/sharing/done/error)。**JS側でクラスを付け替えない。**
- **`#shareOverlay`は`z-index:760`。** SSR獲得画面を包む`#gachaOverlay`(620)より上に出す必要がある
  (`.mastermon-confirm-overlay`の既定600のままだと獲得画面の裏に隠れる)。
- 連打・開き直しは`_shareState.seq`で捨てる。`await`明けにseqが一致しなければ何もしない。
- 入口は6か所。**リザルトだけは表示のその場で`_lastResultShare`に控える**
  (`player`は次の試合で作り直され、報酬はブロック内のローカル変数なので後から読めない)。
  ランキング系は一覧を描くたびに`setRankShareTarget()`を呼び、**自分が載っているときだけボタンを出す**。
  ガチャ結果とSSR獲得画面は**どこを触っても閉じる/進むので`e.stopPropagation()`が必須**。
- マスモン詳細の入口は「あゆみ」の章の下の行。
- **投稿文の末尾は`buildShareText()`1か所で組む。** 並びは【空行 → タグ → PWAの案内(`SHARE_PWA_HINT`) → URL】で全カード共通。
  **画面ごとに書き足さない**(位置がずれる)。文言と`SHARE_URL`は`data.js`にだけ置く。
  Xは URL=23 / 日本語=2 / ASCII=1 で数えて上限280。`SHARE_TEXT_MAX_UNITS`(250)を超えたら**本文の末尾から削る**ので、
  いちばん落としてよい行を最後に置く。**数値や適正は画像側で見せているので文面で繰り返さない。**

# 初回チュートリアル(tutorial.js)

- **順番・文言・完了条件は `data.js` の `TUTORIAL_STEPS` 1つ。** ステップを増やすときはここへ1行足すだけ。`tutorial.js` にステップ名の `switch` を書かない。
- 見せ方は2つだけ: **節目=全画面カード(`#tutorialCard`)/ 操作中=画面下の帯(`#tutorialBand`)+対象に `.tut-spot`**。**穴あきマスクは使わない**(強制横向きの座標変換で位置が合わない)。帯は `pointer-events:none` で下のボタンを覆っても邪魔しない。
- **押せるものを絞るのは capture段のクリック濾過(`tutorialGate`)。** `e.target.closest()` しか使わないので回転しても効く。**こちらから出した合成clickは通す**(`e.isTrusted` で判定)。試合中(`game.started && !game.over`)は濾過しない。
- **必ず1つは押せる**ようにしてある: カードは常に押せる / 帯に入って1.5秒たっても押せる対象が0なら飛ばす / 押せない所を3回叩いても飛ばす。**`allow` を書き忘れると詰む**ので、ステップを足したら `node tools/tutorial_test.mjs` を通す(全ステップで「押せる対象が1つ以上」を検査している)。
- 完了判定は**250msごとに `done()` を見るだけ**。既存のボタンのハンドラは書き換えない。ただし**カードが開いている間は見ない**(先に説明を読ませる)。
- 進捗は `aramon_tutorial_v1`(**端末ごと。`ACCOUNT_SYNC_KEYS` に入れない**)。無料10連の受け取り済みは `aramon_tutorial_gift_v1`。
- **既存アカウントへのログインはローカルのデータを置き換える**(`applyAccountData`)。チュートリアル途中でログインされたら、その場で完了扱いにしてロビーへ返す(`tutorialOnAccount('login')`)。新規作成のときだけ続行する。
- 練習試合の数値は `TUTORIAL_MATCH`(体数・マップの広さ・安置の速さ・botの強さ・botの反応)。**入口の判定は `game.tutorialMatch` 1つ**で、通常の試合の数値は1倍のまま。

## 画面いっぱいのページ(`.page-full`・2026-12-23)

- ショップ・バッグ・ギャラリーは小窓ではなく画面全体を使う。オーバーレイに `page-full` を付けると、箱=画面・見出しの帯=固定・中身だけスクロール、になる(style.css 末尾)。
- レアリティの色は `--rar`(`is-sr`/`is-ssr`)1つから地の光を作る。タブは下線で選び、黄色い塗りは主役の操作だけ。
- ギャラリーのスキンは未所持も影で並ぶ。一覧は `allSsrSkinIds()`/`allColorSkinIds()`、入手先は `skinSourceText()` が作るので、スキンを足しても直す所は無い。絵は見えた物から作る(色違い約100体を一度に作ると固まる)。
- ガチャの待機画面は `drawGachaKeyArt()`。横長の告知画像は縁を溶かして右へ寄せ、切り抜きの絵は光の筋と床の輪の中に立たせる。

## 遊び方ガイド(`#howToPlayScreen`)

説明はここ1か所(ヘルプの小窓は廃止)。左の章は育てる画面と同じ `.tr-nav`、中身は `ui.js` の `GUIDE_CHAPTERS`。章を足すなら表へ1行+`layout_test` の `PANELS` の章の並びへ id を足す。
開くのは `openHowToPlayScreen(章id)`(❓・設定の「遊び方」・「はじめて」)。数字は必ず定数から組み立て、写真は `guide/`(撮り直しは `guide/README.md`)。
