/* 宣伝動画を設定1枚から作る(開発用・ゲームには読み込まない)。手順と設定の書き方は README.md

     node tools/promo/make.mjs <id>              下見: 小さく粗く撮り、並べた絵(一覧)を作る。まずこれを見て直す
     node tools/promo/make.mjs <id> --full       本番: 点検 → 撮影 → 仕上げ → 音 → 書き出し → 検査
     node tools/promo/make.mjs <id> --full --tate  縦長(1080×1920)も作る
     node tools/promo/make.mjs <id> --check      決まりの点検だけ
     node tools/promo/make.mjs <id> --sound      音だけ作る
     node tools/promo/make.mjs --list            設定・ひな形・場所・場面の一覧
   ほか: --jobs 3(同時に動かす数) --only src,src(その素材だけ) --redo src(撮り直す) --out <フォルダ>
   できている物は飛ばすので、途中で止まっても同じ命令で続きから進む。 */
import fs from 'fs';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { ENGINE, PROMO, WORK, SIZE, TATE, FPS, pad, hash, fonts, loadFilm } from './engine/env.mjs';
import { SC, sceneOf } from './engine/scenes.mjs';
import { check } from './check.mjs';
import { URL_LINE } from './engine/rules.js';

const argv = process.argv.slice(2), has = (n)=> argv.includes('--' + n), opt = (n, d)=>{ const i = argv.indexOf('--' + n); return i >= 0 ? argv[i+1] : d; };
const read = (f)=> fs.readFileSync(path.join(ENGINE, f), 'utf8');
if(has('list')){
  console.log('設定  ', fs.readdirSync(path.join(PROMO, 'films')).map(f=> f.replace('.js', '')).join(' '));
  console.log('ひな形', read('templates.js').match(/TPL = \{ (.*?) \}/)[1]);
  console.log('場所  ', [...read('templates.js').matchAll(/^  (\w+): *\{ map:/gm)].map(m=> m[1]).join(' '));
  console.log('作り置きの映画カット', [...new Set((read('shots.js') + read('shots2.js') + read('shots3.js')).match(/(?<=SHOTS\.)\w+(?==)|(?<=^)s\d+(?=:\{)/gm))].join(' '));
  console.log('ゲーム画面', Object.keys(SC).join(' ')); process.exit(0);
}
const id = argv[0]; if(!id || id.startsWith('--')){ console.log('使い方: node tools/promo/make.mjs <id> [--full] [--tate] [--check] / --list'); process.exit(2); }
const film = await loadFilm(id), full = has('full'), Z = full ? SIZE.full : SIZE.draft, JOBS = +opt('jobs', 3), OUT = path.resolve(opt('out', path.join(WORK, 'out', id)));
for(const c of film.cuts){ c.s ??= 0; }
if(check(film).err.length && !has('force')) process.exit(1);
if(has('check')) process.exit(0);
fonts(); fs.mkdirSync(OUT, { recursive:true });
const total = film.cuts.reduce((a, c)=> a + c.n, 0), T0 = Date.now(), log = (...a)=> console.log(`[${((Date.now()-T0)/60000).toFixed(1)}分]`, ...a);
const only = opt('only') ? opt('only').split(',') : null;

/* ---- 素材の置き場所。設定やひな形が変わると名前が変わり、古い素材を使い回さない */
const LIB = { h:hash(read('templates.js') + read('core.js')), c:hash(read('scenes.mjs')) };
/* 光の仕上げだけの項目は、変えても撮り直さない */
const LIGHT = ['fl', 'pop', 'exp', 'mood', 'fi'], split = (p)=>{ const a = {}, b = {}; for(const k in p) (LIGHT.includes(k) ? b : a)[k] = p[k]; return [a, b]; };
const native = (c)=> c.k === 'h' && (film.shots?.[c.src]?.tpl === 'title');
const dirOf = (c, tate)=>{ const n = tate && native(c);
  if(c.k === 'h'){ const p = film.shots?.[c.src]; return `hdr/${n ? TATE.W + 'x' + TATE.H : Z.W + 'x' + Z.H}n${Z.N}/${c.src}-${p ? hash({ p:split(p)[0], v:LIB.h }) : 'lib'}`; }
  return `cap/${Z.W}/${c.src}-${hash({ s:sceneOf(film, c.src), d:film.post })}`; };
const srcF = (c, f, tate)=> c.s + Math.round(f*(((tate && c.tate?.sp) || c.sp) || 1));
const STEP = full ? 1 : 6;                               // 下見は6コマに1枚
const frames = (c)=>{ const L = []; for(let f=0; f<c.n; f+=STEP) L.push(f); return L; };

/* ---- 同時に JOBS 本ずつ動かす */
async function pool(jobs, name){ let i = 0, bad = 0, done = 0; const t = Date.now();
  const one = async()=>{ while(i < jobs.length){ const j = jobs[i++]; let code = 1;
    for(let k=0; k<2 && code; k++) code = await new Promise(r=>{ const p = spawn(j.cmd || 'node', j.args, { stdio:['ignore', 'pipe', 'pipe'] }); let s = ''; const add = (d)=> s += d; p.stdout.on('data', add); p.stderr.on('data', add); p.on('close', c=>{ if(s.trim()) log(s.trim().split('\n').slice(-6).join('\n   ')); r(c); }); });
    if(code) bad++; done++; const e = (Date.now()-t)/done*(jobs.length-done)/60000; if(done < jobs.length) log(`${name} ${done}/${jobs.length} 残り約${e.toFixed(0)}分`); } };
  await Promise.all(Array.from({ length:JOBS }, one)); return bad; }
const chunk = (L, n)=>{ const o = []; for(let i=0; i<L.length; i+=n) o.push(L.slice(i, i+n)); return o; };

async function shoot(tate){
  const need = new Map();
  for(const c of film.cuts){ if(only && !only.includes(c.src)) continue; const d = dirOf(c, tate); if(!need.has(d)) need.set(d, { c, set:new Set() }); for(const f of frames(c)) need.get(d).set.add(srcF(c, f, tate)); }
  const jobs = []; let nh = 0, nc = 0;
  for(const [d, { c, set }] of need){
    if((opt('redo') || '').split(',').includes(c.src)) fs.rmSync(path.join(WORK, d), { recursive:true, force:true });
    const ext = c.k === 'h' ? '.json' : '.jpg', L = [...set].sort((a, b)=> a-b).filter(f=> !fs.existsSync(path.join(WORK, d, pad(f, 4) + ext))); if(!L.length) continue;
    if(c.k === 'h'){ nh += L.length; const n = tate && native(c); for(const q of chunk(L, 24)) jobs.push({ w:q.length*(full ? 14 : 3), args:[path.join(ENGINE, 'film.mjs'), id, c.src, n ? TATE.W : Z.W, n ? TATE.H : Z.H, Z.N, d, q.join(',')] }); }
    else{ nc += L.length; jobs.push({ w:40+Math.max(...L)*.8, args:[path.join(ENGINE, 'cap.mjs'), id, c.src, d, L.join(','), Z.W] }); }
  }
  if(!jobs.length){ log('素材はそろっています'); return; }
  jobs.sort((a, b)=> b.w-a.w); log(`撮影: 映画カット ${nh}コマ / ゲーム画面 ${nc}コマ。目安 ${Math.ceil(jobs.reduce((a, j)=> a + j.w, 0)/60/Math.min(JOBS, 3)*1.6)}分`);
  if(await pool(jobs, '撮影')){ log('❌ 撮れなかった素材があります。上の表示を見て直し、同じ命令で続けてください'); process.exit(1); }
}
const LOOKV = hash(read('comp.js') + read('look.js') + read('ldr.js') + read('compose.html'));
const cutKey = (c, f, tate)=> `${Z.cut}${tate ? '-tate' : ''}/${c.src}_${hash({ c:{ ...c, mu:0, se:0, tate:tate ? c.tate : 0 }, d:dirOf(c, tate), lk:split(film.shots?.[c.src])[1], end:native(c) || c.src === 't1' ? film.end : 0, v:LOOKV })}_${pad(f, 3)}`;
async function compose(tate){
  const seen = new Set(), list = [];
  for(const c of film.cuts) for(const f of frames(c)){ const out = cutKey(c, f, tate) + '.jpg'; if(seen.has(out) || fs.existsSync(path.join(WORK, out))) continue; seen.add(out); list.push({ cut:c, f, src:`${dirOf(c, tate)}/${pad(srcF(c, f, tate), 4)}`, out }); }
  if(!list.length) return; fs.mkdirSync(path.join(WORK, path.dirname(list[0].out)), { recursive:true });
  const j = path.join(WORK, `jobs-${id}${tate ? '-tate' : ''}-${process.pid}.json`); fs.writeFileSync(j, JSON.stringify({ W:Z.W, H:Z.H, tate, list })); log(`仕上げ: ${list.length}コマ${tate ? '(縦長)' : ''}`);
  const bad = await pool(Array.from({ length:JOBS }, (_, k)=> ({ args:[path.join(ENGINE, 'cut.mjs'), id, j, k, JOBS] })), '仕上げ'); fs.rmSync(j); if(bad) process.exit(1);
}
function sound(){
  const wav = path.join(WORK, `${id}.wav`), job = path.join(WORK, `${id}-sound.json`); let g = 0;
  const cuts = film.cuts.map(c=>{ const p = film.shots?.[c.src] || {}, o = { src:c.src, k:c.k, g, n:c.n, s:c.s, hits:c.hits || [], mu:c.mu, se:c.se, tpl:p.tpl || (c.src === 't1' ? 'title' : null), at:p.at != null ? p.at - c.s : null, blasts:p.blasts }; g += c.n; return o; });
  const go = (drive)=>{ const J = JSON.stringify({ out:wav, key:film.key || 0, tune:film.tune || 2, drive, cuts }), py = path.join(PROMO, 'audio', film.score || 'score.py'), v = hash(J + fs.readFileSync(py) + fs.readFileSync(path.join(PROMO, 'audio/synth.py')));
    if(!(fs.existsSync(wav) && fs.existsSync(job + '.v') && fs.readFileSync(job + '.v', 'utf8') === v)){ log('音を作っています'); fs.writeFileSync(job, J); execFileSync('python3', ['-B', py, job], { stdio:'inherit' }); fs.writeFileSync(job + '.v', v); } return loud(wav); };
  let r = go(1); if(r.lufs > -10.5 || r.lufs < -14.5) r = go(Math.min(2.5, Math.max(.4, 10**((-12.2-r.lufs)/20))));
  log(`音 ${r.lufs} LUFS / 山 ${r.peak} dBFS`); return { wav, ...r };
}
const loud = (f)=>{ const s = execFileSync('bash', ['-c', `ffmpeg -hide_banner -nostats -i "$1" -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary/,$p'`, '_', f]).toString(); return { lufs:+s.match(/I:\s+(-?[\d.]+)/)[1], peak:+s.match(/Peak:\s+(-?[\d.]+)/)[1] }; };

/* 一覧の絵: カットごとに2枚(始めと終わり寄り)。左上の数字は カット番号 と 素材の名前 */
function sheet(tate){
  const L = []; film.cuts.forEach((c, i)=>{ const F = frames(c), pick = c.n <= 8 ? [F[0]] : [F[Math.floor(F.length*.3)], F[Math.floor((F.length-1)*(c === film.cuts[film.cuts.length-1] ? 1 : .8))]]; for(const f of pick) L.push([path.join(WORK, cutKey(c, f, tate) + '.jpg'), `${i+1} ${c.src} ${f}`]); });
  const out = path.join(OUT, `${id}_${full ? 'full' : 'draft'}${tate ? '_tate' : ''}.jpg`), j = path.join(WORK, 'sheet.json'); fs.writeFileSync(j, JSON.stringify(L));
  execFileSync('python3', ['-c', `
import json,sys
from PIL import Image,ImageDraw
L=json.load(open(sys.argv[1]));C=int(sys.argv[3]);w=int(sys.argv[4]);h=int(sys.argv[5]);S=Image.new('RGB',(C*w,-(-len(L)//C)*(h+16)));d=ImageDraw.Draw(S)
for i,(p,t) in enumerate(L):
  x,y=i%C*w,i//C*(h+16);S.paste(Image.open(p).convert('RGB').resize((w,h)),(x,y+16));d.text((x+4,y+3),t,fill=(255,220,120))
S.save(sys.argv[2],quality=88)`, j, out, tate ? 8 : 4, tate ? 224 : 480, tate ? 250 : 201]); return out;
}
/* 縦長の1枚: 上にロゴ、まん中に絵、下に案内。まわりは同じ絵のぼかし */
function tateFrames(dir, seq){ const j = path.join(WORK, 'tate.json'); fs.writeFileSync(j, JSON.stringify({ seq, dir, y:TATE.y, foot:film.tateFoot || 'ブラウザで今すぐ無料', font:path.join(WORK, 'fonts/node_modules/@fontsource/dela-gothic-one/files/dela-gothic-one-japanese-400-normal.woff2'), work:WORK, logo:path.join(PROMO, '../../images/title_logo.png'), title:film.cuts.filter(native).length ? total - film.cuts[film.cuts.length-1].n : total }));
  execFileSync('python3', ['-B', path.join(PROMO, 'tate.py'), j], { stdio:'inherit' }); }

function encode(tate, wav){
  const dir = path.join(WORK, `seq-${id}${tate ? '-tate' : ''}`); fs.rmSync(dir, { recursive:true, force:true }); fs.mkdirSync(dir); const seq = [];
  for(const c of film.cuts) for(let f=0; f<c.n; f++) seq.push(path.join(WORK, cutKey(c, f, tate) + '.jpg'));
  const miss = seq.filter(p=> !fs.existsSync(p)); if(miss.length){ log('❌ 足りないコマ', miss.length, miss[0]); process.exit(1); }
  if(tate) tateFrames(dir, seq); else seq.forEach((p, i)=> fs.symlinkSync(p, path.join(dir, pad(i, 4) + '.jpg')));
  const q = path.join(WORK, `qa-${id}.json`); execFileSync('python3', ['-B', path.join(PROMO, 'qa.py'), dir, String(seq.length), q]); const r = JSON.parse(fs.readFileSync(q));
  const out = path.join(OUT, `aramon_${id}${tate ? '_tate' : ''}.mp4`), color = 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709'; log('書き出し', path.basename(out));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', dir + '/%04d.jpg', '-i', wav, '-vf', color + (tate ? '' : ',pad=1920:1080:0:138:black') + ',format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-maxrate', '11M', '-bufsize', '22M', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', String(seq.length/FPS), out], { stdio:'inherit' });
  return { out, ...r };
}

if(has('sound')){ sound(); process.exit(0); }
await shoot(false); await compose(false); log('一覧の絵', sheet(false));
if(has('tate')){ await shoot(true); await compose(true); log('一覧の絵(縦長)', sheet(true)); }
if(!full){ log('下見ができました。直したら同じ命令で、変えた所だけ作り直します。よければ --full'); process.exit(0); }
const S = sound();
const R = [encode(false, S.wav)]; if(has('tate')) R.push(encode(true, S.wav));
let ng = 0; console.log('\n===== 検査 =====');
for(const r of R){ const bad = r.flash > 3; ng += bad; console.log(`${bad ? '❌' : '✅'} ${path.basename(r.out)} ${(fs.statSync(r.out).size/1e6).toFixed(0)}MB / 点滅 1秒に最大${r.flash}回${bad ? '(3回を超える所: ' + r.flashAt.join(' ') + '秒)' : ''} / 暗いコマ ${r.dark.length}${r.dark.length ? '(' + r.dark.slice(0, 12).join(' ') + ')' : ''} / 止まったコマ ${r.still.length}${r.still.length ? '(' + r.still.slice(0, 12).join(' ') + ')' : ''}`); }
if(S.peak > -.5){ ng++; console.log('❌ 音割れの恐れ 山', S.peak); } if(S.lufs > -10 || S.lufs < -15) console.log('⚠ 音の大きさ', S.lufs, 'LUFS(-12前後が目安)');
fs.writeFileSync(path.join(OUT, `aramon_${id}_post.txt`), `【投稿する日】${film.post}\n\n【本文】\n${film.text || ''}\n\n【返信に付けるリンク】\n${film.reply ?? URL_LINE}\n`);
log(ng ? '直す所があります' : 'できました', OUT); process.exit(ng ? 1 : 0);
