/* 全員botの対戦を早送りで何試合も回し、種族ごとの強さ(順位・与えたダメージ)を並べる(開発用。ゲームには読み込まない)。
   対人戦の決まりを変えたとき、特定の種族だけ強く/弱くなっていないかを前後で比べる。

   使い方: node tools/duel_sim.mjs --n 12                      … いまの決まり
           node tools/duel_sim.mjs --n 12 --set '{"on":false}'  … READ_RULE を差し替えて比べる
           node tools/duel_sim.mjs --n 12 --out /tmp/a.json     … 数字を残す(--compare a.json b.json で差を出す)
           node tools/duel_sim.mjs --el aqua --n 12     … 3体に1体をその種族にして、少ない試合数で確かめる
   絵は描かない。**手触りはわからない。強さの偏りだけを見る。** */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2), opt = (n, d)=>{ const i = argv.indexOf('--' + n); return i >= 0 ? argv[i+1] : d; };
const sum = (fs_)=>{ const o = {}; for(const f of fs_) for(const [k, v] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')))){ const t = o[k] = o[k] || { n:0, place:0, dmg:0, t3:0, kills:0 }; for(const q in t) t[q] += v[q]; } return o; };
if(argv[0] === '--compare'){
  const [a, b] = [argv[1], argv[2]].map(s=> sum(s.split(',')));   // カンマ区切りで足し合わせる
  console.log('種族        体数      平均順位 前→後        与ダメ 前→後         tier3与ダメ 前→後');
  for(const k of Object.keys(a).sort((x, y)=> b[x].dmg/b[x].n/(a[x].dmg/a[x].n) - b[y].dmg/b[y].n/(a[y].dmg/a[y].n))){
    const A = a[k], B = b[k], r = (q)=> `${(A[q]/A.n).toFixed(0)}→${(B[q]/B.n).toFixed(0)} (${((B[q]/B.n)/(A[q]/A.n)*100 - 100).toFixed(0)}%)`;
    console.log(k.padEnd(10), String(A.n + '/' + B.n).padEnd(8), `${(A.place/A.n).toFixed(1)}→${(B.place/B.n).toFixed(1)}`.padEnd(16), r('dmg').padEnd(20), r('t3'));
  }
  process.exit(0);
}
let chromium; try{ ({ chromium } = await import('playwright')); }catch{ ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg' };
const server = http.createServer((q, r)=>{
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(ROOT) || f.endsWith('sw.js') || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type':MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise(r=> server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args:['--mute-audio'] });
try{
  const page = await browser.newPage({ viewport:{ width:844, height:390 } });
  page.on('pageerror', e=> console.log('✗', e.message));
  await page.route(/gstatic\.com\/firebasejs|firebasedatabase\.app|identitytoolkit/, r=> r.abort());
  await page.addInitScript(()=> localStorage.setItem('aramon_tutorial_v1', '{"state":"done"}'));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction(()=>{ const t = document.getElementById('titleTapStart'); return t && !t.classList.contains('hidden'); }, null, { timeout:40000 });
  const out = {}, t0 = Date.now(), N = +opt('n', 12), LIMIT = +opt('sec', 75)*1000;
  let done = 0;
  while(done < N && Date.now() - t0 < LIMIT){
    const r = await page.evaluate(({ set, el })=>{
      Object.assign(READ_RULE, set);
      window.requestAnimationFrame = ()=> 0;   // 絵は描かない
      const S = defaultLocalStats(); S.solo.totalMatches = 99; saveLocalStats(S);
      if(!window.__t3){ window.__t3 = 1; const o = applyDamage; applyDamage = function(t, d, s, op){ const b = s ? s.damageDealt : 0; o.apply(this, arguments); if(s && (s.moveTierSelected||1) === 3) s.__t3 = (s.__t3||0) + s.damageDealt - b; }; playSe = ()=>{}; }
      game.selectedElement = Object.keys(ELEMENTS)[Math.floor(Math.random()*Object.keys(ELEMENTS).length)];
      game.selectedMap = 'wild';
      startGame({});
      if(el) entities.forEach((e, i)=>{ if(i % 3 === 0){ const n = createMonster(el, false, e.name, { spawnPoint:{ x:e.x, y:e.y } }); entities[i] = n; if(e === player) player = n; } });
      player.isPlayer = false; game.started = true; game.over = false;
      if(typeof introState !== 'undefined') introState.active = false;
      const all = entities.slice();
      for(let i = 0; i < 20*600 && all.filter(e=> e.alive).length > 1; i++) update(1/20);
      const live = all.filter(e=> e.alive); live.forEach(e=>{ e.placement = 1; });
      const res = { t:matchTime, live:live.length, rows:all.map(e=> [e.element, e.placement||0, e.damageDealt, e.__t3||0, e.kills]) };
      game.over = true; return res;
    }, { set:JSON.parse(opt('set', '{}')), el:opt('el', null) });
    for(const [k, p, d, t3, ki] of r.rows){ const o = out[k] = out[k] || { n:0, place:0, dmg:0, t3:0, kills:0 }; o.n++; o.place += p; o.dmg += d; o.t3 += t3; o.kills += ki; }
    done++;
    if(done === 1) console.log(`1試合 ${((Date.now()-t0)/1000).toFixed(1)}秒 / 試合の長さ ${r.t.toFixed(0)}秒 / 残り${r.live}体`);
  }
  console.log(`${done}試合`);
  if(opt('out', '')) fs.writeFileSync(opt('out', ''), JSON.stringify(out));
  else for(const [k, o] of Object.entries(out).sort((a, b)=> a[1].place/a[1].n - b[1].place/b[1].n)) console.log(k.padEnd(10), String(o.n).padEnd(4), '順位', (o.place/o.n).toFixed(1), ' 与ダメ', (o.dmg/o.n).toFixed(0), ' tier3', (o.t3/o.n).toFixed(0));
}finally{ await browser.close(); server.close(); }
