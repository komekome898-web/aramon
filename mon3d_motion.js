/* =====================================================================
   3Dモンスターの動き。

   アニメのファイルは持たない。骨の名前をそろえてあるので、ここに書いた動きが
   同じ「型」(MOTIONS のキー)のモンスターすべてに効く。モンスターを足しても
   動きを作り直さなくてよい。

   1コマの姿勢 = 立ち姿 + 移動(足は地面に置く計算=IK) + 技などの動作 + 尻尾や翼の遅れ

   【角度の向き】度で書く。モデルは +Z を向き、+X が左。
     rx+ = 前へ倒す / 口を開く / 尻尾を上げる(腕・脚は後ろへ)
     ry+ = 左へひねる(翼は後ろへたたむ)
     rz+ = 左の手足を外へ広げる・翼を上げる
   'arm' のように左右を付けない名前は両側へ効き、右側は自動で鏡写しになる。
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

const D = Math.PI / 180;
const clamp = (v, a, b)=> v < a ? a : v > b ? b : v;
const EASE = {
  l: t=> t,
  s: t=> t*t*(3 - 2*t),
  out: t=> 1 - (1 - t)*(1 - t)*(1 - t),
  in: t=> t*t*t,
  back: t=>{ const c = 1.9, u = t - 1; return 1 + (c + 1)*u*u*u + c*u*u; },
};

/* 動作の表。keys = [時刻(0-1), {骨:[rx,ry,rz], root:[x,y,z]}, 補間]。
   書いていない骨は触らない。最初と最後は自動で「何もしない」へつながる。
   ・技は弾が先に出るので、溜めはごく短く(押した瞬間に反応する)、撃った後の余韻で重さを出す
   ・hold:true は、その動作の長さを技の続く時間に合わせて伸ばす */
export const MOTIONS = {
  biped_wing: {
    stance: {   // 立ち姿(モデルの素の姿勢からの差)
      root: [0, -.035, 0], hips: [6, 0, 0], spine: [5, 0, 0], chest: [3, 0, 0], neck: [-6, 0, 0], head: [-3, 0, 0],
      arm: [-14, 0, 5], fore: [-26, 0, 0], hand: [-6, 0, 0],
      wingA: [0, 30, 6], wingB: [0, 16, 10], wing1: [0, 0, -30], wing2: [0, 0, -14], wing3: [0, 0, 2],
      tail1: [4, 0, 0], tail3: [4, 0, 0],
    },
    run: {      // 全速のときに足す姿勢
      root: [0, -.05, 0], hips: [15, 0, 0], spine: [9, 0, 0], chest: [4, 0, 0], neck: [-16, 0, 0], head: [-11, 0, 0],
      arm: [26, 0, 9], fore: [-44, 0, 0], wingA: [0, -20, -2], wingB: [0, -8, 0], wing1: [0, 0, 10], wing2: [0, 0, 6],
      tail1: [15, 0, 0], tail2: [6, 0, 0], tail3: [4, 0, 0],
    },
    // 羽ばたき。強さ(1で約30度): idle=止まっているとき(every秒ごとにbout秒だけ大きく) / run=全速 / act=動作ごと。hz=[弱いとき, 強いとき]
    flap: { idle: .85, calm: .40, every: 4.6, bout: 1.7, run: 1, hz: [.75, 2.3], act: { shot:.55, burst:.8, sp:1.15, melee:.7, dash:1.35, roar:.75, joy:1.05, angry:1, love:.5, sad:0, hurt:.6 } },
    gait: { stride: .62, lift: .30, bob: .055, sway: 5, width: .82, armSwing: 26, freq: [1.5, 2.55] },
    acts: {
      shot: { dur: .50, keys: [          // 単発: のけ反ってから首を突き出して撃つ
        [.07, { chest: [-9, 0, 0], neck: [-16, 0, 0], head: [-12, 0, 0], jaw: [6, 0, 0], wingA: [0, -14, 10], root: [0, .02, -.05] }, 'out'],
        [.22, { chest: [12, 0, 0], neck: [14, 0, 0], head: [-16, 0, 0], jaw: [38, 0, 0], arm: [26, 0, 16], wingA: [0, 16, -12], root: [0, -.03, .13] }, 'out'],
        [.45, { chest: [9, 0, 0], neck: [10, 0, 0], head: [-12, 0, 0], jaw: [26, 0, 0], arm: [16, 0, 10], root: [0, -.02, .08] }, 's'],
      ] },
      burst: { dur: .62, hold: true, keys: [   // 連射: 前のめりで吐き続ける。首を小さく左右へ
        [.10, { chest: [10, 0, 0], neck: [10, 0, 0], head: [-14, 0, 0], jaw: [40, 0, 0], arm: [30, 0, 18], wingA: [0, 10, 14], root: [0, -.05, .10] }, 'out'],
        [.30, { chest: [12, 6, 0], neck: [10, 7, 0], head: [-15, 0, 0], jaw: [32, 0, 0] }, 's'],
        [.50, { chest: [12, -6, 0], neck: [10, -7, 0], head: [-15, 0, 0], jaw: [42, 0, 0] }, 's'],
        [.72, { chest: [12, 3, 0], neck: [10, 3, 0], head: [-14, 0, 0], jaw: [34, 0, 0], arm: [26, 0, 16], wingA: [0, 8, 10], root: [0, -.05, .10] }, 's'],
      ] },
      sp: { dur: 1.15, hold: true, keys: [      // 奥義: 翼を広げて反り返り、薙ぎ払う
        [.10, { root: [0, .06, -.10], hips: [-10, 0, 0], spine: [-12, 0, 0], chest: [-16, 0, 0], neck: [-20, 0, 0], head: [-14, 0, 0], jaw: [14, 0, 0],
                arm: [18, 0, 46], fore: [-20, 0, 0], wingA: [0, -46, 20], wingB: [0, -22, 6], wing1: [0, 0, 34], wing2: [0, 0, 18] }, 'out'],
        [.26, { root: [0, -.12, .18], hips: [8, 0, 0], spine: [10, 20, 0], chest: [10, 18, 0], neck: [-4, 14, 0], head: [-26, 8, 0], jaw: [46, 0, 0],
                arm: [42, 0, 40], fore: [-10, 0, 0], wingA: [0, -20, -20], wingB: [0, -14, -10], wing1: [0, 0, 32], wing2: [0, 0, 16], tail1: [10, -18, 0] }, 'out'],
        [.66, { root: [0, -.12, .18], hips: [8, 0, 0], spine: [10, -20, 0], chest: [10, -18, 0], neck: [-4, -14, 0], head: [-26, -8, 0], jaw: [44, 0, 0],
                arm: [38, 0, 38], wingA: [0, -28, 16], wingB: [0, -14, 6], wing1: [0, 0, 32], wing2: [0, 0, 16], tail1: [10, 18, 0] }, 's'],
        [.80, { root: [0, -.06, .08], chest: [8, -6, 0], neck: [0, -4, 0], head: [-10, 0, 0], jaw: [16, 0, 0], arm: [20, 0, 18], wingA: [0, -8, 4] }, 's'],
      ] },
      melee: { dur: .55, keys: [
        [.12, { spine: [0, -24, 0], chest: [-6, -22, 0], armR: [-60, 0, -58], foreR: [-50, 0, 0], jaw: [16, 0, 0] }, 'out'],
        [.32, { spine: [12, 26, 0], chest: [14, 26, 0], armR: [-78, 0, 24], foreR: [-8, 0, 0], jaw: [34, 0, 0], root: [0, -.08, .22] }, 'out'],
        [.58, { spine: [8, 18, 0], chest: [8, 18, 0], armR: [-40, 0, 16], root: [0, -.04, .12] }, 's'],
      ] },
      hurt: { dur: .34, keys: [
        [.16, { root: [0, -.03, -.10], spine: [-12, 0, 0], chest: [-15, 7, 0], neck: [-10, 10, 0], head: [18, 9, 0], jaw: [24, 0, 0], arm: [-30, 0, 24], wingA: [0, -22, 18] }, 'out'],
        [.45, { spine: [-5, 0, 0], chest: [-6, 3, 0], head: [6, 3, 0], jaw: [10, 0, 0], arm: [-12, 0, 10] }, 's'],
      ] },
      dash: { dur: .40, keys: [
        [.16, { root: [0, -.18, .16], hips: [24, 0, 0], spine: [12, 0, 0], neck: [-24, 0, 0], head: [-12, 0, 0], arm: [46, 0, 8], wingA: [0, 14, -4], tail1: [16, 0, 0], jaw: [12, 0, 0] }, 'out'],
        [.60, { root: [0, -.10, .08], hips: [14, 0, 0], neck: [-14, 0, 0], arm: [28, 0, 6], wingA: [0, 8, -2], tail1: [8, 0, 0] }, 's'],
      ] },
      roar: { dur: 2.1, keys: [
        [.16, { root: [0, -.13, 0], spine: [16, 0, 0], chest: [16, 0, 0], neck: [24, 0, 0], head: [12, 0, 0], arm: [-30, 0, 4], wingA: [0, 26, -10] }, 's'],
        [.34, { root: [0, .05, -.03], spine: [-13, 0, 0], chest: [-16, 0, 0], neck: [-24, 0, 0], head: [-16, 0, 0], jaw: [50, 0, 0], arm: [22, 0, 52], fore: [-26, 0, 0],
                wingA: [0, -48, 22], wingB: [0, -24, 8], wing1: [0, 0, 36], wing2: [0, 0, 18], tail1: [-6, 0, 0] }, 'back'],
        [.42, { head: [-16, 5, 0] }, 's'], [.50, { head: [-16, -5, 0], jaw: [44, 0, 0] }, 's'], [.58, { head: [-16, 5, 0], jaw: [52, 0, 0] }, 's'], [.66, { head: [-16, -4, 0] }, 's'],
        [.76, { root: [0, .03, -.03], spine: [-11, 0, 0], chest: [-14, 0, 0], neck: [-20, 0, 0], head: [-12, 0, 0], jaw: [40, 0, 0], arm: [20, 0, 46], fore: [-22, 0, 0],
                wingA: [0, -42, 18], wingB: [0, -20, 6], wing1: [0, 0, 32], wing2: [0, 0, 16] }, 's'],
      ] },
      joy: { dur: 1.3, keys: [
        [.12, { root: [0, -.14, 0], arm: [-20, 0, 0], wingA: [0, 10, -16] }, 'out'],
        [.30, { root: [0, .16, 0], arm: [-120, 0, 40], neck: [-14, 0, 0], jaw: [26, 0, 0], wingA: [0, -30, -6], wing1: [0, 0, 10] }, 'out'],
        [.46, { root: [0, -.10, 0], arm: [-60, 0, 26], wingA: [0, -10, -10] }, 'in'],
        [.64, { root: [0, .12, 0], arm: [-120, 0, 40], neck: [-14, 0, 0], jaw: [26, 0, 0], wingA: [0, -30, -6], wing1: [0, 0, 10] }, 'out'],
        [.80, { root: [0, -.07, 0], arm: [-30, 0, 12] }, 'in'],
      ] },
      love: { dur: 1.7, keys: [
        [.20, { root: [.05, 0, 0], hips: [0, 0, -6], chest: [0, 0, -5], neck: [4, 0, -9], head: [2, 0, -10], arm: [-56, 0, -14], fore: [-52, 0, 0] }, 's'],
        [.50, { root: [-.05, 0, 0], hips: [0, 0, 6], chest: [0, 0, 5], neck: [4, 0, 9], head: [2, 0, 10], arm: [-56, 0, -14], fore: [-52, 0, 0] }, 's'],
        [.78, { root: [.04, 0, 0], hips: [0, 0, -5], chest: [0, 0, -4], neck: [4, 0, -8], head: [2, 0, -8], arm: [-50, 0, -12], fore: [-46, 0, 0] }, 's'],
      ] },
      sad: { dur: 2.2, keys: [
        [.30, { root: [0, -.10, 0], spine: [15, 0, 0], chest: [13, 0, 0], neck: [26, 0, 0], head: [20, 0, 0], arm: [10, 0, -4], fore: [18, 0, 0], wingA: [0, 14, -26], tail1: [-10, 0, 0] }, 's'],
        [.55, { head: [20, 7, 0] }, 's'],
        [.78, { root: [0, -.10, 0], spine: [15, 0, 0], chest: [13, 0, 0], neck: [26, 0, 0], head: [20, -7, 0], arm: [10, 0, -4], wingA: [0, 14, -26], tail1: [-10, 0, 0] }, 's'],
      ] },
      angry: { dur: 1.3, keys: [
        [.14, { root: [0, -.10, 0], spine: [12, 0, 0], neck: [8, 0, 0], jaw: [10, 0, 0], arm: [-24, 0, 24], wingA: [0, -20, 14] }, 'out'],
        [.34, { root: [0, -.04, .06], neck: [2, 14, 0], head: [0, 10, 0], jaw: [34, 0, 0] }, 's'],
        [.54, { root: [0, -.08, .06], neck: [2, -14, 0], head: [0, -10, 0], jaw: [30, 0, 0] }, 's'],
        [.76, { root: [0, -.05, 0], spine: [8, 0, 0], neck: [4, 0, 0], jaw: [18, 0, 0], arm: [-20, 0, 20], wingA: [0, -14, 10] }, 's'],
      ] },
    },
  },
};

