# 荒野モン動 (Aramon) — プロジェクトガイド

iPhoneブラウザ(PWA)向けTPSバトルロイヤル。HTML5 Canvas + JS + Firebase Realtime Database。現状はビルドステップなし(置いたファイルをそのまま配信)。GitHub Pagesでホストし、mainマージで自動デプロイ。
公開URL: https://komekome898-web.github.io/aramon/index.html

**詳しい仕様は`.claude/skills/`のスキルに分けてある(一覧は`SKILLS.md`)。作業に入る前に該当スキルを読むこと。**

## 絶対に守るルール

1. **コミットのたびに`sw.js`の`CACHE_NAME`を1つ上げる**(例 `aramon-cache-v427`→`v428`)。上げないと古いキャッシュが残る。例外: ドキュメントのみの変更。
2. **本番公開まで自動で完了させる。** 作業ブランチへpush後、確認なしでmainへPR作成→マージ。GitHub Actions「pages build and deployment」の成功を確認してから完了報告する(発注者合意済み)。
3. **モジュール分割構成を維持する。** 新機能も既存の担当ファイルに追記。1ファイルに戻さない。
4. **動作する実用的な解を優先。** 指示のない大規模リファクタはしない。
5. **発注者が決めたことは、聞いたその場で作業メモ(計画ファイル)へ書き写す。会話の記憶に頼らない。**
   長い作業では会話が要約され、決定事項が消える。**同じことを二度聞かない。** 質問する前に必ず作業メモを読む。
6. **プレイに関わる大きな変更をしたら`data.js`の`UPDATE_HISTORY`に1行追記する。** 書き方は下の「更新履歴の書き方」に全部ある。**書いたら`node tools/changelog_check.mjs`を通す。**

**このうち1・6と、構文チェック・画面レイアウトの検査は`tools/hooks/`のフックが自動で止める**(`.claude/settings.json`から呼ばれる)。止められたら理由がそのまま返るので、直してから進む。中身は`tools/README.md`の「hooks/」。

## 更新履歴の書き方(`data.js`の`UPDATE_HISTORY`)

**更新履歴は「作業の経過」ではなく「いま遊ぶ人にとってゲームがどうなっているか」を書く場所。** 作業の経過はコミットとPRに残るので、履歴へ持ち込まない。
実際にここが汚れた原因は毎回同じ3つ ——**同じ日付のブロックを増やす / 前に書いた行を書き直さずに新しい行を足す / 入れてすぐ消した物を残す**。

**形**
- 1項目 = `{ t:'本文', g:['タグid',…] }`。タグは`CHANGELOG_TAGS`(全般/新要素/モンスター/バランス/ソロ/マルチ/不具合/演出・音)から必要なだけ。
- 日付は降順。**1日=1ブロック。同じ日付のブロックを2つ作らない**(その日のブロックが既にあるなら、そのitemsへ足す)。

**載せる / 載せない**
- 載せる = 新機能・仕様変更・バランス変更・遊ぶ人が気づく不具合修正。
- 載せない = レイアウト・見た目の微調整、軽微なバグ修正、内部リファクタ、検査ツール、ドキュメント、キャッシュや読み込みの持ち方といった内部の都合。

**同じ日のうちの書き足し(ここが一番汚れる)**
- **同じ話題を2行書かない。前に書いた行の内容が変わったら、新しい行を足すのではなく、その行を書き直す。**
  例: 朝「更新はタイトル画面で当たります」と書き、夕方に条件を広げたなら、朝の行を書き直す。2行あると古いほうが嘘になる。
- **入れて、その日のうちに消した物は、両方の行を消す。** 遊ぶ人から見て行って戻っただけの物を残さない。
- 似た話題が並んだら1行にまとめる。逆に、無関係な変更を1行へ詰め込まない(1行=1つの話題)。

**公開済みの過去の日付は書き換えない。** 昨日以前に告知した内容が今日変わったなら、**今日の日付の行として書く**(過去の告知はその日の事実として残す)。

