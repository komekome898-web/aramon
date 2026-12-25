/* 新しいモンスター・SSRスキンの登録を、本物の画面で確かめる(開発用。tools/newmon.py の check から呼ばれる)。
     node tools/newmon_check.mjs <id> [--release 2027-01-23] --out <dir>
   ①release の前の日は、どの一覧にも出ない ②その日からは出る ③技・オーラ・歩き・立体がそろっている
   ④図鑑(モンスター詳細 / ギャラリー)の画面を撮る。1つでも外れたら終了コード1。結果は check.json。 */
import { createRequire } from 'module'; import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const A = process.argv.slice(2), id = A[0], opt = (n, d)=>{ const i = A.indexOf('--' + n); return i < 0 ? d : A[i+1]; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(opt('out', '/tmp/newmon')), REL = opt('release', null);
const TYPE = { '.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.json':'application/json' };
const server = http.createServer((q, r)=>{ const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d)=>{ r.writeHead(e ? 404 : 200, { 'content-type':TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(0, '127.0.0.1');
const br = await chromium.launch({ args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] }), res = [];
const ok = (what, v, note = '')=>{ res.push({ what, ok:!!v, note }); console.log(`${v ? '○' : '×'} ${what}${note ? ' ' + note : ''}`); };
async function open(date, shot){
  const pg = await br.newPage({ viewport:{ width:844, height:390 }, deviceScaleFactor:2, serviceWorkers:'block' }), errs = [], lost = [];
  pg.on('pageerror', e=> errs.push(e.message)); pg.on('response', r=>{ if(r.status() === 404 && r.url().includes(id)) lost.push(path.basename(r.url())); });
  await pg.route(/gstatic\.com|googleapis\.com|firebasedatabase\.app/, r=> r.abort());
  if(date) await pg.addInitScript(d=>{ const off = new Date(d + 'T12:00').getTime() - Date.now(), D = Date; window.Date = class extends D{ constructor(...a){ if(a.length) super(...a); else super(D.now() + off); } static now(){ return D.now() + off; } }; }, date);
  await pg.addInitScript(()=> localStorage.setItem('aramon_tutorial_v1', JSON.stringify({ state:'done' })));
  await pg.goto(`http://127.0.0.1:${server.address().port}/index.html`); await pg.waitForFunction(()=> window.__aramonMon3D && typeof allSsrSkinIds === 'function', null, { timeout:60000 });
  const st = await pg.evaluate(async (id)=>{
    const s = SSR_SKINS[id], el = s ? s.element : id, e = ELEMENTS[id], mv = SIGNATURE_MOVES[el] || [], t3 = s && skinTier3Def(id), w = WALK_ANIM[el] || {}, f = s ? (w.ssr || []).find(x=> x.skinId === id) : w.base;
    return { listed:(s ? Object.keys(SSR_SKINS) : Object.keys(ELEMENTS)).includes(id), wild:s ? null : EXPLORE_REGIONS.some(r=> r.wild.includes(id)), ssr:!!s, route:s ? ['seasonExclusive', 'raidClearOnly', 'raidGachaOnly'].find(k=> s[k]) || null : null, gacha:gachaSsrSkinIds().includes(id), anywhere:[...document.querySelectorAll('[data-el],[data-skin],[data-key]')].some(n=> Object.values(n.dataset).includes(id)),
      name:s ? s.name : e && e.label, move:s ? t3 && t3.name : mv.map(m=> m.name).join('・'), aura:s ? !!SSR_SKIN_AURA[id] : !!MONSTER_AURA[id] && mv.length === 3 && mv.every(m=> m.aura), walk:!!(f && f.front && f.back), model:!!(await import('./mon3d.js')).MODELS[id] };
  }, id);
  if(shot && st.listed){
    await pg.waitForFunction(()=>{ const t = document.getElementById('titleTapStart'); return t && !t.classList.contains('hidden'); }, null, { timeout:60000 });
    await pg.evaluate(()=> document.getElementById('titleScreen').click()); await pg.waitForTimeout(900);
    await pg.evaluate(id=>{ document.querySelectorAll('.mastermon-confirm-overlay:not(.hidden)').forEach(o=> o.classList.add('hidden')); if(SSR_SKINS[id]) showSkinPreview(id); else { openMonsterListScreen(); openMonsterDetail(id); } }, id);
    await pg.waitForTimeout(6000); await pg.screenshot({ path:path.join(OUT, 'codex.jpg'), type:'jpeg', quality:90 });
  }
  await pg.close(); return { ...st, errs, lost };
}
fs.mkdirSync(OUT, { recursive:true });
if(REL){
  const d = new Date(REL + 'T12:00Z'); d.setUTCDate(d.getUTCDate() - 1); const day = d.toISOString().slice(0, 10), b = await open(day);
  ok(`${day} はどこにも出ない`, !b.listed && !b.gacha && !b.anywhere && !b.wild); ok(`${day} エラーなし`, !b.errs.length, b.errs.join(' / '));
}
const n = await open(REL, true);
ok(`${REL || '今日'} は出る`, n.listed, n.name || ''); ok('技', n.move, n.move || ''); ok('オーラ', n.aura); ok('歩きの登録', n.walk); ok('立体の登録', n.model);
if(!n.ssr) ok('探検に住む場所', n.wild);
if(n.ssr) ok('手に入る場所', n.gacha !== !!n.route, n.route || 'スキンガチャ');
ok('読めない素材なし', !n.lost.length, n.lost.join(' ')); ok('エラーなし', !n.errs.length, n.errs.join(' / '));
fs.writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ id, release:REL, at:new Date().toISOString(), res }, null, 1));
await br.close(); server.close(); process.exit(res.every(r=> r.ok) ? 0 : 1);
