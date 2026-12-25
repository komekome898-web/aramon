/* マップとモードの選択画面・部屋の札に使う絵を焼く(images/map_*.jpg / mode_*.jpg)。
   景色は tools/real3d_shot.mjs で撮った物、モンスターは本物の3Dモデル(mon3d.js の Stage.snap)を重ねる。
   マップの見た目かモデルを変えたら撮り直して焼き直す。

     node tools/real3d_shot.mjs --out shots/pick --w 1280 --h 720 --poses mount,wide,tree
     node tools/real3d_shot.mjs --out shots/pick --w 1280 --h 720 --maps explore --poses camp,village
     node tools/pick_art.mjs shots/pick [出力フォルダ=images]

   _l が付くほうは大きい絵(選んでいる1枚を画面いっぱいに出す)、付かないほうは札用の小さい絵。 */
import { createRequire } from 'module';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [src, out = path.join(ROOT, 'images')] = process.argv.slice(2);
if(!src){ console.error('使い方: node tools/pick_art.mjs <real3d_shot の出力フォルダ> [出力フォルダ]'); process.exit(1); }

const MAPS = { wild:'wild_wide', kaurea:'kaurea_mount', papas:'papas_mount', palepale:'palepale_mount', toble:'toble_tree', mandy:'mandy_mount', explore:'explore_camp' };
/* 探検の受付の背景(images/explore/region_<地域>.webp)。explore_<カット>.png があるときだけ焼く。これだけのときは他の絵を焼かない
     node tools/real3d_shot.mjs --out shots/pick --w 1280 --h 720 --maps explore --poses arch,icespire,lava_river,ruins */
