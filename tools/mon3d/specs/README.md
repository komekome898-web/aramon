# 新しいモンスター・SSRスキンの設定(1体1枚)

`python3 tools/newmon.py` が読む。姿の絵が決まったら、この順で進める。**名前も姿も荒モン独自のものにする。**

1. `newmon.py new <id> --like <土台> --name <名前>`(SSRスキンは `--of <元のモンスター>` も付け、id の末尾を `_ssr`)。設定・設計図・質感・顔の行のひな形ができる。
2. 絵を見ながら設計図 `species/<id>.py` を彫る → `newmon.py <id> model` で4方向と動きを見る。ここだけは繰り返し手で直す。彫り方は `../README.md`。
3. 粗い立体の段階で `look.jpg` をおり3に見せ、姿を決めてもらってから細部へ進む。
4. この設定の `TODO` を全部うめる(名前・技・色・出す日・告知の文)。
5. `newmon.py <id> all` … 残りの工程が順に進み、落ちた所で理由を出して止まる。直して同じ行をもう一度。1体およそ2〜4分。
6. 出来た `<id>_sheet.jpg`(見せる1枚)、`codex.jpg`(図鑑)、`gear.jpg`(探検の装備)、`promo/` を目で見る。**道具の ○ は「壊れていない」までで、かっこよさは見ていない。**
7. `sw.js` の `CACHE_NAME` を上げてコミット。`release` の日まではどこにも出ないので、早めに main へ入れてよい。更新履歴は出す日の日付で運営が書く。

## 項目

| 項目 | 意味 |
|---|---|
| `name` / `release` | 表示名 / 出す日。登録では `data.js` の `SCHEDULE.release` の1か所だけに書かれる |
| `aura` / `model.scale` | オーラの色 / 試合での大きさ(1が標準) |
| `of` / `route` | (SSR)元のモンスター / 手に入れ方。`null`=ガチャ、`seasonExclusive`=シーズン報酬、`raidClearOnly`=討伐報酬、`raidGachaOnly` |
| `player` | (SSR)後ろ姿の絵の名前。書かなければ `<id>` の `_ssr` を `_player_ssr` にした名前 |
| `tier3` | (SSR)専用技。`SSR_SKIN_TIER3` の行がそのまま入る。`move.dmg` を書くなら `dmgMult` は書かない |
| `color` `dark` `accent` `speed` `hp` `trait` `traitDesc` `traitOnHit` `aptitude` `stateChange` `skin` | (素体)`monster_add.py` の仕様と同じ。特性は文と効果の両方がいる(aramon-monsters スキル) |
| `moves` | (素体)3つ。1・2は `icon` だけ、3は `template` だけでも作れる。`dmg` と `range` を書いた技はひな形を使わず、書いたとおりに入る |
| `explore` | (素体)探検で野生として出る土地 `region` と性格 `temper` `style` `fleeHp` |
| `banner` | ロビーの札。`from` を省くと出す日から |
| `promo` | 告知の絵と投稿文。`bg`=マップ、`foot`=日付の横の一言、`tease`/`teaseText`=予告、`to`=終わりの日、`h`/`yaw`=大きさと向き、`teaseX`=予告の横の位置(0〜1) |
| `fx.frames` | 技を撮る時刻(秒)をカンマ区切りで |

## 選べる技の見た目

新しい見た目を作らなくても、次から選べる(値を書き間違えると登録の前に止まる)。

- 爆風 `blast.style`: `fullMoon` 満月 / `stainedGlass` ばら窓
- 範囲 `aoeStyle`: `spore` 胞子の帯 / `inferno` `lava` `crystal` `sakura` `galaxy` `flower` `thunder` `psychic`
- 置く範囲 `style`: `shockBubble` 泡 / `abyssLight` 海の灯 / `tentacleRain` 触手 / `iceRoll` 転がる氷 / `iceRoad` 氷の道
- 弾 `projStyle`: `iceShot` 氷 / `shockBubble` 泡 / `voidOrb` `tornado` `holy` `shell` `crescent` `seaSpear`

技の動きも書くだけで付く(読むのは `combat.js` の `updateLinger` と `startAreaSelfMove`。例は `jelly.json` と `gorota.json`): `linger` 残る範囲(罠・遅くする・回復) / `selfMove` 体ごと進む / `trail` 通った跡に残す帯。

ここに無い動きをする技は、`combat.js` に当たり、`fx_vol.js` の `BUILD` に形を足す(aramon-combat / aramon-render スキル)。