/* ほかの型の動作を、体つきに合わせて弱めて使い回す。k = {骨:倍率} */
const eased = (acts, k)=> Object.fromEntries(Object.entries(acts).map(([n, a])=> [n, { ...a, keys: a.keys.map(([t, p, e])=>
  [t, Object.fromEntries(Object.entries(p).map(([b, r])=> [b, r.map(v=> v*(k[b] ?? 1))])), e]) }]));
/* ゴーレム: 重い。弾はこぶしを突き出して撃つ。奥義は両腕を振り上げて地面を叩く */
MOTIONS.golem = {
  stance: { root: [0, -.03, 0], hips: [4, 0, 0], spine: [5, 0, 0], chest: [5, 0, 0], head: [-8, 0, 0], arm: [-6, 0, 7], fore: [-20, 0, -4], hand: [-4, 0, 0] },
  run: { root: [0, -.05, 0], hips: [9, 0, 0], spine: [6, 0, 0], chest: [5, 0, 0], head: [-14, 0, 0], arm: [4, 0, 6], fore: [-24, 0, 0] },
  gait: { stride: .40, lift: .17, bob: .050, sway: 7, width: .94, armSwing: 30, freq: [1.3, 2.35] },
  acts: {
    ...eased(MOTIONS.biped_wing.acts, { neck:.4, head:.7, jaw:.5 }),
    shot: { dur: .54, keys: [
      [.07, { spine: [0, -16, 0], chest: [-3, -20, 0], armR: [22, 0, -10], foreR: [-66, 0, 0], root: [0, 0, -.05] }, 'out'],
      [.24, { spine: [6, 18, 0], chest: [8, 24, 0], head: [-6, -26, 0], armR: [-84, 0, 10], foreR: [12, 0, 0], armL: [24, 0, 10], jaw: [14, 0, 0], root: [0, -.04, .14] }, 'out'],
      [.50, { spine: [4, 14, 0], chest: [6, 18, 0], head: [-4, -20, 0], armR: [-74, 0, 8], foreR: [6, 0, 0], armL: [16, 0, 6], root: [0, -.03, .09] }, 's'],
    ] },
    burst: { dur: .70, hold: true, keys: [
      [.08, { spine: [8, 0, 0], armR: [-84, 0, 8], armL: [-84, 0, -8], fore: [8, 0, 0], jaw: [18, 0, 0], root: [0, -.05, .09] }, 'out'],
      [.30, { chest: [6, 8, 0], armR: [-80, 0, 6], armL: [-92, 0, -6], jaw: [10, 0, 0] }, 's'],
      [.52, { chest: [6, -8, 0], armR: [-92, 0, 6], armL: [-80, 0, -6], jaw: [18, 0, 0] }, 's'],
      [.76, { spine: [8, 0, 0], chest: [6, 4, 0], armR: [-84, 0, 8], armL: [-84, 0, -8], fore: [8, 0, 0], root: [0, -.05, .09] }, 's'],
    ] },
    sp: { dur: 1.10, hold: true, keys: [
      [.12, { root: [0, .05, -.10], hips: [-6, 0, 0], spine: [-12, 0, 0], chest: [-16, 0, 0], head: [-10, 0, 0], arm: [-168, 0, 6], fore: [-22, 0, 0], jaw: [18, 0, 0] }, 'out'],
      [.27, { root: [0, -.12, .20], hips: [20, 0, 0], spine: [22, 0, 0], chest: [20, 0, 0], head: [-40, 0, 0], arm: [-88, 0, -4], fore: [2, 0, 0], jaw: [28, 0, 0] }, 'in'],
      [.33, { root: [0, -.09, .19], hips: [20, 0, 0], spine: [20, 0, 0], chest: [18, 0, 0] }, 's'],
      [.70, { root: [0, -.11, .18], hips: [20, 0, 0], spine: [20, 0, 0], chest: [18, 0, 0], head: [-34, 0, 0], arm: [-84, 0, -2], jaw: [10, 0, 0] }, 's'],
    ] },
    roar: { dur: 1.9, keys: [
      [.16, { root: [0, -.12, 0], spine: [14, 0, 0], chest: [12, 0, 0], arm: [-44, 0, -10], fore: [-70, 0, 0] }, 's'],
      [.34, { root: [0, .03, 0], spine: [-10, 0, 0], chest: [-14, 0, 0], head: [-20, 0, 0], jaw: [26, 0, 0], arm: [-10, 0, 62], fore: [-74, 0, 0] }, 'back'],
      [.50, { chest: [-14, 5, 0], arm: [-10, 0, 56] }, 's'], [.62, { chest: [-14, -5, 0], jaw: [22, 0, 0], arm: [-10, 0, 64] }, 's'],
      [.78, { root: [0, .02, 0], spine: [-8, 0, 0], chest: [-12, 0, 0], head: [-16, 0, 0], jaw: [20, 0, 0], arm: [-8, 0, 54], fore: [-66, 0, 0] }, 's'],
    ] },
  },
};
/* ずんぐりした二本足: 短い足でちょこちょこ走り、体ごと弾む。長い耳(ear)があれば遅れて揺れる */
MOTIONS.chubby = {
  stance: { root: [0, -.02, 0], spine: [2, 0, 0], head: [-2, 0, 0], arm: [-10, 0, 4], fore: [-14, 0, 0] },
  run: { root: [0, -.02, 0], hips: [10, 0, 0], spine: [5, 0, 0], head: [-12, 0, 0], arm: [20, 0, 22], fore: [-20, 0, 0], ear1: [-26, 0, 6], ear2: [-20, 0, 0] },
  gait: { stride: .25, lift: .15, bob: .060, sway: 9, width: .90, armSwing: 34, freq: [2.1, 3.7] },
  acts: {
    ...eased(MOTIONS.biped_wing.acts, { neck:.35, head:.6, chest:.7, spine:.7, jaw:.8 }),
    shot: { dur: .48, keys: [
      [.07, { root: [0, -.03, -.06], spine: [-8, 0, 0], chest: [-8, 0, 0], head: [-10, 0, 0], arm: [26, 0, 12] }, 'out'],
      [.24, { root: [0, .02, .13], spine: [10, 0, 0], chest: [8, 0, 0], head: [-8, 0, 0], jaw: [34, 0, 0], arm: [-72, 0, 6], fore: [-6, 0, 0], ear1: [-24, 0, 0], ear2: [-18, 0, 0] }, 'out'],
      [.48, { root: [0, 0, .08], spine: [7, 0, 0], chest: [6, 0, 0], head: [-6, 0, 0], jaw: [22, 0, 0], arm: [-56, 0, 6] }, 's'],
    ] },
    sp: { dur: 1.10, hold: true, keys: [
      [.12, { root: [0, -.09, -.06], spine: [-12, 0, 0], chest: [-12, 0, 0], head: [-16, 0, 0], arm: [30, 0, 60], fore: [-30, 0, 0], jaw: [10, 0, 0], ear1: [16, 0, 0] }, 'out'],
      [.27, { root: [0, .14, .16], spine: [12, 12, 0], chest: [10, 10, 0], head: [-14, 0, 0], jaw: [42, 0, 0], arm: [-96, 0, 18], fore: [0, 0, 0], ear1: [-34, 0, 12], ear2: [-24, 0, 0] }, 'out'],
      [.45, { root: [0, -.03, .15], spine: [12, -10, 0], chest: [10, -8, 0], jaw: [38, 0, 0], arm: [-90, 0, 18] }, 'in'],
      [.72, { root: [0, -.02, .12], spine: [10, 8, 0], chest: [8, 6, 0], head: [-12, 0, 0], jaw: [36, 0, 0], arm: [-84, 0, 16], ear1: [-24, 0, 8] }, 's'],
    ] },
    sad: { dur: 2.2, keys: [
      [.30, { root: [0, -.05, 0], spine: [10, 0, 0], chest: [8, 0, 0], neck: [8, 0, 0], head: [14, 0, 0], arm: [6, 0, -4], ear1: [44, 0, 26], ear2: [30, 0, 0] }, 's'],
      [.55, { head: [14, 7, 0] }, 's'],
      [.78, { root: [0, -.05, 0], spine: [10, 0, 0], chest: [8, 0, 0], neck: [8, 0, 0], head: [14, -7, 0], arm: [6, 0, -4], ear1: [44, 0, 26], ear2: [30, 0, 0] }, 's'],
    ] },
  },
};

