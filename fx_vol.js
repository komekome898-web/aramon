/* =====================================================================
   技の立体エフェクト(炎・煙のかたまりと、技ごとの組み立て)

   煙や炎を「ノイズで崩れていく小さな球」の集まりとして立体の位置に置き、温度で色を塗る。
   描く先は mon3d.js の裏キャンバスで、render.js が技の奥行きの順番のところへ貼る。
   だから撃った本人や手前のモンスターは、ちゃんと炎の手前に見える
   (fx_gl.js の光の粒は画面のいちばん上に重なる別の層で、そのまま併用する)。

   竜巻・結晶・稲妻・光線・ドームのような形のある部品は fx_solid.js が持つ。
   BUILD の1項目が技1種類で、かたまり(put)と部品(F.shell / F.shard / F.ray)を並べる。

   ・どの技に使うかは volKindFor() の1か所だけで決める
   ・位置は「技が始まってからの時間」だけで決まる式で作る。覚えておく状態が無いので、
     マルチのゲストでも途中から見えても同じ形になる
   ・広がりは当たり判定と同じ range / fillSpeed を使う。見栄えで伸び縮みさせない
   ===================================================================== */
import * as THREE from './vendor/three.module.min.js';
import { FxSolid } from './fx_solid.js';

const MAX = 900;                       // 1コマに置ける球の総数
const clamp = (v, a, b)=> v < a ? a : v > b ? b : v;
const h1 = (n)=>{ const s = Math.sin(n*127.1 + 311.7)*43758.5453; return s - Math.floor(s); };

