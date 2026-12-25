# 3Dモンスターを作る・直す

**新しい1体を作るときは [specs/README.md](specs/README.md) の手順から。** この文書は形の彫り方と焼き方。

モンスター1体 = 設計図1ファイル `species/<属性>.py`。外部サービスも有料ソフトも使わず、**約20秒で** `models/<属性>.glb` ができる。

```
pip install -r tools/mon3d/requirements.txt      # 最初の1回だけ
python3 tools/mon3d/build.py fire                # 作る
node tools/mon3d/check.mjs fire                  # 動きのコマを1枚の画像で見る(shots/mon3d_fire.jpg)
node tools/mon3d/check.mjs fire --close        # 立ち姿を4方向から大きく見る
node tools/mon3d/check.mjs --match 12            # 本物の試合のループで検査
```
手で回して見るには `tools/mon3d/viewer.html` をブラウザで開く(公開サイトでもそのまま開ける)。

## 元絵からの再現度を点数で見る
`python3 tools/mon3d/score.py fire --sheet out.png` で、正面・背面・歩きを元絵と重ねて100点満点で出す(中身はファイルの先頭)。直す前後で比べる。素体を作り直すときは、それを土台にするSSRスキンのために古い設計図を `species/v1/<id>_v1.py` に残す。どの設計図からも読まれなくなったら消す。

**元絵に合わせて素の構えを変えたら(腕組み・武器を肩に担ぐ・手を腰に当てる)、必ず技のコマも見る。** 角度の表は素の構えからの差なので、共通の動きのままだと武器が前へ振られない。`mon3d_motion.js` にその体用の型を足す(例 `ninja` `greatsword` `scythe` `bigclaw` `paw`)。最後に `tools/gear_shot.mjs` で探検の装備も着せて見る。

## 1体増やす手順
1. 体つきが近い `species/*.py` を写して `species/<属性>.py` を作る。中身は 色 / 骨 / 形 / 模様 の4つ。
2. `build.py <属性>` → `check.mjs <属性>` で見る → 直す、を繰り返す。
3. `mon3d.js` の `MODELS` に1行足す。**これだけで試合・ロビー・色スキンに出る。** 足すまでは従来の絵のまま。

## 設計図の書き方
| 書く物 | 意味 |
|---|---|
| `PALETTE` | 部品の色(sRGB) |
| `BONES` | 骨 `名前:(親, 付け根, 先)`。`L` で終わる骨は右側を自動で作る。`BONE_R` は太さ |
| `parts()` | `Part` に `ball`(楕円の塊)`cone`(先細りの棒)`chain`(なめらかな曲線)`box` `block`(面取りした岩)を足していく。`k`=なじませ幅、`cut=True`=削る、`mirror=True`=左右両方 |
| `sheets()` | 翼・ひれなど、うすい膜 |
| `displace` / `detail` | 腹の段などの大きな凹凸 / うろこ・筋などの細かい凹凸(画像に焼く) |
| `paint` / `paint_sheet` | 模様の色 |
| `TEXEL` | 画像の割り当て。顔など細かく見せたい所を大きく |
| `EXTRA` | 省略可。`glow`=自分から光る強さ / `bound`=翼の先まで入る球の半径(1.75より大きいとき) |
| `MOTION` | 動きの型。`mon3d_motion.js` の `MOTIONS` のキー |

座標は +X=モンスターの左 / -Y=正面 / +Z=上、**体高は約2、足の裏が z=0**。

## 動き
アニメのファイルは無い。`mon3d_motion.js` の `MOTIONS[型]` に角度の表で書いてあり、**同じ型のモンスター全員に効く**。
骨の名前を型にそろえておけば、増やしたモンスターは最初から歩き、技を撃ち、よろこぶ。足は地面に置く計算(IK)をしている。
今ある型: `biped_wing`(二本足+翼。`flap` が羽ばたき)/ `golem`(重い巨人)/ `chubby`(ずんぐり。長い耳 `ear1` `ear2` も揺れる)/ `bird`(飛び続ける。足は地面に置かない)/ `quad`(四つ足。前脚は `fthigh` `fshin` `ffoot`、胸に付ける)/ `biped`(人の体つき)/ `naga`(腰から下が蛇)/ `hopper`(1本足ではねる)/ `crawler`(はう虫)/ `plant`(根で歩く草花)/ `chubby_wing` / `knight` `reaper`(右手に武器)/ `cloak`(浮く外套)/ `centaur`。
新しい体つき(四つ足・浮遊・蛇など)が要るときだけ型を足す。

