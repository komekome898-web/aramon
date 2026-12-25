/* 道具用の小さなサーバー。ゲームのファイルはそのまま配り、撮影に要る所だけ配るときに差し替える(ゲーム本体は変えない) */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { ENGINE, PROMO, ROOT, WORK } from './env.mjs';
const M={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.m4a':'audio/mp4','.mp4':'video/mp4','.webm':'video/webm'};
/* 差し替えの表。ゲーム側の書き方が変わって差し替え先が見つからないと「PATCH MISS」を出して止まる(黙って画が変わるのを防ぐ) */
export const MISS=[];
class Src{ constructor(s,u){this.s=s;this.u=u;} rep(a,b){ const n=this.s.replace(a,b); if(n===this.s){const w=this.u+' : '+String(a).slice(0,70);MISS.push(w);console.error('PATCH MISS',w);} this.s=n;return this; } }
const HG=`vec3 HX(vec3 c){c=pow(max(c,vec3(0.)),vec3(2.2));float l=dot(c,vec3(.3,.6,.1));return c*(1.+5.*l*l);}\n`;
const P={
 '/real3d.js':s=>s.rep('guardScene();\n    renderer.render(scene, camera);','guardScene();\n    if(window.__hook) window.__hook({scene,camera,renderer,sun,sky,pano}); else renderer.render(scene, camera);')
   .rep('window.__aramonReal3D = api;','window.__aramonReal3D = api; window.__R3R=()=>renderer;').rep('const SHADOW_MAP    = 1024','const SHADOW_MAP    = 2048').rep('const SHADOW_HALF   = 900','const SHADOW_HALF   = (window.__sh||700)').rep('const SHADOW_AHEAD  = 420','const SHADOW_AHEAD  = (window.__sa||300)'),
 '/fx_vol.js':s=>s.rep("const FIRE_KINDS","export const FIRE_KINDS").rep('const MAX = 900','const MAX = 5000').rep('const BUILD = {','export const BUILD = {').rep('precision highp float;\nuniform sampler2D tNoise; uniform float uT, uA;',m=>'precision highp float;\n'+HG+m.slice(23)).rep('gl_FragColor = vec4(col*a, a);','gl_FragColor = vec4(HX(col)*a, a);').rep('transparent:true, depthTest:false','transparent:true, depthTest:true').rep("new Uint16Array(MAX*6)","new Uint32Array(MAX*6)"),
 '/fx_solid.js':s=>s.rep('matte(){ J.mat = 1; },',`matte(){ J.mat = 1; }, get dt(){ return self.STK ? self.STK.dt || 0 : 0; },
      streak(p, q, w, a, h){ const S = self.STK, v = new THREE.Vector3(q[0], q[2], q[1]); if(S && S.CM) v.applyMatrix4(S.CM); let dx = v.x - p[0], dy = v.z - p[1], dz = v.y - p[2]; const l = Math.hypot(dx, dy, dz), k = l > 260 ? 260/l : 1; if(S && S.LE){ const C = S.cam, z = (p[0]-C.pos.x)*S.LZ.x + (p[2]-C.pos.y)*S.LZ.y + (p[1]-C.pos.z)*S.LZ.z; if(z < 60) return; const g = 1 - z/S.LF, c = C.ap*Math.abs(g); p = [p[0] + S.LE.x*g, p[1] + S.LE.z*g, p[2] + S.LE.y*g]; const w2 = w + Math.min(c*.45, z*.0035); h *= Math.max(.6, Math.pow(w/w2, .3)); w = w2; } this.ray(p, [p[0] + dx*k*1.9, p[1] + dy*k*1.9, p[2] + dz*k*1.9], w, a, h); },`).rep('ramp(core*vW3.z + glow*.75)','ramp(core*vW3.z + glow*min(.75, vW3.z*.55))').rep('MAX_SHARD = 260, MAX_RAY = 900','MAX_SHARD = 600, MAX_RAY = 4000').rep(/precision highp float;/g,'precision highp float;\n'+HG).rep(/gl_FragColor = vec4\((c|clamp\(c, 0\.0, 1\.0\)|ramp\(core\*vW3\.z \+ glow\*min\(\.75, vW3\.z\*\.55\)\))\*a, a\)/g,'gl_FragColor = vec4(HX($1)*a, a)'),
};
export const patched=u=>P[u](new Src(fs.readFileSync(path.join(ROOT,u),'utf8'),u)).s;
export const patchCheck=()=>{MISS.length=0;for(const u in P)patched(u);return [...MISS];};
const MOUNT=[['/film/',ENGINE],['/spec/',path.join(PROMO,'films')],['/work/',WORK]];
export function start(){return new Promise(r=>{const s=http.createServer((q,w)=>{
  const u=decodeURIComponent(q.url.split('?')[0]);
  const m=MOUNT.find(([p])=>u.startsWith(p)),f=m?path.join(m[1],u.slice(m[0].length)):path.join(ROOT,u);
  if(q.method==='POST'){if(!m||m[1]!==WORK){w.writeHead(403);return w.end();}const t=f+'.part',o=fs.createWriteStream(t);q.pipe(o);o.on('finish',()=>{fs.renameSync(t,f);w.writeHead(200);w.end('ok');});return;}
  if(f.endsWith('sw.js')||!fs.existsSync(f)||fs.statSync(f).isDirectory()){w.writeHead(404);return w.end();}
  w.writeHead(200,{'Content-Type':M[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
  if(!m&&P[u])return w.end(patched(u));
  fs.createReadStream(f).pipe(w);});s.listen(0,'127.0.0.1',()=>r({url:'http://127.0.0.1:'+s.address().port,close:()=>s.close()}));});}
