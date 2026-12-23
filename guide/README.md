# guide

遊び方ガイド(`ui.js` の `GUIDE_CHAPTERS`)とチュートリアルで出す写真。**画面を作り直したら撮り直す。**

```
node tools/ui_shot.mjs --scale 1.5 --out /tmp/g --only g_lobby,g_mode,g_training,g_dress,g_grow
node tools/ui_shot.mjs --scale 1.5 --out /tmp/g --only g_battle,g_result
```

出てきた `g_<名前>.png` を JPEG(品質80)にして `guide/<名前>.jpg` へ置く。

- `battle.jpg` を撮り直したら、番号の位置(`ui.js` の `GUIDE_BATTLE_MARKS`、写真に対する%)を合わせ直す。
- `addhome.jpg` だけは iPhone の画面を写したもので、道具では撮れない。
