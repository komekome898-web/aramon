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
const OPACITY = { breath:.80, wall:.82, boom:.88, fireball:1 };
const FIRE_KINDS = new Set(['breath', 'wall', 'boom', 'fireball']);
const FIRE_ELEMENTS = new Set(['fire', 'phoenix']);
/* 立体エフェクトを使う技なら種類を、使わないなら null を返す(null なら従来の描き方) */
export function volKindFor(o, ownerElement){
  if(o.vx !== undefined || o.lobbed){
    if(o.lobbed || o.shape === 'warhead') return null;
    if(o.projStyle) return STYLE_KIND[o.projStyle] || null;
    return o.shape ? null : o.icon ? ICON_KIND[o.icon.replace(/[\uFE0F\u{1F3FB}-\u{1F3FF}]/gu, '')] || null : 'fireball';
  }
  if(FIRE_ELEMENTS.has(ownerElement)){
    if(o.kind === 'fan' && (o.style === 'inferno' || !o.style)) return 'breath';
    if(o.kind === 'circle' && !o.style) return 'boom';
  }
  if(o.kind === 'rect') return RECT_KIND[o.style || ''] || null;
  if(o.kind === 'circle') return BLAST_STYLES.has(o.style || '') ? 'blast' : null;
  return AREA_KIND[o.kind] || null;
}
// 弾の見た目 → 立体の種類。ここに無い弾(拳・刃・矢など)は従来の描き方
const STYLE_KIND = { crescent:'crescent', crescentWhite:'crescent', scythe:'crescent', seaSpear:'lance', tornado:'tornado', tornadoAura:'tornado', voidOrb:'orb', godorb:'orb', holy:'lance', requiem:'lance' };
const ICON_KIND = { '🔥':'fireball', '💧':'water', '☠':'gas', '⚡':'spark', '🍃':'leaf', '🌸':'leaf', '🗡':'blade', '🏹':'blade', '🌱':'crescent' };
const RECT_KIND = { '':'beam', sakura:'beam', galaxy:'beam', lava:'wall', crystal:'crystal', zangetsu:'slash' };
const AREA_KIND = { beams:'beam', zigzag:'bolt', fanZigzag:'psychic' };
const BLAST_STYLES = new Set(['', 'heartBlast', 'jokerGear', 'jokerFeather']);   // 飾りの絵(ハート・歯車・羽根)は render.js がこの上に描く
const BALL_KINDS = new Set(['fireball', 'tornado', 'orb', 'lance', 'water', 'gas', 'spark', 'leaf', 'blade', 'crescent']);   // 弾(時刻は試合の時計のまま渡す)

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
    F.shell({ kind:'tube', o:[o.x, o.y, z], r0:r*.42, r1:W, len:h, pow:1.7, sway:r*.16, seed:id, tile:[1, 1.6], flow:[1.5, .35], twist:2.6, base:.78, rim:.10, heat:.40, cut:[.40, .10], ends:[.02, .22], a:.95 });
    F.shell({ kind:'tube', o:[o.x, o.y, z], r0:r*.36, r1:W*.82, len:h*.96, pow:1.65, sway:r*.16, seed:id, tile:[1, 2.4], flow:[2.1, .5], twist:3.4, base:.95, rim:0, heat:.18, cut:[.30, .16], ends:[.02, .24], a:.9, order:1.5 });
    F.shell({ kind:'tube', o:[o.x, o.y, z], r0:r*.46, r1:W*1.08, len:h, pow:1.75, sway:r*.16, seed:id, tile:[1, 1.1], flow:[1.9, .3], twist:2.2, base:.80, rim:0, heat:.95, cut:[.56, .06], ends:[.03, .22], a:.75 });
    for(let i = 0; i < 14; i++){ const a = h1(i*3.9 + id), q = i*2.4 + t*(6 + 3*a), d = r*(.6 + .8*a); put(o.x + Math.cos(q)*d, o.y + Math.sin(q)*d, z + 6 + 10*a, r*(.42 + .35*a), i*.6 + id, .42, .7, .35); }
    for(let i = 0; i < 10; i++){ const a = h1(i*5.1 + id), k = (a + t*(.7 + .5*a)) % 1, q = i*1.9 + t*(9 + 4*a), d = (r*.42 + (W - r*.42)*Math.pow(k, 1.7))*1.12; put(o.x + Math.cos(q)*d, o.y + Math.sin(q)*d, z + h*k, r*(.40 + .55*k), i + id, .50, .75*(1 - k*k), .25 + .3*k); }
    for(let i = 0; i < 12; i++){ const a = h1(i*7.3 + id), k = (a*3.1 + t*(.5 + .4*a)) % 1, q = i*2.1 + t*(8 + 5*a), d = (r*.5 + W*.75*Math.pow(k, 1.4))*1.1; F.shard([o.x + Math.cos(q)*d, o.y + Math.sin(q)*d, z + h*k*.95], [Math.cos(q*1.7), Math.sin(q*2.3), Math.cos(t*7 + i)], r*(.07 + .07*a), r*(.18 + .18*a), i + t*6, .7, 0, 1 - k*k); }
  },
  // 光球・暗黒球: 殻と芯の二重の球に、電撃と光の輪をまとわせる
  orb(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(12, (o.visR || o.hitR || 14)*1.05), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.3, dark = o.projStyle === 'voidOrb', far = Math.min(1, (o.traveled || 0)/90), tick = Math.floor(t*18);
    const on = (a, b, k)=>{ const q = Math.cos(b); return [c[0] + (s[0]*Math.cos(a)*q + u[0]*Math.sin(b) + d[0]*Math.sin(a)*q)*k, c[1] + (s[1]*Math.cos(a)*q + u[1]*Math.sin(b) + d[1]*Math.sin(a)*q)*k, c[2] + (u[2]*Math.sin(b) + d[2]*Math.sin(a)*q)*k]; };
    F.ray(c, c, r*(dark ? 1.25 : 1.5), dark ? .55 : .85, dark ? .7 : 1.4);
    F.shell({ kind:'ball', o:c, r:r*(dark ? .98 : .72), tile:[2, 1], flow:[.7, .5], base:dark ? 1 : .9, rim:.6, rimPow:3, heat:dark ? .02 : 1.25, cut:[-.2, .1], near:30, order:2.5 });
    F.shell({ kind:'ball', o:c, r:r*1.18, tile:[3, 2], flow:[-1.1, .8], base:.05, rim:1.1, rimPow:1.8, heat:.8, cut:[.30, .2], near:30 });
    for(let k = 0; k < 2; k++){ const q = t*(3 + k) + k*1.9, a = [0, 1, 2].map(m=> s[m]*Math.cos(q) + d[m]*Math.sin(q)), b = [0, 1, 2].map(m=> u[m]*.92 + (d[m]*Math.cos(q) - s[m]*Math.sin(q))*.4), z = [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]]; F.shell({ kind:'tube', o:c, x:a, y:b, z, r0:r*(1.38 + k*.22), r1:r*(1.52 + k*.22), len:r*.05, tile:[4, .2], flow:[1.6, 0], base:.85, rim:0, heat:1, cut:[.32, .2], near:30 }); }
    for(let k = 0; k < 4; k++){ const e = h1(tick*3.1 + k*7 + id)*6.28, b = (h1(tick*1.7 + k*5 + id) - .5)*2.4; lightning(F, on(e, b, r*1.0), on(e + 1.1, b*.4 + .5, r*(1.5 + .4*h1(k + tick))), 4, r*.5, r*.10, .9, tick + k*13 + id); }
    for(let i = 1; i <= 11; i++){ const k = i/11, b = h1(i*4.7 + id), w = Math.sin(t*17 + i*1.9)*r*.35*k; put(c[0] - d[0]*r*5*k*far + s[0]*w, c[1] - d[1]*r*5*k*far + s[1]*w, c[2] - d[2]*r*5*k + r*.4*(b - .3)*k, r*(.95 - .6*k)*(.8 + .4*b), i*.6 + id, dark ? .75 - .4*k : 1.1 - .5*k, .8*(1 - k*.8), .15 + k*.6); }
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
  // 葉・花びら: 渦を描いて舞う葉の群れ
  leaf(o, t, put, g, F){
    if(o.delay > 0) return;
    const { d, s, u } = flying(o), r = Math.max(9, (o.hitR || 10)*1.3), c = [o.x, o.y, (o.z || 0) + 20], id = (o.id || 0)*1.9, far = Math.min(1, (o.traveled || 0)/90); F.matte();
    F.ray(c, c, r*.9, .45, .9);
    for(let i = 0; i < 18; i++){ const k = i/17, a = h1(i*4.7 + id), q = i*2.4 + t*11, w = r*(.35 + .75*a)*(.7 + .6*k), p = [0, 1, 2].map(m=> c[m] - d[m]*r*(4.6*k*far - .6) + (s[m]*Math.cos(q) + u[m]*Math.sin(q))*w), e = [0, 1, 2].map(m=> d[m]*.7 + (u[m]*Math.cos(q) - s[m]*Math.sin(q))*.7); F.shard(p, e, r*.34*(1 - .4*k), r*(1.05 - .45*k), q*1.3, .22, 0, 1 - k*.75); }
    for(let i = 1; i <= 7; i++){ const k = i/7; put(c[0] - d[0]*r*5*k*far, c[1] - d[1]*r*5*k*far, c[2] - d[2]*r*5*k, r*(1.0 - .5*k), i*.6 + id, .7, .40*(1 - k), .3 + k*.5); }
  },
};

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
    const shot = BALL_KINDS.has(kind), S = this.solid.open(); S.pen.cam = view.cam;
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
    if(!FIRE_KINDS.has(job.kind)){                               // 炎でない技: 技の色を真ん中に置き、暗い側と明るい側へ広げる
      const l = clamp(H.l, .13, .86), s = H.s*clamp((1.02 - H.l)/.22, 0, 1);   // 白に近い色は、彩度の数字だけ高く出るので抑える
      put('cDeep', H.h, s, l*.42); put('cMid', H.h, s, l*.96); put('cHot', H.h, s, Math.min(.95, l + .24)); put('cSmoke', H.h, s*.45, l*.38);
    }
    u.uT.value = time % 100; u.uA.value = OPACITY[job.kind] || .9;
    this.balls.visible = job.count > 0; this.solid.use(job.S, 1);
  }
}
