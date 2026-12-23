/* 合成した音の大きさを数字で出す(この環境では耳で聞けないので、作り直しの前後はこれで比べる)。
   使い方: node tools/audio_measure.mjs [--dir 別の版のフォルダ] [--wav 出力先]
   効果音=最大値(peak)・いちばん大きい50msの実効値(dB)・長さ / 曲=lv0〜2の実効値 / 環境音=天気×土地の実効値
   目安: peak が 1.0 を超えない(リミッター前)、環境音は技の音より15dB以上小さい */
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const arg = k=>{ const i = process.argv.indexOf(k); return i > 0 ? process.argv[i+1] : null; };
const ROOT = path.resolve(arg('--dir') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..')), WAV = arg('--wav');
let chromium; try{ ({ chromium } = await import('playwright')); }catch{ ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.mp3':'audio/mpeg' };
const server = http.createServer((q, r)=>{ const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if(!f.startsWith(ROOT) || f.endsWith('sw.js') || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type':MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const b = await chromium.launch(), p = await b.newPage();
p.on('pageerror', e=> console.log('ERR', e.message));
await p.goto(`http://localhost:${server.address().port}/index.html`, { waitUntil:'load' });
await p.waitForFunction(()=> typeof SE_DEFS !== 'undefined' && typeof startGame === 'function', null, { timeout:30000 });
const out = await p.evaluate(async wav=>{
  window.requestAnimationFrame = ()=>0; clearInterval(bgmState.timerId);
  const SR = 24000, res = [], wavs = {};
  const render = async (name, sec, fn)=>{
    actx = new OfflineAudioContext(1, SR*sec, SR); exBgm.noise = null; seCurrentBoost = 1;
    if(typeof matchBus !== 'undefined') matchBus = null;
    seGain = actx.createGain(); bgmTrackGain = actx.createGain(); bgmGain = bgmTrackGain; seGain.connect(actx.destination); bgmTrackGain.connect(actx.destination);
    fn();
    const d = (await actx.startRendering()).getChannelData(0), w = SR/20|0; let peak = 0, best = 0, sum = 0, last = 0;
    for(let i=0;i<d.length;i+=w){ let e = 0; for(let j=i;j<Math.min(d.length,i+w);j++){ const v = d[j]; e += v*v; const a = Math.abs(v); if(a > peak) peak = a; if(a > 0.004) last = j; } sum += e; best = Math.max(best, e/w); }
    const db = x=> (10*Math.log10(x + 1e-9)).toFixed(1);
    res.push(`${name.padEnd(26)} peak ${peak.toFixed(2)}  最大50ms ${db(best).padStart(6)}dB  平均 ${db(sum/d.length).padStart(6)}dB  長さ ${(last/SR).toFixed(2)}s`);
    if(wav){ wavs[name] = Array.from(d, v=> Math.max(-32768, Math.min(32767, v*32767|0))); }
  };
  const se = ['fire','hitDealt','hitTaken','kill','miss','pickup','train','noGuts','zoneWarn','fanfare','sad','jakiin','step','dash','ping','revive'].filter(n=> SE_DEFS[n]);
  for(const n of se){
    const list = n === 'fire' ? ['single','burst','aoe'].map(kind=>({ kind, dur:1.6 })) : n === 'step' ? ['dirt','snow','rock','wet'].map(kind=>({ kind })) : [{}];
    for(const o of list) await render(n + (o.kind ? ':'+o.kind : ''), 5, ()=>{ seCurrentBoost = SE_VOL_BOOST[n] || 1; SE_DEFS[n](0.02, o); });
  }
  if(typeof SE_FLAVOR !== 'undefined') for(const el of ['fire','aqua','leaf','spark','rock','ark','fox','zan','mocchi']) await render('fire:single '+el, 2, ()=>{ seCurrentBoost = SE_VOL_BOOST.fire; SE_DEFS.fire(0.02, { kind:'single', el }); });
  currentMap = MAPS.wild; bgmState.current = 'battle';
  for(const lv of [0,1,2]) await render('曲 lv'+lv, 40, ()=>{ bgmState.intensity = lv; const d = bgmStepDur(); for(let s=0;s*d<38;s++) bgmBattleStep(s + 128, 0.05 + s*d, lv); });
  if(typeof matchAmbStart === 'function') for(const [land, ws] of Object.entries(THEME_WEATHERS)) for(const w of new Set(ws))
    await render(`環境 ${land}/${w}`, 8, ()=>{ matchAmb.out = null; matchAmbStart('x', land, w); for(const s of matchAmb.calls) AMB_CALLS[s.c[0]](2 + Math.random()*4); });
  return { res, wavs };
}, !!WAV);
console.log(out.res.join('\n'));
if(WAV){ fs.mkdirSync(WAV, { recursive:true }); for(const [n, a] of Object.entries(out.wavs)){ const d = Buffer.from(Int16Array.from(a).buffer), h = Buffer.alloc(44); h.write('RIFF',0); h.writeUInt32LE(36+d.length,4); h.write('WAVEfmt ',8); h.writeUInt32LE(16,16); h.writeUInt16LE(1,20); h.writeUInt16LE(1,22); h.writeUInt32LE(24000,24); h.writeUInt32LE(48000,28); h.writeUInt16LE(2,32); h.writeUInt16LE(16,34); h.write('data',36); h.writeUInt32LE(d.length,40); fs.writeFileSync(path.join(WAV, n.replace(/[^\w぀-鿿]+/g,'_')+'.wav'), Buffer.concat([h, d])); } }
await b.close(); server.close();
