/* 映画カットのひな形。films/<id>.js の shots に { tpl:'hero', mon:'fire', spot:'wild', … } と書くと1カットになる。
   座標: 1体の高さがおよそ size。x=右 / y=上 / z=手前。カメラは cam(S,[位置],[見る点],画角,…)。 */
import { SHOTS, cam, V, cl, L, ss, F, n1 } from '/film/shots.js';
import { LOOK, TITLES, tplLook, titleLook } from '/film/look.js';
import { SUIT } from '/film/shots3.js';
import * as X from '/film/fxlib.js';

/* 場所。mood=影と光の色味 / exp=明るさ / key=主な光の色 / rim=ふちの光の色 */
export const SPOTS = {
  wild:      { map:'wild_real',     weather:'sunset', at:[5200,6400],   clear:2600, mood:'warm',  exp:1.35, key:0xff8038, rim:0x6a90ff, sun:.75 },
  wildnight: { map:'wild_real',     weather:'night',  at:[8800,12600],  clear:1700, mood:'warm',  exp:1.25, key:0xffb060, rim:0x7090ff, sun:.05, fogC:0x080810 },
  volcano:   { map:'kaurea_real',   weather:null,     at:[13600,10800], clear:1200, mood:'warm',  exp:1.35, key:0xff5a20, rim:0x5a80ff, sun:.6 },
  snow:      { map:'papas_real',    weather:'aurora', at:[6500,11800],  clear:1300, mood:'cool',  exp:1.30, key:0x90d0ff, rim:0xc0a0ff, sun:.5 },
  desert:    { map:'mandy_real',    weather:'sunset', at:[8300,9000],   clear:2600, mood:'warm',  exp:1.30, key:0xff9a50, rim:0x5a86ff, sun:.8 },
  jungle:    { map:'palepale_real', weather:'mist',   at:[12600,12200], clear:1500, mood:'green', exp:1.45, key:0xc8ffa0, rim:0x60a0ff, sun:.6 },
  coast:     { map:'toble_real',    weather:'sunset', at:[9000,6200],   clear:1500, mood:'warm',  exp:1.30, key:0xffb070, rim:0x70a8ff, sun:.8 },
  ex_meadow: { map:'explore',       weather:null,     at:[2700,4500],   clear:900,  mood:'warm',  exp:1.45, key:0xffa050, rim:0x70a0ff, sun:.9 },
  ex_frost:  { map:'explore',       weather:null,     at:[14600,5200],  clear:900,  mood:'cool',  exp:1.25, key:0x90c8ff, rim:0xb090ff, sun:.7 },
  ex_volcano:{ map:'explore',       weather:null,     at:[12650,16200], clear:1000, mood:'warm',  exp:1.55, key:0xff5a20, rim:0x6080ff, sun:.7, fogC:0x4a2212 },
  ex_jungle: { map:'explore',       weather:null,     at:[3100,15300],  clear:700,  mood:'green', exp:1.60, key:0x70ff80, rim:0x60a0ff, sun:.35, fogC:0x16281e },
};
const rgb = (h)=> [1,3,5].map(i=> parseInt(h.slice(i, i+2), 16)/255);
const num = (h)=> parseInt(h.slice(1), 16);
const spotOf = (p)=>{ const s = SPOTS[p.spot || 'wild']; if(!s) throw new Error('spot が無い: ' + p.spot); return p.weather !== undefined ? { ...s, weather:p.weather } : s; };
const base = (p, s, o)=>({ map:s.map, weather:s.weather, at:p.where || s.at, clear:s.clear, sh:o.sh || 900, n:p.n || o.n, rate:p.rate });
const high = (a)=>{ for(const b of ['head','neck','chest','body','root']){ try{ if(a.rig.bones[b]) return a.bone(b).y - a.S.oy; }catch(e){} } return a.scale; };
/* 足元から立ちのぼる光の筒と筋 */
const aura = (S, col, t0)=> S.fxo((o,t,put,g,Fp)=>{ const e = Math.exp(-t*4);
  for(let k=0;k<2;k++) Fp.shell({ kind:'tube', o:[o.x,o.y,g+6], r0:120+500*(1-e)+k*60, r1:130+520*(1-e)+k*60, len:26, tile:[9,.4], flow:[.2,.6], base:.6, rim:.3, heat:.9, cut:[.2,.3], ends:[.1,.7], a:e });
  const h = n=>{ const s = Math.sin(n*127.1+311.7)*43758.5453; return s-Math.floor(s); };
  for(let j=0;j<60;j++){ const a = h(j*3.7)*6.283, r = 60+240*h(j*5.1), z = g+((h(j*9.3)+t*(.6+h(j)))%1)*620; Fp.ray([o.x+Math.cos(a)*r,o.y+Math.sin(a)*r,z],[o.x+Math.cos(a)*r,o.y+Math.sin(a)*r,z+12],1.0,.7,1.0); } }, col, { life:9 }, t0);