/* 鳥: 地面に降りず、羽ばたき続けて浮く。脚はぶら下がる */
MOTIONS.bird = {
  fly: true,
  stance: { hips: [-6, 0, 0], neck: [4, 0, 0], thigh: [10, 0, 0], shin: [14, 0, 0], foot: [22, 0, 0] },
  run: { root: [0, .04, 0], hips: [40, 0, 0], spine: [6, 0, 0], neck: [-22, 0, 0], head: [-22, 0, 0], thigh: [34, 0, 0], shin: [26, 0, 0], tail1: [22, 0, 0], tail2: [14, 0, 0], tail3: [10, 0, 0] },
  gait: { stride: 0, lift: 0, bob: 0, sway: 1.5, width: 1, armSwing: 0, freq: [1, 1.4] },
  flap: { idle: .8, calm: .8, every: 5, bout: 0, run: 1, hz: [.9, 1.75], bob: .06, wing: { y:12, a:36, a0:-30, b:20, b0:-10, c:24, c0:-6 },
          act: { shot:.7, burst:.7, sp:1.1, melee:.9, dash:1.2, roar:.7, joy:1.15, angry:1.1, love:.6, sad:.45, hurt:.5 } },
  downed: { root: [0, -.42, 0], hips: [30, 0, 14], neck: [20, 14, 0], wingA: [0, 10, -40], wingB: [0, 10, -20] },
  acts: {
    ...eased(MOTIONS.biped_wing.acts, { wingA:.3, wingB:.3, wing1:.3, wing2:.3, chest:.6, spine:.6 }),
    shot: { dur: .50, keys: [
      [.07, { root: [0, .05, -.10], hips: [-14, 0, 0], neck: [-14, 0, 0], head: [-8, 0, 0], wingA: [0, 20, 18] }, 'out'],
      [.24, { root: [0, -.03, .20], hips: [16, 0, 0], neck: [14, 0, 0], head: [-18, 0, 0], jaw: [30, 0, 0], wingA: [0, -22, -26], thigh: [16, 0, 0], tail1: [-14, 0, 0] }, 'out'],
      [.48, { root: [0, -.02, .12], hips: [10, 0, 0], neck: [10, 0, 0], head: [-12, 0, 0], jaw: [20, 0, 0], wingA: [0, -14, -14] }, 's'],
    ] },
    sp: { dur: 1.15, hold: true, keys: [        // 奥義: 高く舞い上がり、翼を打ち下ろして炎を浴びせる
      [.14, { root: [0, .30, -.12], hips: [-26, 0, 0], spine: [-10, 0, 0], neck: [-12, 0, 0], head: [-8, 0, 0], jaw: [18, 0, 0], wingA: [0, 14, 22], wingB: [0, 0, 10], tail1: [18, 0, 0], thigh: [-20, 0, 0] }, 'out'],
      [.30, { root: [0, .10, .22], hips: [18, 0, 0], spine: [8, 0, 0], neck: [10, 0, 0], head: [-26, 0, 0], jaw: [44, 0, 0], wingA: [0, -30, -34], wingB: [0, -10, -14], tail1: [-16, 0, 0], thigh: [-34, 0, 0] }, 'out'],
      [.70, { root: [0, .12, .16], hips: [10, 0, 0], neck: [8, 0, 0], head: [-20, 0, 0], jaw: [36, 0, 0], wingA: [0, -16, 0], thigh: [-20, 0, 0] }, 's'],
    ] },
    dash: { dur: .42, keys: [
      [.16, { root: [0, -.06, .22], hips: [20, 0, 0], wingA: [0, 44, -10], wingB: [0, 26, 0], thigh: [20, 0, 0], tail1: [10, 0, 0] }, 'out'],
      [.60, { root: [0, 0, .08], hips: [10, 0, 0], wingA: [0, 16, 0] }, 's'],
    ] },
    joy: { dur: 1.4, keys: [
      [.14, { root: [0, -.08, 0], hips: [6, 0, 0] }, 'out'], [.34, { root: [0, .14, 0], hips: [-12, 0, 0], neck: [-12, 0, 0], jaw: [26, 0, 0] }, 'out'],
      [.50, { root: [0, 0, 0], hips: [0, 14, 10] }, 's'], [.70, { root: [0, .12, 0], hips: [-12, -14, -10], neck: [-12, 0, 0], jaw: [26, 0, 0] }, 's'],
    ] },
  },
};
/* 四つ足: 速いときは後ろ脚と前脚で交互に蹴る走り。技は頭と前半身を突き出す */
MOTIONS.quad = {
  stance: { root: [0, -.03, 0], neck: [6, 0, 0], head: [2, 0, 0], tail1: [16, 0, 0], tail2: [8, 0, 0] },
  run: { root: [0, -.08, 0], hips: [3, 0, 0], neck: [26, 0, 0], head: [-22, 0, 0], tail1: [8, 0, 0], tail2: [-6, 0, 0], ear1: [-30, 0, 0] },
  gait: { stride: .52, lift: .26, bob: .045, sway: 3, width: .82, armSwing: 0, freq: [1.5, 2.6], gallop: 8, order: { L:[0, 0], R:[.5, .14], fL:[.5, .52], fR:[0, .66] } },
  downed: { root: [0, -.62, 0], hips: [0, 0, 10], neck: [30, 14, 0], head: [10, 0, 0], tail1: [-20, 0, 0] },
  acts: {
    shot: { dur: .46, keys: [
      [.07, { root: [0, -.05, -.08], spine: [4, 0, 0], neck: [-14, 0, 0], head: [6, 0, 0] }, 'out'],
      [.24, { root: [0, .02, .16], spine: [-5, 0, 0], neck: [20, 0, 0], head: [-20, 0, 0], jaw: [36, 0, 0], ear1: [-24, 0, 0], tail1: [16, 0, 0] }, 'out'],
      [.48, { root: [0, 0, .10], neck: [14, 0, 0], head: [-14, 0, 0], jaw: [22, 0, 0] }, 's'],
    ] },
    burst: { dur: .60, hold: true, keys: [
      [.10, { root: [0, -.06, .08], neck: [12, 0, 0], head: [-14, 0, 0], jaw: [38, 0, 0], ear1: [-20, 0, 0], tail1: [14, 0, 0] }, 'out'],
      [.32, { neck: [12, 9, 0], jaw: [28, 0, 0] }, 's'], [.54, { neck: [12, -9, 0], jaw: [40, 0, 0] }, 's'],
      [.76, { root: [0, -.05, .07], neck: [12, 3, 0], head: [-13, 0, 0], jaw: [30, 0, 0], tail1: [12, 0, 0] }, 's'],
    ] },
    sp: { dur: 1.10, hold: true, keys: [       // 奥義: 後ろ脚で立って吠え、前脚で地面を踏み鳴らす
      [.16, { root: [0, -.02, -.10], hips: [-34, 0, 0], spine: [-8, 0, 0], neck: [4, 0, 0], head: [10, 0, 0], jaw: [20, 0, 0], tail1: [26, 0, 0] }, 'out'],
      [.30, { root: [0, -.14, .16], hips: [4, 0, 0], spine: [6, 0, 0], neck: [10, 0, 0], head: [-24, 0, 0], jaw: [46, 0, 0], ear1: [-30, 0, 0], tail1: [30, 0, 0] }, 'in'],
      [.72, { root: [0, -.10, .13], spine: [4, 0, 0], neck: [6, 0, 0], head: [-18, 0, 0], jaw: [38, 0, 0], ear1: [-20, 0, 0], tail1: [24, 0, 0] }, 's'],
    ] },
    melee: { dur: .50, keys: [
      [.12, { root: [0, -.10, -.12], neck: [-10, 0, 0] }, 'out'],
      [.32, { root: [0, .08, .34], hips: [-10, 0, 0], neck: [22, 0, 0], head: [-20, 0, 0], jaw: [44, 0, 0] }, 'out'], [.56, { root: [0, 0, .16], jaw: [6, 0, 0] }, 's'],
    ] },
    hurt: { dur: .34, keys: [
      [.16, { root: [0, -.05, -.12], spine: [-4, 5, 0], neck: [-18, 12, 0], head: [16, 8, 0], jaw: [22, 0, 0], tail1: [-14, 0, 0] }, 'out'], [.45, { neck: [-8, 5, 0], head: [6, 3, 0] }, 's'],
    ] },
    dash: { dur: .40, keys: [
      [.16, { root: [0, -.12, .20], neck: [18, 0, 0], head: [-14, 0, 0], ear1: [-30, 0, 0], tail1: [14, 0, 0] }, 'out'], [.60, { root: [0, -.05, .08], neck: [8, 0, 0], head: [-6, 0, 0] }, 's'],
    ] },
    roar: { dur: 2.0, keys: [
      [.18, { root: [0, -.08, -.04], neck: [24, 0, 0], head: [16, 0, 0] }, 's'],
      [.36, { root: [0, .02, 0], hips: [-6, 0, 0], neck: [-20, 0, 0], head: [-34, 0, 0], jaw: [42, 0, 0], ear1: [-26, 0, 0], tail1: [20, 0, 0] }, 'back'],
      [.56, { neck: [-22, 5, 0], jaw: [36, 0, 0] }, 's'], [.76, { root: [0, .02, 0], hips: [-6, 0, 0], neck: [-20, -4, 0], head: [-32, 0, 0], jaw: [40, 0, 0], tail1: [18, 0, 0] }, 's'],
    ] },
    joy: { dur: 1.3, keys: [
      [.12, { root: [0, -.12, 0], neck: [8, 0, 0] }, 'out'], [.30, { root: [0, .06, 0], hips: [-18, 0, 0], neck: [-8, 0, 0], head: [-10, 0, 0], jaw: [26, 0, 0], tail1: [26, 26, 0] }, 'out'],
      [.48, { root: [0, -.10, 0], tail1: [26, -26, 0] }, 'in'], [.66, { root: [0, .05, 0], hips: [-16, 0, 0], neck: [-8, 0, 0], jaw: [26, 0, 0], tail1: [26, 26, 0] }, 'out'], [.84, { root: [0, -.05, 0], tail1: [16, -20, 0] }, 'in'],
    ] },
    love: { dur: 1.7, keys: [
      [.22, { neck: [6, 0, -8], head: [0, 0, -16], tail1: [18, 24, 0] }, 's'], [.48, { neck: [6, 0, 8], head: [0, 0, 16], tail1: [18, -24, 0] }, 's'], [.76, { neck: [6, 0, -6], head: [0, 0, -12], tail1: [18, 24, 0] }, 's'],
    ] },
    sad: { dur: 2.2, keys: [
      [.30, { root: [0, -.12, 0], neck: [34, 0, 0], head: [22, 0, 0], tail1: [-34, 0, 0], tail2: [-16, 0, 0], ear1: [20, 0, 14] }, 's'], [.55, { head: [22, 8, 0] }, 's'],
      [.78, { root: [0, -.12, 0], neck: [34, 0, 0], head: [22, -8, 0], tail1: [-34, 0, 0], tail2: [-16, 0, 0], ear1: [20, 0, 14] }, 's'],
    ] },
    angry: { dur: 1.3, keys: [
      [.16, { root: [0, -.12, -.06], neck: [22, 0, 0], head: [-14, 0, 0], jaw: [16, 0, 0], ear1: [-34, 0, 0], tail1: [22, 0, 0] }, 'out'], [.38, { neck: [22, 8, 0], jaw: [28, 0, 0] }, 's'], [.58, { neck: [22, -8, 0], jaw: [18, 0, 0] }, 's'],
      [.78, { root: [0, -.10, 0], neck: [20, 0, 0], head: [-12, 0, 0], jaw: [24, 0, 0], ear1: [-28, 0, 0], tail1: [18, 0, 0] }, 's'],
    ] },
  },
};

