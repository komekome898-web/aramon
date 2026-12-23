# 3Dモンスターを作る・直す

モンスター1体 = 設計図1ファイル `species/<属性>.py`。外部サービスも有料ソフトも使わず、**約20秒で** `models/<属性>.glb` ができる。

```
pip install -r tools/mon3d/requirements.txt      # 最初の1回だけ
python3 tools/mon3d/build.py fire                # 作る
node tools/mon3d/check.mjs fire                  # 動きのコマを1枚の画像で見る(shots/mon3d_fire.jpg)
node tools/mon3d/check.mjs fire --close        # 立ち姿を4方向から大きく見る
node tools/mon3d/check.mjs --match 12            # 本物の試合のループで検査
```
手で回して見るには `tools/mon3d/viewer.html` をブラウザで開く(公開サイトでもそのまま開ける)。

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
- **髪**: `cap`(頭をおおう土台)に、`lock` で平たい束を1本ずつ置く。点は(正面からの角度, 高さ, 浮き)。前髪は大きめの束を少なく、不ぞろいに。塗りは `hairpaint`。
- **絵の塗りに寄せる**: `EXTRA` の `glow`(自分で光る割合)と `dim`(光の当たりを弱める)。人型は `glow .42 / dim .66` 前後。
- 体の色が服の外へ出るときは、体の側も同じ高さで同じ色に塗る(`pixie.py` の短いズボン)。
顔に寄って見るとき: `node tools/mon3d/check.mjs fox --close --y 1.5 --d 2.9 --deg -15,25`

## SSRスキン

専用モデルは `species/<スキンid>.py`(例 `kintsugi_ssr.py`)→ `models/<スキンid>.glb`。`mon3d.js` の `MODELS` にスキンidで1行足すと、そのスキンを着たときだけ使われる(無いスキンは従来の絵)。骨と動きは元のモンスターの設計図から `import` して使い回す。試合での確認は `node tools/mon3d/check.mjs --match 40 --only kintsugi_ssr,zeus_ssr`。
