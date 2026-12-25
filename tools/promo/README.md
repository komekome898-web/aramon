# 宣伝動画を作る道具(`tools/promo/`)

設定1枚(`films/<id>.js`)から、撮影 → 仕上げ → 曲と効果音 → 書き出し → 検査 → 投稿文まで作る。横長(1920×1080)と縦長(1080×1920)。
ゲーム本体には読み込まない。映像はすべてゲームの中の3Dモデル・マップ・画面、音はすべて合成。

## 頼まれてから渡すまで

1. **決める**: 何を・何秒・いつ投稿するか。書かれていないことは自分で決めてよい(発注者へ聞き返さない)
2. **設定を書く**: `films/` の近いものを写す。短い告知=`challenge15.js`、1分の大作=`explore60.js`。`node tools/promo/make.mjs --list` で使える物が一覧で出る
3. **下見**: `node tools/promo/make.mjs <id> --tate`(15秒の動画で1〜2分)。`/tmp/aramon-promo/out/<id>/` の一覧の絵を開いて直す。**主役が見えるか・文字が主役や大事な物に重なっていないか・暗すぎないか**を見る。直した所だけ作り直される
4. **本番**: `nohup node tools/promo/make.mjs <id> --full --tate > log 2>&1 &`(15秒で30分前後、60秒で2時間前後。途中で止まっても同じ命令で続きから)
5. 最後の「検査」が全部 ✅ か見て、できた動画の一覧の絵(`*_full.jpg`)をもう一度開く
6. `aramon_<id>.mp4`・`_tate.mp4`・`_post.txt` を `/mnt/project-files/promo/` へ置いて渡す。投稿するのは発注者。**まだ公開していない機能の動画は、公開を確かめてから「投稿できます」と伝える**

## 設定の書き方

```js
export default {
  title:'…', post:'2026-12-28',        // 投稿する日。この日の時計でゲームを撮り、未公開の物を見分ける
  sec:15, tune:1, key:0,               // 長さ(合わないと止まる) / 旋律1〜3 / 半音の上げ下げ(毎回変えると似ない)
  shots:{ id:{ tpl:'hero', mon:'fire', … } },          // 映画カット(下のひな形)
  scenes:{ id:{ tpl:'battle', … } },                   // ゲーム画面(作り置きに無いとき)
  cuts:[ { k:'h', src:'id', n:48, s:0, … },            // h=映画カット / c=ゲーム画面。n=コマ数(24コマ=1秒)、s=始まりのコマ
         { k:'c', src:'id', n:36, s:14, … } ],
  end:{ line:'毎週の挑戦 12/28 開幕' },                  // 題名のカットの文字
  text:'投稿文(280字ぶん=全角140字まで)',               // リンクは入れない(返信に付ける)
};
```
**1拍=12コマ。カットの長さは12か24の倍数にすると曲と合う**(連打は4)。`import` は書けない(ブラウザでも読むため)。

**映画カットのひな形** `shots`(共通: `spot` 場所、`n`、`col` 光の色 `#rrggbb`、`at` 見せ場のコマ、`exp` 明るさ、`fi` 暗転から入るコマ数、`fl`/`pop` 入りと見せ場の光の強さ=**点滅の検査に落ちたらここを下げる**)

| tpl | 中身 | 主な項目 |
|---|---|---|
| `hero` | 1体が主役 | `mon` `move`(push/pull/orbit/low/face) `act`(angry/joy/sp/dash) `gear`(quake/hush/magma/verdant) `fx:'fire'` `size` `yaw` |
| `boss` | 探検の大型が吠える | `mon`(uneb/yukizna/doromag/shidara) `crystal:true` `move:'pull'` |
| `march` | 何体かが爆発の中を駆けてくる | `mons`(2〜5) `blasts:[コマ,…]` |
| `lineup` | 並んだ仲間の前をカメラが流れる | `mons`(3〜10) |
| `tease` | 影だけの予告 | `mon`。**出る日を文字で書く** |
| `title` | 題名の立体文字 | `guards:['fire','spark']` 左右に立つ2体 |

作り置きのカット(`s01`〜`e4` など。`--list`)も `src` にそのまま書ける。ひな形で足りない動きは `engine/shots3.js` に `SHOTS.名前={…}` で書く。

