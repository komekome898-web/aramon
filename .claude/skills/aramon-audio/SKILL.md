---
name: aramon-audio
description: 荒野モン動の音(audio.js)。BGMトラック/intensity・SE定義・Web Audio合成・実音源mp3のループとクロスフェード・スキン専用BGM/SEを触るときに読む。音源ファイルはaudio/フォルダ。
---

# 音(audio.js)

音源ファイルはすべて`audio/`フォルダ(`./audio/bgm_*.mp3` / `./audio/se_*.mp3`)。

- 原則Web Audio合成。初回タップ後に`audioInit()`。合成ヘルパーは`seTone`/`seNoise`/`seNoiseLfo`、定義は`SE_DEFS`。
- `playSe(name, opts)`は**負荷対策で自分の操作モンスターに関わる音のみ**鳴らす。`SE_MIN_GAP`で連打間引き、`SE_VOL_BOOST`で技SEを増幅。tier3は`MOVE_SE_BY_STYLE`(combat.js)、技名個別は`move.seStyle`。
- **試合の音は`audio_match.js`**(audio.jsの直後に読む)。環境音=`AMB_WEATHER`/`AMB_LAND`の表へ足す、試合中の曲=`bgmBattleStep`(マップごとの楽器は`MATCH_BGM_LAND`)、技・命中・撃破などの合成SEは`SE_DEFS`への上書き。属性の色は`SE_ELEMENT_FLAVOR`(モンスターを足したら1行)。**大きさは`node tools/audio_measure.mjs`で測る**(耳で聞けないので数字で比べる)。効果音は`seOutput()`のリミッターを通るので、`actx.destination`へ直接つながない。
- BGM: タイトル / 試合中(intensity 0〜2)/ 決戦(3)/ ラストバトル(4)/ ショップ / ロビー / トレーニング。`bgmSetTrack()`と`bgmUpdateBattleIntensity(aliveCount)`。全ノードは`bgmTrackGain`→`bgmGain`→出力。
- **intensityを増やしたら`bgmStepDur()`のbpm配列も伸ばす**(配列外でBPMがNaNになる)。
- **トラック/intensityを追加したら管理者画面の`BGM_TEST_ITEMS`にも足す。**
- **実音源ループは「常に1曲だけ」を`updateBgmFileLoops()`が保証する。** `bgmFileLoopTarget()`が鳴らすべき1曲を返し、それ以外は`stop()`。**トラック名は明示で判定する**(「title/shop以外は試合中」としていたためトレーニング画面で決戦BGMが重なった)。新トラックは1行足すだけ。
- **SSRスキン専用の音(BGM3曲・専用SE5種・昇格演出の音声)は`data.js`の`SKIN_MEDIA`だけが持つ。** audio.jsは表を1周してループ/ワンショットを作るだけなので、**スキンを足してもaudio.jsは1行も増えない**(`skinBgmLoops`/`skinMediaSeOneShots`/`skinPromoteSeOneShots`)。専用SEは`skinSe:<スキンid>:<区分>`という名前で`SE_DEFS`へ入り、combat.jsの`SKIN_SUMMON_SE`/`SKIN_TIER3_SE`等へも自動で登録される(手書きの指定があるスキンはそちらが優先。ちょこの召喚SEは内蔵データURIなので手書きのまま)。**未ロード・取得失敗のときは既存のSE(`SKIN_SE_FALLBACK`)へ落ちる。**
- **SEの区分は`data.js`の`SKIN_SE_SLOTS`が正**(`summon`召喚演出 / `tier3` / `hit` / `kill` / `win`。並びは試合で鳴る順)。**区分を増やすときに触るのは4か所だけ**: `SKIN_SE_SLOTS`(名前と並び)/ audio.jsの`SKIN_SE_FALLBACK`・`SKIN_SE_GAP`(代わりに鳴る音と間引き)/ combat.jsの自動マージの表(差し替え先の表)/ `tools/studio_web.html`の`MEDIA_ITEMS`と書き出しの並び。ギャラリーのミュージアムと管理者画面のSE確認は`SKIN_SE_SLOTS`から作るので追記不要(2026-08-17に`summon`を足したときの実例)。
- **ギャラリーのミュージアムに並ぶ「専用SEがある/ない」の判定は、combat.jsの差し替え表(`SKIN_SUMMON_SE`等)を見る。** `SKIN_MEDIA.se`だけを見ると、内蔵データURIで持っている手書きの専用SE(ちょこ)が漏れる。
- **「専用BGMを他のSSRスキンと同じ曲にする」ときは音源を複製せず、`SKIN_MEDIA`の`bgm`にそのスキンと同じファイルパスをそのまま書く**(例: 不死の黒角獣は鉄塊の剣士の3曲を直接指す)。`skinBgmLoops`はスキンidごとに別々の`createBgmLoop`を持つので二重にデコードされるが、正しさに影響はない(BGM級のファイルサイズなので実害も小さい)。`se`は各スキン専用の音源を`audio/`に1つ用意する(こちらは共用しない)。
- **専用BGMは`activeSkinBgmSet()`(`game.started && SKIN_MEDIA[装備スキン].bgm`)のときだけ切り替わる。** `game.started`を見るのは、管理者画面のBGM確認(`final5`/`last2`ボタン)が試合を開始せずに`cur:'battle'`を使うため。ここを見ないと、開発者アカウントがたまたま専用BGM持ちのスキンを装備していると確認ボタンが専用曲を鳴らしてしまう。**専用曲が未ロードの区間だけ通常のfinal5/lastbattle/合成BGMへ自動フォールバックする**(3曲を個別にensureする、無音にしない)。管理者画面のテストIDは`skinBgm:<スキンid>:<battle|final5|lastBattle>`で、`BGM_TEST_ITEMS`の行も`SKIN_MEDIA`から生成される。
- `bgmSetTrack('title'|'shop'|'training')`はintensityを0に戻す(`null`は試合中の演出でも使うので触らない)。リザルト後にロビー曲へ戻す遅延処理は`bgmDesiredTrack()!==null`なら何もしない。

