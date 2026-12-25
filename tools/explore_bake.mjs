/* 探検の素材・拾い物・装備の立体を、ゲームで使う絵に焼く開発用ツール(ゲーム本体には読み込まない)。
     node tools/explore_bake.mjs            全部焼いて images/explore/ へ書く
     node tools/explore_bake.mjs --only boss_horn,apex_body --sheet /tmp/a.jpg    一部だけ見る(書かない)
     node tools/explore_bake.mjs --new      まだ絵が無い物だけ焼く(items.webp は焼き直す)。素材や装備を足したときはこれ
   出力: images/explore/items.webp(拾い物。横=向き FRAMES 枚・縦=種類。並びは explore_loot.js の EXPLORE_ITEM_ROWS)
         images/explore/forge_bg.webp(工房の背景。--only forge でこれだけ焼く)
         images/explore/camp_bg.webp(結果画面の背景。--only camp)
         images/explore/ico_<キー>.webp(素材・拾い物・装備の1枚絵)
         images/training/(トレーニングの絵10枚と育てる画面の背景。--only training でこれだけ焼く。形は training_items.js)
         images/expedition/(遠征の行き先6枚。--only expedition。--only expedition:abyss で1枚だけ。形は expedition_scenes.js)
   形は tools/explore_items.js、装備の形と色は gear3d.js、装備の一覧は data.js の EXPLORE_GEAR。どれかを変えたら焼き直す。 */
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'images/explore');
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n)=>{ const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const only = arg('--only'), sheet = arg('--sheet'), fresh = process.argv.includes('--new');
const dataSrc = fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8'), lootSrc = fs.readFileSync(path.join(ROOT, 'explore_loot.js'), 'utf8');
const table = (name)=>{ const a = dataSrc.indexOf(`const ${name} = {`), b = dataSrc.indexOf('\n};', a); return new Function(`return ${dataSrc.slice(dataSrc.indexOf('{', a), b + 2)}`)(); };
const GEAR = table('EXPLORE_GEAR'), ROWS = new Function(`return ${lootSrc.match(/EXPLORE_ITEM_ROWS = (\[[^\]]*\])/)[1]}`)();
const FRAMES = +lootSrc.match(/EXPLORE_ITEM_FRAMES = (\d+)/)[1], PX = +lootSrc.match(/EXPLORE_ITEM_PX = (\d+)/)[1], ICON = 192;
const TYPE = { '.js':'text/javascript', '.html':'text/html', '.glb':'model/gltf-binary' };
const PAGE = `<canvas id=c></canvas><script type=module>
import * as THREE from '/vendor/three.module.min.js'; import { GLTFLoader } from '/vendor/GLTFLoader.js'; import { makeInstance } from '/mon3d.js';
import { dressGear, undress, tickGear, gearEnv, kit, helmParts } from '/gear3d.js'; import { JEWELS, itemOf, weaponItem, lootItem, gauntletItem, forgeScene, campScene } from '/tools/explore_items.js'; import { TRAINING, trainingItem, trainingScene } from '/tools/training_items.js'; import { EXPEDITION_IDS, EXPEDITION_FOG, expeditionScene } from '/tools/expedition_scenes.js';
const R = new THREE.WebGLRenderer({ canvas:c, antialias:true, alpha:true, premultipliedAlpha:true, preserveDrawingBuffer:true }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.setClearColor(0, 0);
const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xdce8ff, 0x6a5240, .9)); const k = new THREE.DirectionalLight(0xfff0da, 2.6), b = new THREE.DirectionalLight(0x9fc4ff, 2.0); k.position.set(-2.4, 3.4, 3.4); b.position.set(2.8, 1.8, -3); s.add(k, b); s.environment = gearEnv(R);
const cam = new THREE.PerspectiveCamera(20, 1, .1, 60), cut = document.createElement('canvas');
const LOOT = { heal_s:'oilS', heal_m:'oilM', heal_l:'oilL', guts:'guts' }, SCOPE = { scope2x:2, scope4x:4, scope8x:8 };
const make = (key)=> LOOT[key] ? lootItem(LOOT[key]) : SCOPE[key] ? itemOf('scope', SCOPE[key], s.environment) : key === 'longbow' ? weaponItem('longbow', 'scout', s.environment) : itemOf(key, undefined, s.environment);
/* 物を全部入る大きさにそろえて真ん中へ */
function centre(o){ const B = new THREE.Box3().setFromObject(o, true), S = B.getBoundingSphere(new THREE.Sphere()), C = B.getCenter(new THREE.Vector3()), h = new THREE.Group(), z = B.getSize(new THREE.Vector3()); o.position.sub(C); h.add(o); h.scale.setScalar(2.1/Math.max(z.x, z.y, S.radius*1.05)); return h; }
const view = (pitch, look = 0)=>{ const d = 2.62/2/Math.tan(10*Math.PI/180); cam.position.set(0, Math.sin(pitch)*d + look, Math.cos(pitch)*d); cam.lookAt(0, look, 0); };
const grab = (px)=>{ cut.width = cut.height = px; const g = cut.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, px, px); return cut.toDataURL('image/webp', .9); };
window.jewels = JEWELS; window.training = Object.keys(TRAINING);
window.icon = (key, px)=>{ const h = centre(TRAINING[key] ? trainingItem(key, s.environment) : make(key)); s.add(h); R.setSize(px*2, px*2, false); view(.22); h.rotation.y = TRAINING[key] ? 0 : -.25; R.render(s, cam); h.removeFromParent(); const u = grab(px); return TRAINING[key] ? trimmed(px) : u; };
/* まわりの透明な余白を切り落とす(札の中で大きく見せる) */
const trimmed = (px)=>{ const d = cut.getContext('2d').getImageData(0, 0, px, px).data; let a = px, b = px, c = 0, e = 0; for(let y=0;y<px;y++) for(let x=0;x<px;x++) if(d[(y*px + x)*4 + 3] > 12){ a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y); }
  const o = document.createElement('canvas'); o.width = c - a + 1; o.height = e - b + 1; o.getContext('2d').drawImage(cut, -a, -b); return o.toDataURL('image/webp', .9); };
window.strip = (keys, F, PX)=>{ const out = document.createElement('canvas'); out.width = F*PX; out.height = keys.length*PX; const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; R.setSize(PX*2, PX*2, false); view(.24);
  keys.forEach((key, r)=>{ const h = centre(make(key)); s.add(h); for(let i=0;i<F;i++){ h.rotation.y = i/F*Math.PI*2; R.render(s, cam); g.drawImage(R.domElement, i*PX, r*PX, PX, PX); } h.removeFromParent(); }); return out.toDataURL('image/webp', .86); };
const mans = {}, MAN = { head:'tsukasa_ssr', body:'tsukasa_ssr' };   // 体を消して装備だけを撮る人型(部位ごとに形のきれいなもの)
window.gear = async (slot, set, kind, px)=>{ R.setSize(px*2, px*2, false);
  if(slot === 'weapon' || slot === 'arms'){ const h = centre(slot === 'arms' ? gauntletItem(set, s.environment) : weaponItem(kind, set, s.environment)); s.add(h); view(.05); R.render(s, cam); h.removeFromParent(); return grab(px); }
  const mk = MAN[slot]; let man = mans[mk];
  if(!man){ const g = await new GLTFLoader().loadAsync('/models/' + mk + '.glb'), base = g.scene.getObjectByName('monster') || g.scene; let mat; base.traverse(o=>{ if(o.isSkinnedMesh) mat = o.material; }); man = makeInstance({ base, info:base.userData, mat }, 1); man.root.visible = true; if(man.lod[1]) man.lod[1].visible = false; man.mat.visible = false; mans[mk] = man; }
  s.add(man.root); dressGear(man, mk, { [slot]:set }, R); tickGear(man, .4, 1, 0); man.root.rotation.y = -.48;
  const G = man.gear, m = G.shells[0].geometry, P = m.attributes.position, M = m.attributes.gearMask, bi = slot === 'head' ? 0 : 1, B = new THREE.Box3(), v = new THREE.Vector3();
  man.root.updateMatrixWorld(true); const ix = G.shells[0].geometry.index; for(let i=0;i<ix.count;i++){ const q = ix.array[i]; if(M.getComponent(q, bi) > .5) B.expandByPoint(G.shells[0].getVertexPosition(q, v).applyMatrix4(man.root.matrixWorld)); }
  man.root.traverse(o=>{ if(!o.isMesh || G.shells.includes(o)) return; for(let q=o;q;q=q.parent) if(G.hard.includes(q)) return; o.layers.disableAll(); });   // 体の毛足や髪(別のメッシュ)も写さない
  G.hard.forEach(h=>{ if(h.visible) B.expandByObject(h, true); }); const C = B.getCenter(new THREE.Vector3()), z = B.getSize(new THREE.Vector3()), k = 2.36/Math.max(z.x, z.y), o = new THREE.Group();
  o.scale.setScalar(k); o.position.copy(C).multiplyScalar(-k); s.add(o); o.add(man.root); view(slot === 'body' ? .10 : .16); R.render(s, cam); undress(man); man.root.removeFromParent(); o.removeFromParent(); return grab(px); };
window.forge = async (w, h)=>{ const s2 = new THREE.Scene(); s2.background = new THREE.Color(0x0a0806); const items = [['helm', 'horn', 3.3, 3.45], ['helm', 'frost', 4.7, 3.45], ['helm', 'blaze', 6.1, 3.45], ['arm', 'scout', 3.2, 2.05], ['arm', 'blaze', 4.4, 2.05], ['arm', 'apex', 5.6, 2.05], ['arm', 'frost', 6.8, 2.05]].map(([k, t, x, y])=> [k === 'arm' ? centre(gauntletItem(t, gearEnv(R))) : (()=>{ const g = new THREE.Group(), K = kit(t, gearEnv(R)), d = new THREE.SphereGeometry(.42, 24, 14, 0, Math.PI*2, 0, Math.PI*.55); g.add(new THREE.Mesh(d, K.base)); g.children[0].position.y = -.40; g.add(helmParts(t, K)); return g; })(), x, y, k === 'arm' ? .40 : 1.0]);
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.setSize(w, h, false); const G = forgeScene(gearEnv(R), items); s2.add(G); const cm = new THREE.PerspectiveCamera(36, w/h, .1, 60); cm.position.set(.4, 2.5, 8.6); cm.lookAt(.4, 2.05, 0); R.render(s2, cm); const c2 = document.createElement('canvas'); c2.width = w/1.5; c2.height = h/1.5; const g = c2.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, c2.width, c2.height); R.shadowMap.enabled = false; return c2.toDataURL('image/webp', .82); };
window.camp = (w, h)=>{ const s2 = new THREE.Scene(); s2.fog = new THREE.Fog(0x6a4a5c, 14, 46); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.setSize(w, h, false); s2.add(campScene(gearEnv(R))); const cm = new THREE.PerspectiveCamera(38, w/h, .1, 120); cm.position.set(-.4, 1.9, 8.8); cm.lookAt(-.2, 1.75, 0); R.render(s2, cm); const c2 = document.createElement('canvas'); c2.width = w/1.5; c2.height = h/1.5; const g = c2.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, c2.width, c2.height); R.shadowMap.enabled = false; return c2.toDataURL('image/webp', .82); };
window.expeditionIds = EXPEDITION_IDS; window.expeditionBg = (id, w, h)=>{ const s2 = new THREE.Scene(); s2.fog = new THREE.Fog(...EXPEDITION_FOG[id]); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.setSize(w, h, false); s2.add(expeditionScene(id, gearEnv(R))); const cm = new THREE.PerspectiveCamera(32, w/h, .1, 140); cm.position.set(0, 2.3, 11.6); cm.lookAt(0, 2.55, 0); R.render(s2, cm); const c2 = document.createElement('canvas'); c2.width = w/1.5; c2.height = h/1.5; const g = c2.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, c2.width, c2.height); R.shadowMap.enabled = false; return c2.toDataURL('image/webp', .82); };
window.trainBg = (w, h)=>{ const s2 = new THREE.Scene(); s2.fog = new THREE.Fog(0xf0d4a4, 16, 62); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.setSize(w, h, false); s2.add(trainingScene(gearEnv(R))); const cm = new THREE.PerspectiveCamera(38, w/h, .1, 120); cm.position.set(-.2, 2.1, 9.2); cm.lookAt(-.1, 1.55, 0); R.render(s2, cm); const c2 = document.createElement('canvas'); c2.width = w/1.5; c2.height = h/1.5; const g = c2.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, c2.width, c2.height); R.shadowMap.enabled = false; return c2.toDataURL('image/webp', .82); };
window.ok = 1;</script>`;
const server = http.createServer((q, r)=>{ const p = decodeURIComponent(q.url.split('?')[0]); if(p === '/bake.html'){ r.writeHead(200, { 'content-type':'text/html' }); r.end(PAGE); return; } fs.readFile(path.join(ROOT, p), (e, d)=>{ r.writeHead(e ? 404 : 200, { 'content-type':TYPE[path.extname(p)] || 'application/octet-stream' }); r.end(e ? '' : d); }); }).listen(0);
const browser = await chromium.launch({ args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
page.on('pageerror', e=> console.log('エラー', e.message)); page.on('console', m=>{ if(m.type() === 'error') console.log(m.text().slice(0, 600)); });
await page.goto(`http://localhost:${server.address().port}/bake.html`); await page.waitForFunction('window.ok');
const buf = (u)=> Buffer.from(u.split(',')[1], 'base64'), want = (only === 'forge' || only === 'camp' || /^expedition/.test(only)) ? [] : only === 'training' ? await page.evaluate(()=> training) : only ? only.split(',') : [...ROWS, ...Object.keys(GEAR), ...await page.evaluate(()=> jewels)].filter(k=> !fresh || !fs.existsSync(path.join(OUT, `ico_${k}.webp`))), made = {};
for(const k of want){ const g = GEAR[k]; made[k] = g && !ROWS.includes(k) ? await page.evaluate(([a, b, c, p])=> gear(a, b, c, p), [g.slot, g.set, g.sniper, ICON]) : await page.evaluate(([a, p])=> icon(a, p), [k, only === 'training' ? 256 : ICON]); }
if(!only){ fs.mkdirSync(OUT, { recursive:true }); for(const k in made) fs.writeFileSync(path.join(OUT, `ico_${k}.webp`), buf(made[k]));
  fs.writeFileSync(path.join(OUT, 'items.webp'), buf(await page.evaluate(([a, f, p])=> strip(a, f, p), [ROWS, FRAMES, PX]))); console.log(`${want.length}枚と items.webp を書きました`); }
if(!only && !fresh || only === 'forge') fs.writeFileSync(path.join(OUT, 'forge_bg.webp'), buf(await page.evaluate(()=> forge(1920, 960))));
if(!only && !fresh || only === 'camp') fs.writeFileSync(path.join(OUT, 'camp_bg.webp'), buf(await page.evaluate(()=> camp(1920, 960))));
if(/^expedition/.test(only)){ const T = path.join(ROOT, 'images/expedition'); fs.mkdirSync(T, { recursive:true }); for(const id of only.split(':')[1]?.split('+') || await page.evaluate(()=> expeditionIds)) fs.writeFileSync(path.join(T, `${id}.webp`), buf(await page.evaluate(i=> expeditionBg(i, 1800, 720), id))); }
if(only === 'training'){ const T = path.join(ROOT, 'images/training'); fs.mkdirSync(T, { recursive:true }); for(const k in made) fs.writeFileSync(path.join(T, `${k}.webp`), buf(made[k])); fs.writeFileSync(path.join(T, 'bg.webp'), buf(await page.evaluate(()=> trainBg(1920, 960)))); }
if(sheet && only !== 'forge'){ const u = await page.evaluate(async ([m])=>{ const ks = Object.keys(m), n = 7, z = 192, c = document.createElement('canvas'); c.width = n*z; c.height = Math.ceil(ks.length/n)*z; const g = c.getContext('2d'); g.fillStyle = '#2a3038'; g.fillRect(0, 0, c.width, c.height); let i = 0; for(const k of ks){ const im = new Image(); im.src = m[k]; await im.decode(); g.drawImage(im, i%n*z, (i/n | 0)*z, z, z); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(k, i%n*z + 4, (i/n | 0)*z + 14); i++; } return c.toDataURL('image/jpeg', .9); }, [made]); fs.writeFileSync(sheet, buf(u)); }
await browser.close(); server.close();
