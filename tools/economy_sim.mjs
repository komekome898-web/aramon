/* ダイヤとゴールドの収支の見積もり(開発用・ゲームには読み込まない)。
   実際の試合の記録(matchLogs。読むだけ)に、data.js の報酬の式と価格をそのまま当てて、
   「1日遊ぶと何が何回買えるか」を遊ぶ量ごとに出す。報酬や価格を変えたら前後で比べる。

   使い方:
     node tools/economy_sim.mjs                      今の data.js
     node tools/economy_sim.mjs --data /tmp/old.js   別の data.js(例: git show HEAD:data.js > /tmp/old.js)
     node tools/economy_sim.mjs --date 2026-12-26   その日になったつもりで(日付で切り替わる価格を見る)
     node tools/economy_sim.mjs --logs /tmp/logs.json  保存した記録を使う
   名前は集計の鍵にだけ使い、画面には出さない。

   入れていないもの: 遠征の当たり枠・累計ミッション・シーズンパス・レイドの到達報酬・記念配布
   (どれも一度きりか、月に数回のもの)。 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const opt = k => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i+1] : null; };
const stub = () => new Proxy(function(){}, {
  get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function*(){} : k === 'length' ? 0 : stub(),
  apply: () => stub(), construct: () => stub(), set: () => true,
});
const store = { getItem: () => null, setItem(){}, removeItem(){} };
const fixed = opt('--date') ? new Date(opt('--date') + 'T12:00:00').getTime() : Date.now();
class FakeDate extends Date {
  constructor(...a){ if(a.length) super(...a); else super(fixed); }
  static now(){ return fixed; }
}
const ctx = { Date: FakeDate, console: { log(){}, warn(){}, error(){} }, localStorage: store, sessionStorage: store,
  document: stub(), navigator: { userAgent: '' }, location: { search: '', href: '' }, Image: function(){ return {}; },
  setTimeout(){}, setInterval(){}, clearTimeout(){}, clearInterval(){}, requestAnimationFrame(){},
  addEventListener(){}, matchMedia: () => ({ matches: false, addEventListener(){} }), performance: { now: () => 0 },
  innerWidth: 800, innerHeight: 400, devicePixelRatio: 1, URLSearchParams, URL };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
const g = vm.runInContext(fs.readFileSync(opt('--data') || path.join(ROOT, 'data.js'), 'utf8') + `
;({ matchRewardBreakdown, awardMastermonExp, MASTERMON_LEVEL_CAP, MAPS, LOGIN_BONUS, DAILY_MISSIONS, SEASON1_MUTATORS,
   GACHA_COST_DIA_TEN, SHOP_ITEMS, RARITIES, GUARANTEED_SLOT_RATES, GACHA_SSR_CATALOG_AT })`, ctx, { filename: 'data.js' });

const file = opt('--logs');
const raw = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8'))
  : await (await fetch('https://aramon-ranking-default-rtdb.asia-southeast1.firebasedatabase.app/matchLogs.json')).json();
if(file && !fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(raw));

// 勝敗と撃破数が残っている記録だけを使う(古い記録には無い)
const days = new Map();
for(const v of Object.values(raw)){
  if(!v || !v.ts || !('win' in v)) continue;
  const key = v.name + '|' + new Date(v.ts + 9*3600e3).toISOString().slice(0, 10);
  if(!days.has(key)) days.set(key, []);
  days.get(key).push(v);
}
// 曜日の「報酬2倍」は、どの曜日に遊ぶかで大きく揺れるので平均で掛ける
const mut = g.SEASON1_MUTATORS.reduce((a, m) => a + (m.reward ? 2 : 1), 0) / g.SEASON1_MUTATORS.length;
const isReal = v => /リアル/.test(v.mapLabel || '');
const login = { gold:0, dia:0 };
g.LOGIN_BONUS.forEach(r => { if(r){ login.gold += (r.gold||0)/7; login.dia += (r.dia||0)/7; } });

// 探検(mode:'explore')は報酬の式が別なので、ここでは数えない
function dayIncome(ms){
  ms = ms.filter(v => v.mode !== 'explore');
  let gold = login.gold, dia = login.dia, cap = 0;
  const cnt = { play: ms.length, kill: 0, win: 0 };
  for(const v of ms){
    const raid = !!v.raid, multi = v.mode === 'multi';
    const bd = g.matchRewardBreakdown(raid
      ? { kind:'raid', damage: v.raidDamage||0, defeated: v.raidResult === 'defeated', isMulti: multi, mutMult: mut }
      : { kind:'br', kills: v.kills||0, isWin: !!v.win, isMulti: multi, realMap: isReal(v), mutMult: mut });
    gold += bd.gold; dia += bd.dia;
    if(!raid){ cnt.kill += v.kills||0; cnt.win += v.win ? 1 : 0;
      cap += g.awardMastermonExp({ level: g.MASTERMON_LEVEL_CAP }, { kills: v.kills||0, damage: v.dmg||0, survivalSec: v.sec||0,
        champion: !!v.win, xpMult: (multi ? 5 : 1) * mut }).goldGain; }
  }
  for(const m of g.DAILY_MISSIONS) if(cnt[m.track] >= m.target){ gold += m.reward.gold||0; dia += m.reward.dia||0; }
  return { n: ms.length, gold, dia, cap };
}
const all = [...days.values()].map(dayIncome);
const ssrPerTen = 9*g.RARITIES.SSR.rate/100 + g.GUARANTEED_SLOT_RATES.SSR/100;
const ticket = g.SHOP_ITEMS.find(x => x[0] === 'freeTrainTicket')[1];
const avg = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length;
console.log(`記録 ${all.length}日ぶん / 10連 💎${g.GACHA_COST_DIA_TEN} / 10連あたりSSR ${ssrPerTen.toFixed(2)}体 / トレーニングチケット 🪙${ticket}`);
for(const [label, lo, hi] of [['1〜2試合', 1, 2], ['3〜4試合', 3, 4], ['5〜9試合', 5, 9], ['10〜19試合', 10, 19], ['20試合以上', 20, 1e9]]){
  const a = all.filter(x => x.n >= lo && x.n <= hi);
  if(!a.length) continue;
  const dia = avg(a, 'dia'), gold = avg(a, 'gold'), cap = avg(a, 'cap'), tens = dia/g.GACHA_COST_DIA_TEN;
  console.log(`${label}(${a.length}日・平均${avg(a, 'n').toFixed(1)}試合): 💎${dia.toFixed(0)}/日 = 10連${tens.toFixed(1)}回 / SSRまで${(1/(tens*ssrPerTen)).toFixed(1)}日`
    + ` / カタログまで${(g.GACHA_SSR_CATALOG_AT/10/tens).toFixed(0)}日 | 🪙${gold.toFixed(0)}/日 = チケット${(gold/ticket).toFixed(1)}枚(Lv上限の子だけで遊ぶと+${(cap/ticket).toFixed(1)}枚)`);
}