## 実音源を使う例外

「全合成」が原則だが、外部依存を増やさない範囲で実音を使う。

- **長いBGMは`createBgmLoop(url, gain, keepPos)`**: `ensure()`(fetch+decode)/`start()`/`stop()`(0.6秒/0.4秒フェード)。合成との二重再生は`bgmFileLoopActive()`で防ぎ、**実音源が鳴っている間は合成ステップを一切呼ばない**。未ロード/失敗時のみ合成へフォールバック。試合中の2曲は`audioInit()`で先読み、ショップ曲は画面を開いたときに初回ロード。曲ごとの音量は`BGM_FILE_GAIN`。
- **切替は等パワークロスフェード(`_equalPowerCurve`)。** 線形だと合計音量が一時的に1.4倍になる。上げ側`sin`/下げ側`cos`で、**下げ側は終点基準(`to + (from-to)*cos`)**。
- **ロビーBGMだけ再生位置を記憶する**(`keepPos`。`stop()`で経過を足し`start()`で`src.start(t, offset)`)。
- **ロビーで流す曲はプレイヤーが一覧から選ぶ。** 選択は`lobbyBgmMode`(localStorage `aramon_lobby_bgm_v1`)、画面は`#lobbyBgmOverlay`(ヘッダーの`#headerBgmBtn`から開く)。並ぶ曲は`lobbyBgmChoices()`が`LOBBY_BGM_BASE`+**所持しているSSRスキンの専用曲**(`loadSkins().owned`で絞る)から作るので、**曲やスキンを足しても画面側への追記は要らない**。曲の解決は`lobbyBgmLoop()`(idだけで引く。毎tick呼ばれるので所持判定=localStorage読みを挟まない)。**`'original'`は実音源なしの合成BGM担当なので`loop()`が`null`を返す。**保存値が未知(スキンを消した/古い値)なら既定の「いちか」へ落ちる。
  - 一覧に出す区分名は`LOBBY_BGM_SLOT_SHORT`(序盤/決戦/ラスト)。**意味の正は`SKIN_BGM_SLOTS`**で、こちらは1行に収めるための言い換え。
  - 管理者画面のロビー曲確認は専用トラック`'lobbyFile'`。**プレイヤーの選択を書き換えない**(以前は一時的に`setLobbyBgmMode('ichika')`していた)。トラック名を足したら`bgmFileLoopTarget`/`bgmStepDur`/`bgmSetTrack`のintensityリセット/合成フォールバックの4か所に同じ名前を通すこと。
- **トレーニング画面は`bgmSetTrack('training')`。切替判断は`updateMetaBgm()`(ui.js)1か所**に集約(`mmOpenTab()`と`#mastermonScreen`のMutationObserverから呼ぶ)。試合中とショップ表示中は触らない。
- **短い内蔵SEは`createSeOneShot(dataUrl|url, gain)`。** `play()`が未ロード/音量0でfalseを返すので`if(!seXxx.play()) SE_DEFS.既定SE(t,o)`と書けば必ず鳴る。`SE_DEFS`に足せば管理者画面のSE確認に自動で載る(表示名`SE_TEST_LABELS`、間引き`SE_MIN_GAP`)。
- **「実音源のあとに合成SEをつなげる」ときは`play(when)`に開始時刻を渡す**(ヒノトリ`fireWave`)。長さは`.dur()`。
- **提供音源の技SEは`move.seStyle`で指定する**(`MOVE_SE_BY_STYLE`はスタイル単位なので他モンスターまで巻き込む)。現在: `darkHoust`/`requiemEnd`/`mocchiBeam`/`monta`/`crystalRain`/`fireWave`。
- **転生演出の音は合成の`SE_DEFS.rebirth`**(約8.5秒。姿が変わる2.76秒は`cine.js`の`EVO_AT.rebirth`と同じ)。尺を変えるときは ui.js の`REBIRTH_ANIM_MS`とCSSのキーフレームも直す。
- **【権利】他作品の音・画面録画の音は入れない**(2027-01-01 発注者決定、v932で外した)。新しい音は雰囲気と役割だけを参考にし、旋律・歌詞・せりふ・声は写さない。元は`/mnt/project-files/audio-originals/`(非公開)。
- 使い分け: 1.2秒程度まではデータURIインライン、3秒級のSEと長い曲は外部mp3+fetch。
- **提供音源の前後の無音はmp3の側で切っておく**(再生時にずらす仕組みは持たない)。`silencedetect`で位置を測り`-ss/-to`で切り直す。
- 実音の抽出(この環境): `pip install imageio-ffmpeg`で静的ffmpeg。**Chromium(OSSビルド)はAAC不可・mp3可**なので動画音声は一旦mp3化する。整音は`loudnorm=I=-16:TP=-1.5:LRA=11`(mono 96k)。
- **iPhoneだけで足すときは`tools/studio_web.html`の「SSRスキン専用」**。動画を実時間で再生しながらMediaRecorderで録り直すので、出てくるのは端末が対応する形式(iPhoneなら`.m4a`/`.mp4`)。ffmpegを通していないぶんラウドネスは揃わないので、**音量が浮くときはこちらでmp3に作り直して`SKIN_MEDIA`のパスを差し替える。**
