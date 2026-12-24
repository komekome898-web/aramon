/* 段位の規則の検査(開発用。ゲームには読み込まない)。
   使い方: node tools/rank_test.mjs
   本物の index.html を「シーズン2の日」と「シーズン3の日」で開き、段位の計算・盾・引き継ぎ・報酬・
   相手の鋭さを確かめる。**段位の数字(RANK_RULES / RANK_REWARDS / RANKS)を変えたら必ず通す。** */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.woff2':'font/woff2' };
const server = http.createServer((q, r)=>{
  const f = path.resolve(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if(f.endsWith('/sw.js') || !f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
await new Promise(r=> server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0;
const check = (name, got, want)=>{
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if(!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `\n    結果 ${JSON.stringify(got)}\n    正解 ${JSON.stringify(want)}`}`);
};
async function open(date, saved){
  const page = await browser.newPage({ viewport:{ width:844, height:390 } });
  await page.addInitScript(([date, saved])=>{
    const off = new Date(date + 'T12:00:00').getTime() - Date.now(), D = Date;
    window.Date = class extends D { constructor(...a){ a.length ? super(...a) : super(D.now() + off); } static now(){ return D.now() + off; } };
    localStorage.setItem('aramon_tutorial_v1', JSON.stringify({ state:'done' }));
    if(saved && !localStorage.getItem('aramon_rank_v1')) localStorage.setItem('aramon_rank_v1', JSON.stringify(saved));
  }, [date, saved]);
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil:'load' });
  await page.waitForFunction(()=> typeof rankOnMatchEnd === 'function' && typeof startGame === 'function');
  return page;
}
const S2 = { seasonId:'s2#2', rp:9999, best:'king', elem:{ ogre:9999 } };

// ---- 切り替わる前: 従来のまま ----
let p = await open('2026-12-25', S2);
check('12/25は従来の規則', await p.evaluate(()=> [RANK_V2, loadRank().rp, rankFee('king'), rankDivOf(1200), rankRpForMatch({ placement:1, total:30, kills:4, mode:'solo' })]), [false, 9999, 0, 0, 31]);
check('12/25は相手の強さが変わらない', await p.evaluate(()=> [matchBotThinkMult(), matchBotAimMult()]), [1, 1]);
await p.close();

// ---- シーズン3 ----
p = await open('2026-12-27', S2);
check('覇王は2つ下の白金IIIから始まる', await p.evaluate(()=>{ const r = loadRank(); return [RANK_V2, r.rp, rankLabel(r.rp), r.shield, r.best, r.from]; }), [true, 1500, '白金 III', 3, 'king', 'king']);
check('区分の境目', await p.evaluate(()=> [0, 33, 34, 67, 99, 100, 1000, 1166, 1167, 1334, 1499, 3000, 5000].map(rankLabel)),
  ['見習い III','見習い III','見習い II','見習い I','見習い I','石 III','金 III','金 III','金 II','金 I','金 I','覇王','覇王']);
check('次までの点は必ず次の区分に届く', await p.evaluate(()=>{ for(let v = 0; v < 3000; v++){ const q = rankProgress(v); if(rankLabel(v + q.nextNeed) !== q.nextLabel || rankLabel(v + q.nextNeed - 1) === q.nextLabel || q.pct < 0 || q.pct >= 1) return v; } return 'ok'; }), 'ok');
const set = (o)=> p.evaluate(o=>{ localStorage.setItem('aramon_rank_v1', JSON.stringify(Object.assign({ seasonId:seasonStateKey(), rp:0, best:'novice', elem:{}, shield:3, got:{} }, o))); }, o);
const add = (n)=> p.evaluate(n=>{ const r = addRankRp(n, 'suezo'); return [r.delta, r.after.label, r.promoted, r.demoted, r.divUp, r.shieldUsed, r.shield]; }, n);
await set({ rp:610 });
check('銀の1位(ソロ・4撃破) = (60+12-12)×0.5', await p.evaluate(()=> rankRpDetail({ placement:1, total:30, kills:4, mode:'solo' }).total), 30);
check('銀の最下位(ソロ) = -12×0.5', await p.evaluate(()=> rankRpDetail({ placement:30, total:30, kills:0, mode:'solo' }).total), -6);
check('1枚目の盾で踏みとどまる', await add(-30), [-10, '銀 III', false, false, false, true, 2]);
check('2枚目', await add(-30), [0, '銀 III', false, false, false, true, 1]);
check('3枚目', await add(-30), [0, '銀 III', false, false, false, true, 0]);
check('盾が無ければ銅Iへ落ち、盾が戻る', await add(-30), [-30, '銅 I', false, true, false, false, 3]);
check('上がれば昇格', await add(40), [40, '銀 III', true, false, false, false, 3]);
await set({ rp:1160 });
check('区分だけの昇格', await add(10), [10, '金 II', false, false, true, false, 3]);
await set({ rp:0 });
check('見習いは減らない', await p.evaluate(()=> rankRpDetail({ placement:30, total:30, kills:0, mode:'multi' }).total), 0);
check('レイドの討伐は上の段位ほど少なく、マイナスにならない', await p.evaluate(()=> ['novice','silver','gold','plat','dia','king'].map(id=> rankRpDetail({ mode:'raid', raidClear:true, rp:RANKS.find(r=>r.id===id).rp }).total)), [30, 24, 18, 12, 6, 0]);
check('報酬は届いた段位まで1回だけ', await p.evaluate(()=>{
  localStorage.setItem('aramon_rank_v1', JSON.stringify({ seasonId:seasonStateKey(), rp:620, best:'silver', elem:{}, got:{} }));
  const a = loadWallet(), one = rankClaimRewards().map(x=>x.id), b = loadWallet(), two = rankClaimRewards().length;
  return [one, b.gold - a.gold, b.dia - a.dia, two];
}), [['stone','bronze','silver'], 4500, 120, 0]);
check('報酬のアイテムが全部実在する', await p.evaluate(()=> Object.values(RANK_REWARDS).flat().every(r=> !r.item || rewardItemList(r).length === 1)), true);
check('称号は届いた段位まで', await p.evaluate(()=>{
  localStorage.setItem('aramon_rank_v1', JSON.stringify({ seasonId:seasonStateKey(), rp:1600, best:'plat', elem:{}, got:{} }));
  checkTitleUnlocks(); const t = loadTitles().unlocked; return ['gold','plat','dia','king'].map(k=> !!t['rk3_' + k]);
}), [true, true, false, false]);
const bot = await p.evaluate(()=> ['novice','bronze','gold','king'].map(id=>{
  localStorage.setItem('aramon_rank_v1', JSON.stringify({ seasonId:seasonStateKey(), rp:RANKS.find(r=>r.id===id).rp, best:id, elem:{}, got:{} }));
  rankBotCache.at = 0; return [matchBotThinkMult(), matchBotAimMult(), matchBotLead({})];
}));
check('段位が上がるほど相手が鋭い', bot, [[1.35,1.5,0],[1,1,0],[0.84,0.75,0.45],[0.6,0.3,0.9]]);
check('動く先を読むのは段位の相手だけ(自分・ほかの人は読まない)', await p.evaluate(()=>{
  const r = Math.random; Math.random = ()=> 0;   // 必ず読むほうを引く
  const t = { x:500, y:0, z:0, velX:0, velY:200 }, mv = {}, a = { x:0, y:0 };
  const out = [botLeadTarget(a, t, mv, 1000).y, botLeadTarget({ ...a, isPlayer:true }, t, mv, 1000).y, botLeadTarget({ ...a, isRemoteHuman:true }, t, mv, 1000).y];
  Math.random = r; return out;
}), [100, 0, 0]);
check('「やさしい」と練習試合には段位の強さを掛けない', await p.evaluate(()=>{
  setMatchDifficulty('easy'); const a = matchBotAimMult(); setMatchDifficulty('normal');
  game.tutorialMatch = true; const b = matchBotAimMult(); game.tutorialMatch = false; return [a, b];
}), [1, 1]);
check('チーム戦の母数はチームの数', await p.evaluate(()=>{
  const e = entities.slice(), f = isTeamMatch; entities.length = 0;
  for(let i = 0; i < 60; i++) entities.push({ teamId: Math.floor(i / 3) });
  window.isTeamMatch = ()=> true; const n = rankFieldSize(); window.isTeamMatch = f; entities.length = 0; entities.push(...e); return n;
}), 20);
await p.close();
await browser.close(); server.close();
console.log(bad ? `\n${bad}件が違います` : '\n全部OK');
process.exit(bad ? 1 : 0);
