/* 運営の検査(開発用・ゲームには読み込まない)。data.js を指定日の時計で評価し、
   シーズン・レイド・バナーの期限切れと、次の版の用意忘れを見つける。

   使い方:
     node tools/ops_check.mjs                    今日(日本時間)で検査
     node tools/ops_check.mjs --date 2026-12-26  その日になったつもりで検査
     node tools/ops_check.mjs --json             数字だけ出す
     node tools/ops_check.mjs --calendar         これからの予定を1枚の表で出す(空いている期間も)
   終了コード: 0=問題なし / 1=対応が要る(❌) / 2=data.js を評価できない

   ❌ = もう切れている・壊れている   ⚠ = 期限が近い(次の版を作り始める) */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const i = args.indexOf('--date');
const jst = new Date(Date.now() + 9*3600e3).toISOString().slice(0, 10);
const TODAY = i >= 0 ? args[i+1] : jst;
if(!/^\d{4}-\d{2}-\d{2}$/.test(TODAY || '')){ console.error('--date は YYYY-MM-DD'); process.exit(2); }

const PREPARE_DAYS = 10;   // 終わりまでこの日数を切ったら、次の版を用意し始める
const RAID_GAP_DAYS = 35;  // レイドの無い期間がこれを超えたら知らせる

/* 昼の12時にそろえた時計。data.js はローカル日付しか見ない */
const [y, m, d] = TODAY.split('-').map(Number);
const fixed = new Date(y, m-1, d, 12).getTime();
class FakeDate extends Date {
  constructor(...a){ if(a.length) super(...a); else super(fixed); }
  static now(){ return fixed; }
}
// DOM は「何を読んでも何かが返る」だけの身代わり
const stub = () => new Proxy(function(){}, {
  get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function*(){} : k === 'length' ? 0 : stub(),
  apply: () => stub(), construct: () => stub(), set: () => true,
});
const store = { getItem: () => null, setItem(){}, removeItem(){} };
const ctx = { Date: FakeDate, console: { log(){}, warn(){}, error(){} }, localStorage: store, sessionStorage: store,
  document: stub(), navigator: { userAgent: '' }, location: { search: '', href: '' }, Image: function(){ return {}; },
  setTimeout(){}, setInterval(){}, clearTimeout(){}, clearInterval(){}, requestAnimationFrame(){},
  addEventListener(){}, matchMedia: () => ({ matches: false, addEventListener(){} }), performance: { now: () => 0 },
  innerWidth: 800, innerHeight: 400, devicePixelRatio: 1, URLSearchParams, URL };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
