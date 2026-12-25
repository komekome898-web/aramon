/* 段位の紋章を焼く開発用ツール(ゲーム本体には読み込まない)。
     node tools/rank_bake.mjs                    全部焼いて images/ranks/ へ書く
     node tools/rank_bake.mjs --sheet /tmp/a.jpg 重ねた姿と小さい姿を1枚で見る(書かない)。--frame s4 で飾り枠を選ぶ
   出力: <段位id>.webp / div1〜3.webp(区分の札)/ frame_<シーズンid>.webp(飾り枠)。大小2つ(_s=小さく出す場所用)。
   全部同じ画角なので、画面では重ねるだけで合う(data.js の rankEmblemHtml)。形は tools/rank_emblems.js。 */
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'images/ranks');
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = n=>{ const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i+1]; };
const PX = 320, SMALL = 96;
const PAGE = `<canvas id=c></canvas><script type=module>
import * as THREE from '/vendor/three.module.min.js'; import { EMBLEMS, FRAMES, divPlate, setEnv } from '/tools/rank_emblems.js';
const R = new THREE.WebGLRenderer({ canvas:c, antialias:true, alpha:true, premultipliedAlpha:true, preserveDrawingBuffer:true }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
// 映り込む部屋: 正面は明るい灰、上に大きな明かり、下と横に暗い帯(金属の面ごとに明暗が出る)
const studio = ()=>{ const q = new THREE.Scene(), box = (x, y, z, w, h, d, v, c = 0xffffff)=>{ const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color:new THREE.Color(c).multiplyScalar(v) })); m.position.set(x, y, z); q.add(m); };
  q.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side:THREE.BackSide, vertexShader:'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader:'varying vec3 p; void main(){ float u = p.y; vec3 c = mix(vec3(.10,.09,.10), vec3(.50,.52,.56), smoothstep(-.55,.35,u)); c = mix(c, vec3(.95,.97,1.), smoothstep(.35,.9,u)); c *= .62 + .55*smoothstep(-.2,.9,p.z); gl_FragColor = vec4(c,1.); }' })));
  box(-7, 9, 8, 7, 1, 6, 9, 0xfff4e4); box(9, 3, 5, 1, 7, 3, 5, 0xdce9ff); box(-10, 0, 4, 1, 6, 1.5, 3); box(0, -9, 6, 9, 1, 3, 1.2, 0xffd2a0); return new THREE.PMREMGenerator(R).fromScene(q, .02).texture; };
const s = new THREE.Scene(), env = studio(); setEnv(env); s.environment = env; s.add(new THREE.HemisphereLight(0xe8f0ff, 0x4a4038, .8));
const key = new THREE.DirectionalLight(0xfff2dc, 3.0), rim = new THREE.DirectionalLight(0x9fc4ff, 1.6), low = new THREE.DirectionalLight(0xffd9b0, .7); key.position.set(-2.2, 3.4, 4.2); rim.position.set(3.2, 1.4, 1.6); low.position.set(0, -3, 2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left:-1.5, right:1.5, top:1.5, bottom:-1.5, near:1, far:12 }); key.shadow.bias = -.002; key.shadow.normalBias = .01; key.shadow.radius = 5; s.add(key, rim, low);
const cam = new THREE.PerspectiveCamera(20, 1, .1, 60), d = 1.24/Math.tan(10*Math.PI/180); cam.position.set(0, .55, d); cam.lookAt(0, 0, 0);
const cv = ()=> document.createElement('canvas');
const shot = (o, px)=>{ o.traverse(m=>{ if(m.isMesh) m.castShadow = m.receiveShadow = true; }); s.add(o); R.setSize(px*2, px*2, false); R.render(s, cam); o.removeFromParent(); const a = cv(); a.width = a.height = px; const g = a.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, px, px); return a; };
const all = { ...EMBLEMS, div1:()=> divPlate(1), div2:()=> divPlate(2), div3:()=> divPlate(3) }; for(const k in FRAMES) all['frame_' + k] = FRAMES[k];
window.names = Object.keys(all);
window.one = (n, px, small)=>{ const a = shot(all[n](), px), b = cv(); b.width = b.height = small; const g = b.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, small, small); return [a, b].map(x=> x.toDataURL('image/webp', .9)); };
window.sheet = (px, fr)=>{ const ids = Object.keys(EMBLEMS), o = cv(), n = 4, H = px + 70; o.width = n*px; o.height = 2*H; const g = o.getContext('2d'); g.fillStyle = '#121a28'; g.fillRect(0, 0, o.width, o.height); g.imageSmoothingQuality = 'high';
  const F = shot(all['frame_' + fr](), px); ids.forEach((id, i)=>{ const x = i%n*px, y = (i/n|0)*H, e = shot(all[id](), px), v = shot(all['div' + (3 - i%3)](), px), L = [i >= 4 && F, e, id !== 'king' && v].filter(Boolean), put = (x, y, z, l)=> l.forEach(q=> g.drawImage(q, x, y, z, z)); put(x, y, px, L); put(x + 10, y + px, 60, L); put(x + 90, y + px + 8, 44, L); put(x + 150, y + px + 14, 28, [e]); put(x + 195, y + px + 18, 20, [e]); }); return o.toDataURL('image/jpeg', .93); };
window.ok = 1;</script>`;
const server = http.createServer((q, r)=>{ const p = decodeURIComponent(q.url.split('?')[0]); if(p === '/b.html'){ r.writeHead(200, { 'content-type':'text/html' }); return r.end(PAGE); } fs.readFile(path.join(ROOT, p), (e, d)=>{ r.writeHead(e ? 404 : 200, { 'content-type':'text/javascript' }); r.end(e ? '' : d); }); }).listen(0);
const browser = await chromium.launch({ args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
page.on('pageerror', e=> console.log('エラー', e.message)); page.on('console', m=>{ if(m.type() === 'error') console.log(m.text().slice(0, 400)); });
await page.goto(`http://localhost:${server.address().port}/b.html`); await page.waitForFunction('window.ok');
const buf = u=> Buffer.from(u.split(',')[1], 'base64');
if(arg('--sheet')) fs.writeFileSync(arg('--sheet'), buf(await page.evaluate(([p, f])=> sheet(p, f), [PX, arg('--frame') || 's3'])));
else { fs.mkdirSync(OUT, { recursive:true }); let n = 0; for(const id of await page.evaluate(()=> names)){ const [a, b] = (await page.evaluate(([i, p, q])=> one(i, p, q), [id, PX, SMALL])).map(buf); n += a.length + b.length; fs.writeFileSync(path.join(OUT, id + '.webp'), a); fs.writeFileSync(path.join(OUT, id + '_s.webp'), b); } console.log(`images/ranks へ書きました ${(n/1024).toFixed(0)}KB`); }
await browser.close(); server.close();