**文言**
- 技術用語を避けた簡潔な日本語。関数名・ファイル名・CSS・キャッシュ・リファクタといった内部の言葉を出さない。
- 何が変わったかを遊ぶ人の視点で書く。数値バランスは変更前→変更後を具体的に(例 `威力21→34`)。

**書いたら`node tools/changelog_check.mjs`を通す。** 形・日付の降順と重複・タグidを検査し(エラー)、最新の日付のブロック内で似た行と内部の言葉を指摘する(注意=人が見て判断する)。

## ファイル構成

コード類(js/html/css/json)はルート直下、素材は種類ごとのフォルダに置く。

| 場所 | 担当 |
|---|---|
| `index.html` | 全画面のDOM。読み込み順: firebase.js(module) → data.js → audio.js → audio_match.js → world.js → combat.js → render.js → cine.js → raid_cine.js → input.js → ui.js → challenge.js → challenge_ui.js → tutorial.js → network.js |
| `style.css` | 全スタイル。CSS変数は`:root` |
| `data.js` | 定数・マスタ: WORLD/MAPS/ELEMENTS/SIGNATURE_MOVES、マスモン(育成/EXP/倍率)、試合内アイテム、アカウント系(通貨・バッグ・ガチャ・ショップ・報酬)、`UPDATE_HISTORY`、オーラ/SSRスキン、SSRスキン専用メディア(`SKIN_MEDIA`=昇格演出・専用BGM/SE・宣伝画像)、色スキン(`SKIN_CONFIG`/`recolorToCanvas`)、歩行アニメ(`WALK_ANIM`/`getDisplayImage`)、`real3dHeightAt`、`OBST_SHAPES` |
| `audio.js` | BGM/SE。原則Web Audio合成、一部のみ実音源 |
| `audio_match.js` | 試合の音。天気と土地の環境音(`AMB_*`)・足音・雷、試合中の曲(`bgmBattleStep`)、技・命中・撃破・勝敗の効果音(`SE_DEFS`へ上書き) |
| `world.js` | ワールド生成、安全圏、地形判定、移動・衝突、視点設定、強制横向き/リサイズ |
| `combat.js` | 攻撃・ダメージ・AoE・状態変化・Bot AI |
| `render.js` | 3D風投影(`project`)、全描画、ミニマップ、touchmove制御 |
| `input.js` | タッチ/キー入力、ジョイスティック、カメラ、文字入力ポップアップ |
| `ui.js` | 画面遷移、リザルト、ランキング、マスモンUI、管理者画面、localStorage、アカウント、バッグ/ガチャ/ショップ、ロビー |
| `network.js` | マルチ同期(ホスト権威型) |
| `challenge.js` / `challenge_ui.js` / `c.html` | 毎週の挑戦。`challenge.js`=決まり・点数・記録・報酬・リンク・無料ガチャ・おかえり、`challenge_ui.js`=画面(挑戦 / 結果 / リンクから来た人の入口 / おかえりの札 / ロビーとガチャの印)、`c.html`=シェアの入口。12/28より前は入口が出ないので、見るときは`ui_shot`/`layout_test`に`--date 2026-12-29`。リンクの絵`images/ogp_challenge.jpg`は`node tools/ogp_challenge.mjs`で焼く |
| `explore_hunt.js` / `explore_hunt_ui.js` / `q.html` | 探検のやり込み(依頼・AR・狩りの証・調査依頼・週替わり・宿し珠・称号・招待とシェア)。**数字と一覧は`data.js`の`EXPLORE_QUESTS`/`EXPLORE_STARS`/`EXPLORE_BOSS_MATS`/`EXPLORE_JEWELS`が正**、`_ui.js`=受付の画面、`q.html`=招待のリンクの入口(絵は`node tools/ogp_challenge.mjs --quest`)。進む速さは`node tools/explore_sim.mjs 5`、試し遊びは`playtest.mjs --quest` |
| `tutorial.js` | 初回チュートリアル(進行役)。**順番・文言・完了条件は`data.js`の`TUTORIAL_STEPS`が正。** 押せるものを絞るのはcapture段のクリック濾過(座標を使わないので強制横向きでも効く) |
| `gacha_fx.js` | ガチャでSSRが出たときの強い演出(フリーズ・クラッシュ・筆文字の「SSR確定」)と音。**止める・戻すは`GACHA_FX.on`、出る割合は`GACHA_FX_RATE`、時間割は`GFX_T`/`GFX_F`(`tools/sfx/gacha.py`の`finale()`と同じ値。片方だけ変えない)**。強い演出はSSRが本当に出たときだけ、強い光は1秒3回まで。発注者の注文の経緯は`.claude/plans/juice.md` |
| `match_fx.js` | 試合の気持ちよさ(続けて当てると上がる音・撃破の筆文字と音・結果の数字・「自己最高」)。**止める・戻すは`MATCH_FX.on`、数字は`MFX`。** 見た目と音だけで、ダメージと当たり判定は変えない。撃破の瞬間の重さ(`mfxTimeScale`)は1人で遊ぶときだけ。画面の縁の光に赤は使わない(食らった色と混ざる) |
| `title_fx.js` | タイトル画面の奥行きと光(稲光・火の粉・雲・押したときの寄り)。元の絵`images/title_bg.jpg`はそのまま使い、場所の情報だけ`images/title_map.png`(R=手前ほど明るい/G=稲光/B=空)から読む。**背景の絵を替えたら`title_map.png`も描き直す。** WebGLが使えなければ止まった絵のまま |
| `explore.js` / `explore_loot.js` / `explore_hud.js` / `explore_coop.js` | 探検モード(進行と敵 / 箱・素材・装備 / HUD / 3人協力)。協力の決まりは aramon-multiplayer スキル |
| `firebase.js` | Firebase初期化・API。`window.__aramon*`で公開(ESモジュールの橋渡し) |
| `firebase/database.rules.json` | データベースのルールの正本。コンソールへ貼るのは発注者。変えたら`tools/account_rules_test.mjs`を通す |
| `real3d.js` | リアルマップのWebGL描画(`window.__aramonReal3D`) |
| `real3d_*.js` | リアルマップの部品(空・地面・水・物)。分担は aramon-real3d スキル |
| `real3d_ruins.js` | 遮蔽物のうち人が作った物(石壁・遺跡の柱・丸太小屋)の形。枠の大きさは`OBST_SHAPES`が正 |
| `real3d_weather.js` | 天気の粒(雨・雪・砂・灰・もや)と稲光。**天気の表は`data.js`の`WEATHERS`/`THEME_WEATHERS`が正**(空と地面の色は`themeWithWeather()`がテーマの色として作る)。見た目だけで遊び方は変えない |
| `cine.js` / `cine3d.js` | 節目の演出(召喚・決着・ガチャ・SSR獲得・転生/覚醒/秘伝)。`cine.js`=時間割`SUMMON_T`/`VICTORY_T`/`EVO_AT`・カメラ・文字・`evoStart()`(転生/覚醒/秘伝の進行)・`rankUpPlay()`(段位の昇格。時間割`RANKUP_T`)、`cine3d.js`=円盤石と光の立体(`window.__aramonCine`。`summon`/`gacha`/`stand`=台に立たせる)。撮影は`tools/cine_shot.mjs` |
| `raid_cine.js` / `real3d_raid.js` | レイドの見せ方。`raid_cine.js`=ボスの出現・怒り・決着のカメラと文字(時間割`RAID_OPEN_T`/`RAID_FIN_T`)、`real3d_raid.js`=闘技場の光る地割れと囲む柱。**見た目だけで当たり判定・通信は増やさない** |
| `gear3d.js` | 探検の装備の立体。兜・鎧・小手は**体の形そのものを少しふくらませた殻**なので、どのモンスターにも自動で合う(1体ごとの直しは`FIT`)。骨の名前か体の形を変えたら`FIT`を見直す |
| `crate3d.js` | 探検の補給箱の立体(レア度ごとに1つの形)。大きさは`EXPLORE_CRATE_SIZE`と同じ |
| `real3d_village.js` | 探検の村(家・置き物・村人)。**配置は`data.js`の`EXPLORE_FIELD_LAYOUT.villages`が正**、当たりは`world.js`、向こう側を隠すのは`render.js`の`pushVillageErasers` |
| `models/folk_<役>.glb` | 探検の村の人8役。**手で直さない。** 設計図は`tools/mon3d/species/_folk.py`(`python3 tools/mon3d/build.py folk_smith --tex 512`)、動きは`real3d_village.js`の`poseFolk`。**背はモンスター(約40)より低い33前後**で、家の扉と置き物(`EXPLORE_PROP_SCALE`)もこの背に合わせる |
| `loot3d.js` | 落ちているアイテムと円盤石の立体(`window.__aramonLoot`)。10種×20方向を1枚の絵に焼いてから貼る(焼き終えたら裏のWebGLは捨てる)。焼けるまでは従来の絵 |
| `mon3d.js` | 3Dモンスターの描画(`window.__aramonMon3D`)。`models/<属性>.glb` があるモンスターを裏のWebGLへ描き、`render.js`の`drawMonster`が絵の代わりに貼る。**出す/出さないは`MODELS`の表だけ**(無ければ従来の絵) |
| `mon3d_motion.js` | 3Dモンスターの動き。**骨の角度の表`MOTIONS`が正**で、同じ型のモンスター全員に効く |
| `mon3d_face.js` | 人型モンスターの表情(まばたき・視線・まゆ・口)。**表情の表`FACES`が正**で、体の動きと同じ名前で選ばれる。**顔のどこが目と口かは`tools/mon3d/face3d.py`の`FACE`が正**(焼き直しで効く) |
| `mon3d_surface.js` | 3Dモンスターの質感(毛足・髪・布・うろこ・金属の光り方)。**どの部位が何でできているかの表は`tools/mon3d/surface.py`の`TABLE`が正**(焼き直しで効く)。ここは見せ方だけ。毛足は大きく映るときだけ生やす |
| `mon3d_boss.js` | 探検とレイドのボスだけの見せ方(姿勢・怒りの光・部位破壊の欠け)。ボスの表`BOSS3D`が正。何をしているかは`explore.js`の`exploreBoss3d()`/`raid_cine.js`の`raidBoss3d()`が渡す。技ごとの姿勢は`MOVES3D`(キー=技のid)。試合の中で見るのは`node tools/hunt_run.mjs` |
| `mon3d_crystal.js` | 強化個体(晶殻個体)の結晶。生える場所と色の表`CRYSTAL`が正(表に無い体は自動で場所を選ぶ)。付けるのは`mon3d_boss.js`の`poseBoss`(`variant:'crystal'`)、メニューの立体は`stageLend`の`variant` |
| `fx_vol.js` | 技の立体エフェクト。技の種類ごとの組み立て(`BUILD`)と、炎・煙のかたまり。どの技に使うかは`volKindFor()`1か所。範囲は当たり判定と同じ`range`/`fillSpeed` |
| `fx_solid.js` | 立体エフェクトの部品(殻=竜巻・筒・ドーム / かけら=結晶・岩・葉 / 物=こぶし・門・列車 / 光の筋=稲妻・光)。置き方は知らない |
| `fx_ground.js` | 技の立体エフェクトのうち、地面の起伏に沿って敷く光(満月・ステンドグラス・海の灯・氷の道・胞子)。絵は式で描く。`up:true`で宙に立てる |
| `fx_props.js` | 技で出す「物」の形(こぶし・手のひら・ハート・いちご・貝がら・7・列車・門・触手・大剣)。three の基本の形を寄せ集めて作る |
| `models/` | 3Dモデル。**手で直さない。** `tools/mon3d/species/`の設計図から`build.py`で作る(手順は`tools/mon3d/README.md`) |
| `sw.js` / `manifest.json` | SW(コード=ネットワーク優先 / 素材=stale-while-revalidate) / PWAマニフェスト |
| `audio/` | `bgm_*`(final5 / lobby / training / スキン専用)、`se_*`。**他作品の音・画面録画の音は入れない**(2027-01-01 発注者決定。外した音の元は非公開の `/mnt/project-files/audio-originals/`)。残り2人・レイド・ショップ・転生・自己ベストの音は合成。mono 96k・`loudnorm=I=-16:TP=-1.5:LRA=11` |
| `audio/gacha/` / `images/gacha/` | ガチャの演出の音と絵。**手で直さない。** 音は`tools/sfx/gacha.py`、筆文字は`tools/brush_title.py`、ひび割れは`tools/glass_crack.py`で焼く。出どころは各フォルダのREADME |
| `audio/match/` / `images/match/` | 試合の演出の音と筆文字。**手で直さない。** `tools/sfx/match.py`と`tools/brush_title.py`で焼く |
| `fonts/` | `aramon_icons.woff2`(画面の絵文字を荒モンの絵で描く色つきフォント。`tools/icon_font.py`で作る。**絵文字の文字は書き換えない**。新しい絵文字を使ったら`node tools/ui_shot.mjs --emoji`で端末の絵のまま残っていないか見る) |
| `images/` | `map_<キー>.jpg`/`mode_<モード>.jpg`(選択画面の絵。`_l`付きは画面いっぱいに敷く大きい版。**`tools/pick_art.mjs`で焼く**。マップを足したらそこの表へ1行)、 タイトル/ロビー背景・ロゴ(`title_bg.jpg`/`title_logo.png`/`top_bg.jpg`)、`shopkeeper.png`、`promo_*`、`summon_disk*.png`、`fx_seven.png` |
| `images/titles/` | 称号の記章。**手で直さない。** 絵柄は`tools/title_art.js`、焼くのは`node tools/title_bake.mjs`(`TITLES`へ足したら絵も焼く)。出すときは`titleIconHtml()` |
| `images/ranks/` | 段位の紋章(8段位・区分の札・シーズンの飾り枠)。**手で直さない。** 形は`tools/rank_emblems.js`、焼くのは`node tools/rank_bake.mjs`。出すときは必ず`rankEmblemHtml(段位id, {div, size})`(data.js)。新しいシーズンの飾り枠は`FRAMES`へ形を、`RANK_FRAME_SEASONS`へ1行 |
| `images/training/` | トレーニング10種の絵と育てる画面の背景。**手で直さない。** 形は`tools/training_items.js`、焼くのは`node tools/explore_bake.mjs --only training`(`TRAINING_MENU`へ足したら絵も焼く) |
| `images/expedition/` | 遠征の行き先6つの景色。**手で直さない。** 形は`tools/expedition_scenes.js`、焼くのは`node tools/explore_bake.mjs --only expedition`(`EXPEDITIONS`へ行き先を足したら絵も焼く) |
| `images/explore/` | 探検の素材・拾い物・装備の絵と、工房・結果の背景。**手で直さない。** `tools/explore_items.js`の形から`node tools/explore_bake.mjs`で焼く(足した物だけなら`--new`) |
| `video/` | 共通のSSR昇格演出(`ssr_promote.mp4`/`.webm`)だけ。**他作品の映像は入れない**(2027-01-01 発注者決定で13体ぶんを削除) |
| `monsters/*.png` | モンスター画像。静止画+歩行スプライト`<prefix>_walk_f1..8`/`_b1..8`(320px・256色透過)。仕様JSONは`monsters/specs/` |
| `vendor/` | Three.js r160(MIT) |
| `tools/` | モンスター追加ツール、`newmon.py`(**新しいモンスター・SSRスキンを、設定1枚から3D・絵・登録・技・点検・告知の絵まで順に作る**。手順は`tools/mon3d/specs/README.md`)、`measure_layout.mjs`(画面の寸法測定・持ち方での文字サイズ差)、`hud_check.mjs`(試合中の画面の重なり・はみ出し)、`layout_test.mjs`(全画面の見切れ/押しやすさ/文字/重なり/スクロールを10端末で検査。画面ごとの方針の表 `PANELS` を持つ)、`audio_measure.mjs`(合成した音の大きさを数字で出す)、`playtest.mjs`(自動で遊んでエラーや止まりを探す)、`changelog_check.mjs`(更新履歴の形・日付・重複)、`undef_check.mjs`(未定義の識別子)、`ops_check.mjs`(シーズン・レイドの期限切れと用意忘れ。`--date`で未来の日を試せる)、`patrol.mjs`(公開サイトの見回り)・`numbers.mjs`(人の増減・挑戦の参加・記録の異常。どちらも`.github/workflows/`が自動で回し、異常のときだけIssueを立てる)、`economy_sim.mjs`(ダイヤ・ゴールドの収支を実際の試合記録で見積もる)、`promo/`(**宣伝動画を設定1枚から作る**。映像・曲・縦長・投稿文・公開前の点検まで。手順は`tools/promo/README.md`)、`make_variant_skins.py`/`make_promo_art.py`(ゲーム内の絵から報酬スキンと告知絵を作る)、`hooks/`(下の絶対ルールを自動で止めるフック。`.claude/settings.json`から呼ばれる)。開発用でゲームには読み込まない |
| `guide/` | 遊び方ガイドの写真(撮り直し方は `guide/README.md`) |

