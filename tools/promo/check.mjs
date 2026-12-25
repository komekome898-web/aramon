/* 公開前の決まりの点検。設定(films/<id>.js)とゲームのデータだけで分かることを、撮り始める前に見る。
   ❌=直すまで撮らない / ⚠=人が見て判断する */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { ROOT, FPS } from './engine/env.mjs';
import { patchCheck } from './engine/server.mjs';
import { okMon, OK_BOSSES, NG_WORDS, GACHA_NOTE, URL_LINE } from './engine/rules.js';
import { SC, sceneOf } from './engine/scenes.mjs';

/* data.js を、投稿する日の時計で評価する(ops_check.mjs と同じやり方) */
export function gameData(day){
  const [y, m, d] = day.split('-').map(Number), fixed = new Date(y, m-1, d, 12).getTime();
  class FakeDate extends Date { constructor(...a){ if(a.length) super(...a); else super(fixed); } static now(){ return fixed; } }
  const stub = ()=> new Proxy(function(){}, { get:(t, k)=> k === Symbol.toPrimitive ? ()=> 0 : k === Symbol.iterator ? function*(){} : k === 'length' ? 0 : stub(), apply:()=> stub(), construct:()=> stub(), set:()=> true });
  const store = { getItem:()=> null, setItem(){}, removeItem(){} };
  const c = { Date:FakeDate, console:{ log(){}, warn(){}, error(){} }, localStorage:store, sessionStorage:store, document:stub(), navigator:{ userAgent:'' }, location:{ search:'', href:'' }, Image:function(){ return stub(); }, Audio:function(){ return stub(); }, setTimeout(){}, setInterval(){}, clearTimeout(){}, addEventListener(){}, performance:{ now:()=> 0 }, URLSearchParams, fetch:()=> new Promise(()=>{}) };
  c.window = c; c.self = c; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8') + ';globalThis.__o={SCHEDULE,ELEMENTS,SSR_SKINS,MAPS};', c);
  return c.__o;
}
/* X の数え方: 半角=1、全角=2、280まで。リンクは23 */
export const xLen = (s)=> [...s.replace(/https?:\/\/\S+/g, 'x'.repeat(23))].reduce((a, ch)=> a + (ch.codePointAt(0) <= 0x10FF || (ch >= '\u2000' && ch <= '\u201F') ? 1 : 2), 0);
const dateRe = (day)=>{ const [, m, d] = day.split('-').map(Number); return new RegExp(`(?<!\\d)0?${m}\\s*(?:/|月)\\s*0?${d}(?!\\d)`); };

