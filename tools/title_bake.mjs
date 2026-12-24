/* 称号の記章を焼く開発用ツール(ゲーム本体には読み込まない)。
     node tools/title_bake.mjs                     全部焼いて images/titles/<id>.webp へ書く
     node tools/title_bake.mjs --only kill8,win25  一部だけ
     node tools/title_bake.mjs --sheet /tmp/a.jpg  一覧を1枚で見る(--only と併用可。書かない)
   絵柄は tools/title_art.js。層を高さの地図に直し、金属・宝石・琺瑯として光を当てる(彫った勲章に見える)。 */
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'images/titles');
let chromium; try{ ({ chromium } = await import('playwright')); }catch{ ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
const arg = n=>{ const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i+1]; };
const PX = 160, PAGE = `<script type=module>
import { TITLE_ART, PLATES, leaves, P } from '/tools/title_art.js';
const N = 480, S = N/108;          // 焼く大きさ。まわりに4ずつ余白
// 材質: 色 / 金属か(1)琺瑯・宝石か(0) / 光るか / ざらつき
const M = { iron:[[.50,.53,.58],1], bronze:[[.80,.47,.24],1], silver:[[.86,.90,.96],1], gold:[[1,.74,.26],1], obsidian:[[.20,.17,.22],1], prism:[[.80,.84,1],1,0,1],
  steel:[[.80,.86,.95],1], leather:[[.40,.22,.12],0], white:[[.95,.94,.90],0], black:[[.035,.03,.045],0], dark:[[.10,.12,.18],0], skin:[[.93,.66,.46],0], rock:[[.36,.31,.31],0],
  ruby:[[.86,.09,.12],0], red:[[.50,.06,.09],0], green:[[.06,.36,.22],0], blue:[[.07,.20,.50],0], purple:[[.28,.10,.46],0], orange:[[.90,.40,.07],0], yellow:[[1,.78,.14],0], leaf:[[.22,.66,.26],0], aqua:[[.10,.72,.86],0], violet:[[.62,.28,.92],0],
  fire:[[1,.34,.05],0,.35], glow:[[1,.16,.07],0,.75], glowY:[[1,.86,.28],0,.65], glowB:[[.30,.72,1],0,.65] };
const TIER = ['iron','bronze','silver','gold','obsidian','prism'], TRIM = ['bronze','gold','gold','silver','gold','gold'];
const cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d', { willReadFrequently:true });
const mask = d=> new Promise((ok, ng)=>{ const im = new Image(); im.onload = ()=>{ cx.clearRect(0,0,N,N); cx.drawImage(im,0,0,N,N); const a = cx.getImageData(0,0,N,N).data, m = new Float32Array(N*N); for(let i=0;i<m.length;i++) m[i] = a[i*4+3]/255; ok(m); }; im.onerror = ng;
  im.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+N+'" height="'+N+'" viewBox="-4 -4 108 108">' + d + '</svg>'); });
// 内側の縁からの距離(2回の1次元の掃き出し)
function edt(m){ const f = new Float32Array(N*N), INF = 1e9; for(let i=0;i<f.length;i++) f[i] = m[i] > .5 ? INF : 0; const v = new Int32Array(N), z = new Float32Array(N+1), g = new Float32Array(N);
  const run = (o, s)=>{ let k = 0; for(let q=0;q<N;q++) g[q] = f[o+q*s]; v[0] = 0; z[0] = -INF; z[1] = INF; for(let q=1;q<N;q++){ let x; do{ const r = v[k]; x = (g[q]+q*q-g[r]-r*r)/(2*q-2*r); }while(x <= z[k] && --k > -1); k++; v[k] = q; z[k] = x; z[k+1] = INF; } k = 0; for(let q=0;q<N;q++){ while(z[k+1] < q) k++; f[o+q*s] = (q-v[k])*(q-v[k]) + g[v[k]]; } };
  for(let x=0;x<N;x++) run(x, N); for(let y=0;y<N;y++) run(y*N, 1); for(let i=0;i<f.length;i++) f[i] = Math.sqrt(f[i])/S; return f; }
function blur(a, r){ const t = new Float32Array(N*N), o = new Float32Array(N*N), w = 2*r+1; for(let p=0;p<2;p++){ const src = p ? o : a; for(let y=0;y<N;y++){ let s = 0; for(let x=-r;x<=r;x++) s += src[y*N+Math.min(N-1,Math.max(0,x))]; for(let x=0;x<N;x++){ t[y*N+x] = s/w; s += src[y*N+Math.min(N-1,x+r+1)] - src[y*N+Math.max(0,x-r)]; } }
  for(let x=0;x<N;x++){ let s = 0; for(let y=-r;y<=r;y++) s += t[Math.min(N-1,Math.max(0,y))*N+x]; for(let y=0;y<N;y++){ o[y*N+x] = s/w; s += t[Math.min(N-1,y+r+1)*N+x] - t[Math.max(0,y-r)*N+x]; } } } return o; }
const sm = (a, b, x)=>{ x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
// 映り込む部屋: 左上の大きな明かり・右の細い明かり・上から下への暗がり
function env(x, y, z){ const up = -y; let v = .07 + .62*sm(-.5, .95, up) ; v += 2.3*Math.exp(-(((x+.45)**2 + (up-.62)**2))/.055); v += .75*Math.exp(-((x-.78)**2)/.014)*sm(-.5,.3,up); v += .35*Math.exp(-((up+.55)**2)/.02); v *= .55 + .45*sm(-.25, .1, up) + .25*Math.exp(-((up+.55)**2)/.03); return v; }
window.bake = async (id, px)=>{
  const A = TITLE_ART[id], pl = PLATES[A.p], tier = TIER[A.t], trim = TRIM[A.t], layers = [];
  if(pl.wreath) layers.push({ d:leaves(), m:A.t === 5 ? 'gold' : tier, h:7, b:4 });
  layers.push({ d:pl.out, m:tier, h:8, b:5, base:0 }, { d:pl.in, m:trim, h:9.2, b:1.2 }, { d:pl.in, m:A.c, h:-4.5, b:2.2, sink:2.2 });
  if(A.t >= 3 && !pl.wreath){ const pts = A.p === 'damage' ? [[50,7.5],[86,29],[86,71],[50,92.5],[14,71],[14,29]] : A.p === 'kill' ? [[15,14.5],[85,14.5],[50,92.5]] : A.p === 'matches' ? [[14.5,10],[85.5,10],[50,91]] : A.p === 'special' ? [] : [[50,8],[92,50],[50,92],[8,50]];
    if(pts.length){ const g = A.t === 4 ? 'ruby' : A.t === 5 ? 'aqua' : 'ruby'; layers.push({ d:pts.map(([x,y])=> '<circle cx="'+x+'" cy="'+y+'" r="4.6"/>').join(''), m:'gold', h:11, b:2 }, { d:pts.map(([x,y])=> P('M'+x+' '+(y-3.4)+'l3.4 3.4-3.4 3.4-3.4-3.4z')).join(''), m:g, h:15, b:3 }); } }
  const H = new Float32Array(N*N), mat = new Array(N*N), al = new Float32Array(N*N), col = new Float32Array(N*N*3), emi = new Float32Array(N*N), met = new Float32Array(N*N), pri = new Float32Array(N*N);
  for(const l of [...layers, ...A.a.map(a=> ({ ...a, h:a.h*.9 + 1 }))]){
    let m = await mask(l.d); const d0 = edt(m); const d = d0, [c, me, em = 0, pr = 0] = M[l.m];
    for(let i=0;i<m.length;i++){ if(m[i] <= .004) continue; let q = l.sink ? d[i] - l.sink : d[i]; if(l.sink && q <= 0) continue; const e = Math.min(1, q/l.b), hh = (l.sink ? 8 + l.h*Math.min(1, q/l.b) : l.h - Math.min(l.b, l.h)*.62*(1-e)*(1 + (1-e)*.25)), a = l.sink ? Math.min(1, q*S) : m[i];
      H[i] = H[i]*(1-a) + hh*a; for(let k=0;k<3;k++) col[i*3+k] = col[i*3+k]*(1-a) + c[k]*a; emi[i] = emi[i]*(1-a) + em*a; met[i] = met[i]*(1-a) + me*a; pri[i] = pri[i]*(1-a) + pr*a; al[i] = Math.max(al[i], a); }
  }
  const Hs = blur(H, 1), wide = blur(H, 9), glow = blur(emi, 12), out = cx.createImageData(N, N), D = out.data;
  for(let y=1;y<N-1;y++) for(let x=1;x<N-1;x++){ const i = y*N+x; if(!al[i]) continue;
    let nx = -(Hs[i+1]-Hs[i-1])*S*.5, ny = -(Hs[i+N]-Hs[i-N])*S*.5, nz = 1; const grain = met[i]*.05*(Math.sin(x*.9+y*1.7)*Math.sin(y*.37-x*.21)); nx += grain; const q = 1/Math.hypot(nx, ny, nz); nx *= q; ny *= q; nz *= q;
    // 視線は正面。すこし上を向けて置いてあるつもりで反射をずらす
    const rx = 2*nz*nx, ry = 2*nz*ny - .32, rz = 2*nz*nz-1, L = [-.45,-.62,.64], df = Math.max(0, nx*L[0]+ny*L[1]+nz*L[2]);
    let sh = 1; for(let k=1;k<=14;k++){ const o = k*1.6, a = Math.round(x + L[0]*o*1.3), b = Math.round(y + L[1]*o*1.3); if(a<0||b<0||a>=N||b>=N) break; const over = (Hs[b*N+a] - Hs[i])*S - o*1.05; if(over > 0) sh = Math.min(sh, 1 - Math.min(.55, over*.09)); }
    const ao = Math.max(.45, Math.min(1.08, 1 - (wide[i]-Hs[i])*.075)), e = env(rx, ry, rz), fres = .05 + .95*Math.pow(1-nz, 4), spec = Math.pow(Math.max(0, rx*L[0]*.8+(ry+.32)*L[1]*.8+rz*.8), 26);
    for(let k=0;k<3;k++){ let c = col[i*3+k]; if(pri[i]) c = c*.45 + .62*(.5+.5*Math.sin(nx*5 + ny*4 + (x+y)*.012 + k*2.1))*pri[i];
      const metal = c*(e*1.18 + df*.32 + .10)*sh*ao + spec*.35*c, enam = c*(.34 + df*.95)*sh*ao + (e*.20*(.25+fres) + spec*.55)*sh;
      let v = metal*met[i] + enam*(1-met[i]) + c*emi[i]*.9 + glow[i]*[.55,.20,.10][k]*.5; v = v*(1+v*.18)/(1+v*.55)*1.30; D[i*4+k] = 255*Math.pow(Math.min(1, Math.max(0, v)), 1/1.42); }
    D[i*4+3] = 255*al[i]; }
  cx.putImageData(out, 0, 0); let c = cv; for(const w of [px*2 < N ? px*2 : N, px]){ const o = document.createElement('canvas'); o.width = o.height = w; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, w); c = o; }
  return c;
};
window.one = async (id, px)=> (await bake(id, px)).toDataURL('image/webp', .9);
window.sheet = async (ids, px)=>{ const n = 9, o = document.createElement('canvas'); o.width = n*px; o.height = Math.ceil(ids.length/n)*(px+40); const g = o.getContext('2d'); g.fillStyle = '#121a28'; g.fillRect(0,0,o.width,o.height); for(let i=0;i<ids.length;i++){ const c = await bake(ids[i], px), x = i%n*px, y = (i/n|0)*(px+40); g.drawImage(c, x, y); g.drawImage(c, x+20, y+px+4, 32, 32); g.drawImage(c, x+64, y+px+10, 20, 20); g.fillStyle = '#9ab'; g.font = '13px sans-serif'; g.fillText(ids[i], x+92, y+px+24); } return o.toDataURL('image/jpeg', .92); };
window.ids = Object.keys(TITLE_ART); window.ok = 1;</script>`;
const server = http.createServer((q, r)=>{ const u = q.url.split('?')[0]; if(u === '/b.html'){ r.writeHead(200, { 'content-type':'text/html' }); return r.end(PAGE); } fs.readFile(path.join(ROOT, u), (e, d)=>{ if(e){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type':'text/javascript' }); r.end(d); }); }).listen(0);
const browser = await chromium.launch(), page = await browser.newPage(); page.on('pageerror', e=> console.log('エラー', e.message));
await page.goto(`http://localhost:${server.address().port}/b.html`); await page.waitForFunction('window.ok');
const all = await page.evaluate(()=> ids), only = arg('--only'), ids = only ? only.split(',') : all, buf = u=> Buffer.from(u.split(',')[1], 'base64');
if(arg('--sheet')) fs.writeFileSync(arg('--sheet'), buf(await page.evaluate(([i, p])=> sheet(i, p), [ids, PX])));
else { fs.mkdirSync(OUT, { recursive:true }); let n = 0; for(const id of ids){ const b = buf(await page.evaluate(([i, p])=> one(i, p), [id, PX])); n += b.length; fs.writeFileSync(path.join(OUT, id + '.webp'), b); } console.log(`${ids.length}枚 ${(n/1024).toFixed(0)}KB`); }
await browser.close(); server.close();