## 質感
部位ごとの質感は `surface.py` の `TABLE`。1体1行で `部品名の正規表現=質感` を上から並べ、最初に当てはまったものを使う。
- 毛は `fur:.04`(毛の長さ)、うろこは `scale:.03`(1枚の大きさ)。`@red` などを付けると、その色の画素だけに効く。
- 目や口が毛で隠れるときは、部品名に nose/eye/jaw/teeth/beak を含めるか、`FACE` に場所を足す。
- 変えたら `build.py <id>` で焼き直す。見え方は `check.mjs <id> --close`。毛なしと比べるときは viewer.html に `&fur=0`。
- 体から離れて浮かぶ物は骨 `podL`(左右は自動)に付ける。漂う動きと技での飛び出しは `mon3d_motion.js` の `floatPods`。

## 人型の顔
目・鼻・口の場所は `face3d.py` の `FACE`(1体1行)。ここに書くと、目のくぼみ・まぶた・鼻・くちびるが彫られ、まばたき・視線・まゆ・口が動くようになる。
1. `FACE` に `part`(顔の部品名)と `eye` `lash` `brow` `nose` `mouth` を書く。項目の意味は `face3d.py` の先頭。
2. `eyemap.py <id>` で目を大きく描き、まぶたの縁が弧に乗らない目は `lid` に9か所の高さを書く。**ずれると、閉じた目に白や瞳のふちが残る。**
3. `build.py <id>` → `check.mjs <id> --close --faces rest,sp,hurt,joy,sad,downed --y <顔の高さ> --d <近さ>`。斜めは `--deg -38`。
- 閉じた目にまつ毛の色がにじむときは `lash` を太く、まぶたの色が合わないときは `skin` を深くする。
- 表情の種類と強さは `mon3d_face.js` の `FACES`。名前は体の動き(`shot` `sp` `hurt` `joy` など)と同じで、全員に効く。

## 落とし穴
- **左右対称で作って半分だけ画像に焼く**(画像の細かさが2倍になる)。片手の武器など左右で違う物は `Part(..., only=True)`(膜は `only=True` を足す)にすると、置いた側だけに出る。右手の武器は `only='R'`(+X側に彫ると右側だけに出る)で、骨は `tool`。
- 隣り合う部品は `bones` をそろえる。違うと曲げたときに離れる(かかとの爪で発生)。
- 頭を大きくするときは `xf` と `BONE_XF` の両方に同じ値。片方だけだとあごの支点がずれる。
- 三角形は1体 8,500 前後、遠く用は自動で3割。30人の試合なので増やしすぎない。
- 外で作った立体(画像から3Dを作るサービスなど)も、骨の名前をこの形にそろえた GLB なら、同じ場所に置くだけで動く。

## 人の体つきは `human.py` から

体・手・顔・髪の共通部品。同じ体つきのモンスターとスキンは、これに服と持ち物を足すだけで作れる。例は `species/pixie.py` `fox.py`。

- **設計図に `CRISP = True` を付ける。** 目や柄が画像の画素ごとに描かれ、輪郭がくっきりする(無いと立体の粗さでぼやける)。
- **顔**: 形は `face_shape`、目・まゆ・口は `look`。目の大きさ・上まぶたの傾き(`lid`)・目じりの線(`wing`)・瞳の色を、原画を拡大して1体ずつ決める。左右で瞳の色が違う顔は半分ずつ作る(`tamamo_ssr.py`)。
- **髪**: `cap`(頭をおおう土台)に、`lock` で平たい束を1本ずつ置く。点は(正面からの角度, 高さ, 浮き)。前髪は大きめの束を少なく、不ぞろいに。塗りは `hairpaint`。体全体をおおう長い髪やたてがみは `mane`(好きな球に平たい束を並べる)。胴着やコートは `stack`(高さごとの楕円を積む。段が見えるときは `n` を増やす)。ひだのスカートは `pleats`。
- **絵の塗りに寄せる**: `EXTRA` の `glow`(自分で光る割合)と `dim`(光の当たりを弱める)。人型は `glow .42 / dim .66` 前後。
- 体の色が服の外へ出るときは、体の側も同じ高さで同じ色に塗る(`pixie.py` の短いズボン)。
顔に寄って見るとき: `node tools/mon3d/check.mjs fox --close --y 1.5 --d 2.9 --deg -15,25`