// 濃さ。広い技は向こうの相手が見えるように薄める
const OPACITY = { breath:.80, gale:.72, wall:.82, boom:.88, fireball:1 };
const FIRE_KINDS = new Set(['breath', 'wall', 'boom', 'fireball', 'gate', 'firearrow']);
// 色の階段を決め打ちする技(発注者が色を指定したもの): 沈んだ色 / 技の色 / 明るい色 / 煙
const FIXED = { darkwall:['#0c0310', '#8a0c16', '#ff2a2a', '#0a0210'] }; FIXED.darkboom = ['#1c0634', '#4a0f80', '#ff2a2a', '#0a0210'];
const FIRE_ELEMENTS = new Set(['fire', 'phoenix']);
/* 立体エフェクトを使う技なら種類を、使わないなら null を返す(null なら従来の描き方) */
export function volKindFor(o, ownerElement){
  if(o.vx !== undefined || o.lobbed){
    if(o.lobbed || o.shape === 'warhead') return null;
    if(o.projStyle) return STYLE_KIND[o.projStyle] || null;
    return o.shape ? null : o.icon ? ICON_KIND[o.icon.replace(/[\uFE0F\u{1F3FB}-\u{1F3FF}]/gu, '')] || null : 'fireball';
  }
  if(AREA_STYLE[o.style]) return AREA_STYLE[o.style];
  if(FIRE_ELEMENTS.has(ownerElement)){
    if(o.kind === 'fan' && (o.style === 'inferno' || !o.style)) return 'breath';
    if(o.kind === 'circle' && !o.style) return 'boom';
  }
  if(o.kind === 'rect') return RECT_KIND[o.style || ''] || null;
  if(o.kind === 'fan') return FAN_KIND[o.style] || (!o.style && o.range > 1500 ? (/^#ff/i.test(o.color || '') ? 'breath' : 'gale') : null);   // 色だけ指定した広い扇=レイドボスの吐息
  if(o.kind === 'circle' && o.style === 'ganonHellfireBlast') return 'darkboom';
  if(o.kind === 'circle') return BLAST_STYLES.has(o.style || '') ? 'blast' : null;
  return AREA_KIND[o.kind] || null;
}
// 弾の見た目 → 立体の種類。ここに無い弾は従来の描き方
const STYLE_KIND = { crescent:'crescent', crescentWhite:'crescent', scythe:'crescent', seaSpear:'lance', tornado:'tornado', tornadoAura:'tornado', voidOrb:'orb', strawberry:'berry', godorb:'orb', holy:'lance', requiem:'lance', iceShot:'iceshot', shockBubble:'bubbleshot' };
const ICON_KIND = { '🔥':'fireball', '💧':'water', '☠':'gas', '⚡':'spark', '🍃':'leaf', '🌸':'leaf', '🗡':'blade', '🏹':'blade', '🌱':'crescent', '👊':'fist', '🤚':'palm', '🖐':'palm', '💋':'heart' };
const RECT_KIND = { '':'beam', sakura:'beam', galaxy:'beam', lava:'wall', crystal:'crystal', zangetsu:'slash', kagune:'tentacle', shinkansen:'train', rollingShell:'roller', ganonHellfire:'darkwall' };
const AREA_KIND = { beams:'beam', zigzag:'bolt', fanZigzag:'psychic', gate:'gate' };
// 範囲技の style → 種類(形 kind を問わない)。長く残る物(泡・灯・氷の道)は life の間そのまま見せ、終わりの0.5秒で消える
const AREA_STYLE = { fullMoon:'moon', stainedGlass:'glass', spore:'spore', shockBubble:'bubble', tentacleRain:'rain', abyssLight:'lamp', iceRoll:'iceroll', iceRoad:'iceroad' };
const FAN_KIND = { jokerPiston:'firearrow', jokerSword:'greatsword' };
const BLAST_STYLES = new Set(['', 'heartBlast', 'jokerGear', 'jokerFeather']);   // 飾りの絵(ハート・歯車・羽根)は render.js がこの上に描く
const BALL_KINDS = new Set(['fireball', 'tornado', 'orb', 'lance', 'water', 'gas', 'spark', 'leaf', 'blade', 'crescent', 'fist', 'palm', 'heart', 'berry', 'iceshot', 'bubbleshot']);   // 弾(時刻は試合の時計のまま渡す)

/* 範囲技の消えぎわ(render.js の fadeAlpha と同じ式) */
function areaFade(o, t){
  const tg = o.telegraphTime || 0, life = o.life || 1, reach = tg + (o.range || 0)/Math.max(1, o.fillSpeed || 900), tail = Math.min(life - .2, Math.max(tg, Math.min(reach, life*.45)));
  return t > tail ? clamp(1 - Math.pow((t - tail)/Math.max(.2, life - tail), 1.6), 0, 1) : 1;
}
/* 折れ曲がる稲妻を p から q へ。jag=ゆれ幅。seed を変えると形が変わる。通った点を返す */
function lightning(F, p, q, n, jag, w, a, seed, heat = 1.4){
  const out = [p]; let prev = p;
  for(let i = 1; i <= n; i++){
    const k = i/n, e = i === n ? 0 : jag*(.35 + .65*Math.sin(k*Math.PI)), c = [0, 1, 2].map(m=> p[m] + (q[m] - p[m])*k + ((h1(seed*.13 + Math.floor(i/3)*5.1 + m*4.7)*2 - 1)*.75 + (h1(seed + i*3.7 + m*11.3)*2 - 1)*.42)*e*(m === 2 ? .25 : 1));
    F.ray(prev, c, w*(1 - .3*k), a, heat); prev = c; out.push(c);
  }
  return out;
}
const flying = (o)=>{ const v = Math.hypot(o.vx, o.vy, o.vz || 0) || 1, d = [o.vx/v, o.vy/v, (o.vz || 0)/v], h = Math.hypot(d[0], d[1]) || 1; return { d, s:[-d[1]/h, d[0]/h, 0], u:[-d[0]*d[2]/h, -d[1]*d[2]/h, h] }; };   // 進む向き・横・上

/* 球のまわりの光の輪・電撃・尾(光球と、いちごで共通)。lit=尾の明るさ */
function aura(o, t, put, F, c, d, s, u, r, id, far, tick, lit){
  const on = (a, b, k)=>{ const q = Math.cos(b); return [0, 1, 2].map(m=> c[m] + (s[m]*Math.cos(a)*q + u[m]*Math.sin(b) + d[m]*Math.sin(a)*q)*k); };
  for(let k = 0; k < 2; k++){ const q = t*(3 + k) + k*1.9, a = [0, 1, 2].map(m=> s[m]*Math.cos(q) + d[m]*Math.sin(q)), b = [0, 1, 2].map(m=> u[m]*.92 + (d[m]*Math.cos(q) - s[m]*Math.sin(q))*.4), z = [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]]; F.shell({ kind:'tube', o:c, x:a, y:b, z, r0:r*(1.38 + k*.22), r1:r*(1.52 + k*.22), len:r*.05, tile:[4, .2], flow:[1.6, 0], base:.85, rim:0, heat:1, cut:[.32, .2], near:30 }); }
  for(let k = 0; k < 4; k++){ const e = h1(tick*3.1 + k*7 + id)*6.28, b = (h1(tick*1.7 + k*5 + id) - .5)*2.4; lightning(F, on(e, b, r*1.0), on(e + 1.1, b*.4 + .5, r*(1.5 + .4*h1(k + tick))), 4, r*.5, r*.10, .9, tick + k*13 + id); }
  for(let i = 1; i <= 11; i++){ const k = i/11, b = h1(i*4.7 + id), w = Math.sin(t*17 + i*1.9)*r*.35*k; put(c[0] - d[0]*r*5*k*far + s[0]*w, c[1] - d[1]*r*5*k*far + s[1]*w, c[2] - d[2]*r*5*k + r*.4*(b - .3)*k, r*(.95 - .6*k)*(.8 + .4*b), i*.6 + id, lit - .5*k, .8*(1 - k*.8), .15 + k*.6); }
}
/* 引数は (技, 時刻, put, 足元の高さ, F, view)。put(x, y, z, 大きさ, 種, 温度0-1, 濃さ0-1, 崩れ0-1) がかたまりを1つ置き、
   F.shell / F.shard / F.ray が形のある部品を置く(引数の意味は fx_solid.js) */
const BUILD = {
  // 吐息: 口から出て扇いっぱいに広がり、地面をなめて燃え残る
  breath(o, t, put){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const sp = o.fillSpeed || 900, half = (o.fanAngleDeg || 45)*Math.PI/360, T = o.range/sp, N = 120, g = o.z || 0;
    for(let i = 0; i < N; i++){
      const a = h1(i*3.1 + 1), b = h1(i*5.7 + 2), c = h1(i*9.3 + 3);
      const D = o.range*Math.sqrt((i + .5)/N), at = c*Math.max(0, T*.9 - D/sp), age = run - at; if(age <= 0) continue;
      const fly = D/sp, d = Math.min(D, age*sp), rest = Math.max(0, age - fly)/.42; if(rest >= 1) continue;
      const ang = o.angle + (a*2 - 1)*half*.94, k = d/o.range, sz = (12 + d*.098)*(1 + .5*rest)*(.8 + .5*b);
      const drop = clamp(d/250, 0, 1), z = g + 44*(1 - drop*drop) + sz*.42*drop + rest*46*(.6 + b);
      put(o.x + Math.cos(ang)*(26 + d), o.y + Math.sin(ang)*(26 + d), z, sz, i*.37 + 1, 1 - .30*k*b - .85*rest*rest, clamp(age/.04, 0, 1)*(1 - rest*rest), rest*.9);
    }
    // 口元からの噴き出し。撃っている間ずっと、口と炎のかたまりをつないで見せる
    for(let i = 0; i < 34; i++){
      const a = h1(i*4.1 + 11), b = h1(i*8.3 + 12), cyc = .30, age = run - (i/34)*T*.92; if(age <= 0 || age > cyc) continue;
      const u = age/cyc, d = u*sp*.42, ang = o.angle + (a*2 - 1)*half*.55*u;
      put(o.x + Math.cos(ang)*(24 + d), o.y + Math.sin(ang)*(24 + d), g + 46 - 22*u + (b - .5)*8, 9 + 30*u, i*.47 + 20, 1.7 - .8*u, clamp(u*8, 0, 1)*(1 - u*u), u*.35);
    }
  },
  // 炎の壁: 帯に沿って次々に噴き上がる
  wall(o, t, put){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const sp = o.fillSpeed || 900, N = 110, w = (o.width || 200)/2, ca = Math.cos(o.angle), sa = Math.sin(o.angle), g = o.z || 0;
    for(let i = 0; i < N; i++){
      const a = h1(i*3.3 + 5), b = h1(i*6.1 + 6), D = o.range*(i + a)/N, age = run - D/sp; if(age <= 0) continue;
      const u = age/(.38 + .22*b); if(u >= 1) continue;
      const s = (b*2 - 1)*w*.92, sz = w*(.30 + .26*a)*(.75 + .7*u);
      put(o.x + ca*D - sa*s, o.y + sa*D + ca*s, g + sz*.35 + u*(70 + 60*a), sz, i*.41 + 3, 1 - u*u*.95, clamp(u*9, 0, 1)*(1 - u*u*u), u*.9);
    }
  },
  // 爆発: 半球に膨らみ、煙になって崩れる
  boom(o, t, put, groundZ){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const ex = o.range/(o.fillSpeed || 500), end = Math.max(.1, (o.life || 1) - (o.telegraphTime || 0)), u = run/ex, v = clamp((run - ex*.6)/(end - ex*.6), 0, 1);
    const R = o.range*(1 - Math.pow(1 - clamp(u, 0, 1), 2.4)), g = groundZ, N = 38;
    for(let i = 0; i < N; i++){
      const a = h1(i*2.9 + 7), b = h1(i*7.7 + 8), th = i*2.39996, up = Math.pow(a, .8), rr = R*(.30 + .52*b);
      const sz = o.range*(.20 + .15*a)*(.45 + .7*clamp(u, 0, 1) + .35*v);
      put(o.x + Math.cos(th)*rr*Math.sqrt(1 - up*up*.8), o.y + Math.sin(th)*rr*Math.sqrt(1 - up*up*.8), g + sz*.35 + rr*up*.85 + v*26, sz, i*.53 + 9,
          1 - 1.05*v*(.6 + .6*b), clamp(run/.03, 0, 1)*(1 - v*v), v*.95);
    }
  },
  // 火の玉: 芯と、後ろへちぎれていく尾
  fireball(o, t, put){
    if(o.delay > 0) return;
    const v = Math.hypot(o.vx, o.vy, o.vz || 0) || 1, dx = o.vx/v, dy = o.vy/v, dz = (o.vz || 0)/v, r = Math.max(9, (o.hitR || 10)*1.25), z = (o.z || 0) + 20, s0 = (o.id || 0)*.71;
    const far = Math.min(1, (o.traveled || 0)/70);
    for(let i = 12; i >= 1; i--){
      const k = i/12, w = Math.sin(t*23 + i*1.7 + s0)*r*.32*k, b = h1(i*4.7 + s0);
      put(o.x - dx*r*4.6*k*far - dy*w, o.y - dy*r*4.6*k*far + dx*w, z - dz*r*4.6*k + r*.7*k*b, r*(1.25 - .75*k)*(.85 + .4*b), i*.61 + s0, 1 - .75*k, .95*(1 - k*.75), k*.75);
    }
    put(o.x, o.y, z, r*1.45, s0, 1.5, 1, 0); put(o.x + dx*r*.3, o.y + dy*r*.3, z, r*1.15, s0 + 4, 2, 1, 0);
  },
  // 爆風: 光の殻がふくらみ、足元を煙の輪が走り、かけらが飛び散る(炎以外の色つき)
  blast(o, t, put, g, F){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const ex = o.range/(o.fillSpeed || 500), end = Math.max(.1, (o.life || 1) - (o.telegraphTime || 0)), u = clamp(run/ex, 0, 1), v = clamp((run - ex*.7)/(end - ex*.7), 0, 1), al = 1 - v*v;
    const R = o.range*clamp(run/ex, 0, 1), H = Math.max(60, R*.62), c = [o.x, o.y, g], fl = 1 - clamp(run/.16, 0, 1), sd = (o.id || 0) % 97, big = o.range > 380, N = big ? 66 : 34;
    F.bound(o.x, o.y, g + H*.4, R*1.05);
    const inside = clamp((Math.hypot(F.cam.x - o.x, F.cam.y - o.y) - R)/160, 0, 1), body = .12 + .88*inside;     // カメラが中に入る大きな爆風は、殻を薄くして前を見えるようにする
    F.shell({ kind:'ball', o:c, r:R, h:H, arc:1.62, tile:[5, 1.6], flow:[.15, -.9], base:.30*body, rim:.95*body, rimPow:1.7, heat:.62, cut:[.18 + .42*v, .22], ends:[0, .03], a:al, near:90 });
    F.shell({ kind:'ball', o:c, r:R*.72, h:H*.86, arc:1.62, tile:[3, 1.2], flow:[-.3, -1.4], base:.42*body, rim:.35*body, heat:1.05, cut:[.30 + .5*v, .25], a:al*(1 - .5*u), order:1.5, near:90 });
    F.shell({ kind:'tube', o:[o.x, o.y, g + 3], r0:R*.80, r1:R*1.0, len:7 + 16*u, tile:[9, .4], flow:[.2, .6], base:.55, rim:.5, heat:1.0, cut:[.1 + .4*v, .3], ends:[.1, .7], a:al });
    if(fl > 0) F.ray([o.x, o.y, g + H*.45], [o.x, o.y, g + H*.45], o.range*.42*(.5 + run*4), fl*inside, 1.5);
    for(let i = 0; i < N; i++){
      const a = h1(i*2.9 + 7 + sd), b = h1(i*7.7 + 8 + sd), th = i*2.39996, low = big ? i % 6 : i % 3, rr = R*(low ? .84 + .14*b : .30 + .40*b), up = low ? .06 + .16*a : .35 + .5*a, sz = o.range*(low ? .10 : .15)*(.6 + .6*a)*(.5 + .5*u + .4*v);
      put(o.x + Math.cos(th)*rr, o.y + Math.sin(th)*rr, g + sz*.4 + H*up*(.4 + .6*u) + v*22, sz, i*.53 + sd, (low ? .55 : .85) - .5*v, clamp(run/.04, 0, 1)*al*(low ? .85 : .6)*(low ? 1 : body), .15 + v*.8);
    }
    for(let i = 0; i < 16; i++){                                           // 飛び散るかけら
      const a = h1(i*4.3 + sd), b = h1(i*8.9 + sd), th = i*2.39996 + a, d = R*(.55 + .5*b), z = g + H*(.25 + .95*a)*Math.sin(Math.min(1, run/end)*2.6)*.9 + 4;
      F.shard([o.x + Math.cos(th)*d, o.y + Math.sin(th)*d, z], [Math.cos(th), Math.sin(th), .9 - 1.6*u], o.range*.012 + 1.5, o.range*(.045 + .05*b), i + run*9, .6, .6, al);
    }
  },
  // 光線: 筒の中を光が流れ、芯と二重らせんが走る。先端は当たり判定の先に付いて進む
  beam(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const n = o.kind === 'beams' ? (o.beamCount || 3) : 1, spread = (o.beamSpreadDeg || 40)*Math.PI/180, al = areaFade(o, t), hw = (o.width || 100)/2*(n > 1 ? .85 : 1), vr = Math.min(hw, 58), sp = o.fillSpeed || 900;
    for(let b = 0; b < n; b++){
      const ang = o.angle + (n > 1 ? (b/(n - 1) - .5)*spread : 0), L = Math.min((o.beamRanges && o.beamRanges[b]) || o.range, run*sp); if(L < 8) continue;
      const ca = Math.cos(ang), sa = Math.sin(ang), z0 = g + 44, z1 = view.groundZ(o.x + ca*L, o.y + sa*L) + 44, sl = (z1 - z0)/L, at = (d, s = 0, h = 0)=> [o.x + ca*d - sa*s, o.y + sa*d + ca*s, z0 + sl*d + h];
      const X = [-sa*hw/vr, ca*hw/vr, 0], Y = [0, 0, 1], Z = [ca, sa, sl], S = 16, O = at(16), len = Math.max(4, L - 16), tl = len/420;
      for(let i = 0; i <= 4; i++) F.bound(...at(L*i/4), hw*1.15);
      F.shell({ kind:'tube', o:O, x:X, y:Y, z:Z, r0:vr*.18, r1:vr, len, pow:.22, tile:[3, tl*1.1], flow:[.25, 2.6], twist:tl*1.2, base:.22, rim:.62, rimPow:1.3, heat:.78, cut:[.36, .16], ends:[.02, .03], a:al, near:130 });
      F.shell({ kind:'tube', o:O, x:X, y:Y, z:Z, r0:vr*.12, r1:vr*.56, len, pow:.25, tile:[2, tl*.8], flow:[-.4, 4.2], twist:-tl*1.6, base:.30, rim:.45, heat:1.0, cut:[.28, .25], ends:[.02, .02], a:al*.9, order:1.5, near:130 });
      F.ray(at(24), at(L), Math.min(hw, vr)*.34, al*.95, 1.5); F.ray(at(24), at(L*.55), Math.min(hw, vr)*.62, al*.35, .9);
      for(let k = 0; k < 2; k++) for(let i = 0; i < S; i++){                // らせん
        const f = (d)=>{ const q = d/L*5.2 - run*13 + k*Math.PI, w = Math.min(1, d/150)*.86; return at(d, Math.cos(q)*hw*w, Math.sin(q)*vr*w); }; F.ray(f(L*i/S), f(L*(i + 1)/S), 3.2, al*.8, 1.1);
      }
      F.ray(at(L), at(L), hw*.75, al*.8, 1.4);
      for(let i = 0; i < (n > 1 ? 18 : 40); i++){                            // 筒のまわりを流れる光の粒と、先端の渦
        const a = h1(i*3.3 + b), c = h1(i*7.1 + b), q = i*2.4 + run*7;
        if(i % 4 === 0){ const e = .35 + .5*c; put(...at(L - 40*a, Math.cos(q)*hw*e, Math.sin(q)*vr*e), Math.min(30, hw*.34)*(.7 + .5*c), i*.7 + b, .75, al*.7, .12); continue; }
        const d = L*((a + run*(1.2 + c)) % 1), e = .72 + .34*c, p = at(d, Math.cos(q)*hw*e, Math.sin(q)*vr*e); F.ray(p, at(d + 30 + 40*c, Math.cos(q + .16)*hw*e, Math.sin(q + .16)*vr*e), 1.3 + 1.3*c, al*.85, 1.2);
      }
    }
  },
  // 落雷: 空から枝分かれした稲妻が帯に沿って次々に落ちる
  bolt(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const ca = Math.cos(o.angle), sa = Math.sin(o.angle), w = (o.width || 110)/2, sp = o.fillSpeed || 900, N = Math.max(4, Math.round(o.range/190)), al = areaFade(o, t), id = (o.id || 0) % 89, reach = Math.min(o.range, run*sp); let prev = null;
    for(let i = 0; i < N; i++){
      const D = o.range*(i + .55)/N, age = run - D/sp; if(age <= 0) break;
      const s = (h1(i*5.3 + id)*2 - 1)*w*.72, x = o.x + ca*D - sa*s, y = o.y + sa*D + ca*s, z = view.groundZ(x, y), hit = [x, y, z + 2], tick = Math.floor(run*18), sd = tick*7.7 + i*31 + id, k = age/.42;
      const a = al*(k < 1 ? (k < .25 ? 1 : .55 + .45*h1(sd)) : .0), thin = w < 40 ? .7 : 1;
      if(a > 0){
        const top = [x + (h1(i + id)*2 - 1)*170, y + (h1(i*2 + id)*2 - 1)*170, z + 620], pt = lightning(F, top, hit, 24, 92, 9*thin*(1.25 - .6*k), a, sd);
        for(let q = 0; q < 4; q++){ const m = 5 + Math.floor(h1(sd + q*9)*15), p = pt[m], th = h1(sd*1.3 + q*5)*6.28, r = 60 + 80*h1(sd + q); lightning(F, p, [p[0] + Math.cos(th)*r, p[1] + Math.sin(th)*r, Math.max(z, p[2] - 60 - 90*h1(q + sd))], 6, 30, 4.2*thin, a*.8, sd + q*13, 1.2); }
        F.ray(hit, hit, w*(.9 + .5*(1 - k)), a*.9, 1.5);
        for(let q = 0; q < 3; q++){ const th = h1(sd + q*3.1)*6.28, r = w*(.7 + .5*h1(q + sd)); lightning(F, hit, [x + Math.cos(th)*r, y + Math.sin(th)*r, z + 3], 4, 20, 3.6*thin, a*.9, sd + q*17); }
      }
      F.shell({ kind:'tube', o:[x, y, z + 2], r0:w*(.3 + 1.1*Math.min(1, age*3)), r1:w*(.4 + 1.2*Math.min(1, age*3)), len:10, tile:[7, .3], flow:[.4, 1], base:.5, rim:.4, heat:.95, cut:[.1 + .6*clamp(age/.6, 0, 1), .25], ends:[.1, .7], a:al*clamp(1 - age/.7, 0, 1) });
      F.bound(x, y, z, w*1.7);
      for(let q = 0; q < 7; q++){ const a1 = h1(q*3.7 + i), b1 = h1(q*6.1 + i), u = age/(.55 + .5*b1); if(u >= 1) continue; const th = q*2.4 + i, r = w*(.25 + .55*u + .2*a1); put(x + Math.cos(th)*r, y + Math.sin(th)*r, z + 10 + 46*u*(.5 + b1), w*(.22 + .30*u)*(.8 + .5*a1), q*.61 + i, 1.5 - 1.5*u, al*(1 - u*u)*.85, .1 + u*.8); }
      if(prev && age < .5) lightning(F, prev, hit, 6, w*.7, 4*thin, al*(1 - age*2)*.9, sd + 5);                         // 地面を走る電流
      prev = hit;
    }
    if(prev && reach < o.range){ const q = [o.x + ca*reach, o.y + sa*reach, view.groundZ(o.x + ca*reach, o.y + sa*reach) + 4]; lightning(F, prev, q, 5, w*.6, 4, al*.9, Math.floor(run*18) + id); }
  },
  // 結晶: 降ってきた結晶が刺さり、地面から大きな柱が突き出す
  crystal(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const ca = Math.cos(o.angle), sa = Math.sin(o.angle), w = (o.width || 200)/2, sp = o.fillSpeed || 900, N = 20, al = areaFade(o, t), id = (o.id || 0) % 83;
    for(let i = 0; i < N; i++){
      const a = h1(i*3.1 + id), b = h1(i*5.9 + id), c = h1(i*9.7 + id), D = o.range*(i + .3 + .5*a)/N, side = ((i % 3) - 1)*.60 + (b - .5)*.55, s = side*w*.88, x = o.x + ca*D - sa*s, y = o.y + sa*D + ca*s, age = run - D/sp, z = view.groundZ(x, y);
      if(age < 0){ const f = -age/.34; if(f < 1){ const h = 430*f; F.shard([x + 60*f, y, z + h], [-.14, 0, -1], 9, 58, i, 1, .7, clamp((1 - f)*3, 0, 1)); F.ray([x + 60*f, y, z + h], [x + 60*f + 16, y, z + h + 120], 4, .5*(1 - f), .9); } continue; }
      const gr = age < .10 ? age/.10*1.18 : 1.18 - .18*clamp((age - .10)/.12, 0, 1), big = 78 + 74*c;
      for(let k = 0; k < 5; k++){                                          // 1本の太い柱と、寄り添う細い柱
        const q = k*2.4 + a*6, tilt = k ? .28 + .30*h1(k + i) : (b - .5)*.25, L = k ? big*(.32 + .34*h1(k*3 + i)) : big, r = k ? 11 : 3, d = [Math.cos(q)*tilt, Math.sin(q)*tilt, 1], m = Math.hypot(...d);
        F.shard([x + Math.cos(q)*r, y + Math.sin(q)*r, z - 6], d.map(e=> e/m), (k ? 7 : 14)*(.8 + .4*c)*Math.min(1, gr*1.1), L*gr, k + a*3, 1, .15 + .35*clamp(1 - age*3, 0, 1), al);
      }
      if(age < .3) F.ray([x, y, z + 14], [x, y, z + 14], 34*(1 - age*2), (1 - age/.3)*al, 1.4);
      for(let k = 0; k < 4; k++){ const u = age/(.7 + .5*h1(k + i)); if(u < 1) put(x + Math.cos(k*1.6 + a*6)*(14 + 44*u), y + Math.sin(k*1.6 + a*6)*(14 + 44*u), z + 8 + 20*u, 18 + 24*u, k + i*.37, .85 - .25*u, al*.55*(1 - u), .25 + .6*u); }
    }
  },
  // 念力の壁: 弧を描いた光の壁が、間をあけて何枚も押し寄せる
  psychic(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const half = (o.fanAngleDeg || 30)*Math.PI/360, sp = o.fillSpeed || 900, al = areaFade(o, t), id = (o.id || 0) % 71, tick = Math.floor(run*16);
    for(let w = 0; w < 6; w++){
      const d = run*sp - w*150; if(d < 24 || d > o.range) continue;
      const k = d/o.range, a = al*(1 - .11*w)*(k > .92 ? (1 - k)/.08 : 1), z = view.groundZ(o.x + Math.cos(o.angle)*d, o.y + Math.sin(o.angle)*d), H = 62 + 44*Math.sin(Math.min(1, k*2)*1.57);
      F.shell({ kind:'tube', o:[o.x, o.y, z], r0:d - 10, r1:d + 18, len:H, pow:2, phi0:o.angle - half, phi:half*2, tile:[24, .5], flow:[(w % 2 ? .3 : -.3), .9], base:.70, rim:.2, heat:.80, cut:[.34, .20], ends:[.03, .55], a, near:120, order:3 - w*.01 });
      let p = null; const S = 12; for(let i = 0; i <= S; i++){ const q = o.angle - half + 2*half*i/S, e = h1(i*3.3 + tick + w*7 + id), c = [o.x + Math.cos(q)*(d + 8), o.y + Math.sin(q)*(d + 8), z + H*(.62 + .30*e)]; F.bound(c[0], c[1], z + H*.4, H*.8); if(p) F.ray(p, c, 3.4, a*.95, 1.3); p = c; }
      for(let i = 0; i < 6; i++){ const e = h1(i*4.1 + w), q = o.angle + (e*2 - 1)*half*.9; put(o.x + Math.cos(q)*(d - 10), o.y + Math.sin(q)*(d - 10), z + 10, 15 + 9*e, i*.7 + w, .7, a*.45, .35); }
    }
  },
  // 竜巻: 二重に回る風のじょうごと、巻き上げられる砂とつぶて
  tornado(o, t, put, g, F){
    if(o.delay > 0) return;
    const r = Math.max(16, o.hitR || 20), H = Math.max(110, r*4.6), id = (o.id || 0)*1.7, z = Math.max(g, (o.z || 0) - 6), W = r*1.55, grow = Math.min(1, .35 + (o.traveled || 0)/160), h = H*grow;
    F.bound(o.x, o.y, z + h*.5, Math.max(h*.62, W*1.5)); F.matte();
    const seven = o.projVariant === 'bonus7', thin = seven ? .45 : 1;
    if(seven){                                                             // 番長・轟: 半透明の渦の中で、電撃をまとった7がこちらを向く
      const vx = o.x - F.cam.x, vy = o.y - F.cam.y, m = Math.hypot(vx, vy) || 1, q = Math.sin(t*5 + id)*.35, ax = [vx/m*Math.cos(q) - vy/m*Math.sin(q), vy/m*Math.cos(q) + vx/m*Math.sin(q), 0], ay = [-ax[1], ax[0], 0], c = [o.x, o.y, z + h*.52], tk = Math.floor(t*18), S = r*.88*grow;
      F.prop('seven', { o:c, x:ax, y:ay, size:S, gloss:.5, edge:.9, glow:.55, order:3.2 });
      for(let k = 0; k < 4; k++){ const e = (a, b)=> [c[0] + ay[0]*a*S, c[1] + ay[1]*a*S, c[2] + b*S]; lightning(F, e(h1(tk + k*3) - .5, .9 - k*.6), e(h1(tk*1.3 + k*5)*1.8 - .9, .5 - k*.6), 5, S*.35, S*.05, .95, tk*3 + k*11 + id); }
    }
    F.shell({ kind:'tube', o:[o.x, o.y, z], r0:r*.42, r1:W, len:h, pow:1.7, sway:r*.16, seed:id, tile:[1, 1.6], flow:[1.5, .35], twist:2.6, base:.78, rim:.10, heat:.40, cut:[.40, .10], ends:[.02, .22], a:.95*thin });
    F.shell({ kind:'tube', o:[o.x, o.y, z], r0:r*.36, r1:W*.82, len:h*.96, pow:1.65, sway:r*.16, seed:id, tile:[1, 2.4], flow:[2.1, .5], twist:3.4, base:.95, rim:0, heat:.18, cut:[.30, .16], ends:[.02, .24], a:.9*thin, order:1.5 });
    F.shell({ kind:'tube', o:[o.x, o.y, z], r0:r*.46, r1:W*1.08, len:h, pow:1.75, sway:r*.16, seed:id, tile:[1, 1.1], flow:[1.9, .3], twist:2.2, base:.80, rim:0, heat:.95, cut:[.56, .06], ends:[.03, .22], a:.75*thin });
    for(let i = 0; i < 14; i++){ const a = h1(i*3.9 + id), q = i*2.4 + t*(6 + 3*a), d = r*(.6 + .8*a); put(o.x + Math.cos(q)*d, o.y + Math.sin(q)*d, z + 6 + 10*a, r*(.42 + .35*a), i*.6 + id, .42, .7, .35); }
    for(let i = 0; i < 10; i++){ const a = h1(i*5.1 + id), k = (a + t*(.7 + .5*a)) % 1, q = i*1.9 + t*(9 + 4*a), d = (r*.42 + (W - r*.42)*Math.pow(k, 1.7))*1.12; put(o.x + Math.cos(q)*d, o.y + Math.sin(q)*d, z + h*k, r*(.40 + .55*k), i + id, .50, .75*(1 - k*k), .25 + .3*k); }
    for(let i = 0; i < 12; i++){ const a = h1(i*7.3 + id), k = (a*3.1 + t*(.5 + .4*a)) % 1, q = i*2.1 + t*(8 + 5*a), d = (r*.5 + W*.75*Math.pow(k, 1.4))*1.1; F.shard([o.x + Math.cos(q)*d, o.y + Math.sin(q)*d, z + h*k*.95], [Math.cos(q*1.7), Math.sin(q*2.3), Math.cos(t*7 + i)], r*(.07 + .07*a), r*(.18 + .18*a), i + t*6, .7, 0, 1 - k*k); }
  },
  // 光球・暗黒球: 殻と芯の二重の球に、電撃と光の輪をまとわせる
  orb(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(12, (o.visR || o.hitR || 14)*1.05), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.3, dark = o.projStyle === 'voidOrb', far = Math.min(1, (o.traveled || 0)/90), tick = Math.floor(t*18);
    F.ray(c, c, r*(dark ? 1.7 : 1.5), dark ? .60 : .85, dark ? .7 : 1.4);
    if(dark) F.prop('orb', { o:c, size:r*.98, tint:o.color || '#14121c', gloss:.35, edge:.95 });                                   // 芯の色は技の色のまま。電撃と輪だけがオーラの色
    else F.shell({ kind:'ball', o:c, r:r*.72, tile:[2, 1], flow:[.7, .5], base:.9, rim:.6, rimPow:3, heat:1.25, cut:[-.2, .1], near:30, order:2.5 });
    F.shell({ kind:'ball', o:c, r:r*1.18, tile:[3, 2], flow:[-1.1, .8], base:.05, rim:1.1, rimPow:1.8, heat:.8, cut:[.30, .2], near:30 });
    aura(o, t, put, F, c, d, s, u, r, id, far, tick, dark ? .75 : 1.1);
  },
  // 光の槍: 大きな結晶の槍が、輪と羽根のようなかけらを引いて飛ぶ
  lance(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(12, o.hitR || 20), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.3, L = r*4.2, far = Math.min(1, (o.traveled || 0)/110), b = (k)=> [0, 1, 2].map(m=> c[m] + d[m]*k);
    F.ray(b(-L*.5), b(L*.55), r*.55, .75, 1.2);
    F.shard(b(-L*.45), d, r*.40, L, t*5, 1, .55, 1); F.shard(b(-L*.38), d.map(e=> -e), r*.30, L*.42, -t*5, 1, .3, 1);
    for(let i = 0; i < 6; i++){ const q = i/6*6.283 + t*5, e = [0, 1, 2].map(m=> s[m]*Math.cos(q) + u[m]*Math.sin(q)); F.shard([0, 1, 2].map(m=> c[m] - d[m]*L*.12 + e[m]*r*.55), [0, 1, 2].map(m=> -d[m]*.8 + e[m]*.62), r*.16, r*1.35, q, .5, .4, .95); }
    for(let k = 0; k < 3; k++){ const w = r*(.95 + .35*k)*(1 + .08*Math.sin(t*20 + k)); F.shell({ kind:'tube', o:b(L*(.28 - .34*k)), x:s, y:u, z:d, r0:w, r1:w*1.12, len:r*.16, tile:[5, .2], flow:[k % 2 ? -1.5 : 1.5, 0], base:.8, rim:.2, heat:1, cut:[.25, .2], a:.95 - .22*k, near:30 }); }
    for(let i = 1; i <= 14; i++){ const k = i/14, a = h1(i*4.7 + id), q = i*2.4 + t*9, w = r*.55*k; put(c[0] - d[0]*(L*.4 + r*6*k*far) + (s[0]*Math.cos(q) + u[0]*Math.sin(q))*w, c[1] - d[1]*(L*.4 + r*6*k*far) + (s[1]*Math.cos(q) + u[1]*Math.sin(q))*w, c[2] - d[2]*r*6*k + u[2]*Math.sin(q)*w, r*(.62 - .35*k)*(.8 + .4*a), i*.6 + id, 1.1 - .6*k, .75*(1 - k*.85), .1 + k*.6); }
  },
  // 水の玉: 揺れる水のふくろと、後ろへちぎれるしずく
  water(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(8, (o.hitR || 10)*1.15), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, far = Math.min(1, (o.traveled || 0)/70), wb = Math.sin(t*19 + id)*.12;
    F.ray(c, c, r*1.05, .55, .75);
    F.shell({ kind:'ball', o:c, x:s.map(e=> e*(1 + wb)), y:u.map(e=> e*(1 - wb)), z:d.map(e=> e), r, h:r*(1.25 - wb), tile:[2, 1], flow:[.3, 1.1], base:.62, rim:.55, rimPow:2.2, heat:.62, cut:[.02, .25], near:20 });
    const hl = [0, 1, 2].map(m=> c[m] + u[m]*r*.42 - s[m]*r*.30 - d[m]*r*.35); F.ray(hl, hl, r*.30, .9, 1.6);
    for(let i = 1; i <= 9; i++){ const k = i/9, a = h1(i*4.7 + id), q = i*2.4 + t*6, w = r*(.35 + .55*k), l = r*(.9 + 4.4*k*far), p = [0, 1, 2].map(m=> c[m] - d[m]*l + (s[m]*Math.cos(q) + u[m]*Math.sin(q))*w*a); p[2] -= k*k*r*1.2; F.shard(p, d, r*(.34 - .22*k)*(.7 + .5*a), r*(.95 - .5*k), i, 1, .5, .95 - .4*k); if(i % 2) put(p[0], p[1], p[2], r*(.7 - .3*k), i*.6 + id, .8, .35*(1 - k), .35 + k*.4); }
  },
  // 毒の煙: 重くまとわりつく煙のかたまり
  gas(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(9, (o.hitR || 10)*1.3), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, far = Math.min(1, (o.traveled || 0)/90);
    for(let i = 16; i >= 0; i--){ const k = i/16, a = h1(i*4.7 + id), q = i*2.4 + t*4, w = r*(.45 + .75*k); put(c[0] - d[0]*r*6*k*far + (s[0]*Math.cos(q) + u[0]*Math.sin(q))*w, c[1] - d[1]*r*6*k*far + (s[1]*Math.cos(q) + u[1]*Math.sin(q))*w, c[2] - d[2]*r*6*k + u[2]*Math.sin(q)*w + k*r*.8, r*(.85 + .5*k)*(.8 + .4*a), i*.6 + id, .52 - .22*k + .25*a, .9*(1 - k*.85), k*.6); }
    for(let i = 0; i < 5; i++){ const q = i*1.9 + t*7, a = h1(i + id), p = [0, 1, 2].map(m=> c[m] + (s[m]*Math.cos(q) + u[m]*Math.sin(q))*r*(.8 + .5*a) - d[m]*r*a*1.5); F.ray(p, p, r*.16, .9, 1.1); }
  },
  // 電撃の弾: 白く焼けた芯から稲妻が飛び散る
  spark(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(9, (o.hitR || 10)*1.2), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, tick = Math.floor(t*22), far = Math.min(1, (o.traveled || 0)/90), off = (k, a, b)=> [0, 1, 2].map(m=> c[m] - d[m]*k + s[m]*a + u[m]*b);
    F.ray(c, c, r*1.25, 1, 1.6);
    for(let k = 0; k < 6; k++){ const q = h1(tick*3.3 + k*7 + id)*6.28, e = r*(1.5 + 1.1*h1(k + tick + id)); lightning(F, c, off((h1(k*3 + tick) - .5)*r*2, Math.cos(q)*e, Math.sin(q)*e), 4, r*.75, r*.17, .95, tick + k*13 + id); }
    for(let k = 0; k < 2; k++) lightning(F, c, off(r*6.5*far, (k - .5)*r, 0), 7, r*.95, r*.24, .85, tick*1.7 + k*19 + id);
    for(let i = 1; i <= 7; i++){ const k = i/7; put(...off(r*5*k*far, 0, r*.2), r*(1.1 - .7*k), i*.6 + id, 1.3 - .9*k, .55*(1 - k), .2 + k*.6); }
  },
  // 飛ぶ刃・矢: 平たい刀身が光の尾を引いて飛ぶ
  blade(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(9, (o.hitR || 10)*1.2), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, far = Math.min(1, (o.traveled || 0)/90), arrow = o.icon.startsWith('🏹'), b = (k, a = 0, h = 0)=> [0, 1, 2].map(m=> c[m] + d[m]*k*r + s[m]*a*r + u[m]*h*r), spin = arrow ? t*9 : .5;
    F.ray(b(-1), b(-1 - 6*far), r*.42, .55, .7); F.ray(b(-1), b(-1 - 3*far), r*.16, .9, 1.4);
    if(arrow){
      F.shard(b(-2.2), d, r*.10, r*3.6, spin, 1, .3, 1); F.shard(b(1.0), d, r*.42, r*1.7, spin, .35, .6, 1); F.shard(b(1.35), d.map(e=> -e), r*.42, r*.8, spin, .35, .4, 1);
      for(let k = 0; k < 3; k++){ const q = spin + k*2.094, e = [0, 1, 2].map(m=> s[m]*Math.cos(q) + u[m]*Math.sin(q)); F.shard(b(-2.3), [0, 1, 2].map(m=> -d[m] + e[m]*.8), r*.20, r*1.0, q, .25, .5, .95); }
    } else {
      F.shard(b(-.5), d, r*.36, r*3.1, spin, .26, .55, 1); F.shard(b(-.45), d.map(e=> -e), r*.15, r*1.35, spin, 1, 0, 1);       // 刀身と柄
      for(const k of [-1, 1]) F.shard(b(-.5), [0, 1, 2].map(m=> (s[m]*Math.cos(spin) + u[m]*Math.sin(spin))*k), r*.17, r*.85, 0, 1, .2, 1);   // つば
    }
    for(let i = 1; i <= 7; i++){ const k = i/7, a = h1(i*4.7 + id); put(...b(-1 - 4.5*k*far, (a - .5)*.8*k, (h1(i + id) - .5)*.8*k), r*(.75 - .4*k), i*.6 + id, .85 - .3*k, .45*(1 - k), .25 + k*.5); }
  },
  // 飛ぶ三日月・大鎌・斬撃: 厚みのある三日月の刃が回りながら飛ぶ(白い斬撃は回らず、立てて飛ばす)
  crescent(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(13, (o.visR || o.hitR || 12)*1.25), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, spins = o.projStyle === 'crescent' || o.projStyle === 'scythe', far = Math.min(1, (o.traveled || 0)/90), tilt = spins ? .45 : ((o.id || 0) % 3 - 1)*.7 + .35;
    const X = d, Y = [0, 1, 2].map(m=> s[m]*Math.cos(tilt) + u[m]*Math.sin(tilt)), Z = [0, 1, 2].map(m=> u[m]*Math.cos(tilt) - s[m]*Math.sin(tilt)), span = spins ? 3.7 : 2.5, p0 = -span/2 + (spins ? t*15 + id : 0), O = [0, 1, 2].map(m=> c[m] - (spins ? 0 : d[m]*r*.9)), k = spins ? 1 : 1.5;
    for(const h of [-1, 1]) F.shell({ kind:'tube', o:O, x:X, y:Y, z:Z.map(e=> e*h), r0:r*k*.52, r1:r*k*1.08, len:r*.10, pow:1, taper:1, phi0:p0, phi:span, tile:[3, .4], flow:[.6, .4], base:1, rim:0, heat:spins ? .18 : .75, cut:[-.2, .1], near:24, order:2.5 });
    F.shell({ kind:'tube', o:O.map((e, m)=> e - Z[m]*r*.05), x:X, y:Y, z:Z, r0:r*k*1.02, r1:r*k*1.12, len:r*.10, taper:.8, phi0:p0, phi:span, tile:[4, .2], flow:[.8, 0], base:1, rim:0, heat:1.5, cut:[-.2, .1], near:24 });
    for(let j = 1; j < (spins ? 3 : 4); j++) F.shell({ kind:'tube', o:O.map((e, m)=> e - (spins ? 0 : d[m]*r*.75*j*far)), x:X, y:Y, z:Z, r0:r*k*.70, r1:r*k*1.06, len:r*.05, taper:1, phi0:p0 - (spins ? .55*j : 0), phi:span, tile:[2, .8], flow:[.4, .8], base:.7, rim:0, heat:.8, cut:[.2 + .1*j, .3], a:.6 - .15*j, near:24, order:2.2 });   // 残像
    F.bound(...c, r*k*1.5);
    for(let i = 1; i <= 8; i++){ const q = i/8, a = h1(i*4.7 + id); put(c[0] - d[0]*r*4*q*far + s[0]*(a - .5)*r*1.4, c[1] - d[1]*r*4*q*far + s[1]*(a - .5)*r*1.4, c[2] - d[2]*r*4*q + (h1(i + id) - .5)*r, r*(.7 - .3*q), i*.6 + id, .55 - .2*q, .5*(1 - q), .25 + q*.5); }
  },
  // 地を走る斬撃: 立てた三日月の刃が帯の先頭を進み、後ろに薄い刃と裂け目の光を残す
  slash(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const L = Math.min(o.range, run*(o.fillSpeed || 900)), ca = Math.cos(o.angle), sa = Math.sin(o.angle), al = areaFade(o, t), w = (o.width || 55)/2; if(L < 6) return;
    const at = (d, h, s = 0)=>{ const x = o.x + ca*d - sa*s, y = o.y + sa*d + ca*s; return [x, y, view.groundZ(x, y) + h]; }, H = 78;
    for(let j = 0; j < 5; j++){
      const d = L - j*46 - 70; if(d < -60) break; const c = at(d, H*.62);
      F.bound(...c, H*1.6);
      F.shell({ kind:'tube', o:c, x:[ca, sa, 0], y:[-sa*.42, ca*.42, .91], z:[-sa*.91, ca*.91, -.42], r0:H*.62, r1:H*1.06, len:5, taper:1, phi0:-1.35, phi:2.5, tile:[3, .6], flow:[1.4, .5], base:j ? .55 : 1, rim:0, heat:j ? .7 : 1.05, cut:j ? [.2 + .09*j, .25] : [-.2, .1], a:al*(1 - j*.18), near:70, order:3 - j*.1 });
      if(!j) F.shell({ kind:'tube', o:c, x:[ca, sa, 0], y:[-sa*.42, ca*.42, .91], z:[-sa*.91, ca*.91, -.42], r0:H*1.02, r1:H*1.12, len:5, taper:.8, phi0:-1.35, phi:2.5, base:1, rim:0, heat:1.6, cut:[-.2, .1], a:al, near:70 });
    }
    for(let i = 0; i < 10; i++) F.ray(at(L*i/10, 3, (h1(i) - .5)*6), at(L*(i + 1)/10, 3, (h1(i + 1) - .5)*6), 3.2, al*.9, 1.4);
    for(let i = 0; i < 16; i++){ const a = h1(i*3.3), b = h1(i*7.7), d = L*a, k = clamp((run - d/(o.fillSpeed || 900))/.5, 0, 1); put(...at(d, 8 + 34*k*b, (b - .5)*w*1.6), 11 + 12*k, i*.7, .8 - .4*k, al*.5*(1 - k), .2 + .6*k); }
  },
  // こぶし: 岩のこぶしが噴き出しを引いて突き進む。先に空気の輪
  fist(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(9, (o.hitR || 12)*1.15), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, far = Math.min(1, (o.traveled || 0)/80), roll = Math.sin(t*9 + id)*.18, b = (k, a = 0, h = 0)=> [0, 1, 2].map(m=> c[m] + (d[m]*k + s[m]*a + u[m]*h)*r);
    F.prop('fist', { o:c, x:d, y:[0, 1, 2].map(m=> s[m]*Math.cos(roll) + u[m]*Math.sin(roll)), z:[0, 1, 2].map(m=> u[m]*Math.cos(roll) - s[m]*Math.sin(roll)), size:r*1.15, gloss:.22, edge:.25, groove:.45 });
    for(let k = 0; k < 2; k++){ const w = ((t*2.6 + k*.5) % 1); F.shell({ kind:'tube', o:b(1.5 - w*2.4), x:s, y:u, z:d, r0:r*(1.0 + w*.9), r1:r*(.85 + w*.9), len:r*.22, tile:[5, .2], flow:[1, 0], base:.6, rim:.1, heat:1.1, cut:[.3, .25], a:.75*(1 - w)*far, near:30 }); }
    F.ray(b(-1.2), b(-1.2 - 2.2*far), r*.20, .8, 1.3); F.ray(b(-1.2), b(-1.2 - 4*far), r*.38, .30, .8);
    for(let i = 1; i <= 12; i++){ const k = i/12, a = h1(i*4.7 + id), q = i*2.4 + t*7; put(...b(-1 - 5.4*k*far, Math.cos(q)*.5*k, Math.sin(q)*.5*k + .5*k), r*(.55 + .25*k)*(.75 + .5*a), i*.6 + id, 1.2 - .95*k, .7*(1 - k*.85), .1 + k*.65); }
  },
  // 手のひら: 開いた手が、空気を押す波の輪を重ねて迫る
  palm(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(9, (o.hitR || 10)*1.15), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, far = Math.min(1, (o.traveled || 0)/80), b = (k, a = 0, h = 0)=> [0, 1, 2].map(m=> c[m] + (d[m]*k + s[m]*a + u[m]*h)*r);
    F.prop('palm', { o:c, x:d, y:s, z:u, size:r*1.1, gloss:.15, edge:.55, glow:.15 });
    for(let k = 0; k < 3; k++){ const w = (t*2.2 + k/3) % 1; F.shell({ kind:'tube', o:b(.9 - w*3.4*far), x:s, y:u, z:d, r0:r*(.8 + 1.1*w), r1:r*(1.0 + 1.1*w), len:r*.12, tile:[6, .2], flow:[1.2, 0], base:.8, rim:.1, heat:1.1, cut:[.18, .25], a:.9*(1 - w), near:30 }); }
    for(let i = 0; i < 5; i++){ const a = h1(i*3.1 + id), q = i*1.257 + a, w = 1.0 + .5*a; F.ray(b(-.6 - 1.2*a, Math.cos(q)*w, Math.sin(q)*w), b(-1.2 - (1 + 1.4*a)*far, Math.cos(q)*w, Math.sin(q)*w), r*.05, .4, 1.0); }
    for(let i = 1; i <= 8; i++){ const k = i/8, a = h1(i*4.7 + id), q = i*2.4; put(...b(-.8 - 4*k*far, Math.cos(q)*.6*k, Math.sin(q)*.6*k), r*(.95 - .4*k)*(.75 + .5*a), i*.6 + id, 1.0 - .5*k, .5*(1 - k), .2 + k*.6); }
  },
  // ハート: ぷっくりしたハートが鼓動しながら飛び、小さなハートの光を残す
  heart(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), beat = 1 + .10*Math.pow(Math.max(0, Math.sin(t*14)), 3), r = Math.max(9, (o.hitR || 10)*1.25)*beat, c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, far = Math.min(1, (o.traveled || 0)/80), yaw = Math.sin(t*6 + id)*.45, b = (k, a = 0, h = 0)=> [0, 1, 2].map(m=> c[m] + (d[m]*k + s[m]*a + u[m]*h)*r);
    const turn = (q)=> ({ x:[0, 1, 2].map(m=> d[m]*Math.cos(q) + s[m]*Math.sin(q)), y:[0, 1, 2].map(m=> s[m]*Math.cos(q) - d[m]*Math.sin(q)), z:u });
    F.ray(c, c, r*1.5, .45, .7); F.prop('heart', { o:c, ...turn(yaw), size:r*1.1, gloss:.75, edge:.7, glow:.35 });
    for(let i = 1; i <= 4; i++){ const k = i/4, a = h1(i*3.3 + id), q = i*2.4 + t*3; F.prop('heart', { o:b(-1 - 3.6*k*far, Math.cos(q)*.9*k, Math.sin(q)*.6*k + .5*k), ...turn(q), size:r*(.42 - .20*k)*(.8 + .4*a), gloss:.6, edge:.7, glow:.5, a:far }); }
    for(let i = 0; i < 10; i++){ const k = i/9, a = h1(i*4.7 + id), q = i*2.4 + t*5, p = b(-.4 - 4.6*k*far, Math.cos(q)*(.5 + .7*a), Math.sin(q)*(.5 + .7*a)); F.ray(p, p, r*.12*(1.2 - k), 1 - k*.7, 1.4); if(i % 2) put(...b(-.6 - 4*k*far), r*(.8 - .4*k), i*.6 + id, .9, .4*(1 - k), .25 + k*.5); }
  },
  // いちご: つやのある大きないちごに、光の輪と電撃をまとわせる
  berry(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(12, (o.visR || o.hitR || 14)*1.05), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.3, far = Math.min(1, (o.traveled || 0)/90), tick = Math.floor(t*18), q = t*2.6, tip = [0, 1, 2].map(m=> u[m]*.93 + s[m]*Math.sin(t*4)*.3 - d[m]*.28);
    F.prop('berry', { o:c, x:d.map((e, m)=> e*Math.cos(q) + s[m]*Math.sin(q)), y:s.map((e, m)=> e*Math.cos(q) - d[m]*Math.sin(q)), z:tip, size:r*1.12, gloss:.7, edge:.25, glow:.12, edgeCol:'#ff8a8a' });
    aura(o, t, put, F, c, d, s, u, r, id, far, tick, 1);
  },
  // 転がる貝がら: 進んだ距離だけ回り、土けむりと光の筋を残す
  roller(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const L = run*(o.fillSpeed || 900), D = Math.min(o.range, L), ca = Math.cos(o.angle), sa = Math.sin(o.angle), R = Math.max(14, (o.width || 120)*.45), al = areaFade(o, t), x = o.x + ca*D, y = o.y + sa*D, z = view.groundZ(x, y), q = D/R, c = [x, y, z + R], id = (o.id || 0) % 83, over = clamp((L - o.range)/(R*3.2), 0, 1);
    for(let i = 0; i < 26; i++){ const a = h1(i*3.9 + id), b = h1(i*7.1 + id), back = 10 + 330*a, p = D - back; if(p < 0) continue; const k = back/340, X = o.x + ca*p - sa*(b*2 - 1)*R*.9, Y = o.y + sa*p + ca*(b*2 - 1)*R*.9; put(X, Y, view.groundZ(X, Y) + 8 + 44*k*b, R*(.35 + .55*k)*(.7 + .5*b), i*.6 + id, .22, al*.75*(1 - k), .1 + .7*k); }
    F.prop('shell', { o:c, x:[ca*Math.cos(q), sa*Math.cos(q), -Math.sin(q)], y:[-sa, ca, 0], z:[ca*Math.sin(q), sa*Math.sin(q), Math.cos(q)], size:R, gloss:.55, edge:.35, glow:.12, a:al*(1 - over*over) });
    F.ray(c, c, R*1.15, .30*al, .7);
    for(let k = 0; k < 3; k++) F.shell({ kind:'tube', o:[c[0] + sa*R*(.55 - .5*k), c[1] - ca*R*(.55 - .5*k), c[2]], x:[ca, sa, 0], y:[0, 0, 1], z:[-sa, ca, 0], r0:R*1.10, r1:R*1.10, len:R*.12, taper:.3, phi0:1.2 - k*.2, phi:2.6, tile:[3, .3], flow:[2.4, 0], base:.75, rim:0, heat:1.1, cut:[.28, .25], a:al*.8*(1 - over), near:60 });
    for(let i = 0; i < 14; i++){ const a = h1(i*5.3 + id), w = (a + run*3.1) % 1, e = (h1(i + id)*2 - 1)*R*.7, p = [x - ca*(R*.4 + w*120) - sa*e, y - sa*(R*.4 + w*120) + ca*e, z + 4 + Math.sin(w*3.1)*R*(.4 + a)]; F.shard(p, [-ca, -sa, .5 - w], 2.2 + 2*a, 7 + 8*a, i + t*9, .7, .3, al*(1 - w)); }
    if(over > 0) for(let i = 0; i < 16; i++){ const th = i*.3927, e = R*(.7 + 2.6*over), p = [x + Math.cos(th)*e, y + Math.sin(th)*e, z + 10 + R*over*(1 + h1(i))]; F.ray(p, [p[0] - Math.cos(th)*R*.7, p[1] - Math.sin(th)*R*.7, p[2] - R*.3], 3.5, al*(1 - over), 1.3); }
  },
  // 門: 建物(またはハートの輪)が立ち、いちばん遠くから門へ炎が押し寄せる
  gate(o, t, put, g, F, view){
    const heart = o.style === 'heart', dr = o.doorDist || 0, ca = Math.cos(o.angle), sa = Math.sin(o.angle), w = (o.width || 220)/2, x = o.x + ca*dr, y = o.y + sa*dr, z = view.groundZ(x, y), al = areaFade(o, t), rise = clamp(t/.22, 0, 1), up = rise < 1 ? 1 - Math.pow(1 - rise, 3) : 1, id = (o.id || 0) % 83, ax = { x:[ca, sa, 0], y:[-sa, ca, 0], z:[0, 0, 1] };
    if(heart){
      const bt = 1 + .04*Math.pow(Math.max(0, Math.sin(t*9)), 3), c = [x, y, z + 78*up + 6];
      F.prop('heart', { o:c, ...ax, size:[8, w*.92*bt, w*.86*bt*up], reach:w, tint:'#ff8fc6', edgeCol:'#ffd6ea', gloss:.1, edge:.4, glow:.9, a:al*.22, order:2.4 });
      F.prop('heartring', { o:c, ...ax, size:[w*.55, w*1.12*bt, w*1.02*bt*up], reach:w, tint:'#ff4fa3', edgeCol:'#ffd6ea', gloss:.9, edge:.5, glow:.3, a:al });
      for(let i = 0; i < 4; i++){ const k = (h1(i + id) + t*.5) % 1, q = i*1.7 + t; F.prop('heart', { o:[x - sa*Math.cos(q)*w*1.15, y + ca*Math.cos(q)*w*1.15, z + 20 + 170*k], x:[Math.cos(q), Math.sin(q), 0], y:[-Math.sin(q), Math.cos(q), 0], size:12*(1 - k*.5), tint:'#ff4fa3', edgeCol:'#ffd6ea', gloss:.7, edge:.6, glow:.4, a:al*Math.sin(k*3.1) }); }
      for(let i = 0; i < 22; i++){ const q = i/22*6.283 + t*1.5, a = h1(i*3.7 + Math.floor(t*6 + i)), p = [x - sa*Math.sin(q)*w*1.15, y + ca*Math.sin(q)*w*1.15, c[2] + Math.cos(q)*w*.95]; F.ray(p, p, 3 + 3*a, al*(.4 + .6*a), 1.5); }
    } else {
      F.prop('gate', { o:[x, y, z - 150*(1 - up)], ...ax, size:[w*.95, w, w*.86], reach:w*1.5, gloss:.12, edge:.10, a:al, order:2.3 });
      for(const k of [-1, 1]){ const p = [x - ca*w*.25 - sa*k*w*.62, y - sa*w*.25 + ca*k*w*.62, z + w*.40]; F.ray(p, p, 13 + 2*Math.sin(t*23 + k), al*.85*up, 1.1); }
    }
    for(let i = 0; i < 14; i++){ const a = h1(i*3.3 + id), k = i % 2 ? 1 : -1, v = clamp(t/.8, 0, 1); if(v < 1) put(x - sa*k*w*(1.0 + .3*a) + ca*(a - .5)*60, y + ca*k*w*(1.0 + .3*a) + sa*(a - .5)*60, z + 10 + 34*v*a, 20 + 24*v, i*.7 + id, .25, .7*(1 - v), .2 + .6*v); }
    const run = t - (o.telegraphTime || 0), len = o.range - dr; if(run <= 0 || len < 10) return;
    BUILD.wall({ x:o.x + ca*o.range, y:o.y + sa*o.range, z:view.groundZ(o.x + ca*o.range, o.y + sa*o.range), angle:o.angle + Math.PI, range:len, width:o.width, fillSpeed:o.fillSpeed, telegraphTime:0 }, run, put);
  },
  // 鱗赫: 節のある太い触手が何本もうねり、先から突き刺さっていく
  tentacle(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const ca = Math.cos(o.angle), sa = Math.sin(o.angle), W = o.width || 340, L = Math.min(o.range, run*(o.fillSpeed || 900)), al = areaFade(o, t), id = (o.id || 0) % 89, tick = Math.floor(t*18);
    const at = (d, s, h)=>{ const x = o.x + ca*d - sa*s, y = o.y + sa*d + ca*s; return [x, y, view.groundZ(x, y) + h]; };
    for(let k = 0; k < 6; k++){
      const a = h1(k*7.7 + id), b = h1(k*3.3 + id), dir = k % 2 ? 1 : -1, s0 = ((k + .5)/3 - 1)*W*.42, R = L*(.80 + .20*a), sw = Math.sin(t*3.4*dir + b*6.28)*W*.16, H = 120*(.6 + .6*a)*Math.min(1, L/160), r = W*.026*(.8 + .4*b);
      const B = [at(-14, s0*.22, 26), at(R*.24, s0*1.5 + sw*.5, H*1.7), at(R*.70, s0*.95 - sw, H*1.1), at(R, s0*.75 + sw*.6, 4)];
      F.prop('limb', { bend:B, r, gloss:.7, edge:.12, groove:.55, a:al, order:2.3 });
      const on = (q)=>{ const e = 1 - q; return [0, 1, 2].map(m=> B[0][m]*e*e*e + 3*B[1][m]*e*e*q + 3*B[2][m]*e*q*q + B[3][m]*q*q*q); };
      for(let j = 0; j < 9; j++){ const q = (j + .6)/10, p = on(q), n = on(q + .04), th = j*2.1 + k, z = 1 - q; F.shard(p, [(n[0] - p[0])*.05 + Math.cos(th)*.5, (n[1] - p[1])*.05 + Math.sin(th)*.5, .55], r*.30*z + 1, r*1.75*z + 4, j, .6, .15, al); }   // とげ
      if((tick + k) % 3){ let p = on(.05); for(let j = 1; j <= 8; j++){ const q = on(j/8.5).map((e, m)=> e + (h1(tick*3.1 + j*7 + k*13 + m) - .5)*r*2.2); F.ray(p, q, 1.5, al*.9, 1.4); p = q; } }
      const tip = B[3]; F.ray(tip, tip, 16, al*.8, 1.3); for(let j = 0; j < 4; j++){ const e = h1(j + k*5 + id); put(tip[0] + (e - .5)*30, tip[1] + (h1(j*3 + k) - .5)*30, tip[2] + 6 + 14*e, 13 + 9*e, j*.7 + k, .5, al*.55, .35); }
    }
  },
  // 列車: 赤い新幹線がレールの上を走り抜け、風と火花を残す(レールは render.js が敷く)
  train(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const ca = Math.cos(o.angle), sa = Math.sin(o.angle), w = (o.width || 150)*.40, L = run*(o.fillSpeed || 3200), D = Math.min(o.range, L), al = areaFade(o, t), id = (o.id || 0) % 89, at = (d, s, h)=>{ const x = o.x + ca*d - sa*s, y = o.y + sa*d + ca*s; return [x, y, view.groundZ(x, y) + h]; };
    const p = at(D, 0, 3), q = at(Math.max(0, D - w*8), 0, 3), hz = Math.max(1, Math.hypot(p[0] - q[0], p[1] - q[1])), sl = (p[2] - q[2])/hz, over = clamp((L - o.range)/500, 0, 1), show = clamp(D/(w*3), 0, 1);
    F.prop('train', { o:p, x:[ca, sa, sl], y:[-sa, ca, 0], z:[-ca*sl, -sa*sl, 1], size:[w*show, w, w], reach:w*2, cut:[[o.x + ca*34, o.y + sa*34, g], [ca, sa, 0]], gloss:.65, edge:.20, a:al*(1 - over) });
    if(D < w*13.75 + 60){ const k = clamp(1 - (D - w*11)/(w*2.75 + 60), 0, 1); F.shell({ kind:'tube', o:at(34, 0, w*.82), x:[-sa, ca, 0], y:[0, 0, 1], z:[ca, sa, 0], r0:w*1.30, r1:w*1.75, len:26, tile:[7, .4], flow:[1.6, .6], base:.85, rim:.2, heat:1.25, cut:[.18, .25], a:al*k, near:60 }); const m = at(36, 0, w*.82); F.ray(m, m, w*.74, al*.95, 1.1); }   // 飛び出してくる光の輪
    for(let i = 0; i <= 5; i++) F.bound(...at(Math.max(0, D - w*13*i/5), 0, w*.8), w*1.8);
    for(const k of [-1, 1]) F.ray(at(D - 8, k*w*.42, w*.68), at(D + 150, k*w*.62, w*.35), 9, .45*al*(1 - over), 1.1);
    for(let i = 0; i < 3; i++) F.shell({ kind:'tube', o:at(D - w*(1.2 + i*1.6), 0, w*.8), x:[-sa, ca, 0], y:[0, 0, 1], z:[ca, sa, sl], r0:w*(1.55 + .12*i), r1:w*(1.15 + .12*i), len:w*1.1, phi0:0, phi:Math.PI, tile:[5, .5], flow:[.2, 3], base:.35, rim:.35, heat:1, cut:[.42, .2], ends:[.4, .3], a:al*.7*(1 - over), near:120 });
    for(let i = 0; i < 24; i++){ const a = h1(i*3.7 + id), b = h1(i*6.1 + id), k = i % 2 ? 1 : -1, d = D - w*13*((a + t*4) % 1); if(d < 0) continue; const e = w*(1.05 + .5*b), c = at(d, k*e, w*(.15 + 1.5*b)); F.ray(c, at(Math.max(0, d - 160 - 220*a), k*e*1.1, w*(.15 + 1.5*b)), 1.8 + 1.6*a, al*.55*(1 - over), 1.2); }
    for(let i = 0; i < 16; i++){ const a = h1(i*3.7 + Math.floor(t*30)), b = h1(i*6.1 + Math.floor(t*30)), k = i % 2 ? 1 : -1, d = Math.max(0, D - w*12*a); F.ray(at(d, k*w*.74, 5), at(Math.max(0, d - 26 - 40*b), k*w*(.9 + .5*b), 6 + 30*b), 1.8, al*(1 - over), 1.5); }
    for(let i = 0; i < 26; i++){ const a = h1(i*4.9 + id), b = h1(i*8.3 + id), d = D - w*13.5 - 620*a; if(d < 0) continue; put(...at(d, (b*2 - 1)*w*(1 + a), 14 + 60*a*b), w*(.40 + .6*a), i*.6 + id, .35, al*.6*(1 - a), .15 + .7*a); }
  },
  // 炎の矢(レイドボス): 燃える大矢が帯の真ん中を次々に貫く。両わきを火が走る
  firearrow(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const ca = Math.cos(o.angle), sa = Math.sin(o.angle), D = Math.min(o.range, run*(o.fillSpeed || 900)), al = areaFade(o, t), half = (o.fanAngleDeg || 30)*Math.PI/360, id = (o.id || 0) % 83;
    for(let n = 0; n < 4; n++){
      const w = (run*(.85 + .3*h1(n*7.1 + id)) + n/4) % 1, d = D*w; if(d < 80) continue;
      const x = o.x + ca*d, y = o.y + sa*d, z = view.groundZ(x, y) + 88, f = [ca, sa, 0], b = (k, s = 0, h = 0)=> [x + ca*k - sa*s, y + sa*k + ca*s, z + h], a = al*Math.min(1, (1 - w)*8);
      F.shard(b(-110), f, 11, 190, 0, 1, .2, a); F.shard(b(52), f, 34, 96, t*4, .5, .7, a); F.shard(b(70), [-ca, -sa, 0], 34, 40, t*4, .5, .5, a);
      for(let k = 0; k < 4; k++){ const q = k*1.571 + t*4; F.shard(b(-84), [-ca - sa*Math.cos(q)*.7, -sa + ca*Math.cos(q)*.7, Math.sin(q)*.7], 13, 62, q, .25, .5, a); }
      F.ray(b(60), b(150), 15, a*.8, 1.4);
      for(let i = 0; i < 24; i++){ const k = i/23, e = h1(i*4.7 + n), q = i*2.4 + t*9; put(...b(20 - 330*k, Math.cos(q)*34*k, Math.sin(q)*34*k + 20*k), (44 - 18*k)*(.7 + .5*e), i*.6 + n*3, 1.4 - 1.0*k, a*(1 - k*.9), .1 + .7*k); }
    }
    for(let i = 0; i < 90; i++){ const a = h1(i*3.3 + id), b = h1(i*6.1 + id), e = D*Math.sqrt((i + a)/90), u = ((t*1.6 + b) % 1), q = o.angle + (b*2 - 1)*half*.95, x = o.x + Math.cos(q)*e, y = o.y + Math.sin(q)*e; put(x, y, view.groundZ(x, y) + 14 + 60*u, (24 + e*.022)*(.7 + .6*a), i*.41, .95 - .8*u, al*.7*Math.sin(u*3.14), u*.8); }
  },
  // 薙ぎ払う大剣(レイドボス): 見上げるほどの剣が扇を端から端まで振り抜き、光の刃が走る
  greatsword(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return;
    const half = (o.fanAngleDeg || 150)*Math.PI/360, D = Math.min(o.range, run*(o.fillSpeed || 900)), k = D/Math.max(1, o.range), al = areaFade(o, t), a0 = o.angle - half, A = a0 + k*half*2, z = g, id = (o.id || 0) % 83, S = Math.min(620, 260 + D*.35);
    const f = [Math.cos(A), Math.sin(A), 0], s = [-f[1], f[0], 0], h = [o.x + f[0]*70, o.y + f[1]*70, z + 120], up = [f[0]*.97, f[1]*.97, .20];
    F.prop('sword', { o:h, x:[-s[0]*.0 - f[0]*.2, -f[1]*.2, .98], y:s, z:up, size:[S*.9, S*.9, S], reach:S*.4, gloss:.9, edge:.6, glow:.15, a:al, edgeCol:'#ffe9a0' });
    F.bound(o.x + f[0]*S, o.y + f[1]*S, z + 200, 160); F.ray([0, 1, 2].map(m=> h[m] + up[m]*S*.1), [0, 1, 2].map(m=> h[m] + up[m]*S), S*.055, al*.5, 1.2);
    const arc = Math.min(1.1, k*half*2);
    for(let j = 0; j < 4; j++){ const R = S*(1.08 - .2*j); F.shell({ kind:'tube', o:[o.x, o.y, z + 130 - j*8], r0:R*.72, r1:R*1.02, len:26, taper:0, phi0:A - arc, phi:arc, tile:[4, .8], flow:[-1.4, .3], base:.75 - .12*j, rim:0, heat:1.15 - .15*j, cut:[.22 + .08*j, .3], ends:[.1, .1], a:al*(.85 - .15*j), near:120, order:3 - j*.02 }); }
    for(let j = 0; j < 4; j++){ const d = D*(1 - .13*j); if(d < 60) break; F.shell({ kind:'tube', o:[o.x, o.y, z], r0:d - 14, r1:d + 26, len:120 - 18*j, pow:2, phi0:a0, phi:Math.max(.02, A - a0), tile:[26, .6], flow:[.4, 1], base:.75, rim:.1, heat:1.05 - .12*j, cut:[.24 + .1*j, .22], ends:[.03, .6], a:al*(1 - .2*j), near:140, order:3 - j*.01 }); }   // 判定の先を走る光の刃
    for(let i = 0; i <= 10; i++){ const q = a0 + (A - a0)*i/10; F.bound(o.x + Math.cos(q)*D, o.y + Math.sin(q)*D, z + 60, 130); }
    for(let i = 0; i < 40; i++){ const a = h1(i*3.3 + id), b = h1(i*7.7 + id), q = a0 + (A - a0)*a, d = D*(.75 + .25*b); const x = o.x + Math.cos(q)*d, y = o.y + Math.sin(q)*d, zz = view.groundZ(x, y); F.shard([x, y, zz + 20 + 90*((b + t) % 1)], [Math.cos(q), Math.sin(q), 1], 4 + 4*a, 24 + 26*b, i + t*6, .4, .8, al*.9); if(i % 2) put(x, y, zz + 24, 40 + 30*a, i*.6, .8, al*.4, .4); }
  },
  // 葉・花びら: 渦を描いて舞う葉の群れ
  leaf(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(9, (o.hitR || 10)*1.3), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, far = Math.min(1, (o.traveled || 0)/90); F.matte();
    F.ray(c, c, r*.9, .45, .9);
    for(let i = 0; i < 18; i++){ const k = i/17, a = h1(i*4.7 + id), q = i*2.4 + t*11, w = r*(.35 + .75*a)*(.7 + .6*k), p = [0, 1, 2].map(m=> c[m] - d[m]*r*(4.6*k*far - .6) + (s[m]*Math.cos(q) + u[m]*Math.sin(q))*w), e = [0, 1, 2].map(m=> d[m]*.7 + (u[m]*Math.cos(q) - s[m]*Math.sin(q))*.7); F.shard(p, e, r*.34*(1 - .4*k), r*(1.05 - .45*k), q*1.3, .22, 0, 1 - k*.75); }
    for(let i = 1; i <= 7; i++){ const k = i/7; put(c[0] - d[0]*r*5*k*far, c[1] - d[1]*r*5*k*far, c[2] - d[2]*r*5*k, r*(1.0 - .5*k), i*.6 + id, .7, .40*(1 - k), .3 + k*.5); }
  },
};

