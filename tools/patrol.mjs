/* 朝の見回り(開発用・ゲームには読み込まない)。公開中のサイトを開いて、遊べる状態かを確かめる。
   .github/workflows/patrol.yml が毎朝回し、異常のときだけ知らせる。手元でも動く。

     node tools/patrol.mjs

   見る物: ①公開中の版が main と同じか ②スクリプトが全部そろっているか
     ③タイトル→ロビー→試合開始までページのエラーが無いか ④シーズン・レイドの期限(ops_check)
     ⑤試合の記録の異常(numbers --anomaly)
   Firebase へは一切つながない状態で開く(記録もランキングも汚さない)。 */
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://komekome898-web.github.io/aramon/';
const bad = [], ok = [];
const get = async p => {
  for(let i = 0; ; i++){
    try{ const r = await fetch(SITE + p + (p.includes('?') ? '&' : '?') + 't=' + Date.now()); if(!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); }
    catch(e){ if(i >= 2) throw e; await new Promise(f => setTimeout(f, 5000)); }
  }
};
const ver = t => (t.match(/aramon-cache-v\d+/) || ['?'])[0];
try{
  const live = ver(await get('sw.js')), main = ver(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'));
  live === main ? ok.push(`公開中の版 ${live}`) : bad.push(`公開中の版が ${live} のまま(main は ${main})`);
  const html = await get('index.html');
  const files = [...new Set([...html.matchAll(/<script[^>]+src="([^":]+)"|<link[^>]+href="([^":]+\.css)"/g)].map(m => m[1] || m[2]))];
  for(const f of files) try{ await get(f); }catch(e){ bad.push(`${f} を読めません(${e.message})`); }
  ok.push(`ファイル ${files.length}本`);
}catch(e){ bad.push('公開サイトを開けません: ' + e.message); }

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
try{
  const page = await browser.newPage({ viewport:{ width:844, height:390 }, isMobile:true, hasTouch:true, serviceWorkers:'block' });
  const errs = [];
  await page.route(/gstatic\.com\/firebasejs|firebasedatabase\.app|identitytoolkit/, r => r.abort());
  page.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  await page.addInitScript(()=> localStorage.setItem('aramon_tutorial_v1', JSON.stringify({ state:'done' })));
  await page.goto(SITE + 'index.html', { waitUntil:'load', timeout:60000 });
  await page.waitForFunction(()=> !document.getElementById('titleTapStart').classList.contains('hidden'), null, { timeout:60000 });
  await page.evaluate(()=> document.getElementById('titleScreen').click());
  await page.waitForTimeout(1500);
  await page.evaluate(()=>{ game.selectedElement = 'fire'; game.selectedMap = 'wild'; setLobbyMode('single'); setLobbySubMode('br30'); startGame(); });
  await page.waitForFunction(()=> game.started && matchTime > 1, null, { timeout:120000 });
  ok.push('ロビーから試合開始');
  if(errs.length) bad.push('ページのエラー: ' + [...new Set(errs)].slice(0, 5).join(' / '));
}catch(e){ bad.push('試合の開始まで進めません: ' + String(e.message).split('\n')[0]); }
await browser.close();

for(const [name, args] of [['運営の期限', ['tools/ops_check.mjs']], ['試合の記録', ['tools/numbers.mjs', '--anomaly']]]){
  const r = spawnSync('node', args, { cwd:ROOT, encoding:'utf8' });
  const lines = (r.stdout + r.stderr).split('\n').filter(l => /^❌|^⚠/.test(l));
  if(r.status !== 0) bad.push(...(lines.filter(l => l.startsWith('❌')).map(l => `${name}: ${l.slice(2)}`).concat(lines.length ? [] : [`${name}の検査が止まりました`])));
  else if(lines.some(l => l.includes('用意してください'))) bad.push(...lines.map(l => `${name}: ${l.slice(2)}`));   // 次の版が無いまま期限が近い
  else ok.push(name + (lines.length ? '(' + lines.map(l => l.slice(2)).join(' / ') + ')' : ''));
}
ok.forEach(t => console.log('✓ ' + t)); bad.forEach(t => console.log('❌ ' + t));
process.exit(bad.length ? 1 : 0);
