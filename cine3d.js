/* =====================================================================
   演出の立体(召喚とガチャ)。window.__aramonCine

   ・裏のWebGL 1枚に描き、呼んだ側の2Dキャンバスへ貼る(召喚=試合の画面 / ガチャ=#gachaCanvas)。
     文脈は1つだけ。最初に使うときに作り、作れなければ false を返す(呼ぶ側が従来の絵で描く)
   ・部品は共通: 円盤石(彫りの溝が光る)・紋様の輪・光の柱・衝撃の輪・光のらせん・光の粒
   ・位置と明るさは「始まってからの秒数」だけで決まる式。覚えておく状態が無いので、途中から見えても同じ形になる
   ・石を先に、光をあとに 'lighter' で重ねる
   ・時間割は cine.js の SUMMON_T(召喚)と、このファイルの GACHA_T(ガチャ)
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';

const clamp = (v, a, b)=> v < a ? a : v > b ? b : v;
const seg = (t, a, b)=> clamp((t - a)/(b - a), 0, 1);
const smooth = (x)=> x*x*(3 - 2*x);
const h1 = (n)=>{ const s = Math.sin(n*127.1 + 311.7)*43758.5453; return s - Math.floor(s); };
const DISK_IMG = 'images/summon_disk.png', DISK_C = [259/512, 245/512], DISK_R = 186/512;   // 絵の中の円盤の中心と半径
const MOTES = 170;

let renderer = null, failed = false, scene = null, cam = null, P = null;

function canvasTexture(S, draw, srgb){
  const cv = document.createElement('canvas'); cv.width = cv.height = S; draw(cv.getContext('2d'), S);
  const t = new THREE.CanvasTexture(cv); if(srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* 紋様の輪: 二重の円・目盛り・くさび形の文字・三角の組み合わせ */
function runeTexture(){
  return canvasTexture(512, (g, S)=>{
    g.translate(S/2, S/2); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
    const ring = (r, w)=>{ g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
    ring(246, 3); ring(236, 1.5); ring(186, 2); ring(128, 1.5);
    for(let i=0;i<96;i++){ g.save(); g.rotate(i/96*Math.PI*2); g.fillRect(-.8, -236, 1.6, i%8 ? 6 : 14); g.restore(); }
    for(let i=0;i<24;i++){ g.save(); g.rotate(i/24*Math.PI*2); g.translate(0, -207); g.lineWidth = 3;
      for(let k=0;k<4;k++){ const a = h1(i*7 + k)*16 - 8, b = h1(i*5 + k*3)*22 - 11, c = h1(i*3 + k*11)*16 - 8, d = h1(i + k*17)*22 - 11; g.beginPath(); g.moveTo(a, b); g.lineTo(k%2 ? a : c, k%2 ? d : b); g.stroke(); }
      g.restore(); }
    g.lineWidth = 2;
    for(let k=0;k<2;k++){ g.beginPath(); for(let i=0;i<=3;i++){ const a = (i/3 + k/6)*Math.PI*2; g.lineTo(Math.cos(a)*186, Math.sin(a)*186); } g.stroke(); }
  });
}
function glowTexture(){
  return canvasTexture(64, (g, S)=>{ const r = g.createRadialGradient(S/2, S/2, 0, S/2, S/2, S/2);
    r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S); });
}
const NOISE = `
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(hh(i), hh(i + vec2(1.,0.)), f.x), mix(hh(i + vec2(0.,1.)), hh(i + vec2(1.,1.)), f.x), f.y); }`;
/* 光は足し算で重ね、不透明さは明るさと同じにする。試合の2Dキャンバスは下の3Dの地面が透ける層なので、
   黒地のまま貼ると地面が消え、不透明さ0の光を貼ると端末によって消える */
