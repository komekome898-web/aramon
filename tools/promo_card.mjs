/* X などの告知の絵(1600×900)を作る(開発用・ゲームには読み込まない)。
   背景はマップの絵、モンスターは本物の3Dモデル。文字と並びは表(JSON)に書くだけ。

     node tools/promo_card.mjs --week 2027-01-04 --out <dir>        毎週の挑戦(予定表から自動で作る)
     node tools/promo_card.mjs --cards cards.json --out <dir>       表から何枚でも
     node tools/promo_card.mjs ... --root <別の作業フォルダ>          まだ main に無いモデルで作るとき

   cards.json の1枚 = { id, bg:'papas'(images/map_*_l.jpg) か画像のパス, kicker, title(\n で改行), foot, note,
     color:'#ffb43c'(光の色), dark:0〜1, silhouette:true(正体を隠す), mons:[{ el, skin, x, y, h, yaw }],
     plain:true(文字とロゴを入れない),
     pics:[{ src:'images/ranks/…', x, y, h }](絵をそのまま置く) }
   x・y=足元の位置(0〜1)、h=高さ(絵の高さ比)。奥から順に並べる。 */
import { createRequire } from 'module';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const argv = process.argv.slice(2), opt = (n, d)=>{ const i = argv.indexOf('--' + n); return i >= 0 ? argv[i+1] : d; };
const ROOT = path.resolve(opt('root', path.join(path.dirname(fileURLToPath(import.meta.url)), '..'))), OUT = opt('out', '.');
const TYPE = { '.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.json':'application/json' };
const server = http.createServer((q, r)=>{ const p = decodeURIComponent(q.url.split('?')[0]);
  const f = p.startsWith('/__abs/') ? p.slice(6) : path.join(ROOT, p);
  fs.readFile(f, (e, d)=>{ r.writeHead(e ? 404 : 200, { 'content-type':TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(0, '127.0.0.1');
const browser = await chromium.launch({ args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ serviceWorkers:'block' });
page.on('pageerror', e=> console.log('エラー', e.message));
await page.route(/gstatic\.com\/firebasejs|firebasedatabase\.app/, r=> r.abort());
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
await page.waitForFunction(()=> window.__aramonMon3D);
await page.addStyleTag({ url:'https://fonts.googleapis.com/css2?family=Dela+Gothic+One&display=swap' });

const week = opt('week', null);
const cards = week ? [await page.evaluate(week=>{
  const c = challengeInfo(week), md = t=> { const d = new Date(t + 9*36e5); return `${d.getUTCMonth()+1}/${d.getUTCDate()}`; };
  const e = ELEMENTS[c.element];
  return { id:`challenge_${week}`, bg:c.mapKey, kicker:'今週の挑戦', title:c.title, color:e.color,
    foot:`${md(c.endsAt - 7*864e5)}(月)〜${md(c.endsAt - 1)}(日)　${e.label} / ${MAPS[c.mapKey].label}`, note:'全員が同じモンスター、同じ相手。点数で勝負',
    mons:[ ...c.foes.slice(0, 4).map((f, i)=> ({ el:f.element, x:[.40,.94,.52,.84][i], y:.80, h:.34, yaw:[.5,-.5,.25,-.25][i], far:true })),
           { el:c.element, x:.70, y:1.0, h:.86, yaw:-.3 } ] };
}, week)] : JSON.parse(fs.readFileSync(opt('cards'), 'utf8'));

await page.evaluate(()=>{
  const W = 1600, H = 900, img = async s=>{ const im = new Image(); im.src = s; await im.decode(); return im; };
  const cv = document.createElement('canvas'); cv.style.cssText = 'width:64px;height:64px'; document.body.append(cv); const st = window.__aramonMon3D.stage(cv);
  const mon = async m=>{ for(let i=0;i<300;i++){ const u = st.snap(m.el, m.skin || null, 1100, 1000, m.yaw || 0); if(u && u !== 'loading') return img(u); await new Promise(r=> setTimeout(r, 100)); } throw new Error('モデルを読めません: ' + m.el); };
  const layer = ()=>{ const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
  window.promoCard = async d=>{
    const [c, g] = layer(), col = d.color || '#ffb43c';
    const bg = await img(d.bg.includes('/') ? '/__abs' + d.bg : `images/map_${d.bg}_l.jpg`), k = Math.max(W/bg.width, H/bg.height)*1.04;
    g.filter = 'blur(3px) saturate(1.15)'; g.drawImage(bg, (W - bg.width*k)/2, (H - bg.height*k)/2, bg.width*k, bg.height*k); g.filter = 'none';
    g.fillStyle = `rgba(5,8,18,${d.dark ?? .34})`; g.fillRect(0, 0, W, H);
    for(const m of d.mons || []){
      const im = await mon(m), h = m.h*H, w = im.width*h/im.height, x = m.x*W, y = m.y*H, [t, tg] = layer();
      tg.drawImage(im, x - w/2, y - h, w, h);
      if(d.silhouette || m.far){ tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = d.silhouette ? '#05070e' : 'rgba(8,12,24,.62)'; tg.fillRect(0, 0, W, H); }
      if(!m.far){   // 後ろからの光。輪郭が光って背景から離れて見える
        const gr = g.createRadialGradient(x, y - h*.55, 0, x, y - h*.55, h*.85); gr.addColorStop(0, col + 'b0'); gr.addColorStop(.5, col + '40'); gr.addColorStop(1, col + '00');
        g.globalCompositeOperation = 'screen'; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
        g.shadowColor = col; g.shadowBlur = 34; g.drawImage(t, 0, 0); g.shadowBlur = 0;
      }
      g.drawImage(t, 0, 0);
    }
    for(const p of d.pics || []){ const im = await img(p.src), h = p.h*H, w = im.width*h/im.height; g.shadowColor = col; g.shadowBlur = p.glow ?? 26; g.drawImage(im, p.x*W - w/2, p.y*H - h, w, h); g.shadowBlur = 0; }
    if(d.plain) return c.toDataURL('image/png');   // 文字とロゴなし(ゲーム内の告知の絵)
    // 文字の下の影。左下から暗くする
    let gr = g.createLinearGradient(0, H*.42, 0, H); gr.addColorStop(0, 'rgba(4,6,14,0)'); gr.addColorStop(1, 'rgba(4,6,14,.9)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    gr = g.createLinearGradient(0, 0, W*.6, 0); gr.addColorStop(0, 'rgba(4,6,14,.55)'); gr.addColorStop(1, 'rgba(4,6,14,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    await document.fonts.load('40px "Dela Gothic One"', [d.kicker, d.title, d.foot, d.note].join(''));
    const text = (s, x, y, px, fill, max)=>{ g.font = `${px}px "Dela Gothic One"`; while(max && g.measureText(s).width > max && px > 20) g.font = `${px -= 2}px "Dela Gothic One"`;
      g.lineJoin = 'round'; g.strokeStyle = 'rgba(4,6,12,.92)'; g.lineWidth = px*.2; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); return px; };
    const lines = d.title.split('\n'), big = lines.length > 1 ? 96 : 116, x = 60; let y = d.note ? 762 : 790;
    g.font = `${big}px "Dela Gothic One"`; const fit = Math.min(big, ...lines.map(s=> big * (W*.86) / g.measureText(s).width));
    for(let i = lines.length - 1, yy = y; i >= 0; i--, yy -= fit*1.16) text(lines[i], x, yy, fit, '#fff');
    const gold = g.createLinearGradient(0, y - fit*(lines.length*1.16) - 50, 0, y - fit*(lines.length*1.16) + 10); gold.addColorStop(0, '#fff0b8'); gold.addColorStop(1, '#ffb42e');
    if(d.kicker) text(d.kicker, x + 2, y - fit*lines.length*1.16 + 4, 50, gold);
    if(d.foot) text(d.foot, x + 2, y + 62, 34, '#fff', W - 120);
    if(d.note) text(d.note, x + 2, y + 108, 28, '#ffd98a', W - 120);
    const lg = await img('images/title_logo.png'), lw = 380; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 18; g.drawImage(lg, W - lw - 36, 30, lw, lg.height*lw/lg.width); g.shadowBlur = 0;
    return c.toDataURL('image/png');
  };
});
fs.mkdirSync(OUT, { recursive:true });
for(const d of cards){ const u = await page.evaluate(d=> promoCard(d), d); fs.writeFileSync(path.join(OUT, d.id + '.png'), Buffer.from(u.split(',')[1], 'base64')); console.log(d.id); }
await browser.close(); server.close();
