/* 称号の記章の絵柄(tools/title_bake.mjs が読む。ゲーム本体には読み込まない)。
   1枚 = 台座(種類ごとの形・段ごとの金属)+ 浮き彫り。座標は 100×100。
   層 = { d:SVGの中身, m:材質, h:高さ, b:面取りの幅, base:下の高さ }。b が大きいほど刃物のような稜線になる。
   称号を足したら TITLE_ART に1行足して node tools/title_bake.mjs --only <id>。 */
export const P = (d)=> `<path d="${d}"/>`;
export const L = (d, w = 6, cap = 'round')=> `<path d="${d}" fill="none" stroke="#000" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="${cap === 'butt' ? 'miter' : 'round'}"/>`;
export const O = (x, y, r)=> `<circle cx="${x}" cy="${y}" r="${r}"/>`;
export const RING = (x, y, r, w)=> `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#000" stroke-width="${w}"/>`;
export const ROT = (a, s, x = 50, y = 50)=> `<g transform="rotate(${a} ${x} ${y})">${s}</g>`;
export const AT = (x, y, k, s)=> `<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`;
const around = (n, f, a0 = 0)=> Array.from({ length:n }, (_, i)=> ROT(a0 + i*360/n, f)).join('');
const starD = (n, R, r, x = 50, y = 50, a0 = -90)=> 'M' + Array.from({ length:n*2 }, (_, i)=>{ const a = (a0 + i*180/n)*Math.PI/180, q = i % 2 ? r : R; return `${(x + Math.cos(a)*q).toFixed(2)} ${(y + Math.sin(a)*q).toFixed(2)}`; }).join('L') + 'z';

/* 台座の形(種類ごと)。外形・内側の皿 */
export const PLATES = {
  kill:   { out:P('M50 3L66 11L90 9L92 50C90 74 72 88 50 98C28 88 10 74 8 50L10 9L34 11z'), in:P('M50 14L68 20L82 19L83 50C81 68 68 79 50 88C32 79 19 68 17 50L18 19L32 20z') },
  damage: { out:P('M50 2L91 26V74L50 98L9 74V26z'), in:P('M50 13L81 31.500V68.500L50 87L19 68.500V31.500z') },
  wins:   { out:O(50,48,38), in:O(50,48,30), wreath:1 },
  matches:{ out:P('M14 5H86L91 14V72L50 97L9 72V14z'), in:P('M20 15H80V67L50 85L20 67z') },
  total:  { out:P('M50 1L64 16L84 16L84 36L99 50L84 64L84 84L64 84L50 99L36 84L16 84L16 64L1 50L16 36L16 16L36 16z'), in:P('M39 22H61L78 39V61L61 78H39L22 61V39z') },
  special:{ out:P(starD(12, 48, 40)), in:O(50,50,32) },
  explore:{ out:P(starD(8, 49, 37)), in:O(50,50,29) },
  challenge:{ out:P('M50 2L62 10H86L90 34L98 50L90 66L80 88H62L50 98L38 88H20L10 66L2 50L10 34L14 10H38z'), in:P('M50 14L59 20H77L80 37L86 50L80 63L73 78H59L50 86L41 78H27L20 63L14 50L20 37L23 20H41z') },
};
const crown = 'M27 66L22 36L37 48L50 28L63 48L78 36L73 66z';
const hammer = `${P('M27 24H73V46H27z')}${P('M46 46H54V82H46z')}`;
const hammerHead = P('M24 22L30 18H70L76 22V42L70 46H30L24 42z'), haft = P('M46 44H54V84H46z');
const sword = [{ d:P('M46 18L50 10L54 18V62H46z'), m:'steel', h:9, b:6 }, { d:P('M34 60H66V67H34z'), m:'gold', h:10, b:3 }, { d:P('M47 67H53V82H47z') + O(50,84,4.5), m:'leather', h:8, b:3 }];
const rot = (a, layers, x, y)=> layers.map(l=> ({ ...l, d:ROT(a, l.d, x, y) }));
const put = (x, y, k, layers)=> layers.map(l=> ({ ...l, d:AT(x, y, k, l.d) }));
const ham = [{ d:haft, m:'leather', h:8, b:4 }, { d:hammerHead, m:'steel', h:13, b:7 }, { d:P('M38 17H62V47H38z'), m:'gold', h:14, b:3 }];
// 競走の旗。左の竿から右へなびき、布は白と黒の市松
const flagCloth = 'M31 24C42 18 52 30 76 22V52C54 60 44 48 31 54z';
const checker = 'M31 24C35 22 38 22 42 23V33C38 32 35 33 31 34zM53 26C58 26 62 26 65 25V35C61 36 57 36 53 36zM42 33C46 34 49 35 53 36V46C49 45 46 43 42 43zM65 35L76 32V42L65 45zM31 44C35 43 38 42 42 43V52C38 51 35 52 31 54zM53 46C57 47 61 46 65 45V55C61 56 57 56 53 55z';
const raceFlag = [{ d:L('M28 20V82', 5), m:'gold', h:11, b:3 }, { d:P(flagCloth), m:'white', h:9, b:4 }, { d:P(checker), m:'black', h:9.6, b:1 }];
const flame = 'M52 12C55 27 74 35 74 57C74 74 63 84 50 84C37 84 26 74 26 58C26 46 33 40 36 29C41 34 43 38 44 43C51 36 54 25 52 12z';
const flameIn = 'M51 45C53 54 62 57 62 67C62 75 57 79 50 79C43 79 38 74 38 67C38 60 42 58 43 52C46 54 47 56 48 59C51 55 52 51 51 45z';
const bolt = 'M57 10L30 54H47L41 90L71 42H53z';
const paw = `<ellipse cx="50" cy="62" rx="17" ry="14"/><ellipse cx="28" cy="45" rx="7" ry="10" transform="rotate(-24 28 45)"/><ellipse cx="42" cy="33" rx="7.5" ry="11"/><ellipse cx="58" cy="33" rx="7.5" ry="11"/><ellipse cx="72" cy="45" rx="7" ry="10" transform="rotate(24 72 45)"/>`;