let g;
try {
  vm.createContext(ctx);
  g = vm.runInContext(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8') + `
;({ SCHEDULE, ELEMENTS, MAPS, SEASON_EDITIONS, SEASON_EDITION, RAID_EDITIONS, RAID_EDITION, SSR_SKINS, SSR_SKIN_AURA, SEASON_MAX_TIER,
   open: raidOpenNow(), nextSeason: nextEditionOf(SEASON_EDITIONS), nextRaid: nextEditionOf(RAID_EDITIONS),
   banners: lobbyBannersNow(), pickup: RAID_GACHA_PICKUP_IDS.slice(), raidGacha: raidGachaSsrSkinIds(),
   gacha: gachaSsrSkinIds(), today: gachaPickupOfToday(), effect: RAID_EFFECT_SKINS })`, ctx, { filename: 'data.js' });
} catch(e){ console.error('data.js を評価できません:', e.stack.split('\n').slice(0, 4).join('\n')); process.exit(2); }

const day = s => { const [a, b, c] = s.split('-').map(Number); return Math.round(Date.UTC(a, b-1, c)/864e5); };
const now = day(TODAY), bad = [], warn = [], info = [];
const exists = f => fs.existsSync(path.join(ROOT, f));

const s = g.SEASON_EDITIONS[g.SEASON_EDITION], sLeft = day(s.endDate) - now;
info.push(`${s.label}: ${s.startDate}〜${s.endDate}(残り${sLeft}日) / 次 = ${g.nextSeason ? g.nextSeason.label + ' ' + g.nextSeason.startDate : 'なし'}`);
if(sLeft < 0) (g.nextSeason ? warn : bad).push(`${s.label}は${-sLeft}日前に終わっています${g.nextSeason ? '(次は登録済み)' : '。次の版がありません'}`);
else if(sLeft <= PREPARE_DAYS && !g.nextSeason) warn.push(`${s.label}はあと${sLeft}日。次のシーズンを用意してください`);

const r = g.RAID_EDITIONS[g.RAID_EDITION], rEnd = day(r.startDate) + r.durationDays - 1, rLeft = rEnd - now;
info.push(`レイド${r.label}「${r.boss.name}」: ${g.open ? `開催中(残り${rLeft}日)` : `終了から${-rLeft}日`} / 次 = ${g.nextRaid ? g.nextRaid.label + ' ' + g.nextRaid.startDate : 'なし'}`);
if(!g.nextRaid && -rLeft > RAID_GAP_DAYS) bad.push(`レイドが${-rLeft}日開かれておらず、次回もありません`);
else if(!g.nextRaid && -rLeft >= RAID_GAP_DAYS - PREPARE_DAYS) warn.push('次のレイドを用意してください');

for(const b of g.banners) if(b.open === 'raid' && !g.open) bad.push(`開催していないレイドの札が出ています: ${b.name}`);
if(!g.banners.length) bad.push('ロビーの札が1枚もありません');
for(const id of g.pickup) if(g.open && !g.raidGacha.includes(id)) bad.push(`レイドガチャのピックアップ ${id} が抽選対象にいません`);
for(const id of g.pickup) if(!g.effect[id]) warn.push(`レイドのピックアップ ${id} に特効がありません`);
for(const id of g.today.ids) if(!g.gacha.includes(id)) bad.push(`今日のピックアップ ${id} がガチャの抽選対象にいません`);

for(const [k, e] of Object.entries(g.SEASON_EDITIONS)) if(e.rewards.length !== g.SEASON_MAX_TIER) bad.push(`${k} の報酬が${e.rewards.length}段です`);
const used = [...Object.values(g.SEASON_EDITIONS).map(e => e.rewards.at(-1).skin), ...Object.values(g.RAID_EDITIONS).flatMap(e => [e.boss.skinId, e.totalTiers.at(-1).skin])];
for(const id of new Set(used.filter(Boolean))){
  const k = g.SSR_SKINS[id];
  if(!k){ bad.push(`報酬スキン ${id} が SSR_SKINS にありません`); continue; }
  if(!g.SSR_SKIN_AURA[id]) bad.push(`${id} のオーラがありません`);
  for(const f of [`monsters/${k.iconImg}.png`, `monsters/${k.playerImg}.png`]) if(!exists(f)) bad.push(`${f} がありません`);
}
for(const f of [r.keyImg, ...(r.gacha ? [r.gacha.promoImg] : []), ...g.banners.map(b => b.img)].filter(Boolean)) if(!exists(f)) bad.push(`${f} がありません`);

// 予定表(data.js の SCHEDULE)。書き間違いは❌、空きは知らせるだけ(空いても自動の中身で回る)
const S = g.SCHEDULE, addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n*864e5).toISOString().slice(0, 10);
for(const [w, c] of Object.entries(S.challenge)){
  if(new Date(w + 'T00:00:00Z').getUTCDay() !== 1) bad.push(`挑戦 ${w} は月曜ではありません`);
  if(!g.ELEMENTS[c.element] || !g.MAPS[c.mapKey]) bad.push(`挑戦 ${w} のモンスターかマップがありません`);
}
S.pickup.forEach((p, i) => {
  if(p.from > p.to) bad.push(`特集「${p.label}」の日付が逆です`);
  if(S.pickup.some((q, k) => k > i && q.from <= p.to && p.from <= q.to)) bad.push(`特集「${p.label}」の期間が重なっています`);
  for(const id of p.ids) if(!g.SSR_SKINS[id]) (p.from <= addDays(TODAY, PREPARE_DAYS) ? bad : warn).push(`特集「${p.label}」の ${id} がまだ登録されていません`);
  if(p.promoImg && !exists(p.promoImg)) bad.push(`${p.promoImg} がありません`);
});
for(const [id, d] of Object.entries(S.release)) if(!g.SSR_SKINS[id] && !g.ELEMENTS[id]) (d <= addDays(TODAY, PREPARE_DAYS) ? bad : warn).push(`${d} に出す ${id} がまだ登録されていません`);
const lastOf = a => a.sort().at(-1) || TODAY;
if(TODAY >= '2026-12-28' || args.includes('--calendar')){
  if(lastOf(Object.keys(S.challenge)) < addDays(TODAY, 30)) warn.push('毎週の挑戦の予定が30日先まで埋まっていません(埋めなくても自動の組み合わせで続きます)');
  if(lastOf(S.pickup.map(p => p.to)) < addDays(TODAY, 30)) warn.push('ガチャの特集の予定が30日先まで埋まっていません(無い日は曜日替わり)');
}
if(args.includes('--calendar')){
  const name = id => (g.SSR_SKINS[id] || g.ELEMENTS[id] || {}).name || (g.ELEMENTS[id] || {}).label || id;
  const ev = [
    ...Object.values(g.SEASON_EDITIONS).map(e => [e.startDate, e.endDate, `${e.label}(最終報酬 ${name(e.rewards.at(-1).skin)})`]),
    ...Object.values(g.RAID_EDITIONS).map(e => [e.startDate, addDays(e.startDate, e.durationDays - 1), `レイド${e.label}「${e.boss.name}」`]),
    ...S.pickup.map(p => [p.from, p.to, `ガチャ特集「${p.label}」 ${p.ids.map(name).join('・')}`]),
    ...Object.entries(S.release).map(([id, d]) => [d, d, `新登場 ${name(id)}`]),
    ...Object.entries(S.challenge).map(([w, c]) => [w, addDays(w, 6), `挑戦「${c.title}」 ${name(c.element)} / ${g.MAPS[c.mapKey].label}`]),
  ].filter(e => e[1] >= TODAY).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  console.log(`予定 ${TODAY} から`); for(const [a, b, t] of ev) console.log(`  ${a}${a === b ? '            ' : ' 〜 ' + b.slice(5) + '   '} ${t}`);
}
if(args.includes('--json')) console.log(JSON.stringify({ today: TODAY, season: g.SEASON_EDITION, raid: g.RAID_EDITION, raidOpen: g.open, bad, warn }));
else {
  console.log(`運営の検査 ${TODAY}\n` + info.map(t => '  ' + t).join('\n'));
  console.log('  ロビーの札: ' + g.banners.map(b => b.name).join(' / '));
  bad.forEach(t => console.log('❌ ' + t)); warn.forEach(t => console.log('⚠ ' + t));
  if(!bad.length && !warn.length) console.log('OK');
}
process.exit(bad.length ? 1 : 0);