const lights = (S, s, k=1)=>{ S.dir(s.key, 6*k, -.8, .5, -1); S.dir(s.rim, 4*k, .9, .5, -.7); S.dir(0xffeedd, 2.6*k, .35, .5, 1); };
const camO = (s, o)=>({ sunK:s.sun, fogC:s.fogC, fogN:900, fogF:5600, sunDir:[-.5,.4,-1], ...o });

/* hero: 1体を主役に。move=push(寄る) pull(引く) orbit(回る) low(足元から見上げる) face(顔) */
const MOVE = {
  push: (k)=> [[L(-250,-130,k),L(60,120,k),L(620,430,k)], [0,L(.55,.62,k),0], L(44,40,k), L(-.06,.02,k)],
  pull: (k)=> [[L(-110,190,k),L(150,70,k),L(330,640,k)], [0,L(.70,.55,k),0], L(40,46,k), L(.05,-.03,k)],
  orbit:(k)=> [[520*Math.sin(L(-.9,.55,k)),L(90,140,k),520*Math.cos(L(-.9,.55,k))], [0,.58,0], 42, L(-.05,.05,k)],
  low:  (k)=> [[L(200,90,k),L(18,40,k),L(400,470,k)], [0,L(.75,.60,k),0], L(50,46,k), L(.08,-.02,k)],
  face: (k)=> [[L(170,110,k),L(-10,6,k),L(330,265,k)], [0,0,0], L(32,28,k), L(-.03,.02,k)],   // 頭からの位置(動く頭を追う)
};
function hero(p){ const s = spotOf(p), at = p.at ?? 6, size = p.size || 150, q = size/150, col = p.col || '#ffc860';
  return { ...base(p, s, { n:48 }), async setup(S){
    const a = S.a = await S.mon(p.mon, { scale:size, yaw:p.yaw ?? -.15, y:p.up || 0, env:.95, gear:p.gear ? SUIT[p.gear] : undefined }); a.ev = [[F(at), p.act || 'angry', 1.3]];
    if(p.aura !== false) aura(S, col, F(at));
    S.fxo(X.motes, col, { n:180, B:380, s:.9, vz:80, life:9 }, -2); lights(S, s); S.k = S.point(0xfff0e0, 1.5, 260, -160, 280, 330);
    if(p.fx === 'fire') for(const [f,x,z,R] of [[at,-900,-1200,380],[at+5,900,-1300,420]]) S.fxo(X.boom, '#ff7a18', { x, y:z, R, n:240, life:5, fire:1, id:f*3.1+4, sp:.8, burn:1.7, sparks:70 }, F(f));
  }, frame(S,t){ const k = ss(0, F(this.n), t), h = S.h || (S.h = Math.max(size*.7, high(S.a))), [P,T,fov,roll] = (MOVE[p.move || 'push'])(k), y = h*1.25;
    if(p.move === 'face'){ let b; try{ b = S.a.bone('head'); }catch(e){} if(b){ const x = b.x-S.ox, v = b.y-S.oy, z = b.z-S.oz; S.f = S.f ? S.f.map((c,i)=> c+([x,v,z][i]-c)*.12) : [x,v,z]; const [X0,Y0,Z0] = S.f; cam(S, [X0+P[0]*q,Y0+P[1]*q,Z0+P[2]*q], [X0,Y0,Z0], fov, camO(s, { hand:1, hit:[[F(at),1.4,.25]], ap:3, fd:Math.hypot(P[0],P[2])*q-20, roll })); S.marks = { c:S.abs(X0,Y0,Z0) }; return; } }
    cam(S, [P[0]*q,P[1]*q,P[2]*q], [T[0], T[1]*y, T[2]], fov, camO(s, { hand:1, hit:[[F(at),1.6,.25]], ap:4, fd:Math.hypot(P[0],P[2])*q-20, roll })); S.marks = { c:S.abs(0,h*.8,0) }; } }; }