/* ずんぐり+翼 */
MOTIONS.chubby_wing = { ...MOTIONS.chubby, flap: { ...MOTIONS.biped_wing.flap, bout: 2.4, every: 4, hz: [1, 3.2], wing: { y:10, a:26, a0:2, b:14, b0:0, c:8, c0:0 } } };
/* 人の体つき: 腰をひねって走り、技は片手を突き出す */
MOTIONS.biped = {
  stance: { root: [0, -.02, 0], hips: [2, 6, 0], spine: [2, -3, 0], chest: [0, -3, 0], arm: [-6, 0, 5], fore: [-22, 0, 0], hand: [-4, 0, 0] },
  run: { root: [0, -.05, 0], hips: [13, -6, 0], spine: [6, 3, 0], chest: [4, 3, 0], neck: [-8, 0, 0], head: [-12, 0, 0], arm: [8, 0, 8], fore: [-56, 0, 0], skirt: [16, 0, 0], cape1: [38, 0, 0], cape2: [16, 0, 0], hair1: [24, 0, 0], hair2: [14, 0, 0], ear1: [-14, 0, 0] },
  gait: { stride: .54, lift: .26, bob: .045, sway: 6, width: .72, armSwing: 40, freq: [1.45, 2.5] },
  acts: {
    ...eased(MOTIONS.biped_wing.acts, { neck:.35, head:.6, chest:.6, spine:.7, jaw:.8 }),
    shot: { dur: .50, keys: [
      [.07, { hips: [0, -10, 0], spine: [0, -12, 0], chest: [-3, -14, 0], armR: [16, 0, -14], foreR: [-60, 0, 0], root: [0, -.02, -.05] }, 'out'],
      [.24, { hips: [0, 12, 0], spine: [6, 14, 0], chest: [6, 18, 0], head: [-6, -26, 0], armR: [-84, 0, 6], foreR: [14, 0, 0], armL: [28, 0, 14], jaw: [16, 0, 0], root: [0, -.05, .15] }, 'out'],
      [.50, { hips: [0, 8, 0], spine: [4, 10, 0], chest: [4, 14, 0], head: [-4, -20, 0], armR: [-76, 0, 6], foreR: [8, 0, 0], armL: [18, 0, 10], root: [0, -.03, .10] }, 's'],
    ] },
    burst: { dur: .64, hold: true, keys: [
      [.08, { spine: [6, 0, 0], arm: [-80, 0, -8], fore: [10, 0, 0], jaw: [16, 0, 0], root: [0, -.05, .09] }, 'out'],
      [.30, { chest: [5, 8, 0], arm: [-84, 0, -6] }, 's'], [.52, { chest: [5, -8, 0], arm: [-78, 0, -8], jaw: [10, 0, 0] }, 's'],
      [.76, { spine: [5, 0, 0], arm: [-80, 0, -8], fore: [8, 0, 0], root: [0, -.04, .08] }, 's'],
    ] },
    sp: { dur: 1.12, hold: true, keys: [
      [.13, { root: [0, -.10, -.09], hips: [-4, -14, 0], spine: [-8, -16, 0], chest: [-10, -14, 0], arm: [-130, 0, 26], fore: [-30, 0, 0], head: [-6, 20, 0] }, 'out'],
      [.29, { root: [0, -.12, .20], hips: [8, 14, 0], spine: [14, 16, 0], chest: [12, 12, 0], head: [-26, -20, 0], arm: [-82, 0, 10], fore: [16, 0, 0], jaw: [30, 0, 0], cape1: [30, 0, 0], hair1: [20, 0, 0] }, 'out'],
      [.70, { root: [0, -.10, .16], hips: [6, 10, 0], spine: [10, 10, 0], chest: [10, 8, 0], head: [-20, -14, 0], arm: [-78, 0, 12], fore: [10, 0, 0], jaw: [18, 0, 0], cape1: [18, 0, 0] }, 's'],
    ] },
  },
};
/* 腰から下が蛇: 尾を左右にくねらせて進む(尾の骨は tail1..) */
MOTIONS.naga = {
  ...MOTIONS.biped,
  stance: { ...MOTIONS.biped.stance, root: [0, 0, 0], hips: [0, 0, 0], spine: [2, 0, 0], chest: [2, 0, 0], arm: [-10, 0, 0], fore: [-20, 0, 0] },
  run: { hips: [12, 0, 0], tail1: [-8, 0, 0], tail2: [-4, 0, 0], spine: [8, 0, 0], neck: [-10, 0, 0], head: [-10, 0, 0], arm: [30, 0, 0], fore: [-16, 0, 0], ear1: [-10, 0, 0] },
  gait: { stride: 0, lift: 0, bob: .02, sway: 7, width: 1, armSwing: 8, freq: [.9, 1.7], slither: 24 },
  downed: { root: [0, -.10, 0], spine: [30, 0, 0], chest: [26, 0, 0], neck: [20, 10, 0], arm: [-40, 0, 0] },
};
/* 1本足: 縮んではねる。まぶた(lid)がまばたきする */
MOTIONS.hopper = {
  stance: {}, run: { hips: [8, 0, 0], head: [6, 0, 0] },
  gait: { stride: 0, lift: 0, bob: 0, sway: 2, width: 1, armSwing: 0, freq: [1.5, 2.5], hop: .42 },
  downed: { root: [0, -.10, 0], hips: [0, 0, 60], lid: [60, 0, 0] },
  acts: {
    shot: { dur: .46, keys: [[.08, { root: [0, -.06, -.06], hips: [-12, 0, 0], spine: [-8, 0, 0], head: [-10, 0, 0], lid: [26, 0, 0] }, 'out'], [.24, { root: [0, .05, .14], hips: [12, 0, 0], spine: [10, 0, 0], head: [8, 0, 0], jaw: [10, 0, 0], lid: [-8, 0, 0] }, 'out'], [.5, { root: [0, 0, .07], hips: [7, 0, 0], head: [5, 0, 0] }, 's']] },
    burst: { dur: .62, hold: true, keys: [[.10, { root: [0, -.04, .08], hips: [12, 0, 0], head: [6, 0, 0], jaw: [10, 0, 0], lid: [-8, 0, 0] }, 'out'], [.32, { head: [6, 12, 0] }, 's'], [.54, { head: [6, -12, 0] }, 's'], [.76, { root: [0, -.03, .06], hips: [10, 0, 0], head: [5, 4, 0] }, 's']] },
    sp: { dur: 1.10, hold: true, keys: [[.15, { root: [0, -.12, -.10], hips: [-16, 0, 0], spine: [-12, 0, 0], head: [-16, 0, 0], lid: [50, 0, 0] }, 'out'], [.30, { root: [0, .18, .16], hips: [16, 0, 0], spine: [10, 0, 0], head: [6, -16, 0], jaw: [14, 0, 0], lid: [-10, 0, 0] }, 'back'], [.70, { root: [0, .02, .12], hips: [12, 0, 0], head: [6, 16, 0], jaw: [12, 0, 0], lid: [-8, 0, 0] }, 's']] },
    melee: { dur: .5, keys: [[.12, { hips: [-22, 0, 0], head: [-14, 0, 0] }, 'out'], [.32, { root: [0, .05, .26], hips: [30, 0, 0], head: [16, 0, 0], jaw: [12, 0, 0] }, 'out'], [.56, { hips: [12, 0, 0] }, 's']] },
    hurt: { dur: .34, keys: [[.16, { root: [0, 0, -.10], hips: [-18, 0, 8], head: [-14, 10, 0], lid: [60, 0, 0] }, 'out'], [.45, { hips: [-7, 0, 3], lid: [30, 0, 0] }, 's']] },
    dash: { dur: .4, keys: [[.16, { root: [0, .10, .20], hips: [30, 0, 0], head: [10, 0, 0] }, 'out'], [.6, { root: [0, .03, .08], hips: [14, 0, 0] }, 's']] },
    roar: { dur: 1.9, keys: [[.18, { root: [0, -.10, 0], head: [14, 0, 0], lid: [40, 0, 0] }, 's'], [.36, { root: [0, .10, 0], hips: [-10, 0, 0], head: [-12, 0, 0], jaw: [16, 0, 0], lid: [-10, 0, 0] }, 'back'], [.56, { head: [-12, 10, 0] }, 's'], [.76, { root: [0, .02, 0], hips: [-8, 0, 0], head: [-10, -10, 0], jaw: [14, 0, 0] }, 's']] },
    joy: { dur: 1.3, keys: [[.12, { root: [0, -.10, 0], lid: [40, 0, 0] }, 'out'], [.30, { root: [0, .28, 0], head: [0, 0, 14] }, 'out'], [.46, { root: [0, -.08, 0] }, 'in'], [.64, { root: [0, .24, 0], head: [0, 0, -14] }, 'out'], [.80, { root: [0, -.06, 0] }, 'in']] },
    love: { dur: 1.7, keys: [[.2, { hips: [0, 0, -12], head: [0, 0, -8], lid: [24, 0, 0] }, 's'], [.5, { hips: [0, 0, 12], head: [0, 0, 8], lid: [24, 0, 0] }, 's'], [.78, { hips: [0, 0, -9], head: [0, 0, -6], lid: [24, 0, 0] }, 's']] },
    sad: { dur: 2.2, keys: [[.3, { hips: [16, 0, 0], spine: [12, 0, 0], head: [20, 0, 0], lid: [44, 0, 0] }, 's'], [.78, { hips: [16, 0, 0], spine: [12, 0, 0], head: [20, 8, 0], lid: [48, 0, 0] }, 's']] },
    angry: { dur: 1.3, keys: [[.14, { root: [0, -.08, .04], hips: [14, 0, 0], lid: [30, 0, 0] }, 'out'], [.34, { hips: [14, 0, 0], head: [4, 14, 0], lid: [30, 0, 0] }, 's'], [.54, { head: [4, -14, 0] }, 's'], [.76, { root: [0, -.05, .04], hips: [12, 0, 0], lid: [28, 0, 0] }, 's']] },
  },
};
/* はう虫: 体の節を波打たせて進む。claw はあごの大きな牙 */
MOTIONS.crawler = {
  stance: {}, run: { chest: [-3, 0, 0], tail1: [6, 0, 0] },
  gait: { stride: 0, lift: 0, bob: .02, sway: 3, width: 1, armSwing: 0, freq: [1.1, 2.1], wave: 9 },
  downed: { root: [0, -.12, 0], hips: [0, 0, 16], head: [14, 0, 0] },
  acts: {
    shot: { dur: .5, keys: [[.08, { root: [0, .02, -.08], spine: [-4, 0, 0], chest: [-8, 0, 0], head: [-8, 0, 0], claw: [0, 24, 0] }, 'out'], [.25, { root: [0, 0, .16], chest: [4, 0, 0], head: [2, 0, 0], jaw: [22, 0, 0], claw: [0, -16, 0], tail2: [-16, 0, 0] }, 'out'], [.5, { root: [0, 0, .09], jaw: [14, 0, 0] }, 's']] },
    burst: { dur: .62, hold: true, keys: [[.10, { root: [0, 0, .08], chest: [-6, 0, 0], jaw: [22, 0, 0], claw: [0, 20, 0] }, 'out'], [.32, { head: [0, 8, 0], jaw: [14, 0, 0], claw: [0, -8, 0] }, 's'], [.54, { head: [0, -8, 0], jaw: [24, 0, 0], claw: [0, 20, 0] }, 's'], [.76, { root: [0, 0, .06], chest: [-5, 0, 0], jaw: [16, 0, 0] }, 's']] },
    sp: { dur: 1.15, hold: true, keys: [[.16, { root: [0, .06, -.14], spine: [-12, 0, 0], chest: [-22, 0, 0], head: [-14, 0, 0], jaw: [14, 0, 0], claw: [0, 34, 0] }, 'out'], [.30, { root: [0, -.02, .22], chest: [6, 0, 0], head: [2, 0, 0], jaw: [28, 0, 0], claw: [0, -20, 0], tail1: [-14, 0, 0], tail2: [-24, 0, 0] }, 'in'], [.72, { root: [0, 0, .14], chest: [2, 0, 0], jaw: [22, 0, 0], claw: [0, 12, 0], tail2: [-12, 0, 0] }, 's']] },
    melee: { dur: .5, keys: [[.12, { chest: [-14, 0, 0], claw: [0, 34, 0] }, 'out'], [.32, { root: [0, 0, .28], chest: [6, 0, 0], claw: [0, -24, 0], jaw: [10, 0, 0] }, 'out'], [.56, { claw: [0, -8, 0] }, 's']] },
    hurt: { dur: .34, keys: [[.16, { root: [0, -.03, -.12], chest: [-8, 6, 0], head: [-6, 8, 0], jaw: [16, 0, 0] }, 'out'], [.45, { chest: [-3, 3, 0] }, 's']] },
    dash: { dur: .4, keys: [[.16, { root: [0, -.04, .26], head: [-4, 0, 0], tail1: [12, 0, 0] }, 'out'], [.6, { root: [0, 0, .10] }, 's']] },
    roar: { dur: 1.9, keys: [[.18, { chest: [6, 0, 0], head: [6, 0, 0] }, 's'], [.36, { root: [0, .05, 0], spine: [-10, 0, 0], chest: [-20, 0, 0], head: [-10, 0, 0], jaw: [28, 0, 0], claw: [0, 32, 0] }, 'back'], [.56, { claw: [0, 18, 0] }, 's'], [.76, { root: [0, .04, 0], spine: [-9, 0, 0], chest: [-18, 0, 0], jaw: [24, 0, 0], claw: [0, 30, 0] }, 's']] },
    joy: { dur: 1.3, keys: [[.2, { spine: [-8, 0, 0], chest: [-14, 0, 6], jaw: [18, 0, 0], claw: [0, 20, 0] }, 'out'], [.4, { chest: [-4, 0, -6] }, 's'], [.6, { spine: [-8, 0, 0], chest: [-14, 0, 6], jaw: [18, 0, 0], claw: [0, 20, 0] }, 's'], [.8, { chest: [-4, 0, -4] }, 's']] },
    love: { dur: 1.7, keys: [[.25, { chest: [-6, 12, 0], head: [0, 8, 6], tail1: [0, 16, 0] }, 's'], [.5, { chest: [-6, -12, 0], head: [0, -8, -6], tail1: [0, -16, 0] }, 's'], [.78, { chest: [-5, 8, 0], tail1: [0, 12, 0] }, 's']] },
    sad: { dur: 2.2, keys: [[.3, { root: [0, -.06, 0], chest: [8, 0, 0], head: [12, 0, 0], tail1: [-8, 0, 0] }, 's'], [.78, { root: [0, -.06, 0], chest: [8, 0, 0], head: [12, 6, 0], tail1: [-8, 0, 0] }, 's']] },
    angry: { dur: 1.3, keys: [[.16, { root: [0, 0, .06], chest: [-6, 0, 0], claw: [0, 28, 0], jaw: [14, 0, 0] }, 'out'], [.36, { claw: [0, -14, 0] }, 's'], [.56, { claw: [0, 28, 0], jaw: [18, 0, 0] }, 's'], [.78, { root: [0, 0, .05], chest: [-5, 0, 0], claw: [0, -8, 0] }, 's']] },
  },
};
/* 草花: 根で歩き、茎の先の花(crest=中央 / ear=左右)と葉(arm・fore)が遅れて揺れる */
MOTIONS.plant = {
  stance: { arm: [0, 0, 4] }, run: { root: [0, -.02, 0], hips: [12, 0, 0], ear1: [-16, 0, 0], ear2: [-14, 0, 0], crest1: [-14, 0, 0], crest2: [-14, 0, 0], arm: [0, 14, 10] },
  gait: { stride: .22, lift: .12, bob: .045, sway: 8, width: .95, armSwing: 0, freq: [2, 3.4], order: { L:[0, 0], R:[.5, .5], fL:[.5, .5], fR:[0, 0] } },
  downed: { root: [0, -.10, 0], hips: [0, 0, 40], crest1: [40, 0, 0], ear1: [40, 0, 0] },
  acts: {
    shot: { dur: .5, keys: [[.08, { hips: [-12, 0, 0], crest1: [-26, 0, 0], ear1: [-24, 0, 0], arm: [0, 24, 10] }, 'out'], [.25, { root: [0, .03, .12], hips: [14, 0, 0], crest1: [34, 0, 0], crest2: [24, 0, 0], ear1: [26, 0, 0], ear2: [16, 0, 0], jaw: [14, 0, 0], arm: [0, -30, -10] }, 'out'], [.5, { hips: [8, 0, 0], crest1: [20, 0, 0], ear1: [16, 0, 0] }, 's']] },
    burst: { dur: .62, hold: true, keys: [[.10, { root: [0, 0, .08], hips: [12, 0, 0], crest1: [30, 0, 0], ear1: [24, 0, 0], jaw: [12, 0, 0] }, 'out'], [.32, { crest1: [22, 0, 10], ear1: [30, 0, 0] }, 's'], [.54, { crest1: [32, 0, -10], ear1: [18, 0, 0] }, 's'], [.76, { root: [0, 0, .06], hips: [10, 0, 0], crest1: [26, 0, 0], ear1: [22, 0, 0] }, 's']] },
    sp: { dur: 1.12, hold: true, keys: [[.15, { root: [0, -.08, -.06], hips: [-14, 0, 0], crest1: [-30, 0, 0], crest2: [-14, 0, 0], ear1: [-28, 0, -14], arm: [0, 34, 34], jaw: [6, 0, 0] }, 'out'], [.30, { root: [0, .10, .14], hips: [16, 0, 0], crest1: [40, 0, 0], crest2: [26, 0, 0], ear1: [34, 0, 16], ear2: [20, 0, 0], arm: [0, -44, -16], jaw: [18, 0, 0] }, 'back'], [.70, { root: [0, 0, .10], hips: [12, 0, 0], crest1: [30, 0, 0], ear1: [28, 0, 10], arm: [0, -20, 8], jaw: [14, 0, 0] }, 's']] },
    melee: { dur: .5, keys: [[.12, { hips: [0, -24, 0] }, 'out'], [.32, { root: [0, 0, .2], hips: [10, 30, 0], arm: [0, -30, 0] }, 'out'], [.56, { hips: [4, 12, 0] }, 's']] },
    hurt: { dur: .34, keys: [[.16, { root: [0, -.02, -.10], hips: [-16, 0, 6], crest1: [24, 0, 0], ear1: [22, 0, 0], jaw: [8, 0, 0] }, 'out'], [.45, { hips: [-6, 0, 2], crest1: [-10, 0, 0] }, 's']] },
    dash: { dur: .4, keys: [[.16, { root: [0, .03, .18], hips: [26, 0, 0], crest1: [-34, 0, 0], ear1: [-34, 0, 0], arm: [0, 40, 0] }, 'out'], [.6, { hips: [12, 0, 0], crest1: [-14, 0, 0], ear1: [-14, 0, 0] }, 's']] },
    roar: { dur: 1.9, keys: [[.18, { root: [0, -.06, 0], crest1: [26, 0, 0], ear1: [20, 0, -14], arm: [0, 0, -24] }, 's'], [.36, { root: [0, .05, 0], hips: [-8, 0, 0], crest1: [-14, 0, 0], ear1: [-8, 0, 16], arm: [0, 0, 30], jaw: [18, 0, 0] }, 'back'], [.56, { crest1: [-10, 0, 10] }, 's'], [.76, { root: [0, .02, 0], hips: [-6, 0, 0], crest1: [-10, 0, -10], ear1: [-6, 0, 12], arm: [0, 0, 26], jaw: [14, 0, 0] }, 's']] },
    joy: { dur: 1.3, keys: [[.12, { root: [0, -.06, 0], arm: [0, 0, -16] }, 'out'], [.30, { root: [0, .16, 0], arm: [0, 0, 34], ear1: [0, 0, 14], jaw: [14, 0, 0] }, 'out'], [.46, { root: [0, -.05, 0], arm: [0, 0, -14] }, 'in'], [.64, { root: [0, .14, 0], arm: [0, 0, 34], ear1: [0, 0, 14], jaw: [14, 0, 0] }, 'out'], [.80, { root: [0, -.03, 0] }, 'in']] },
    love: { dur: 1.7, keys: [[.2, { hips: [0, 0, -10], crest1: [0, 0, -14], ear1L: [0, 0, -12], ear1R: [0, 0, -12] }, 's'], [.5, { hips: [0, 0, 10], crest1: [0, 0, 14], ear1L: [0, 0, 12], ear1R: [0, 0, 12] }, 's'], [.78, { hips: [0, 0, -8], crest1: [0, 0, -10] }, 's']] },
    sad: { dur: 2.2, keys: [[.3, { hips: [10, 0, 0], crest1: [44, 0, 0], crest2: [40, 0, 0], ear1: [36, 0, -10], ear2: [36, 0, 0], arm: [0, 0, -30] }, 's'], [.78, { hips: [10, 0, 0], crest1: [44, 0, 6], crest2: [40, 0, 0], ear1: [36, 0, -10], ear2: [36, 0, 0], arm: [0, 0, -30] }, 's']] },
    angry: { dur: 1.3, keys: [[.14, { hips: [8, 0, 0], arm: [0, 0, 26], jaw: [10, 0, 0] }, 'out'], [.34, { hips: [8, 12, 0], crest1: [12, 0, 12] }, 's'], [.54, { hips: [8, -12, 0], crest1: [12, 0, -12] }, 's'], [.76, { hips: [6, 0, 0], arm: [0, 0, 20] }, 's']] },
  },
};