## SSRスキン

専用モデルは `species/<スキンid>.py`(例 `kintsugi_ssr.py`)→ `models/<スキンid>.glb`。`mon3d.js` の `MODELS` にスキンidで1行足すと、そのスキンを着たときだけ使われる(無いスキンは従来の絵)。骨と動きは元のモンスターの設計図から `import` して使い回す。試合での確認は `node tools/mon3d/check.mjs --match 40 --only kintsugi_ssr,zeus_ssr`。

## 透ける部品・足元の光・丸まる姿(2026-12-24 の新しい5体で追加)

設計図に書くだけで使える。見本は `species/jelly.py`(ユラギ)`vitra_ssr.py`(ヴィトラ)`gorota.py`(ゴロタ)`mordrea_ssr.py`(モルドレア)`hum_ssr.py`(臼月)。

| やりたいこと | 設計図に書くもの | 動きの表(`mon3d_motion.js`)に書くもの |
|---|---|---|
| ガラスやクラゲの傘のように透かす | `CLEAR = {'部品名の正規表現': 正面から見た濃さ0-1}`。うすい膜は `EXTRA` に `'open': 1`、内側の面は `shed()` で捨てる(残すと重なりの順番が乱れてまだらになる) | なし |
| 足元の光(満月・ステンドグラスの影) | 骨 `floor` と部品 `floor`(`CLEAR` の濃さを1.0、裏は `shed()` で捨てる、`LOOSE` に入れる)。絵の明るさがそのまま濃さになる | `floor: { sp:1 }` か `floor: { wing:1.2 }`(羽ばたきの強さ) |
| まわりを舞い上がる粒 | 骨 `drift1..` と、その骨だけに付く部品。`LOOSE` に入れる | なし |
| 丸まって転がる | 骨 `ball` と、丸まった姿の部品 `ball`。`LOOSE` に入れる | `curl: ['dash', …]` |
| 怒ると色が変わる | `EXTRA` の `'rage': (赤,緑,青)`。青い所だけがその色へ寄る | `heat: { angry:1, … }` |
| 傘を縮めて泳ぐ・触手がゆれる | 触手の骨 | `swim: { hz, wave, pull, chains }` |

- `LOOSE` = 体と離れた物。陰(AO)を作らず、受けない。
- **右手だけ別の骨を書くときは、左の骨より後に書く。** 左の骨は右へ鏡写しされるので、先に書いた右は上書きされる(臼月の杵が手から離れた)。

登録していないモデルを試合で試す: `node tools/mon3d/check.mjs --match 6 --swap hum=jelly --only hum --act sp --shot /tmp/a.jpg`
技の動きを時間順に見る: `node tools/mon3d/check.mjs jelly --acts shot,sp,angry --deg -50`

## アイコン・立ち絵・歩きの絵を焼く

`python3 tools/mon3d/stills.py <id>` で、3Dモデルから `monsters/` へアイコン・後ろ姿・歩き16枚をまとめて書き出す(約3秒)。
SSRスキン(`_ssr`)の後ろ姿は `<元>_player_ssr.png`。すでに別のSSRがある元モンスターなら `--player` で名前を変える。

## 重さとボスの見た目

- `check.mjs --match 5 --bench --only fire,aqua --swap aqua=jelly` … 同じ場面で全員をその子に入れ替え、描く時間を比べる
- `check.mjs <id> --boss --acts calm,rage,low,roar,windup,stagger,dying` … ボスとしての姿勢と光(`mon3d_boss.js` の表)
