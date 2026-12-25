/* 並びの表どおりに仕上げる。 node cut.mjs <film> <jobs.json> <k> <K>(jobs の k番目から K おき) */
import fs from 'fs';
import path from 'path';
import { playwright, GL, WORK, TATE } from './env.mjs';
import { start } from './server.mjs';
const [film, file, k, K] = process.argv.slice(2), J = JSON.parse(fs.readFileSync(file)), { W, H, tate } = J;
const list = J.list.filter((x, i)=> i%K == k && !fs.existsSync(path.join(WORK, x.out)));
if(!list.length) process.exit(0);
const srv = await start(), b = await playwright().chromium.launch({ args:GL }), w = tate ? TATE.W : W, h = tate ? TATE.H : H;
const p = await b.newPage({ viewport:{ width:w, height:h } });
p.on('pageerror', e=> console.log('ERR', String(e).slice(0, 400)));
p.on('console', m=>{ if(m.type() === 'error' && !/404/.test(m.text())) console.log('C', m.text().slice(0, 300)); });
await p.goto(`${srv.url}/film/compose.html?film=${film}&w=${w}&h=${h}&sw=${W}&sh=${H}`); await p.waitForFunction('window.ready', null, { timeout:90000 });
let n = 0, miss = 0; const t = Date.now();
for(const x of list){
  if(!fs.existsSync(path.join(WORK, x.src + (x.cut.k === 'h' ? '.json' : '.jpg')))){ miss++; if(miss < 6) console.log('素材なし', x.src); continue; }
  const d = await p.evaluate(a=> cut(...a), [x.cut, x.f, '/work/' + x.src, .96]); const o = path.join(WORK, x.out);
  fs.writeFileSync(o + '.part', Buffer.from(d.split(',')[1], 'base64')); fs.renameSync(o + '.part', o); n++;
}
console.log(`仕上げ ${n}コマ ${((Date.now()-t)/1000/Math.max(1, n)).toFixed(2)}秒/コマ${miss ? ' 素材なし' + miss : ''}`);
await b.close(); process.exit(miss ? 1 : 0);