## 全画面に効く決まり(詳細は aramon-layout)

### 画面の3原則(これを外すと必ず壊れる)

**R1 箱は画面から決める。** 外枠の大きさは使える場所から決め、中身は箱から決める。中身の合計で箱を決めない。

**R2 スクロールするのは「読む物」だけ。** 一覧・本文は指で送ってよい。**操作(ボタン)と見出しはスクロールの外へ出す。** `position:sticky`で中身の上へ貼らない ―― 貼ると、入りきらない行が黙ってボタンの下に隠れる(2026-08-26 トレーニング画面の「丈夫さ」)。

**R3 縦が足りないときに削る順番を、画面ごとに決めておく。** 既定は **操作 > 情報 > 飾り**。決めていない画面は作らない。決めずに作ると、足りなくなった瞬間に「潰れる/切れる/はみ出す」のどれかが必ず起き、しかも**あと数pxの不足で全体の形が変わる崖**になる(2026-08-26 ロビー: 20px足りないだけで左メニューが2列→4列に広がり中央が潰れた)。
実例=ロビーの左列は `メニュー > バナー > 行間 > 横へ逃がす`(`updateLobbyMenuRows()`)。

**画面を1つ足したら `tools/layout_test.mjs` の `PANELS` へ1行足す。** 足さない画面は検査されない=次に壊れる画面になる。