/* ---------- 地面に敷く光を主役にする技 ---------- */
const linger = (o, t)=> clamp(((o.life || 1) - t)/.5, 0, 1);                 // 長く残る技の消えぎわ
const disc = (o, look, r, a, F)=>{ const d = [F.cam.x - o.x, F.cam.y - o.y], m = Math.hypot(...d) || 1, R = o.range; F.floor({ key:o.id + look, o:[o.x, o.y], x:[-d[1]/m*R, d[0]/m*R], y:[-d[0]/m*R, -d[1]/m*R], look, r, a, seed:((o.id || 0) % 13)*.077 }); };
const upright = (o, look, r, z, a, F)=>{ const d = [F.cam.x - o.x, F.cam.y - o.y], m = Math.hypot(...d) || 1; if(r > 2) F.floor({ up:true, o:[o.x, o.y, z], x:[-d[1]/m*r, d[0]/m*r, 0], y:[0, 0, r], look, a, seed:((o.id || 0) % 13)*.077 }); };   // カメラのほうを向けて宙に立てる
const strip = (o, ang, len, look, r, a, F, k = 0)=>{ const ca = Math.cos(ang), sa = Math.sin(ang), w = (o.width || 100)/2; F.floor({ key:o.id + look + k, o:[o.x + ca*len/2, o.y + sa*len/2], x:[ca*len/2, sa*len/2], y:[-sa*w, ca*w], look, r, a, seed:((o.id || 0) % 13)*.077 + k*.31 }); };
/* 爆風の時間割: u=広がり0〜1、al=濃さ、R=いまの半径(当たりと同じ速さで広がる) */
const blastTime = (o, t)=>{ const run = t - (o.telegraphTime || 0), ex = o.range/(o.fillSpeed || 500), end = Math.max(.1, (o.life || 1) - (o.telegraphTime || 0)), u = clamp(run/ex, 0, 1), v = clamp((run - ex)/(end - ex), 0, 1); return { run, u, v, al:1 - v*v, R:o.range*u, sd:(o.id || 0) % 97 }; };
Object.assign(BUILD, {
  // 満月: 地面に月が満ち、月の光の殻と、立ちのぼる光のしずく
  moon(o, t, put, g, F, view){
    const { run, u, v, al, R, sd } = blastTime(o, t); if(run <= 0) return; const H = R*.60, c = [o.x, o.y, g], inside = clamp((Math.hypot(F.cam.x - o.x, F.cam.y - o.y) - R)/160, 0, 1), body = .12 + .88*inside, fl = 1 - clamp(run/.16, 0, 1);
    disc(o, 'moon', u, al, F); F.bound(o.x, o.y, g + H*.4, R*1.02);
    F.shell({ kind:'ball', o:c, r:R, h:H, arc:1.62, tile:[4, 1.3], flow:[.10, -.5], base:.10*body, rim:.85*body, rimPow:2.4, heat:.95, cut:[.12 + .5*v, .3], ends:[0, .03], a:al*.85, near:90 });
    upright(o, 'moon', o.range*.47*(1 - Math.pow(1 - u, 3)), g + o.range*(.16 + .40*u), al*(.25 + .75*inside), F);          // 宙に満ちる月。手前からでも満月と読める
    F.ray([o.x, o.y, g + o.range*.56*u], [o.x, o.y, g + o.range*.56*u], o.range*.52*u, .55*al*inside, .5);
    if(fl > 0) F.ray([o.x, o.y, g + 40], [o.x, o.y, g + 40], o.range*.40*(.5 + run*4), fl*inside, 1.5);
    for(let i = 0; i < 26; i++){                                             // 立ちのぼる月の光と、しずく
      const a = h1(i*3.7 + sd), b = h1(i*6.1 + sd), th = i*2.39996, d = o.range*Math.sqrt((i + .5)/26)*.96, age = run - d/(o.fillSpeed || 500); if(age <= 0) continue; const x = o.x + Math.cos(th)*d, y = o.y + Math.sin(th)*d, z = view.groundZ(x, y), k = clamp(age/.5, 0, 1), h = (70 + 130*a)*(1 - Math.pow(1 - k, 3));
      if(i % 2) F.ray([x, y, z + h*.25], [x, y, z + h], 2.2 + 2.4*b, .70*al*(1 - k*.6), 1.0); F.ray([x, y, z + h], [x, y, z + h], 6 + 7*b, .9*al, 1.35);
    }
    for(let i = 0; i < 20; i++){ const a = h1(i*2.9 + sd), th = i*2.39996 + a, d = R*(.88 + .10*a), s = o.range*(.05 + .05*a); put(o.x + Math.cos(th)*d, o.y + Math.sin(th)*d, g + s*.5 + v*18, s, i*.53 + sd, .95 - .4*v, .5*al, .2 + .7*v); }
  },
  // ステンドグラスの光: ばら窓の色が地面に落ち、上から光の柱がさす。割れたガラスが舞う
  glass(o, t, put, g, F, view){
    const { run, u, v, al, R, sd } = blastTime(o, t); if(run <= 0) return; const inside = clamp((Math.hypot(F.cam.x - o.x, F.cam.y - o.y) - R)/160, 0, 1), fl = 1 - clamp(run/.16, 0, 1), H = o.range*1.5;
    disc(o, 'glass', u, al, F); F.bound(o.x, o.y, g + 100, R*1.02);
    F.shell({ kind:'tube', o:[o.x, o.y, g + 2], r0:R, r1:R*.72, len:H, tile:[10, .5], flow:[.06, -.25], base:.16*(.2 + .8*inside), rim:.42*(.2 + .8*inside), rimPow:1.6, heat:.95, cut:[.30 + .4*v, .28], ends:[.0, .9], a:al*.9, near:120 });
    upright(o, 'glass', o.range*.62*(1 - Math.pow(1 - u, 3)), g + o.range*(.72 + .22*u), al*(.25 + .75*inside), F);         // 光を落とすばら窓
    if(fl > 0) F.ray([o.x, o.y, g + 40], [o.x, o.y, g + 40], o.range*.40*(.5 + run*4), fl*inside, 1.5);
    for(let i = 0; i < 9; i++){ const th = i*.698 + sd, d = R*(i ? .70 : 0), x = o.x + Math.cos(th)*d, y = o.y + Math.sin(th)*d, z = view.groundZ(x, y); F.ray([x, y, z + 4], [x*.94 + o.x*.06, y*.94 + o.y*.06, z + H*(.6 + .4*h1(i + sd))], 6 + 6*h1(i*3 + sd), .34*al*(.3 + .7*inside), .9); }
    for(let i = 0; i < 24; i++){ const a = h1(i*4.3 + sd), b = h1(i*8.9 + sd), th = i*2.39996 + a, d = R*(.35 + .60*b), z = g + 6 + (60 + 120*a)*Math.sin(Math.min(1, run/.8)*3.0); F.shard([o.x + Math.cos(th)*d, o.y + Math.sin(th)*d, z], [Math.cos(th + run*6*(a - .5)), Math.sin(th + run*4), .5 - u], 5 + 5*a, 12 + 14*b, i + run*7, .12, .5 + .6*a, al); }
  },
  // 千年胞子: 帯ごとに菌糸が地をはい、きのこが次々に生えて胞子を噴く
  spore(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return; const n = o.kind === 'beams' ? (o.beamCount || 3) : 1, sp = o.fillSpeed || 900, al = areaFade(o, t), W = (o.width || 100)/2, id = (o.id || 0) % 83, M = Math.floor(25/n);
    for(let b = 0; b < n; b++){
      const ang = o.angle + (n > 1 ? (b/(n - 1) - .5)*(o.beamSpreadDeg || 40)*Math.PI/180 : 0), L = (o.beamRanges && o.beamRanges[b]) || o.range, D = Math.min(L, run*sp), ca = Math.cos(ang), sa = Math.sin(ang), at = (d, s, h)=>{ const x = o.x + ca*d - sa*s, y = o.y + sa*d + ca*s; return [x, y, view.groundZ(x, y) + h]; };
      strip(o, ang, L, 'spore', D/L, al, F, b); if(D < L) F.ray(at(D, 0, 24), at(D, 0, 24), W*.8, .8*al, 1.3);
      for(let i = 0; i < M; i++){                                            // きのこ
        const a = h1(i*3.7 + b*17 + id), c = h1(i*6.3 + b*11 + id), d = L*(i + .4 + .4*a)/M, age = run - d/sp; if(age <= 0) continue; const k = clamp(age/.22, 0, 1), up = k < 1 ? 1 - Math.pow(1 - k, 3)*(1 - k*1.6) : 1, s = (i % 2 ? 1 : -1)*W*(.18 + .40*c), h = (26 + 34*a)*up, r = (18 + 13*a)*up, p = at(d, s, 0);
        F.shell({ kind:'ball', o:[p[0], p[1], p[2] + h - r*.1], r, h:r*.82, arc:1.65, tile:[3, 1], flow:[.05, 0], base:.88, rim:.5, rimPow:2, heat:.62, cut:[-.1, .1], a:al, near:60 }); F.shard([p[0], p[1], p[2] - 4], [0, 0, 1], r*.34, h + r*.30, a*3, 1, .75, al);
        if(i % 2 === 0) for(let j = 0; j < 3; j++){ const q = age*1.3 - j*.14; if(q > 0 && q < 1) put(p[0] + (h1(j + i) - .5)*r*2, p[1] + (h1(j*3 + i) - .5)*r*2, p[2] + h + 14 + 74*q, 13 + 26*q, j*.7 + i, .62 - .2*q, .50*al*(1 - q), .2 + .6*q); }
      }
      for(let i = 0; i < 26; i++){ const a = h1(i*5.1 + b*9 + id), c = h1(i*2.3 + b*5 + id), d = L*a, age = run - d/sp; if(age <= 0) continue; const p = at(d, (c*2 - 1)*W*.9 + Math.sin(t*3 + i)*5, 10 + 90*((age*.7 + c) % 1)); F.ray(p, p, 3.2 + 3*c, al*.85, 1.25); }
    }
  },
  // しびれ泡: ぷるんとふるえる泡。中で小さな稲妻が走る。範囲は足元の輪で見せる
  bubble(o, t, put, g, F){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return; const al = linger(o, t), k = clamp(run/.25, 0, 1), R = o.range*(1 - Math.pow(1 - k, 3)), wb = Math.sin(run*5)*.05, c = [o.x, o.y, g + R*.82], tick = Math.floor(run*12), id = (o.id || 0) % 89, on = (a, b, q)=> [c[0] + Math.cos(a)*Math.cos(b)*R*q, c[1] + Math.sin(a)*Math.cos(b)*R*q, c[2] + Math.sin(b)*R*q*(1 - wb)];
    disc(o, 'sea', R/o.range, al, F); F.bound(...c, R*1.1);
    F.shell({ kind:'ball', o:c, r:R*(1 + wb)*.98, h:R*(1 - wb), tile:[2, 1], flow:[.12, .15], base:.16, rim:.95, rimPow:2.2, heat:.85, cut:[-.1, .15], a:al, near:50 }); F.shell({ kind:'ball', o:c, r:R*.60, h:R*.56, tile:[3, 1.4], flow:[-.3, .4], base:.20, rim:.35, heat:.75, cut:[.36, .22], a:al, order:1.5, near:50 });
    const hl = on(Math.atan2(F.cam.y - o.y, F.cam.x - o.x) + .7, .75, .86); F.ray(hl, hl, R*.10, .95*al, 1.6);
    for(let i = 0; i < 4; i++) if(h1(tick + i*7 + id) > .3){ const a = h1(tick*3.1 + i*5 + id)*6.28, b = (h1(tick*1.7 + i*3 + id) - .5)*2; lightning(F, on(a, b, .15), on(a + .5, b*.6, .95), 5, R*.30, 2.4, .95*al, tick*7 + i*13 + id); }
    for(let i = 0; i < 8; i++){ const a = h1(i*3.3 + id), q = (run*.35 + a) % 1, th = i*.785 + run*.6, p = [o.x + Math.cos(th)*R*.7*a, o.y + Math.sin(th)*R*.7*a, g + 6 + R*1.6*q]; F.ray(p, p, 3 + 2.5*a, .7*al*Math.sin(q*3.14), 1.2); }
  },
  // 飛んでいくしびれ泡: 着いた所でふくらむ泡(bubble)を小さくした物
  bubbleshot(o, t, put, g, F){
    if(o.delay > 0) return; const r = Math.max(12, (o.hitR || 13)*1.5);
    BUILD.bubble({ id:o.id, x:o.x, y:o.y, range:r, telegraphTime:0, life:99 }, 1 + t % 60, put, (o.z || 0) + 20 - r*.82, Object.assign(Object.create(F), { floor(){} }));
  },
  // 触手しぐれ: 帯いっぱいに、上から触手が降ってしぶきを上げる。1波ぶん
  rain(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return; const ca = Math.cos(o.angle), sa = Math.sin(o.angle), W = (o.width || 240)/2, sp = o.fillSpeed || 900, al = areaFade(o, t), id = (o.id || 0) % 83, n = 7;
    strip(o, o.angle, o.range, 'wave', Math.min(1, run*sp/o.range), al, F);
    for(let i = 0; i < n; i++){
      const a = h1(i*3.1 + id), b = h1(i*5.9 + id), d = o.range*(i + .55)/n, s = ((i % 2 ? 1 : -1)*.46 + (b - .5)*.4)*W, x = o.x + ca*d - sa*s, y = o.y + sa*d + ca*s, z = view.groundZ(x, y), age = run - d/sp + .16; if(age <= 0) continue; const k = clamp(age/.16, 0, 1), back = clamp((age - .30)/.35, 0, 1), top = 420 + 60*a, tipZ = z + top*(1 - k*k)*(1 - back) + top*back*back, sw = Math.sin(t*9 + i*2)*26;
      if(back < 1) F.prop('feeler', { bend:[[x - ca*190, y - sa*190, z + top + 60], [x - ca*230 - sa*sw*2, y - sa*230 + ca*sw*2, z + top*.70], [x - ca*30 + sa*sw*2, y - sa*30 - ca*sw*2, tipZ + 170], [x, y, tipZ]], r:13 + 5*a, gloss:.8, edge:.8, glow:.45, a:al*(1 - back*back), order:2.3 });
      const hit = age - .16; if(hit <= 0) continue; if(hit < .22) F.ray([x, y, z + 16], [x, y, z + 16], 46*(1 - hit*2.5), al*(1 - hit/.22), 1.4);
      F.shell({ kind:'tube', o:[x, y, z + 2], r0:20 + 130*Math.min(1, hit/.3)*.62, r1:26 + 130*Math.min(1, hit/.3)*.68, len:26*(1 - clamp(hit/.45, 0, 1)) + 3, tile:[5, .4], flow:[.3, .8], base:.6, rim:.4, heat:1, cut:[.15 + hit, .3], ends:[.05, .7], a:al*clamp(1 - hit/.45, 0, 1), near:50 });
      for(let j = 0; j < 7; j++){ const q = hit/(.35 + .25*h1(j + i*5)); if(q >= 1) continue; const th = j*.9 + a*6, e = 12 + 62*q, p = [x + Math.cos(th)*e, y + Math.sin(th)*e, z + 6 + (70 + 60*h1(j*3 + i))*4*q*(1 - q)]; F.shard(p, [Math.cos(th), Math.sin(th), 1.4 - 2.8*q], 4, 13, j, 1, .8, al*(1 - q*q)); }
    }
  },
  // 深海の灯: 足元に海の光がゆらめき、小さな灯と泡がのぼる。中から戦うので、目の高さには何も置かない
  lamp(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return; const al = linger(o, t), R = Math.min(o.range, run*(o.fillSpeed || 900)), id = (o.id || 0) % 89; disc(o, 'sea', R/o.range, al, F);
    F.shell({ kind:'tube', o:[o.x, o.y, g + 3], r0:R*.985, r1:R, len:26, tile:[14, .4], flow:[.05, .25], base:.40, rim:.25, heat:.95, cut:[.22, .3], ends:[.02, .9], a:al, near:80 }); F.bound(o.x, o.y, g, R*1.02);
    for(let i = 0; i < 34; i++){ const a = h1(i*3.3 + id), b = h1(i*7.9 + id), th = i*2.39996 + run*.12, d = R*Math.sqrt((i + .5)/34)*.97, q = (run*(.22 + .2*a) + b) % 1, x = o.x + Math.cos(th)*d, y = o.y + Math.sin(th)*d, p = [x, y, view.groundZ(x, y) + 5 + (i % 4 ? 46 : 100)*q]; F.ray(p, p, (i % 4 ? 2.6 : 5) + 2*a, .8*al*Math.sin(q*3.14), 1.25); }
  },
  // 氷つぶて: 六角の氷のかたまりが回りながら飛び、粉雪の尾を引く
  iceshot(o, t, put, g, F){
    if(o.delay > 0) return; const { d, s, u } = flying(o), r = Math.max(9, (o.hitR || 10)*1.3), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, far = Math.min(1, (o.traveled || 0)/80); F.ray(c, c, r*1.3, .55, .9);
    for(let i = 0; i < 9; i++){ const q = i*2.4 + t*9, e = i ? .75 : 0, v = [0, 1, 2].map(m=> d[m]*(i ? .35 : 1) + (s[m]*Math.cos(q) + u[m]*Math.sin(q))*e), m = Math.hypot(...v); F.shard([0, 1, 2].map(k=> c[k] - v[k]/m*r*(i ? .2 : .9)), v.map(k=> k/m), r*(i ? .34 : .62), r*(i ? 1.25 : 2.3), q, 1, .35, 1); }
    for(let i = 1; i <= 12; i++){ const k = i/12, a = h1(i*4.7 + id), q = i*2.4 + t*7, w = r*(.3 + .8*k)*a, p = [0, 1, 2].map(m=> c[m] - d[m]*r*6*k*far + (s[m]*Math.cos(q) + u[m]*Math.sin(q))*w); if(i % 2) put(...p, r*(.75 + .3*k), i*.6 + id, .95, .55*(1 - k), .3 + .5*k); else F.ray(p, p, 2.6*(1 - k*.5), .9*(1 - k), 1.4); }
  },
  // 転がる氷の玉のまわり: 玉の本体はモンスターの体。前を押しのける雪と、飛び散る氷だけを足す
  iceroll(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return; const L = run*(o.fillSpeed || 900), D = Math.min(o.range, L), ca = Math.cos(o.angle), sa = Math.sin(o.angle), W = (o.width || 60)/2, al = areaFade(o, t), id = (o.id || 0) % 83, x = o.x + ca*D, y = o.y + sa*D, z = view.groundZ(x, y), over = clamp((L - o.range)/160, 0, 1);
    strip(o, o.angle, o.range, 'ice', D/o.range, al*.75, F);
    for(let i = 0; i < 30; i++){ const a = h1(i*3.9 + id), b = h1(i*7.1 + id), p = D - 300*a; if(p < 0) continue; const s = (b*2 - 1)*W, X = o.x + ca*p - sa*s, Y = o.y + sa*p + ca*s; put(X, Y, view.groundZ(X, Y) + 6 + 46*a*b, W*(.45 + .6*a)*(.7 + .5*b), i*.6 + id, .95, al*.6*(1 - a), .15 + .7*a); }
    for(let i = 0; i < 20; i++){ const a = h1(i*5.3 + id), w = (a + run*2.6) % 1, sd = i % 2 ? 1 : -1, e = sd*W*(.6 + .4*a), p = [x - ca*w*90 - sa*e, y - sa*w*90 + ca*e, z + 5 + Math.sin(w*3.1)*(26 + 44*a)]; F.shard(p, [-ca*.6 - sa*sd*.6, -sa*.6 + ca*sd*.6, .8 - 1.4*w], 3 + 3*a, 11 + 13*a, i + t*7, 1, .5, al*(1 - w)*(1 - over)); }
    for(const sd of [1, -1]) F.shell({ kind:'tube', o:[x - ca*40, y - sa*40, z + 4], x:[ca, sa, 0], y:[-sa*sd, ca*sd, 0], r0:W*1.0, r1:W*1.35, len:46, phi0:.1, phi:1.5, tile:[4, .5], flow:[-1.6, .6], base:.5, rim:.4, heat:1.1, cut:[.25, .3], ends:[.05, .7], a:al*(1 - over), near:50 });
  },
  // 氷の道: 通った跡に残る、すべる帯。ところどころに小さな氷柱と、きらめき
  iceroad(o, t, put, g, F, view){
    const run = t - (o.telegraphTime || 0); if(run <= 0) return; const al = linger(o, t), sp = o.fillSpeed || 900, ca = Math.cos(o.angle), sa = Math.sin(o.angle), W = (o.width || 120)/2, id = (o.id || 0) % 83; strip(o, o.angle, o.range, 'ice', Math.min(1, run*sp/o.range), al, F);
    for(let i = 0; i < 30; i++){ const a = h1(i*3.1 + id), b = h1(i*5.9 + id), d = o.range*(i + a)/30, age = run - d/sp; if(age <= 0) continue; const s = (i % 2 ? 1 : -1)*W*(.84 + .10*b), x = o.x + ca*d - sa*s, y = o.y + sa*d + ca*s, z = view.groundZ(x, y), k = clamp(age/.15, 0, 1), h = (9 + 17*b)*k; F.shard([x, y, z - 2], [(a - .5)*.5, (b - .5)*.5, .9], 5 + 3*a, h, i, 1, .4, al); if(i % 2 === 0) F.shard([x + 7, y + 4, z - 2], [.35, .2, .9], 4, h*.6, i, 1, .3, al);
      const q = (run*.5 + a) % 1, e = (b*2 - 1)*W*.8, X = o.x + ca*d - sa*e, Y = o.y + sa*d + ca*e; if(i % 3 === 0) F.ray([X, Y, view.groundZ(X, Y) + 5 + 24*q], [X, Y, view.groundZ(X, Y) + 5 + 24*q], 3.4, al*Math.sin(q*3.14)*.9, 1.4); }
  },
});