**ゲーム画面のひな形** `scenes`: `battle` / `hunt` / `field` / `screen`(`setup:'openChallengeScreen()'` のように画面を開く式を書くだけ。`css` で隠す、`date` で日時を変える)。書き方は `engine/scenes.mjs` の `buildScene` の上。

**カットの飾り** `cuts`:
- 文字 `tx:[{ t, s, a, b, y, x, z }]` … `t`= `slam`(叩きつける) `min`(明朝・静か) `name`(`v:['名前','NAME','#色']`) `rain`(虹) `note`(右下の小さな注記)。`a`/`b`=出る・消えるコマ、`y`/`x`=0〜1、`z`=大きさ
- ゲーム画面だけ: `z:[始,終]` 寄り(HUDを切らないなら1.0〜1.05)、`c:[x,y]` 寄る中心、`yaw`/`pit` 画面を板として傾ける、`e:1` 勢いよく止まる、`exp` 明るさ(暗い土地は2前後)、`fl`/`fc` 入りの光、`hits:[[コマ,強さ]]` 揺れ(**音も自動で合う**)、`tap:[コマ,x,y]` 指で押す輪
- `tate:{ cx, tw, … }` 縦長のときだけの上書き。`cx`=切り出す中心(`[始,終]` で流せる)、`tw`=切り出す幅(既定 .375。文字の多い画面は .5 前後)

**音** はカットの並びから自動。`mu` を書いたカットから曲の段落が変わる: `dawn` 夜明け / `march` 進軍 / `light` 軽やか / `battle` 戦い / `bright` 高まり / `festive` お祝い / `dark` 闇 / `hits` 連打 / `quiet` 静けさ / `rise` 上りつめる(最後の2コマは無音) / `title` 自動。
効果音は `se:[[コマ,'名前',大きさ]]`: roar roarbig screech crash boom clang shatter thunder coins bell whoosh blade braam fire swell。
専用の曲を書くときは `audio/explore60.py` をまねて `score:'<ファイル>'`。

## 自動の点検(❌ があると撮り始めない)

- **荒モン独自と言えるモンスター・スキンだけ**(`engine/rules.js` の `OK_SKINS`)。一覧に無いスキンは選べず、ゲーム画面に立体で映り込んだ素材も捨てる
- まだ出ていないモンスターは、**出る日が動画の文字と投稿文の両方**にあるか(`data.js` の `SCHEDULE.release` と `post` を比べる)。予定表に無い物は設定に `unreleased:[{ what:'…', date:'2027-01-23' }]`
- ガチャが映るなら「※映像はイメージです。排出は抽選です」/ 他社の作品・会社の言葉が無い / 投稿文が280字ぶん以内・リンクなし / リンクが小文字
- ゲーム側の書き方が変わって撮影用の差し替えが効かない(`PATCH MISS`)→ `engine/server.mjs` の表を今の書き方に合わせる
- できあがり: 足りない・暗い・止まったコマ、**強い点滅が1秒3回まで**、音の大きさ(-12 LUFS前後)と音割れ

人が見るしかないこと: 他社の作品に似た構図・旋律になっていないか、性的・残酷に見えないか、遊びの内容と合っているか。

## 落とし穴

- 途中のファイルは `/tmp/aramon-promo`(`PROMO_WORK` で変えられる)。1分の動画で10GBほど。**入れ物が変わると消える**ので、できた動画は必ず `/mnt/project-files/promo/` へ
- 同時に動かすのは3つまで(4つ以上は逆に遅い)
- カットの `sp`(速さ)を1より小さくすると同じコマが続いてカクつく。映画カットは `shots` に `rate:6/7` のように書く(時間のほうを刻む)
- 大型の姿勢の切り替わりは1コマで飛ぶ。つなぐなら `engine/shots3.js` の `k3` の `b.post`
- 主役の顔に文字を重ねない(`y:.82` 前後が無難)。1つの文字は1秒以上出す
- 要る物: node の playwright、ffmpeg、python3(numpy / scipy / Pillow / fonttools / brotli)。字体は初回に npm から入る(すべてOFL)