- **【メディアクエリ禁止】レイアウトに`@media`を使わない。** 幅で分岐したいときは`html.narrow-screen`。
- **【生のvw/vh禁止】サイズは`calc(N * var(--vh))`/`var(--vw)`で書く。**
- **【スクロールロック除外・必須】新しい画面/オーバーレイを足したらIDを3か所すべてに追加する:** `render.js`の`touchmove`、`input.js`の`touchend`と`dblclick`。漏れるとスクロールもタップも効かない。
- **【持ち方で文字サイズを変えない】`html.narrow-screen`で`font-size`を分けない**(実画面の幅で付くので縦持ちだけ変わる)。iOSの自動拡大は`*`の`text-size-adjust:100%`で全画面停止済み。**個別クラスに書き足さない/この指定を消さない。**
- **文字入力はすべて共通ポップアップ(`#textInputOverlay`)。**
- 画像は`height`固定でなく`max-height`+`flex:0 1 auto`+`object-fit:contain`。
- 横長・低い画面が前提。新画面はスクロールなしで収まる縦幅にする。
- **【箱の大きさを中身で決めない】使える場所から箱を決め、中身は箱から決める。** 逆向き(中身の合計で箱が決まる)にすると、文字の長さ・フォントの読み込み・バッジの有無で高さが変わり、入らなくなった瞬間に潰れる/切れる/はみ出すのどれかが必ず起きる。数字を詰め直しても次に中身が変われば再発する。実例=ロビーのタイル(`--tile-h`を先に決め、帯・アイコン・文字はその割合)。
- **【押せる物には最小の高さ】ボタンには`min-height`(`--tap-main`/`--tap-pick`)と`flex-shrink:0`を必ず付ける。** 付け忘れるとflexが縮めて潰す(2026-08-15に出撃ボタンが20pxになり文字が消えた)。
- **【ロビーにボタンを足すときは`#lobbyMenuGrid`の中へ】ロビーはスクロールさせない。** 縦は画面に入る行数までで、足りないぶんはR3の順番(バナー→行間→横の列)で吸う(すべて`updateLobbyMenuRows()`が使える場所から計算する)。**右列(`#lobbyRight`)は幅が決まっていて横へ逃がせないので項目を増やさない。** 触ったら`node tools/layout_test.mjs`(10端末×5モード+各画面。ボタン+9個や文字を長くした状態、縦を20〜55px削られた状態まで含めて、見切れ/小ささ/文字切れ/重なり/スクロール/横への広がり/操作の貼り付きを検査)を通す。
- **【飾りを枠の中に持ち込まない】`transform`で傾く・揺れる装飾は、`overflow:hidden`の枠に入れた瞬間に角が切れ、寸法も揺れる。** 枠に入れるなら傾き・動きを外す(2026-08-15にタイルの吹き出しで発生)。
- **【`overflow:hidden`で隠さない】** 隠すと「中身が入っていない」ことが目に見えなくなり、ラベルが黙って消える。角の通知ドットのような**わざと外へ出す飾り**も切れる(2026-08-15に両方発生)。入る保証は寸法の決め方で取り、はみ出していないことは検査で確かめる。文字を切るのは**その文字要素自身**(`overflow:hidden`+`text-overflow:ellipsis`)の役目。

