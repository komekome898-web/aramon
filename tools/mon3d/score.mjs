/* score.py の下請け: 3Dモデルを元絵と同じ向きで、背景なしの画像に描き出す。
   node tools/mon3d/score.mjs <出力フォルダ> <id,id,…>
   <id>_still.png = 正面±24度と背面±24度の立ち姿(1枚に横並び) / <id>_walk.png = 歩きの8コマ×前後 */
import fs from 'fs'; import path from 'path';
import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let pw = null; for(const base of [import.meta.url, '/opt/node22/lib/node_modules/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/']){ try { pw = createRequire(base)('playwright'); break; } catch {} }
if(!pw){ console.error('playwrightが見つかりません(npm i -g playwright)。'); process.exit(1); }
const [OUT, IDS] = process.argv.slice(2);
const MIME = { '.html':'text/html', '.js':'text/javascript', '.glb':'model/gltf-binary' };
// サーバーは立てず、ブラウザの読み込みをそのままファイルで返す(通信を禁じた場所でも動く)
const url = 'http://aramon.local';
const serve = (pg)=> pg.route(`${url}/**`, (r)=>{
  const f = path.resolve(ROOT, decodeURIComponent(new URL(r.request().url()).pathname).replace(/^\/+/, '') || 'index.html');
  if(!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status:404 });
  return r.fulfill({ status:200, contentType: MIME[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
});
const EXEC = process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium';
const br = await pw.chromium.launch({ executablePath: fs.existsSync(EXEC) ? EXEC : undefined, args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await br.newPage(), errs = []; await serve(pg); pg.on('pageerror', e=> errs.push(e.message));
fs.mkdirSync(OUT, { recursive:true });
const T8 = [...Array(8)].map((_, i)=> 1 + i*.08);
const still = [-24, -12, 0, 12, 24, 156, 168, 180, 192, 204].map(a=> [null, 0, [.1], 0, 0, a]);
const walk = [[null, 0, T8, 4, 0, 0], [null, 0, T8, 4, 0, 180]];
for(const id of IDS.split(',')) for(const [n, rows, q] of [['still', still, '&one=1&w=640&d=11'], ['walk', walk, '&w=240&d=11']]){
  await pg.goto(`${url}/tools/mon3d/viewer.html?m=${id}&bare=1&el=.08&y=1.2${q}&sheet=${encodeURIComponent(JSON.stringify(rows))}`);
  await pg.waitForFunction(()=> document.title === 'ok', null, { timeout:40000 });
  fs.writeFileSync(path.join(OUT, `${id}_${n}.png`), Buffer.from((await pg.evaluate(()=> document.getElementById('c').toDataURL('image/png'))).split(',')[1], 'base64'));
}
await br.close(); if(errs.length){ console.error(errs); process.exit(1); }