// 魔神炎: 形は炎の壁・爆発と同じ。白く焼けないように温度の上を抑える
const dim = (put)=> (x, y, z, size, seed, heat, a, w)=> put(x, y, z, size, seed, Math.min(.78, heat*.8), a, w);
BUILD.gale = (o, t, put)=> BUILD.breath(o, t, put);         // 炎でない吐息(吹雪・極光)。色だけが違う
BUILD.darkwall = (o, t, put)=> BUILD.wall(o, t, dim(put));
BUILD.darkboom = (o, t, put, g)=> BUILD.boom(o, t, dim(put), g);

const VS = `
attribute vec2 corner; attribute vec4 a0; attribute vec4 a1;   // a0=中心+大きさ / a1=種,温度,濃さ,崩れ
varying vec2 vP; varying vec4 vA; varying float vNear;
void main(){
  vec4 mv = modelViewMatrix*vec4(a0.xyz, 1.0);
  float an = a1.x*6.2831, c = cos(an), s = sin(an);
  vP = corner; vA = a1;
  vNear = smoothstep(34.0, 105.0, -mv.z);                       // カメラの目の前の球は消す(画面が塗りつぶされる)
  mv.xy += mat2(c, s, -s, c)*corner*a0.w*1.25;
  gl_Position = projectionMatrix*mv;
}`;
const FS = `
precision highp float;
uniform sampler2D tNoise; uniform float uT, uA; uniform vec3 cDeep, cMid, cHot, cSmoke;
varying vec2 vP; varying vec4 vA; varying float vNear;
void main(){
  float r = length(vP); if(r > 1.0) discard;
  vec2 o = vec2(fract(vA.x*7.13), fract(vA.x*3.71));
  float n = texture2D(tNoise, vP*.21 + o + vec2(uT*.10, -uT*.17)).r*.62 + texture2D(tNoise, vP*.52 - o + vec2(-uT*.23, -uT*.31)).g*.38;
  float d = (1.0 - r)*1.55 + (n - .5)*2.1 - vA.w*.85 - .12;
  float a = smoothstep(0.0, .42, d)*smoothstep(1.0, .72, r)*vA.z*vNear;
  if(a < .004) discard;
  float heat = clamp(vA.y, 0.0, 2.0), T = clamp(d, 0.0, 1.5)*heat;
  vec3 col = mix(cDeep, cMid, smoothstep(.10, .48, T));
  col = mix(col, cHot, smoothstep(.45, .95, T));
  col = mix(col, vec3(1.0, .985, .92), smoothstep(.98, 1.45, T));
  col = mix(cSmoke*(.55 + .8*n), col, smoothstep(.06, .34, heat*(.55 + .6*n)));
  a *= uA*mix(.50, 1.0, smoothstep(.05, .5, heat));
  gl_FragColor = vec4(col*a, a);                                // 色は透明度を掛けた値
}`;