## 横断する設計方針(スキルを読む前に知っておくこと)

どのファイルを触るときも効く原則。詳細と実例は各スキルにある。

- **分岐は1か所に寄せる。** 通常マップとリアルマップ、ソロとマルチ、2Dと3Dの違いは入口の判定関数1つに集約してあり、通常側の挙動が変わらないことが保証されている(`isReal3dMap()` / `real3dFx()` / `game.trainingRange` / `MULTI_*_MULT`)。**同じ判定を2か所目に書かない。**
- **同じ意味の数字を2か所に書かない。** 寸法・間隔・高さの基準は片方が正で、もう片方は読むだけにする(CSS変数↔JS、`OBST_SHAPES`↔3Dモデル、`data.js`↔`tools/studio_web.html`)。**二重に持つと決めた箇所はコメントで明記し、直すときは必ず両方直す。**
- **表に足せば自動で回るようにしてある。** モンスター・SSRスキン・リアルマップ・更新履歴・SE/BGMテストは、それぞれの定義表へ1行足せばUI・カタログ・ガチャまで生成される。**手書きの対応表を新しく作らない**(追記漏れで表示が化ける事故が実際に起きた)。
- **画面上の見た目を決め打ちしない。** 地面に貼る円・立体物・エフェクトは`project()`で1点ずつ投影する。楕円の比や角度を固定するとカメラと合わず浮いて見える。
- **ゲスト(マルチ)には「ホストのループの中でしか起きないこと」が何も起きない。** 足りないのはほぼ常に演出の側なので、ホストの処理を足したらゲスト側の見せ方もセットで考える。
- **メニューの面と枠は`--surf`/`--surf-row`/`--surf-line`/`--cta`から作る。** 黄色(`--amber`)は「選んでいる物」と「主役の操作」だけ。枠・見出し・閉じるボタンに使わない。
- **色は決め打ちしない。** スキンの色替え(`auraTint`)とマップテーマから作る。決め打ちするとどこかで浮く。
- **重い処理はまず実測する**(管理者画面の「📊 パフォーマンス表示」)。**技のエフェクトは負荷が高くても簡略化しない**(発注者方針)。「同じ見た目のまま安くする」方向で詰める。
- **落とし方は控えめに、戻し方は素早く。** 一瞬の重さは許容し、収まったらすぐ元の画質へ戻す。
- **モンスター一覧は「素の姿」・マスモンは「着せ替え済みの姿」。** 装備スキンを見る/見ないが逆なので混同しない。
- **SSRだけの特典は「tier3の技名と威力」、SRはオーラ・エフェクトのみ。** この線引きを守る。
- **音は原則Web Audio合成。** 実音源mp3は「長いBGMと3秒級のSE」だけの例外で、未ロード時は必ず合成へフォールバックする。
- **UIの落ちどころ(TDZ・初期化順)に注意。** ロビーの初期化はui.js末尾、`ssrSkinImages`の生成は`SSR_SKINS`の直後。前に置くと読み込み時に落ちる。