export function check(film, { log = true } = {}){
  const err = [], warn = [], day = film.post, cuts = film.cuts;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return { err:['post(投稿する日 YYYY-MM-DD)がありません'], warn };
  let G; try{ G = gameData(day); }catch(e){ return { err:['data.js を読めません: ' + e.message], warn }; }
  const words = [], used = new Set(), bosses = new Set(); let gacha = false, frames = 0;
  for(const c of cuts){
    frames += c.n;
    for(const t of c.tx || []) words.push(t.s || '', ...(t.v ? t.v.slice(0, 2) : []), t.sub || '');
    if(c.k === 'h'){
      const p = film.shots?.[c.src];
      if(p){ for(const k of [p.mon, ...(p.mons || [])].filter(Boolean)) (OK_BOSSES.includes(k) ? bosses : used).add(k); }
      if(c.s + Math.round((c.n-1)*(c.sp || 1)) >= 400) err.push(`${c.src}: コマが長すぎます`);
    }else{
      let s = null; try{ s = sceneOf(film, c.src); }catch(e){ err.push(e.message); continue; }
      if(!s){ err.push(`場面「${c.src}」がありません(使える場面: ${Object.keys(SC).join(' ')})`); continue; }
      const p = film.scenes?.[c.src]; for(const k of [p?.el, p?.sk, ...(p?.foes || [])].filter(Boolean)) used.add(k);
      if(/^(gacha|gresult|ssr_)/.test(c.src) || p?.gacha) gacha = true;
      if(p?.from && p.from > day) film.unreleased = [...(film.unreleased || []), { what:p.label || c.src, date:p.from }];
    }
  }
  for(const k of used){
    if(!okMon(k)) err.push(`「${k}」は宣伝に出せません(荒モン独自と言えるスキンの一覧に無い → engine/rules.js)`);
    else if(!G.ELEMENTS[k] && !G.SSR_SKINS[k] && !fs.existsSync(path.join(ROOT, 'models', k + '.glb'))) err.push(`モンスター「${k}」がありません`);
    if(!fs.existsSync(path.join(ROOT, 'models', k + '.glb')) && !G.SSR_SKINS[k]) warn.push(`「${k}」に立体がありません`);
  }
  if(film.end) words.push(film.end.line, film.end.sub || '');
  const text = film.text || '', reply = film.reply ?? URL_LINE, all = [...words, text].join('\n'), low = all.toLowerCase();
  for(const w of NG_WORDS) if(low.includes(w.toLowerCase())) err.push(`他社の作品・会社の言葉「${w}」が入っています`);
  /* まだ出ていないもの: 予定表(SCHEDULE.release)と投稿日を比べる。出る日が画面か投稿文に無ければ止める */
  const rel = [...used].filter(k=> (G.SCHEDULE.release || {})[k] > day).map(k=> ({ what:(G.ELEMENTS[k] || G.SSR_SKINS[k] || {}).label || (G.SSR_SKINS[k] || {}).name || k, date:G.SCHEDULE.release[k] }));
  for(const u of [...rel, ...(film.unreleased || [])]) if(u.date > day){
    const re = dateRe(u.date), on = re.test(words.join('\n')), tx = re.test(text);
    if(!on) err.push(`「${u.what}」は投稿日(${day})にまだ出ていません。動画の文字に出る日(${+u.date.slice(5,7)}/${+u.date.slice(8)})を入れてください`);
    if(text && !tx) err.push(`投稿文に「${u.what}」の出る日(${+u.date.slice(5,7)}/${+u.date.slice(8)})がありません`);
  }
  if(gacha && !words.some(w=> w.includes(GACHA_NOTE))) err.push(`ガチャが映るのに「${GACHA_NOTE}」がありません`);
  if(!text) warn.push('投稿文(text)がまだありません');
  else{ const n = xLen(text); if(n > 280) err.push(`投稿文が長すぎます(${n}/280)`); if(/https?:|\.github\.io/.test(text)) err.push('リンクは本文に入れず、返信(reply)に付けます'); }
  if(reply && reply !== reply.toLowerCase()) err.push('リンクに大文字があります(開けません)');
  const last = cuts[cuts.length-1]; if(film.shots?.[last.src]?.tpl !== 'title' && !['t1','s11'].includes(last.src)) warn.push('最後が題名のカットではありません');
  if(cuts.some(c=> c.n % 4)) warn.push('4コマの倍数でないカットがあります(曲の拍とずれます): ' + cuts.filter(c=> c.n%4).map(c=> c.src).join(' '));
  if(film.sec && frames !== film.sec*FPS) err.push(`長さが ${frames}コマ(${(frames/FPS).toFixed(2)}秒)です。sec:${film.sec} と合いません`);
  for(const m of patchCheck()) err.push('ゲーム側の書き方が変わり、撮影用の差し替えが効きません: ' + m);
  if(log){ err.forEach(e=> console.log('❌ ' + e)); warn.forEach(e=> console.log('⚠ ' + e)); if(!err.length) console.log(`✅ 決まりの点検 問題なし(${(frames/FPS).toFixed(1)}秒 / 投稿文 ${text ? xLen(text) + '/280' : 'なし'})`); }
  return { err, warn };
}