/* id → { p:台座, t:段(0鉄 1青銅 2銀 3金 4黒曜と紅 5虹) , a:[浮き彫りの層] , c:皿の色 } */
export const TITLE_ART = {
  kill3:  { p:'kill', t:0, c:'red', a:[{ d:RING(50,50,24,7), m:'white', h:7, b:3 }, { d:RING(50,50,11,6), m:'white', h:8, b:3 }, { d:O(50,50,4.5), m:'ruby', h:12, b:4 }] },
  kill5:  { p:'kill', t:0, c:'green', a:[{ d:L('M36 22C68 30 72 66 40 80', 6), m:'gold', h:10, b:3 }, { d:L('M36 22L40 80', 1.8), m:'white', h:6, b:1 }, { d:L('M24 58L70 40', 3.6), m:'leather', h:12, b:2 }, { d:P('M80 36L66 33L70 47z'), m:'steel', h:14, b:4 }] },
  kill8:  { p:'kill', t:1, c:'blue', a:[...rot(42, sword), ...rot(-42, sword)] },
  kill10: { p:'kill', t:1, c:'red', a:rot(28, [{ d:P('M43 58V26C43 18 50 12 58 9V58z'), m:'steel', h:10, b:9 }, { d:P('M38 57H63V63H38z'), m:'gold', h:12, b:3 }, { d:P('M45 63H56V86H45z'), m:'leather', h:10, b:4 }]) },
  kill15: { p:'kill', t:2, c:'orange', a:[{ d:paw, m:'dark', h:11, b:7 }] },
  kill20: { p:'kill', t:3, c:'dark', a:[{ d:P('M30 20C34 40 32 60 24 80C38 62 42 40 38 18zM48 17C52 40 50 62 42 84C57 64 61 40 57 16zM67 20C70 38 69 56 61 76C75 60 79 40 75 20z'), m:'ruby', h:12, b:5 }] },
  kill25: { p:'kill', t:3, c:'purple', a:[{ d:P(crown), m:'gold', h:12, b:6 }, { d:P('M27 68H73V75H27z'), m:'gold', h:13, b:3 }, { d:O(50,57,5) + O(35,58,3.4) + O(65,58,3.4), m:'ruby', h:17, b:4 }, { d:O(22,35,3.6) + O(50,26,4.2) + O(78,35,3.6), m:'white', h:13, b:4 }] },
  kill30: { p:'kill', t:4, c:'dark', a:[{ d:P('M32 34C24 30 20 22 22 11C28 20 36 22 42 28zM68 34C76 30 80 22 78 11C72 20 64 22 58 28z'), m:'gold', h:12, b:5 }, { d:P('M50 24C68 24 77 36 74 52C72 68 62 82 50 84C38 82 28 68 26 52C23 36 32 24 50 24z'), m:'ruby', h:12, b:12 }, { d:P('M30 42L47 50L45 55C38 56 32 52 30 42zM70 42L53 50L55 55C62 56 68 52 70 42z'), m:'glow', h:16, b:2 }, { d:P('M34 66C44 61 56 61 66 66L62 74H38z'), m:'black', h:14, b:2 }, { d:P('M37 65L41 78L45 64zM63 65L59 78L55 64z'), m:'white', h:18, b:3 }] },
  kill40: { p:'kill', t:5, c:'dark', a:[{ d:L('M24 86L70 18', 4.5), m:'leather', h:7, b:2 }, { d:P('M64 22C50 8 30 9 17 24C32 18 46 22 58 32z'), m:'steel', h:10, b:6 }, { d:P('M50 32C66 32 76 42 75 56C75 64 70 67 66 69V79H34V69C30 67 25 64 25 56C24 42 34 32 50 32z'), m:'white', h:16, b:11 }, { d:O(40,55,6.5) + O(60,55,6.5) + P('M50 61L46 68H54z') + L('M43 74V80M50 74V80M57 74V80', 2, 'butt'), m:'black', h:17, b:1 }, { d:O(40,55,2.6) + O(60,55,2.6), m:'glow', h:19, b:2 }] },

  dmg1000:{ p:'damage', t:0, c:'orange', a:[{ d:P('M28 42C28 36 38 34 40 40C41 34 51 33 53 39C54 34 64 34 66 41C68 37 76 39 76 46V60C76 72 68 78 56 78H42C33 78 28 70 28 62z'), m:'skin', h:12, b:8 }, { d:L('M40 42V54M53 41V54M66 43V54', 2), m:'black', h:12.2, b:1 }, { d:P('M26 56C30 50 48 52 54 55C58 58 55 64 50 64H36C28 64 24 62 26 56z'), m:'skin', h:16, b:5 }, { d:L('M50 12V24M24 20L32 29M76 20L68 29', 4), m:'gold', h:8, b:2 }] },
  dmg1500:{ p:'damage', t:0, c:'blue', a:[{ d:P('M28 44C26 26 42 18 56 20C74 22 78 38 74 52L66 64H38C32 60 29 54 28 44z'), m:'ruby', h:14, b:12 }, { d:P('M26 46C22 40 30 34 36 40C42 46 48 48 54 48C52 58 34 60 26 46z'), m:'ruby', h:18, b:6 }, { d:P('M37 64H67V80H37z'), m:'white', h:12, b:4 }, { d:L('M37 72H67', 3, 'butt'), m:'gold', h:13, b:1 }] },
  dmg2000:{ p:'damage', t:1, c:'green', a:rot(24, ham) },
  dmg2500:{ p:'damage', t:1, c:'dark', a:[...rot(-24, ham), { d:AT(24,20,.62, P(bolt)), m:'glowY', h:19, b:5 }] },
  dmg3000:{ p:'damage', t:2, c:'blue', a:[...ham, { d:P('M50 4L56 14H44zM30 60L22 72M70 60L78 72') + L('M28 58V76M72 58V76', 3.4), m:'glowY', h:8, b:2 }] },
  dmg4000:{ p:'damage', t:2, c:'red', a:[...rot(40, ham), ...rot(-40, ham)] },
  dmg5000:{ p:'damage', t:3, c:'dark', a:[{ d:P('M84 12C66 18 40 34 26 56C22 64 30 78 42 74C62 66 78 38 84 12z'), m:'fire', h:9, b:12 }, { d:P('M78 26C64 32 48 44 38 58L48 68C60 58 72 42 78 26z'), m:'glowY', h:11, b:8 }, { d:P('M22 58L32 47L46 50L52 63L44 77L29 78L20 69z'), m:'rock', h:17, b:8 }] },
  dmg7500:{ p:'damage', t:3, c:'red', a:[{ d:P('M18 78L40 38H60L82 78z'), m:'rock', h:11, b:13 }, { d:P('M40 38H60L64 46L58 52L56 64L50 54L45 68L42 52L36 46z'), m:'glow', h:14, b:4 }, { d:P('M44 36C40 26 46 22 44 14C52 18 50 24 54 22C58 28 58 32 56 36z') + O(34,24,3.6) + O(67,22,3) + O(72,34,2.4), m:'fire', h:12, b:5 }] },
  dmg10000:{ p:'damage', t:4, c:'purple', a:[{ d:P('M20 80C30 58 42 46 56 38L64 48C50 54 34 64 20 80z'), m:'glowB', h:8, b:6 }, { d:L('M22 60L40 44M44 82L62 62', 2.4), m:'glowB', h:7, b:1 }, { d:P(starD(5, 24, 10, 62, 38, -80)), m:'gold', h:15, b:9 }] },
  dmg15000:{ p:'damage', t:4, c:'dark', a:[{ d:P(starD(5, 36, 15, 50, 51)), m:'gold', h:14, b:12 }, { d:L('M50 14L46 34L56 46L47 58L54 72L48 88M46 34L28 40M56 46L78 46M47 58L30 72', 3), m:'glow', h:12, b:1 }] },
  dmg20000:{ p:'damage', t:5, c:'purple', a:[{ d:L('M50 50C60 42 74 48 72 62C70 76 46 80 32 68C16 54 22 28 46 22C62 18 78 24 84 34', 6), m:'glowB', h:9, b:3 }, { d:L('M50 50C40 58 26 52 28 38C30 24 54 20 68 32C84 46 78 72 54 78C38 82 22 76 16 66', 6), m:'glow', h:10, b:3 }, ...put(25, 25, .5, rot(20, ham)), { d:P(starD(4, 6, 2, 26, 24)) + P(starD(4, 5, 1.7, 76, 74)) + P(starD(4, 4, 1.4, 74, 22)), m:'white', h:12, b:3 }] },

  win1:  { p:'wins', t:1, c:'blue', a:[{ d:L('M38 26V74', 4.5), m:'leather', h:9, b:2 }, { d:P('M40 26C50 21 58 32 70 27V50C58 55 50 45 40 50z'), m:'ruby', h:13, b:6 }, { d:O(38,24,4), m:'gold', h:13, b:4 }, { d:P(starD(5, 7, 3, 54.500, 38.500)), m:'gold', h:17, b:3 }] },
  win5:  { p:'wins', t:2, c:'red', a:[{ d:P(starD(5, 25, 11, 50, 49)), m:'gold', h:14, b:11 }] },
  win10: { p:'wins', t:3, c:'green', a:[{ d:L('M36 33H27C27 46 33 50 40 51M64 33H73C73 46 67 50 60 51', 4), m:'gold', h:9, b:2 }, { d:P('M35 25H65V38C65 50 58 56 53 57V64H61V71H39V64H47V57C42 56 35 50 35 38z'), m:'gold', h:14, b:8 }, { d:P(starD(5, 7, 3, 50, 39)), m:'white', h:18, b:3 }] },
  win25: { p:'wins', t:4, c:'purple', a:[{ d:AT(12,8,.76, P(crown) + P('M27 68H73V75H27z')), m:'gold', h:15, b:6 }, { d:O(50,51,4) + O(38.500,52,2.600) + O(61.500,52,2.600), m:'ruby', h:19, b:3 }] },
  win50: { p:'wins', t:5, c:'dark', a:[{ d:AT(12,9,.76, P(flame)), m:'fire', h:13, b:10 }, { d:AT(12,9,.76, P(flameIn)), m:'glowY', h:17, b:6 }] },

  match1: { p:'matches', t:0, c:'blue', a:[{ d:O(50,42,17), m:'yellow', h:13, b:14 }, { d:O(44,40,2.4) + O(56,40,2.4), m:'black', h:18, b:1 }, { d:P('M46 45H54L50 51z'), m:'orange', h:20, b:3 }, { d:P('M28 52L35 46L42 54L50 47L58 54L65 46L72 52C72 68 62 74 50 74C38 74 28 68 28 52z'), m:'white', h:17, b:10 }] },
  match10:{ p:'matches', t:1, c:'dark', a:[{ d:P('M50 76C48 56 48 40 52 20C66 30 70 46 52 62z'), m:'leaf', h:12, b:8 }, { d:P('M49 70C32 70 24 58 24 42C40 42 50 52 50 66zM51 72C66 72 76 62 77 48C62 48 52 58 51 68z'), m:'leaf', h:14, b:7 }] },
  match50:{ p:'matches', t:2, c:'red', a:rot(38, sword, 50, 48) },
  match100:{ p:'matches', t:3, c:'blue', a:[{ d:P('M22 34L31 28V66H24V38L22 39z') + RING(45,47,0,0) + `<rect x="37.500" y="31" width="14" height="32" rx="7" fill="none" stroke="#000" stroke-width="7"/><rect x="61.500" y="31" width="14" height="32" rx="7" fill="none" stroke="#000" stroke-width="7"/>`, m:'gold', h:13, b:4 }, { d:L('M28 74H72', 3), m:'white', h:9, b:1.500 }] },
  match300:{ p:'matches', t:4, c:'dark', a:[{ d:P('M20 68L42 28L53 46L62 34L80 68z'), m:'rock', h:14, b:14 }, { d:P('M42 28L52 45L46 43L42 48L37 42L33 45zM62 34L69 47L63 45L57 48L56 42z'), m:'white', h:17, b:4 }, { d:O(68,23,5), m:'glowY', h:9, b:4 }] },

  tk100: { p:'total', t:2, c:'blue', a:[{ d:P('M50 22C68 22 80 38 76 54C70 42 60 38 50 40C40 42 36 52 42 58C26 56 28 24 50 22zM50 78C32 78 20 62 24 46C30 58 40 62 50 60C60 58 64 48 58 42C74 44 72 76 50 78z'), m:'steel', h:13, b:8 }] },
  tk500: { p:'total', t:3, c:'red', a:[{ d:L('M50 32V22', 4) + O(50,21,4), m:'gold', h:11, b:3 }, { d:P('M30 34H70L75 40V66L70 72H30L25 66V40z'), m:'steel', h:14, b:6 }, { d:P('M34 44L47 48V54H34zM66 44L53 48V54H66z'), m:'glow', h:17, b:2 }, { d:L('M37 63H63', 5, 'butt'), m:'black', h:14.500, b:1 }, { d:L('M43 60V66M50 60V66M57 60V66', 2, 'butt'), m:'steel', h:17, b:1 }] },
  tk1000:{ p:'total', t:5, c:'dark', a:[{ d:P('M28 20L42 34H58L72 20L76 48L62 66L50 80L38 66L24 48z'), m:'steel', h:14, b:14 }, { d:P('M31 28L39 37L31 42zM69 28L61 37L69 42z'), m:'dark', h:15, b:3 }, { d:P('M33 46L46 52L42 57zM67 46L54 52L58 57z'), m:'glow', h:19, b:2 }, { d:P('M45 68H55L50 75z'), m:'black', h:21, b:3 }] },
  td50k: { p:'total', t:3, c:'orange', a:[{ d:P(starD(9, 32, 15)), m:'fire', h:11, b:10 }, { d:P(starD(9, 18, 9, 50, 50, -70)), m:'glowY', h:16, b:7 }] },
  td200k:{ p:'total', t:5, c:'purple', a:[{ d:L('M26 28C44 34 62 34 76 27', 8) + L('M32 42C46 47 58 47 70 41', 7.500) + L('M36 55C46 59 56 58 64 53', 7) + L('M44 67C50 69 54 68 59 65', 6) + L('M50 77L54 75', 5), m:'steel', h:13, b:4 }, { d:AT(52,40,.42, P(bolt)), m:'glowY', h:19, b:4 }] },

  ssr:   { p:'special', t:3, c:'dark', a:[{ d:L('M50 52C52 64 56 70 62 76', 4), m:'leaf', h:8, b:2 }, { d:[0,90,180,270].map(a=> ROT(a, P('M50 50C36 44 32 30 41 27C46 25 50 30 50 33C50 30 54 25 59 27C68 30 64 44 50 50z'), 50, 50)).join(''), m:'leaf', h:14, b:7 }, { d:O(50,50,3.500), m:'gold', h:16, b:3 }] },
  allElem:{ p:'special', t:5, c:'dark', a:[...['ruby', 'orange', 'yellow', 'leaf', 'aqua', 'violet'].map((m, i)=> ({ d:ROT(i*60, O(50,30,7.500)), m, h:14, b:7 })), { d:P(starD(6, 12, 6)), m:'gold', h:14, b:6 }] },
  week_champ:{ p:'challenge', t:3, c:'green', a:[{ d:AT(0, -6, 1, P(crown)), m:'gold', h:14, b:6 }, { d:O(50,51,5.5), m:'ruby', h:19, b:4 }, { d:O(36,52,3.4) + O(64,52,3.4), m:'aqua', h:18, b:3 }, { d:P('M26 65H74V79H26z'), m:'white', h:12, b:2 }, { d:P('M26 65H34V72H26zM42 65H50V72H42zM58 65H66V72H58zM34 72H42V79H34zM50 72H58V79H50zM66 72H74V79H66z'), m:'black', h:12.4, b:.6 }] },
  week_strong:{ p:'challenge', t:2, c:'green', a:put(0, 0, 1, raceFlag) },
  tutorial:{ p:'special', t:0, c:'blue', a:[{ d:P('M50 34L30 24V62L50 78z'), m:'yellow', h:13, b:7 }, { d:P('M50 34L70 24V62L50 78z'), m:'leaf', h:13, b:7 }] },
  // 探検。羅針盤の台座
  ex_ar10: { p:'explore', t:1, c:'green', a:[{ d:RING(50,50,20,4), m:'steel', h:8, b:3 }, { d:P('M50 26L57 50H43z'), m:'ruby', h:14, b:6 }, { d:P('M50 74L43 50H57z'), m:'white', h:14, b:6 }, { d:O(50,50,4), m:'gold', h:18, b:3 }] },
  ex_ar30: { p:'explore', t:2, c:'blue', a:[{ d:P('M26 70L42 38L50 50L58 32L76 70z'), m:'rock', h:11, b:9 }, { d:P('M42 38L48 47L43 51L38 47zM58 32L66 48L59 45L54 49L51 47z'), m:'white', h:14, b:4 }, { d:O(35,30,5), m:'gold', h:12, b:4 }] },
  ex_ar50: { p:'explore', t:4, c:'dark', a:[{ d:P(starD(4, 30, 9)), m:'gold', h:12, b:9 }, { d:ROT(45, P(starD(4, 20, 7))), m:'aqua', h:14, b:6 }, { d:O(50,50,6), m:'ruby', h:20, b:5 }] },
  ex_all:  { p:'explore', t:3, c:'purple', a:[...['ruby', 'orange', 'yellow', 'leaf', 'aqua', 'violet', 'white', 'glow'].map((m, i)=> ({ d:ROT(i*45, P('M50 24C55 30 55 36 50 41C45 36 45 30 50 24z')), m, h:13, b:5 })), { d:O(50,50,7.5), m:'gold', h:15, b:5 }] },
  ex_forge:{ p:'explore', t:3, c:'red', a:[...ham.map(l=> ({ ...l, d:ROT(-38, AT(9, 6, .82, l.d)) })), { d:P(starD(4, 9, 3, 70, 34)), m:'glowY', h:16, b:3 }] },
  ex_king: { p:'explore', t:5, c:'dark', a:[{ d:AT(6, 0, .88, P(crown)), m:'gold', h:14, b:6 }, { d:P('M30 66H70V72H30z'), m:'gold', h:15, b:3 }, { d:O(50,52,5), m:'violet', h:20, b:4 }, { d:O(38,54,3) + O(62,54,3), m:'aqua', h:18, b:3 }, { d:P(starD(4, 7, 2.4, 50, 25)), m:'glowY', h:14, b:3 }] },
  // 覇者(モンスターごと)の枠。まんなかにはゲームが顔の絵を重ねる
  lord:  { p:'wins', t:3, c:'dark', a:[{ d:AT(27,-9,.46, P(crown) + P('M27 68H73V75H27z')), m:'gold', h:20, b:4 }, { d:O(50,16.500,2.400) + O(43.500,17,1.600) + O(56.500,17,1.600), m:'ruby', h:24, b:2 }] },
};
export const leaves = ()=>{ let l = ''; for(const s of [0, 1]) for(let i=0;i<8;i++){ const a = 172 - i*19; l += `<g transform="${s ? 'translate(100 0) scale(-1 1)' : ''}"><g transform="rotate(${-a} 50 48) translate(50 91) rotate(62)"><path d="M0 -9C6 -4 6 4 0 9C-6 4 -6 -4 0 -9z" transform="scale(.95 1.250)"/></g></g>`; } return l; };
export const spikes = (n)=> around(n, P('M46.500 9L50 -1L53.500 9z'));