## 作業の進め方

- 数値バランスは発注者が実機で反復調整するので、名前付き定数にまとめる。
- 変更したファイルだけをコミットする。コミットメッセージは日本語。
- **遊び心地の確認はiPhone実機(PWA)で発注者が行う。** こちらは`node --check <file>`の構文チェックに加え、**見え方・不具合の再現・重さの比較はヘッドレスで本物のゲームループを回して確かめる**(ループを止めて手でコマを進める道具では確かめたことにならない。2026-09-25 探検の敵の透け)。**画面の実測はヘッドレスで行う**(`tools/measure_layout.mjs`。スクロール量・見切れ・持ち方での文字サイズ差を数字で出す。レイアウトを触ったら前後で測って報告する)。
- **画面に何かを足したら、公開前に必ず「縦持ち(強制横向き)」と「実際に出る画面そのもの」を測る。**
  横持ちのビューポートだけで測って公開し、リザルトの巨大バッジとヘッダーのはみ出しを実機へ出した(2026-08-10)。
  最低限: 375x667 / 375x812 / 414x896 の**縦持ち**で、その要素が出る画面を開いて
  ①文字サイズが跳ねていないか ②`#appRoot`の外へ出ていないか ③親がはみ出していないか を数字で出す。
- **新しいクラス名を付けたら、既存のクラスと衝突していないか確かめる。**
  `class="result-badge rank"` がリザルトの順位表示`.resultScreen .rank`(最大80px)と衝突し、
  バッジが46pxで表示された。**画面固有の短い名前(`rank`/`title`/`best`など)を単独で足さない。**