/* boss: 探検の大型(uneb / yukizna / doromag / shidara)が吠える。crystal:true で結晶をまとう */
function boss(p){ const s = spotOf({ spot:'ex_meadow', ...p }), at = p.at ?? 8, size = p.size || 420, col = p.col || '#ffc070';
  return { ...base(p, s, { n:48, sh:1300 }), async setup(S){
    const b = S.b = await S.mon(p.mon, { boss:1, scale:size, yaw:p.yaw ?? .1, y:p.up ?? (p.mon === 'yukizna' ? 60 : 0), env:.65 });
    b.pose = (a,t)=> Object.assign({ rage:p.rage ?? 1, variant:p.crystal ? 'crystal' : '' }, t >= F(at) ? { state:'roar', t:t-F(at), left:Math.max(.1, F(this.n-at)-(t-F(at))) } : {});
    S.fxo(X.motes, col, { n:200, B:440, s:1, vz:50, vx:20, life:9 }, -2); S.fxo(X.dust, '#a88a60', { x:0, y:-100, R:800, s:130, n:150, L:3, trail:2, up:110, den:.38, life:8 }, -2);
    if(p.debris !== false) S.debris(90, { t0:F(at), r:260, v:600, up:900, size:28, g:1300, color:0x5a4a36, seed:5, life:5 });
    lights(S, s, .85); S.k = S.point(0xffe0c0, 1.8, 420, -200, 640, 860);
  }, frame(S,t){ const k = ss(0, F(this.n), t), q = size/430, u = p.move === 'pull';
    cam(S, [L(-280,-90,k)*q, L(u?300:170,u?190:430,k)*q, L(u?760:1180,u?1240:960,k)*q], [0, L(520,620,k)*q, 60*q], L(40,38,k), camO(s, { hand:1.3, hit:[[F(at),2.4,.7]], ap:3, fd:900*q, fogN:700, fogF:4600, roll:L(.05,-.05,k) })); S.marks = { c:S.abs(0,600*q,0) }; } }; }

/* march: 何体かが爆発の中をこちらへ駆けてくる。mons:['fire','spark',…](2〜5体) */
function march(p){ const s = spotOf(p), n = p.n || 48, v = 880, ex = p.blasts || [6,14,24,34].filter(f=> f < n-4), XS = [[10,0],[-250,-110],[240,-70],[-470,-260],[460,-240]];
  return { ...base(p, s, { n, sh:1100 }), async setup(S){
    for(const [i,k] of p.mons.slice(0,5).entries()){ const [x,z] = XS[i]; const a = await S.mon(k, { scale:i ? 138 : 152, x, z, env:.7, seed:i*2+2, gear:p.gear ? SUIT[p.gear] : undefined }); a.speed = 6.2; a.drive = (q,t)=>{ q.z = z+v*t; };
      S.fxo(X.dust, '#d8b890', { x, y:z, R:60, s:42, n:80, L:.7, trail:3, py:b=> v*(b-1), den:.5, life:6, id:x*.1 }, -1); }
    for(const [i,f] of ex.entries()){ const x = (i%2 ? 1 : -1)*(820+20*i), z = 300+380*i; S.fxo(X.boom, '#ff7a18', { x, y:z, R:300, n:260, life:3, fire:1, id:f*3.7, sparks:80 }, F(f)); S.debris(60, { t0:F(f), x, z, r:90, v:900, up:1000, size:26, color:0x4a3626, seed:f }); const l = S.point(0xff8a30, 0, 300, x, 160, z); l.t0 = F(f); }
    S.dir(s.key, 6.5, .35, .45, -1); S.dir(s.rim, 1.8, -1, .4, -.2); S.fxo(X.motes, p.col || '#ffa040', { n:200, B:460, s:1, vz:60, life:9, fire:1 }, -2);
  }, frame(S,t){ for(const l of S.lights) if(l.t0 != null) l.intensity = t < l.t0 ? 0 : 14*90000*Math.exp(-(t-l.t0)*5); const z = v*t, k = t/F(n);
    cam(S, [L(-190,210,k),L(110,90,k),z+L(740,600,k)], [L(20,-10,k),L(190,215,k),z-60], L(46,48,k), camO(s, { hand:2.4, hit:ex.map((f,i)=> [F(f),1+.12*i,.2]), sunDir:[.35,.3,-1], fogN:1400, roll:L(.07,-.06,k), ap:2.5, fd:L(700,560,k) })); S.marks = { c:S.abs(0,180,z) }; } }; }

/* lineup: 横に並んだ仲間の前を、カメラが流れる。mons:[…](3〜9体) */
function lineup(p){ const s = spotOf(p), m = p.mons, W = 230, at = p.at ?? 10;
  return { ...base(p, s, { n:60, sh:1300 }), async setup(S){
    for(const [i,k] of m.entries()){ const x = (i-(m.length-1)/2)*W, z = -Math.abs(i-(m.length-1)/2)*55-(i%2)*50; const a = await S.mon(k, { scale:p.size || 140, x, z, yaw:-x*.0003, env:.8, seed:i+1 }); a.ev = [[F(at+i*2), ['angry','joy','sp'][i%3], 1.2]]; }
    S.fxo(X.motes, p.col || '#ffd090', { n:240, B:520, s:1, vz:70, vx:40, life:9 }, -3); S.fxo(X.dust, '#c8a080', { x:0, y:-300, R:1200, s:150, n:150, L:4, up:50, den:.2, life:8, trail:2 }, -2); lights(S, s); S.k = S.point(0xffe0c0, 1.8, 600, 0, 380, 560);
  }, frame(S,t){ const k = ss(-.1, F(this.n)+.1, t), w = (m.length-1)*W/2; S.k.position.copy(S.abs(L(-w*.8,w*.5,k),380,560));
    cam(S, [L(-w*.75,w*.15,k),L(80,170,k),L(520,430+w*.62,k)], [L(-w*.55,0,k),L(115,120,k),-60], L(44,54,k), camO(s, { hand:1.1, ap:3, fd:L(540,490+w*.62,k), roll:L(-.05,.03,k), fogN:1400 })); S.marks = { c:S.abs(0,200,0) }; } }; }