const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e0 = new THREE.Euler();
const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();

// 動作の表を、骨ごとの「時刻と値の列」へ並べ替えておく(毎コマの検索をなくす)
const tracks = new WeakMap();
function tracksOf(act){
  let t = tracks.get(act);
  if(t) return t;
  t = {};
  for(const [at, pose, ease] of act.keys)
    for(const b in pose) (t[b] || (t[b] = [[0, [0, 0, 0], 'l']])).push([at, pose[b], ease || 's']);
  for(const b in t) t[b].push([1, [0, 0, 0], 's']);
  tracks.set(act, t);
  return t;
}
function sample(tr, u, out){
  let i = 1;
  while(i < tr.length - 1 && u > tr[i][0]) i++;
  const a = tr[i-1], b = tr[i], k = EASE[b[2]](clamp((u - a[0]) / Math.max(1e-4, b[0] - a[0]), 0, 1));
  for(let c = 0; c < 3; c++) out[c] = a[1][c] + (b[1][c] - a[1][c])*k;
}

const c2w = (p)=> Math.cos(p*2);

export class MonsterRig {
  /* root: 骨の入った Object3D。type: 動きの型 */
  constructor(root, type, seed = 0){
    this.def = MOTIONS[type] || MOTIONS.biped_wing;
    this.root = root; this.bones = {}; this.rest = {}; this.pose = {};
    root.traverse(o=>{ if(o.isBone){ this.bones[o.name] = o; this.rest[o.name] = o.position.clone(); this.pose[o.name] = [0, 0, 0]; } });
    this.off = [0, 0, 0];
    this.t = seed*7.31 % 10; this.phase = seed*.37 % 1;
    this.run = 0; this.vx = 0; this.vz = 1; this.act = null; this.hurt = null;
    this.tail = Object.keys(this.bones).filter(b=> /^tail\d+$/.test(b)).sort();
    this.lag = this.tail.map(()=> ({ y:0, v:0 })); this.flap = { amp:0, ph:seed % 6.28 };
    // 脚。四つ足は前脚の骨に f が付く(fthighL など)。飛ぶ型は足を地面に置かない
    this.legs = this.def.fly ? [] : ['L', 'R', 'fL', 'fR'].map(n=> ({ s:n.slice(-1), f:n.length > 1 ? 'f' : '' })).filter(({ s, f })=> this.bones[f+'thigh'+s] && this.bones[f+'shin'+s] && this.bones[f+'foot'+s]).map(({ s, f })=>{
      const h = this.absRest(f+'thigh'+s), k = this.absRest(f+'shin'+s), a = this.absRest(f+'foot'+s);
      return { s, f, up:this.bones[f+'thigh'+s].parent, h, k, a, l1: h.distanceTo(k), l2: k.distanceTo(a), d1: k.clone().sub(h).normalize(), d2: a.clone().sub(k).normalize() };
    });
  }
  absRest(n){ const v = new THREE.Vector3(); let b = this.bones[n]; while(b && b.isBone){ v.add(this.rest[b.name]); b = b.parent; } return v; }