- **PRはsquashマージ運用。** 次のPR前に `git fetch origin main && git rebase --onto origin/main <前回のブランチ先端> <作業ブランチ>` で既マージ分を落として`push --force-with-lease`する(毎回実施)。
- GitHub Actionsの`actions_list`はレスポンスが巨大なので、保存ファイルを `jq -r '.workflow_runs[:N][] | [.head_sha[0:7], .status, .conclusion] | @tsv'` で読む。対象SHAのrunが`completed/success`なら成功。
- **デプロイが失敗しても「再実行」しない。** 再実行のrunはキャンセルもできない状態で居座り、Pagesのデプロイ枠を塞いで後続を全部止める(2026-08-06に6時間停止)。**やり直したいときは新しいコミットを1つ積む**(`sw.js`の`CACHE_NAME`を上げるだけでよい)。失敗の中身が`Service Unavailable`やタイムアウトならGitHub側の不調で、コードは無関係。

## 用語(発注者の言い回し)

- 「ヒット判定を大きく」= モンスター本体ではなく**技のヒットボックス**の拡大。
- 「安置」= 安全圏。「安置予測」= 次の縮小先の点線。
- 「マスモン」= メタ進行のモンスター育成システム。

## 報告・文章のスタイル

- **返答は短く要点だけ。** 前置き・但し書きは最小限。
- **作業前に「これから何をするか」を一文だけ。** 途中の報告は重要な発見と方針変更のときだけ。
- **終わったら結論から書く。** 最初の一文で「何をしたか/何が分かったか」に答える。
- **書き出す文書(PR説明・コミットメッセージ)は必要な長さに収める。** 埋めるための章や繰り返しの要約を書かない。