/* tease: 正体を隠した影。光は後ろから。まだ出ていないモンスターの予告に使う(出る日を文字で書くこと) */
function tease(p){ const s = spotOf({ spot:'wildnight', ...p }), size = p.size || 170, q = size/150, col = p.col || '#9fd0ff';
  return { ...base(p, s, { n:60 }), async setup(S){
    const a = S.a = await S.mon(p.mon, { scale:size, yaw:p.yaw ?? .5, y:p.up || 0, env:.02, dim:.03, em:0 }); a.ev = [[F(p.at ?? 24), p.act || 'angry', 1.2]];
    S.fxo(X.boom, col, { x:0, y:-900, R:420, n:200, life:9, id:3, sp:.3, end:9, burn:1.2 }, -.8); S.fxo(X.dust, col, { x:0, y:-300, R:800, s:150, n:200, L:3, up:60, den:.5, life:9, trail:3 }, -3); S.fxo(X.motes, col, { n:240, B:420, s:.9, vz:50, life:9 }, -2);
    S.r = S.dir(num(col), 9, .1, .35, -1); S.b1 = S.point(num(col), 9, 420, 0, 260, -420);
  }, frame(S,t){ const k = ss(0, F(this.n), t), h = S.h || (S.h = Math.max(size*.7, high(S.a))); S.b1.intensity = (6+5*n1(t*3,2)+6*k)*420*420;
    cam(S, [L(-90,60,k)*q,L(40,90,k)*q,L(640,470,k)*q], [0,h*.62,0], L(42,38,k), camO(s, { hand:.8, sunK:0, fogN:500, fogF:3200, fogC:0x04060c, ap:4, fd:520*q, roll:L(.04,-.02,k) })); S.marks = { c:S.abs(0,h*.7,-300) }; } }; }

/* title: 題名の立体文字。文字は設定の end。縦長は寄せて撮り直す(tall) */
function title(p, tall){ const T = SHOTS.t1; return { ...T, n:p.n || 132, native:true, async setup(S){ const m = S.mon; let i = 0;
  /* guards: 題名の左右に立つ2体。書かなければ探検の大型 */
  if(p.guards) S.mon = (k, o)=>{ const g = p.guards[i++ % p.guards.length], big = ['uneb','yukizna','doromag','shidara'].includes(g); return m(g, { ...o, boss:big ? 1 : 0, scale:big ? o.scale : 330, env:.6 }); };
  await T.setup.call(this, S); S.mon = m; if(tall){ S.LG.scale.setScalar(1.12); } },
  frame(S,t){ T.frame.call(this, S, t); if(tall){ const k = 1-Math.exp(-Math.max(0,t)*2.2), d = L(1500,2150,k)-t*30; cam(S, [L(-40,40,t/2.5),L(260,330,k),d], [0,L(330,215,k),0], 38, { hand:.5, hit:[[0,3.2,.28]], sunK:.5, fogN:1500, fogF:7600, sunDir:[.3,.4,-1], ap:2, fd:d-50 }); } } }; }

export const TPL = { hero, boss, march, lineup, tease, title };
/* ひな形ごとの光の既定(at=光が走るコマ) */
const DEF = { hero:{ at:6, pop:.24 }, boss:{ at:8, pop:.16, shock:1 }, march:{ at:0, pop:0 }, lineup:{ at:0, pop:0, rays:.1 }, tease:{ at:0, pop:0, rays:.35 } };
export function addTemplates(film, tall){
  for(const [id, p] of Object.entries(film.shots || {})){
    if(!TPL[p.tpl]) throw new Error(`ひな形 ${p.tpl} はありません(${Object.keys(TPL).join(' / ')})`);
    SHOTS[id] = TPL[p.tpl](p, tall);
    if(p.tpl === 'title'){ TITLES.add(id); LOOK[id] = titleLook; continue; }
    const s = spotOf(p.tpl === 'boss' ? { spot:'ex_meadow', ...p } : p.tpl === 'tease' ? { spot:'wildnight', ...p } : p);
    LOOK[id] = tplLook(p, { ...DEF[p.tpl], exp:s.exp, mood:s.mood, rgb:rgb(p.col || '#ffd0a0') });
  }
}