  /* 動作を始める。hold=続く秒数(技が出ている時間) */
  play(name, hold){
    const a = this.def.acts[name]; if(!a) return;
    const it = { a, name, t:0, dur: a.hold && hold ? clamp(hold, a.dur, a.dur*2.4) : a.dur };
    if(name === 'hurt') this.hurt = it; else this.act = it;
  }
  add(name, r, w){
    const p = this.pose;
    if(name === 'root'){ this.off[0] += r[0]*w; this.off[1] += r[1]*w; this.off[2] += r[2]*w; return; }
    if(p[name]){ p[name][0] += r[0]*w; p[name][1] += r[1]*w; p[name][2] += r[2]*w; return; }
    const L = p[name+'L'], R = p[name+'R'];
    if(L){ L[0] += r[0]*w; L[1] += r[1]*w; L[2] += r[2]*w; }
    if(R){ R[0] += r[0]*w; R[1] -= r[1]*w; R[2] -= r[2]*w; }
  }
  layer(it, w){
    const tr = tracksOf(it.a), u = it.t/it.dur, o = [0, 0, 0];
    for(const b in tr){ sample(tr[b], u, o); this.add(b, o, w); }
  }

  /* 1コマ進める。
     speed: 速さ(モデルの長さ/秒) / dir: 進む向き(体の正面が0、左が+。ラジアン) / turn: 体の回る速さ(ラジアン/秒) */
  update(dt, { speed = 0, dir = 0, turn = 0, downed = false } = {}){
    dt = Math.min(dt, .1);
    const D0 = this.def, g = D0.gait;
    this.t += dt;
    const k = 1 - Math.exp(-dt*11);
    this.run += (clamp(speed/6, 0, 1) - this.run)*k;
    this.vx += (Math.sin(dir) - this.vx)*k; this.vz += (Math.cos(dir) - this.vz)*k;
    const run = this.run, t = this.t;
    this.phase = (this.phase + dt*(run > .02 ? g.freq[0] + (g.freq[1] - g.freq[0])*run : 0)) % 1;
    const ph = this.phase*Math.PI*2;

    for(const b in this.pose){ const p = this.pose[b]; p[0] = p[1] = p[2] = 0; }
    this.off[0] = this.off[1] = this.off[2] = 0;
    for(const b in D0.stance) this.add(b, D0.stance[b], 1);
    const fwd = Math.max(0, this.vz);
    for(const b in D0.run) this.add(b, D0.run[b], run*(.35 + .65*fwd));

    // 息づかい・重心の移り変わり・見回し(止まっているほど大きい)
    const idle = 1 - run, br = Math.sin(t*2.1), sw = Math.sin(t*.83), lk = Math.sin(t*.47) + .5*Math.sin(t*1.13);
    this.off[0] += sw*.022*idle; this.off[1] += (br*.008 - .008)*idle;
    this.add('spine', [br*1.3, sw*1.5, 0], idle); this.add('chest', [-br*2.3, 0, -sw*1.2], .3 + .7*idle);
    this.add('neck', [br*1.4, lk*5, 0], idle); this.add('head', [-br*1.0, lk*5, sw*2], idle); this.add('jaw', [2 + 1.6*br, 0, 0], 1);
    this.add('arm', [br*1.6, 0, 1.2 + br*1.2], idle);

    if(D0.fly){ this.off[1] += Math.sin(t*1.7)*.03; this.add('thigh', [Math.sin(t*1.7 - .6)*5, 0, 0], 1); this.add('shin', [Math.sin(t*1.7 - 1.2)*6, 0, 0], 1); }
    if(g.gallop){ const s = Math.sin(ph + 1.1)*run; this.add('hips', [s*g.gallop, 0, 0], 1); this.add('spine', [-s*g.gallop*1.5, 0, 0], 1); this.add('chest', [-s*g.gallop*.6, 0, 0], 1); this.add('neck', [s*g.gallop*.8, 0, 0], 1); }

    if(g.hop){ const w = Math.min(1, run*2.2); this.off[1] += (Math.abs(Math.sin(ph*.5))*g.hop*(.4 + .6*run) - .05)*w; const q = Math.max(0, .35 - Math.abs(Math.sin(ph*.5)))*w; this.add('spine', [q*60, 0, 0], 1); this.add('head', [-q*50, 0, 0], 1); }
    if(g.wave) for(const [i, b] of ['chest', 'spine', 'hips', 'tail1', 'tail2'].entries()) this.add(b, [Math.sin(ph + i*1.25)*g.wave*(b === 'hips' ? .3 : 1)*run, Math.sin(ph*.5 + i*.9)*3*run, 0], 1);
    this.add('lid', [Math.max(0, 1 - Math.abs(t % 3.7 - .12)/.12)*78, 0, 0], 1);      // まばたき
    this.add('crest1', [br*3 + c2w(ph)*10*run, 0, sw*5*idle + Math.sin(ph)*7*run], 1); this.add('crest2', [Math.sin(t*2.1 - .8)*3, 0, Math.sin(t*.83 - .7)*5*idle + Math.sin(ph - .8)*7*run], 1);
    for(const [n, l] of [['skirt', .4], ['cape1', .5], ['cape2', 1.2], ['hair1', .5], ['hair2', 1.2]]) this.add(n, [Math.sin(ph*2 - l)*7*run + Math.sin(t*1.6 - l)*2.5, 0, Math.sin(ph - l)*5*run + Math.sin(t*.9 - l)*2], 1);

    // 走り: 1周期に2回沈む。腰と胸は逆へひねる
    const st = Math.sin(ph), c2 = Math.cos(ph*2);
    this.off[1] += c2*g.bob*run;
    this.add('hips', [c2*2, st*g.sway*1.5, -st*g.sway*.8], run); this.add('spine', [0, -st*g.sway*1.3, st*g.sway*.4], run);
    this.add('chest', [-c2*2.4, -st*g.sway*1.5, st*g.sway*.4], run); this.add('neck', [c2*1.8, st*g.sway*.8, 0], run); this.add('head', [-c2*1.4, st*g.sway*.6, 0], run);
    this.add('armL', [-st*g.armSwing, 0, 0], run); this.add('armR', [st*g.armSwing, 0, 0], run);
    this.add('foreL', [-Math.max(0, st)*16, 0, 0], run); this.add('foreR', [-Math.max(0, -st)*16, 0, 0], run);
    this.add('ear1', [c2*9, 0, 0], run); this.add('ear2', [Math.sin(ph*2 - .9)*13, 0, 0], run);
    this.add('ear1', [br*2, lk*3, sw*2], idle); this.add('ear2', [Math.sin(t*2.1 - .8)*3, 0, 0], idle);
    this.add('hips', [0, 0, clamp(-turn*3.2, -9, 9)], run);   // 曲がる側へ体を倒す

    for(const n of ['act', 'hurt']){
      const it = this[n]; if(!it) continue;
      it.t += dt;
      if(it.t >= it.dur) this[n] = null; else this.layer(it, n === 'hurt' && this.act ? .55 : 1);
    }

    // 羽ばたき: 付け根が先に動き、ひじ・指の順に遅れて付いてくる。打ち下ろしで開き、上げるときにすぼめる
    const fl = D0.flap;
    if(fl){
      const F = this.flap, bout = t % fl.every < fl.bout ? 1 : 0, an = this.act ? fl.act[this.act.name] : null;
      const want = downed ? 0 : an != null ? an : Math.max(idle*(fl.calm + (fl.idle - fl.calm)*bout), run*fl.run);
      F.amp += (want - F.amp)*(1 - Math.exp(-dt*7));
      F.ph = (F.ph + dt*Math.PI*2*(fl.hz[0] + (fl.hz[1] - fl.hz[0])*Math.min(1, F.amp))) % (Math.PI*2);
      const p = F.ph + .45*Math.cos(F.ph), A = F.amp, w = fl.wing || { y:8, a:28, a0:-16, b:13, b0:-4, c:14, c0:6 }, up = (l)=> Math.sin(p - l), rise = (l)=> Math.cos(p - l);
      this.add('wingA', [0, rise(0)*w.y, up(0)*w.a + w.a0], A); this.add('wingB', [0, rise(.7)*7, up(.7)*w.b + w.b0], A);
      this.add('wing1', [0, 0, up(1.3)*w.c + w.c0], A); this.add('wing2', [0, 0, up(1.4)*9 + 3], A); this.add('wing3', [0, 0, up(1.5)*6], A);
      this.add('wingA', [0, -16, 0], A*idle); this.add('wing1', [0, 0, 8], A*idle);      // 立っているときも、羽ばたく間は翼を広げる
      this.off[1] -= rise(.3)*(fl.bob || .022)*A; this.add('chest', [rise(.2)*2.2, 0, 0], A);
    }

    // 尻尾: 付け根の動きが先へ遅れて伝わる(ばね)
    let drive = clamp(turn, -9, 9)*-5 + st*-(g.slither || 7)*run + Math.sin(t*1.25)*5*idle;
    this.tail.forEach((b, i)=>{
      const s = this.lag[i], K = 90 - i*9;
      s.v += ((drive - s.y)*K - s.v*(9 - i*.5))*Math.min(dt, .033); s.y = clamp(s.y + s.v*Math.min(dt, .033), -42, 42);
      this.pose[b][1] += s.y; this.pose[b][0] += Math.sin(t*1.25 - i*.7)*2.2*idle + Math.sin(ph*2 - i*.8)*2.6*run;
      drive = s.y;
    });

    if(downed && D0.downed){ for(const b in D0.downed) this.add(b, D0.downed[b], 1); }
    else if(downed){ this.off[1] -= .46; this.add('hips', [44, 0, 0], 1); this.add('spine', [18, 0, 0], 1); this.add('neck', [22, 12, 0], 1); this.add('wingA', [0, 20, -34], 1); this.add('arm', [-50, 0, 10], 1); }

    // 骨へ反映
    for(const n in this.bones){
      const p = this.pose[n], b = this.bones[n];
      b.quaternion.setFromEuler(e0.set(p[0]*D, p[1]*D, p[2]*D, 'YXZ'));
    }
    const hips = this.bones.hips, hr = this.rest.hips;
    hips.position.set(hr.x + this.off[0], hr.y + this.off[1], hr.z + this.off[2]);
    this.solveLegs(run, downed);
  }

