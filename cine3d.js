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
  P.beamMat = glowMat({ uniforms:{ uT:{ value:0 }, uC:{ value:new THREE.Color() }, uHead:{ value:0 }, uA:{ value:0 }, uSeed:{ value:0 }, uRain:{ value:0 } },
    vertexShader:`varying vec2 vU; varying float vF; void main(){ vU = uv; vec4 v = modelViewMatrix*vec4(position, 1.0); vec3 n = normalize(normalMatrix*vec3(position.x, 0.0, position.z)); vF = abs(dot(n, normalize(-v.xyz))); gl_Position = projectionMatrix*v; }`,
    fragmentShader:`uniform float uT, uHead, uA, uSeed, uRain; uniform vec3 uC; varying vec2 vU; varying float vF; ${NOISE}
      void main(){ float y = vU.y, q = abs(vU.x*2.0 - 1.0)*.5; float a = smoothstep(uHead - .02, uHead + .10, y)*(1.0 - smoothstep(.55, 1.0, y));
        float s = vn(vec2(q*46.0 + uSeed, y*3.0 + uT*2.6))*.6 + vn(vec2(q*17.0 - uSeed, y*1.6 + uT*1.5))*.7;
        s = smoothstep(.42, 1.05, s); float edge = pow(vF, 1.6);
        float tip = uHead > .01 ? exp(-abs(y - uHead - .03)*26.0) : 0.0;
        vec3 hue = clamp(abs(mod((q*2.2 + y*.8 - uT*.35)*6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);   // 虹(いちばん良い物の柱だけ)
        vec3 c = mix(mix(uC, hue, uRain), vec3(1.0), clamp(s*.75 + tip, 0.0, 1.0)); ${LIT(`c*(a*edge*(.28 + 1.1*s) + tip*edge*1.4)*uA`)} }` });
  const bg = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true); bg.translate(0, .5, 0); bg.rotateY(Math.PI/2);   // 筋は折り返して継ぎ目をなくす。折り目は横へ
  P.beam = new THREE.Mesh(bg, P.beamMat); P.glow.add(P.beam);
  P.coreMat = P.beamMat.clone(); P.core = new THREE.Mesh(bg, P.coreMat); P.glow.add(P.core);
  // 衝撃の輪(地面を広がる)
  P.shockMat = glowMat({ uniforms:{ uK:{ value:0 }, uC:{ value:new THREE.Color() }, uA:{ value:0 } },
    vertexShader:`varying vec2 vU; void main(){ vU = uv*2.0 - 1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }`,
    fragmentShader:`uniform float uK, uA; uniform vec3 uC; varying vec2 vU; ${NOISE}
      void main(){ float r = length(vU), a = atan(vU.y, vU.x); vec2 o = vec2(cos(a), sin(a)); float n = vn(o*5.0 + uK*4.0)*.5 + vn(o*17.0 + r*6.0)*.5;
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

/* ================= ガチャ =================
   画面の1px = 奥行き0の面の1単位。透視のカメラなので、球の位置(px)へそのまま物を置ける。
   t=回し始めてからの秒数 / drop=光の柱が降り始めてからの秒数(まだなら -1)
   heat=[色,…](回している間に下の段から順に上がっていく色。最後が結果でいちばん良い物) / orbs=[{ x, y, r, color, rank }](rank 0〜3) */
const GACHA_T = { spin:2.4, stagger:.15, fall:.30, settle:.45 };
let G = null;
function buildGacha(){
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(34, 1, 1, 6000), glow = new THREE.Group(), stone = new THREE.Group(); s.add(glow, stone);
  s.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a3a30, 1.1)); const k = new THREE.DirectionalLight(0xfff0d8, 3); k.position.set(-2, 3, 4); s.add(k);
  const mesh = (src, m, par)=>{ const o = new THREE.Mesh(src.geometry, m); (par || glow).add(o); return o; };
  const disk = ()=>{ const o = mesh(P.disk, P.diskMat.clone(), stone); o.rotation.order = 'XYZ'; return o; };
  G = { s, c, glow, stone, big:disk(), beam:mesh(P.beam, P.beamMat.clone()), rays:mesh(P.beam, P.beamMat.clone()),
    ring:[0, 1, 2].map(()=> mesh(P.rune1, P.rune1.material.clone())), pool:mesh(P.pool, P.pool.material.clone()), shock:mesh(P.shock, P.shockMat.clone()), slots:[] };
  G.mp = new Float32Array(MOTES*3); G.ms = new Float32Array(MOTES); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(G.mp, 3)); g.setAttribute('aS', new THREE.BufferAttribute(G.ms, 1));
  G.motes = new THREE.Points(g, P.moteMat.clone()); G.motes.frustumCulled = false; glow.add(G.motes);
  for(let i=0;i<10;i++) G.slots.push({ disk:disk(), beam:mesh(P.beam, P.beamMat.clone()), core:mesh(P.beam, P.beamMat.clone()), shock:mesh(P.shock, P.shockMat.clone()), halo:mesh(P.pool, P.pool.material.clone()), rune:mesh(P.rune1, P.rune1.material.clone()) });
}
const setBeam = (m, x, y, z, w, h, col, t, head, a, seed)=>{ m.visible = a > .01; if(!m.visible) return; m.position.set(x, y, z); m.scale.set(w, h, w); const u = m.material.uniforms; u.uT.value = t; u.uC.value.copy(col); u.uHead.value = head; u.uA.value = a; u.uSeed.value = seed; };
const setFlat = (m, x, y, z, r, tilt, spin, col, a)=>{ m.visible = a > .01; if(!m.visible) return; m.position.set(x, y, z); m.scale.setScalar(r); m.rotation.set(tilt, 0, spin); m.material.uniforms.uC.value.copy(col).multiplyScalar(a); };
function gacha(ctx, v, t, drop, heat, orbs){
  if(!ensure() || !P.diskMat.map) return false;
  if(!G || G.map !== P.diskMat.map){ buildGacha(); G.map = P.diskMat.map; }
  const { w, h } = v, X = (x)=> x - w/2, Y = (y)=> h/2 - y;
  size(w, h, v.q); G.motes.material.uniforms.uH.value = h*v.q*1.1;
  const D = h/2/Math.tan(17*Math.PI/180); G.c.aspect = w/h; G.c.position.set(0, 0, D); G.c.lookAt(0, 0, 0); G.c.updateProjectionMatrix();
  // ---- 回る円盤石。寝た姿から起き上がりながら速くなり、色が段々に上がる ----
  const p = seg(t, 0, GACHA_T.spin), e = smooth(p), away = drop < 0 ? 0 : smooth(seg(drop, 0, .5)), S = Math.min(w, h), R = S*.27*(1 - .25*away);
  const n = heat.length, step = Math.min(n - 1, Math.floor(p*1.18*n)), since = p*1.18*n - step, col = new THREE.Color(heat[step]), pop = step > 0 && p < 1 ? Math.exp(-since*5) : 0;
  const shake = drop < 0 ? p*p*S*.006 : S*.012*Math.exp(-drop*7), sx = Math.sin(t*61)*shake, sy = Math.cos(t*53)*shake, cy = S*(.05 + .02*Math.sin(t*2.2)*(1 - p)) + h*.02;
  G.big.position.set(sx, cy + sy, -S*1.1*away); G.big.visible = away < 1; G.big.scale.setScalar(R*(1 + .10*pop + .05*e)*(1 - .5*away)); G.big.rotation.set(.62 + .70*e, 0, 0); G.big.rotateY(-(t*1.5 + t*t*6.2));
  const m = G.big.material; m.emissive.copy(col); m.emissiveIntensity = (.5 + 2.6*e + 3*pop)*(1 - .75*away); m.color.setScalar(1 - away*away);
  setFlat(G.pool, sx, cy, -R*.5 - S*1.1*away, R*(2.3 + 1.0*e + .5*pop), 0, 0, col, (.25 + .65*e + .5*pop)*(1 - .55*away));
  G.ring.forEach((r, i)=>{ const o = smooth(seg(t, .1 + i*.45, .7 + i*.45)); setFlat(r, sx*.4, cy - (i === 0 ? S*.30 : 0)*(1 - e*.6), -R*.6 - S*.9*away, R*([2.1, 1.62, 2.75][i])*(.6 + .4*o), -1.25*(1 - e*(i ? 1 : .35)), (i%2 ? -1 : 1)*(t*.5 + t*t*.35), col, o*(.55 + .5*pop)*(1 - .6*away)); });
  // 起き上がりきった瞬間に、まっすぐ上へ光が抜ける
  const up = drop < 0 ? smooth(seg(t, GACHA_T.spin - .35, GACHA_T.spin))*.7 : Math.exp(-drop*3.2)*1.3;
  setBeam(G.beam, sx, cy - R*.4, -R*.3, R*.9, h*1.6, col, t, 0, up, 3); G.beam.material.uniforms.uRain.value = G.rays.material.uniforms.uRain.value = step > 2 ? 1 : 0; setBeam(G.rays, sx, cy - R*2, -R*1.6, R*2.6, h*1.7, col, t, 0, (.22*e + .3*pop)*(1 - away), 9);
  const sk = drop < 0 ? (pop > .02 ? 1 - pop : 0) : seg(drop, 0, .6); G.shock.visible = sk > 0 && sk < 1; G.shock.position.set(0, cy, -R*.2); G.shock.rotation.set(0, 0, 0); G.shock.scale.setScalar(R*(drop < 0 ? 3.4 : 5)); const su = G.shock.material.uniforms; su.uK.value = 1 - Math.pow(1 - sk, 2.2); su.uC.value.copy(col); su.uA.value = (1 - sk)*1.6;
  // 粒: 渦を巻いて石へ吸い込まれる → 柱が降り始めたら外へ散る
  G.motes.material.uniforms.uC.value.copy(col).lerp(white, .25);
  for(let i=0;i<MOTES;i++){ const a = h1(i)*6.283, q = h1(i + 77), f = h1(i + 191); let r, sz, an = a;
    if(drop < 0){ const k = (t*(.35 + .5*q)*(1 + p) + f)%1; r = R*(.7 + (1 - k)*(2.2 + 2.4*q)); an = a + k*4.5; sz = Math.sin(k*Math.PI)*S*.020*(.35 + e); }
    else { const k = Math.min(1, drop/(.5 + q)); r = R*(1 + 5*q*(1 - (1 - k)*(1 - k))); sz = (1 - k)*S*.026; }
    G.mp[i*3] = Math.cos(an)*r + sx; G.mp[i*3+1] = Math.sin(an)*r*.8 + cy; G.mp[i*3+2] = (f - .4)*R*1.6; G.ms[i] = sz; }
  G.motes.geometry.attributes.position.needsUpdate = G.motes.geometry.attributes.aS.needsUpdate = true;
  // ---- 結果の数だけ光の柱が降り、小さな円盤石が残る。良い物ほど柱が太く、輪が開く ----
  G.slots.forEach((o, i)=>{ const b = drop < 0 ? null : orbs[i], lt = b ? drop - i*GACHA_T.stagger : -1; o.disk.visible = false;
    if(lt < 0){ o.beam.visible = o.core.visible = o.shock.visible = o.halo.visible = o.rune.visible = false; return; }
    o.beam.material.uniforms.uRain.value = o.core.material.uniforms.uRain.value = b.rank > 2 ? 1 : 0;
    const cl = new THREE.Color(b.color), x = X(b.x), y = Y(b.y), r = b.r, f = seg(lt, 0, GACHA_T.fall), hit = lt - GACHA_T.fall, fade = hit > 0 ? Math.exp(-hit*(b.rank > 1 ? 3 : 5)) : 1, wd = r*(.55 + .22*b.rank), top = h - (h/2 - y) + r*2;
    setBeam(o.beam, x, y - r*.2, 0, wd*(hit > 0 ? 1 + .5*fade : 1)*(.35 + .65*fade), top*1.9, cl, t, hit > 0 ? 0 : (1 - f*f)*.5, fade*1.2, i*5.3 + 1);
    setBeam(o.core, x, y - r*.2, 0, wd*.4*fade + .5, top*1.9, cl, t, hit > 0 ? 0 : (1 - f*f)*.5, fade*1.3, i*3.1 + 4);
    const land = smooth(seg(hit, 0, .22)), k = seg(hit, 0, .5);
    o.shock.visible = k > 0 && k < 1; o.shock.position.set(x, y, r*.4); o.shock.rotation.set(0, 0, 0); o.shock.scale.setScalar(r*(1.8 + .5*b.rank)); const u = o.shock.material.uniforms; u.uK.value = 1 - Math.pow(1 - k, 2.4); u.uC.value.copy(cl); u.uA.value = (1 - k)*2;
    setFlat(o.halo, x, y, -r*.6, r*(1.5 + .22*b.rank), 0, 0, cl, land*(.55 + .15*b.rank + 1.2*Math.exp(-Math.max(0, hit)*5)));
    setFlat(o.rune, x, y, -r*.5, r*(1.05 + .25*land), 0, (i%2 ? 1 : -1)*t*.9, cl, b.rank > 1 ? land*.9 : 0);
    if(hit <= 0) return;
    o.disk.visible = true; o.disk.position.set(x, y + r*.12*Math.sin(t*2 + i), 0); o.disk.scale.setScalar(r*.74*(.4 + .6*land)*(1 + .25*Math.exp(-hit*8)));
    o.disk.rotation.set(1.32, 0, .22*Math.sin(t*1.7 + i)); o.disk.rotateY(-(t*.8 + 7*Math.exp(-hit*2.5) + i));
    const dm = o.disk.material; dm.color.copy(cl).lerp(white, b.rank === 1 ? .45 : .25); dm.emissive.copy(cl); dm.emissiveIntensity = 1.6 + .5*b.rank + 6*Math.exp(-hit*5); });
  renderer.clippingPlanes = [];
  wipe(); G.stone.visible = false; G.glow.visible = true; renderer.render(G.s, G.c); blit(ctx, w, h, true);      // 奥の光 → 石 → 手前の光(柱と輪だけ)
  wipe(); G.stone.visible = true; G.glow.visible = false; renderer.render(G.s, G.c); blit(ctx, w, h, false);
  G.stone.visible = false; G.glow.visible = true; const keep = [G.pool, ...G.ring, G.rays, ...G.slots.flatMap((o)=> [o.halo, o.rune])].filter((o)=> o.visible); keep.forEach((o)=>{ o.visible = false; });
  wipe(); renderer.render(G.s, G.c); blit(ctx, w, h, true); keep.forEach((o)=>{ o.visible = true; });
  return true;
}
const gachaDropSec = (n)=> (n - 1)*GACHA_T.stagger + GACHA_T.fall + GACHA_T.settle;

/* ================= 台に立たせる(SSR獲得・ガチャのピックアップ) =================
   モンスターは別のキャンバス(mon3d.js の Stage)が描く。同じカメラを借りて、その足元の台と背中の光だけを描く。
   box=モンスターの枠{ x, y, w, h, full:{ w, h } }(px。full=貼る先の全体) / t=出てからの秒数 / o={ color, rain:虹にするか, power:光の強さ, burst:出た瞬間に弾けるか } */
let W3 = null;
function stand(ctx, box, q, stageCam, t, o){
  if(!ensure() || !P.diskMat.map || !stageCam || stageCam.position.z < .5) return false;   // まだ1コマも描いていない舞台のカメラは原点にある
  if(!W3 || W3.map !== P.diskMat.map){
    const s = new THREE.Scene(), glow = new THREE.Group(); s.add(glow, new THREE.HemisphereLight(0xdfe8ff, 0x4a3a30, 1.2)); const k = new THREE.DirectionalLight(0xfff0d8, 2.8); k.position.set(-2.4, 3.2, 3.2); s.add(k);
    const mesh = (src, m)=>{ const x = new THREE.Mesh(src.geometry, m); glow.add(x); return x; };
    W3 = { map:P.diskMat.map, s, glow, disk:new THREE.Mesh(P.disk.geometry, P.diskMat.clone()), floor:mesh(P.rune1, P.rune1.material.clone()), back:mesh(P.rune1, P.rune1.material.clone()), back2:mesh(P.rune1, P.rune1.material.clone()),
      beam:mesh(P.beam, P.beamMat.clone()), pool:mesh(P.pool, P.pool.material.clone()), halo:mesh(P.pool, P.pool.material.clone()), shock:mesh(P.shock, P.shockMat.clone()), mp:new Float32Array(MOTES*3), ms:new Float32Array(MOTES) };
    s.add(W3.disk); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(W3.mp, 3)); g.setAttribute('aS', new THREE.BufferAttribute(W3.ms, 1));
    W3.motes = new THREE.Points(g, P.moteMat.clone()); W3.motes.frustumCulled = false; glow.add(W3.motes);
  }
  const { w, h } = box.full, L = W3, col = new THREE.Color(o.color), open = smooth(seg(t, 0, .6)), pw = o.power, hit = o.burst ? Math.exp(-t*2.6) : 0;
  size(w, h, q); L.motes.material.uniforms.uH.value = box.h*q*2.6;
  L.disk.position.y = -.125 - .5*(1 - open); L.disk.scale.setScalar(1.42); L.disk.rotation.y = .5 + t*.12; L.disk.material.emissive.copy(col); L.disk.material.emissiveIntensity = (1.1 + .25*Math.sin(t*2) + 5*hit)*pw;
  setFlat(L.floor, 0, -.1, 0, 2.5*open, -Math.PI/2, t*.25, col, .75*pw*open); setFlat(L.pool, 0, -.08, 0, 2.9, -Math.PI/2, 0, col, (.55 + hit)*pw);
  setFlat(L.back, 0, 1.25, -1.5, 2.0*open, 0, t*.10, col, .50*pw*open); setFlat(L.back2, 0, 1.25, -1.7, 2.9*open, 0, -t*.06, col, .32*pw*open);
  setFlat(L.halo, 0, 1.25, -1.9, 3.0, 0, 0, col, (.42 + .06*Math.sin(t*1.7) + 1.2*hit)*pw);
  L.beam.material.uniforms.uRain.value = o.rain ? 1 : 0; setBeam(L.beam, 0, -.1, -.9, 1.15 + .8*hit, 7, col, t*.7, 0, (.55 + 1.2*hit)*pw, 3);
  const k = o.burst ? seg(t, 0, .9) : 1; L.shock.visible = k > 0 && k < 1; L.shock.position.set(0, 1.2, -1.2); L.shock.scale.setScalar(5); const u = L.shock.material.uniforms; u.uK.value = 1 - Math.pow(1 - k, 2.4); u.uC.value.copy(col); u.uA.value = (1 - k)*2;
  L.motes.material.uniforms.uC.value.copy(col).lerp(white, .35);
  for(let i=0;i<MOTES;i++){ const p = (t*(.10 + .12*h1(i + 77)) + h1(i + 191))%1, a = h1(i)*6.283 + t*.25, r = .9 + 1.9*h1(i + 41); L.mp[i*3] = Math.cos(a)*r*(o.burst ? 1 + 2*Math.exp(-t*2) : 1); L.mp[i*3+1] = p*3.2 - .1; L.mp[i*3+2] = Math.sin(a)*r - .8; L.ms[i] = Math.sin(p*Math.PI)*(.018 + .03*h1(i + 7))*pw; }
  L.motes.geometry.attributes.position.needsUpdate = L.motes.geometry.attributes.aS.needsUpdate = true;
  renderer.clippingPlanes = []; 
  // 枠の外まで台と光が続くように、同じカメラの画角を画面いっぱいへ広げる
  L.cam = L.cam || new THREE.PerspectiveCamera(); L.cam.copy(stageCam); L.cam.setViewOffset(box.w, box.h, -box.x, -box.y, w, h); L.cam.updateMatrixWorld();
  wipe(); L.disk.visible = false; L.glow.visible = true; renderer.render(L.s, L.cam); blit(ctx, w, h, true);
  wipe(); L.disk.visible = true; L.glow.visible = false; renderer.render(L.s, L.cam); blit(ctx, w, h, false);
  L.glow.visible = true; L.disk.visible = false; const keep = [L.back, L.back2, L.halo, L.shock, L.beam, L.motes].filter((x)=> x.visible); keep.forEach((x)=>{ x.visible = false; });
  wipe(); renderer.render(L.s, L.cam); blit(ctx, w, h, true); keep.forEach((x)=>{ x.visible = true; });
  return true;
}

/* ================= 生まれ直し・覚醒・秘伝(モンスターを包む層) =================
   stand() の台に立つモンスターの奥と手前を、別々の2Dキャンバスへ描く(モンスターのキャンバスはその間に挟まる)。
   t=始まってからの秒数 / at=姿が変わる瞬間 / o={ kind:'rebirth'|'awaken'|'hiden', color }
   rebirth=体が光になって円盤石に還り、石が割れて生まれ直す / awaken=結晶が体を包み、弾ける / hiden=巻物が体のまわりを巡り、文字が体へ入る */
const EVO_Y = 1.12, SHARDS = 15, CRYSTALS = 26, SCROLL_TURN = 2.6;
let EV = null;
function scrollTexture(){
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = '#e8d3a2'; g.fillRect(0, 0, 1024, 128);
  for(let i=0;i<900;i++){ g.fillStyle = `rgba(${h1(i) > .5 ? '120,84,40' : '255,244,214'},${.05 + .08*h1(i + 7)})`; g.fillRect(h1(i + 3)*1024, h1(i + 11)*128, 6 + 40*h1(i + 5), 1.5); }
  g.fillStyle = '#8c2f22'; g.fillRect(0, 0, 1024, 9); g.fillRect(0, 119, 1024, 9); g.fillStyle = '#d9a63c'; g.fillRect(0, 10, 1024, 3); g.fillRect(0, 115, 1024, 3);
  g.fillStyle = '#2a1a10'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 76px serif';
  [...'秘伝荒野奥義一閃極意'].forEach((c, i)=> g.fillText(c, 51 + i*102.4, 66));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function buildEvolve(){
  const s = new THREE.Scene(), solid = new THREE.Group(), glow = new THREE.Group(); s.add(solid, glow, new THREE.HemisphereLight(0xdfe8ff, 0x4a3a30, 1.4));
  const k = new THREE.DirectionalLight(0xfff0d8, 3); k.position.set(-2.4, 3.2, 3.2); s.add(k);
  const mesh = (src, m)=>{ const o = new THREE.Mesh(src.geometry, m); glow.add(o); return o; };
  EV = { map:P.diskMat.map, s, solid, glow, disk:new THREE.Mesh(P.disk.geometry, P.diskMat.clone()), shards:[], cam:new THREE.PerspectiveCamera(),
    beam:mesh(P.beam, P.beamMat.clone()), rings:[0, 1, 2].map(()=> mesh(P.rune1, P.rune1.material.clone())), halo:mesh(P.pool, P.pool.material.clone()), shock:mesh(P.shock, P.shockMat.clone()),
    ribMat:P.ribMat.clone(), mp:new Float32Array(MOTES*3), ms:new Float32Array(MOTES) };
  solid.add(EV.disk); EV.ribs = P.ribs.map((r)=>{ const o = new THREE.Mesh(r.geometry, EV.ribMat); glow.add(o); return o; });
  // 石のかけら: 円盤を中の5枚と外の10枚の扇に割り、元の絵をそのまま貼る(組み合わせると元の石に見える)
  for(let i=0;i<SHARDS;i++){
    const inner = i < 5, n = inner ? 5 : 10, j = inner ? i : i - 5, jit = (q)=> (h1((q%n + n)%n*3.7 + (inner ? 1 : 50)) - .5)*.5/n*6.283, a0 = j/n*6.283 + jit(j), a1 = (j + 1)/n*6.283 + jit(j + 1);
    const pt = (a, r)=> [Math.cos(a)*r, Math.sin(a)*r], poly = inner ? [[0, 0], pt(a0, .5), pt((a0 + a1)/2, .56), pt(a1, .5)] : [pt(a0, .5), pt(a0, .99), pt(a0 + (a1 - a0)/3, 1), pt(a0 + (a1 - a0)*2/3, 1), pt(a1, .99), pt(a1, .5), pt((a0 + a1)/2, .54)];
    const cx = poly.reduce((q, v)=> q + v[0], 0)/poly.length, cy = poly.reduce((q, v)=> q + v[1], 0)/poly.length, sh = new THREE.Shape(poly.map((v)=> new THREE.Vector2(v[0] - cx, v[1] - cy)));
    const g = new THREE.ExtrudeGeometry(sh, { depth:.15, bevelEnabled:false }), pp = g.attributes.position, uv = g.attributes.uv; g.translate(0, 0, -.075);
    for(let v=0;v<pp.count;v++) uv.setXY(v, DISK_C[0] + (pp.getX(v) + cx)*DISK_R*.985, 1 - DISK_C[1] + (pp.getY(v) + cy)*DISK_R*.985);
    const m = new THREE.Mesh(g, EV.disk.material); m.userData = { cx, cy }; EV.shards.push(m); solid.add(m);
  }
  EV.crys = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color:0x9a7cff, roughness:.18, metalness:.1, flatShading:true, emissive:0x5a2fd0, emissiveIntensity:.8 }), CRYSTALS); EV.crys.frustumCulled = false; solid.add(EV.crys);
  // 巻物: 体のまわりを巡るらせんの帯。端の軸(棒)が先頭を転がる
  const N = 150, v = [], u = [], ix = [];
  for(let i=0;i<=N;i++){ const q = i/N, a = q*SCROLL_TURN*6.283 + 1.2, r = 1.12 + .10*q, y = .22 + q*1.75; for(const e of [-1, 1]){ v.push(Math.cos(a)*r, y + e*.19, Math.sin(a)*r); u.push(-q*SCROLL_TURN*.92, (e + 1)/2); } if(i < N){ const b = i*2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); sg.setIndex(ix); sg.computeVertexNormals();
  const tex = scrollTexture(); EV.scroll = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map:tex, emissiveMap:tex, emissive:0xffffff, emissiveIntensity:.35, roughness:.9, side:THREE.DoubleSide, transparent:true })); EV.scrollN = N; solid.add(EV.scroll);
  EV.rod = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .56, 14), new THREE.MeshStandardMaterial({ color:0x7a3020, roughness:.5, metalness:.2 })); solid.add(EV.rod);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(EV.mp, 3)); mg.setAttribute('aS', new THREE.BufferAttribute(EV.ms, 1)); EV.motes = new THREE.Points(mg, P.moteMat.clone()); EV.motes.frustumCulled = false; glow.add(EV.motes);
}
function evolve(ctxB, ctxF, box, q, stageCam, t, at, o){
  const p = seg(t, 0, at), after = t - at, hit = after > 0 ? Math.exp(-after*3) : 0, reb = o.kind === 'rebirth', aw = o.kind === 'awaken', hid = o.kind === 'hiden';
  if(!stand(ctxB, box, q, stageCam, after > 0 ? after + 1 : t, { color:o.color, rain:after > 0 && !hid, power:after > 0 ? .95 + .9*hit : .30 + .75*p*p })) return false;
  if(!EV || EV.map !== P.diskMat.map) buildEvolve();
  const { w, h } = box.full, E = EV, col = new THREE.Color(o.color), hot = col.clone().lerp(white, .45*p), end = after > 0 ? seg(after, 0, 1.1) : 0;
  E.motes.material.uniforms.uH.value = box.h*q*2.6;
  // ---- 石に還る ----
  const born = reb ? smooth(seg(p, .42, .60)) : 0, shake = reb && after < 0 ? Math.pow(p, 6)*.05 : 0, sx = Math.sin(t*67)*shake, sy = Math.cos(t*59)*shake, R = 1.12*born*(1 + .06*Math.pow(p, 8));
  E.disk.visible = reb && born > .01 && p < .86; const crack = reb && (p >= .86) && after < 1.6;
  E.disk.material.emissive.copy(hot); E.disk.material.emissiveIntensity = after > 0 ? 3*hit : .5 + 1.7*p*p*p;
  const face = smooth(seg(p, .62, .86));                                      // 回りながら正面を向いて止まり、ひびが入る
  E.disk.position.set(sx, EVO_Y + sy, .1); E.disk.scale.setScalar(R); E.disk.rotation.set(Math.PI/2 - .5*(1 - face), 0, 0); E.disk.rotateZ((1 - face)*9 + (1 - face)*t*5);
  E.shards.forEach((m, i)=>{ m.visible = crack; if(!crack) return; const { cx, cy } = m.userData, gap = 1 + .05*seg(p, .86, 1), k = Math.max(0, after), f = 1 - Math.exp(-k*2.6), sp = 1.6 + 2.6*h1(i + 3), l = Math.hypot(cx, cy) || 1;
    m.position.set(sx + cx*R*gap + cx/l*f*sp, EVO_Y + sy + cy*R*gap + cy/l*f*sp - 1.3*k*k, .1 + f*(1.2 + 2.2*h1(i + 9))); m.rotation.set(k*(h1(i) - .5)*14, k*(h1(i + 5) - .5)*14, k*(h1(i + 8) - .5)*6); m.scale.setScalar(R*(1 - seg(k, .9, 1.6))); });
  // ---- 結晶が包む ----
  E.crys.visible = aw && after < 1.4; if(E.crys.visible){ E.crys.material.color.copy(col).lerp(white, .15); E.crys.material.emissive.copy(col); E.crys.material.emissiveIntensity = .5 + 1.4*p*p + 4*hit;
    for(let i=0;i<CRYSTALS;i++){ const y = 1 - (i + .5)/CRYSTALS*2, a = i*2.39996 + t*.35*(1 - p), r = Math.sqrt(1 - y*y), c = smooth(seg(p, .10 + .45*h1(i), .45 + .5*h1(i))), k = Math.max(0, after), out = after > 0 ? .92 + 5*(1 - Math.exp(-k*2.4)) : 3.6 - 2.68*c, sc = .34 + .22*h1(i + 4);
      const nx = Math.cos(a)*r, nz = Math.sin(a)*r; EU.set(0, 0, 0); Q.setFromUnitVectors(V.set(0, 1, 0), S3.set(nx, y*.8, nz).normalize()); if(k) Q.multiply(new THREE.Quaternion().setFromEuler(EU.set(k*9*h1(i), k*7, k*5*h1(i + 1))));
      M4.compose(V.set(nx*out*.95, EVO_Y + y*out*1.25 - k*k*.8, nz*out*.95), Q, S3.set(sc*.55, sc*1.5, sc*.55).multiplyScalar(c*(1 - seg(k, .5, 1.4)))); E.crys.setMatrixAt(i, M4); }
    E.crys.instanceMatrix.needsUpdate = true; }
  // ---- 巻物が巡る ----
  const roll = hid ? smooth(seg(p, .04, .80)) : 0, fade = hid ? 1 - seg(after, .1, .7) : 0; E.scroll.visible = hid && fade > .01; E.rod.visible = hid && roll > 0 && p < 1;
  if(hid){ const n = Math.floor(roll*E.scrollN); E.scroll.geometry.setDrawRange(0, n*6); E.scroll.material.opacity = fade; E.scroll.material.emissiveIntensity = .3 + 1.6*seg(p, .7, 1) + 2*hit; E.scroll.rotation.y = -t*.9; E.scroll.scale.setScalar(1 - .10*seg(p, .8, 1) + .9*seg(after, 0, .7)); E.scroll.scale.y = 1;
    const qn = n/E.scrollN, a = qn*SCROLL_TURN*6.283 + 1.2 + t*.9, r = 1.15 + .1*qn; E.rod.position.set(Math.cos(a)*r, .22 + qn*1.75, Math.sin(a)*r); }
  // ---- 光 ----
  const veil = after > 0 ? hit*1.2 : (hid ? .25 : reb ? .20 : .75)*p*p; E.beam.material.uniforms.uRain.value = after > 0 && !hid ? 1 : 0; setBeam(E.beam, 0, -.1, 0, (aw ? 1.05 : 1.2) + .9*(after > 0 ? 1 - hit : 0), 6.5, col, t*1.3, 0, veil, 5);
  E.rings.forEach((r, i)=>{ const c = smooth(seg(p, .05 + i*.12, .9)), a = after > 0 ? 0 : (1 - .25*i)*smooth(seg(p, i*.10, .2 + i*.12)); setFlat(r, 0, reb ? EVO_Y : .25 + i*.85 + .12*Math.sin(t*2 + i), reb ? -.2 : 0, (reb ? [2.1, 1.7, 2.6][i] : 2.5 - 1.25*c + i*.05), reb ? -.25*(1 - p) : -Math.PI/2 + .22*Math.sin(t*1.4 + i*2), (i%2 ? -1 : 1)*(t*.6 + t*t*.5), hot, a*(hid ? .45 : .8)); });
  setFlat(E.halo, 0, EVO_Y, reb ? -.4 : .9, 1.9 + 2.5*(1 - hit)*(after > 0 ? 1 : 0), 0, 0, hot, after > 0 ? 1.3*hit : (reb ? .5 : .9)*Math.pow(p, 5));
  const k = after > 0 ? seg(after, 0, .8) : 1; E.shock.visible = k > 0 && k < 1; E.shock.position.set(0, EVO_Y, .3); E.shock.rotation.set(0, 0, 0); E.shock.scale.setScalar(4.5); const u = E.shock.material.uniforms; u.uK.value = 1 - Math.pow(1 - k, 2.2); u.uC.value.copy(col); u.uA.value = (1 - k)*(hid ? 1.3 : 2.2);
  const rk = after > 0 ? seg(after, .05, 1.3) : reb ? seg(p, .10, .50) : 0; E.ribMat.uniforms.uK.value = rk*1.5; E.ribMat.uniforms.uC.value.copy(col); E.ribMat.uniforms.uA.value = 1.2; E.ribs.forEach((m)=>{ m.visible = rk > 0 && rk < 1; m.scale.set(1.25, .95, 1.25); m.rotation.y = -t*2; });
  E.motes.material.uniforms.uC.value.copy(col).lerp(white, .3);
  for(let i=0;i<MOTES;i++){ const a = h1(i)*6.283, e = h1(i + 77)*2 - 1, f = h1(i + 191), l = Math.sqrt(1 - e*e); let r, s, an = a;
    if(after < 0){ const c = (t*(.4 + .5*f) + h1(i + 31))%1; r = (1 - c)*(1.6 + 2*f) + .25; an = a + c*3.5; s = Math.sin(c*Math.PI)*.055*(.3 + p); } else { const c = Math.min(1, after/(.7 + f)); r = .3 + (1 - (1 - c)*(1 - c))*(1.4 + 2.8*f); s = (1 - c)*.10; }
    E.mp[i*3] = Math.cos(an)*l*r; E.mp[i*3+1] = EVO_Y + e*r*.9; E.mp[i*3+2] = Math.sin(an)*l*r; E.ms[i] = s; }
  E.motes.geometry.attributes.position.needsUpdate = E.motes.geometry.attributes.aS.needsUpdate = true;
  // 体の面で奥と手前に切り分け、石→光の順に貼る
  E.cam.copy(stageCam); E.cam.setViewOffset(box.w, box.h, -box.x, -box.y, w, h); E.cam.updateMatrixWorld(); size(w, h, q);
  const side = (ctx, front)=>{ plane.normal.set(0, 0, front ? 1 : -1); plane.constant = 0; renderer.clippingPlanes = reb ? [] : [plane];   // 石に還っている間は体が見えないので切らない
   
    E.solid.visible = true; E.glow.visible = false; wipe(); renderer.render(E.s, E.cam); blit(ctx, w, h, false); E.solid.visible = false; E.glow.visible = true; wipe(); renderer.render(E.s, E.cam); blit(ctx, w, h, true); };
  if(end < 1 || after < 1.7){ if(!reb) side(ctxB, false); side(ctxF, true); }
  renderer.clippingPlanes = [];
  return true;
}

window.__aramonCine = { summon, gacha, stand, evolve, gachaSpin:GACHA_T.spin, gachaDropSec, ready:()=> ensure(), warm:()=>{ if(ensure()){ size(64, 64, 1); renderer.compile(scene, cam); } }, failed:()=> failed };