const add = (o)=> ({ transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.CustomBlending, blendEquation:THREE.AddEquation, blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor, blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneFactor, ...o });
/* 光の材料。体の奥と手前に切り分ける面(renderer.clippingPlanes)は自作のシェーダーには自動で効かないので、ここで差し込む */
const glowMat = (o)=> new THREE.ShaderMaterial(add({ clipping:true, ...o,
  vertexShader: o.vertexShader.replace('void main(){', '\n#include <clipping_planes_pars_vertex>\nvoid main(){ vec4 mvPosition = modelViewMatrix*vec4(position, 1.0);\n#include <clipping_planes_vertex>\n'),
  fragmentShader: o.fragmentShader.replace('void main(){', '\n#include <clipping_planes_pars_fragment>\nvoid main(){\n#include <clipping_planes_fragment>\n') }));
const LIT = (c)=> `vec3 oc = ${c}; gl_FragColor = vec4(oc, min(1.0, max(oc.r, max(oc.g, oc.b))));`;
const PLAIN_V = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }';

function build(){
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(45, 1, 1, 20000);
  P = { root:new THREE.Group() }; scene.add(P.root);
  P.hemi = new THREE.HemisphereLight(0xdfe8ff, 0x5a4636, 1.3); scene.add(P.hemi);
  P.key = new THREE.DirectionalLight(0xfff0d8, 2.6); P.key.position.set(-3, 5, 4); scene.add(P.key);
  // ---- 円盤石。縁を丸めた円柱。上と下の面に絵を貼る ----
  const prof = [[0,.5],[.90,.5],[.93,.56],[.98,.52],[1,.40],[1,-.40],[.98,-.52],[.93,-.56],[.90,-.5],[0,-.5]].map(([x, y])=> new THREE.Vector2(x, y*.17));
  const dg = new THREE.LatheGeometry(prof, 72), pos = dg.attributes.position, uv = dg.attributes.uv;
  for(let i=0;i<pos.count;i++){ const s = pos.getY(i) < 0 ? -1 : 1; uv.setXY(i, DISK_C[0] + pos.getX(i)*DISK_R*.985*s, 1 - DISK_C[1] - pos.getZ(i)*DISK_R*.985); }
  P.diskMat = new THREE.MeshStandardMaterial({ color:0xd8b48c, roughness:.62, metalness:.12, emissive:0xffffff, emissiveIntensity:0 });
  P.disk = new THREE.Mesh(dg, P.diskMat); P.root.add(P.disk);
  const img = new Image();
  img.onload = ()=>{
    const mk = (fn, srgb)=> canvasTexture(512, (g, S)=>{ g.drawImage(img, 0, 0, S, S); if(fn){ const d = g.getImageData(0, 0, S, S); fn(d.data, S); g.putImageData(d, 0, 0); } }, srgb);
    P.diskMat.map = mk(null, true); P.diskMat.color.set(0xffffff);
    // 彫りの溝(暗い所)だけが光る。縁の明暗は拾わないよう、内側の円だけ
    P.diskMat.emissiveMap = mk((d, S)=>{ for(let i=0;i<S*S;i++){ const x = (i%S)/S - DISK_C[0], y = Math.floor(i/S)/S - DISK_C[1], r = Math.hypot(x, y)/DISK_R, l = (d[i*4]*.4 + d[i*4+1]*.4 + d[i*4+2]*.2)/255;
      const k = r > .87 ? 0 : clamp((.56 - l)/.14, 0, 1)*255; d[i*4] = d[i*4+1] = d[i*4+2] = k; d[i*4+3] = 255; } }, false);
    P.diskMat.bumpMap = mk((d, S)=>{ for(let i=0;i<S*S;i++){ const l = d[i*4]*.4 + d[i*4+1]*.4 + d[i*4+2]*.2; d[i*4] = d[i*4+1] = d[i*4+2] = l; d[i*4+3] = 255; } }, false);
    P.diskMat.bumpScale = 1.5; P.diskMat.needsUpdate = true;
  };
  img.src = DISK_IMG;
  // ---- 光(加算) ----
  P.glow = new THREE.Group(); P.root.add(P.glow);
  const rune = runeTexture(), spot = glowTexture();
  const flat = (map)=>{ const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glowMat({ uniforms:{ uMap:{ value:map }, uC:{ value:new THREE.Color() } }, vertexShader:PLAIN_V, fragmentShader:`uniform sampler2D uMap; uniform vec3 uC; varying vec2 vU; void main(){ ${LIT('uC*texture2D(uMap, vU).a')} }` })); m.rotation.x = -Math.PI/2; P.glow.add(m); return m; };
  P.rune1 = flat(rune); P.rune2 = flat(rune); P.pool = flat(spot);
  /* 光の柱。uHead=柱の下の端の高さ(降りてくる)、uThin=細り具合。縦に流れる筋で「光の流れ」に見せる */
  P.beamMat = glowMat({ uniforms:{ uT:{ value:0 }, uC:{ value:new THREE.Color() }, uHead:{ value:0 }, uA:{ value:0 }, uSeed:{ value:0 } },
    vertexShader:`varying vec2 vU; varying float vF; void main(){ vU = uv; vec4 v = modelViewMatrix*vec4(position, 1.0); vec3 n = normalize(normalMatrix*vec3(position.x, 0.0, position.z)); vF = abs(dot(n, normalize(-v.xyz))); gl_Position = projectionMatrix*v; }`,
    fragmentShader:`uniform float uT, uHead, uA, uSeed; uniform vec3 uC; varying vec2 vU; varying float vF; ${NOISE}
      void main(){ float y = vU.y; float a = smoothstep(uHead - .02, uHead + .10, y)*(1.0 - smoothstep(.55, 1.0, y));
        float s = vn(vec2(vU.x*46.0 + uSeed, y*3.0 + uT*2.6))*.6 + vn(vec2(vU.x*17.0 - uSeed, y*1.6 + uT*1.5))*.7;
        s = smoothstep(.42, 1.05, s); float edge = pow(vF, 1.6);
        float tip = uHead > .01 ? exp(-abs(y - uHead - .03)*26.0) : 0.0;
        vec3 c = mix(uC, vec3(1.0), clamp(s*.75 + tip, 0.0, 1.0)); ${LIT(`c*(a*edge*(.28 + 1.1*s) + tip*edge*1.4)*uA`)} }` });
  const bg = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true); bg.translate(0, .5, 0);
  P.beam = new THREE.Mesh(bg, P.beamMat); P.glow.add(P.beam);
  P.coreMat = P.beamMat.clone(); P.core = new THREE.Mesh(bg, P.coreMat); P.glow.add(P.core);
  // 衝撃の輪(地面を広がる)
  P.shockMat = glowMat({ uniforms:{ uK:{ value:0 }, uC:{ value:new THREE.Color() }, uA:{ value:0 } },
    vertexShader:`varying vec2 vU; void main(){ vU = uv*2.0 - 1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }`,
    fragmentShader:`uniform float uK, uA; uniform vec3 uC; varying vec2 vU; ${NOISE}
      void main(){ float r = length(vU), a = atan(vU.y, vU.x); float n = vn(vec2(a*7.0, uK*4.0))*.5 + vn(vec2(a*23.0, r*6.0))*.5;
        float d = r - uK*.92 - (n - .5)*.05; float w = exp(-d*d*900.0) + step(d, 0.0)*exp(d*9.0)*.35*n;
        ${LIT(`mix(uC, vec3(1.0), exp(-d*d*2600.0)*.8)*w*uA*(1.0 - smoothstep(.9, 1.0, r))`)} }` });
  P.shock = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), P.shockMat); P.shock.rotation.x = -Math.PI/2; P.glow.add(P.shock);
  // 光のらせん(体を巻いて昇る帯)
  P.ribMat = glowMat({ uniforms:{ uK:{ value:0 }, uC:{ value:new THREE.Color() }, uA:{ value:0 } },
    vertexShader:`varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }`,
    fragmentShader:`uniform float uK, uA; uniform vec3 uC; varying vec2 vU; void main(){ float d = uK - vU.x; float a = step(0.0, d)*exp(-d*5.5)*smoothstep(0.0, .06, vU.x)*(1.0 - smoothstep(.8, 1.0, vU.x)); float e = 1.0 - abs(vU.y*2.0 - 1.0);
      ${LIT(`mix(uC, vec3(1.0), e*exp(-d*14.0))*a*e*e*uA*1.8`)} }` });
  P.ribs = [];
  for(let k=0;k<3;k++){
    const N = 90, v = [], u = [], ix = [];
    for(let i=0;i<=N;i++){ const t = i/N, a = t*Math.PI*4.2 + k*Math.PI*2/3, r = 1 - t*.45, w = .055*(1 - t*.5), y = t*2.5;
      for(const s of [-1, 1]){ v.push(Math.cos(a)*r, y + s*w, Math.sin(a)*r); u.push(t, (s + 1)/2); }
      if(i < N){ const b = i*2; ix.push(b, b+1, b+2, b+1, b+3, b+2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, P.ribMat); P.ribs.push(m); P.glow.add(m);
  }
  // 光の粒(点)。位置は呼ぶ側の式で毎コマ置く
  const pg = new THREE.BufferGeometry(); P.mp = new Float32Array(MOTES*3); P.ms = new Float32Array(MOTES);
  pg.setAttribute('position', new THREE.BufferAttribute(P.mp, 3)); pg.setAttribute('aS', new THREE.BufferAttribute(P.ms, 1));
  P.moteMat = glowMat({ uniforms:{ uC:{ value:new THREE.Color() }, uH:{ value:400 }, uMap:{ value:spot } },
    vertexShader:`attribute float aS; uniform float uH; varying float vA; void main(){ vec4 v = modelViewMatrix*vec4(position, 1.0); float k = length(modelMatrix[0].xyz); vA = min(1.0, aS*14.0); gl_PointSize = min(90.0, aS*k*uH/max(1.0, -v.z)); gl_Position = projectionMatrix*v; }`,
    fragmentShader:`uniform sampler2D uMap; uniform vec3 uC; varying float vA; void main(){ float a = texture2D(uMap, gl_PointCoord).a; ${LIT(`mix(uC, vec3(1.0), a*a)*a*vA`)} }` });
  P.motes = new THREE.Points(pg, P.moteMat); P.motes.frustumCulled = false; P.glow.add(P.motes);
  // 石のかけら(着地で跳ねる)
  P.chips = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color:0xb99470, roughness:.95, flatShading:true }), 26);
  P.chips.frustumCulled = false; P.root.add(P.chips);
}
function ensure(){
  if(renderer || failed) return !failed;
  try{
    renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true, premultipliedAlpha:true });
    renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;
    renderer.domElement.addEventListener('webglcontextlost', ()=>{ failed = true; });
    build();
  }catch(e){ failed = true; console.warn('演出の3Dを使えないので従来の絵で描く', e); }
  return !failed;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), EU = new THREE.Euler(), white = new THREE.Color(1, 1, 1);
