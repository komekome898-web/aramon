/* 宣伝動画の道具の場所と共通の小物。大きな途中のファイルは repo の外(PROMO_WORK。既定 /tmp/aramon-promo)へ置く */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

export const ENGINE = path.dirname(fileURLToPath(import.meta.url));
export const PROMO  = path.join(ENGINE, '..');
export const ROOT   = path.resolve(process.env.PROMO_ROOT || path.join(PROMO, '../..'));
export const WORK   = path.resolve(process.env.PROMO_WORK || '/tmp/aramon-promo');
export const FPS = 24;

/* 撮る大きさ。draft=下見(速い・粗い) / full=本番。横長は 2.39:1(上下に黒帯を足して 1920×1080) */
export const SIZE = {
  draft: { W:960,  H:402, N:2,  cut:'cut-draft' },
  full:  { W:1920, H:804, N:10, cut:'cut' },
};
/* 縦長: 1080×1920 のまん中に 1080×1206 の絵を置く(横長の素材の高さをそのまま使える形) */
export const TATE = { W:1080, H:1206, out:[1080, 1920], y:380 };

export const pad = (n, w)=> String(n).padStart(w, '0');
export const hash = (x)=> crypto.createHash('sha1').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 10);

export function playwright(){
  for(const base of [import.meta.url, '/opt/node22/lib/node_modules/']){
    try{ return createRequire(base)('playwright'); }catch(e){}
  }
  throw new Error('playwright が見つかりません');
}
export const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--js-flags=--max-old-space-size=4096'];

/* 字体(すべてOFL)は使うときに npm から入れる。repo には置かない */
export function fonts(){
  const need = ['dela-gothic-one', 'noto-serif-jp', 'oswald', 'bebas-neue'];
  const dir = path.join(WORK, 'fonts');
  if(need.every(n=> fs.existsSync(path.join(dir, 'node_modules/@fontsource', n)))) return;
  fs.mkdirSync(dir, { recursive:true });
  if(!fs.existsSync(path.join(dir, 'package.json'))) fs.writeFileSync(path.join(dir, 'package.json'), '{"private":true}');
  console.log('字体を入れています…');
  execFileSync('npm', ['i', '--silent', '--no-audit', '--no-fund', ...need.map(n=> '@fontsource/' + n)], { cwd:dir, stdio:'inherit' });
}

export async function loadFilm(id){
  const f = path.join(PROMO, 'films', id + '.js');
  if(!fs.existsSync(f)) throw new Error('設定がありません: ' + f);
  const film = (await import('data:text/javascript;base64,' + fs.readFileSync(f).toString('base64'))).default;
  film.id = id; return film;
}
