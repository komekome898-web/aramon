/* 探検のやり込みに何時間かかるかを、data.js の本物の表で見積もる(開発用)。
     node tools/explore_sim.mjs [人数=300]
   仮定: 1回 = 移動60秒+戦い(体力÷与ダメ/秒)+帰り25秒+ロビー20秒。与ダメは装備の段で 34→110(playtest の実測に合わせた)。
   成功率は 9割。いちばん上の★の依頼を回し、足りない素材の主を選び、証は宝珠にあてる */
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), store = {};
const ctx = { console, Math, Date, JSON, window:{}, document:{ createElement:()=>({ getContext:()=>null, style:{} }), getElementById:()=>null }, Image:class{}, navigator:{ userAgent:'' },
  localStorage:{ getItem:(k)=> store[k] ?? null, setItem:(k, v)=>{ store[k] = String(v); }, removeItem:(k)=>{ delete store[k]; } }, setTimeout:()=>0, performance, location:{ search:'' }, clamp:(v, a, b)=> Math.max(a, Math.min(b, v)), randInt:(a, b)=> a + Math.floor(Math.random()*(b - a + 1)), rand:(a, b)=> a + Math.random()*(b - a) };
ctx.window = ctx; vm.createContext(ctx);
const src = fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'explore_hunt.js'), 'utf8').replace(/let exploreHuntPick/, 'var exploreHuntPick');
vm.runInContext(src + `\n;var SIM = (${(function(N){
  const keys = Object.keys(EXPLORE_GEAR).filter(k=> !EXPLORE_GEAR[k].root), out = [];
  for(let n = 0; n < N; n++){
    const h = { pts:0, tokens:0, clr:{}, book:{} }, st = {}, lv = {}, mark = {}; let sec = 0, runs = 0, gold = 0, spent = 0;
    const add = (k, c)=>{ st[k] = (st[k] || 0) + c; }, hit = (k)=>{ if(mark[k] == null) mark[k] = sec/3600; };
    const costOf = (k)=> lv[k] ? exploreGearLvCost(k, lv[k]) : { mats:EXPLORE_GEAR[k].mats, gold:0 };
    while(runs < 3000){
      const ar = exploreArOf(h), open = EXPLORE_QUESTS.filter(q=> q.bosses && exploreQuestUsable(q, h));
      const up = open.find(q=> q.kind === 'up' && !h.clr[q.id]);
      const top = Math.max(...open.map(q=> q.star));
      const need = {}; for(const k of keys){ const c = costOf(k); if(c) for(const m in c.mats) if((st[m] || 0) < c.mats[m]) need[m] = 1; }
      const val = (q)=> q.bosses.reduce((s, b)=>{ const M = EXPLORE_BOSS_MATS[b], S = EXPLORE_STARS[q.star]; return s + (need[M[S.band]] ? 1 : 0) + (S.gem && need[M.gem] ? .5 : 0); }, 0)/Math.pow(q.bosses.length, .8) + (h.clr[q.id] ? 0 : .3) + q.star*.03;
      const q = up || open.filter(x=> x.star >= Math.min(top, 9) - 2 || need[EXPLORE_BOSS_MATS[x.bosses[0]].low] && x.star <= 3 && Math.random() < .5).sort((a, b)=> val(b) - val(a))[0];
      const S = EXPLORE_STARS[q.star], avg = Object.values(lv).sort((a, b)=> b - a).slice(0, 4).reduce((a, b)=> a + b, 0)/4, dps = 34 + avg*7.6;
      const ok = Math.random() < .9, hp = q.bosses.reduce((s, b)=> s + EXPLORE_BOSSES.find(x=> x.id === b).hp, 0)*S.hp*EXPLORE_MULTI_HP[q.bosses.length];
      sec += (60*q.bosses.length + hp/dps)*(ok ? 1 : .7) + 45; runs++;
      if(ok){
        h.clr[q.id] = 1; h.pts += S.ap*q.bosses.length; h.tokens += S.token*q.bosses.length; gold += EXPLORE_QUEST_GOLD_K*q.star*q.bosses.length + 80;
        for(const b of q.bosses) for(const kind of ['kill', 'break']) if(kind === 'kill' || Math.random() < .7) for(const d of exploreRollDropTable(exploreHuntTable(b, q.star, kind))) add(d.key, d.n);
      }
      for(const z of ['meadow_fiber', 'frost_shard', 'volcano_ore', 'jungle_vine']) add(z, randInt(1, 3));
      for(const b in EXPLORE_BOSS_MATS){ const g = EXPLORE_BOSS_MATS[b].gem; if(need[g] && !(st[g] > 0) && h.tokens >= EXPLORE_TOKEN_COST.gem && exploreTokenOpen('gem', h)){ h.tokens -= EXPLORE_TOKEN_COST.gem; add(g, 1); } }
      for(let go = 1; go;){ go = 0; for(const k of keys.sort((a, b)=> (lv[b] || 0) - (lv[a] || 0))){ const c = costOf(k); if(c && gold - spent >= c.gold && Object.keys(c.mats).every(m=> (st[m] || 0) >= c.mats[m]) && (lv[k] || !EXPLORE_GEAR[k].from || true)){ for(const m in c.mats) st[m] -= c.mats[m]; spent += c.gold; lv[k] = (lv[k] || 0) + 1; hit('はじめて作る'); if(lv[k] === 2) hit('はじめての強化'); if(lv[k] === 10) hit('はじめてのLv10'); go = 1; } } }
      const a = exploreArOf(h).ar; for(const x of [3, 6, 10, 20, 30, 50]) if(a >= x) hit('AR' + x); if(exploreStarOpen(4, h)) hit('上位'); if(exploreStarOpen(7, h)) hit('極位');
      if(keys.filter(k=> lv[k] >= 10).length >= 4) hit('4か所Lv10');
      if(keys.every(k=> lv[k] >= exploreGearLvMax(k))){ hit('全部'); break; }
    }
    mark['回数'] = runs; mark['ゴールド使用'] = spent; mark['ゴールド収入'] = gold; mark['最後のAR'] = exploreArOf(h).ar; out.push(mark);
  }
  return out;
}).toString()});`, ctx);
const r = ctx.SIM(+process.argv[2] || 300), keys = [...new Set(r.flatMap(x=> Object.keys(x)))];
const q = (k, p)=>{ const v = r.map(x=> x[k]).filter(x=> x != null).sort((a, b)=> a - b); return v[Math.floor(v.length*p)] ?? NaN; };
for(const [k] of keys.map(k=> [k, q(k, .5)]).sort((a, b)=> a[1] - b[1])) console.log(k.padEnd(10, '　'), [.1, .5, .9].map(p=> q(k, p).toFixed(1)).join(' / '), `(${r.filter(x=> x[k] != null).length}人)`);