function size(w, h, q){ const W = Math.max(2, Math.round(w*q)), H = Math.max(2, Math.round(h*q)); const c = renderer.domElement; if(c.width !== W || c.height !== H) renderer.setSize(W, H, false); P.moteMat.uniforms.uH.value = H*1.1; }
function pass(stone){      // 石だけ / 光だけを描く
  P.disk.visible = stone && P.showDisk; P.chips.visible = stone && P.showChips; P.glow.visible = !stone;
  renderer.render(scene, cam);
}
const wipe = ()=>{ renderer.setClearColor(0, 0); renderer.clear(); };
function blit(ctx, w, h, lighter){ ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = lighter ? 'lighter' : 'source-over'; ctx.drawImage(renderer.domElement, 0, 0, w, h); ctx.restore(); }

/* ================= 召喚 =================
   list=[{ x, y, z, r, h, color, main }](近い順・main は自分) / v=カメラ / t=始まってからの秒数 / T=時間割(cine.js)
   layer 'back'=モンスターの後ろ(石・紋様・柱の奥側) / 'front'=手前(柱の手前側・らせん・粒) */
const plane = new THREE.Plane();
function poseSummon(o, t, T){
  const c = new THREE.Color(o.color); c.lerp(white, .12);
  const R = o.r; P.root.position.set(o.x, o.z, o.y); P.root.scale.setScalar(R);
  const up = smooth(seg(t, 0, T.rise)), gone = smooth(seg(t, T.out, T.end)), hgt = o.h/R;
  P.showDisk = gone < 1; P.disk.scale.setScalar(2.9);
  P.disk.position.y = -.62 + .42*up - .5*gone; P.disk.rotation.y = 2.4*(1 - up);
  const lit = smooth(seg(t, T.rise*.5, T.fall)), beat = .8 + .2*Math.sin(t*9);
  P.diskMat.emissive.copy(c); P.diskMat.emissiveIntensity = (lit*2.6*beat + 5*Math.exp(-Math.max(0, t - T.hit)*4)*(t >= T.hit ? 1 : 0))*(1 - gone);
  // 紋様の輪
  const open = smooth(seg(t, T.rise*.6, T.fall + .3)), ringA = open*(1 - gone)*(t > T.hit ? 1.1 - .5*seg(t, T.hit, T.show) : .9);
  P.rune1.visible = P.rune2.visible = P.pool.visible = ringA > .01;
  P.rune1.scale.setScalar(4.6*open + .01); P.rune1.rotation.z = t*.5; P.rune1.position.y = .10;
  P.rune2.scale.setScalar(3.1*open + .01); P.rune2.rotation.z = -t*.9; P.rune2.position.y = .16 + hgt*1.2*smooth(seg(t, T.hit, T.show))*(1 - gone); 
  P.rune1.material.uniforms.uC.value.copy(c).multiplyScalar(ringA); P.rune2.material.uniforms.uC.value.copy(c).lerp(white, .4).multiplyScalar(ringA*(1 - .9*seg(t, T.show - .5, T.show)));
  P.pool.scale.setScalar(6); P.pool.position.y = .07; P.pool.material.uniforms.uC.value.copy(c).multiplyScalar(.55*lit*(1 - gone));
  // 光の柱: 降りてくる → 着地で太る → 細って消える
  const fall = seg(t, T.fall, T.hit), thin = smooth(seg(t, T.hit + .35, T.show)), fat = t >= T.hit ? 1 + .9*Math.exp(-(t - T.hit)*5) : 1, on = t > T.fall && thin < 1, H = 26;
  P.beam.visible = P.core.visible = on;
  for(const [m, w, a] of [[P.beam, 2.0, .9], [P.core, .9, 1.25]]){
    m.scale.set(w*fat*(1 - .75*thin), H, w*fat*(1 - .75*thin)); const u = m.material.uniforms;
    u.uT.value = t; u.uC.value.copy(c); u.uSeed.value = w*7; u.uHead.value = t < T.hit ? (1 - fall*fall)*.9 : 0; u.uA.value = a*(1 - thin)*(o.main ? 1 : .8);
  }
  // 衝撃の輪
  const k = seg(t, T.hit, T.hit + .85); P.shock.visible = k > 0 && k < 1; P.shock.scale.setScalar(o.main ? 13 : 7); P.shock.position.y = .2;
  P.shockMat.uniforms.uK.value = 1 - Math.pow(1 - k, 2.4); P.shockMat.uniforms.uC.value.copy(c); P.shockMat.uniforms.uA.value = (1 - k)*2.2;
  // らせん
  const rk = seg(t, T.hit + .1, T.show + .3); P.ribMat.uniforms.uK.value = rk*1.5; P.ribMat.uniforms.uC.value.copy(c); P.ribMat.uniforms.uA.value = o.main && rk > 0 && rk < 1 ? 1.1 : 0;
  P.ribs.forEach((m)=>{ m.visible = o.main && rk > 0 && rk < 1; m.scale.set(1.9, hgt*.55, 1.9); m.rotation.y = -t*1.6; });
  // 粒: 着地の前は石へ吸い寄せられ、着地で弾け、そのあと昇る
  P.motes.visible = !!o.main; P.moteMat.uniforms.uC.value.copy(c).lerp(white, .25);
  if(o.main) for(let i=0;i<MOTES;i++){
    const a = h1(i)*6.283, q = h1(i + 77), e = h1(i + 191); let x, y, z, s;
    if(t < T.hit){ const p = (t*(.7 + q*.6) + e)%1, r = (1 - p)*(4 + 5*q) + .5; x = Math.cos(a + p*3)*r; z = Math.sin(a + p*3)*r; y = (1 - p)*(.5 + 4*e) + .1; s = Math.sin(p*Math.PI)*.16*lit; }
    else { const age = t - T.hit;
      if(i%2){ const p = Math.min(1, age/(.6 + q*.8)), r = 1 + (1 - Math.pow(1 - p, 3))*(3 + 6*q); x = Math.cos(a)*r; z = Math.sin(a)*r; y = .2 + e*7*p*(1 - p)*2.2; s = (1 - p)*.24; }
      else { const p = (age*(.35 + q*.4) + e)%1, r = 1.5 + 1.3*q; x = Math.cos(a + age*1.3)*r; z = Math.sin(a + age*1.3)*r; y = p*hgt*1.35; s = Math.sin(p*Math.PI)*.13*(1 - gone); } }
    P.mp[i*3] = x; P.mp[i*3+1] = y; P.mp[i*3+2] = z; P.ms[i] = s;
  }
  P.motes.geometry.attributes.position.needsUpdate = P.motes.geometry.attributes.aS.needsUpdate = true;
  // 石のかけら
  P.showChips = !!o.main && t > T.hit && t < T.hit + 1.3;
  if(P.showChips) for(let i=0;i<26;i++){ const age = t - T.hit, a = h1(i + 5)*6.283, sp = 2.4 + 4.5*h1(i + 9), vy = 4 + 6*h1(i + 13), y = Math.max(-.2, vy*age - 9.5*age*age), r = 2.7 + sp*age;
    EU.set(age*7*h1(i), age*5, i); M4.compose(V.set(Math.cos(a)*r, y, Math.sin(a)*r), Q.setFromEuler(EU), S3.setScalar((.07 + .13*h1(i + 3))*(1 - seg(age, .9, 1.3)))); P.chips.setMatrixAt(i, M4); }
  P.chips.instanceMatrix.needsUpdate = true;
}
function summon(ctx, list, v, t, T, layer){
  if(!ensure() || !P.diskMat.map) return ensure();
  size(v.w, v.h, layer === 'back' ? Math.min(v.dpr, 1.5) : Math.min(v.dpr, 1.5)*.75);
  cam.fov = v.fovDeg; cam.aspect = v.w/v.h; cam.near = 4; cam.far = 20000;
  cam.position.set(v.cam.x, v.cam.z, v.cam.y);
  const cp = Math.cos(v.pitch), fx = Math.cos(v.yaw)*cp, fy = -Math.sin(v.pitch), fz = Math.sin(v.yaw)*cp;
  cam.up.set(0, 1, 0); cam.lookAt(cam.position.x + fx, cam.position.y + fy, cam.position.z + fz); cam.updateProjectionMatrix();
  P.key.position.set(-3, 5, 4); P.chips.rotation.set(0, 0, 0); P.disk.rotation.set(0, 0, 0);
  const fl = Math.hypot(fx, fz) || 1, nx = fx/fl, nz = fz/fl;
  // モンスターの位置を通る面で、奥と手前に切り分ける
  const cut = (o, back)=>{ plane.normal.set(back ? nx : -nx, 0, back ? nz : -nz); plane.constant = -(plane.normal.x*o.x + plane.normal.z*o.y); renderer.clippingPlanes = [plane]; };
  if(layer === 'back'){
    wipe(); renderer.clippingPlanes = [];
    for(let i=list.length-1;i>=0;i--){ poseSummon(list[i], t, T); pass(true); }
    blit(ctx, v.w, v.h, false);
    wipe();
    for(let i=list.length-1;i>=0;i--){ poseSummon(list[i], t, T); cut(list[i], true); pass(false); }
  } else {
    wipe();
    for(let i=list.length-1;i>=0;i--){ poseSummon(list[i], t, T); P.rune1.visible = P.pool.visible = P.shock.visible = false; cut(list[i], false); pass(false); }
  }
  blit(ctx, v.w, v.h, true); renderer.clippingPlanes = [];
  return true;
}

window.__aramonCine = { summon, ready:()=> ensure(), warm:()=>{ if(ensure()){ size(64, 64, 1); renderer.compile(scene, cam); } }, failed:()=> failed };
