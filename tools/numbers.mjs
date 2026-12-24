/* 運営の数字(開発用・ゲームには読み込まない)。試合の記録を読むだけで、名前は出力しない。

     node tools/numbers.mjs                 今週と先週の比較(人・新しい人・戻った人・遊び方・挑戦)
     node tools/numbers.mjs --weeks 6       週ごとの表を長く出す
     node tools/numbers.mjs --anomaly       見回り用。直近に異常があれば1行ずつ出して終了コード1
     node tools/numbers.mjs --json          数字だけ

   週は月曜0時(日本時間)始まり。
   新しい人 = その週に初めて記録が付いた名前 / 戻った人 = 前の記録から14日以上あいて遊んだ名前。
   名前を入れていない人は全員「名無し」になり見分けられないので、人数には入れず試合数だけ数える。 */
const DB = 'https://aramon-ranking-default-rtdb.asia-southeast1.firebasedatabase.app/';
const argv = process.argv.slice(2), has = n => argv.includes('--' + n);
const WEEKS = +(argv[argv.indexOf('--weeks') + 1] || 0) || 2;
const DAY = 864e5, JST = 9 * 36e5, NONAME = '名無しのモンスター';

async function read(path){
  for(let i = 0; ; i++){
    try{
      const r = await fetch(DB + path);
      if(!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    }catch(e){ if(i >= 2) throw e; await new Promise(f => setTimeout(f, 3000 * (i + 1))); }
  }
}
const weekOf = t => { const d = new Date(t + JST); return new Date(d - ((d.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10); };
const kind = r => r.ch ? '毎週の挑戦' : r.mode === 'explore' ? '探検' : r.raid ? 'レイド' : r.mode === 'team' ? 'チーム' : r.mode === 'multi' ? 'マルチ' : 'ソロ';
const median = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : null;

let logs;
try{ logs = Object.values(await read('matchLogs.json') || {}).filter(r => r && r.ts).sort((a, b) => a.ts - b.ts); }
catch(e){ console.log('❌ 試合の記録を読めませんでした: ' + e.message); process.exit(1); }

const now = Date.now();
if(has('anomaly')){
  const out = [], recent = logs.filter(r => now - r.ts < 7 * DAY), before = logs.filter(r => now - r.ts >= 7 * DAY && now - r.ts < 28 * DAY);
  const day = logs.filter(r => now - r.ts < DAY);
  // 遊ぶ人が居たのに記録が止まった(3週間で週7試合以上あったのに、直近7日が0)
  if(!recent.length && before.length >= 21) out.push(`7日間、試合の記録が1件もありません(その前の3週間は${before.length}件)`);
  // すぐ終わる試合が増えた(中断も含むので、割合と件数の両方で見る)
  const short = day.filter(r => r.sec < 10 && r.mode !== 'explore').length;
  if(short >= 5 && short / day.length > 0.3) out.push(`10秒未満で終わった試合が24時間で${short}件(${Math.round(short / day.length * 100)}%)`);
  // 遊んだ人の端末で出たエラー。err は1試合の間に出た件数、em は最初の1件の文
  const err = day.filter(r => r.err);
  if(err.length >= 3 || (err.length && err.length / day.length > 0.2)){
    const by = {}; for(const r of err) by[r.em || '?'] = (by[r.em || '?'] || 0) + 1;
    out.push(`エラーの出た試合が24時間で${err.length}件(全${day.length}件): ` + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m, n]) => `${m} ×${n}`).join(' / '));
  }
  out.forEach(t => console.log('❌ ' + t));
  if(!out.length) console.log(`記録は異常なし(24時間で${day.length}試合、7日で${recent.length}試合)`);
  process.exit(out.length ? 1 : 0);
}

const last = {}, weeks = {};
for(const r of logs){
  const w = weekOf(r.ts), W = weeks[w] || (weeks[w] = { matches:0, noname:0, people:new Set(), fresh:new Set(), back:new Set(), kinds:{}, days:{}, sec:[], link:0 });
  W.matches++; W.kinds[kind(r)] = (W.kinds[kind(r)] || 0) + 1;
  if(r.sec > 0) W.sec.push(r.sec);
  if(r.via === 'link') W.link++;
  if(!r.name || r.name === NONAME){ W.noname++; continue; }
  if(!last[r.name]) W.fresh.add(r.name); else if(r.ts - last[r.name] >= 14 * DAY) W.back.add(r.name);
  last[r.name] = r.ts; W.people.add(r.name);
  (W.days[r.name] = W.days[r.name] || new Set()).add(Math.floor((r.ts + JST) / DAY));
}
const rows = [];
for(let i = WEEKS - 1; i >= 0; i--){
  const w = weekOf(now - i * 7 * DAY), W = weeks[w];
  let ch = 0; try{ ch = Object.keys(await read(`raids/ch_${w}/players.json?shallow=true`) || {}).length; }catch(e){ ch = null; }
  const prev = weeks[weekOf(now - (i + 1) * 7 * DAY)];
  rows.push({ week:w, matches:W ? W.matches : 0, noname:W ? W.noname : 0, people:W ? W.people.size : 0, fresh:W ? W.fresh.size : 0, back:W ? W.back.size : 0,
    stay: prev && prev.people.size ? [...prev.people].filter(n => W && W.people.has(n)).length + '/' + prev.people.size : '—',
    days: W && W.people.size ? +(Object.values(W.days).reduce((a, s) => a + s.size, 0) / W.people.size).toFixed(1) : 0,
    sec: W ? median(W.sec) : null, challenge:ch, link:W ? W.link : 0, kinds:W ? W.kinds : {} });
}
if(has('json')) console.log(JSON.stringify(rows));
else {
  console.log('| 週 | 試合 | うち名無し | 人 | 新しい人 | 戻った人 | 前週から続けた人 | 1人あたり日数 | 試合の長さ(中央) | 挑戦の参加 | リンクから |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  for(const r of rows) console.log(`| ${r.week} | ${r.matches} | ${r.noname} | ${r.people} | ${r.fresh} | ${r.back} | ${r.stay} | ${r.days} | ${r.sec == null ? '—' : r.sec + '秒'} | ${r.challenge ?? '?'}人 | ${r.link} |`);
  const L = rows.at(-1);
  console.log(`\n今週の遊び方: ${Object.entries(L.kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}${n}`).join(' / ') || 'まだ無し'}`);
}