  /* 足を地面に置く。接地している間は体の動きと同じ速さで後ろへ流れ、離れたら前へ振り出す */
  solveLegs(run, downed){
    const g = this.def.gait;
    for(const L of this.legs){
      const o = g.order ? g.order[L.f + L.s] : null;      // 四つ足: [歩き, 全速] での足運びのずれ
      const u = (this.phase + (o ? o[0] + (o[1] - o[0])*run : L.s === 'L' ? 0 : .5)) % 1, duty = .62 - .24*run;
      let along, lift = 0, pitch = 0;
      if(u < duty){ const w = u/duty; along = .5 - w; pitch = w > .72 ? (w - .72)/.28*30 : 0; }
      else { const w = (u - duty)/(1 - duty), s = EASE.s(w); along = -.5 + s; lift = Math.sin(Math.PI*w)*(1 - .25*w); pitch = 30*(1 - w)*(1 - w) + 24*Math.sin(Math.PI*w) - 14*w*w*Math.sin(Math.PI*w); }
      const amp = g.stride*2*run*(.55 + .45*Math.max(0, this.vz));
      v0.set(L.a.x*(1 - (1 - g.width)*run) + this.vx*along*amp, L.a.y + lift*g.lift*Math.min(1, run*1.3), L.a.z + this.vz*along*amp + .02);
      if(downed) v0.z -= .25;
      // 腰から見た足首の行き先へ、膝を前(前脚のひじは後ろ)に向けて曲げる
      v1.copy(this.rest[L.f+'thigh'+L.s]); q2.identity();
      for(let b = L.up; b && b.isBone; b = b.parent){ v1.applyQuaternion(b.quaternion).add(b.position); q2.premultiply(b.quaternion); }
      v2.subVectors(v0, v1);
      const reach = (L.l1 + L.l2)*.995, d = clamp(v2.length(), Math.abs(L.l1 - L.l2)*1.05, reach); v2.normalize();
      const ca = clamp((L.l1*L.l1 + d*d - L.l2*L.l2)/(2*L.l1*d), -1, 1), sa = Math.sqrt(1 - ca*ca);
      v3.set(L.s === 'L' ? .22 : -.22, 0, L.f ? -1 : 1).addScaledVector(v2, -v3.dot(v2)).normalize();
      v4.copy(v2).multiplyScalar(ca).addScaledVector(v3, sa);                 // 太ももの向き
      const thigh = this.bones[L.f+'thigh'+L.s], shin = this.bones[L.f+'shin'+L.s], foot = this.bones[L.f+'foot'+L.s], toe = this.bones[L.f+'toe'+L.s];
      q0.setFromUnitVectors(L.d1, v4);                                        // 太ももの向き(全体から見た)
      thigh.quaternion.copy(q2).invert().multiply(q0);
      v3.copy(v1).addScaledVector(v2, d).sub(v1.addScaledVector(v4, L.l1)).normalize();
      q1.setFromUnitVectors(L.d2, v3);
      shin.quaternion.copy(q0).invert().multiply(q1);
      const fp = pitch*run*D;
      foot.quaternion.copy(q1).invert().multiply(q0.setFromEuler(e0.set(fp, 0, 0)));
      if(toe) toe.quaternion.setFromEuler(e0.set(-fp*.8, 0, 0));
    }
  }
}