const REGIONS = { meadow:'explore_arch', frost:'explore_icespire', volcano:'explore_lava_river', jungle:'explore_ruins' };
/* モードの絵。mons: el=属性 skin=スキン x=足元の中心(0〜1) y=足元 h=高さ(画面の高さ比) yaw=向き。奥から順に並べる */
const MODES = {
  single: { bg:'wild_wide', mons:[
    { el:'phoenix', x:.20, y:.70, h:.62, yaw:.45 }, { el:'dullahan', x:.80, y:.92, h:.72, yaw:-.55 }, { el:'fire', x:.50, y:1.02, h:.98, yaw:-.2 } ] },
  team: { bg:'palepale_wide', mons:[
    { el:'spark', x:.21, y:.94, h:.68, yaw:.4 }, { el:'suezo', x:.80, y:.92, h:.62, yaw:-.4 }, { el:'warm', x:.50, y:1.02, h:.84, yaw:0 } ] },
  raid: { bg:'kaurea_mount', dark:.30, mons:[
    { el:'fire', skin:'metag_ssr', x:.50, y:.94, h:.98, yaw:-.25, glow:'#ff5a1e' }, { el:'dullahan', x:.17, y:1.04, h:.42, yaw:2.7 }, { el:'spark', x:.84, y:1.03, h:.38, yaw:-2.6 } ] },
  explore: { bg:'explore_village', mons:[ { el:'leaf', x:.26, y:.98, h:.60, yaw:.5 }, { el:'narga', x:.74, y:1.00, h:.66, yaw:-.5 } ] },
};
const TYPE = { '.js':'text/javascript', '.html':'text/html', '.glb':'model/gltf-binary', '.css':'text/css', '.json':'application/json' };
const server = http.createServer((q, r)=>{ const p = decodeURIComponent(q.url.split('?')[0]);
  const f = p.startsWith('/__shot/') ? path.join(path.resolve(src), p.slice(8)) : path.join(ROOT, p);
  fs.readFile(f, (e, d)=>{ r.writeHead(e ? 404 : 200, { 'content-type':TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(0);
const browser = await chromium.launch({ args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ serviceWorkers:'block' });   // SWが入ると途中で読み直しが起きる
page.on('pageerror', e=> console.log('エラー', e.message));
await page.goto(`http://localhost:${server.address().port}/index.html`);
await page.waitForFunction(()=> window.__aramonMon3D);
const save = (name, u)=>{ const b = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(path.join(out, name + '.jpg'), b); console.log(name, Math.round(b.length/1024) + 'KB'); };
await page.evaluate(()=>{
  const shot = async n=>{ const im = new Image(); im.src = '/__shot/' + n + '.png'; await im.decode(); return im; };
  const canvas = (w, h)=>{ const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return [c, g]; };
  const out2 = c=>{ const [s, g] = canvas(480, 270); g.drawImage(c, 0, 0, 480, 270); return [c.toDataURL('image/jpeg', .76), s.toDataURL('image/jpeg', .84)]; };
  window.bakeMap = async n=>{ const [c, g] = canvas(1280, 720); g.drawImage(await shot(n), 0, 0, 1280, 720); return out2(c); };
  window.bakeRegion = async n=>{ const [c, g] = canvas(1120, 630); g.drawImage(await shot(n), 0, 0, 1120, 630); return c.toDataURL('image/webp', .74); };
  window.bakeRandom = async names=>{ const [c, g] = canvas(1280, 720), n = names.length, w = 1280/n, sl = 150;
    for(let i=0;i<n;i++){ const im = await shot(names[i]), x = i*w; g.save(); g.beginPath(); g.moveTo(x + (i ? sl/2 : -sl), 0); g.lineTo(x + w + sl/2 + (i===n-1 ? sl : 0), 0); g.lineTo(x + w - sl/2 + (i===n-1 ? sl : 0), 720); g.lineTo(x - (i ? sl/2 : sl), 720); g.closePath(); g.clip();
      g.drawImage(im, 1280*.5 - (w + sl)/2, 0, w + sl, 720, x - sl/2, 0, w + sl, 720); g.restore();
      if(i){ g.strokeStyle = 'rgba(8,12,20,.95)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x + sl/2, 0); g.lineTo(x - sl/2, 720); g.stroke(); } }
    return out2(c); };
  const cv = document.createElement('canvas'); cv.style.cssText = 'width:64px;height:64px'; document.body.append(cv); const st = window.__aramonMon3D.stage(cv);
  const mon = async m=>{ for(let i=0;i<200;i++){ const u = st.snap(m.el, m.skin || null, 1100, 1000, m.yaw); if(u && u !== 'loading'){ const im = new Image(); im.src = u; await im.decode(); return im; } await new Promise(r=> setTimeout(r, 100)); } throw new Error('モデルを読めません: ' + m.el); };
  window.bakeMode = async d=>{ const [c, g] = canvas(1280, 720); g.filter = 'blur(2px)'; g.drawImage(await shot(d.bg), -8, -8, 1296, 736); g.filter = 'none';
    g.fillStyle = `rgba(6,9,18,${d.dark || .12})`; g.fillRect(0, 0, 1280, 720);
    for(const m of d.mons){ const im = await mon(m), h = m.h*720, w = im.width*h/im.height, x = m.x*1280, y = m.y*720;
      if(m.glow){ const gr = g.createRadialGradient(x, y - h*.55, 0, x, y - h*.55, h*.8); gr.addColorStop(0, m.glow + 'cc'); gr.addColorStop(1, m.glow + '00'); g.fillStyle = gr; g.fillRect(0, 0, 1280, 720); }
      g.save(); g.translate(x, y - 6); g.scale(1, .16); const s = g.createRadialGradient(0, 0, 0, 0, 0, w*.5); s.addColorStop(0, 'rgba(0,0,0,.6)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(-w, -w, w*2, w*2); g.restore();
      g.drawImage(im, x - w/2, y - h, w, h); }
    return out2(c); };
});
const has = n=> fs.existsSync(path.join(src, n + '.png'));
for(const [k, n] of Object.entries(REGIONS)) if(has(n)){
  const b = Buffer.from((await page.evaluate(n=> bakeRegion(n), n)).split(',')[1], 'base64');
  fs.writeFileSync(path.join(out, 'explore', `region_${k}.webp`), b); console.log('region_' + k, Math.round(b.length/1024) + 'KB');
}
if(!has(MAPS.wild)){ await browser.close(); server.close(); process.exit(0); }   // 探検の背景だけ焼くとき
for(const [k, n] of Object.entries(MAPS)){ const [l, s] = await page.evaluate(n=> bakeMap(n), n); save(`map_${k}_l`, l); save(`map_${k}`, s); }
{ const [l, s] = await page.evaluate(n=> bakeRandom(n), Object.entries(MAPS).filter(([k])=> k !== 'explore').map(e=> e[1])); save('map_random_l', l); save('map_random', s); }
for(const [k, d] of Object.entries(MODES)){ const [l, s] = await page.evaluate(d=> bakeMode(d), d); save(`mode_${k}_l`, l); save(`mode_${k}`, s); }
await browser.close(); server.close();
