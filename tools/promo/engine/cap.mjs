/* 本物のゲーム画面を、作り物の時計で1コマずつ撮る。
   node cap.mjs <film> <場面> <出し先(WORK からの相対)> <コマ,コマ,…> [幅のpx=1920] */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { playwright, GL, ROOT, WORK, pad, loadFilm } from './env.mjs';
import { sceneOf } from './scenes.mjs';
import { okMon } from './rules.js';
const [filmId, name, rel, list, px='1920'] = process.argv.slice(2), film = await loadFilm(filmId), S = sceneOf(film, name);
if(!S){ console.log('場面がありません', name); process.exit(2); }
const dir = path.join(WORK, rel), want = new Set(list.split(',').map(Number).filter(f=> !fs.existsSync(`${dir}/${pad(f, 4)}.jpg`)));
if(!want.size) process.exit(0);
fs.mkdirSync(dir, { recursive:true });
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.mp3':'audio/mpeg','.m4a':'audio/mp4','.mp4':'video/mp4','.webm':'video/webm'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('sw.js')||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}if(f.endsWith('cine3d.js')){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(fs.readFileSync(f,'utf8').replace('spin:2.4, stagger:.15, fall:.30','spin:3.0, stagger:.125, fall:.25'));}r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const b=await playwright().chromium.launch({args:GL});
const init=(o)=>{
  const RT=window.setTimeout.bind(window),RD=Date,base=new RD(o.date).getTime();let vt=0,id=1;const tm=new Map();let raf=new Map();
  performance.now=()=>vt;Date=class extends RD{constructor(...a){a.length?super(...a):super(base+vt);}static now(){return base+vt;}};
  window.setTimeout=(f,d=0,...a)=>{const i=id++;tm.set(i,{at:vt+Math.max(0,+d||0),f,a});return i;};window.setInterval=(f,d=0,...a)=>{const i=id++;tm.set(i,{at:vt+Math.max(4,+d||4),ev:Math.max(4,+d||4),f,a});return i;};
  window.clearTimeout=window.clearInterval=i=>{tm.delete(i);};window.requestAnimationFrame=f=>{const i=id++;raf.set(i,f);return i;};window.cancelAnimationFrame=i=>{raf.delete(i);};
  const an=new WeakMap();
  window.__css=(dt)=>{for(const a of document.getAnimations()){try{let t=an.get(a);if(t==null){t=a.currentTime||0;a.pause();}else t+=dt;an.set(a,t);const e=a.effect&&a.effect.getComputedTiming().endTime;if(e!=null&&e!==Infinity&&t>=e)a.finish();else a.currentTime=t;}catch(e){}}};
  window.__adv=(ms,css)=>{vt+=ms;for(let g=0;g<4;g++){const due=[...tm].filter(([,x])=>x.at<=vt).sort((a,b)=>a[1].at-b[1].at);if(!due.length)break;for(const [i,x] of due){if(!tm.has(i))continue;if(x.ev)x.at+=Math.max(x.ev,vt-x.at-x.ev);else tm.delete(i);try{typeof x.f==='function'&&x.f(...x.a);}catch(e){console.error('timer',e&&e.message);}}}
    const q=raf;raf=new Map();for(const f of q.values()){try{f(vt);}catch(e){console.error('raf',e&&e.stack);}}if(css)window.__css(ms);};
  window.__live=true;(function pump(){if(window.__live)window.__adv(33,false);RT(pump,window.__live?12:40);})();
  let s=o.seed||7;const R=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};Math.random=R;window.__seed=v=>{s=v;};
  localStorage.setItem('aramon_tutorial_v1',JSON.stringify({state:'done'}));for(const k in o.ls||{})localStorage.setItem(k,typeof o.ls[k]==='string'?o.ls[k]:JSON.stringify(o.ls[k]));
};
{ const w=S.w||934,h=S.h||391,k=+px/w;
  const p=await b.newPage({viewport:{width:w,height:h},screen:{width:w,height:h},deviceScaleFactor:k,isMobile:true,hasTouch:true});
  p.on('pageerror',e=>console.log(name,'ERR',String(e).slice(0,300)));p.on('console',m=>{if(m.type()==='error'&&!/404|ERR_|firebase/i.test(m.text()))console.log(name,m.text().slice(0,300));});
  await p.addInitScript(init,{date:S.date||(film.post||'2026-12-27')+'T20:00:00+09:00',seed:S.seed,ls:{aramon_player_name_v1:'レッド',aramon_mastermons_v1:{fire:{element:'fire',name:'レッド',level:62,exp:0,tickets:5,stats:{life:210,power:260,wisdom:180,accuracy:190,evasion:140,vitality:170}}},...S.ls}});
  /* 出してはいけないスキンの立体を読みにいったら、その素材は使わせない */
  const bad=new Set();p.on('request',q=>{const m=q.url().match(/\/models\/([a-z0-9_]+)\.glb/);if(m&&!okMon(m[1]))bad.add(m[1]);});
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
  await p.waitForFunction(()=>window.__aramonMon3D&&window.__aramonCine&&!document.getElementById('titleTapStart').classList.contains('hidden'),null,{timeout:90000,polling:200}).catch(()=>console.log('title待ち失敗'));
  if(!S.title){await p.evaluate(()=>document.getElementById('titleScreen').click());await p.waitForTimeout(900);
    await p.evaluate(()=>{showLoginBonusPopup=()=>{};document.querySelectorAll('.mastermon-confirm-overlay:not(.hidden)').forEach(o=>o.classList.add('hidden'));});}
  const ev=async(x,a)=>{if(x)try{return await p.evaluate(x,a);}catch(e){console.log(name,'EV',String(e).slice(0,400));}};
  await ev(S.setup);if(S.waitFor)await p.waitForFunction(S.waitFor,null,{timeout:90000,polling:300}).catch(()=>console.log(name,'waitFor失敗'));await p.waitForTimeout(S.wait??1500);
  await p.evaluate(()=>{window.__live=false;});await p.waitForTimeout(60);await p.evaluate(()=>window.__css(0));
  await ev(S.begin);await p.waitForTimeout(S.wait2||0);
  const z=Math.max(...want)+1,skip=want.size<z*.6;const cdp=await p.context().newCDPSession(p);const dt=1000/24*(S.speed||1);const t0=Date.now();let shots=0;
  if(S.each)await p.evaluate(s=>{window.__each=eval(s);},'('+S.each+')');const sub=S.sub||2;if(skip)await p.evaluate(()=>{window.__r0=window.render;window.render=()=>{if(!window.__skip)window.__r0();};});
  for(let f=0;f<z;f++){
    const on=want.has(f);if(skip)await p.evaluate(v=>{window.__skip=v;},!on&&!want.has(f+1));
    await p.evaluate(([f,dt,sub,want])=>{for(let i=0;i<sub;i++){if(window.__each)try{window.__each(f+i/sub,i===0);}catch(e){console.error('each',e.stack);}window.__adv(dt/sub,true);}},[f,dt,sub,on]);
    if(!on)continue;const r=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:96});fs.writeFileSync(`${dir}/${pad(f,4)}.jpg`,Buffer.from(r.data,'base64'));shots++;}
  if(bad.size){for(const f of want)fs.rmSync(`${dir}/${pad(f,4)}.jpg`,{force:true});console.log(`ERR ${name}: 宣伝に出せないスキンが映っています → ${[...bad].join(' ')}`);process.exit(4);}
  console.log(`画面 ${name} ${shots}コマ ${((Date.now()-t0)/1000/Math.max(1,shots)).toFixed(2)}秒/コマ`);await p.close(); }
await b.close();process.exit(0);
