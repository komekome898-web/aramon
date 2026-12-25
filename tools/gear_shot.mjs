/* 探検の装備を着せた姿を1枚の絵に並べる開発用ツール(ゲーム本体には読み込まない)。
     node tools/gear_shot.mjs 出力.jpg <モデル名>        5セットを前と後ろから(例 warm、suezo_ssr)
     … --sets quake,hush --lv 1,4,8                      見るセットと強化の段を選ぶ
     node tools/gear_shot.mjs 出力.jpg --range 0,12      MODELS の並びの0〜11番目を1セットずつ
   体の形や骨の名前を変えたら、これで見て gear3d.js の FIT(1体ごとの直し)を合わせる。 */
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [,, out, mk, range] = process.argv, T = { '.js':'text/javascript', '.html':'text/html', '.glb':'model/gltf-binary' };
const PAGE = `<body style="margin:0;background:#444"><canvas id=c></canvas><script type=module>
import * as THREE from '/vendor/three.module.min.js';
import { GLTFLoader } from '/vendor/GLTFLoader.js';
import { makeInstance, MODELS } from '/mon3d.js';
import * as G from '/gear3d.js';
const WPN={scout:'longbow',horn:'hornbow',frost:'glacier',blaze:'glacier',apex:'apexbow',quake:'quakegun',hush:'hushbow',magma:'magmagun',verdant:'verdantbow'};
let R,s,cam; const cache={};
window.shot = async (list, cw, ch, cols)=>{ // list: [mk,set,yaw,slots]
  if(!R){ R=new THREE.WebGLRenderer({canvas:c,antialias:true,preserveDrawingBuffer:true}); R.toneMapping=THREE.ACESFilmicToneMapping; R.toneMappingExposure=1.15; R.setScissorTest(true); R.setClearColor(0x4a5058,1);
   s=new THREE.Scene(); s.add(new THREE.HemisphereLight(0xdce8ff,0x6a5240,1.5)); const k=new THREE.DirectionalLight(0xfff0da,3.4); k.position.set(-2.4,3.2,3.2); s.add(k); const b=new THREE.DirectionalLight(0xffa566,2.2); b.position.set(2.2,2.2,-3); s.add(b); cam=new THREE.PerspectiveCamera(22,cw/ch,.1,50);}
  const rows=Math.ceil(list.length/cols); R.setSize(cols*cw,rows*ch,false); c.style.width=cols*cw+'px';
  let i=0; for(const [mk,set,yaw,no] of list){ let m=cache[mk]; if(!m){ const g=await new GLTFLoader().loadAsync('/models/'+mk+'.glb'); const base=g.scene.getObjectByName('monster')||g.scene; m=cache[mk]={base,info:base.userData}; base.traverse(o=>{if(o.isSkinnedMesh){m.mat=o.material;}}); m.mat.envMapIntensity=0; }
   const it=makeInstance(m,1); it.root.visible=true; if(it.lod[1]) it.lod[1].visible=false; if(it.glow){it.mat.emissiveMap=it.mat.map;it.mat.emissive.setScalar(it.glow);} s.add(it.root);
   if(set) G.dressGear(it,mk,{head:set,body:set,arms:set,weapon:WPN[set],weaponSet:set,lv:{head:no,body:no,arms:no,weapon:no}},R);
   for(let q=0;q<20;q++) it.rig.update(.05,{}); G.tickGear(it,1,1,0); it.root.rotation.y=yaw;
   const z=it.bound/1.75, d=Math.max(2.6,2.75*z/(cw/ch))/2/Math.tan(11*Math.PI/180); cam.position.set(0,1.3,d); cam.lookAt(0,1.12,0);
   const x=(i%cols)*cw,y=(rows-1-(i/cols|0))*ch; R.setViewport(x,y,cw,ch); R.setScissor(x,y,cw,ch); R.render(s,cam); G.undress(it); it.root.removeFromParent(); i++; }
  return 1; };
window.keys=Object.keys(MODELS); window.ok=1;
</script></body>`;
const sv = http.createServer((q, r)=>{ const p = decodeURIComponent(q.url.split('?')[0]); if(p === '/g.html'){ r.writeHead(200, { 'content-type':'text/html' }); r.end(PAGE); return; } fs.readFile(root + p, (e, d)=>{ r.writeHead(e ? 404 : 200, { 'content-type':T[path.extname(p)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(0);
const b = await chromium.launch({ args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport:{ width:1600, height:1000 } });
p.on('console', m=>{ if(m.type() === 'error') console.log(m.text().slice(0, 900)); }); p.on('pageerror', e=> console.log('エラー', e.message));
await p.goto(`http://localhost:${sv.address().port}/g.html`); await p.waitForFunction('window.ok');
const A = process.argv, setArg = A.includes('--sets') ? A[A.indexOf('--sets') + 1].split(',') : null, lvs = A.includes('--lv') ? A[A.indexOf('--lv') + 1].split(',').map(Number) : [1];
const keys = await p.evaluate('keys'), sets = setArg || ['scout', 'horn', 'frost', 'blaze', 'apex']; let list, cw = A.includes('--w') ? +A[A.indexOf('--w') + 1] : 330, ch = Math.round(cw*1.15), cols = 5;
if(mk === '--range'){ const [a, z] = (range || '0,12').split(',').map(Number); cw = 260; ch = 290; cols = 6; list = keys.slice(a, z).flatMap((k, i)=> [[k, sets[(i + a) % sets.length], -.42], [k, sets[(i + a) % sets.length], 2.6]]); }
else { cols = sets.length; list = lvs.flatMap(l=> [...sets.map(s=> [mk, s, -.42, l]), ...sets.map(s=> [mk, s, 2.7, l])]); }
await p.evaluate(([l, w, h, c])=> shot(l, w, h, c), [list, cw, ch, cols]);
const u = await p.evaluate(()=> document.getElementById('c').toDataURL('image/jpeg', .9)); fs.writeFileSync(out, Buffer.from(u.split(',')[1], 'base64')); await b.close(); sv.close();
