/* 「毎週の挑戦」のリンクに出る絵(images/ogp_challenge.jpg 1200×630)を焼く開発用ツール。
     node tools/ogp_challenge.mjs [出力先]
     node tools/ogp_challenge.mjs --quest     探検の招待のリンク(q.html)に出る絵 images/ogp_quest.jpg
   モンスターはゲームと同じ立体を撮って並べる。週が替わっても使えるよう、点数や週の中身は書かない。 */
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), QUEST = process.argv.includes('--quest'), OUT = process.argv.slice(2).find(a=> !a.startsWith('--')) || path.join(ROOT, QUEST ? 'images/ogp_quest.jpg' : 'images/ogp_challenge.jpg');
let chromium; try{ ({ chromium } = await import('playwright')); }catch{ ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
const TYPES = { html:'text/html', js:'text/javascript', css:'text/css', json:'application/json', woff2:'font/woff2', webp:'image/webp', png:'image/png', jpg:'image/jpeg' };
const server = http.createServer((q, r)=>{
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(ROOT + path.sep) || f.endsWith('sw.js') || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type':TYPES[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise(r=> server.listen(0, '127.0.0.1', r));
const MONS = QUEST ? [ ['yukizna', 0, 10, 330, 290], ['shidara', -0.35, 380, 190, 380], ['doromag', 0.4, -10, 10, 440], ['fire', 2.6, 420, 10, 210] ] : [   // 左から [属性, 向き, 左, 下, 高さ]。あとに書いたものほど手前
  ['phoenix', -0.25, -20, 285, 330], ['spark', 0.55, 372, 96, 330], ['fire', -0.35, 20, 26, 500], ['suezo', 0.2, 392, 14, 236],
];
const browser = await chromium.launch(), page = await browser.newPage({ viewport:{ width:1200, height:630 } });
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil:'load' });
await page.waitForFunction(()=> window.__aramonMon3D && document.fonts.status === 'loaded');
const shots = await page.evaluate(async mons=>{
  const st = window.__aramonMon3D.stage(stageCanvas()), out = [];
  for(const [el, yaw] of mons){ let u; while((u = st.snap(el, null, 900, 900, yaw)) === 'loading') await new Promise(r=> setTimeout(r, 200)); out.push(u); }
  return out;
}, MONS);
await page.evaluate(([mons, shots, bg, words])=>{
  document.head.insertAdjacentHTML('beforeend', `<style>
    body > *{ display:none !important; } body > #ogp{ display:block !important; position:fixed; inset:0; overflow:hidden; background:url(${bg}) 50% 60%/cover; font-family:'Rajdhani','IPAGothic',sans-serif; color:#fff; }
    #ogp i{ position:absolute; inset:0; background:radial-gradient(60% 80% at 27% 62%, rgba(255,190,90,.42), rgba(255,170,60,0) 70%), linear-gradient(90deg, rgba(5,9,17,.05) 30%, rgba(5,9,17,.88) 60%, rgba(5,9,17,.95)), linear-gradient(0deg, rgba(5,9,17,.65), rgba(5,9,17,0) 35%); }
    #ogp .m{ position:absolute; filter:drop-shadow(0 14px 16px rgba(0,0,0,.6)); }
    #ogp .t{ position:absolute; left:650px; right:44px; top:112px; }
    #ogp .k{ display:inline-block; padding:5px 18px; background:#4fd6c4; color:#04201d; font-weight:800; font-size:32px; line-height:1.3; }
    #ogp h1{ margin:20px 0 14px; font-size:88px; line-height:1.14; font-weight:900; -webkit-text-stroke:2px #ffe07a; color:#ffe07a; text-shadow:0 6px 22px rgba(0,0,0,.8); white-space:nowrap; }
    #ogp p{ margin:0; font-size:29px; line-height:1.5; font-weight:700; } #ogp .l{ position:absolute; left:650px; bottom:42px; height:84px; }</style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="ogp"><i></i>${mons.map(([, , x, y, h], n)=> `<img class="m" src="${shots[n]}" style="left:${x}px;bottom:${y}px;height:${h}px">`).join('')}
    <div class="t">${words}</div><img class="l" src="images/title_logo.png"></div>`);
}, [MONS, shots, QUEST ? 'images/explore/region_volcano.webp' : 'images/map_wild_l.jpg', QUEST
  ? '<span class="k">探検・3人まで協力</span><h1>この主を<br>狩れるか？</h1><p>素材を集めて、装備を鍛える。<br>リンクを開けば、同じ依頼へ</p>'
  : '<span class="k">毎週の挑戦</span><h1>この点を<br>こえられる？</h1><p>全員が同じモンスター、同じ相手。<br>リンクを開けば、すぐ遊べる</p>']);
await page.waitForTimeout(800);
await page.screenshot({ path:OUT, type:'jpeg', quality:86 });
console.log(`${OUT} ${Math.round(fs.statSync(OUT).size/1024)}KB`);
await browser.close(); server.close();