function noiseTexture(){
  const S = 128, d = new Uint8Array(S*S*4);
  const layer = (seed)=>{
    const out = new Float32Array(S*S); let amp = 1, sum = 0;
    for(let f = 4; f <= 64; f *= 2){                            // 端がつながるノイズを重ねる
      for(let y = 0; y < S; y++) for(let x = 0; x < S; x++){
        const X = x*f/S, Y = y*f/S, i = Math.floor(X), j = Math.floor(Y); let u = X - i, v = Y - j; u = u*u*(3 - 2*u); v = v*v*(3 - 2*v);
        const g = (a, b)=> h1((a % f)*1.7 + (b % f)*57.3 + f*13.1 + seed);
        out[y*S + x] += amp*((g(i, j)*(1 - u) + g(i + 1, j)*u)*(1 - v) + (g(i, j + 1)*(1 - u) + g(i + 1, j + 1)*u)*v);
      }
      sum += amp; amp *= .55;
    }
    return out.map(v=> clamp((v/sum - .5)*1.7 + .5, 0, 1));
  };
  const A = layer(1), B = layer(77);
  for(let i = 0; i < S*S; i++){ d[i*4] = A[i]*255; d[i*4 + 1] = B[i]*255; d[i*4 + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export class FxVolume {
  constructor(){
    this.n = 0;
    const g = this.geo = new THREE.BufferGeometry(), corner = new Float32Array(MAX*8), idx = new Uint16Array(MAX*6);
    for(let i = 0; i < MAX; i++){ corner.set([-1, -1, 1, -1, 1, 1, -1, 1], i*8); idx.set([0, 1, 2, 0, 2, 3].map(k=> k + i*4), i*6); }
    this.a0 = new THREE.BufferAttribute(new Float32Array(MAX*16), 4).setUsage(THREE.DynamicDrawUsage);
    this.a1 = new THREE.BufferAttribute(new Float32Array(MAX*16), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.a0); g.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
    g.setAttribute('a0', this.a0); g.setAttribute('a1', this.a1); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const c = ()=> ({ value:new THREE.Color() });
    this.mat = new THREE.ShaderMaterial({ vertexShader:VS, fragmentShader:FS, transparent:true, depthTest:false, depthWrite:false, toneMapped:false,
      uniforms:{ tNoise:{ value:noiseTexture() }, uT:{ value:0 }, uA:{ value:1 }, cDeep:c(), cMid:c(), cHot:c(), cSmoke:c() },
      blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor, side:THREE.DoubleSide });
    this.scene = new THREE.Scene(); const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.renderOrder = 2; this.scene.add(m); this.balls = m;
    this.solid = new FxSolid(this.mat.uniforms.tNoise.value, this.mat.uniforms, this.mat.uniforms.uT); this.scene.add(this.solid.group);
    this.tmp = [];
  }
  begin(){ this.n = 0; this.solid.begin(); }
  /* 技1つぶんの球を並べ、画面での範囲を返す。置けなければ null */
  add(kind, o, time, view){
    const list = this.tmp; list.length = 0;
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), room = MAX - this.n;
    const put = (x, y, z, size, seed, heat, alpha, wear)=>{ if(alpha > .01 && list.length < room) list.push([x, z, y, size, seed, heat, alpha, wear, (x - view.cam.x)*cy + (y - view.cam.y)*sy]); };
    const g = view.groundZ(o.x, o.y);
    const shot = BALL_KINDS.has(kind), S = this.solid.open(view.groundZ); S.pen.cam = view.cam;
    BUILD[kind](shot || o.z ? o : Object.assign(Object.create(o), { z:g }), shot ? time : time - o.spawnAt, put, g, S.pen, view); this.solid.close();
    if(!list.length && !S.pts.length) return null;
    list.sort((a, b)=> b[8] - a[8]);                             // 奥から
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const s = this.n;
    for(const p of list){
      const q = view.project(p[0], p[2], p[1]); if(!q) continue;
      const r = p[3]*1.25*q.scale; x0 = Math.min(x0, q.x - r); x1 = Math.max(x1, q.x + r); y0 = Math.min(y0, q.y - r); y1 = Math.max(y1, q.y + r);
      for(let c = 0; c < 4; c++){ const i = (this.n*4 + c)*4; this.a0.array.set([p[0], p[1], p[2], p[3]], i); this.a1.array.set([p[4], p[5], p[6], p[7]], i); }
      this.n++;
    }
    for(const [x, y, z, r0] of S.pts){                           // 部品のぶんの広がり。カメラの後ろへ抜ける物は画面いっぱいを取る
      const q = view.project(x, y, z); if(!q){ if(!shot && Math.hypot(x - view.cam.x, y - view.cam.y) < 420){ x0 = Math.min(x0, 0); y0 = Math.min(y0, view.h*.25); x1 = Math.max(x1, view.w); y1 = Math.max(y1, view.h); } continue; }
      const r = r0*q.scale; x0 = Math.min(x0, q.x - r); x1 = Math.max(x1, q.x + r); y0 = Math.min(y0, q.y - r); y1 = Math.max(y1, q.y + r);
    }
    return x1 > x0 ? { kind, S, start:s, count:this.n - s, x0, y0, x1, y1 } : null;
  }
  upload(){ for(const a of [this.a0, this.a1]){ a.clearUpdateRanges(); a.addUpdateRange(0, this.n*16); a.needsUpdate = true; } this.solid.upload(); }
  use(job, tint, time){
    const u = this.mat.uniforms, H = {}; this.geo.setDrawRange(job.start*6, job.count*6);
    const c = new THREE.Color(tint); c.getHSL(H, THREE.SRGBColorSpace);
    // 技の色から温度の階段を作る(低温=沈んだ色 / 高温=黄みの明るい色)。色替えスキンにも付いてくる
    const warm = H.h < .14 || H.h > .94, hot = warm ? .125 : H.h, put = (n, h, s, l)=>{ const k = u[n].value.setHSL(h, s, l, THREE.SRGBColorSpace); k.convertLinearToSRGB(); };
    const sat = Math.min(1, H.s + .1);
    put('cDeep', warm ? .015 : H.h, sat*.95, .24); put('cMid', warm ? .055 : H.h, sat, .50); put('cHot', hot, sat, .66); put('cSmoke', H.h, H.s*.16, .17);
    if(FIXED[job.kind]) ['cDeep', 'cMid', 'cHot', 'cSmoke'].forEach((n, i)=> u[n].value.set(FIXED[job.kind][i]).convertLinearToSRGB());
    else if(!FIRE_KINDS.has(job.kind)){                               // 炎でない技: 技の色を真ん中に置き、暗い側と明るい側へ広げる
      const l = clamp(H.l, .13, .86), s = H.s*clamp((1.02 - H.l)/.22, 0, 1);   // 白に近い色は、彩度の数字だけ高く出るので抑える
      put('cDeep', H.h, s, l*.42); put('cMid', H.h, s, l*.96); put('cHot', H.h, s, Math.min(.95, l + .24)); put('cSmoke', H.h, s*.45, l*.38);
    }
    u.uT.value = time % 100; u.uA.value = OPACITY[job.kind] || .9;
    this.balls.visible = job.count > 0; this.solid.use(job.S, 1);
  }
}
